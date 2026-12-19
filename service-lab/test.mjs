import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {model as hall} from './host/model.js'
import {model as stock} from './parts/model.js'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
const {decide,initial}=hall(),date='2028-10-10',rows=initial(date)
const a={name:'Иван',date,time:'18:00',size:2,table:11}
assert.equal(decide(rows,a).status,'Лист ожидания')
assert.equal(decide(rows,{...a,time:'19:30'}).table,11)
assert.equal(decide(rows,{...a,size:5,time:'19:30'}).table,0)
assert.equal(decide(rows,{...a,date:'2028-10-11'}).table,11)
assert.throws(()=>decide([], {...a,size:-1}))
for(let i=1;i<=31;i++){
 const {floor,number}=hall()
 assert.equal(number(i),i<=13?100+i:187+i)
 for(let n=1;n<=21;n++){
 const ok=i<=10?n===1:i<=13?n>=2&&n<=4:i===19?n>=6&&n<=20:n<=6
 assert.equal(decide([],{...a,level:floor(i),table:i,size:n}).table,ok?i:0)
 }
}
assert.equal(decide([],{...a,table:19,size:20}).table,19)
assert.equal(decide([],{...a,table:0,level:2,size:6}).table,14)
const s=stock(),p={name:'Лев',sku:'DT-104',note:'клапан',qty:2,car:'MAN TGX',year:2019}
assert.equal(s.search('клапан МАН TGX').length,1)
assert.equal(s.search('DT-104')[0].sku,p.sku)
assert.equal(s.decide([],p).total,10000)
assert.equal(s.decide([],{...p,car:'DAF XF'}).total,null)
assert.equal(s.decide([],{...p,qty:10}).status,'Под заказ')
assert.throws(()=>s.decide([],{...p,qty:0}))
assert.equal(s.consult('Нужен клапан').list.length,2)
assert.equal(s.consult('на МАН TGX',s.consult('Нужен клапан').state).list[0].sku,p.sku)
assert.equal(s.consult('81639106007').list[0].sku,'53994')
assert.equal(s.consult('мотор на КамАЗ 5490').list.length,1)
assert.equal(s.consult('коробка на Scania').list.length,0)
assert.equal(s.decide([],{...p,sku:'manual'}).status,'Ручной подбор')
assert.equal(s.decide([],{...p,sku:'DT-307',car:'Volvo FH4',year:2023}).total,null)
for(const dir of ['host','parts']){
 const flow=JSON.parse(readFileSync(dir+'/workflow.json'))
 const run=(i,data)=>new Function('$input',flow.nodes[i].parameters.jsCode)({first:()=>data[0],all:()=>data})
 const sample=run(4,run(3,run(2,[])))[0].json
 assert.equal(sample.status,dir==='host'?'Бронь':'Сверить по VIN')
}
const port=process.env.TEST_PORT||'4189'
const server=spawn(process.execPath,['server.mts'],{env:{...process.env,PORT:port,LAB_DB:':memory:'},stdio:['ignore','pipe','inherit']})
try{
 await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('server exited')})])
 async function ask(app,body){
 const r=await fetch('http://127.0.0.1:'+port+'/api/'+app+'?date='+date,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 const data=await r.json();assert.ok(r.ok,JSON.stringify(data));return data
 }
 const id=crypto.randomUUID()
 const first=await ask('host',{...a,id})
 assert.equal(first.row.status,'Лист ожидания')
 assert.equal((await ask('host',{...a,id})).rows.length,10)
 await ask('host',{id:'A0',action:'close'})
 assert.equal((await ask('host',{id,action:'retry'})).rows.find(x=>x.id===id).table,11)
 const banquet={...a,id:crypto.randomUUID(),level:2,table:19,size:20,time:'13:00'}
 assert.equal((await ask('host',banquet)).row.table,19)
 assert.equal((await ask('host',{...banquet,id:crypto.randomUUID(),size:21,time:'15:00'})).row.table,0)
 const desk=hall(),rota=desk.example()
 assert.equal(rota.team.length,8)
 assert.equal(desk.available(rota,'18:00',120).length,7)
 assert.equal(desk.available(rota,'21:00',120).length,3)
 assert.throws(()=>desk.validate({team:[rota.team[0],rota.team[0]],zones:{}}))
 const shifts=(await ask('host',{action:'shift',date,rota})).shifts
 assert.deepEqual(shifts[date].team,rota.team.map(p=>({...p,actual:null})))
 const named=await ask('host',{...a,id:crypto.randomUUID(),time:'15:00',table:12,waiter:'Лиза'})
 assert.equal(named.row.waiter,'Лиза')
 assert.throws(()=>desk.validate({team:[],zones:{}},named.rows))
 const changes=[{d:date,n:'Лиза',actual:510}]
 const result=await ask('host',{action:'hours',changes})
 assert.equal(result.shifts[date].team[3].actual,510)
 assert.throws(()=>desk.logHours(shifts,[{...changes[0],actual:1450}]))
 assert.equal((await ask('host',{action:'shift',date,rota})).shifts[date].team[3].actual,510)
 assert.equal((await ask('host',{action:'finish',id:'A5'})).rows.find(x=>x.id==='A5').waiter,'Илья')
 const order=await ask('parts',{...p,id})
 assert.equal(order.row.total,10000)
 assert.equal((await ask('parts',{action:'close',id})).rows[0].status,'Обработана')
 console.log('OK: restaurant, parts, workflow code, SQLite, HTTP',first.mode)
}finally{server.kill()}

