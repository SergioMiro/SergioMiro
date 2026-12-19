import {readFileSync,writeFileSync} from 'node:fs'
for(const app of ['host','parts']){
 const read=f=>readFileSync(app+'/'+f,'utf8')
 const js=read('model.js').replace('export ','')+'\n'+read('app.js').split('\n').slice(1).join('\n')
 const embedded=js.slice(0,js.indexOf('async function sync'))+`
async function sync(data){
 const desk=model()
 if(!data) rows=desk.initial(today)
 ${app==='host'?`if(!data)rotas[today]=desk.example()
 if(data?.action==='hours'){Object.assign(rotas,desk.logHours(rotas,data.changes));render();return {rows}}
 if(data?.action==='shift'){
 try{
 const prev=rotas[data.date]?.team||[]
 for(const p of prev)if(p.actual!=null&&!data.rota.team.some(x=>x.name===p.name))throw Error('Сначала снимите отметку часов у '+p.name)
 for(const p of data.rota.team)p.actual=prev.find(x=>x.name===p.name)?.actual??null
 rotas[data.date]=desk.validate(data.rota,rows.filter(r=>r.date===data.date));render();return {rows}}catch(e){alert(e.message);return}
 }` : ''}
 let row
 if(data){
 const old=rows.find(x=>x.id===data.id)
 if(old){
  if(data.action==='pay')old.paid=true
  if(data.action==='finish')${app==='host'?"{old.waiter=desk.assigned(rotas[old.date],old);old.status='Завершена'}":"old.status='Завершена'"}
  if(data.action==='edit'){row=desk.decide(rows,data);if(old.status==='За столом'){if(!row.table){alert('Стол занят');return}row.status=old.status}Object.assign(old,row)}
  if(data.action==='seat')old.status='За столом'
  if(data.action==='close')old.status='${app==='parts'?'Обработана':'Отменена'}'
  if(data.action==='retry')Object.assign(old,desk.decide(rows,old))
 }else{row=desk.decide(rows,data);rows.push(row)}
 }
 $('#mode').textContent='Демо до перезагрузки'
 render()
 return {rows,row}
}
`+js.slice(js.indexOf('function note'))
 const output=app==='host'?embedded.replace("hour='18:30',level=1","hour='18:30',level=2").replaceAll('localStorage','layoutCache').replace('Демо до перезагрузки','До обновления страницы'):embedded.replace('Демо до перезагрузки','До обновления страницы')
 const bundle=app==='host'?"const layoutCache={getItem:()=>null,setItem:()=>{}};"+output:output
 new Function(bundle)
 writeFileSync(app+'/demo.html',read('index.html').replace('<link rel="stylesheet" href="style.css">','<style>'+read('style.css')+'</style>').replace('<script type="module" src="app.js"></script>',()=>'<script type="module">'+bundle+'</script>'))
}
