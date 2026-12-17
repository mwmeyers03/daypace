'use strict'
const Purchases=(()=>{
 const iso=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s
 const tidy=s=>String(s||'').trim().replace(/\s+/g,' ')
 const normalize=s=>tidy(s).toLowerCase().replace(/[^a-z0-9]/g,'')
 function date(text){
   if(iso(text))return text
   const m=text.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{2}|\d{4})$/)
   if(!m)return ''
   const s=(m[3].length===2?'20':'')+m[3]+'-'+m[1].padStart(2,'0')+'-'+m[2].padStart(2,'0')
   return iso(s)?s:''
 }
 function splitCSV(input){
   const rows=[]
   let row=[],v='',quoted=false
   for(let i=0;i<input.length;i++){
     const c=input[i]
     if(c==='"'){
       if(quoted&&input[i+1]==='"'){v+='"';i++}
       else quoted=!quoted
     }else if(!quoted&&(c===','||c==='\n'||c==='\r')){
       row.push(v.trim());v=''
       if(c!==','){
         if(row.some(Boolean))rows.push(row)
         row=[]
         if(c==='\r'&&input[i+1]==='\n')i++
       }
     }else v+=c
   }
   if(quoted)throw Error('Incomplete quoted field. Choose an original CSV export.')
   row.push(v.trim());if(row.some(Boolean))rows.push(row)
   return rows
 }
 function isPayment(name,type=''){
   return /^(?:PAYMENT|TRANSFER|LOAN_PAYMENTS|TRANSFER_IN|TRANSFER_OUT|INCOME|BANK_FEES|CREDIT CARD PAYMENT|PAYMENTS AND CREDITS|INTEREST|ATM|XFER|FEE|ACH_CREDIT|DEPOSIT)(?:$|[ _])/i.test(type)||
     /\b(?:AUTOPAY|AUTO PAY|AUTOMATIC PAYMENT|CREDIT CARD (?:PMT|PAYMENT)|PAYMENT THANK YOU|ONLINE (?:PMT|PAYMENT|TRANSFER)|DISCOVER (?:E-?PAYMENT|E-?PAY|CARD (?:PMT|PAYMENT)|ACH|AUTOPAY|FIN SVCS)|CHASE CREDIT CRD|CHASE CARD (?:PMT|PAYMENT)|BILL PAY|TRANSFER (?:TO|FROM)|ZELLE PAYMENT|AMEX EPAYMENT|CAPITAL ONE (?:MOBILE PMT|CRCARDPMT))\b/i.test(name)
 }
 async function digest(s){
   const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))
   return [...new Uint8Array(hash).slice(0,16)].map(v=>v.toString(16).padStart(2,'0')).join('')
 }
 async function csv(input,today,mode='auto'){
   const rows=splitCSV(input.replace(/^\uFEFF/,''))
   const at=rows.findIndex(r=>r.map(normalize).includes('amount')&&r.map(normalize).includes('description'))
   if(at<0)throw Error('Use an activity CSV with a date, Description and Amount columns.')
   const header=rows[at].map(normalize)
   const col=(...choices)=>choices.map(c=>header.indexOf(c)).find(n=>n>=0)
   const day=col('transdate','transactiondate','postingdate','postdate','date'),amount=col('amount'),description=col('description'),type=col('type'),category=col('category'),details=col('details')
   if(day===undefined)throw Error('Could not find a US transaction date column.')
   const discover=header.includes('transdate')||(!header.includes('type')&&header.includes('postdate')&&header.includes('category'))
   const chase=header.includes('type')||header.includes('details')
   if(mode==='auto'&&!discover&&!chase)throw Error('Select how purchases are signed on this export.')
   const positive=mode==='auto'?discover:mode==='positive'
   let skipped=0,invalid=0
   const entries=[],counts=new Map()
   if(rows.length>15001)throw Error('Choose a shorter date range, up to 15,000 rows.')
   for(const line of rows.slice(at+1)){
     const d=date(line[day]||''),name=tidy(line[description]).slice(0,60),v=(line[amount]||'').replace(/[$,\s]/g,'').replace(/^\((.*)\)$/,'-$1')
     const cents=Math.round(Number(v)*100)*(positive?1:-1)
     if(!d||d>today||!name||!/^[-+]?\d+(?:\.\d{1,2})?$/.test(v)||Math.abs(cents)>99999999){invalid++;continue}
     if(cents<=0||[type,category,details].some(k=>isPayment(name,tidy(line[k]))||/^(pending|credit|return|refund|reversal)$/i.test(tidy(line[k])))){skipped++;continue}
     const key=[d,cents,normalize(name)].join('|'),instance=(counts.get(key)||0)+1
     counts.set(key,instance)
     entries.push({id:'csv_'+await digest(key+'|'+instance),day:d,name,cents,held:false})
   }
   return {entries,skipped,invalid,positive}
 }
 function filter(entries,state){
   const ids=new Set([...state.entries.map(e=>e.id),...(state.ignored||[])])
   const manual=new Map()
   for(const e of state.entries){
     if(!e.held){
       const k=e.day+'|'+e.cents
       if(!manual.has(k))manual.set(k,[])
       manual.get(k).push(e)
     }
   }
   const fresh=[],possible=[]
   let duplicates=0
   for(const e of entries){
     if(ids.has(e.id)){duplicates++;continue}
     ids.add(e.id)
     const same=manual.get(e.day+'|'+e.cents)||[]
     const i=same.findIndex(x=>!x.id.startsWith(e.id.split('_')[0]+'_'))
     if(i!==-1){same.splice(i,1);possible.push(e)}
     else fresh.push(e)
   }
   return {fresh,possible,duplicates}
 }
 return {csv,filter,isPayment,iso}
})()
if(typeof module!=='undefined')module.exports=Purchases
