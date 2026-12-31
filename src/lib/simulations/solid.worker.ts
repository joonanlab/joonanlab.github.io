/** Computes the C++ pictures away from the page, so that a slow computer still scrolls smoothly. */
import { loadProgram, type Drawn, type Job } from './solid-program'

const port = self as unknown as {
  onmessage: ((event: MessageEvent<string | Job>) => void) | null
  postMessage(message: 'ready' | 'failed' | Drawn, transfer?: Transferable[]): void
}
let draw: ((job: Job) => Drawn) | null = null

port.onmessage = ({ data }) => {
  if (typeof data === 'string') {
    loadProgram(data).then(
      (made) => {
        draw = made
        port.postMessage('ready')
      },
      () => port.postMessage('failed')
    )
  } else if (draw) {
    const drawn = draw(data)
    port.postMessage(drawn, [drawn.pixels.buffer, drawn.at.buffer as ArrayBuffer])
  }
}
