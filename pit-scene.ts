import * as T from 'three'
import type { Circuit } from './race.ts'
import { lane, outer, boxAt, teams, pitLimit, pathSide } from './pit-rules.ts'
import type { PitRun } from './pit.ts'

type Box = (p: T.Vector3, w: number, h: number, d: number, color: number,
  yaw: number, mat?: T.Material, pitch?: number) => void

export function buildPitLane(course: Circuit, track: T.Object3D, box: Box,
  canvas: (w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) => T.Texture,
  walls: {p: T.Vector3; groups: number}[]) {
  function part(d: number, side: number, y: number, w: number, h: number, depth: number,
    color: number, angle = 0, mat?: T.Material) {
    const p = course.point(d, side)
    p.y += y
    box(p, w, h, depth, color, course.yaw(d) + angle, mat, Math.atan(course.laneGrade(d, side)))
  }
  const white = 0xfcfeff, cyan = 0x23f6e1, gold = 0xffc739
  function board(d: number, side: number, label: string, stripe: number) {
    const map = canvas(256, 96, c => {
      c.fillStyle = '#091424'
      c.fillRect(0, 0, 256, 96)
      c.fillStyle = '#' + stripe.toString(16).padStart(6,'0')
      c.fillRect(0, 83, 256, 13)
      c.fillStyle = 'white'
      c.font = '900 52px Arial'
      c.textAlign = 'center'
      c.fillText(label, 128, 61, 236)
    })
    part(d, side, 3.65, 3.4, 1.28, .13, white, 0, new T.MeshBasicMaterial({ map }))
  }
  for (let i = -lane.start; i < lane.start; i++) {
    const s = i + .5, edge = outer(s), tilt = Math.atan(outer(i+1) - outer(i))
    part(s, (edge + 9) / 2, -.012, edge - 9, .08, 1.09, 0x424853)
    const curb = course.point(s, edge)
    walls.push({ p: curb, groups: course.collisionGroups(s, true) })
    part(s, edge, .44, .48, .9, 1.16, (i & 4) ? 0xcdd2d3 : 0x253144, tilt)
    part(s, edge, .92, .5, .07, 1.16, cyan, tilt)
    const bend = Math.atan(pathSide(i+1) - pathSide(i))
    if (Math.abs(s) < 92) {
      part(s, 14, .03, .16, .015, 1.08, white)
      part(s, 19.4, .03, .12, .015, 1.08, gold)
      if (i % 6 === 0) part(s, lane.divider, .93, .8, .11, 3, cyan)
    } else {
      part(s, pathSide(s) - 2.75, .042, .2, .015, 1.1, white, bend)
      if (i % 7 === 0) {
        for (const sign of [-1,1]) part(s, pathSide(s) + sign*.43, .054, .26, .018, 1.45, cyan, bend - sign*.72)
      }
    }
  }
  for (const k of [-1,1]) {
    const d = lane.limit * k
    part(d, 18.6, .05, 11, .02, .52, white)
    part(d + .6, 18.6, .05, 11, .02, .22, k < 0 ? gold : cyan)
    part(d, 12.45, 1.9, .2, 3.8, .2, 0x202733)
    board(d, 13.8, k < 0 ? 'PIT  ' + pitLimit(course.id) : 'EXIT', k < 0 ? gold : cyan)
  }
  board(-lane.start-3, 12, 'PIT  ↗', gold)
  part(-lane.start-3, 12.45, 1.85, .2, 3.7, .2, 0x202733)
  const colors = [0x2ce7c9,0x386aec,0xff8800,0xff2525,0xdf3340,0x12af84,0xdee8f5,0xc92b36,0x27b2fe,0xff8dca,0x799cff]
  const signals = teams.map((name,i) => {
    const d = boxAt(i)
    for (const k of [-1,1]) {
      part(d + k*3.35, lane.bay, .05, 3.8, .02, .2, white)
      part(d, lane.bay+k*1.85, .05, .15, .02, 6.7, colors[i])
    }
    part(d, lane.bay, .054, 2.7, .02, .2, gold)
    part(d+3.78, 24.65, 1.9, .24, 3.8, .25, 0x283242)
    part(d+3.78, 23.3, 3.82, 3.1, .24, .25, colors[i])
    board(d+3.5, lane.bay, String(i+1).padStart(2,'0') + ' ' + name, colors[i])
    const signal = new T.Mesh(new T.BoxGeometry(2.7,.21,.18),new T.MeshBasicMaterial({color:cyan}))
    signal.position.copy(course.point(d+3.5,lane.bay))
    signal.position.y += 2.85
    signal.rotation.y = -course.yaw(d+3.5)
    signal.visible = false
    track.add(signal)
    return signal
  })
  return (run: PitRun, time: number, busy: number[]) => {
    signals.forEach((light,i) => {
      const mine = run.team === i
      const occupied = busy.includes(i) || (mine && run.locked)
      light.visible = occupied || (mine && (run.active || !!run.requested || !!run.special))
      if (light.visible) light.material.color.setHex(occupied ? 0xff214a :
        run.needsBox && Math.sin(time*10) > 0 ? gold : cyan)
    })
  }
}
