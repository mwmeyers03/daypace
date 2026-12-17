'use strict'
const {csv,filter}=require('./import.js'),{engine,serverFor}=require('./desktop.cjs')
const assert=require('node:assert/strict'),{dateKey}=require('./pace.js')
const sample='Trans. Date,Post Date,Description,Amount,Category\r\n12/15/2026,12/16/2026,"Shop, Inc",7.50,Merchandise\r\n12/15/2026,12/16/2026,"Shop, Inc",7.50,Merchandise\r\n12/15/2026,12/16/2026,Payment,-300,Payments and Credits\r\n12/15/2026,12/16/2026,Refund,-3.75,Return'
function fake(){
 let memory={items:[]},extra=[]
 let sampleData=[
  {name:'Market',amount:30.25},{name:'DISCOVER E-PAYMENT',amount:500},
  {name:'Refund',amount:-10},{name:'Transfer',amount:500,personal_finance_category:{primary:'TRANSFER_OUT'}},
  {name:'Foreign',amount:13,iso_currency_code:'CAD'},{name:'Gas',amount:1,pending:true},
  {name:'Second account',amount:200,account_id:'other'}
 ]
 const handler=engine({load:()=>memory,save:s=>{memory=s}},async(route,body)=>{
   assert.ok(body.client_id&&body.secret)
   if(route==='link/token/create')return {link_token:'example',hosted_link_url:'https://secure.plaid.com/hl/example'}
   if(route==='link/token/get')return {link_sessions:[{results:{item_add_results:[{public_token:'not-real'}]}}]}
   if(route==='item/public_token/exchange')return {item_id:'example',access_token:'example-token'}
   if(route==='accounts/get')return {accounts:[{account_id:'test',name:'Test Card',type:'credit',mask:'0000',balances:{iso_currency_code:'USD'}}]}
   if(route==='item/remove')return {}
   assert.equal(route,'transactions/get')
   const list=[...sampleData,...extra].map((t,i)=>({transaction_id:'t'+i,account_id:'test',date:dateKey(),iso_currency_code:'USD',...t}))
   return {transactions:list.slice(body.options.offset,body.options.offset+3),total_transactions:list.length}
 })
 return {handler,extra}
}
module.exports={fake,sample}
if(require.main===module)(async()=>{
 const a=await csv(sample,'2026-12-17')
 assert.equal(a.entries.length,2);assert.equal(a.entries[0].name,'Shop, Inc');assert.equal(a.skipped,2)
 assert.notEqual(a.entries[0].id,a.entries[1].id)
 assert.equal(filter(a.entries,{entries:a.entries}).duplicates,2)
 assert.equal(filter(a.entries,{entries:[{...a.entries[0],id:'manual'}]}).possible.length,1)
 assert.equal(filter(a.entries,{entries:[],ignored:[a.entries[0].id]}).fresh.length,1)
 const checking=await csv('Details,Posting Date,Description,Amount,Type,Balance,Check or Slip #\nDEBIT,12/13/2026,DISCOVER E-PAYMENT,-100,ACH_DEBIT,100,\nDEBIT,12/13/2026,Store,-9.50,DEBIT_CARD,90.50,\nCREDIT,12/14/2026,Paycheck,100,ACH_CREDIT,190.50,','2026-12-17')
 assert.equal(checking.entries.length,1);assert.equal(checking.entries[0].cents,950)
 const card=await csv('Transaction Date,Post Date,Description,Category,Type,Amount,Memo\n12/14/2026,12/15/2026,Cafe,Food,Sale,-6.85,\n12/14/2026,12/15/2026,Payment,,Payment,150,','2026-12-17')
 assert.equal(card.entries.length,1);assert.equal(card.entries[0].cents,685)
 const {handler:run,extra}=fake()
 await assert.rejects(run('setup',{trial:false}))
 await run('setup',{trial:true,client:'test-client-id',secret:'not-a-real-key'})
 await run('begin')
 const info=await run('finish')
 assert.ok(!JSON.stringify(info).includes('example-token'))
 await run('select',{key:info.items[0].key,ids:['test'],start:dateKey()})
 const data=await run('sync');assert.equal(data.entries.length,1);assert.equal(data.entries[0].cents,3025)
 extra.push({name:'Second purchase',amount:2.25})
 assert.equal(filter((await run('sync')).entries,data).fresh.length,1)
 await run('pause',{paused:true});await assert.rejects(run('sync'))
 await run('remove',{key:info.items[0].key});await run('forget')
 assert.equal((await run('status')).configured,false)
 console.log('Passed CSV sign handling, duplicates, excluded payments, pending charges, selected accounts, pagination, pause and disconnect.')
})().catch(e=>{console.error(e);process.exit(1)})
