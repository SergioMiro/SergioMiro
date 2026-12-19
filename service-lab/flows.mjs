import {writeFileSync} from 'node:fs'
for(const app of ['host','parts']){
 const {model}=await import('./'+app+'/model.js')
 const request=app==='host'?{id:'R1',name:'Анна',date:'2027-05-15',time:'19:00',size:4}:{id:'P1',name:'Анна',sku:'DT-104',note:'клапан',car:'MAN TGX',year:2019,qty:2}
 const code='const {rows,request}=$input.first().json.body;const desk=('+model.toString()+')();return [{json:desk.decide(rows,request)}]'
 const nodes=[
 ['Вход','webhook',2,{httpMethod:'POST',path:'desk-'+app,responseMode:'lastNode',responseData:'firstEntryJson',options:{}},0,0],
 ['Проверка','manualTrigger',1,{},-210,200],
 ['Пример','code',2,{jsCode:'return [{json:{body:'+JSON.stringify({rows:[],request})+'}}]'},0,200],
 [app==='host'?'Свободные столы':'Склад и совместимость','code',2,{jsCode:code},270,40],
 ['Карточка','code',2,{jsCode:'return $input.all().map(i=>({json:{...i.json,summary:i.json.name+" · "+i.json.status}}))'},520,40]
 ].map(([name,type,typeVersion,parameters,x,y],i)=>({name,type:'n8n-nodes-base.'+type,typeVersion,parameters,position:[x,y],id:'10000000-0000-4000-8000-0000000000'+(app==='host'?1:2)+i,...(i===0?{webhookId:app+'-desk-demo'}:{})}))
 const connections={}
 for(const [i,j] of [[0,3],[1,2],[2,3],[3,4]])connections[nodes[i].name]={main:[[{node:nodes[j].name,type:'main',index:0}]]}
 writeFileSync(app+'/workflow.json',JSON.stringify({name:'Desk '+app,nodes,connections,settings:{executionOrder:'v1'},active:false},null,2))
}
