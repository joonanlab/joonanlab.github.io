/** Text over a C++ picture: labels that appear and leave at given times. */
import { COLOR, HALO, label, phase, type Bilingual, type LabelRole } from './core'

interface Look {
  role?: LabelRole
  color?: string
  anchor?: 'start' | 'middle' | 'end'
}

/** A writer for the act that is on screen from `from` to `to`; it returns SVG markup. */
export function act(time: number, from: number, to = Infinity) {
  const leave = to === Infinity ? 1 : 1 - phase(time, to - 0.4, to)
  /** `after` is the number of seconds from the start of the act; `until` ends the label earlier. */
  return (after: number, x: number, y: number, text: string | Bilingual, look: Look = {}, until = Infinity): string => {
    const start = from + after
    let opacity = (start <= 0 ? 1 : phase(time, start, start + 0.5)) * leave
    if (until !== Infinity) opacity *= 1 - phase(time, from + until - 0.4, from + until)
    if (!(opacity > 0) || !Number.isFinite(x + y)) return ''
    const { role = 'label', color = COLOR.soft, anchor = 'start' } = look
    return `<g opacity="${opacity.toFixed(2)}">${label(x, y, text, { role, color, anchor, extra: HALO })}</g>`
  }
}
