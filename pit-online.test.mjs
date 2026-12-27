import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { setTimeout as pause } from 'node:timers/promises'
import { WebSocket } from 'ws'
import { circuits } from './race.ts'
import { pathSide,pitLayout } from './pit-rules.ts'

test('two sockets, shared box, forged result ignored and resumable service', {timeout:65000}, async t=>{
  const child = spawn(process.execPath,['--experimental-strip-types','server.mjs'],{
    env:{...process.env,PORT:'0',NR_BIND:'127.0.0.1'},stdio:['ignore','pipe','inherit']
  })
  t.after(()=>child.kill())
  const [banner] = await once(child.stdout,'data')
  const port = Number(String(banner).match(/port (\d+)/)[1])
  const connect = async()=>{
    const ws = new WebSocket('ws://127.0.0.1:'+port)
    t.after(()=>ws.terminate())
    const inbox=[]
    ws.on('message',raw=>inbox.push(JSON.parse(raw)))
    await once(ws,'open')
    return {
      ws,inbox,
      send:(type,data={})=>ws.send(JSON.stringify({type,...data})),
      async read(type,pred=()=>true) {
        for(let n=0;n<200;n++) {
          const i=inbox.findIndex(m=>m.type===type && pred(m))
          if(i>=0)return inbox.splice(i,1)[0]
          await pause(10)
        }
        assert.fail('No '+type)
      },
    }
  }
  // Reject a broken connection without losing the lobby for other players.
  const noisy = await connect()
  const closed = once(noisy.ws, 'close')
  noisy.ws.send('x'.repeat(65537))
  await closed
  const host = await connect(), match = await connect()
  host.send('create',{laps:4})
  const manual = await host.read('joined')
  match.send('match_join',{laps:4})
  const quick = await match.read('joined')
  assert.notEqual(quick.code,manual.code)
  match.send('start',{laps:2})
  const filled = await match.read('start')
  assert.equal(filled.aiCount,21)
  assert.equal(filled.laps,4)
  host.send('leave')
  match.send('leave')
  let a=await connect()
  const b=await connect()
  a.send('create',{carId:6,track:0,isPublic:false,weather:9,laps:3})
  const {id,code,key}=await a.read('joined')
  const leaving = await connect()
  const publicList = await leaving.read('room_list')
  assert.equal(publicList.rooms.some(r => r.code === code), false)
  a.send('join',{code})
  await a.read('room',m=>m.code===code)
  leaving.send('join',{code,carId:6})
  await leaving.read('joined')
  b.send('join',{code,carId:6})
  const guest=await b.read('joined')
  assert.notEqual(key,guest.key)
  leaving.send('leave')
  await a.read('room',m=>m.players.length===2 && m.players.some(p=>p.id===guest.id))
  a.send('config',{track:-3,weather:20})
  b.send('ready',{ready:true,carId:999,paint:-1})
  const lobby = await a.read('room',m=>m.players.length===2 && m.players.every(p=>p.ready))
  assert.equal(lobby.players[1].carId,6)
  assert.equal(lobby.players[1].paint,0)
  assert.equal(lobby.track,0)
  assert.equal(lobby.weather,9)
  a.send('start')
  const start=await a.read('start')
  assert.equal(start.laps,3)
  assert.equal(start.countdownMs,6000)
  assert.deepEqual(start.players.map(p=>p.slot), [0,1])
  for(const tyre of ['hard','inter','standard']){
    a.send('pit',{tyre})
    const call=await b.read('pitSync')
    assert.equal(call.pit.requested,tyre)
    assert.equal(call.control.phase,'green')
  }
  a.send('pit',{tyre:'soft'})
  assert.equal((await b.read('pitSync')).pit.requested,'soft')
  a.send('finish',{time:1})
  await pause(Math.max(0,start.startAt-Date.now()+100))
  const c=circuits[0]
  function frame(s,offset,speed) {
    const {x,z}=c.point(s,offset)
    a.send('state',{x,z,yaw:c.yaw(s),speed,steer:0,d:99999,served:true,compound:'wet'})
  }
  frame(0,3.8,0)
  for(let d=5;d<c.length-145;d+=5) {
    frame(d,6,83)
    await pause(56)
  }
  for(let d=-145;d<-48;d+=.5) {
    frame(d,pathSide(d,pitLayout(c.id),-48),15)
    await pause(34)
  }
  for(let i=0;i<12;i++){frame(-48,21.8,0);await pause(40)}
  assert.ok(!a.inbox.some(m=>m.type==='finish'))
  assert.equal(a.inbox.filter(m=>m.correction).length,0)
  const sync=await b.read('pitSync',m=>m.pit.stage==='PIT_SERVICE')
  assert.equal(sync.traffic.held,true)
  assert.equal(sync.pit.wingDamage,0)
  assert.equal(sync.pit.puncture,false)
  assert.ok(Number.isFinite(sync.pit.temperature))
  assert.ok(sync.front.wet>.2)
  assert.equal(sync.pit.water,sync.front.wet)
  const own=await a.read('pitSync',m=>m.pit.stage==='PIT_SERVICE')
  assert.deepEqual(own.front,sync.front)
  assert.equal(sync.pit.compound,'standard')
  assert.ok(sync.pit.wear>20 && sync.pit.wear<60)
  assert.equal(sync.pit.changes,0)
  a.ws.close()
  await once(a.ws,'close')
  await pause(300)
  a=await connect()
  a.send('resume',{code,key})
  assert.equal((await a.read('resumed')).id,id)
  const resumed=await a.read('pitSync',m=>!!m.correction)
  assert.equal(resumed.pit.stage,'PIT_SERVICE')
  assert.ok(resumed.pit.remaining>1)
  assert.equal(resumed.pit.wear,sync.pit.wear)
  frame(-47,21.8,5)
  assert.equal((await a.read('pitSync',m=>!!m.correction)).pit.stage,'PIT_SERVICE')
  for(let i=0;i<90;i++){frame(-48,21.8,0);await pause(40)}
  const done=await b.read('pitSync',m=>m.pit.compound==='soft' && !m.traffic.held)
  assert.equal(done.pit.visits,1)
  assert.equal(done.pit.changes,1)
  assert.equal(done.pit.wear,0)
  assert.equal(done.pit.requested,null)
  assert.equal(done.pit.penalties.length,0)
  a.send('leave')
  b.send('leave')
  b.send('match_join',{carId:11,track:3,laps:4})
  const queued=await b.read('joined')
  assert.ok(queued.key)
  assert.equal(queued.isPublic,true)
  b.send('match_cancel')
})
