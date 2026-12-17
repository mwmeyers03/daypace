'use strict'
;(()=>{
 const ticketKey='daypace:ticket'
 if(/^#[a-f0-9]{64}$/.test(location.hash)){
   sessionStorage.setItem(ticketKey,location.hash.slice(1));history.replaceState(null,'','/')
 }
 const ticket=sessionStorage.getItem(ticketKey)
 const panel=$('autoPanel')
 panel.innerHTML='<h3>Automatic bank sync</h3><p>Manage accounts in this private Windows edition.</p><button class="primary wide" id="deskOpen">Bank sync</button>'
 $('bank').querySelector('span').textContent='Bank sync'
 $('bank').onclick=()=>show()
 const dialog=document.createElement('dialog')
 dialog.id='bankDialog'
 dialog.innerHTML=`<div class="between"><h2>Automatic bank sync</h2><button class="close" aria-label="Close">×</button></div>
 <p id="deskMsg" role="status"></p>
 <div id="deskStart"><p>Set your weekly plan first. Leave opening spending at zero if you’ll import the same purchases.</p><button class="primary wide" id="deskPlan">Set my budget</button></div>
 <form id="deskSetup">
 <p>Use your own <a href="https://dashboard.plaid.com/signup" target="_blank" rel="noreferrer">free Plaid Trial account</a>. Check eligibility and your dashboard before continuing. This app cannot verify your plan. Paid plans may charge for connections. Stop if you don’t see Trial.</p>
 <p>This Windows app requests transaction access. Enter only <a href="https://dashboard.plaid.com/developers/keys" target="_blank" rel="noreferrer">Plaid developer keys</a> here. Use the separate Plaid page for bank sign-in. Keys stay encrypted under this Windows account.</p>
 <label>Client ID<input type="password" required class="field" id="client" autocomplete="off"></label>
 <label>Production secret for the Trial plan<input type="password" required class="field" id="secret" autocomplete="off"></label>
 <label class="check"><input type="checkbox" id="trial" required>I checked my dashboard and am on the free Trial plan.</label>
 <button class="primary wide" type="submit">Save on this PC</button></form>
 <div id="deskConnected">
 <p>Choose only the accounts you spend from. While Daypace is open, it checks for new posted USD purchases every four hours and on launch. Bank data can arrive later. Credits, refunds and likely card payments or transfers are excluded.</p>
 <div id="accountList"></div>
 <div id="beginBox"><button class="secondary wide" id="begin">Connect a bank</button></div>
 <div id="finishBox" hidden><p><a id="hosted" target="_blank" rel="noreferrer">Continue to Plaid in a new tab ↗</a></p><p>Finish your bank sign-in, then return here.</p><div class="actions"><button id="finish" class="primary">Finish linking</button><button class="secondary" id="cancelLink">Cancel</button></div></div>
 <p id="deskLast"></p><div class="actions"><button id="sync" class="primary">Sync now</button><button id="pauseFeed" class="secondary">Pause</button></div>
 <button id="forget" class="small">Clear local Plaid keys</button>
 </div>
 <div id="dupePanel" hidden><h3>Possible duplicates</h3><p>These match the date and amount of another entry. Select any that are separate purchases.</p><div id="dupes" class="scrollRows"></div><button id="resolve" class="secondary wide">Keep selected, ignore others</button></div>
 <p class="err" id="deskErr" role="alert"></p><button class="small" id="deskCSV">Import a CSV instead</button>`
 document.body.append(dialog)
 const importDialog=()=>{dialog.close();$('csvPanel').hidden=demo;$('needPlan').hidden=$('makePlan').hidden=!demo;openModal('imports')}
 $('deskCSV').onclick=importDialog
 $('deskOpen').onclick=()=>{$('imports').close();show()}
 $('deskPlan').onclick=()=>{dialog.close();$('setup').click()}
 dialog.querySelector('.close').onclick=()=>dialog.close()
 dialog.onclose=()=>{$('deskSetup').reset()}
 let info,loading=false,last='',maybe=[],next=0,failed=false
 async function api(action,input={}){
    const res=await fetch('/private',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json','X-Daypace':ticket||''},body:JSON.stringify({action,input})})
    const r=await res.json()
    if(!res.ok)throw Error(r.error||'Relaunch Daypace from the Windows shortcut.')
    return r
 }
 function status(){
   $('bankStatus').hidden=false
   text('bankText',loading?'Checking bank connection…':failed?'Bank sync needs attention':!info?.configured?'Windows edition · Set up automatic sync':info.paused?'Automatic imports paused':maybe.length?'Review '+maybe.length+' possible matches':last||'Select a spending account')
   text('deskLast',last)
 }
 const ready=()=>info?.items.some(x=>x.ids.length)
 function el(type,label,cls=''){
   const e=document.createElement(type);e.textContent=label;e.className=cls;return e
 }
 function btn(label,fn,cls='small'){
   const b=el('button',label,cls);b.type='button';b.onclick=fn;return b
 }
 function checkline(label,on=false){
   const l=el('label','','check'),b=document.createElement('input');b.type='checkbox';b.checked=on;l.append(b,document.createTextNode(label));return l
 }
 function render(){
   $('deskStart').hidden=!demo;$('deskSetup').hidden=demo||!!info?.configured||!info
   $('deskConnected').hidden=demo||!info?.configured
   $('dupePanel').hidden=demo||!maybe.length
   $('dupes').replaceChildren(...maybe.map(e=>checkline(e.day+' · '+e.name+' · '+dollar(e.cents))))
   status()
   if(!info?.configured)return
   $('forget').hidden=!!info.items.length
   $('sync').disabled=info.paused||!ready()
   text('pauseFeed',info.paused?'Resume':'Pause')
   $('accountList').replaceChildren()
   info.items.forEach((item,j)=>{
     const section=el('section',''),options=[]
     section.append(el('h3','Connection '+(j+1)))
     if(!item.accounts.length)section.append(el('p','No eligible USD accounts found. Refresh accounts or reconnect.'))
     for(const a of item.accounts){
       const l=checkline(a.name+(a.mask?' ••'+a.mask:'')+' · '+a.type,item.ids.includes(a.id))
       section.append(l);options.push([l.firstChild,a.id])
     }
     const label=el('label','Import purchases starting on'),date=document.createElement('input')
     date.type='date';date.className='field';date.value=item.start;date.max=now;date.min=shift(now,-35)
     if(date.value<date.min)date.value=date.min
     label.append(date);section.append(label)
     section.append(btn('Save accounts and sync',()=>run(async()=>{
       if(!date.value||!date.checkValidity())throw Error('Choose a date within the last 35 days.')
       info=await api('select',{key:item.key,start:date.value,ids:options.filter(([c])=>c.checked).map(([,id])=>id)})
       if(!info.paused&&ready())await sync()
       else last='Account selection saved.'
     }),'primary wide'))
     const bar=el('div','','actions')
     bar.append(btn('Refresh accounts',()=>change('accounts',{key:item.key})),btn('Reconnect',()=>start(item.key)),btn('Disconnect',()=>{
       if(confirm('Revoke this Plaid connection? Existing log entries will remain.'))change('remove',{key:item.key})
     }))
     section.append(bar);$('accountList').append(section)
   })
 }
 async function run(fn){
   if(loading)return
   loading=true;failed=false;status();text('deskErr','');text('deskMsg','Working…')
   try{await fn()}
   catch(e){failed=true;text('deskErr',e.message==='Failed to fetch'?'Keep the Daypace window open. Relaunch it if needed.':e.message)}
   finally{loading=false;text('deskMsg','');render()}
 }
 function show(){
   if(!dialog.open){render();dialog.showModal()}
   if(!info&&!loading)run(async()=>{info=await api('status')})
 }
 function change(action,input){run(async()=>{
   info=await api(action,input)
   if(['forget','remove'].includes(action)){last='';maybe=[]}
   if(action==='pause'&&!info.paused&&ready())await sync()
 })}
 $('deskSetup').onsubmit=e=>{
   e.preventDefault()
   const values={client:$('client').value.trim(),secret:$('secret').value.trim(),trial:$('trial').checked}
   $('deskSetup').reset();change('setup',values)
 }
 function linkUI(url){
   $('beginBox').hidden=!!url;$('finishBox').hidden=!url
   if(url)$('hosted').href=url;else $('hosted').removeAttribute('href')
 }
 function start(key){run(async()=>{const r=await api('begin',{key});linkUI(r.url);$('finishBox').scrollIntoView({block:'nearest'})})}
 $('begin').onclick=()=>start()
 $('cancelLink').onclick=()=>linkUI(null)
 $('finish').onclick=()=>run(async()=>{info=await api('finish');linkUI(null);last='Choose the accounts to include.'})
 $('pauseFeed').onclick=()=>change('pause',{paused:!info.paused})
 $('forget').onclick=()=>{if(confirm('Remove the encrypted Plaid keys from this PC?'))change('forget')}
 async function sync(){
   if(demo||!ready()||info.paused)return
   next=Date.now()+4*3600000
   const r=await api('sync')
   if(demo||readonly)throw Error('Save a plan before syncing.')
   const {fresh,possible}=Purchases.filter(r.entries,state)
   if(fresh.length&&!commit({...state,entries:[...fresh,...state.entries]},'Synced '+fresh.length+' purchases'))throw Error('Could not save the new entries. Reopen and retry.')
   maybe=possible
   last=new Date().toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+' · '+fresh.length+' new · '+r.skipped+' excluded'
   if(r.issues.length){next=Date.now()+900000;throw Error(r.issues.join(' '))}
 }
 $('resolve').onclick=()=>{
   const checked=[...$('dupes').querySelectorAll('input')],add=[],ignore=[]
   maybe.forEach((e,i)=>checked[i].checked?add.push(e):ignore.push(e.id))
   if(commit({...state,entries:[...add,...state.entries],ignored:[...(state.ignored||[]),...ignore]},'Matches reviewed')){
     maybe=[];render()
   }
 }
 $('sync').onclick=()=>run(sync)
 const due=()=>{if(!loading&&!demo&&!document.hidden&&!document.querySelector('dialog[open]')&&Date.now()>=next&&ready()&&!info.paused)run(sync)}
 window.addEventListener('focus',due)
 document.addEventListener('visibilitychange',due)
 setInterval(due,60000)
 run(async()=>{info=await api('status');if(!demo&&ready()&&!info.paused)await sync()})
})()
