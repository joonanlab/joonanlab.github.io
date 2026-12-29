/**
 * Gene expression and cell fate, after the dosage dominance study (Koh, Shin et al., 2026).
 *
 * Progenitor cells roll down a potential landscape that splits into a neuronal and a glial
 * valley: du = -dV/du ds + sigma dW. As in the paper, lowering or raising the expression of a
 * gene shifts the starting cells, and every condition uses the same random numbers. The
 * directions are those the paper reports: lowering NFIA moves cells towards neurons and raising
 * it towards glia, and lowering DLX2 moves them towards glia. The last picture goes through many
 * synthetic genes. Those expressed mostly in progenitors have the larger effect when lowered,
 * those expressed mostly in mature cells when raised. The sizes are not estimates from the paper.
 */
import {
  COLOR, HALO, area, arrow, box, clamp, label, line, mix, n1, normal, phase, phaseInOut, phaseOut, range, shuffle,
  type Bilingual, type Random, type Scene,
} from './core'

const SHOWN = 38
const CELLS = 400
const STEPS = 60
const RATE = 4.5
const SIGMA = 0.72
/** Tilt of the landscape towards the neuronal side. */
const TILT = 0.13

const LAND = { x: 128, top: 74, bottom: 226, scale: 50, height: 21, lines: 15 }
const PANEL = { left: 262, right: 462 }
const BAR = { left: 346, h: 13, y: [140, 168, 196] }
/** Messenger RNAs made from one gene, in two rows above it. */
const RNA = { columns: 6, y: [58, 74], usual: 6, lowered: 1, raised: 12 }
const ALL = { middle: 140, reach: 68, genes: 40 }

/** Start times in seconds. */
const RUN = 2.3
const NFIA = 3.9
const DLX2 = 13.5
const EVERY = 18.7
const LAST = 23.4
const END = 28

type Dose = 'usual' | 'lowered' | 'raised'
/** Each run of the cells: when it starts, the expression of the gene and the shift of the starting cells. */
const RUNS: Array<{ at: number; dose: Dose; shift: number }> = [
  { at: 0.8, dose: 'usual', shift: 0 },
  { at: 6.6, dose: 'lowered', shift: -0.42 },
  { at: 10.2, dose: 'raised', shift: 0.45 },
  { at: 15.6, dose: 'lowered', shift: 0.4 },
  { at: LAST, dose: 'lowered', shift: 0.66 },
]

const ROWS: Record<Dose, Bilingual> = {
  usual: { en: 'Unchanged', ko: '원래대로' },
  lowered: { en: 'Lowered', ko: '발현량 줄임' },
  raised: { en: 'Raised', ko: '발현량 늘림' },
}

/** The valley floor splits as development goes from 0 to 1. */
const split = (s: number) => -0.35 + 1.95 * s
const height = (u: number, s: number) => u ** 4 / 4 - (split(s) * u * u) / 2 + TILT * u
const slope = (u: number, s: number) => u ** 3 - split(s) * u + TILT

const X = (u: number) => LAND.x + LAND.scale * u
const Y = (u: number, s: number) => mix(LAND.top, LAND.bottom, s) - LAND.height * height(u, s)

export function create(random: Random): Scene {
  const starts = range(CELLS).map(() => 0.16 * normal(random))
  const noise = range(CELLS).map(() => range(STEPS).map(() => (SIGMA * normal(random)) / Math.sqrt(STEPS)))
  const runs = RUNS.map(({ shift }) => {
    const paths = starts.map((start, i) => {
      const path = [start + shift]
      for (let k = 0; k < STEPS; k++) path.push(path[k] - (RATE / STEPS) * slope(path[k], k / STEPS) + noise[i][k])
      return path
    })
    return { paths: paths.slice(0, SHOWN), glia: paths.filter((p) => p[STEPS] > 0).length / CELLS }
  })
  const depth = range(SHOWN).map(() => 0.1 * random())

  // Many genes, ordered from those expressed mostly in progenitors to those expressed mostly in mature cells.
  // Every block of eight neighbours holds the same mix of small and large effects.
  const sizes = range(ALL.genes / 8).flatMap(() => shuffle(range(8), random).map((k) => 0.12 + 0.88 * (k / 7) ** 1.6))
  const genes = sizes.map((size, i) => {
    const mature = (i + 0.5) / ALL.genes
    const dominance = clamp(0.85 * (1 - 2 * mature) + 0.2 * normal(random), -0.95, 0.95)
    return { lowered: (size * (1 + dominance)) / 2, raised: (size * (1 - dominance)) / 2 }
  })
  const longest = Math.max(...genes.flatMap((g) => [g.lowered, g.raised]))

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

  // The landscape does not move: ridge lines from back to front, each hiding what lies behind.
  const land = range(LAND.lines)
    .map((i) => {
      const s = i / (LAND.lines - 1)
      const reach = 1.25 + 0.82 * s
      const ridge = range(41)
        .map((k) => mix(-reach, reach, k / 40))
        .map((u, k) => `${k ? 'L' : 'M'}${n1(X(u))} ${n1(Y(u, s))}`)
        .join('')
      return area(`${ridge}V${LAND.bottom + 26}H${n1(X(-reach))}z`, COLOR.bg) + line(ridge, COLOR.dim, 0.9, 'opacity="0.75"')
    })
    .join('')

  /** Which run is on screen. */
  const current = (time: number) => Math.max(0, RUNS.filter(({ at }) => time >= at - 0.5).length - 1)

  function cells(time: number): string {
    const run = current(time)
    const start = RUNS[run].at
    const s = clamp((time - start) / RUN)
    const pushed = phase(time, start - 0.45, start)
    let out = ''
    runs[run].paths.forEach((path, i) => {
      const own = clamp(s * 1.1 - depth[i])
      const f = own * STEPS
      const k = Math.min(STEPS - 1, Math.floor(f))
      const u = mix(path[k], path[k + 1], f - k) - RUNS[run].shift * (1 - pushed)
      const at = `cx="${n1(X(u))}" cy="${n1(Y(u, own) - 2)}" r="3"`
      const glia = u > 0 ? phase(own, 0.5, 0.75) : 0
      if (glia < 1) out += `<circle ${at} fill="${COLOR.ink}" stroke="${COLOR.bg}" stroke-width="0.7"/>`
      if (glia > 0) out += `<circle ${at} fill="${COLOR.pink}" fill-opacity="${glia.toFixed(2)}" stroke="${COLOR.bg}" stroke-width="0.7"/>`
    })
    return fade(phase(time, 0.1, 0.5), out)
  }

  /** A gene and the messenger RNAs made from it: fewer when it is lowered, more when it is raised. */
  function expression(time: number, name: string, from: number, own: number[]): string {
    const wave = (x: number, y: number) => `M${n1(x)} ${n1(y)}q3.2 -6 6.4 0t6.4 0t6.4 0t6.4 0`
    const count = own.reduce((n, run) => mix(n, RNA[RUNS[run].dose], phase(time, RUNS[run].at - 1.1, RUNS[run].at - 0.4)), RNA.usual)
    const step = (PANEL.right - PANEL.left) / RNA.columns
    const strands = range(RNA.raised)
      .map((i) => {
        const x = PANEL.left + step * (i % RNA.columns) + 3
        const y = RNA.y[1 - Math.floor(i / RNA.columns)]
        return fade(clamp(count - i), line(wave(x, y), COLOR.pink, 1.8))
      })
      .join('')
    const gene = PANEL.left + 58
    return fade(
      phaseOut(time, from, from + 0.4),
      label(PANEL.left, 38, { en: `RNA made from the ${name} gene`, ko: `${name} 유전자에서 만든 RNA` }, { color: COLOR.ink, role: 'head' }) +
        strands +
        line(`M${PANEL.left} 98H${PANEL.right}`, COLOR.dim, 1.4) +
        area(box(gene, 90, 84, 16), COLOR.soft) +
        `<text class="sim-label" x="${gene + 42}" y="102.5" text-anchor="middle" font-weight="600" fill="${COLOR.bg}">${name}</text>`
    )
  }

  /** Share of neurons and glia at the end of each run. */
  function bars(time: number, own: number[]): string {
    const width = PANEL.right - BAR.left
    let out = ''
    ;[0, ...own].forEach((run, row) => {
      const { at, dose } = RUNS[run]
      if (row > 0 && time < at - 1.1) return
      const grow = phaseOut(time, at + RUN - 0.1, at + RUN + 0.45)
      const glia = runs[run].glia * width
      out += label(PANEL.left, BAR.y[row] + 11, ROWS[dose], { color: run === current(time) ? COLOR.ink : COLOR.soft })
      out += area(box(BAR.left, BAR.y[row], width, BAR.h), COLOR.faint, 'fill-opacity="0.55"')
      if (grow > 0)
        out +=
          area(box(BAR.left, BAR.y[row], (width - glia) * grow, BAR.h), COLOR.soft) +
          area(box(PANEL.right - glia * grow, BAR.y[row], glia * grow, BAR.h), COLOR.pink)
    })
    const base = PANEL.right - runs[0].glia * width
    const last = BAR.y[own.length || 2] + BAR.h + 5
    out += fade(phaseOut(time, RUNS[0].at + RUN + 0.3, RUNS[0].at + RUN + 0.7), line(`M${n1(base)} ${BAR.y[0] - 5}V${last}`, COLOR.ink, 1, 'stroke-dasharray="2 3"'))
    return (
      out +
      area(box(BAR.left, 225, 9, 9), COLOR.soft) + label(BAR.left + 14, 234, { en: 'Neurons', ko: '신경세포' }, { role: 'meta' }) +
      area(box(BAR.left, 243, 9, 9), COLOR.pink) + label(BAR.left + 14, 252, { en: 'Glia', ko: '교세포' }, { role: 'meta' })
    )
  }

  /** The change of fate for many genes, one after another: raised above the line, lowered below it. */
  function every(time: number): string {
    const step = (PANEL.right - PANEL.left) / ALL.genes
    const early = phase(time, LAST - 1, LAST - 0.4)
    let up = ''
    let down = ''
    let marked = ''
    genes.forEach((g, i) => {
      const grow = phase(time, EVERY + 0.6 + 0.065 * i, EVERY + 1 + 0.065 * i)
      if (grow <= 0) return
      const x = PANEL.left + step * i + 0.7
      const high = (v: number) => ((ALL.reach * v) / longest) * grow
      up += box(x, ALL.middle - 1 - high(g.raised), step - 1.4, high(g.raised))
      const low = box(x, ALL.middle + 1, step - 1.4, high(g.lowered))
      if (i < ALL.genes / 3) marked += low
      else down += low
    })
    const ends = (x: number, anchor: 'start' | 'end', where: Bilingual) =>
      label(x, 246, { en: 'Expressed mostly', ko: where.ko }, { anchor, color: COLOR.ink }) +
      label(x, 261, { en: where.en, ko: '많이 발현' }, { anchor, color: COLOR.ink })
    return (
      label(PANEL.left, 38, { en: 'Each bar: one gene', ko: '막대 하나: 유전자 하나' }, { color: COLOR.ink, role: 'head' }) +
      label(PANEL.right, 60, { en: 'Change when raised', ko: '늘렸을 때 바뀐 정도' }, { anchor: 'end', role: 'meta' }) +
      label(PANEL.right, 226, { en: 'Change when lowered', ko: '줄였을 때 바뀐 정도' }, { anchor: 'end', role: 'meta' }) +
      area(up + down, COLOR.soft) +
      area(marked, COLOR.soft, `opacity="${n1(1 - early)}"`) +
      (early > 0 ? area(marked, COLOR.pink, `opacity="${early.toFixed(2)}"`) : '') +
      line(`M${PANEL.left} ${ALL.middle}H${PANEL.right}`, COLOR.ink) +
      ends(PANEL.left, 'start', { en: 'in progenitors', ko: '전구세포에서' }) +
      ends(PANEL.right, 'end', { en: 'in mature cells', ko: '성숙한 세포에서' })
    )
  }

  function draw(time: number): string {
    const mid = { anchor: 'middle' as const, extra: HALO, color: COLOR.ink }
    let out =
      land +
      line(arrow([14, 92], [14, 222], 5), COLOR.dim, 1.1) +
      label(8, 80, { en: 'Time', ko: '발달' }, { role: 'meta' }) +
      cells(time) +
      label(LAND.x, 28, { en: 'Progenitor cells', ko: '전구세포' }, { ...mid, role: 'head' }) +
      label(LAND.x, 288, { en: 'Each dot: one cell', ko: '점 하나: 세포 하나' }, { anchor: 'middle', role: 'meta' }) +
      label(X(-1.2), 266, { en: 'Neurons', ko: '신경세포' }, { ...mid, role: 'head' }) +
      label(X(1.2), 266, { en: 'Glia', ko: '교세포' }, { ...mid, color: COLOR.pink, role: 'head' })
    const shown = (from: number, to: number) =>
      phaseInOut(time, from - 0.15, from + 0.35) * (1 - phaseInOut(time, to - 0.4, to + 0.15))
    if (time < DLX2 + 0.2) out += fade(shown(0.1, DLX2), bars(time, time < NFIA ? [] : [1, 2]))
    if (time >= DLX2 - 0.2 && time < EVERY + 0.2) out += fade(shown(DLX2, EVERY), bars(time, [3]))
    if (time >= NFIA - 0.2 && time < DLX2 + 0.2) out += fade(shown(NFIA, DLX2), expression(time, 'NFIA', NFIA, [1, 2]))
    if (time >= DLX2 - 0.2 && time < EVERY + 0.2) out += fade(shown(DLX2, EVERY), expression(time, 'DLX2', DLX2, [3]))
    return out + (time >= EVERY - 0.2 ? fade(phaseInOut(time, EVERY - 0.15, EVERY + 0.35), every(time)) : '')
  }

  return {
    seconds: END,
    draw,
    caption(time) {
      if (time < NFIA) return { en: 'Progenitor cells becoming neurons or glia', ko: '신경세포나 교세포가 되는 전구세포' }
      if (time < RUNS[1].at - 1.1) return { en: 'What if a gene is expressed less, or more?', ko: '유전자의 발현량을 줄이거나 늘리면 어떻게 될까요?' }
      if (time < RUNS[2].at - 1.1) return { en: 'NFIA lowered: more cells become neurons', ko: 'NFIA 발현량을 줄이면 신경세포가 되는 세포가 늘어남' }
      if (time < DLX2) return { en: 'NFIA raised: more cells become glia', ko: 'NFIA 발현량을 늘리면 교세포가 되는 세포가 늘어남' }
      if (time < EVERY) return { en: 'DLX2 lowered: more cells become glia, unlike NFIA', ko: 'DLX2 발현량을 줄이면 NFIA와 반대로 교세포가 늘어남' }
      if (time < LAST - 1) return { en: 'The fate of cells changes by a different amount for each gene', ko: '유전자마다 다르게 바뀌는 세포의 운명' }
      return { en: 'Genes expressed in progenitors: a larger change when lowered', ko: '전구세포에서 많이 발현되는 유전자는 줄일 때 변화가 더 큼' }
    },
  }
}
