import type { PitRun, Traffic, Tyre } from './pit.ts'
export interface RoomPlayer {
  id: string
  slot: number
  name: string
  carId: number
  paint: number
  ready: boolean
  finish: number
}

export interface RoomState {
  code: string
  hostId: string
  track: number
  weather: number
  started: boolean
  players: RoomPlayer[]
}

export interface CarSnapshot {
  x: number
  y: number
  z: number
  yaw: number
  speed: number
  steer: number
  boost: boolean
  brake: boolean
  d: number
}

export interface RemoteCar extends CarSnapshot {
  id: string
  tx: number
  ty: number
  tz: number
  tyaw: number
  tspeed: number
  tsteer: number
  td: number
  seen: number
}

export interface StartPayload {
  laps: number
  track: number
  weather: number
  startAt: number
  players: RoomPlayer[]
}

export interface NetHooks {
  onPit: (run:PitRun, correction?:CarSnapshot) => void
  onExpired: () => void
  onStatus: (connected: boolean) => void
  onRoom: (room: RoomState | null, selfId: string) => void
  onStart: (payload: StartPayload) => void
  onError: (message: string) => void
}

function defaultUrl() {
  const host = location.hostname || '127.0.0.1'
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${proto}//${host}:5185`
}

export function createNet(hooks: NetHooks) {
  let ws: WebSocket | null = null
  let selfId = ''
  let room: RoomState | null = null
  const remotes = new Map<string, RemoteCar>()
  const traffic = new Map<string,Traffic>()
  let resumeKey = '', reconnectAt = 0
  let result: {total:number; added:number; place:number} | null = null
  function expire() {
    reconnectAt = 0
    resumeKey = ''
    room = null
    remotes.clear()
    traffic.clear()
    hooks.onRoom(null,'')
    hooks.onExpired()
  }

  function connect(url = defaultUrl()) {
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return
    try {
      ws = new WebSocket(url)
    } catch {
      hooks.onStatus(false)
      hooks.onError('Unable to connect to multiplayer server')
      return
    }
    ws.onopen = () => {
      if (reconnectAt && room) send({type:'resume',code:room.code,key:resumeKey})
      hooks.onStatus(true)
    }
    ws.onclose = () => {
      hooks.onStatus(false)
      if (room?.started && resumeKey) {
        if (!reconnectAt) reconnectAt = Date.now()
        if (Date.now()-reconnectAt>25000) return expire()
        setTimeout(()=>{if(reconnectAt && room) connect(url)},750)
        return
      }
      if (room) {
        room = null
        remotes.clear()
        hooks.onRoom(null, '')
      }
    }
    ws.onerror = () => {
      hooks.onStatus(false)
      hooks.onError('Multiplayer server offline (run npm run server)')
    }
    ws.onmessage = (ev) => {
      let msg: any
      try {
        msg = JSON.parse(String(ev.data))
      } catch {
        return
      }
      if (msg.type === 'expired') return expire()
      if (msg.type === 'pitSync') {
        if (msg.id === selfId) hooks.onPit(msg.pit,msg.correction)
        else traffic.set(msg.id,msg.traffic)
      } else if (msg.type === 'finish') {
        traffic.delete(msg.id)
        if (msg.id===selfId) result = {total:msg.time,added:msg.added,place:msg.place}
      } else if (msg.type === 'joined' || msg.type === 'resumed') {
        if (msg.key) resumeKey = msg.key
        reconnectAt = 0
        selfId = msg.id
        room = msg
        hooks.onRoom(room, selfId)
      } else if (msg.type === 'room') {
        room = msg
        const active = new Set((room?.players || []).map((p) => p.id))
        for (const id of remotes.keys()) if (!active.has(id)) remotes.delete(id)
        hooks.onRoom(room, selfId)
      } else if (msg.type === 'left') {
        remotes.delete(msg.id)
        traffic.delete(msg.id)
      } else if (msg.type === 'start') {
        remotes.clear()
        if (room) room.started = true
        traffic.clear()
        result = null
        hooks.onStart({
          laps: msg.laps ?? 2,
          track: msg.track,
          weather: msg.weather,
          startAt: msg.startAt,
          players: msg.players,
        })
      } else if (msg.type === 'state') {
        const cur = remotes.get(msg.id)
        if (!cur) {
          remotes.set(msg.id, {
            id: msg.id,
            x: msg.x,
            y: msg.y,
            z: msg.z,
            yaw: msg.yaw,
            speed: msg.speed,
            steer: msg.steer,
            boost: !!msg.boost,
            brake: !!msg.brake,
            d: msg.d,
            tx: msg.x,
            ty: msg.y,
            tz: msg.z,
            tyaw: msg.yaw,
            tspeed: msg.speed,
            tsteer: msg.steer,
            td: msg.d,
            seen: performance.now(),
          })
        } else {
          cur.tx = msg.x
          cur.ty = msg.y
          cur.tz = msg.z
          cur.tyaw = msg.yaw
          cur.tspeed = msg.speed
          cur.tsteer = msg.steer
          cur.td = msg.d
          cur.boost = !!msg.boost
          cur.brake = !!msg.brake
          cur.seen = performance.now()
        }
      } else if (msg.type === 'error') {
        hooks.onError(String(msg.message || 'Server error'))
      }
    }
  }

  function send(data: unknown) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(data))
      return true
    }
    return false
  }

  function stepRemotes(dt: number) {
    const k = 1 - Math.exp(-dt * 14)
    for (const r of remotes.values()) {
      r.x += (r.tx - r.x) * k
      r.y += (r.ty - r.y) * k
      r.z += (r.tz - r.z) * k
      const err = Math.atan2(Math.sin(r.tyaw - r.yaw), Math.cos(r.tyaw - r.yaw))
      r.yaw += err * k
      r.speed += (r.tspeed - r.speed) * k
      r.steer += (r.tsteer - r.steer) * k
      r.d += (r.td - r.d) * k
    }
  }

  return {
    connect,
    connected: () => ws?.readyState === WebSocket.OPEN,
    selfId: () => selfId,
    room: () => room,
    remotes,
    stepRemotes,
    createRoom: (name: string, carId: number, paint: number, track: number, weather: number) =>
      send({ type: 'create', name, carId, paint, track, weather }),
    joinRoom: (code: string, name: string, carId: number, paint: number) =>
      send({ type: 'join', code, name, carId, paint }),
    setConfig: (track: number, weather: number) => send({ type: 'config', track, weather }),
    setReady: (ready: boolean, name: string, carId: number, paint: number) =>
      send({ type: 'ready', ready, name, carId, paint }),
    startRace: (laps:number) => send({ type: 'start',laps }),
    get result() { return result },
    traffic,
    waiting: () => !!reconnectAt || ws?.readyState!==WebSocket.OPEN,
    requestPit: (tyre:Tyre|null) => send({type:'pit',tyre}),
    backToLobby: () => send({ type: 'lobby' }),
    sendState: (snap: CarSnapshot) => send({ type: 'state', ...snap }),

    leave: () => {
      send({ type: 'leave' })
      reconnectAt = 0
      resumeKey = ''
      traffic.clear()
      room = null
      remotes.clear()
      hooks.onRoom(null, selfId)
    },
  }
}
