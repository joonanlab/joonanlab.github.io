/**
 * Shared types and drawing helpers for the research simulations.
 *
 * A scene is made from synthetic data by `create(random)`. It computes everything
 * up front and then draws any moment of the animation as SVG markup, so the same
 * code writes the finished picture at build time and plays it in the browser.
 */
export interface Bilingual {
  en: string
  ko: string
}

export interface Scene {
  /** Length of the animation in seconds. */
  seconds: number
  /** Optional reusable SVG <defs> markup mounted once per scene in the browser. */
  defs?: string
  /**
   * SVG markup at `time` seconds. `Infinity` gives the finished picture. In a scene with a C++ picture
   * (public/sims/<id>.wasm), the markup is only the text on top of it, and `at` is the table that the
   * C++ program fills with places in the drawing (x, y pairs) for that moment.
   */
  draw(time: number, includeDefs?: boolean, at?: ArrayLike<number>): string
  /** What the picture shows at that moment. */
  caption(time: number): Bilingual
}

export type Random = () => number

export const WIDTH = 480
export const HEIGHT = 300

/** Page colours (globals.css) and the two cluster colours of the home page map. */
export const COLOR = {
  bg: '#0e0e0f',
  ink: '#ececea',
  soft: '#a3a3a1',
  dim: '#6a6a69',
  faint: '#343436',
  pink: '#ff5a78',
  orange: '#f0a030',
} as const

/** Repeatable random numbers in [0, 1) from a 32-bit state (mulberry32). */
export function seeded(seed: number): Random {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

/** Standard normal draw (Box-Muller). */
export function normal(random: Random): number {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())
}

export const range = (n: number) => Array.from({ length: n }, (_, i) => i)
export const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length
export const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Eased progress from 0 to 1 between two times (smoothstep). */
export function phase(time: number, from: number, to: number): number {
  const t = clamp((time - from) / (to - from))
  return t * t * (3 - 2 * t)
}

/** Cubic ease-out: quick entrance that settles smoothly. */
export const easeOut = (t: number) => 1 - (1 - clamp(t)) ** 3

/** Cubic ease-in-out: smooth structural transition. */
export const easeInOut = (t: number) => {
  const x = clamp(t)
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2
}

/** Subtle overshoot ease-out for molecular binding or emphasis pops. */
export const easeOutBack = (t: number, s = 1.35) => {
  const x = clamp(t) - 1
  return 1 + (s + 1) * x ** 3 + s * x ** 2
}

export function phaseOut(time: number, from: number, to: number): number {
  return easeOut((time - from) / (to - from))
}

export function phaseInOut(time: number, from: number, to: number): number {
  return easeInOut((time - from) / (to - from))
}

export function shuffle<T>(list: T[], random: Random): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** One decimal is a tenth of a unit in a 480-unit drawing, below one pixel. */
export const n1 = (v: number) => String(Math.round(v * 10) / 10)

export function line(d: string, stroke: string, width = 1, extra = ''): string {
  return d ? `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" ${extra}/>` : ''
}

export function area(d: string, fill: string, extra = ''): string {
  return d ? `<path d="${d}" fill="${fill}" ${extra}/>` : ''
}

export const box = (x: number, y: number, w: number, h: number) => `M${n1(x)} ${n1(y)}h${n1(w)}v${n1(h)}h${n1(-w)}z`

/** Many equal dots in one path: zero-length strokes with round caps. */
export function dots(points: Array<[number, number]>, r: number, color: string, extra = ''): string {
  return line(points.map(([x, y]) => `M${n1(x)} ${n1(y)}h.01`).join(''), color, r * 2, extra)
}

/** An arrow from a to b with an open head. */
export function arrow(a: [number, number], b: [number, number], head: number): string {
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0])
  const wing = (turn: number) => `${n1(b[0] - head * Math.cos(angle + turn))} ${n1(b[1] - head * Math.sin(angle + turn))}`
  return `M${n1(a[0])} ${n1(a[1])}L${n1(b[0])} ${n1(b[1])}M${wing(0.5)}L${n1(b[0])} ${n1(b[1])}L${wing(-0.5)}`
}

/** Dark outline that keeps a label readable over cells and dots. */
export const HALO = `stroke="${COLOR.bg}" stroke-width="4" paint-order="stroke"`

/** Place a centred motif from <defs> at (x, y); negative scaleX flips horizontally. */
export function placeMotif(
  id: string,
  x: number,
  y: number,
  scale: number,
  {
    scaleY = scale,
    rotate = 0,
    color = '',
    opacity = 1,
    extra = '',
  }: { scaleY?: number; rotate?: number; color?: string; opacity?: number; extra?: string } = {}
): string {
  if (opacity <= 0) return ''
  const rot = rotate ? ` rotate(${n1(rotate)})` : ''
  const scl =
    scaleY === scale
      ? `scale(${scale.toFixed(4)})`
      : `scale(${scale.toFixed(4)} ${scaleY.toFixed(4)})`
  const col = color ? ` color="${color}"` : ''
  const op = opacity < 1 ? ` opacity="${opacity.toFixed(2)}"` : ''
  return `<use href="#${id}" transform="translate(${n1(x)} ${n1(y)})${rot} ${scl}"${col}${op}${extra ? ` ${extra}` : ''}/>`
}

type Anchor = 'start' | 'middle' | 'end'
export type LabelRole = 'head' | 'label' | 'meta'

/** A label. Text that differs by language is written twice; CSS shows one of them. */
export function label(
  x: number,
  y: number,
  text: string | Bilingual,
  {
    anchor = 'start',
    color = COLOR.soft,
    extra = '',
    role = 'label',
  }: { anchor?: Anchor; color?: string; extra?: string; role?: LabelRole } = {}
): string {
  const base = role === 'head' ? 'sim-head' : role === 'meta' ? 'sim-meta' : 'sim-label'
  const roleAttrs =
    role === 'head'
      ? 'font-size="13" font-weight="600"'
      : role === 'meta'
        ? 'font-size="10.5"'
        : ''
  const one = (t: string, cls: string) =>
    `<text class="${base}${cls ? ` ${cls}` : ''}" x="${n1(x)}" y="${n1(y)}" text-anchor="${anchor}" fill="${color}" ${roleAttrs} ${extra}>${t}</text>`
  return typeof text === 'string' ? one(text, '') : one(text.en, 'en-only') + one(text.ko, 'ko-only')
}
