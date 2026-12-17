'use strict'
// Private Windows edition. All provider calls stay in this loopback process.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto')
const {spawnSync,spawn}=require('node:child_process')
const {shift,dateKey}=require('./pace.js'),{iso,isPayment}=require('./import.js')
const hash=s=>crypto.createHash('sha256').update(s).digest('hex').slice(0,32)
const rand=()=>crypto.randomBytes(32).toString('hex')
const allowed=new Set(['index.html','app.js','import.js','pace.js','review.js','style.css','hills.svg','sun.svg','icon-192.png','icon-512.png','inter.woff2','manifest.webmanifest','desktop.js'])
const types={html:'text/html; charset=utf-8',js:'application/javascript; charset=utf-8',css:'text/css',svg:'image/svg+xml',png:'image/png',woff2:'font/woff2',webmanifest:'application/manifest+json'}
class Problem extends Error{}
function check(ok,message){if(!ok)throw new Problem(message)}
function protect(input,decrypt=false){
 const cmd='Add-Type -AssemblyName System.Security; $ErrorActionPreference="Stop"; $b=[Convert]::FromBase64String([Console]::In.ReadToEnd()); $out=[Security.Cryptography.ProtectedData]::'+(decrypt?'Unprotect':'Protect')+'($b,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser); [Console]::Out.Write([Convert]::ToBase64String($out))'
 const r=spawnSync(path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe'),['-NoProfile','-NonInteractive','-Command',cmd],{input:input.toString('base64'),windowsHide:true,timeout:20000,encoding:'utf8'})
 check(r.status===0&&r.stdout,'Could not open the local Windows key store. Run under the same Windows account.')
 return Buffer.from(r.stdout.trim(),'base64')
}
function vault(folder){
 const file=path.join(folder,'connection.dpapi')
 return {
  load(){return fs.existsSync(file)?JSON.parse(protect(fs.readFileSync(file),true).toString('utf8')):{items:[]}},
  save(value){
   fs.mkdirSync(folder,{recursive:true})
   const tmp=path.join(folder,'connection-'+rand()+'.tmp')
   fs.writeFileSync(tmp,protect(Buffer.from(JSON.stringify(value))),{flag:'wx'})
   fs.renameSync(tmp,file)
  }
 }
}
async function api(route,body){
 let r,d
 try{
   r=await fetch('https://production.plaid.com/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(30000)})
   d=await r.json()
 }catch{throw new Problem('Plaid did not respond. Check your internet connection and retry.')}
 if(!r.ok){
   const messages={ITEM_LOGIN_REQUIRED:'The bank needs you to sign in again. Choose Reconnect.',PRODUCT_NOT_READY:'The bank is still preparing transactions. Try syncing again later.',INVALID_API_KEYS:'Check your Trial client ID and production secret.',INVALID_ACCESS_TOKEN:'The bank connection is no longer valid. Check access in Plaid.',INSTITUTION_DOWN:'The bank is temporarily unavailable.'}
   const code=/^[A-Z_]{1,80}$/.test(d?.error_code)?d.error_code:'API_ERROR'
   throw new Problem(messages[code]||'Plaid returned '+code+'. Check your Trial dashboard and account permissions.')
 }
 return d
}
function purchase(t,item,start,today){
 const day=t.authorized_date||t.date
 const name=String(t.merchant_name||t.name||'Card purchase').trim().slice(0,60)
 const cents=Math.round(t.amount*100)
 if(!t.transaction_id||!item.ids.includes(t.account_id)||t.pending||t.iso_currency_code!=='USD'||!iso(day)||day<start||day>today||!Number.isInteger(cents)||cents<1||cents>99999999)return null
 const cat=t.personal_finance_category||{}
 if(isPayment(t.name||name,cat.primary)||isPayment(name,cat.detailed)||/CREDIT_CARD_PAYMENT|TRANSFER_OUT|CASH_ADVANCE/.test(cat.detailed||''))return null
 return {id:'bank_'+hash(JSON.stringify([item.key,t.account_id,t.transaction_id])),cents,name,held:false,day}
}
function engine(store,request=api){
 let db=store.load(),pending
 const call=(route,input,config=db)=>request(route,{client_id:config.client,secret:config.secret,...input})
 function status(){
   return {configured:!!db.secret,paused:!!db.paused,items:db.items.map(({key,accounts,ids,start})=>({key,accounts,ids,start}))}
 }
 const linked=key=>{const item=db.items.find(x=>x.key===key);check(item,'Select a linked bank.');return item}
 async function accounts(item){
   const r=await call('accounts/get',{access_token:item.access})
   item.accounts=r.accounts.filter(a=>['credit','depository'].includes(a.type)&&a.balances?.iso_currency_code==='USD').map(a=>({id:a.account_id,name:String(a.name||'Account').slice(0,60),type:a.subtype||a.type,mask:String(a.mask||'').slice(-4)}))
   item.ids=item.ids.filter(k=>item.accounts.some(a=>a.id===k))
 }
 return async function act(action,input={}){
   if(action==='status')return status()
   if(action==='setup'){
     check(input.trial===true&&!db.secret,'Use only an eligible free Trial account.')
     check(/^[a-zA-Z0-9_-]{12,128}$/.test(input.client)&&/^[a-zA-Z0-9_-]{12,160}$/.test(input.secret),'Check the credentials from your Plaid dashboard.')
     const next={client:input.client,secret:input.secret,user:rand(),items:[],paused:false}
     store.save(next);db=next;return status()
   }
   check(db.secret,'Set up the private connection first.')
   if(action==='begin'){
     const item=input.key?linked(input.key):null
     check(item||db.items.length<10,'The local limit is ten connections. Check your free plan in Plaid before linking.')
     const d=await call('link/token/create',{client_name:'Daypace',country_codes:['US'],language:'en',user:{client_user_id:db.user},hosted_link:{},...(item?{access_token:item.access}:{products:['transactions'],transactions:{days_requested:45}})})
     const url=new URL(d.hosted_link_url)
     check(url.protocol==='https:'&&url.hostname==='secure.plaid.com'&&!url.username&&!url.password&&!url.port&&d.link_token,'Unexpected Plaid link. Try again later.')
     pending={token:d.link_token,key:item?.key}
     return {url:url.href}
   }
   if(action==='finish'){
     check(pending,'Start a new bank connection first.')
     const r=await call('link/token/get',{link_token:pending.token})
     const session=r.link_sessions?.find(s=>s.results?.item_add_results?.length||s.on_success||s.events?.some(e=>e.event_name==='HANDOFF'))
     const token=session?.results?.item_add_results?.[0]?.public_token||session?.on_success?.public_token
     check(session&&(pending.key||token),'Complete Plaid in the other tab, then try Finish again.')
     let item
     if(pending.key)item=linked(pending.key)
     else{
       const result=await call('item/public_token/exchange',{public_token:token})
       check(!!result.access_token&&!!result.item_id,'Plaid did not return a bank connection.')
       item={key:hash(result.item_id),access:result.access_token,accounts:[],ids:[],start:dateKey()}
       db.items.push(item);store.save(db)
     }
     pending=null
     await accounts(item);store.save(db)
     return status()
   }
   if(action==='select'){
     const item=linked(input.key)
     check(Array.isArray(input.ids)&&input.ids.every(v=>item.accounts.some(a=>a.id===v)),'Choose one or more listed accounts.')
     check(iso(input.start)&&input.start<=dateKey(),'Choose a valid start date.')
     item.ids=[...new Set(input.ids)];item.start=input.start;store.save(db);return status()
   }
   if(action==='accounts'){await accounts(linked(input.key));store.save(db);return status()}
   if(action==='pause'){db.paused=!!input.paused;store.save(db);return status()}
   if(action==='remove'){
     const item=linked(input.key)
     await call('item/remove',{access_token:item.access})
     db.items=db.items.filter(x=>x!==item);pending=null;store.save(db);return status()
   }
   if(action==='forget'){
     check(!db.items.length,'Disconnect all banks before clearing your local Plaid keys.')
     db={items:[]};pending=null;store.save(db);return status()
   }
   check(action==='sync'&&!db.paused,'Automatic import is paused.')
   const entries=[],issues=[],today=dateKey()
   let skipped=0
   for(const item of db.items){
     if(!item.ids.length)continue
     const start=[item.start,shift(today,-35)].sort().pop()
     let offset=0,total=1
     const batch=[]
     try{
       while(offset<total){
         const r=await call('transactions/get',{access_token:item.access,start_date:start,end_date:today,options:{account_ids:item.ids,offset,count:500}})
         total=r.total_transactions
         check(total<=20000&&Array.isArray(r.transactions),'Choose a shorter period.')
         for(const t of r.transactions){
           const entry=purchase(t,item,start,today)
           if(entry)batch.push(entry);else skipped++
         }
         if(!r.transactions.length)break
         offset+=r.transactions.length
       }
       entries.push(...batch)
     }catch(e){issues.push(e instanceof Problem?e.message:'Unable to sync a linked account.')}
   }
   return {entries,issues,skipped}
 }
}
function serverFor(act,session,port){
 const host='127.0.0.1:'+port,origin='http://'+host
 let busy=false
 return http.createServer(async(req,res)=>{
   res.setHeader('Cache-Control','no-store')
   res.setHeader('X-Content-Type-Options','nosniff')
   res.setHeader('X-Frame-Options','DENY')
   res.setHeader('Referrer-Policy','no-referrer')
   res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'")
   const end=(code,body,type='application/json')=>{res.writeHead(code,{'Content-Type':type});res.end(type==='application/json'?JSON.stringify(body):body)}
   if(req.headers.host!==host)return end(403,{})
   if(req.method==='GET'){
     const file=req.url==='/'?'index.html':req.url.slice(1)
     if(!allowed.has(file))return end(404,{})
     let data=fs.readFileSync(path.join(__dirname,file))
     if(file==='index.html')data=data.toString('utf8').replace('</body>','<script src="desktop.js"></script></body>')
     return end(200,data,types[file.split('.').pop()])
   }
   if(req.method!=='POST'||req.url!=='/private'||req.headers.origin!==origin||req.headers['x-daypace']!==session||req.headers['content-type']!=='application/json')return end(403,{error:'Relaunch Daypace using the Windows shortcut.'})
   if(busy)return end(409,{error:'Sync is already running. Wait a moment and retry.'})
   busy=true
   try{
     let data=''
     for await(const chunk of req){data+=chunk;check(data.length<16000,'Request too large.')}
     const {action,input}=JSON.parse(data)
     end(200,await act(action,input))
   }catch(e){end(400,{error:e instanceof Problem?e.message:'Could not complete this step. Check your connection and local storage.'})}
   finally{busy=false}
 })
}
if(require.main===module){
 try{
   if(process.platform!=='win32'||parseInt(process.versions.node)<20)throw new Problem('Daypace desktop requires Windows and Node.js 20 or newer.')
   const port=47381,session=rand(),app=serverFor(engine(vault(path.join(process.env.LOCALAPPDATA,'Daypace'))),session,port)
   app.on('error',()=>{console.error('Could not open the local port. Close any other Daypace window and try again.');process.exitCode=1})
   app.listen(port,'127.0.0.1',()=>{
     console.log('Daypace is open in your browser. Keep this window open while using bank sync. Press Ctrl+C to stop.')
     const url='http://127.0.0.1:'+port+'/#'+session
     spawn('explorer.exe',[url],{windowsHide:true,stdio:'ignore'}).on('error',()=>console.error('Could not open your default browser.'))
   })
 }catch(e){console.error(e instanceof Problem?e.message:'Unable to open the local data store.');process.exitCode=1}
}
module.exports={engine,vault,serverFor,purchase,protect}
