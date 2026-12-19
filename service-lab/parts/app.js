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
 rows=result.rows;$('#mode').textContent=result.mode;render()
 return result
 }catch(e){alert(e.message)}finally{busy=false}
}
function note(txt){$('#message').textContent=txt;clearTimeout(note.timer);note.timer=setTimeout(()=>$('#message').textContent='',4500)}

const {catalog,search,decide}=model(), form=$('form'),dlg=$('dialog'),money=v=>v.toLocaleString('ru')+' ₽'
const input=k=>form.elements.namedItem(k)
let selected=catalog[0],key
function art(p){
 const ring=(r,c)=>'<circle r="'+r+'" fill="'+c+'"/>'
 const repeat=(n,fn)=>Array.from({length:n},(_,i)=>'<g transform="rotate('+360*i/n+')">'+fn(i)+'</g>').join('')
 const dark='#161a1b',silver='url(#metal'+p.sku+')',filter=p.title.includes('Фильтр'),disc=p.title.includes('Диск')
 const drawing=filter?'<rect x="-65" y="-68" width="130" height="136" rx="13" fill="'+silver+'"/><path d="M-65 -50H65V36H-65Z" fill="#d65b29"/><path d="M-65 5H65V20H-65Z" fill="#282c2f"/><ellipse cy="60" rx="65" ry="20" fill="#595e60"/><ellipse cy="-63" rx="65" ry="22" fill="'+silver+'"/><ellipse cy="-63" rx="23" ry="9" fill="'+dark+'"/>':ring(91,'#52585b')+ring(87,silver)+repeat(12,i=>'<circle r="'+(74+i)+'" fill="none" stroke="#666" opacity=".28" stroke-width=".55"/>')+(disc?repeat(30,()=>'<circle cy="-67" r="2.6" fill="#302e2c"/>')+ring(53,dark)+ring(48,silver)+repeat(5,()=>'<circle cy="-34" r="6" fill="#252525"/>')+ring(22,dark):ring(76,dark)+repeat(13,()=>'<circle cy="-60" r="12" fill="'+silver+'"/>')+ring(46,silver)+ring(33,dark))
 return '<svg aria-hidden="true" viewBox="0 0 260 210"><defs><linearGradient id="metal'+p.sku+'"><stop stop-color="#898d8d"/><stop offset=".32" stop-color="#f3f2e8"/><stop offset=".7" stop-color="#8a9092"/><stop offset="1" stop-color="#dbdcd8"/></linearGradient></defs><g transform="translate(130 105) rotate(24) scale(1 .89)">'+drawing+'</g><path d="M23 27V15H35M225 15H237V27M23 183V195H35M225 195H237V183" stroke="#ff773d" fill="none" stroke-width="2"/></svg>'
}
for(const car of new Set(catalog.map(p=>p.car)))for(const e of [$('#car'),input('car')])e.add(new Option(car,car))
function render(){
 $('#badge').textContent=rows.filter(r=>r.status!=='Обработана').length
 const list=search($('#query').value).filter(p=>(!$('#car').value||p.car===$('#car').value)&&(!$('#available').checked||p.stock))
 $('#found').textContent='Позиций: '+list.length
 if(!list.includes(selected))selected=list[0]
 $('#items').innerHTML=list.map(p=>'<button class="part '+(selected===p?'active':'')+'">'+art(p)+'<span><b>'+p.title+'</b><small>'+p.car+' · '+p.years+'</small><small>'+p.sku+'</small></span><span>'+money(p.price)+'<small class="'+(!p.stock?'empty':'')+'">'+(p.stock?p.stock+' шт.':'Под заказ')+'</small></span></button>').join('')||'Попробуйте ввести только модель или артикул.'
 all('.part').forEach((b,i)=>b.onclick=()=>{selected=list[i];render();if(innerWidth<880)$('#card').scrollIntoView({behavior:'smooth'})})
 const p=selected
 $('#card').innerHTML=p?'<div class="flex"><code>'+p.sku+'</code><small>Ячейка '+p.bin+'</small></div><div class="art">'+art(p).replaceAll('metalVK','heroVK')+'<code>Схема</code></div><h2>'+p.title+'</h2>'+[['Автомобиль',p.car],['Годы выпуска',p.years],['Исполнение',p.spec],['На складе',p.stock+' шт.']].map(([k,v])=>'<div class="flex spec"><small>'+k+'</small>'+v+'</div>').join('')+'<div class="flex price">'+money(p.price)+'<button id="new" class="primary">Создать заявку</button></div>':'Нет подходящих деталей'
 if(p)$('#new').onclick=()=>{key=crypto.randomUUID();form.reset();input('car').value=p.car;input('year').value='';$('#product').textContent=p.sku+' · '+p.title;hint();dlg.showModal()}
 const orders=[...rows].reverse()
 $('#requests').innerHTML=orders.map(r=>'<article><div class="flex"><b>'+esc(r.name)+' · '+esc(r.sku)+'</b><code>'+esc(r.status)+'</code></div><p>'+esc(r.car)+' '+r.year+' · '+r.qty+' шт. · '+(r.total?money(r.total):'Цена после проверки')+'</p>'+(r.status!=='Обработана'?'<button class="primary" data-close="'+r.id+'">Завершить</button>':'')+'</article>').join('')||'<p>Выберите деталь на складе и создайте первую заявку.</p>'
 all('[data-close]').forEach(b=>b.onclick=()=>sync({id:b.dataset.close,action:'close'}))
}
function data(){return {id:key,name:input('name').value,sku:selected.sku,qty:+input('qty').value,year:+input('year').value,car:input('car').value}}
function hint(){try{const r=decide(rows,data());$('#hint').textContent=!r.year?'Укажите год автомобиля клиента':r.status+(r.total?' · '+money(r.total):' · стоимость после проверки')}catch(e){$('#hint').textContent=e.message}}
form.oninput=hint
form.onsubmit=async e=>{e.preventDefault();if(await sync(data())){dlg.close();$('#queue').click();note('Заявка в очереди')}}
for(const id of ['stock','queue'])$('#'+id).onclick=()=>{$('#catalog').hidden=id==='queue';$('#orders').hidden=id==='stock';all('nav button').forEach(b=>b.classList.toggle('on',b.id===id))}
for(const id of ['car','query','available'])$('#'+id).oninput=render
$('#clear').onclick=()=>{$('#query').value=$('#car').value='';$('#available').checked=false;render()}
sync()
