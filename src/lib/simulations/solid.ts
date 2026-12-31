/**
 * Plays the C++ pictures. Each scene is one WebAssembly program that computes the solid picture of any
 * moment in the visitor's browser; the text on top is SVG from the scene file in this folder.
 *
 * The program runs in a worker, at most 30 times per second, and the resolution goes down on slow computers.
 */
import { HEIGHT, WIDTH, mix } from './core'
import { loadProgram, type Drawn, type Job } from './solid-program'

/** What the page needs to know about a C++ picture; written at build time from public/sims. */
export interface SolidFiles {
  wasm: string
  /** Finished picture, for visitors without JavaScript or WebAssembly. */
  still: string
}

export interface SolidPicture {
  /**
   * Draws the picture of a moment and then calls `done` with the places for the text. A moving picture may be
   * skipped when the last one is not ready. `sharp` asks for full resolution, for a picture that stays.
   */
  show(time: number, sharp: boolean, done: (at: Float32Array) => void): void
  close(): void
}

const MOST = 3.5 // the programs have room for 1,900,000 pixels
const MOVING = 2.2 // a picture that moves needs less detail than one that stays
const LEAST = 0.75
const PACE = 1000 / 30 - 5 // milliseconds between two moving pictures; the 5 absorb the rhythm of the screen
const SLOW = 24 // milliseconds for one picture; above this the resolution goes down while it moves
const STEP = 0.85

type Engine = { draw(job: Job, done: (drawn: Drawn) => void): void; close(): void }

function inWorker(url: string): Promise<Engine> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./solid.worker.ts', import.meta.url))
    const fail = () => {
      worker.terminate()
      reject(new Error('no worker'))
    }
    let finish: (drawn: Drawn) => void = () => {}
    worker.onerror = fail
    worker.onmessage = ({ data }: MessageEvent<'ready' | 'failed' | Drawn>) => {
      if (data === 'failed') fail()
      else if (data === 'ready') {
        resolve({
          draw(job, done) {
            finish = done
            worker.postMessage(job)
          },
          close: () => worker.terminate(),
        })
      } else finish(data)
    }
    worker.postMessage(new URL(url, location.href).href)
  })
}

async function onPage(url: string): Promise<Engine> {
  const draw = await loadProgram(url)
  return { draw: (job, done) => done(draw(job)), close: () => {} }
}

export async function loadSolid(url: string, canvas: HTMLCanvasElement): Promise<SolidPicture> {
  const pen = canvas.getContext('2d')
  if (!pen) throw new Error('no 2d canvas')
  const engine = await inWorker(url).catch(() => onPage(url))
  let quality = 0.7
  let cost = SLOW * 0.75
  let busy = false
  let started = 0
  let next: (() => void) | null = null

  const show: SolidPicture['show'] = (time, sharp, done) => {
    if (busy) {
      next = () => show(time, sharp, done)
      return
    }
    const now = performance.now()
    if (!sharp && now - started < PACE) return
    started = now
    busy = true
    const full = (canvas.clientWidth * Math.min(devicePixelRatio || 1, 2.5)) / WIDTH || 1
    const scale = sharp ? Math.min(MOST, full) : Math.max(Math.min(LEAST, full), Math.min(MOVING, full) * quality)
    const width = Math.round(WIDTH * scale)
    const height = Math.round(HEIGHT * scale)
    engine.draw({ time, width, height, scale }, (drawn) => {
      busy = false
      if (!sharp) {
        cost = mix(cost, drawn.cost, 0.15)
        // The first pictures are slow until the browser has optimised the program, so the way up stays open.
        if (cost > SLOW && quality > 0.35) {
          quality *= STEP
          cost = SLOW * 0.75
        } else if (cost < SLOW * 0.55 && quality < 1) {
          quality = Math.min(1, quality / STEP)
          cost = SLOW * 0.75
        }
      }
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      pen.putImageData(new ImageData(drawn.pixels, width, height), 0, 0)
      done(drawn.at)
      const waiting = next
      next = null
      waiting?.()
    })
  }
  return { show, close: engine.close }
}
