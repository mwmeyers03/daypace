'use strict'
const $=id=>document.getElementById(id),{dateKey,shift,monday,index,cents,compute,valid,sum}=Pace
const paths={
 bank:'M2 8l10-5 10 5v2H2zM5 12v6m5-6v6m4-6v6m5-6v6M2 21h20',
 history:'M3 11a9 9 0 1 1 2 7M3 4v7h7m2-4v5l3 2',
 settings:'M3 6h4m4 0h10M3 12h11m4 0h3M3 18h6m4 0h8M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M13 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 more:'M5 12h.1M12 12h.1M19 12h.1',arrow:'M4 12h16m-6-6 6 6-6 6',plus:'M5 12h14M12 5v14',
 bookmark:'M5 3h14v18l-7-5-7 5Z',help:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0 M9.2 9a2.8 2.8 0 1 1 4 2.6Q12 12 12 14m0 3v.01',
 device:'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2M11 18h2',
 bag:'M5 8h14l1 13H4ZM9 10V6a3 3 0 1 1 6 0v4',
 cup:'M4 8h13v6q0 6-6 6h-1q-6 0-6-6ZM17 10h1a3 3 0 0 1 0 6h-1M7 3v2m4-2v2',
 meal:'M5 3v5q0 3 3 3t3-3V3M8 3v18m10 0V3q-4 3-4 10h4',
 ride:'M3 17h18v-6l-3-6H6l-3 6Zm0-6h18m-15 3h1m10 0h1M5 17v3m14-3v3'
}
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path '+(k==='more'?'style="stroke-width:3.3"':'')+' d="'+paths[k]+'"/></svg>'
document.querySelectorAll('[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon))
const storeKey='daypace:personal:v1',text=(id,s)=>$(id).textContent=s
const dollar=v=>(v<0?'−':'')+'$'+(Math.abs(v)/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
const short=v=>v>=100000?'$'+Number((v/100000).toFixed(1))+'k':dollar(v).replace(/\.00$/,'')
const stamp=(day,options={month:'short',day:'numeric'})=>new Date(day+'T12:00:00').toLocaleDateString('en-US',options)
const id=()=>crypto.randomUUID()
const row=(name,cents,day,held=false)=>({id:id(),name,cents,day,held})
const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
let now=dateKey(),state,demo=true,view,lastSaved=null,readonly=false,undoFn=null,toastTimer,editing,restored
function sample(){
 const before=shift(now,-1),d=index(now)
 let entries=[row('Weekend dinner',3500,now,true),row('Coffee',475,now)]
 if(d>0)entries.push(row('Lunch',1375,before),row('Groceries',3120,before))
 if(d>1)entries.push(row('Gas',2800,shift(now,-2)))
 return {budget:22000,weight:3,version:1,entries}
}
function warn(s){$('warn').hidden=!s;text('warn',s)}
function read(){
 try{
   const raw=localStorage.getItem(storeKey)
   if(raw){
     const s=JSON.parse(raw)
     if(!valid(s,now))throw Error()
     state=s;demo=false
   }else{state=sample();demo=true}
   lastSaved=raw;readonly=false;warn('')
 }catch{
   demo=true;state=sample();readonly=true
   warn('Storage is blocked or the saved log could not be read. Preview only. Your existing log has not been changed.')
 }
}
function toast(s,fn){
 clearTimeout(toastTimer);undoFn=fn;$('undo').hidden=!fn
 $('toast').querySelector('span').textContent=s;$('toast').hidden=false
 toastTimer=setTimeout(()=>{$('toast').hidden=true;undoFn=null},6000)
}
$('undo').onclick=()=>{if(undoFn)undoFn()}
function commit(next,message,permanent=false,undo=true){
 const prev=state,preview=demo,save=permanent||!demo
 if(!valid(next,now)){warn('Could not save these values. Check the amount and date.');return false}
 if(save){
   if(readonly)return false
   try{
     if(localStorage.getItem(storeKey)!==lastSaved){read();paint();warn('Your log changed in another tab. Review it before trying again.');return false}
     const raw=JSON.stringify(next);localStorage.setItem(storeKey,raw);lastSaved=raw;demo=false;warn('')
   }catch{warn('The browser could not save this change. Check your storage settings or save a backup.');return false}
 }
 state=next;paint()
 toast((demo?'Demo only · ':'')+message,undo&&preview===demo?()=>commit(prev,'Change undone',false,false):null)
 return true
}
function paint(){
 view=compute(state,now)
 const {spent,held,left,room,today,start,i,days:actual,forecast,week}=view
 $('preview').hidden=!demo
 $('setup').disabled=$('settings').disabled=$('restore').disabled=readonly
 text('persist',demo?'Sample data · Changes won’t save':'Saved in this browser')
 text('date',stamp(now,{weekday:'long',month:'long',day:'numeric'}))
 const over=left<0?-left:today-view.cap
 text('balance',dollar(over>0?over:room));$('balance').classList.toggle('long',$('balance').textContent.length>8)
 text('label',left<0?'Over this week’s budget':over>0?'Over today’s pace':'Left for today')
 const rollover=left>=0&&i<6?Pace.split(left,i+1,state.weight)[i+1]:0
 text('carry',left<0?'Reduce your set-asides or update your plan.':i===6?'Your weekly amount resets tomorrow.':dollar(rollover)+' for tomorrow if you stop here.')
 text('dates',stamp(start)+' – '+stamp(shift(start,6)))
 text('spent',dollar(spent));text('reserved',dollar(held));text('free',dollar(left));$('free').classList.toggle('bad',left<0)
 text('limit',short(state.budget)+' weekly budget')
 const max=Math.max(spent+held,state.budget)
 $('usedBar').style.width=spent/max*100+'%';$('heldBar').style.width=held/max*100+'%'
 const heights=actual.map((v,k)=>v+forecast[k]),peak=Math.max(1,...heights)
 $('bars').replaceChildren()
 days.forEach((label,k)=>{
   const box=document.createElement('div'),v=k<i?actual[k]:forecast[k]
   box.className='day'+(k===i?' current':'')
   box.title=stamp(shift(start,k))+' · '+dollar(actual[k])+' spent'+(k>=i?' · '+dollar(forecast[k])+' remaining':'')
   const bar=(v,kind)=>v?'<span class="'+kind+'" style="height:'+Math.max(3,100*v/peak)+'%"></span>':''
   box.innerHTML='<b>'+short(v)+'</b><div class="stack">'+bar(forecast[k],k===i?'now':'future')+bar(actual[k],'used')+'</div><span>'+(k===i?'Today':label)+'</span>'
   $('bars').append(box)
 })
 $('items').replaceChildren()
 const list=week.slice().sort((a,b)=>Number(b.held)-Number(a.held)||b.day.localeCompare(a.day))
 list.forEach(e=>$('items').append(item(e)))
 if(!list.length)$('items').innerHTML='<p class="empty">Nothing logged yet.<br>Check a price or set money aside for a plan.</p>'
 $('picks').replaceChildren()
 const unique=new Set(),picks=[]
 for(const e of state.entries){
   if(!e.held&&e.name&&!unique.has(e.name)&&!e.name.startsWith('Opening ')){
     unique.add(e.name);picks.push([e.name,e.cents])
     if(picks.length===3)break
   }
 }
 for(const v of [500,1000,2000,5000])if(picks.length<3&&!picks.some(p=>p[1]===v))picks.push(['',v])
 for(const [name,v] of picks){
   const b=document.createElement('button');b.type='button'
   b.textContent=(name?name+' ':'')+short(v);b.title=b.textContent
   b.onclick=()=>{$('price').value=(v/100).toFixed(2);$('note').value=name;effect()}
   $('picks').append(b)
 }
 effect()
}
function effect(){
 const v=cents($('price').value),{room,left,i}=view,s=$('price').value.trim()
 $('clear').hidden=!s&&!$('note').value;$('effect').classList.toggle('bad',!!s&&(!v||v>room))
 if(!s)return text('effect','Type a price to see the impact before you spend.')
 if(!v)return text('effect','Enter a positive price with up to two decimal places.')
 if(v>left)return text('effect','That puts you '+dollar(v-left)+' over this week’s budget.')
 const first=v<=room?dollar(room-v)+' left today':dollar(v-room)+' over today’s pace'
 if(i===6)return text('effect',first+' · Weekly reset tomorrow.')
 const after=Pace.split(left-v,i+1,state.weight)
 const weekend=i<5?' · '+dollar(after[5]+after[6])+' for the weekend':''
 text('effect',first+'. If you stop there, '+dollar(after[i+1])+' tomorrow'+weekend+'.')
}
function item(e,archive=false){
 const el=document.createElement('div');el.className='line'+(e.held?' held':'')
 const b=document.createElement('button');b.className='detail'
 const kind=e.held?'bookmark':/coffee|tea|latte/i.test(e.name)?'cup':/lunch|dinner|food|breakfast/i.test(e.name)?'meal':/gas|uber|parking/i.test(e.name)?'ride':'bag'
 b.innerHTML='<span class="tile">'+icon(kind)+'</span><span class="desc"></span><strong>'+dollar(e.cents)+'</strong>'
 const desc=b.querySelector('.desc'),small=document.createElement('small')
 desc.textContent=e.name||(e.held?'Set aside':'Purchase')
 small.textContent=(e.held?(monday(e.day)===view.start?'Set aside · ':'Expired · '):e.fromHold?'Paid from set-aside · ':e.id.startsWith('bank_')?'Synced · ':e.id.startsWith('csv_')?'Imported · ':'')+(e.day===now?'Today':stamp(e.day))
 desc.append(small);b.onclick=()=>{if(archive)$('archive').close();openEdit(e)}
 el.append(b)
 if(e.held&&monday(e.day)===view.start&&!archive){
   const paid=document.createElement('button');paid.className='small';paid.textContent='Paid';paid.title='Mark as purchased today'
   paid.onclick=()=>commit({...state,entries:[{...e,held:false,fromHold:true,day:now},...state.entries.filter(x=>x.id!==e.id)]},'Marked as paid')
   el.append(paid)
 }
 return el
}
$('price').oninput=$('note').oninput=effect
function clear(){$('entry').reset();effect()}
$('clear').onclick=clear
function add(held){
 const value=cents($('price').value)
 if(!value){$('price').focus();text('effect','Enter a price first.');return}
 const e=row($('note').value.trim(),value,now,held)
 if(commit({...state,entries:[e,...state.entries]},dollar(value)+(held?' set aside':' logged')))clear()
}
$('entry').onsubmit=e=>{e.preventDefault();add(false)}
$('hold').onclick=()=>add(true)
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close())
function openModal(k){
 const d=$(k);if(d.querySelector('.err'))d.querySelector('.err').textContent=''
 d.showModal();d.scrollTop=0
}
$('setup').onclick=$('settings').onclick=()=>{
 $('planForm').reset();$('amount').value=demo?'':(state.budget/100).toFixed(2);$('weight').value=String(state.weight)
 $('alreadyLabel').hidden=!demo;$('todayWrap').hidden=!demo||index(now)===0
 text('planInfo',demo?'Saving starts a private log in this browser and discards the sample. Your amount renews every Monday.':'Changes apply to this week and future weeks. Your log stays intact.')
 openModal('plan')
}
const error=(k,s)=>$(k).querySelector('.err').textContent=s
$('planForm').onsubmit=e=>{
 e.preventDefault()
 const budget=cents($('amount').value),already=cents($('already').value),today=index(now)?cents($('todayAmount').value):already
 if(!budget)return error('plan','Enter a positive weekly amount.')
 const optional=v=>!v.trim()||/^0+(\.0{0,2})?$/.test(v.trim())||cents(v)
 if(!optional($('already').value)||!optional($('todayAmount').value)||today>already)return error('plan','Check your spending amounts. Today must be included in the weekly total.')
 const entries=demo?[]:state.entries
 if(demo&&today)entries.push(row('Opening spend today',today,now))
 if(demo&&already>today)entries.push(row('Opening spend earlier',already-today,shift(now,-1)))
 if(commit({version:1,budget,weight:+$('weight').value,entries,ignored:demo?[]:state.ignored||[]},demo?'Weekly plan started':'Weekly plan updated',true)){
   $('plan').close();clear()
 }else error('plan','Unable to save. Check your browser’s storage settings.')
}
function openEdit(e){
 editing=e
 text('editTitle',!e?'Add a purchase':e.held?'Edit set-aside':'Edit purchase')
 $('editPrice').value=e?(e.cents/100).toFixed(2):'';$('editNote').value=e?.name||''
 $('editDay').max=now;$('editDay').value=e?.day||shift(now,-1)
 $('remove').hidden=!e;text('remove',e?.held?'Release':'Delete')
 text('editInfo',e?.held?'Set-asides apply only to the week of the date shown.':'Choose the date you made the purchase.')
 openModal('edit')
}
$('backdate').onclick=()=>openEdit(null)
$('editForm').onsubmit=e=>{
 e.preventDefault()
 const v=cents($('editPrice').value),day=$('editDay').value
 if(!v||day>now||!day)return error('edit','Check the amount and date.')
 const updated=row($('editNote').value.trim(),v,day,editing?.held||false)
 if(editing)updated.id=editing.id
 if(editing?.fromHold)updated.fromHold=true
 if(commit({...state,entries:[updated,...state.entries.filter(x=>x.id!==editing?.id)]},editing?'Entry updated':'Purchase added'))$('edit').close()
}
$('remove').onclick=()=>{
 if(!editing)return
 const ignored=state.ignored||[]
 if(commit({...state,entries:state.entries.filter(x=>x.id!==editing.id),ignored:/^(bank|csv)_/.test(editing.id)?[...ignored,editing.id]:ignored},editing.held?'Set-aside released':'Entry removed'))$('edit').close()
}
$('history').onclick=()=>{
 const root=$('past');root.replaceChildren()
 const groups=new Map()
 for(const e of state.entries.slice().sort((a,b)=>b.day.localeCompare(a.day))){
   const key=monday(e.day);if(!groups.has(key))groups.set(key,[])
   groups.get(key).push(e)
 }
 if(!groups.size)root.textContent='No purchases recorded yet.'
 for(const [date,entries] of groups){
   const h=document.createElement('h3')
   h.textContent=stamp(date,{month:'short',day:'numeric',year:'numeric'})+' · '+dollar(sum(entries.filter(x=>!x.held)))+' spent'
   root.append(h);entries.forEach(e=>root.append(item(e,true)))
 }
 openModal('archive')
}
$('backup').onclick=$('about').onclick=$('more').onclick=()=>{$('saveData').disabled=demo;openModal('info')}
$('saveData').onclick=()=>{
 if(demo)return
 const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}))
 const a=document.createElement('a');a.href=url;a.download='Daypace-'+now+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
$('restore').onclick=()=>$('upload').click()
$('upload').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return
 try{
   if(f.size>20e6)throw Error()
   const s=JSON.parse(await f.text())
   if(!valid(s,now))throw Error()
   restored={version:1,weight:s.weight,budget:s.budget,ignored:s.ignored||[],entries:s.entries.map(({id,name,day,cents,held,fromHold})=>({id,name,day,cents,held,fromHold}))}
   text('confirmText','Replace this browser’s plan and log with '+s.entries.length+' entries and a '+dollar(s.budget)+' weekly amount? Save a backup first if you want to keep your current entries.')
   $('info').close();openModal('confirm')
 }catch{error('info','Could not read a valid Daypace backup. Your log is unchanged.')}
}
$('replace').onclick=()=>{if(restored&&commit(restored,'Backup restored',true)){$('confirm').close();restored=null;clear()}}
function refresh(){
 const day=dateKey()
 if(day===now)return
 now=day;read();paint();$('toast').hidden=true
 document.querySelectorAll('dialog[open]').forEach(d=>d.close())
}
window.addEventListener('storage',e=>{
 if(e.key===storeKey||!e.key){
   document.querySelectorAll('dialog[open]').forEach(d=>d.close())
   read();paint();toast('Updated from another tab')
 }
})
window.addEventListener('focus',refresh)
document.addEventListener('visibilitychange',refresh)
setInterval(refresh,15000)
read();paint()
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>warn('Offline access is unavailable in this browser.'))

