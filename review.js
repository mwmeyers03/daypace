'use strict'
;(()=>{
 let batch=[],serial=0
 $('bank').onclick=()=>{
   $('needPlan').hidden=$('makePlan').hidden=!demo
   $('csvPanel').hidden=demo
   $('sign').value='auto'
   openModal('imports')
   window.dispatchEvent(new Event('daypace-open'))
 }
 $('manageBank').onclick=()=>$('bank').click()
 $('makePlan').onclick=()=>{$('imports').close();$('setup').click()}
 $('imports').addEventListener('close',()=>{
   serial++;batch=[];$('csvList').replaceChildren();$('csvFile').value='';$('review').hidden=true;text('csvError','')
 })
 $('pickCsv').onclick=()=>$('csvFile').click()
 $('csvFile').onchange=$('sign').onchange=async()=>{
   const file=$('csvFile').files[0],n=++serial
   $('review').hidden=true;batch=[];text('csvError','')
   if(!file)return
   try{
     if(file.size>8e6)throw Error('Choose a CSV under 8 MB.')
     const parsed=await Purchases.csv(await file.text(),now,$('sign').value)
     if(n!==serial)return
     const {fresh,possible,duplicates}=Purchases.filter(parsed.entries,state)
     const uncertain=new Set(possible)
     batch=[...fresh,...possible].sort((a,b)=>b.day.localeCompare(a.day)).map(e=>({e,uncertain:uncertain.has(e)}))
     text('csvSummary',(parsed.positive?'Positive':'Negative')+' charges · '+duplicates+' already handled · '+parsed.skipped+' credits, payments or other exclusions · '+parsed.invalid+' unreadable or future rows. Check the selection for bills and purchases already in your opening total. Possible matches are unchecked.')
     $('csvList').replaceChildren()
     for(const b of batch){
       const line=document.createElement('label'),box=document.createElement('input'),desc=document.createElement('span'),small=document.createElement('small'),amt=document.createElement('b')
       b.box=box;box.type='checkbox';box.checked=!b.uncertain;box.onchange=totals
       desc.textContent=b.e.name;small.textContent=b.e.day+(b.uncertain?' · Possible match':'')
       amt.textContent=dollar(b.e.cents);desc.append(small);line.append(box,desc,amt);$('csvList').append(line)
     }
     $('review').hidden=false;totals()
   }catch(e){if(n===serial)text('csvError',e.message)}
 }
 const selected=()=>batch.filter(b=>b.box.checked).map(b=>b.e)
 function totals(){
   const list=selected()
   text('selection',list.length+' of '+batch.length+' selected · '+dollar(sum(list)))
   $('applyCsv').disabled=!list.length
 }
 for(const k of ['allRows','noneRows','thisWeek'])$(k).onclick=()=>{
   for(const b of batch)b.box.checked=k==='allRows'||(k==='thisWeek'&&!b.uncertain&&b.e.day>=view.start)
   totals()
 }
 $('applyCsv').onclick=()=>{
   const list=selected()
   if(!list.length||demo)return
   if(commit({...state,entries:[...list,...state.entries]},'Imported '+list.length+' purchases'))$('imports').close()
   else text('csvError','Could not import. Reopen the dialog and check your browser storage.')
 }
})()
