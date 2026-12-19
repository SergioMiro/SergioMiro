import {model} from './model.js'
const desk=model(), $=s=>document.querySelector(s), today='', f=$('#order')
const money=v=>v.toLocaleString('ru-RU')+' ₽'
let rows=[],state={},messages=[],current,selection,id
async function sync(data){
 const res=await fetch('/api/parts',data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
 const result=await res.json()
 if(!res.ok)throw Error(result.error)
 rows=result.rows; $('#mode').textContent=result.mode;render()
}
function note(e){alert(e.message)}
function add(parent,tag,value,cls=''){
 const el=document.createElement(tag)
 el.textContent=value;el.className=cls;parent.append(el);return el
}
function show(queue){
 $('#desk').hidden=queue;$('#queue').hidden=!queue
 $('#orders').classList.toggle('active',queue);$('#find').classList.toggle('active',!queue)
}
function render(){
 $('#count').textContent=rows.filter(x=>x.status!=='Обработана').length
 const cards=$('#cards');cards.replaceChildren()
 if(!rows.length)add(cards,'p','Заявок пока нет. Откройте подбор и выберите деталь.')
 for(const r of [...rows].reverse()){
  const p=desk.catalog.find(x=>x.sku===r.sku)
  const card=add(cards,'article','')
  add(card,'small',r.status+'  /  № '+r.id.slice(0,6))
  add(card,'h2',(p?p.title+' · '+p.sku:'Запрос по описанию')+' × '+r.qty)
  add(card,'p',[r.car,r.year||'',r.city,p?.spec,r.bin!=='—'?'Ячейка '+r.bin:''].filter(Boolean).join(' · '))
  add(card,'p',r.note||'')
  add(card,'b',r.total?money(r.total)+' без доставки':'Стоимость уточняется')
  if(r.status!=='Обработана')add(card,'button','Завершить обработку','primary').onclick=()=>sync({action:'close',id:r.id}).catch(note)
 }
}
function list(items,title){
 $('#title').textContent=title+' · '+items.length
 const el=$('#list');el.replaceChildren();el.scrollTop=0
 if(!items.length)add(el,'p','Нет совпадений. Проверьте запрос или оставьте описание менеджеру.')
 for(const p of items){
  const btn=add(el,'button','','part'),left=add(btn,'span',''),right=add(btn,'span','')
  add(left,'small',p.car+'   /   '+p.sku)
  add(left,'b',p.title);add(left,'span',p.spec)
  add(right,'b',money(p.price));add(right,'span',p.stock?p.stock+' шт.':'Нет в наличии',p.stock?'ok':'')
  add(right,'strong','Выбрать')
  btn.onclick=()=>openOrder(p)
 }
}
function openOrder(p){
 selection=p;id=crypto.randomUUID();f.reset()
 $('#item').textContent=p?p.title+' · '+p.sku:'Ручной подбор'
 f.elements.city.value=state.city||'';f.elements.car.value=state.vehicle||[state.brand,state.series].filter(Boolean).join(' ').toUpperCase()||p?.car||''
 if(p&&current?.includes(p)&&!state.series&&!state.vehicle)f.elements.car.value=p.car
 f.elements.year.value=state.year||'';f.elements.qty.value=state.qty??1
 f.elements.note.value=messages.join(' / ').slice(-900)||(p?'Сверить применимость по номеру детали':'')
 estimate();$('dialog').showModal()
}
function payload(){
 const data=Object.fromEntries(new FormData(f))
 return {...data,id,name:'Консультант',sku:selection?.sku||'manual',year:+data.year,qty:+data.qty}
}
function estimate(){
 try{
 const r=desk.decide(rows,payload())
 $('#estimate').textContent=r.status+(r.total?' · '+money(r.total)+' без доставки':' · стоимость уточняется')
 }catch(e){$('#estimate').textContent=e.message}
}
f.oninput=estimate
f.onsubmit=async e=>{
 e.preventDefault()
 const button=f.querySelector('.primary');button.disabled=true
 try{desk.decide(rows,payload());await sync(payload());$('dialog').close();reset();show(true)}
 catch(err){note(err)}finally{button.disabled=false}
}
$('#cancel').onclick=()=>$('dialog').close()
function say(text,who='bot'){
 const el=$('#chat');add(el,'p',text,who);el.scrollTop=el.scrollHeight
}
let owner='',generation=0,pending=false
if(location.hash==='#owner'){
 const panel=document.createElement('dialog')
 const heading=add(panel,'h2','Закрытый режим DeepSeek')
 add(panel,'p','Запросы тарифицируются. Введите код доступа DriveTruck, не API-ключ.')
 const input=add(panel,'input','');input.type='password';input.autocomplete='off'
 add(panel,'button','Включить','primary').onclick=()=>{
  if(!/^[a-zA-Z0-9_-]{43}$/.test(input.value)||input.value.startsWith('sk-'))return
  owner=input.value;input.value='';panel.close();panel.remove()
  $('#desk article h2').textContent='DeepSeek · платный режим'
 }
 add(panel,'button','Отмена').onclick=()=>panel.close()
 document.body.append(panel);panel.showModal()
}
async function ask(q){
 if(!q.trim()||pending)return
 messages.push(q);say(q,'user')
 let result
 if(owner){
  const turn=generation
  pending=true;$('#msg').disabled=true;$('#msg').value='';$('#ask button').textContent='Ищу…'
  try{
   const response=await fetch('/api/consult',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+owner},body:JSON.stringify({history:messages.slice(-8)}),signal:AbortSignal.timeout(25000)})
   if(!response.ok)throw Error('offline')
   const data=await response.json()
   result={reply:data.reply,state:data.state,list:desk.catalog.filter(p=>data.skus.includes(p.sku))}
  }catch{
   if(turn===generation)say('ИИ недоступен. Продолжаю поиск по правилам каталога.')
   owner='';$('#desk article h2').textContent='Консультант'
  }finally{pending=false;$('#msg').disabled=false;$('#ask button').textContent='Спросить'}
  if(turn!==generation)return
 }
 result??=desk.consult(q,state);state=result.state
 say(result.reply);$('#filter').value='';current=result.list
 list(current,'Подбор');$('#tips').replaceChildren();$('#msg').value=''
 if(matchMedia('(max-width:760px)').matches)add($('#tips'),'button',current.length?'Смотреть детали':'К ручному подбору').onclick=()=>$('#title').scrollIntoView()
}
function reset(){
 generation++
 state={};messages=[];current=null
 $('#chat').replaceChildren();$('#tips').replaceChildren();$('#filter').value='';$('#msg').value=''
 say('Здравствуйте! Какую деталь ищете? Напишите марку и модель грузовика или номер с детали.')
 for(const q of ['Клапан на MAN TGX','Мотор на КамАЗ 5490','81639106007'])add($('#tips'),'button',q).onclick=()=>ask(q)
 list(desk.catalog,'Каталог')
}
$('#filter').oninput=e=>list(desk.search(e.target.value),'Каталог')
$('#all').onclick=()=>{$('#filter').value='';list(desk.catalog,'Каталог')}
$('#manual').onclick=()=>{openOrder();if(!messages.length)f.elements.note.value=$('#filter').value;estimate()}
$('#ask').onsubmit=e=>{e.preventDefault();ask($('#msg').value)}
$('#reset').onclick=reset;$('#orders').onclick=()=>show(true);$('#find').onclick=()=>show(false)
reset();sync().catch(note)
