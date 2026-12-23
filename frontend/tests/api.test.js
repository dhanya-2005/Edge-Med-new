import test from "node:test"
import assert from "node:assert/strict"
import process from "node:process"
import { randomBytes } from "node:crypto"
import { readFileSync, readdirSync } from "node:fs"
import session from "../api/session.js"
import predict from "../api/predict.js"

const origin = "https://test-site.vercel.app"
const tunnel = "https://fake-test-host.trycloudflare.com"
const code = randomBytes(20).toString("base64url")
const password = randomBytes(24).toString("base64url")
Object.assign(process.env, {
  EDGEMED_TUNNEL_URL: tunnel,
  EDGEMED_SESSION_CODE: code,
  EDGEMED_DEMO_PASSWORD: password
})
const admin = { email:"demo@edgemed.com", password }

function login(data = admin) {
  return session.fetch(new Request(origin+"/api/session", {
    method: "POST", headers: { origin, "content-type":"application/json" },
    body: JSON.stringify(data)
  }))
}

async function cookie() {
  const reply = await login()
  assert.equal(reply.status, 200)
  const value = reply.headers.get("set-cookie")
  for (const flag of ["HttpOnly","Secure","SameSite=Strict","Path=/"]) assert.ok(value.includes(flag))
  return value.split(";")[0]
}

function scan(ticket="", method="mri", file=new Uint8Array([255,216,255,1]), site=origin) {
  const form = new FormData()
  form.set("modality",method)
  form.set("file",new Blob([file]),"private.jpeg")
  form.set("untrusted","ignored")
  return predict.fetch(new Request(origin+"/api/predict",{
    method:"POST", headers:{ origin:site, cookie:ticket }, body:form
  }))
}

test("invalid credentials, origin, expired or forged sessions never reach the gateway",async t=>{
  const call=t.mock.method(globalThis,"fetch",()=>{throw Error()})
  assert.equal((await login({...admin,password:"public"})).status,401)
  assert.equal((await login({ticket:"bad"})).status,401)
  const key=await cookie()
  assert.equal((await scan()).status,401)
  assert.equal((await scan(key+"x")).status,401)
  assert.equal((await scan(key,"mri",undefined,"https://other.vercel.app")).status,403)
  t.mock.method(Date,"now",()=>new Date().getTime()+9*60*60*1000)
  assert.equal((await scan(key)).status,401)
  assert.equal(call.mock.callCount(),0)
})

test("a deployment using SESSION_KEY authenticates and forwards the same gateway code",async t=>{
  const alternate = randomBytes(20).toString("hex")
  const previous = process.env.EDGEMED_SESSION_KEY
  const send = t.mock.method(globalThis,"fetch",async (url,options)=>{
    assert.equal(url,tunnel+"/predict")
    assert.equal(options.headers.Authorization,"Bearer "+alternate)
    return Response.json({modality:"histopathology",predicted_class:"Healthy",confidence:0.8})
  })
  try {
    delete process.env.EDGEMED_SESSION_CODE
    delete process.env.EDGEMED_SESSION_KEY
    assert.equal((await login()).status,503)
    process.env.EDGEMED_SESSION_KEY = "short"
    assert.equal((await login()).status,503)
    process.env.EDGEMED_SESSION_KEY = alternate
    assert.equal((await login({...admin,password:"wrong"})).status,401)
    const ticket = await cookie()
    assert.equal((await scan(ticket,"histopathology")).status,200)
    process.env.EDGEMED_SESSION_CODE = code
    assert.equal((await scan(ticket,"histopathology")).status,401)
    assert.equal(send.mock.callCount(),1)
  } finally {
    process.env.EDGEMED_SESSION_CODE = code
    if (previous === undefined) delete process.env.EDGEMED_SESSION_KEY
    else process.env.EDGEMED_SESSION_KEY = previous
  }
})

test("team registration works, logout clears the cookie",async()=>{
  const reply=await login({...admin,action:"register"})
  const {ticket}=await reply.json()
  assert.ok(ticket && !ticket.includes(code))
  assert.equal((await login({ticket})).status,200)
  assert.equal((await login({ticket:ticket+"x"})).status,401)
  const logout=await session.fetch(new Request(origin+"/api/session",{method:"DELETE",headers:{origin}}))
  assert.match(logout.headers.get("set-cookie"),/Max-Age=0/)
})

test("only verified files and four methods pass through",async t=>{
  const key=await cookie()
  const call=t.mock.method(globalThis,"fetch",async (url,opt)=>{
    assert.equal(url,tunnel+"/predict")
    assert.equal(opt.headers.Origin,origin)
    assert.equal(opt.headers.Authorization,"Bearer "+code)
    assert.equal(opt.redirect,"error")
    assert.equal(opt.body.get("file").name,"scan.jpeg")
    assert.equal(opt.body.has("untrusted"),false)
    return Response.json({modality:opt.body.get("modality"),predicted_class:"Healthy",confidence:0.81,debug:code,url:tunnel},
      {headers:{location:tunnel,"x-upstream":code}})
  })
  assert.equal((await scan(key,"unknown")).status,400)
  assert.equal((await scan(key,"mri",new Uint8Array(3))).status,415)
  assert.equal((await scan(key,"mri",new Uint8Array(4194305))).status,413)
  for(const method of ["ultrasound","mammography","mri","histopathology"]){
    const reply=await scan(key,method)
    assert.equal(reply.status,200)
    assert.deepEqual(await reply.json(),{modality:method,predicted_class:"Healthy",confidence:0.81,heatmap:null})
    assert.equal(reply.headers.has("location"),false)
    assert.equal(reply.headers.has("x-upstream"),false)
    assert.match(reply.headers.get("cache-control"),/no-store/)
  }
  assert.equal(call.mock.callCount(),4)
})

test("no relay on invalid settings, no leaking errors or unexpected model fields",async t=>{
  const key=await cookie()
  const call=t.mock.method(globalThis,"fetch",async()=>new Response(tunnel+code,{status:401}))
  process.env.EDGEMED_TUNNEL_URL=tunnel+".example.org"
  try {
    assert.equal((await scan(key)).status,503)
    assert.equal(call.mock.callCount(),0)
  } finally {process.env.EDGEMED_TUNNEL_URL=tunnel}
  for(const [status,reason] of [[401,"gateway_code"],[403,"gateway_denied"],[429,null],
    [502,"gateway_offline"],[503,"model_unavailable"],[530,"gateway_address"],[524,"timeout"]]){
    call.mock.mockImplementation(async()=>new Response(tunnel+code,{status}))
    const reply=await scan(key)
    assert.equal(reply.status,status===429?429:502)
    assert.deepEqual(await reply.json(),reason ? {reason} : {})
  }
  call.mock.mockImplementation(async()=>Response.json({modality:"ultrasound",predicted_class:"Healthy",confidence:0.55}))
  assert.equal((await scan(key,"mri")).status,502)
  call.mock.mockImplementation(async()=>Response.json({modality:"mri",predicted_class:code,confidence:0.55,heatmap:tunnel}))
  assert.equal((await scan(key)).status,502)
  call.mock.mockImplementation(async()=>{throw Error(tunnel+code)})
  assert.deepEqual(await (await scan(key)).json(),{reason:"connection"})
  call.mock.mockImplementation(async()=>new Response("<html>"+code+"</html>"))
  assert.deepEqual(await (await scan(key)).json(),{reason:"invalid_result"})
})

test("only a DNS failure is retried, with no private diagnostics exposed",async t=>{
  const key=await cookie()
  const dnsError=new TypeError(tunnel,{cause:{code:"ENOTFOUND"}})
  const call=t.mock.method(globalThis,"fetch",async()=>{throw dnsError})
  assert.deepEqual(await (await scan(key)).json(),{reason:"gateway_dns"})
  assert.equal(call.mock.callCount(),2)
  call.mock.mockImplementationOnce(async()=>{throw dnsError})
  call.mock.mockImplementation(async()=>Response.json({modality:"mri",predicted_class:"Healthy",confidence:0.8}))
  assert.equal((await scan(key)).status,200)
  assert.equal(call.mock.callCount(),4)
  call.mock.mockImplementation(async()=>{throw new DOMException(tunnel,"TimeoutError")})
  assert.deepEqual(await (await scan(key)).json(),{reason:"timeout"})
  assert.equal(call.mock.callCount(),5)
})

test("production scripts contain no backend settings or local password",()=>{
  const assets=readdirSync('dist/assets').filter(file=>file.endsWith('.js'))
  assert.ok(assets.length)
  for(const file of assets){
    const bundle=readFileSync("dist/assets/"+file,"utf8")
    assert.doesNotMatch(bundle,/trycloudflare|demo123|EDGEMED_|127\.0\.0\.1|Private session code|Team tunnel URL/i)
    assert.ok(bundle.includes("/api/predict"))
  }
})
