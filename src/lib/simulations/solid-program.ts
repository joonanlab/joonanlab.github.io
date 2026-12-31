/** The C++ picture program (WebAssembly). It runs in the worker, or on the page where workers fail. */
interface Exports {
  memory: WebAssembly.Memory
  init(): void
  info(): number
  pixels(): number
  frame(time: number, width: number, height: number, scale: number, narrow: number): void
}

export interface Job {
  time: number
  width: number
  height: number
  scale: number
}

export interface Drawn {
  pixels: Uint8ClampedArray<ArrayBuffer>
  /** Places for the text. */
  at: Float32Array
  /** Milliseconds this picture took. */
  cost: number
}

export async function loadProgram(url: string): Promise<(job: Job) => Drawn> {
  const file = await fetch(url)
  if (!file.ok) throw new Error(`${url}: ${file.status}`)
  const { instance } = await WebAssembly.instantiate(await file.arrayBuffer(), {
    env: { sin: Math.sin, cos: Math.cos, exp: Math.exp, pow: Math.pow, log: Math.log, tanh: Math.tanh },
  })
  const program = instance.exports as unknown as Exports
  program.init()
  return ({ time, width, height, scale }) => {
    const from = performance.now()
    program.frame(time, width, height, scale, 0)
    const { buffer } = program.memory
    return {
      pixels: new Uint8ClampedArray(buffer, program.pixels(), 4 * width * height).slice(),
      at: new Float32Array(buffer, program.info(), 200).slice(),
      cost: performance.now() - from,
    }
  }
}
