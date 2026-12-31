/**
 * Plays the C++ pictures. Each scene is one WebAssembly program that computes the solid picture of any
 * moment in the visitor's browser; the text on top is SVG from the scene file in this folder.
 */
import { HEIGHT, WIDTH, mix } from './core'

/** What the page needs to know about a C++ picture; written at build time from public/sims. */
export interface SolidFiles {
  wasm: string
  /** Finished picture, for visitors without JavaScript or WebAssembly. */
  still: string
}

interface Program {
  memory: WebAssembly.Memory
  init(): void
  info(): number
  pixels(): number
  frame(time: number, width: number, height: number, scale: number, narrow: number): void
}

export interface SolidPicture {
  /** Places for the text, filled by the last call of `show`. */
  at: Float32Array
  /** `sharp` asks for full resolution, for a picture that does not move. */
  show(time: number, sharp: boolean): void
}

const MOST = 3.5 // the programs have room for 1,900,000 pixels
const SLOW = 26 // milliseconds for one picture; above this the resolution goes down while it moves
const STEP = 0.85

export async function loadSolid(url: string, canvas: HTMLCanvasElement): Promise<SolidPicture> {
  const file = await fetch(url)
  if (!file.ok) throw new Error(`${url}: ${file.status}`)
  const { instance } = await WebAssembly.instantiate(await file.arrayBuffer(), {
    env: { sin: Math.sin, cos: Math.cos, exp: Math.exp, pow: Math.pow, log: Math.log, tanh: Math.tanh },
  })
  const program = instance.exports as unknown as Program
  program.init()
  const at = new Float32Array(program.memory.buffer, program.info(), 1024)
  const pen = canvas.getContext('2d')
  if (!pen) throw new Error('no 2d canvas')
  let quality = 1
  let cost = 0
  return {
    at,
    show(time, sharp) {
      const full = Math.min(MOST, (canvas.clientWidth * Math.min(devicePixelRatio || 1, 2.5)) / WIDTH || 1)
      const scale = Math.max(Math.min(1, full), full * (sharp ? 1 : quality))
      const w = Math.round(WIDTH * scale)
      const h = Math.round(HEIGHT * scale)
      const from = performance.now()
      program.frame(time, w, h, scale, 0)
      if (!sharp) {
        cost = mix(cost, performance.now() - from, 0.15)
        // The first pictures are slow until the browser has optimised the program, so the way up stays open.
        if (cost > SLOW && quality > 0.45) {
          quality *= STEP
          cost = SLOW * 0.75
        } else if (cost < SLOW * 0.55 && quality < 1) {
          quality = Math.min(1, quality / STEP)
          cost = SLOW * 0.75
        }
      }
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      pen.putImageData(new ImageData(new Uint8ClampedArray(program.memory.buffer, program.pixels(), 4 * w * h), w, h), 0, 0)
    },
  }
}
