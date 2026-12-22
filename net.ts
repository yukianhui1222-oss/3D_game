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
  track: number
  weather: number
  aiCount?: number
  startAt: number
  players: RoomPlayer[]
}

export interface NetHooks {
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
  const host = location.hostname || '127.0.0.1'
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${proto}//${host}:5185`
}

export function createNet(hooks: NetHooks) {
  let ws: WebSocket | null = null
  let selfId = ''
  let room: RoomState | null = null
  const remotes = new Map<string, RemoteCar>()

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
      hooks.onStatus(true)
      send({ type: 'list_rooms' })
    }
    ws.onclose = () => {
      hooks.onStatus(false)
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
      if (msg.type === 'joined') {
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
      } else if (msg.type === 'start') {
        remotes.clear()
        hooks.onStart({
          track: msg.track,
          weather: msg.weather,
          aiCount: typeof msg.aiCount === 'number' ? msg.aiCount : 0,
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
      } else if (msg.type === 'room_list') {
        hooks.onRooms?.(Array.isArray(msg.rooms) ? msg.rooms : [])
      } else if (msg.type === 'match_status') {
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
    quickMatch: (name: string, carId: number, paint: number, track: number, weather: number) =>
      send({ type: 'match_join', name, carId, paint, track, weather }),
    cancelMatch: () => send({ type: 'match_cancel' }),
    listRooms: () => send({ type: 'list_rooms' }),
    setConfig: (track: number, weather: number) => send({ type: 'config', track, weather }),
    setReady: (ready: boolean, name: string, carId: number, paint: number) =>
      send({ type: 'ready', ready, name, carId, paint }),
    startRace: () => send({ type: 'start' }),
    backToLobby: () => send({ type: 'lobby' }),
    sendState: (snap: CarSnapshot) => send({ type: 'state', ...snap }),
    sendFinish: (time: number) => send({ type: 'finish', time }),
    leave: () => {
      send({ type: 'leave' })
      room = null
      remotes.clear()
      hooks.onRoom(null, selfId)
    },
  }
}
