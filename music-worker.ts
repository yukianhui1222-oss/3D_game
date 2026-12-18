import { soundtrack } from './music.ts'

const samples = soundtrack()
self.postMessage(samples, { transfer: [samples.buffer] })
