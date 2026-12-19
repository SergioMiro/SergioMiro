export function model(){
 const catalog=[
 ['VK-414','Диск тормозной','Kia Rio','2017–2020',4200,4,'A-14','передний', 'диск тормозной тормозные диски'],
 ['VK-415','Диск тормозной','Kia Rio','2021–2023',4950,2,'A-16','передний','диск тормозной тормозные диски'],
 ['VK-209','Подшипник ступицы','Kia Rio','2017–2023',3150,3,'B-03','задний','ступица подшипник'],
 ['VK-308','Фильтр масляный','Toyota Camry','2018–2023',890,8,'C-10','2.5 л','масло фильтр масляный'],
 ['VK-502','Диск тормозной','Toyota Camry','2018–2023',6500,0,'A-20','задний','диск тормозной тормозные диски'],
 ['VK-111','Подшипник ступицы','Hyundai Solaris','2017–2022',3650,5,'B-11','передний','ступица подшипник'],
 ['VK-517','Диск тормозной','Hyundai Solaris','2017–2022',5100,2,'A-18','передний','диск тормозной тормозные диски'],
 ['VK-311','Фильтр масляный','Kia Rio','2017–2023',720,7,'C-05','1.6 л','масло фильтр масляный']
 ].map(([sku,title,car,years,price,stock,bin,spec,tags])=>({sku,title,car,years,price,stock,bin,spec,tags}))
 function search(q){
  const s=q.toLowerCase().replace(/рио/g,'rio').replace(/киа/g,'kia').replace(/камри/g,'camry').replace(/солярис/g,'solaris').replace(/тойота/g,'toyota').replace(/хендай/g,'hyundai').replace(/диски/g,'диск').replace(/тормоз\S*/g,'тормоз').replace(/ступиц\S*/g,'ступиц')
  return catalog.filter(p=>s.split(/[^а-яёa-z0-9]+/).filter(Boolean).every(t=>/^20\d\d$/.test(t)?+t>=+p.years.slice(0,4)&&+t<=+p.years.slice(-4):[p.sku,p.title,p.car,p.spec,p.tags].join(' ').toLowerCase().includes(t)))
 }
 function decide(rows,r){
  const p=catalog.find(x=>x.sku===r.sku)
  if(!p||!Number.isInteger(r.qty)||r.qty<1||r.qty>30)throw Error('Проверьте артикул и количество')
  const fit=r.car===p.car&&Number.isInteger(r.year)&&r.year>=+p.years.slice(0,4)&&r.year<=+p.years.slice(-4)
  const status=!fit?'Проверить авто':p.stock<r.qty?'Под заказ':'Сверить по VIN'
  return {...r,status,total:fit&&p.stock>=r.qty?p.price*r.qty:null,bin:p.bin}
 }
 return {catalog,search,decide,initial:()=>[]}
}
