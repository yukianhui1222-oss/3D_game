import { clamp, type Circuit } from './race.ts'
import { Weather, gripFactor } from './weather.ts'
import { f1Pace } from './collision.ts'
import { PitDriver } from './pit-drive.ts'
import type { Traffic } from './pit.ts'

// A room runs one backfill grid. All clients receive the same positions and leases.
export function backfill(course:Circuit, laps:number, firstSlot:number, count:number, weather:number) {
  const sky = new Weather()
  sky.reset(weather,course.length)
  const cars = Array.from({length:count},(_,i)=>{
    const slot = firstSlot+i
    const side = slot%2 ? -3.8 : 3.8
    const driver = new PitDriver(course.id,course.length,laps,i%11,i,sky.wet)
    return {driver, d:-5-8*slot, side, pace:0, sideVel:0, yawKick:0, finish:0}
  })
  const traffic = (): Traffic[] => cars.map(({driver,d,side,pace})=>({
    d,side,pace,team:driver.run.team,held:driver.run.locked,merging:driver.routing,
  }))
  return {
    cars, traffic,
    get wet(){return sky.wet},
    get front(){return sky.mode === 9 ? {segment:sky.segment, air:sky.air, wet:sky.wet} : undefined},
    tick(dt:number,time:number,humans:Traffic[]) {
      sky.advance(dt)
      const field = traffic().concat(humans)
      cars.forEach((car,i)=>{
        const {driver} = car
        if (driver.tick(car,field[i],field,dt,sky.wet,time)) {
          if (driver.run.locked) field[i].held = true
          return
        }
        const cap = f1Pace(course,car.d,i) * Math.sqrt(gripFactor(sky.wet)) * driver.run.botPace(sky.wet)
        let target = cap
        for (const other of field) {
          if (other === field[i] || Math.abs(other.side-car.side)>2.6) continue
          const gap = course.delta(other.d,car.d)
          if (gap>0 && gap<16) target = Math.min(target,other.pace+Math.max(0,gap-6))
        }
        car.pace += clamp(target-car.pace,-28*dt,22*dt)
        const line = i%2 ? -2.9 : 2.9
        car.side += clamp(line-car.side,-3*dt,3*dt)
        car.yawKick *= Math.exp(-5*dt)
        car.d += car.pace*dt
        if (!car.finish && car.d>=course.length*laps) car.finish = time+driver.run.finish()
      })
    },
    snapshot() {
      return cars.map(({driver,d,side,pace,yawKick,finish})=>({
        d,side,pace,yawKick,finish,team:driver.run.team,held:driver.run.locked,merging:driver.routing,
        serviceTime:driver.run.serviceTime,requested:driver.run.requested,compound:driver.run.compound,stage:driver.run.stage,remaining:driver.run.remaining,
      }))
    },
  }
}
