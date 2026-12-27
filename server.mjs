import { randomUUID } from 'node:crypto'
import { skies } from './weather.ts'
import { fleet } from './garage.ts'
import { circuits } from './race.ts'
import { compounds } from './tyres.ts'
import { backfill } from './pit-grid.ts'
import { PitAuthority } from './pit-authority.ts'
import { WebSocketServer } from 'ws'

const PORT = Number(process.env.PORT || 5185)
const wss = new WebSocketServer({ maxPayload: 64 * 1024, host: process.env.NR_BIND || '0.0.0.0', port: PORT })

/** @type {Map<string, any>} */
const rooms = new Map()
const MAX_PLAYERS = 22
const MATCH_GRID_SIZE = 22
const MATCH_COUNTDOWN_SEC = 18

function makeCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)]
  return rooms.has(code) ? makeCode() : code
}

function send(ws, msg) {
  if (ws.readyState === 1) ws.send(JSON.stringify(msg))
}

function broadcast(room, msg, exceptId = '') {
  const payload = JSON.stringify(msg)
  for (const player of room.players) {
    if (player.id !== exceptId && player.ws.readyState === 1) {
      player.ws.send(payload)
    }
  }
}

function syncPit(room,player,correct=false) {
  const a = player.race
  const data = { type:'pitSync', id:player.id, traffic:a.traffic, pit:a.run, front:room.grid.front, control:room.grid.control.state }
  if (correct) send(player.ws,{ ...data, correction:a.frame })
  else send(player.ws,data)
  broadcast(room,data,player.id)
}
function results(room,player,onlyChanges=false) {
  const a = player.race
  const place = 1 + room.classified.filter(time=>time<player.finish).length +
    room.grid.cars.filter(b=>b.finish && b.finish <= player.finish).length +
    room.players.filter(p => p !== player && p.finish && p.finish < player.finish).length
  if (onlyChanges && player.place === place) return
  player.place = place
  broadcast(room,{type:'finish',id:player.id,time:player.finish,added:a.run.addition,place,dsq:a.run.dsq})
}
function publicRoomsSnapshot() {
  const list = []
  for (const room of rooms.values()) {
    if (!room.isPublic) continue
    list.push({
      code: room.code,
      track: room.track,
      weather: room.weather,
      count: room.players.length,
      max: MAX_PLAYERS,
      started: room.started,
      isPublic: Boolean(room.isPublic),
      countdown: room.matchCountdown ?? null,
    })
  }
  return { type: 'room_list', rooms: list }
}

function broadcastRoomList() {
  const payload = JSON.stringify(publicRoomsSnapshot())
  for (const client of wss.clients) {
    if (client.readyState === 1) client.send(payload)
  }
}

function emitMatchStatus(room) {
  if (!room.quick) return
  broadcast(room, {
    type: 'match_status',
    code: room.code,
    count: room.players.length,
    aiCount: Math.max(0, MATCH_GRID_SIZE - room.players.length),
    max: MATCH_GRID_SIZE,
    countdown: room.started ? null : (room.matchCountdown ?? null),
    started: room.started,
  })
}

function launchRoom(room, quick = true) {
  if (!Number.isInteger(room.track) || !circuits[room.track]) room.track = 0
  if (!Number.isInteger(room.weather) || room.weather<0 || room.weather>9) room.weather = 0
  const course = circuits[room.track]
  const count = quick ? Math.max(0,MATCH_GRID_SIZE-room.players.length) : 0
  // A lobby departure may leave a hole where the first backfill car will spawn.
  room.players.forEach((player, i) => { player.slot = i })
  room.grid = backfill(course,room.laps,room.players.length,count,room.weather)
  room.classified = []
  room.lastFlag = room.grid.control.state.phase
  const countdownMs = 6000
  room.green = performance.now()+countdownMs
  room.tick = 0
  for (const p of room.players) {
    p.finish = 0
    p.race = new PitAuthority(course,room.laps,p.carId,p.slot,room.green,room.grid.wet)
  }
  room.started = true
  room.matchCountdown = null
  broadcast(room, {
    type: 'start',
    track: room.track,
    weather: room.weather,
    aiCount: count, laps: room.laps,
    startAt: Date.now() + countdownMs, countdownMs,
    players: roomSnapshot(room).players,
  })
  broadcastRoomList()
}

function roomSnapshot(room) {
  return {
    type: 'room',
    code: room.code,
    hostId: room.hostId,
    track: room.track,
    weather: room.weather,
    started: room.started,
    isPublic: Boolean(room.isPublic),
    matchCountdown: room.matchCountdown ?? null,
    players: room.players.map((p) => ({
      id: p.id,
      slot: p.slot,
      name: p.name,
      carId: p.carId,
      paint: p.paint,
      ready: p.ready,
      finish: p.finish,
    })),
  }
}

function removePlayer(ws) {
  const code = ws.roomCode
  if (!code) return
  const room = rooms.get(code)
  ws.roomCode = null
  if (!room) return
  const idx = room.players.findIndex((p) => p.id === ws.playerId)
  if (idx === -1) return
  const [left] = room.players.splice(idx, 1)
  if (left.finish && room.started) room.classified.push(left.finish)
  if (room.players.length === 0) {
    rooms.delete(code)
    broadcastRoomList()
    return
  }
  if (room.hostId === left.id) {
    room.hostId = room.players[0].id
    room.players[0].ready = true
  }
  broadcast(room, { type: 'left', id: left.id })
  broadcast(room, roomSnapshot(room))
  emitMatchStatus(room)
  broadcastRoomList()
}

// Tick active quick-match countdowns every second (fixed 18s window; AI backfills to 22 total cars).
setInterval(() => {
  for (const room of rooms.values()) {
    if (!room.quick || room.started) continue
    if (room.players.length >= MAX_PLAYERS) {
      launchRoom(room)
      continue
    }
    if (room.players.length >= 1) {
      if (room.matchCountdown == null) room.matchCountdown = MATCH_COUNTDOWN_SEC
      else room.matchCountdown--
      if (room.matchCountdown <= 0) {
        launchRoom(room)
      } else {
        emitMatchStatus(room)
        broadcastRoomList()
      }
    }
  }
}, 1000)

setInterval(()=>{
  const now = performance.now()
  for (const room of rooms.values()) {
    if (!room.started || now < room.green) continue
    const humans = room.players.filter(p=>!p.finish && !p.race.run.dsq).map(p=>p.race.traffic)
    // Keep simulating through outstanding time penalties, even after the last human crosses.
    const pending = room.players.filter(p => p.finish && p.finish > room.tick/60-room.grid.paused)
    if (!humans.length && !pending.length) continue
    const until = Math.floor((now-room.green)*.06)
    const old = room.tick
    while (room.tick<Math.min(until,old+15)) room.grid.tick(1/60,++room.tick/60,humans)
    // Don't wait for a driver's next pit snapshot to announce a flag change.
    const control=room.grid.control.state
    if (control.phase!==room.lastFlag) {
      room.lastFlag=control.phase
      broadcast(room,{type:'control',control})
    }
    if (room.grid.cars.length && old !== room.tick) {
      broadcast(room,{type:'grid',cars:room.grid.snapshot()})
      for (const p of pending) results(room,p,true)
    }
  }
},66)

let nextId = 1

wss.on('connection', (ws) => {
  // A bad frame closes this socket only. The close handler owns room cleanup.
  ws.on('error', () => ws.terminate())
  ws.playerId = 'p' + nextId++
  ws.roomCode = null
  send(ws, publicRoomsSnapshot())

  ws.on('message', (raw) => {
    let msg
    try {
      msg = JSON.parse(String(raw))
    } catch {
      return
    }

    if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return
    if (msg.name != null && typeof msg.name !== 'string') return
    if (msg.code != null && typeof msg.code !== 'string') return
    // Only pass usable garage and event selections to every client's lobby.
    if (msg.carId != null && !fleet.some(car => car.id === msg.carId)) delete msg.carId
    if (msg.paint != null && (!Number.isInteger(msg.paint) || msg.paint < 0 || msg.paint > 4)) delete msg.paint
    if (!Number.isInteger(msg.weather) || !skies[msg.weather]) delete msg.weather
    if (!Number.isInteger(msg.track) || !circuits[msg.track]) delete msg.track
    if (!Number.isFinite(msg.laps)) delete msg.laps
    if (msg.type === 'resume' && !ws.roomCode) {
      const room = rooms.get(msg.code)
      const p = room?.players.find(p=>p.resumeKey && p.resumeKey === msg.key)
      if (!room?.started || !p?.grace) return send(ws,{type:'expired'})
      clearTimeout(p.grace)
      p.grace = null
      p.ws.roomCode = null
      p.ws = ws
      ws.roomCode = room.code
      ws.playerId = p.id
      p.race.resume(performance.now())
      send(ws,{...roomSnapshot(room),type:'resumed',id:p.id})
      syncPit(room,p,true)
      for (const other of room.players) if (other!==p) syncPit(room,other)
      if (p.finish || p.race.run.dsq) results(room,p)
      return
    }
    if (msg.type === 'list_rooms') {
      send(ws, publicRoomsSnapshot())
      return
    }

    if (msg.type === 'match_join') {
      removePlayer(ws)
      const laps = Math.max(1,Math.min(20,Math.round(Number(msg.laps)||2)))
      let room = null
      for (const r of rooms.values()) {
        if (r.quick && r.laps === laps && !r.started && r.players.length < MAX_PLAYERS) {
          room = r
          break
        }
      }
      if (!room) {
        const code = makeCode()
        room = {
          code,
          hostId: ws.playerId,
          track: Number(msg.track) || 0,
          weather: Number(msg.weather) || 0,
          started: false,
          isPublic: true, quick: true, laps,
          matchCountdown: null,
          players: [],
        }
        rooms.set(code, room)
      }
      const used = new Set(room.players.map((p) => p.slot))
      let slot = 0
      while (used.has(slot)) slot++
      const rawName = String(msg.name || '').trim()
      const safeName = !rawName || /^Driver(\s*\d*)?$/i.test(rawName) ? `Player ${slot + 1}` : rawName
      const player = {
        id: ws.playerId,
        ws,
        slot,
        name: safeName.slice(0, 16),
        carId: Number(msg.carId) || 6,
        paint: Number(msg.paint) || 0,
        ready: true,
        finish: 0,
      }
      room.players.push(player)
      ws.roomCode = room.code
      player.resumeKey = randomUUID()
      send(ws, { ...roomSnapshot(room), type: 'joined', id: player.id, key:player.resumeKey })
      broadcast(room, roomSnapshot(room), player.id)
      if (room.players.length >= MAX_PLAYERS) {
        launchRoom(room)
      } else {
        if (room.matchCountdown == null) {
          room.matchCountdown = MATCH_COUNTDOWN_SEC
        }
        emitMatchStatus(room)
        broadcastRoomList()
      }
      return
    }

    if (msg.type === 'match_cancel') {
      removePlayer(ws)
      send(ws, { type: 'match_status', code: null, count: 0, max: MAX_PLAYERS, countdown: null, started: false })
      return
    }

    if (msg.type === 'create') {
      removePlayer(ws)
      const code = makeCode()
      const rawName = String(msg.name || '').trim()
      const safeName = !rawName || /^Driver(\s*\d*)?$/i.test(rawName) ? 'Player 1' : rawName
      const player = {
        id: ws.playerId,
        ws,
        slot: 0,
        name: safeName.slice(0, 16),
        carId: Number(msg.carId) || 2,
        paint: Number(msg.paint) || 0,
        ready: true,
        finish: 0,
      }
      const room = {
        code,
        hostId: player.id,
        track: Number(msg.track) || 0,
        weather: Number(msg.weather) || 0,
        started: false,
        isPublic: msg.isPublic !== false, laps: Math.max(1,Math.min(20,Math.round(Number(msg.laps)||2))),
        matchCountdown: null,
        players: [player],
      }
      rooms.set(code, room)
      ws.roomCode = code
      player.resumeKey = randomUUID()
      send(ws, { ...roomSnapshot(room), type: 'joined', id: player.id, key:player.resumeKey })
      broadcastRoomList()
      return
    }

    if (msg.type === 'join') {
      const code = String(msg.code || '').trim().toUpperCase()
      const room = rooms.get(code)
      if (!room) return send(ws, { type: 'error', message: 'Room not found' })
      if (code === ws.roomCode) return send(ws, roomSnapshot(room))
      if (room.started) return send(ws, { type: 'error', message: 'Race already in progress' })
      if (room.players.length >= MAX_PLAYERS) return send(ws, { type: 'error', message: 'Room is full (max ' + MAX_PLAYERS + ')' })

      removePlayer(ws)
      const used = new Set(room.players.map((p) => p.slot))
      let slot = 0
      while (used.has(slot)) slot++

      const rawName = String(msg.name || '').trim()
      const safeName = !rawName || /^Driver(\s*\d*)?$/i.test(rawName) ? `Player ${slot + 1}` : rawName
      const player = {
        id: ws.playerId,
        ws,
        slot,
        name: safeName.slice(0, 16),
        carId: Number(msg.carId) || 2,
        paint: Number(msg.paint) || 0,
        ready: false,
        finish: 0,
      }
      room.players.push(player)
      ws.roomCode = code
      player.resumeKey = randomUUID()
      send(ws, { ...roomSnapshot(room), type: 'joined', id: player.id, key:player.resumeKey })
      broadcast(room, roomSnapshot(room), player.id)
      broadcastRoomList()
      return
    }

    const room = ws.roomCode ? rooms.get(ws.roomCode) : null
    if (!room) return
    const player = room.players.find((p) => p.id === ws.playerId)
    if (!player) return

    if (msg.type === 'config' && room.hostId === player.id && !room.started) {
      if (typeof msg.track === 'number') room.track = msg.track
      if (typeof msg.weather === 'number') room.weather = msg.weather
      broadcast(room, roomSnapshot(room))
      return
    }

    if (msg.type === 'ready' && !room.started) {
      if (typeof msg.ready === 'boolean') player.ready = player.id === room.hostId ? true : msg.ready
      if (typeof msg.carId === 'number') player.carId = msg.carId
      if (typeof msg.paint === 'number') player.paint = msg.paint
      if (typeof msg.name === 'string' && msg.name.trim()) player.name = msg.name.trim().slice(0, 16)
      broadcast(room, roomSnapshot(room))
      return
    }

    if (msg.type === 'start' && !room.started && room.hostId === player.id) {
      const allReady = room.players.every((p) => p.ready || p.id === room.hostId)
      if (!allReady) return send(ws, { type: 'error', message: 'Waiting for all players to be ready' })
      if (!Number.isInteger(room.track) || !circuits[room.track]) return
      if (!room.quick) room.laps = Math.min(20, Math.max(1, Math.round(msg.laps ?? room.laps)))
      launchRoom(room, !!room.quick)
      return
    }

    if (msg.type === 'lobby' && room.hostId === player.id) {
      if (room.players.some(p=>!p.finish && !p.race?.run.dsq)) return
      room.started = false
      room.quick = false
      for (const p of room.players) {
        p.finish = 0
        p.ready = p.id === room.hostId
      }
      broadcast(room, roomSnapshot(room))
      broadcastRoomList()
      return
    }

    const race = room.started && player.race
    if (race && !player.finish && !race.run.dsq && msg.type === 'pit') {
      if (msg.tyre===null || compounds.includes(msg.tyre)) race.run.request(msg.tyre)
      syncPit(room,player)
      return
    }
    if (race && !player.finish && !race.run.dsq && msg.type === 'state') {
      const now = performance.now()
      const stage = race.run.stage, count = race.run.penalties.length, limited = race.run.limited
      const others = room.players.filter(p=>p!==player && !p.finish && !p.race.run.dsq).map(p=>({...p.race.traffic,id:p.id}))
      others.push(...room.grid.traffic())
      if (!race.accept(msg,now,others,room.grid.wet,room.grid)) {
        syncPit(room,player,true)
        return
      }
      const d = race.run.lastD
      broadcast(room,{type:'state',id:player.id,...race.frame,d,y:race.course.profile.height(d)},player.id)
      if (stage!==race.run.stage || count!==race.run.penalties.length || limited!==race.run.limited ||
          !player.syncAt || now-player.syncAt >= (race.run.active ? 95 : 500) || race.run.dsq || race.finished) {
        player.syncAt = now
        syncPit(room,player)
      }
      if (race.finished || race.run.dsq) {
        player.finish = race.run.dsq ? 0 : race.finished
        results(room,player)
        for (const previous of room.players) {
          if (previous!==player && player.finish && previous.finish>player.finish) results(room,previous)
        }
        broadcast(room,roomSnapshot(room))
      }
      return
    }

    if (msg.type === 'leave') {
      removePlayer(ws)
    }
  })

  ws.on('close', () => {
    const room = rooms.get(ws.roomCode)
    const p = room?.players.find(p => p.ws===ws)
    if (!room?.started || !p) return removePlayer(ws)
    p.grace = setTimeout(()=>removePlayer(ws),25000)
  })
})

wss.on('listening',()=>console.log('Neon Rush multiplayer listening on port '+wss.address().port))
