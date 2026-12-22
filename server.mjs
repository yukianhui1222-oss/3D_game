import { randomUUID } from 'node:crypto'
import { circuits } from './race.ts'
import { PitAuthority } from './pit-authority.ts'
import { WebSocketServer } from 'ws'

const PORT = Number(process.env.PORT || 5185)
const wss = new WebSocketServer({ host: '0.0.0.0', port: PORT })

/** @type {Map<string, any>} */
const rooms = new Map()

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
  const data = { type:'pitSync', id:player.id, traffic:a.traffic, pit:a.run }
  if (correct) send(player.ws,{ ...data, correction:a.frame })
  else send(player.ws,data)
  broadcast(room,data,player.id)
}
function results(room,player) {
  const a = player.race
  const place = 1 + room.players.filter(p => p !== player && p.finish && p.finish < player.finish).length
  broadcast(room,{type:'finish',id:player.id,time:player.finish,added:a.run.addition,place,dsq:a.run.dsq})
}
function roomSnapshot(room) {
  return {
    type: 'room',
    code: room.code,
    hostId: room.hostId,
    track: room.track,
    weather: room.weather,
    started: room.started,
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
  if (room.players.length === 0) {
    rooms.delete(code)
    return
  }
  if (room.hostId === left.id) {
    room.hostId = room.players[0].id
    room.players[0].ready = true
  }
  broadcast(room, { type: 'left', id: left.id })
  broadcast(room, roomSnapshot(room))
}

let nextId = 1

wss.on('connection', (ws) => {
  ws.playerId = 'p' + nextId++
  ws.roomCode = null

  ws.on('message', (raw) => {
    let msg
    try {
      msg = JSON.parse(String(raw))
    } catch {
      return
    }

    if (!msg || typeof msg !== 'object') return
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
    if (msg.type === 'create') {
      removePlayer(ws)
      const code = makeCode()
      const player = {
        id: ws.playerId,
        ws,
        slot: 0,
        name: String(msg.name || 'Driver 1').slice(0, 16),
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
        players: [player],
      }
      rooms.set(code, room)
      ws.roomCode = code
      player.resumeKey = randomUUID()
      send(ws, { ...roomSnapshot(room), type: 'joined', id: player.id, key:player.resumeKey })
      return
    }

    if (msg.type === 'join') {
      const code = String(msg.code || '').trim().toUpperCase()
      const room = rooms.get(code)
      if (!room) return send(ws, { type: 'error', message: 'Room not found' })
      if (room.started) return send(ws, { type: 'error', message: 'Race already in progress' })
      if (room.players.length >= 4) return send(ws, { type: 'error', message: 'Room is full (max 4)' })

      removePlayer(ws)
      const used = new Set(room.players.map((p) => p.slot))
      let slot = 0
      while (used.has(slot)) slot++

      const player = {
        id: ws.playerId,
        ws,
        slot,
        name: String(msg.name || `Driver ${slot + 1}`).slice(0, 16),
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
      room.laps = Math.min(20,Math.max(1,Math.round(Number(msg.laps)||2)))
      room.started = true
      const green = performance.now()+6000
      for (const p of room.players) {
        p.finish = 0
        p.race = new PitAuthority(circuits[room.track],room.laps,p.carId,p.slot,green)
      }
      broadcast(room, {
        type: 'start',
        track: room.track,
        weather: room.weather,
        startAt: Date.now() + 6000, laps:room.laps,
        players: roomSnapshot(room).players,
      })
      return
    }

    if (msg.type === 'lobby' && room.hostId === player.id) {
      if (room.players.some(p=>!p.finish && !p.race?.run.dsq)) return
      room.started = false
      for (const p of room.players) {
        p.finish = 0
        p.ready = p.id === room.hostId
      }
      broadcast(room, roomSnapshot(room))
      return
    }

    const race = room.started && player.race
    if (race && !player.finish && !race.run.dsq && msg.type === 'pit') {
      if (['soft','wet',null].includes(msg.tyre)) race.run.request(msg.tyre)
      syncPit(room,player)
      return
    }
    if (race && !player.finish && !race.run.dsq && msg.type === 'state') {
      const now = performance.now()
      const stage = race.run.stage, count = race.run.penalties.length, limited = race.run.limited
      const others = room.players.filter(p=>p!==player && !p.finish && !p.race.run.dsq).map(p=>p.race.traffic)
      if (!race.accept(msg,now,others)) {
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

console.log(`Neon Rush multiplayer server listening on ws://0.0.0.0:${PORT}`)
