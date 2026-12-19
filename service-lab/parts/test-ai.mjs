import assert from 'node:assert/strict'
import api,{compose} from './api/consult.mjs'
const h=['нужны три клапана для мана tgx']
const data={intent:'search',skus:['DT-104','evil'],vehicle:'MAN TGX',qty:3,price:1}
assert.deepEqual(compose(data,h).skus,['DT-104'])
assert.match(compose(data,h).reply,/доступно 2/)
assert.match(compose({...data,qty:2},h).reply.replace(/\s/g,''),/10000₽/)
assert.deepEqual(compose(data,['99999999999']).skus,[])
assert.deepEqual(compose({...data,vehicle:'DAF'},h).skus,[])
assert.deepEqual(compose({...data,skus:['bad']},h).skus,[])
process.env.DT_ACCESS='x'.repeat(40)
process.env.DEEPSEEK_API_KEY='test'
let calls=0
global.fetch=async()=>{calls++;return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify(data)}}]})}}
const res={setHeader(){},status(s){this.s=s;return this},json(d){this.d=d},end(){}}
const req={method:'POST',headers:{},body:{history:h}}
await api(req,res);assert.equal(res.s,403)
req.headers.authorization='Bearer '+process.env.DT_ACCESS
await api({...req,body:{history:[]}},res);assert.equal(res.s,400)
assert.equal(calls,0)
await api(req,res);assert.equal(res.s,200);assert.equal(calls,1)
assert.equal(res.d.source,'DeepSeek')
console.log('OK: access, validation, inventory, OEM, quantity, API adapter')
