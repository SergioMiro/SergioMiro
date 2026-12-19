export function model(){
 const catalog=[
 ['DT-104','Клапан топливный обратный','MAN TGX','18.480 · D2676 LF 07',5000,2,'А-12','клапан'],
 ['DT-105','Клапан топливный обратный','DAF XF','105.410',4400,1,'А-13','клапан'],
 ['53994','Холодильник кабины','MAN TGX','18.440 · D2066 · 81639106007',42000,1,'Б-02','холодильник'],
 ['DT-201','Шорт-блок','КАМАЗ 5490','M1840 · OM457LA',370000,1,'Д-10','мотор блок'],
 ['DT-307','Щиток приборов','Volvo FH4','D13C460 · 2020',39000,2,'К-17','приборка'],
 ['DT-209','Двигатель','DAF CF','85.430 · XE 315 C1 · 2004',495000,0,'Д-11','мотор'],
 ['DT-402','Коробка передач','Renault Premium','DXI11 · AT2412D · 2013',265000,1,'Т-01','кпп'],
 ['DT-310','Кабина','DAF XF','106.510 · 2017',420000,1,'К-01','кабина'],
 ['DT-410','Интардер','Sitrak C7H','MC13.48-50 · 2023',95000,0,'Т-03','интардер'],
 ['DT-412','Коробка передач','MAN TGX','ZF · AS Tronic',215000,1,'Т-05','кпп']
 ].map(([sku,title,car,spec,price,stock,bin,kind])=>({sku,title,car,spec,price,stock,bin,kind}))
 function norm(q){
  return q.toLowerCase().replace(/ё/g,'е').replace(/ман(ом|а|у|е)?(?=[^а-я]|$)/g,'man').replace(/вольво/g,'volvo').replace(/даф/g,'daf').replace(/ситрак/g,'sitrak').replace(/рено/g,'renault').replace(/камаз[а-я]*|kamaz/g,'камаз').replace(/тгх|тгикс/g,'tgx').replace(/фш4/g,'fh4').replace(/премиум/g,'premium').replace(/акпп|мкпп|короб[а-я]*|кпп/g,'кпп').replace(/двигател[а-я]*|двс|мотор[а-я]*/g,'мотор').replace(/щит[а-я]*|прибор[а-я]*/g,'приборка').replace(/клапан[а-я]*/g,'клапан').replace(/кабин[а-я]*/g,'кабина').replace(/холодильник[а-я]*/g,'холодильник').replace(/шорт[ -]?блок[а-я]*/g,'блок').replace(/[^а-яa-z0-9]/g,' ').trim().replace(/ +/g,' ')
 }
 const tokens=p=>norm([p.sku,p.car,p.kind,p.spec,p.title].join(' ')).split(' ')
 const search=q=>catalog.filter(p=>norm(q).split(' ').every(t=>tokens(p).some(w=>w.startsWith(t))))
 function consult(q,prev={}){
  const words=norm(q).split(' '), state={...prev}
  const pick=list=>words.find(w=>list.includes(w))
  const brand=pick(['man','daf','камаз','volvo','renault','sitrak','scania','iveco','маз','mercedes','скания','мерседес'])
  const series=pick(['tgx','tga','tgs','xf','cf','5490','fh4','premium','c7h'])
  const kind=pick(['клапан','мотор','блок','кпп','приборка','кабина','холодильник','интардер','турбина','радиатор','стартер','мост','редуктор','фара'])
  const year=words.find(w=>/^(19|20)\d\d$/.test(w))
  const code=norm(q).match(/(?:dt \d+|\d{5,}|[a-z]+\d{3,}[a-z0-9]*)/)?.[0]
  if(brand&&state.brand&&brand!==state.brand){delete state.series;delete state.year;delete state.code}
  if(kind&&state.kind&&kind!==state.kind)delete state.code
  for(const [k,v] of Object.entries({brand,series,kind,year,code}))if(v)state[k]=v
  const result=(reply,list=[])=>({reply,list,state})
  if(/гарант|возврат/i.test(q))return result('Условия гарантии нужно согласовать с продавцом до оплаты. Укажите деталь в запросе, чтобы менеджер мог их уточнить.')
  if(/достав|отправ/i.test(q))return result('Стоимость и срок зависят от города и габаритов. В карточке заявки укажите город, расчёт сделает менеджер.')
  const qty=q.match(/([0-9]+) *шт/i)
  if(qty)state.qty=+qty[1]
  if(!qty&&!brand&&!series&&!kind&&!year&&!code&&!/цен|стоит|налич|почем|сколько|подойд/i.test(q))return result('Напишите название детали и модель, например «клапан на MAN TGX». Можно ввести номер с детали.')
  const query=[state.brand,state.series,state.kind,state.code].filter(Boolean).join(' ')
  const list=search(query).filter(p=>!state.kind||p.kind.split(' ').includes(state.kind))
  if(!query)return result('Какая деталь нужна и на какой автомобиль?')
  if(!list.length)return result('Совпадений нет. Проверьте маркировку или оставьте запрос на ручной подбор.')
  if(!state.kind&&!state.code)return result('Что ищете? Для этого автомобиля в подборке есть '+[...new Set(list.map(p=>p.title.toLowerCase()))].join(', ')+'.',list)
  if(!state.brand&&!state.series&&!state.code)return result('Уточните марку и модель грузовика. Ниже подходящие по названию позиции.',list)
  if(list.length===1&&state.qty>list[0].stock)return result('В остатке '+list[0].stock+' шт. На весь объём потребуется отдельный запрос.',list)
  const intro=list.length===1?(list[0].stock?'По каталогу '+list[0].price.toLocaleString('ru-RU')+' ₽ за штуку, в остатке '+list[0].stock+' шт.':'Сейчас нет в остатках. Можно запросить поиск.'):'Нашёл несколько вариантов.'
  return result(intro+' '+(state.year?'Год учту в заявке. ':'')+'Перед покупкой нужно сверить номер детали по VIN.',list)
 }
 function decide(rows,r){
  if(!Number.isInteger(r.qty)||r.qty<1||r.qty>30)throw Error('Укажите от 1 до 30 шт.')
  if(r.year&&(!Number.isInteger(r.year)||r.year<1950||r.year>new Date().getFullYear()+1))throw Error('Проверьте год выпуска')
  if(!r.car?.trim()||!r.note?.trim())throw Error('Укажите автомобиль и запрос')
  if(r.sku==='manual')return {...r,status:'Ручной подбор',total:null,bin:'—'}
  const p=catalog.find(x=>x.sku===r.sku)
  if(!p)throw Error('Проверьте артикул')
  const match=norm(r.car)===norm(p.car)&&(!r.year||!p.spec.match(/\b(?:19|20)\d\d\b/)||p.spec.includes(String(r.year)))
  const status=!match?'Проверить авто':p.stock<r.qty?'Под заказ':'Сверить по VIN'
  return {...r,status,total:match&&p.stock>=r.qty?p.price*r.qty:null,bin:p.bin}
 }
 return {catalog,search,consult,decide,initial:()=>[]}
}
