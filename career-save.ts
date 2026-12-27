import { events, newCareer, prices, restore, stars, upgradeCost, type Career } from './career.ts'
import { fleet, isFormulaId } from './garage.ts'

const key = 'nr.career.v1'
const backup = key + '.previous'
type Store = Pick<Storage, 'getItem' | 'setItem'>

function valid(data: unknown): data is Career {
  if (!data || typeof data !== 'object') return false
  const row = data as Partial<Career>
  return Array.isArray(row.owned) && row.owned.includes(1) && Array.isArray(row.results) &&
    row.results.length > 0 && Number.isSafeInteger(row.credits) && row.credits! >= 0
}

function readable(value: string | null) {
  try { return !!value && valid(JSON.parse(value)) } catch { return false }
}

export function readCareer(store: Store): Career {
  const value = store.getItem(key)
  if (readable(value)) return restore(value)
  const previous = store.getItem(backup)
  return readable(previous) ? restore(previous) : newCareer()
}

export function writeCareer(store: Store, profile: Career) {
  const value = JSON.stringify(profile)
  if (!readable(value)) throw Error('Invalid career snapshot')
  const previous = store.getItem(key)
  if (value === previous) return
  // Commit first. A full store must never sacrifice the current save for a backup.
  store.setItem(key, value)
  if (previous && readable(previous)) {
    try { store.setItem(backup, previous) } catch { /* optional on quota-limited devices */ }
  }
}

// Purchases are permanent. Reconcile the difference, never sum the wallets
// or pay the same event twice. Keep the leading save's fitted setup and look.
export function mergeCareer(local: Career, remote: unknown): Career {
  if (!valid(remote)) return local
  const cloud = restore(JSON.stringify(remote))
  const lead = cloud.earned - local.earned || cloud.runs - local.runs || stars(cloud) - stars(local)
  const base = lead > 0 ? cloud : local
  const other = lead > 0 ? local : cloud
  const merged = restore(JSON.stringify(base))
  for (const k of ['dailyClaim','earned','wins','podiums','km','peak','drift','runs'] as const)
    merged[k] = Math.max(merged[k], other[k])
  events.forEach((event, i) => {
    const dest = merged.results[i], src = other.results[i]
    dest.mask |= src.mask
    dest.clears = Math.max(dest.clears, src.clears)
    const higher = event[1] === 'drift' || event[1] === 'escape'
    if (src.best && (!dest.best || (higher ? src.best > dest.best : src.best < dest.best)))
      dest.best = src.best
  })
  for (const { id } of fleet) {
    if (!other.owned.includes(id)) continue
    const src = other.cars[id], dest = merged.cars[id]
    if (!merged.owned.includes(id)) {
      merged.owned.push(id)
      // Formula cars are selected for free in the showroom.
      if (!isFormulaId(id)) merged.credits -= prices[id]
      dest.look = { ...src.look }
    }
    src.purchased.forEach((level, i) => {
      if (level <= dest.purchased[i]) return
      for (let j = dest.purchased[i]; j < level; j++) merged.credits -= upgradeCost(i, j)
      dest.purchased[i] = level
      dest.fitted[i] = src.fitted[i]
    })
  }
  merged.credits = Math.max(0, merged.credits)
  return merged
}

// Serialize writes behind the initial merge. A failed read must never cause a
// fresh local save to replace the account's existing progress.
export class ProfileSync {
  private revision = 0
  private pending = Promise.resolve()
  private ready = false

  private queue(task: () => Promise<void>) {
    const pending = this.pending.then(task)
    this.pending = pending.catch(() => {})
    return pending
  }

  begin(read?: (active: () => boolean) => Promise<boolean>) {
    const revision = ++this.revision
    const active = () => revision === this.revision
    this.ready = false
    if (!read) return
    return this.queue(async () => {
      // Run outside the auth event handler.
      await new Promise(resolve => setTimeout(resolve, 0))
      if (!active()) return
      const ok = await read(active)
      if (active()) this.ready = ok
    })
  }

  save(write: () => Promise<void>) {
    const revision = this.revision
    return this.queue(async () => {
      if (revision !== this.revision) return
      if (!this.ready) throw Error('Cloud profile unavailable. Reconnect before syncing.')
      await write()
    })
  }
}
