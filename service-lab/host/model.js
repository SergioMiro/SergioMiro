export function model(){
 const seats=[...Array(10).fill(1),4,4,4,...Array(5).fill(6),20,...Array(12).fill(6)]
 const number=id=>(id<=13?100:187)+id
 const floor=id=>id>13?2:1
 const capacity=id=>id<=10?'1 гость':id<=13?'2–4 гостя':id===19?'6–20 гостей':'4 места · до 6'
 const fits=(id,n)=>id===19?n>=6&&n<=20:id<=10?n===1:id<=13?n>=2&&n<=4:n<=6
 const crew=['Мария','Артём','Лиза','Илья','Анна','Денис']
 const owner=id=>crew[id<1?-1:id<=5?0:id<=10?1:id<=13?2:id<=19?3:id<=25?4:5]
 function time(s){return +s.slice(0,2)*60 + +s.slice(3)}
 const roles=['Администратор','Бармен','Официант']
 const example=()=>({team:['Вера',...crew,'Максим'].map((name,i)=>({name,role:roles[i===0?0:i<=2?1:2],start:i===0?'11:00':i%2?'12:00':'15:00',end:i%2?'22:00':'00:00'})),zones:{}})
 const endOf=p=>p.end==='00:00'?1440:time(p.end)
 const available=(rota,t,duration=1)=>(rota?.team||[]).filter(p=>p.role!==roles[0]&&time(p.start)<=time(t)&&endOf(p)>=time(t)+duration)
 function validate(rota,bookings=[]){
  const {team,zones}=rota
  if(!Array.isArray(team)||team.length>40||!zones||typeof zones!=='object')throw Error('Проверьте состав смены')
  const names=new Set()
  for(const p of team){
   if(!roles.includes(p.role)||typeof p.name!=='string'||!p.name.trim()||p.name.length>30||names.has(p.name.trim().toLowerCase()))throw Error('Введите разные имена сотрудников')
   p.name=p.name.trim();names.add(p.name.toLowerCase())
   if(![p.start,p.end].every(t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t))||endOf(p)<=time(p.start))throw Error(p.name+' · проверьте время окончания')
  }
  for(const r of bookings)if(r.waiter&&!['Отменена','Завершена'].includes(r.status)&&!available(rota,r.time,r.duration).some(p=>p.name===r.waiter))throw Error('Сначала переназначьте бронь на '+r.time+' · '+r.waiter)
  return {team,zones:Object.fromEntries(Object.entries(zones).filter(([id,n])=>seats[+id-1]&&team.some(p=>p.name===n&&p.role!==roles[0])))}
 }
 function logHours(rotas,changes){
  if(!Array.isArray(changes))throw Error('Проверьте отметки')
  const result={}
  for(const {d,n,actual} of changes){
   if(!Object.hasOwn(rotas,d)||!(actual===null||Number.isInteger(actual)&&actual>=0&&actual<=1440))throw Error('Проверьте часы')
   const rota=result[d]??=structuredClone(rotas[d])
   const p=rota.team.find(p=>p.name===n)
   if(!p)throw Error('Состав смены изменился')
   p.actual=actual
  }
  return result
 }
 function assigned(rota,r){
  const n=r.waiter||rota?.zones[r.table]||owner(r.table)
  return available(rota,r.time,r.duration).find(p=>p.name===n)?.name||''
 }
 function overlaps(x,r){return time(x.time)<time(r.time)+(r.duration||120)&&time(r.time)<time(x.time)+(x.duration||120)}
 function decide(rows,r){
  if(!/^\d{4}-\d\d-\d\d$/.test(r.date)||!Number.isFinite(Date.parse(r.date))||new Date(r.date).toISOString().slice(0,10)!==r.date||! /^(1[2-9]|2[0-3]):(00|15|30|45)$/.test(r.time)||!Number.isInteger(r.size)||r.size<1||r.size>30)throw Error('Проверьте дату, время и число гостей')
  const duration=r.duration??120,deposit=r.deposit??0,preorder=String(r.preorder||'').trim()
  if(![60,90,120,150,180,240].includes(duration)||time(r.time)+duration>1440)throw Error('Выберите посадку до полуночи')
  if(!Number.isSafeInteger(deposit)||deposit<0||deposit>1000000)throw Error('Проверьте сумму предоплаты')
  if(r.required&&!preorder)throw Error('Заполните обязательный предзаказ')
  const level=r.level||floor(r.table||1)
  const options=seats.map((n,i)=>i+1).filter(id=>floor(id)===level&&fits(id,r.size)&&!rows.some(x=>x.id!==r.id&&x.date===r.date&&x.table===id&&!['Отменена','Завершена'].includes(x.status)&&overlaps(x,{...r,duration}))).sort((a,b)=>(a===19?99:seats[a-1])-(b===19?99:seats[b-1]))
  const table=r.table?options.find(i=>i===r.table):options[0]
  return {...r,level,duration,deposit,preorder,paid:!!deposit&&!!r.paid,waiter:r.waiter||'',table:table||0,status:table?'Бронь':'Лист ожидания',options}
 }
 function initial(date){
  return [['Алина Орлова','17:30',2,11],['Вадим Котов','18:00',1,3],['София Ларина','18:30',4,13],['Марк Волков','19:00',1,8],['Кира Нова','19:30',1,9],['Глеб Миров','18:15',4,14],['Олег Сомов','18:30',8,19],['Лев Петров','19:15',6,22],['Анна Ким','20:00',2,28]].map(([name,t,size,table],id)=>({...decide([],{name,time:t,size,table,date,id:'A'+id,deposit:size>4?5000:0,paid:id===6,preorder:size>4?'Стейки, овощи на гриле. Подача через 30 минут.':'',required:size>4}),status:id===0||id===5?'За столом':'Бронь'}))
 }
 return {logHours,assigned,roles,example,endOf,available,validate,fits,capacity,seats,decide,initial,time,number,floor,crew,owner,overlaps}
}

