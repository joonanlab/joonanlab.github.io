/**
 * Gene dosage and cell fate, after the dosage dominance study (Koh, Shin et al., 2026).
 *
 * Progenitor cells roll down a potential landscape that splits into a neuronal and a glial
 * valley: du = -dV/du ds + sigma dW. As in the paper, removing or increasing a gene shifts the
 * starting cells, and every condition uses the same random numbers. A gene that is active
 * early moves the outcome more when it is removed, a gene that is active late when it is
 * increased. The last picture shows this trend over 27 groups of genes.
 */
import {
  COLOR, HALO, area, arrow, box, clamp, label, line, mean, mix, n1, normal, phase, range, type Bilingual, type Random, type Scene,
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
const PLOT = { top: 62, bottom: 226 }
const GROUPS = 27

/** Start times in seconds. */
const RUN = 2.3
const RUNS = [0.8, 5.6, 8.5, 12.8, 15.7]
const GENE_A = 4.3
const GENE_B = 11.5
const TREND = 18.8
const END = 24

/**
 * Shift of the starting cells: unchanged, then removing and increasing gene A and gene B.
 * In the paper, removing genes with high dosage dominance moves cells towards glia, and
 * increasing them moves cells the same way, but less.
 */
const SHIFTS = [0, 0.62, 0.09, -0.04, 0.55]

const ROWS: Bilingual[] = [
  { en: 'Unchanged', ko: '변경 없음' },
  { en: 'Removed', ko: '유전자 제거' },
  { en: 'Increased', ko: '활동 증가' },
]

/** The valley floor splits as development goes from 0 to 1. */
const split = (s: number) => -0.35 + 1.95 * s
const height = (u: number, s: number) => u ** 4 / 4 - (split(s) * u * u) / 2 + TILT * u
const slope = (u: number, s: number) => u ** 3 - split(s) * u + TILT

const X = (u: number) => LAND.x + LAND.scale * u
const Y = (u: number, s: number) => mix(LAND.top, LAND.bottom, s) - LAND.height * height(u, s)

export function create(random: Random): Scene {
  const starts = range(CELLS).map(() => 0.16 * normal(random))
  const noise = range(CELLS).map(() => range(STEPS).map(() => (SIGMA * normal(random)) / Math.sqrt(STEPS)))
  const runs = SHIFTS.map((shift) => {
    const paths = starts.map((start, i) => {
      const path = [start + shift]
      for (let k = 0; k < STEPS; k++) path.push(path[k] - (RATE / STEPS) * slope(path[k], k / STEPS) + noise[i][k])
      return path
    })
    return { paths: paths.slice(0, SHOWN), glia: paths.filter((p) => p[STEPS] > 0).length / CELLS }
  })
  const depth = range(SHOWN).map(() => 0.1 * random())

  const groups = range(GROUPS).map((i) => {
    const late = clamp((i + 0.5 + 0.8 * normal(random)) / GROUPS, 0.02, 0.98)
    return { late, dominance: clamp(0.8 * (1 - 2 * late) + 0.2 * normal(random), -0.95, 0.95) }
  })
  // Least-squares line through the groups, as in the paper.
  const center = { late: mean(groups.map((g) => g.late)), dominance: mean(groups.map((g) => g.dominance)) }
  const steep =
    mean(groups.map((g) => (g.late - center.late) * (g.dominance - center.dominance))) /
    mean(groups.map((g) => (g.late - center.late) ** 2))
  const fitted = (late: number) => center.dominance + steep * (late - center.late)
  const middle = (PLOT.top + PLOT.bottom) / 2
  const plotX = (late: number) => mix(PANEL.left + 6, PANEL.right - 6, late)
  const plotY = (dominance: number) => middle - (dominance * (PLOT.bottom - PLOT.top)) / 2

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
  const current = (time: number) => Math.max(0, RUNS.filter((t) => time >= t - 0.5).length - 1)

  function cells(time: number): string {
    const run = current(time)
    const start = RUNS[run]
    const s = clamp((time - start) / RUN)
    const pushed = phase(time, start - 0.45, start)
    let out = ''
    runs[run].paths.forEach((path, i) => {
      const own = clamp(s * 1.1 - depth[i])
      const f = own * STEPS
      const k = Math.min(STEPS - 1, Math.floor(f))
      const u = mix(path[k], path[k + 1], f - k) - SHIFTS[run] * (1 - pushed)
      const at = `cx="${n1(X(u))}" cy="${n1(Y(u, own) - 2)}" r="3"`
      const glia = u > 0 ? phase(own, 0.5, 0.75) : 0
      if (glia < 1) out += `<circle ${at} fill="${COLOR.ink}" stroke="${COLOR.bg}" stroke-width="0.7"/>`
      if (glia > 0) out += `<circle ${at} fill="${COLOR.pink}" fill-opacity="${glia.toFixed(2)}" stroke="${COLOR.bg}" stroke-width="0.7"/>`
    })
    return fade(phase(time, 0.1, 0.5), out)
  }

  /** The activity of a gene over development. */
  function activity(name: Bilingual, late: boolean): string {
    const curve = range(31)
      .map((k) => {
        const t = k / 30
        const on = 1 / (1 + Math.exp((late ? -1 : 1) * 11 * (t - 0.48)))
        return `${k ? 'L' : 'M'}${n1(mix(PANEL.left, PANEL.right, t))} ${n1(86 - 34 * on)}`
      })
      .join('')
    return (
      label(PANEL.left, 40, name, { color: COLOR.ink }) +
      line(`M${PANEL.left} 91H${PANEL.right}`, COLOR.faint) +
      line(curve, COLOR.ink, 1.8) +
      label(PANEL.right, 107, { en: 'Development →', ko: '발달 시기 →' }, { anchor: 'end' })
    )
  }

  function bars(time: number, gene: 0 | 1): string {
    let out = ''
    const shown = [0, 1 + 2 * gene, 2 + 2 * gene]
    shown.forEach((run, row) => {
      const grow = phase(time, RUNS[run] + RUN - 0.1, RUNS[run] + RUN + 0.4)
      if (row > 0 && time < RUNS[run] - 0.5) return
      const width = PANEL.right - BAR.left
      const glia = runs[run].glia * width
      out += label(PANEL.left, BAR.y[row] + 11, ROWS[row], { color: run === current(time) ? COLOR.ink : COLOR.soft })
      out += area(box(BAR.left, BAR.y[row], width, BAR.h), COLOR.faint, 'fill-opacity="0.6"')
      if (grow > 0)
        out +=
          area(box(BAR.left, BAR.y[row], (width - glia) * grow, BAR.h), COLOR.soft) +
          area(box(PANEL.right - glia * grow, BAR.y[row], glia * grow, BAR.h), COLOR.pink)
    })
    const base = PANEL.right - runs[0].glia * (PANEL.right - BAR.left)
    out += fade(phase(time, RUNS[0] + RUN + 0.3, RUNS[0] + RUN + 0.7), line(`M${n1(base)} ${BAR.y[0] - 5}V${BAR.y[2] + BAR.h + 5}`, COLOR.ink, 1, 'stroke-dasharray="2 3"'))
    return (
      out +
      area(box(BAR.left, 225, 9, 9), COLOR.soft) + label(BAR.left + 14, 234, { en: 'Neurons', ko: '신경세포' }) +
      area(box(BAR.left, 243, 9, 9), COLOR.pink) + label(BAR.left + 14, 252, { en: 'Glia', ko: '교세포' })
    )
  }

  function trend(time: number): string {
    let points = ''
    groups.forEach((g, i) => {
      const r = 3.4 * phase(time, TREND + 0.6 + 0.07 * i, TREND + 1 + 0.07 * i)
      if (r > 0) points += `<circle cx="${n1(plotX(g.late))}" cy="${n1(plotY(g.dominance))}" r="${n1(r)}" fill="${COLOR.ink}" fill-opacity="0.85"/>`
    })
    const drawn = phase(time, TREND + 2.9, TREND + 3.7)
    const x = mix(0.03, 0.97, drawn)
    return (
      label(PANEL.left, 50, { en: 'Larger change if removed', ko: '제거할 때 변화가 더 큼' }) +
      label(PANEL.left, 243, { en: 'Larger change if increased', ko: '늘릴 때 변화가 더 큼' }) +
      line(`M${PANEL.left} ${PLOT.top}V${PLOT.bottom}`, COLOR.dim) +
      line(`M${PANEL.left} ${middle}H${PANEL.right}`, COLOR.dim, 1, 'stroke-dasharray="3 4"') +
      points +
      (drawn > 0 ? line(`M${n1(plotX(0.03))} ${n1(plotY(fitted(0.03)))}L${n1(plotX(x))} ${n1(plotY(fitted(x)))}`, COLOR.pink, 2) : '') +
      label(PANEL.left, 268, { en: 'Active early', ko: '일찍 활발' }, { color: COLOR.ink }) +
      label(PANEL.right, 268, { en: 'Active late', ko: '늦게 활발' }, { anchor: 'end', color: COLOR.ink }) +
      label(PANEL.right, 290, { en: 'Each dot: a group of genes', ko: '점 하나: 비슷한 유전자 묶음' }, { anchor: 'end' })
    )
  }

  function draw(time: number): string {
    const mid = { anchor: 'middle' as const, extra: HALO, color: COLOR.ink }
    let out =
      land +
      line(arrow([14, 92], [14, 222], 5), COLOR.dim, 1.1) +
      label(8, 80, { en: 'Time', ko: '발달' }) +
      cells(time) +
      label(LAND.x, 28, { en: 'Progenitor cells', ko: '전구세포' }, mid) +
      label(X(-1.2), 266, { en: 'Neurons', ko: '신경세포' }, mid) +
      label(X(1.2), 266, { en: 'Glia', ko: '교세포' }, { ...mid, color: COLOR.pink })
    const leaving = 1 - phase(time, TREND - 0.3, TREND + 0.1)
    const second = phase(time, GENE_B - 0.2, GENE_B + 0.2)
    if (leaving > 0) {
      out += fade(leaving * phase(time, GENE_A, GENE_A + 0.5) * (1 - second), activity({ en: 'Gene A, active early', ko: '일찍 활발한 유전자 A' }, false))
      out += fade(leaving * second, activity({ en: 'Gene B, active late', ko: '늦게 활발한 유전자 B' }, true))
      out += fade(leaving * phase(time, 0.1, 0.5), bars(time, time < GENE_B ? 0 : 1))
    }
    return out + fade(phase(time, TREND + 0.1, TREND + 0.5), trend(time))
  }

  return {
    seconds: END,
    draw,
    caption(time) {
      if (time < GENE_A) return { en: 'Cells becoming neurons or glia as the brain develops', ko: '뇌가 발달하면서 신경세포와 교세포로 갈라지는 세포' }
      if (time < GENE_B) return { en: 'A gene active early: larger change when removed', ko: '일찍 활발한 유전자: 제거할 때 더 큰 변화' }
      if (time < TREND) return { en: 'A gene active late: larger change when increased', ko: '늦게 활발한 유전자: 늘릴 때 더 큰 변화' }
      return { en: 'Gene timing and the effects of removal and increase', ko: '유전자가 활발한 시기에 따라 달라지는 제거와 증가의 영향' }
    },
  }
}
