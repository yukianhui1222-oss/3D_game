import { route } from './challenges.ts'

// Draw the same streets as the 3D city, cropped to the challenge district.
export function drawAtlas(
  canvas: HTMLCanvasElement,
  player: { x: number; z: number },
  heading: number,
  records: number[],
  target?: number,
) {
  const c = canvas.getContext('2d')!
  const relay = target !== undefined
  const X = (x: number) => x + 148,
    Y = (z: number) => z + 292
  c.clearRect(0, 0, canvas.width, canvas.height)
  c.fillStyle = '#100e2b'
  c.fillRect(0, 0, canvas.width, canvas.height)
  c.fillStyle = '#242048'
  for (let i = -5; i < 16; i++)
    for (let j = -10; j < 10; j++) c.fillRect(X(i * 32) + 4, Y(j * 32) + 4, 24, 24)
  c.lineJoin = 'round'
  if (relay) {
    c.beginPath()
    c.moveTo(X(0), Y(0))
    for (const gate of route) c.lineTo(X(gate.x), Y(gate.z))
    c.lineWidth = 6
    c.strokeStyle = '#776cae'
    c.stroke()
    c.beginPath()
    c.moveTo(X(0), Y(0))
    for (const gate of route.slice(0, target)) c.lineTo(X(gate.x), Y(gate.z))
    c.strokeStyle = '#54fff7'
    c.stroke()
  }
  for (const [i, g] of route.entries()) {
    const x = X(g.x),
      y = Y(g.z)
    const done = relay ? i < target : records[i] > 0
    c.fillStyle = done ? '#54fff7' : relay && i !== target ? '#bebaea' : '#ffcf64'
    c.beginPath()
    c.arc(x, y, 19, 0, 2 * Math.PI)
    c.fill()
    c.font = 'bold 24px Arial'
    c.textAlign = 'center'
    c.fillStyle = '#100e2b'
    c.fillText(String(i + 1), x, y + 8)
    if (!relay) {
      c.fillStyle = '#09071e'
      c.fillRect(x - 52, y + 22, 104, 36)
      c.fillStyle = done ? '#fff' : '#ffcf64'
      c.font = 'bold 23px Arial'
      c.fillText(done ? String(records[i]) : '—', x, y + 48)
    }
  }
  const px = X(player.x),
    py = Y(player.z)
  const x = Math.max(19, Math.min(canvas.width - 19, px)),
    y = Math.max(19, Math.min(canvas.height - 19, py))
  c.save()
  c.translate(x, y)
  c.rotate(px === x && py === y ? heading : Math.atan2(px - x, y - py))
  c.beginPath()
  c.moveTo(0, -19)
  c.lineTo(13, 14)
  c.lineTo(0, 8)
  c.lineTo(-13, 14)
  c.closePath()
  c.lineWidth = 3
  c.strokeStyle = '#fff'
  c.stroke()
  c.fillStyle = '#ff307e'
  c.fill()
  c.restore()
}
