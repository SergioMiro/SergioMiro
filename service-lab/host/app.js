import {model} from './model.js'
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const now=new Date(),today=new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
let rows=[],busy=false
async function sync(data){
 if(busy)return
 busy=true
 try{
 const response=await fetch('/api'+location.pathname.replace(/\/(index.html)?$/,'')+'?date='+today,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
 const result=await response.json()
 if(result.error)throw Error(result.error)
 rotas=result.shifts;rows=result.rows;$('#mode').textContent=result.mode;render()
 return result
 }catch(e){alert(e.message)}finally{busy=false}
}
function note(txt){$('#message').textContent=txt;clearTimeout(note.timer);note.timer=setTimeout(()=>$('#message').textContent='',4500)}

const {roles,available,endOf,example,fits,capacity,seats,time,decide,number,floor,crew,owner}=model(),day=$('#day'),form=$('form'),dialog=$('dialog'),input=k=>form.elements.namedItem(k)
day.value=today
let hour='18:30',level=1,key,edit=false,moving=false
const fmt=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')
const hours=Array.from({length:45},(_,i)=>fmt(720+15*i))
const plan=$('#plan'),pos=JSON.parse(localStorage.getItem('hall-layout-v3')||'{}')
let rotas={}
const rota=()=>rotas[day.value]||{team:[],zones:{}}
const staff=(id,d=day.value,t=hour,duration=1)=>{
 if(!id)return ''
 const current=rotas[d],list=available(current,t,duration)
 const wanted=current?.zones[id]??owner(id)
 return list.find(p=>p.name===wanted)?.name||''
}
const who=r=>r.waiter||(r.status==='Завершена'?'':staff(r.table,r.date,r.time,r.duration))||'Не назначен'
const opt=(x,t=x)=>'<option value="'+x+'">'+t+'</option>'
$('#clock').innerHTML=input('time').innerHTML=hours.map(x=>opt(x)).join('')
input('duration').innerHTML=[60,90,120,150,180,240].map(x=>opt(x,x+' мин')).join('')
function waiters(selected=input('waiter').value){
 const list=available(rotas[input('date').value],input('time').value,+input('duration').value)
 const select=input('waiter')
 select.replaceChildren(new Option(list.length?'По распределению столов':'Нет сотрудников на весь визит',''),...list.map(p=>new Option(p.name+' · '+p.role+' · '+p.start+'–'+p.end,p.name)))
 if(list.some(p=>p.name===selected))select.value=selected
}
function tables(){
 input('table').innerHTML=opt(0,'Автоподбор')+seats.map((n,i)=>floor(i+1)===+input('level').value?opt(i+1,number(i+1)+' · '+capacity(i+1)):'').join('')
}
function book(table=0,r=null,start=hour,length=120){
 key=r?.id||crypto.randomUUID();edit=!!r
 form.reset();$("#extras").open=!!(r?.preorder||r?.deposit||r?.notes||r?.required);form.hidden=false;$('#detail').innerHTML='';$('#title').textContent=r?'Изменить бронь':'Новая бронь'
 input('level').value=level;tables()
 const fields={date:day.value,time:start,table,size:table===19?6:table&&table<=10?1:level===2?4:2,duration:length,...r}
 for(const k of ['date','name','time','duration','size','table','preorder','waiter','notes','deposit'])if(fields[k]!=null)input(k).value=fields[k]
 for(const k of ['required','paid'])input(k).checked=!!fields[k]
 waiters(r?.waiter||"");hint();if(!dialog.open)dialog.showModal();dialog.scrollTop=0
}
function data(){
 const d=Object.fromEntries(new FormData(form))
 for(const k of ['size','level','table','duration','deposit'])d[k]=+d[k]
 return {...d,id:key,paid:input('paid').checked,required:input('required').checked,action:edit?'edit':'new'}
}
function hint(){
 const d=data()
 try{
 if(d.table&&!fits(d.table,d.size))throw Error('№'+number(d.table)+' · '+capacity(d.table)+'. Измените число гостей или выберите другой стол.')
 const x=decide(rows,d);$('#hint').textContent=x.table?'Стол '+number(x.table)+' · '+who(x)+' · до '+fmt(time(x.time)+x.duration):'Мест для этой посадки нет. Заявка попадёт в лист ожидания.';form.querySelector('button').disabled=false}
 catch(e){$('#hint').textContent=e.message;form.querySelector('button').disabled=true}
}
form.oninput=e=>{if(e.target===input('level'))tables();if(['time','duration','date'].includes(e.target.name))waiters();hint()}
form.onsubmit=async e=>{e.preventDefault();const r=data(),a=await sync(r);if(a){dialog.close();day.value=r.date;hour=r.time;level=r.level;$('#filter').value='Все';$('#find').value='';render();note(a.row?.status||'Сохранено')}}
const pay=r=>r.deposit?(r.paid?'Внесено ':'Ожидаем ')+r.deposit+' ₽':'Без предоплаты'
function view(r){
 form.hidden=true;$('#title').textContent=r.name
 const btn=(act,t)=>'<button data-act="'+act+'">'+t+'</button>'
 const done=['Отменена','Завершена'].includes(r.status)
 $('#detail').innerHTML='<p>'+esc(r.date)+' · '+r.time+' – '+fmt(time(r.time)+r.duration)+' · гостей '+r.size+'\n'+(r.table?'Стол '+number(r.table)+' · '+esc(who(r)):'Лист ожидания')+'</p><p>'+pay(r)+'\n'+(r.preorder?'Предзаказ · '+esc(r.preorder):'Без предзаказа')+'\n'+esc(r.notes||'')+'</p><div class="flex">'+(done?r.status:(r.status==='Бронь'?btn('seat','Посадить гостей'):r.status==='За столом'?btn('finish','Завершить визит'):btn('retry','Проверить места'))+btn('edit','Изменить')+(r.deposit&&!r.paid?btn('pay','Отметить оплату'):'')+(r.status==='За столом'?'':btn('close','Отменить бронь')))+'</div>'
 all('[data-act]').forEach(b=>b.onclick=async()=>{const action=b.dataset.act;if(action==='edit')return book(r.table,r)
 if(action==='close'&&!confirm('Отменить бронь?'))return
 const a=await sync({action,id:r.id});if(a){dialog.close();note(a.rows.find(x=>x.id===r.id).status)}})
 dialog.showModal()
}
const zones=[
 [[8,81],[16,81],[24,81],[32,81],[40,81],[49,65],[49,54],[49,43],[49,32],[49,21],[84,31],[84,51],[84,71]],
 [[85,26],[85,44],[85,62],[68,68],[53,68],[48,39],[89,88],[75.5,88],[62,88],[48.5,88],[35,88],[21.5,88],[8,88],[8,72.5],[8,57],[8,41.5],[8,26],[8,10.5]]
]
const groups=[[['У окна',1,5],['У бара',6,10],['Диваны',11,13]],[['Основной зал',14,19],['Фасад',20,25],['Боковые окна',26,31]]]
function drawing(){
 const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
 const steps=(x,y)=>'<g transform="translate('+x+' '+y+')"><rect width="135" height="66" fill="#e4d9c6" stroke="#998a76"/>'+repeat(10,i=>'<path stroke="#baac98" d="M'+(7+i*13)+' 0v66"/>')+'</g>'
 const plant=(x,y,n)=>'<g transform="translate('+x+' '+y+')"><rect x="-14" y="-9" width="'+(n*22+6)+'" height="18" rx="5" fill="#705444"/>'+repeat(n,i=>'<g transform="translate('+i*22+' 0) rotate('+i*47+')">'+repeat(7,k=>'<ellipse rx="5" ry="10" cy="-6" transform="rotate('+k*51+')" fill="'+['#617454','#849468','#475c43','#a2ac7d'][k%4]+'"/>')+'</g>')+'</g>'
 const label=(x,y,t,c='')=>'<span class="tag '+c+'" style="left:'+x+'%;top:'+y+'%">'+t+'</span>'
 const first=level===1
 return `<svg viewBox="0 0 1000 760" aria-hidden="true">
 <defs><pattern id="oak" width="72" height="144" patternUnits="userSpaceOnUse"><rect width="72" height="144" fill="#f4ecdf"/><path d="M0 0v144M36 0v144M0 45h36M36 117h36" stroke="#eadecd"/></pattern></defs>
 <g fill="url(#oak)" stroke="#5d5144" stroke-width="6" stroke-linejoin="round">${first?
 '<path d="M455 735H17V557H320V25H570V88H980V735H595"/>':
 '<path d="M700 23H20V738H979V23H790"/>'}</g>
 ${first?`<path d="M24 730H445" class="glass"/>
 <path d="M327 118H419Q443 118 443 142V514Q443 538 419 538H393V161H327Z M33 661H436V710H33Z" fill="#916347" stroke="#705041" stroke-width="4"/>
 <path d="M320 116H570V88" stroke="#655445" stroke-width="5" fill="none"/>
 <g fill="#90583e" stroke="#71402a" stroke-width="2"><rect x="882" y="164" width="89" height="448" rx="16"/><rect x="949" y="167" width="20" height="442" rx="9" fill="#73412e"/><path d="M883 312H949M883 462H949" fill="none"/></g><rect x="712" y="645" width="185" height="46" rx="11" fill="#a97a59"/>
 ${steps(820,92)}${plant(660,110,5)}${plant(670,670,2)}
 <path d="M455 735v-97a97 97 0 0 1 97 97" stroke="#998878" stroke-width="2" fill="none"/>`:
 `<path d="M25 31V733H950" class="glass"/>
 <path d="M157 134V585M246 589H778M947 147V602" stroke="#806e59" fill="none" stroke-width="8" stroke-linecap="round"/>
 <rect x="203" y="38" width="195" height="65" rx="9" fill="#60463b"/><rect x="405" y="38" width="235" height="65" rx="9" fill="#93684b"/>
 ${steps(820,37)}
 <rect x="942" y="614" width="34" height="115" fill="#66483c" rx="5"/>
 ${[220,516].map(x=>[149,444].map(y=>plant(x,y,11)).join('')).join('')}
 ${[213,746].map(x=>'<g transform="translate('+x+' 194) rotate(90)">'+plant(0,0,10)+'</g>').join('')}`}
 </svg>`+(first?
 label(44.5,9,'WC')+label(41.8,43,'Барная стойка','light vertical')+label(53,95,'Вход')+label(80.5,88,'Хостес','light')+label(88.7,16.5,'На 2 этаж','step')+
 '<div class="guide"><small>ПЕРВЫЙ ЭТАЖ</small><h2>Барный зал</h2><p>101–105 · У окна<br>106–110 · У бара</p>По одному гостю<p>111–113 · Диваны</p>От 2 до 4 гостей</div>':
 label(30,9.3,'Гриль и смокер','light')+label(52,9.3,'Бар','light')+label(74.5,6,'Кухня')+label(88.7,9,'На 1 этаж','step')+label(95.9,88.4,'Винный шкаф','light vertical'))
}
function drag(b,id,e){
 e.preventDefault();b.setPointerCapture(e.pointerId)
 const rect=plan.getBoundingClientRect()
 b.onpointermove=ev=>{
 const x=Math.min(94,Math.max(6,100*(ev.clientX-rect.left)/rect.width)),y=Math.min(90,Math.max(10,100*(ev.clientY-rect.top)/rect.height))
 b.style.left=x+'%';b.style.top=y+'%'}
 b.onpointerup=()=>{b.onpointermove=null;const xy=[parseFloat(b.style.left),parseFloat(b.style.top)]
 const box=b.getBoundingClientRect()
 if(box.left<rect.left||box.right>rect.right||all('.table').some(t=>{const q=t.getBoundingClientRect();return t!==b&&box.left<q.right+5&&box.right>q.left-5&&box.bottom>q.top-15&&box.top<q.bottom+15}))note('Слишком близко к другому столу')
 else{pos[id]=xy;localStorage.setItem('hall-layout-v3',JSON.stringify(pos))}render()}
}

let journal=false, focusTime='',lastFloor=0
const board=$('#board')
function switchView(value){
 journal=value
 $('#desk').classList.toggle('journal',journal)
 $('#sheet').hidden=!journal
 $('#mapView').hidden=journal
 $('#planTab').setAttribute('aria-pressed',String(!journal))
 $('#journalTab').setAttribute('aria-pressed',String(journal))
 $('h1').textContent=journal?'Журнал броней':'План посадки'
 focusTime=''
 render()
}
$('#planTab').onclick=()=>switchView(false)
$('#journalTab').onclick=()=>switchView(true)
$('#earlier').onclick=()=>board.scrollBy({left:-252,behavior:'smooth'})
$('#later').onclick=()=>board.scrollBy({left:252,behavior:'smooth'})
$('#center').onclick=()=>{focusTime='';render()}
function timeline(ids,open){
 const t=time(hour), x=m=>(m-720)*2.1
 const heading=document.createElement('div')
 heading.className='ruler'
 heading.innerHTML='<b>Стол · '+hour+'</b><div>'+Array.from({length:12},(_,i)=>'<span>'+fmt(720+i*60)+'</span>').join('')+'</div>'
 const fragment=document.createDocumentFragment()
 fragment.append(heading)
 for(const id of ids){
  const visits=open.filter(r=>r.table===id)
  const current=visits.find(r=>time(r.time)<=t&&t<time(r.time)+r.duration)
  const next=visits.find(r=>time(r.time)>t)
  const state=current?'до '+fmt(time(current.time)+current.duration):next?'своб. до '+next.time:'свободно'
  const row=document.createElement('div')
  row.className='lane'
  row.innerHTML='<div class="seatName"><b>'+number(id)+'</b><small>'+state+'</small>'+(current?'<small>'+esc(who(current))+'</small>':'')+'</div><div class="trackDay"></div>'
  const lane=row.lastElementChild
  for(let m=720;m<=1380;m+=15){
   const limit=visits.find(r=>time(r.time)>m)
   const gap=(limit?time(limit.time):1440)-m
   if(gap<60||visits.some(r=>time(r.time)<=m&&m<time(r.time)+r.duration))continue
   const start=fmt(m),duration=gap>=120?120:gap>=90?90:60
   const slot=document.createElement('button')
   slot.className='slot'
   slot.style.left=x(m)+'px'
   slot.setAttribute('aria-label','Стол '+number(id)+' · новая бронь в '+start)
   slot.dataset.start=start
   slot.tabIndex=m===t?0:-1
   slot.onclick=()=>book(id,null,start,duration)
   lane.append(slot)
  }
  for(const r of visits){
   const b=document.createElement('button'), period=r.time+'–'+fmt(time(r.time)+r.duration)
   b.className='visit '+(r.status==='За столом'?'sat':'booked')
   b.style.left=x(time(r.time))+'px'
   b.style.width=(r.duration*2.1-3)+'px'
   b.innerHTML='<span class="visitText"><b>'+period+'</b><span>'+esc(who(r))+' · '+r.size+' чел.</span></span>'
   b.title='№'+number(id)+' · '+r.name+' · '+period+' · '+who(r)+' · '+r.status
   b.setAttribute('aria-label',b.title)
   b.onclick=()=>view(r)
   lane.append(b)
  }
  fragment.append(row)
 }
 board.style.setProperty('--at',x(t)+'px')
 board.replaceChildren(fragment)
 if(focusTime!==hour){
  board.scrollLeft=x(t)-Math.min(210,(board.clientWidth-heading.firstElementChild.offsetWidth)*.4)
  focusTime=hour
 }
 if(lastFloor!==level){board.scrollTop=0;lastFloor=level}
 $('#center').textContent='К '+hour
}

function render(){
 const people=rows.filter(x=>x.date===day.value&&x.level===level).sort((a,b)=>a.time.localeCompare(b.time))
 const open=people.filter(x=>x.table&&!['Отменена','Завершена'].includes(x.status))
 const active=open.filter(x=>time(x.time)<=time(hour)&&time(hour)-time(x.time)<x.duration)
 $('#count').textContent='Гостей: '+active.reduce((a,b)=>a+b.size,0)+' · свободно: '+(zones[level-1].length-active.length)
 $('#clock').value=hour
 $('#hours').innerHTML=[...new Set([...hours.filter(h=>h.endsWith('00')&&time(h)<=1380),hour])].sort().map(h=>'<button class="'+(h===hour?'on':'')+'">'+h+'</button>').join('')
 const currentHour=$('#hours .on');if(currentHour)$('#hours').scrollLeft=currentHour.offsetLeft-$('#hours').offsetLeft-($('#hours').clientWidth-currentHour.offsetWidth)/2
 all('#hours button').forEach(b=>b.onclick=()=>{hour=b.textContent;render()})
 all('#levels button').forEach((b,i)=>{b.classList.toggle('on',i+1===level);b.onclick=()=>{level=i+1;$('#find').value='';render()}})
 plan.classList.toggle('moving',moving)
 plan.innerHTML=drawing();$('#restore').hidden=!moving
 $('#help').textContent=moving?'Перетащите столы. План сохранится в этом браузере.':level===1?'Барные места на одного гостя, диваны на 2–4. Выберите место для брони.':'У столов 4 места, можно посадить до 6. Стол №206 для компаний от 6 до 20 гостей.'
 const ids=seats.map((n,i)=>i+1).filter(id=>floor(id)===level)
 for(const id of ids){
 const n=seats[id-1],x=active.find(r=>r.table===id),next=open.find(r=>r.table===id&&time(r.time)>time(hour)),b=document.createElement('button')
 const [px,py]=pos[id]||zones[level-1][id-(level===1?1:14)]
 b.style.left=px+'%';b.style.top=py+'%'
 b.className='table '+(id===19?'banquet':id<=10?'stool':id<=13?'sofa':'regular')+(x?x.status==='За столом'?' sat':' booked':'')
 if(number(id)>=207&&number(id)<=212)b.classList.add('side-seating')
 const gap=(next?time(next.time):1440)-time(hour)
 const subtitle=x?(id===19?'Гостей '+x.size+' из 20':id<=10?'':x.size+' чел.'):next?'до '+next.time:id===19?'6–20 гостей':id<=10?'':staff(id)
 const count=id===19?20:id<=10?0:id<=13?2:4
 b.innerHTML=Array.from({length:count},(_,j)=>'<i style="left:'+((Math.floor(j/2)+.5)*200/count-(id===19?3:11))+'%"></i>').join('')+number(id)+(subtitle?'<small>'+esc(subtitle)+'</small>':'')
 b.title='№'+number(id)+' · '+capacity(id)+' · '+(x?who(x):staff(id))+(x?' · '+(x.status==='За столом'?'Занято':'Забронировано')+' · '+x.name+' '+x.time+'–'+fmt(time(x.time)+x.duration):next?' · бронь с '+next.time:' · свободно')
 b.setAttribute('aria-label',b.title);if(moving)b.onpointerdown=e=>drag(b,id,e);else b.onclick=()=>{
  if(x)return view(x)
  if(gap<60)return note('Свободно до '+next.time+'. Для брони нужен минимум час.')
  book(id,null,hour,gap>=120?120:gap>=90?90:60)
 };plan.append(b)
 }
 if(journal)timeline(ids,open)
 const filter=$('#filter').value
 const list=people.filter(r=>(filter==='Все'?!['Отменена','Завершена'].includes(r.status):filter==='Предзаказ'?r.preorder:filter==='Ждём оплату'?r.deposit&&!r.paid&&!['Отменена','Завершена'].includes(r.status):r.status===filter)&&[r.name,who(r),r.table?number(r.table):''].join(' ').toLowerCase().includes($('#find').value.trim().toLowerCase()))
 $('#list').innerHTML=list.map(r=>'<button class="guest" data-status="'+esc(r.status)+'"><span>'+r.time+'</span><b>'+esc(r.name)+'<small>'+r.status+' · гостей '+r.size+' · '+esc(who(r))+'</small><mark>'+[r.preorder?'Предзаказ':'',r.deposit?pay(r):''].filter(Boolean).join(' · ')+'</mark></b><em>'+(r.table?'№ '+number(r.table):'…')+'</em></button>').join('')||'Записей пока нет'
 all('.guest').forEach((b,i)=>b.onclick=()=>view(list[i]))
 const current=rota(),onDuty=available(current,hour)
 $('#summary').textContent=day.value+' · '+(current.team.length?summary(current.team)+' · '+hoursLabel(total(current.team)):'Смена не заполнена')
 $('#zones').innerHTML=groups[level-1].map(([title,start,end])=>'<div><b>'+title+'</b>'+ids.filter(id=>id>=start&&id<=end).map(id=>'<label>№'+number(id)+'<select data-id="'+id+'"></select></label>').join('')+'</div>').join('')
 all('[data-id]').forEach(s=>{
 const id=+s.dataset.id
 s.replaceChildren(new Option('По смене',''),...onDuty.map(p=>new Option(p.name,p.name)))
 s.value=staff(id);s.disabled=!onDuty.length
 s.onchange=()=>{const zones={...current.zones,[id]:s.value};if(!s.value)delete zones[id];sync({action:'shift',date:day.value,rota:{...current,zones}})}
 })
}
const roster=$('#roster')
const hoursLabel=n=>Math.floor(n/60)+' ч'+(n%60?' '+n%60+' мин':'')
const minutes=p=>p.start&&p.end?Math.max(0,endOf(p)-time(p.start)):0
const total=team=>team.reduce((sum,p)=>sum+minutes(p),0)
const summary=team=>roles.map(role=>role+' · '+team.filter(p=>p.role===role).length).join('   /   ')
function collect(){
 return all('.person').map(row=>Object.fromEntries([...row.querySelectorAll('input,select')].map(el=>[el.name,el.value.trim()])))
}
function totals(){
 const team=collect()
 $('#totals').innerHTML=roles.map((role,i)=>'<span data-job="'+i+'">'+role+' <b>'+team.filter(p=>p.role===role).length+'</b></span>').join('')
 all('.person').forEach((row,i)=>{
  const p=team[i]
  row.dataset.job=roles.indexOf(p.role)
  const bar=row.querySelector('.track i')
  bar.style.left=(p.start?time(p.start)/14.4:0)+'%'
  bar.style.width=minutes(p)/14.4+'%'
 })
 $('#sumHours').textContent='Всего '+hoursLabel(total(team))
 all('.person output').forEach((el,i)=>el.textContent=hoursLabel(minutes(team[i])))
}
function person(p={name:'',role:roles[2],start:'12:00',end:'22:00'}){
 const row=document.createElement('div');row.className='person'
 row.innerHTML='<label>Имя<input name="name" maxlength="30" placeholder="Имя"></label><label>Роль<select name="role">'+roles.map(r=>opt(r)).join('')+'</select></label><label>С<input name="start" type="time"></label><label>До<input name="end" type="time"></label><output></output><button aria-label="Убрать из смены">×</button><div class="track" aria-hidden="true"><i></i></div>'
 for(const el of row.querySelectorAll('input,select'))el.value=p[el.name]
 row.querySelector('button').onclick=()=>{row.remove();totals()}
 $('#teamRows').append(row);totals()
}
function populate(team){$('#teamRows').replaceChildren();team.forEach(person);totals()}
$('#teamRows').oninput=totals
$('#more').onclick=()=>{person();$('#teamRows .person:last-child input').focus()}
$('#example').onclick=()=>{if(!collect().length||confirm('Заменить текущий состав примером?'))populate(example().team)}
$('#shiftBtn').onclick=$('#setup').onclick=()=>{
 if(!day.value)return note('Сначала выберите дату')
 $('#shiftDay').textContent='· '+new Date(day.value+'T12:00').toLocaleDateString('ru-RU',{day:'numeric',month:'long'})
 populate(rota().team);roster.showModal();roster.scrollTop=0
}
roster.querySelector('button').onclick=()=>roster.close()
$('#saveShift').onclick=async()=>{
 const result=await sync({action:'shift',date:day.value,rota:{team:collect(),zones:rota().zones}})
 if(result){roster.close();note('Смена сохранена')}
}
$('#restore').onclick=()=>{for(const id of Object.keys(pos))if(floor(+id)===level)delete pos[id];localStorage.setItem('hall-layout-v3',JSON.stringify(pos));render()}
$('#move').onclick=()=>{moving=!moving;$('#move').textContent=moving?'Готово':'Расставить столы';$('#help').textContent=moving?'Перетащите столы. План сохраняется в этом браузере.':'Выберите стол для бронирования.';render()}
$('#clock').onchange=e=>{hour=e.target.value;render()}
$('#add').onclick=()=>book();day.onchange=render;$('#filter').onchange=render;$('#find').oninput=render;sync()


document.querySelector('#zoom').onclick=e=>{e.target.textContent=plan.classList.toggle('zoom')?'Весь план':'Увеличить'}

const report=$('#report')
function showReport(){
 const start=$('#fromDay').value,end=$('#toDay').value,name=$('#worker').value
 const out=$('#daily')
 out.replaceChildren()
 if(!start||!end||start>end){$('#result').textContent='Проверьте даты';return}
 let planned=0,actual=0,pending=0,served=0,guests=0
 const saved=[]
 const visits=rows.filter(r=>r.status==='Завершена')
 const dates=[...new Set([...Object.keys(rotas),...visits.map(r=>r.date)])].filter(d=>d>=start&&d<=end).sort()
 for(const d of dates){
  const team=rotas[d]?.team||[]
  const names=new Set([...team.map(p=>p.name),...visits.filter(r=>r.date===d).map(r=>r.waiter||'Не назначен')])
  for(const n of names){
   if(name&&name!==n)continue
   const p=team.find(p=>p.name===n)
   const list=visits.filter(r=>r.date===d&&(r.waiter||'Не назначен')===n)
   const count=list.reduce((v,r)=>v+r.size,0)
   const row=document.createElement('div')
   row.className='reportRow'
   row.innerHTML='<div><b>'+esc(n)+'</b> · '+d.split('-').reverse().join('.')+'<small>'+(p?p.role+' · '+p.start+'–'+p.end+' · план '+hoursLabel(minutes(p)):'Нет в смене')+'</small><small>Визиты '+list.length+' · Гости '+count+'</small></div>'
   if(list.length){
    const details=document.createElement('details')
    details.innerHTML='<summary>Столы</summary>'+list.map(r=>'<div>№'+number(r.table)+' · '+r.time+' · '+r.size+' чел.</div>').join('')
    row.firstChild.append(details)
   }
   if(p){
    planned+=minutes(p)
    const label=document.createElement('label')
    label.textContent='Факт, ч'
    const field=document.createElement('input')
    field.type='number';field.min=0;field.max=24;field.step='any';field.placeholder='—'
    field.value=p.actual==null?'':+(p.actual/60).toFixed(3)
    field.setAttribute('aria-label','Отработано · '+n+' · '+d)
    label.append(field);row.append(label)
    saved.push({field,n,d})
    if(p.actual==null)pending++
    else actual+=p.actual
   }
   served+=list.length;guests+=count
   out.append(row)
  }
 }
 $('#result').textContent=out.children.length?'План '+hoursLabel(planned)+' · Факт '+(pending===saved.length?'—':hoursLabel(actual))+' · Визиты '+served+' · Гости '+guests+(pending?' · Без отметки '+pending:''):'За этот период нет смен и визитов'
 $('#updateHours').disabled=!saved.length
 $('#updateHours').onclick=async()=>{
  const changes=[]
  for(const {field,n,d} of saved){
   if(!field.reportValidity())return
   const actual=field.value===''?null:Math.round(+field.value*60)
   if((rotas[d].team.find(p=>p.name===n).actual??null)!==actual)changes.push({d,n,actual})
  }
  if(changes.length&&!(await sync({action:'hours',changes})))return
  showReport();$('#reportState').textContent='Сохранено'
 }
}
$('#reportBtn').onclick=()=>{
 const names=new Set([...Object.values(rotas).flatMap(r=>r.team.map(p=>p.name)),...rows.filter(r=>r.status==='Завершена').map(r=>r.waiter||'Не назначен')])
 $('#worker').replaceChildren(new Option('Все сотрудники',''),...[...names].sort().map(n=>new Option(n,n)))
 $('#fromDay').value=$('#toDay').value=day.value
 $('#reportState').textContent='';showReport();report.showModal()
}
$('#daily').oninput=()=>$('#reportState').textContent='Есть изменения'
for(const el of [$('#worker'),$('#fromDay'),$('#toDay')]){
 el.onfocus=()=>el.dataset.old=el.value
 el.onchange=()=>{
  if($('#reportState').textContent==='Есть изменения'&&!confirm('Сменить фильтр без сохранения часов?')){el.value=el.dataset.old;return}
  el.dataset.old=el.value;$('#reportState').textContent='';showReport()
 }
}
report.querySelector('button').onclick=()=>report.requestClose()
report.oncancel=e=>{if($('#reportState').textContent==='Есть изменения'&&!confirm('Закрыть без сохранения часов?'))e.preventDefault()}

