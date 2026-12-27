import type { Front } from './weather.ts'
import type { Control } from './stewards.ts'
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
  isPublic?: boolean
  matchCountdown?: number | null
  players: RoomPlayer[]
}

export interface PublicRoomInfo {
  code: string
  track: number
  weather: number
  count: number
  max: number
  started: boolean
  isPublic: boolean
  countdown: number | null
}

export interface MatchStatus {
  code: string | null
  count: number
  aiCount: number
  max: number
  countdown: number | null
  started: boolean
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
  aiCount?: number
  startAt: number
  countdownMs: number
  players: RoomPlayer[]
}

export interface NetHooks {
  onControl?: (state:Control)=>void
  onPit: (run:PitRun, correction?:CarSnapshot, front?:Front, control?:Control) => void
  onExpired: () => void
  onReclassified: (place:number)=>void
  onStatus: (connected: boolean) => void
  onRoom: (room: RoomState | null, selfId: string) => void
  onStart: (payload: StartPayload) => void
  onError: (message: string) => void
  onRooms?: (rooms: PublicRoomInfo[]) => void
  onMatch?: (status: MatchStatus) => void
}

function defaultUrl() {
  try {
    const qp = new URLSearchParams(location.search).get('ws')
    if (qp) return qp
    const saved = localStorage.getItem('nr.wsUrl')
    if (saved) return saved
  } catch {}
  const host = location.hostname || ''
  if (location.protocol === 'http:' && (host === '127.0.0.1' || host === 'localhost')) {
    return `ws://${host}:5185`
  }
  return 'wss://neon-rush-multiplayer-2jjo.onrender.com'
}

export function createNet(hooks: NetHooks) {
  let ws: WebSocket | null = null
  let selfId = ''
  let room: RoomState | null = null
  const remotes = new Map<string, RemoteCar>()
  type PitSnapshot=Traffic & Pick<PitRun,'stage'|'remaining'|'serviceTime'|'requested'|'compound'>
  const traffic = new Map<string,PitSnapshot>()
  let grid: (PitSnapshot & {yawKick:number;finish:number})[] = []
  let gridAt = 0
  let resumeKey = '', reconnectAt = 0
  let result: {total:number; added:number; place:number} | null = null
  function clearSession() {
    result = null
    grid = []
    gridAt = 0
    reconnectAt = 0
    resumeKey = ''
    room = null
    remotes.clear()
    traffic.clear()
  }
  function expire() {
    clearSession()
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
      send({ type: 'list_rooms' })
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
        clearSession()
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
      if (!msg || typeof msg.type !== 'string') return
      if (msg.type === 'expired') return expire()
      if (msg.type === 'control') return hooks.onControl?.(msg.control)
      if (msg.type === 'grid') {
        grid = msg.cars
        gridAt = performance.now()
      }
      if (msg.type === 'pitSync') {
        if (msg.id === selfId) hooks.onPit(msg.pit,msg.correction,msg.front,msg.control)
        else traffic.set(msg.id,{...msg.traffic,...msg.pit})
      } else if (msg.type === 'finish') {
        traffic.delete(msg.id)
        const driver = room?.players.find(p => p.id === msg.id)
        if (driver) driver.finish = msg.time
        if (msg.id===selfId) {
          if (result && result.place!==msg.place) hooks.onReclassified(msg.place)
          result = {total:msg.time,added:msg.added,place:msg.place}
        }
      } else if (msg.type === 'joined' || msg.type === 'resumed') {
        if (msg.type === 'joined') clearSession()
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
        if (room) { room.started = true; room.players = msg.players }
        traffic.clear()
        result = null
        grid = []
        hooks.onStart({
          laps: msg.laps ?? 2,
          track: msg.track,
          weather: msg.weather,
          aiCount: typeof msg.aiCount === 'number' ? msg.aiCount : 0,
          startAt: msg.startAt,
          countdownMs: msg.countdownMs ?? 6000,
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
      } else if (msg.type === 'room_list') {
        hooks.onRooms?.(Array.isArray(msg.rooms) ? msg.rooms : [])
      } else if (msg.type === 'match_status') {
        if (!msg.code && room && !room.started) {
          clearSession()
          hooks.onRoom(null, selfId)
        }
        hooks.onMatch?.({
          code: msg.code ?? null,
          count: Number(msg.count) || 0,
          aiCount: Number(msg.aiCount) || 0,
          max: Number(msg.max) || 22,
          countdown: msg.countdown ?? null,
          started: Boolean(msg.started),
        })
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
    const now = performance.now()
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
    if (grid.length && now - gridAt < 350) {
      for (const frame of grid) {
        if (!frame.finish && !frame.held) frame.d += frame.pace * dt
      }
    }
  }

  return {
    connect,
    connected: () => ws?.readyState === WebSocket.OPEN,
    selfId: () => selfId,
    room: () => room,
    remotes,
    stepRemotes,
    createRoom: (name: string, carId: number, paint: number, track: number, weather: number, laps=2) =>
      send({ type: 'create', name, carId, paint, track, weather, laps }),
    joinRoom: (code: string, name: string, carId: number, paint: number) =>
      send({ type: 'join', code, name, carId, paint }),
    quickMatch: (name: string, carId: number, paint: number, track: number, weather: number, laps=2) =>
      send({ type: 'match_join', name, carId, paint, track, weather, laps }),
    cancelMatch: () => send({ type: 'match_cancel' }),
    listRooms: () => send({ type: 'list_rooms' }),
    setConfig: (track: number, weather: number) => send({ type: 'config', track, weather }),
    setReady: (ready: boolean, name: string, carId: number, paint: number) =>
      send({ type: 'ready', ready, name, carId, paint }),
    startRace: (laps:number) => send({ type: 'start',laps }),
    get result() { return result },
    traffic,
    get grid() { return grid },
    waiting: () => !!reconnectAt || ws?.readyState!==WebSocket.OPEN,
    requestPit: (tyre:Tyre|null) => send({type:'pit',tyre}),
    backToLobby: () => send({ type: 'lobby' }),
    sendState: (snap: CarSnapshot) => send({ type: 'state', ...snap }),

    leave: () => {
      send({ type: 'leave' })
      clearSession()
      hooks.onRoom(null, selfId)
    },
  }
}
