const assert=require('node:assert/strict')
const {dateKey,shift,monday,cents,compute,valid}=require('./pace.js')
assert.equal(monday('2026-12-20'),'2026-12-14')
assert.equal(monday('2026-12-21'),'2026-12-21')
assert.equal(shift('2026-03-08',1),'2026-03-09')
assert.equal(shift('2026-12-31',1),'2027-01-01')
for(const [v,n] of [['.25',25],['12.5',1250],['$1,200.01',120001],['-1',0],['1e3',0],['1,2',0],['1.001',0]])assert.equal(cents(v),n)
const s={version:1,budget:8000,weight:3,entries:[]}
const day='2026-12-14'
let r=compute(s,day)
assert.deepEqual(r.forecast,[1000,1000,1000,1000,1000,1500,1500])
s.entries.push({name:'A',day,id:'1',cents:350,held:false})
assert.equal(compute(s,day).room,650)
assert.equal(compute(s,shift(day,1)).room,1092)
s.entries.push({name:'B',day,id:'2',cents:1600,held:true})
assert.equal(compute(s,day).room,450)
assert.equal(compute(s,day).left,6050)
const paid={...s,entries:[s.entries[0],{...s.entries[1],held:false,fromHold:true}]}
assert.equal(compute(paid,day).room,450)
assert.equal(compute(paid,day).left,6050)
assert.deepEqual(compute(paid,day).forecast,compute(s,day).forecast)
s.entries[1].held=false
assert.equal(compute(s,day).left,6050)
assert.equal(compute(s,day).room,0)
assert.equal(compute(s,shift(day,7)).left,8000)
assert.ok(valid(s,day))
assert.ok(!valid({...s,entries:[...s.entries,s.entries[0]]},day))
for(let i=0;i<7;i++)for(let weight=2;weight<=4;weight++)for(const budget of [1,234,8002,13801,99999999]){
 let v=compute({...s,budget,weight},shift(day,i))
 assert.equal(v.forecast.reduce((x,y)=>x+y,0),Math.max(0,v.left))
 assert.ok(v.forecast.every(x=>x>=0&&Number.isInteger(x)))
}
console.log('Passed amounts, rollover, dates, set-asides, overspend, backup validation and cent allocation checks.')
