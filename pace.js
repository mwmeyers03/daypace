'use strict'
// Dates are local calendar labels. Arithmetic uses UTC days to avoid DST boundaries.
const Pace = (() => {
  const dateKey = (date = new Date()) => [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-')
  const shift = (date,n) => new Date(Date.parse(date+'T00:00:00Z')+86400000*n).toISOString().slice(0,10)
  const index = date => (new Date(date+'T00:00:00Z').getUTCDay()+6)%7
  const monday = date => shift(date,-index(date))
  const sum = items => items.reduce((v,item)=>v+item.cents,0)
  function cents(text){
    const s=String(text).trim().replace(/^\$\s*/,'')
    if(!/^(?:(?:\d{1,6}|\d{1,3},\d{3})(?:\.\d{0,2})?|\.\d{1,2})$/.test(s))return 0
    const [d,f='']=s.replaceAll(',','').split('.')
    return Number(d)*100+Number(f.padEnd(2,'0'))
  }
  // Allocate integer cents by cumulative weight so the last day receives the balance.
  function split(amount,from,w){
    let total=0,used=0
    const slices=Array(7).fill(0)
    for(let k=from;k<7;k++)total+=k<5?2:w
    for(let k=from;k<7;k++){
      used+=k<5?2:w
      slices[k]=Math.floor(Math.max(0,amount)*used/total)-sumValues(slices)
    }
    return slices
  }
  const sumValues=arr=>arr.reduce((a,b)=>a+b,0)
  function compute(state,date){
    const start=monday(date),i=index(date),week=state.entries.filter(e=>monday(e.day)===start)
    const held=sum(week.filter(e=>e.held)),actual=week.filter(e=>!e.held)
    const days=Array.from({length:7},(_,n)=>sum(actual.filter(e=>e.day===shift(start,n))))
    const paidToday=sum(actual.filter(e=>e.day===date&&e.fromHold))
    const spent=sumValues(days),today=days[i]-paidToday,left=state.budget-held-spent
    const cap=split(left+today,i,state.weight)[i],room=Math.max(0,cap-today)
    // Forecast after spending the rest of today's allowance.
    const forecast=split(left-room,i+1,state.weight)
    forecast[i]=room
    return {start,i,held,days,week,spent,today,left,cap,room,forecast}
  }
  function valid(o,date){
    if(o?.ignored!==undefined&&(!Array.isArray(o.ignored)||o.ignored.length>100000||o.ignored.some(v=>typeof v!=='string'||!/^(bank|csv)_[a-f0-9]{32}$/.test(v))))return false
    if(!o||o.version!==1||![2,3,4].includes(o.weight)||!Number.isInteger(o.budget)||o.budget<1||o.budget>99999999||!Array.isArray(o.entries)||o.entries.length>100000)return false
    const ids=new Set()
    for(const e of o.entries){
      if(!e||typeof e.id!=='string'||!/^[\w-]{1,80}$/.test(e.id)||ids.has(e.id)||typeof e.name!=='string'||e.name.length>60||!Number.isInteger(e.cents)||e.cents<1||e.cents>99999999||typeof e.held!=='boolean'||typeof e.day!=='string'||!/^\d{4}-\d\d-\d\d$/.test(e.day))return false
      if(e.fromHold!==undefined&&(typeof e.fromHold!=='boolean'||(e.held&&e.fromHold)))return false
      if(!Number.isFinite(Date.parse(e.day))||shift(e.day,0)!==e.day||e.day>date)return false
      ids.add(e.id)
    }
    return true
  }
  return {dateKey,shift,index,monday,cents,compute,valid,sum,split}
})()
if(typeof module!=='undefined')module.exports=Pace
