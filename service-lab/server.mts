import {DatabaseSync} from 'node:sqlite'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {model as restaurant} from './host/model.js'
import {model as warehouse} from './parts/model.js'
const apps={host:restaurant(),parts:warehouse()}
const db=new DatabaseSync(process.env.LAB_DB||'service-hall-v3.sqlite')
db.exec('CREATE TABLE IF NOT EXISTS requests(app TEXT,id TEXT,body TEXT,PRIMARY KEY(app,id))')
const shifts=()=>Object.fromEntries(db.prepare("SELECT id,body FROM requests WHERE app='shift'").all().map(x=>[x.id,JSON.parse(String(x.body))]))
const rows=(app:string)=>db.prepare('SELECT body FROM requests WHERE app=? ORDER BY rowid').all(app).map(x=>JSON.parse(String(x.body)))
const save=(app:string,row:any)=>db.prepare('INSERT OR REPLACE INTO requests VALUES(?,?,?)').run(app,row.id,JSON.stringify(row))
const port=Number(process.env.PORT||4187)
createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 function reply(data:any,status=200){res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
 try{
  const url=new URL(req.url!,'http://127.0.0.1')
  if(!['localhost:'+port,'127.0.0.1:'+port].includes(req.headers.host!))return reply({},403)
  if(url.pathname==='/'){res.writeHead(302,{Location:'/host/'});return res.end()}
  if(/^\/(host|parts)\/(index.html|app.js|model.js|style.css)?$/.test(url.pathname)){
   const path=url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname
   res.setHeader('Content-Type',({'js':'text/javascript','css':'text/css','html':'text/html'} as any)[path.split('.').pop()!]+'; charset=utf-8')
   return res.end(readFileSync(new URL('.'+path,import.meta.url)))
  }
  if(!/^\/api\/(host|parts)$/.test(url.pathname))return reply({},404)
  const app=url.pathname.slice(5) as keyof typeof apps, m=apps[app]
  const date=url.searchParams.get('date')||''
  if(!rows(app).length&&/^\d{4}-\d\d-\d\d$/.test(date))for(const r of m.initial(date))save(app,r)
  if(app==='host'&&!Object.keys(shifts()).length&&/^\d{4}-\d\d-\d\d$/.test(date))save('shift',{id:date,...apps.host.example()})
  const state=()=>({shifts:app==='host'?shifts():undefined,rows:rows(app),mode:process.env.N8N==='1'?'n8n':'Локально'})
  if(req.method==='GET')return reply(state())
  if(req.method!=='POST'||req.headers['content-type']!=='application/json'||(req.headers.origin&&req.headers.origin!=='http://'+req.headers.host))return reply({},403)
  let raw='';req.setEncoding('utf8')
  for await(const chunk of req){raw+=chunk;if(raw.length>16384)throw Error('Слишком длинная заявка')}
  const data=JSON.parse(raw), list=rows(app)
  if(app==='host'&&data.action==='hours'){
   const changed=apps.host.logHours(shifts(),data.changes)
   db.exec('BEGIN')
   try{for(const rota of Object.values(changed))save('shift',rota);db.exec('COMMIT')}
   catch(e){db.exec('ROLLBACK');throw e}
   return reply(state())
  }
  if(app==='host'&&data.action==='shift'){
   if(!/^\d{4}-\d\d-\d\d$/.test(data.date)||new Date(data.date).toISOString().slice(0,10)!==data.date)throw Error('Выберите дату')
   const rota=apps.host.validate(data.rota,list.filter(x=>x.date===data.date))
   const old=shifts()[data.date]?.team||[]
   for(const p of old)if(p.actual!=null&&!rota.team.some(x=>x.name===p.name))throw Error('Сначала снимите отметку часов у '+p.name)
   for(const p of rota.team)p.actual=old.find(x=>x.name===p.name)?.actual??null
   save('shift',{id:data.date,...rota});return reply(state())
  }
  if(app==='host'&&['seat','retry','finish','pay'].includes(data.action)){
   const x=list.find(x=>x.id===data.id)
   if(!x)throw Error('Нет записи')
   if(data.action==='finish'&&x.status==='За столом'){x.waiter=apps.host.assigned(shifts()[x.date],x);x.status='Завершена'}
   if(data.action==='pay'&&x.deposit)x.paid=true
   if(data.action==='seat'&&x.status==='Бронь')x.status='За столом'
   if(data.action==='retry'&&x.status==='Лист ожидания')Object.assign(x,m.decide(list,x))
   save(app,x);return reply(state())
  }
  if(data.action==='close'){
   const target=list.find(x=>x.id===data.id)
   if(!target)throw Error('Запись не найдена')
   target.status=app==='host'?'Отменена':'Обработана';save(app,target);return reply(state())
  }
  const previous=app==='host'&&data.action==='edit'?list.find(x=>x.id===data.id):null
  if((!previous&&!/^[\da-f-]{36}$/.test(data.id))||typeof data.name!=='string'||!data.name.trim()||data.name.length>60)throw Error('Укажите имя')
  if(!previous&&list.some(x=>x.id===data.id))return reply(state())
  const r={id:data.id,name:data.name.trim(),...(app==='host'?{date:data.date,time:data.time,size:+data.size,table:+data.table||0,level:+data.level||1,waiter:String(data.waiter||''),duration:+data.duration||120,deposit:+data.deposit||0,paid:!!data.paid,preorder:String(data.preorder||''),required:!!data.required,notes:String(data.notes||'')}:{sku:data.sku,qty:+data.qty,car:String(data.car||'').slice(0,60),year:+data.year||0,note:String(data.note||'').slice(0,900),city:String(data.city||'').slice(0,60)})}
  let row=m.decide(list,r)
  if(process.env.N8N==='1'){
   const remote=await fetch('http://127.0.0.1:5678/webhook/desk-'+app,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rows:list,request:r}),signal:AbortSignal.timeout(6000)})
   if(!remote.ok)throw Error('Проверьте активность сценария n8n')
   const result=await remote.json() as any
   if(result.status!==row.status||result.id!==row.id||result.table!==row.table||result.total!==row.total)throw Error('Результаты n8n и сервера различаются')
   if(JSON.stringify(list)!==JSON.stringify(rows(app)))throw Error('Данные изменились. Обновите страницу.')
   row.via='n8n'
  }
  if(app==='host'&&row.waiter&&!apps.host.available(shifts()[row.date],row.time,row.duration).some(p=>p.name===row.waiter))throw Error('Сотрудник не работает в это время')
  if(previous?.status==='За столом'){
   if(!row.table)throw Error('Нельзя перенести гостей за занятый стол')
   row.status='За столом'
  }
  save(app,row);reply({...state(),row})
 }catch(e:any){reply({error:e.message==='fetch failed'?'Нет связи с n8n':e.message},400)}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/host/   http://127.0.0.1:'+port+'/parts/'))




