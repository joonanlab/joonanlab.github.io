/**
 * A single-cell atlas of the human brain across life, after BTS (Kim, Lee et al., 2024,
 * Experimental & Molecular Medicine).
 *
 * 1. Eight published studies: 80 donors, 114 postmortem brain samples from 7 postconceptional
 *    weeks (7 pcw) to 90 years, totaling 393,060 single cells. Each study covers a distinct
 *    age window and carries an unknown batch shift.
 * 2. Batch correction into BTS (brain transcriptome at the single-cell level): matching cells
 *    within marker-defined cell types iteratively removes study shifts and unifies the map.
 * 3. Lifespan developmental sweep (7 pcw -> birth -> 90 yr): progenitors give way to young
 *    neurons, mature neurons, microglia, and myelin cells across the lifespan.
 * 4. Condition-linked gene enrichment (one-sided Fisher's exact test, Bonferroni-corrected):
 *    autism & developmental delay genes stand out in neurons; Alzheimer's disease genes in
 *    microglia (brain immune cells); Parkinson's disease genes in myelin cells & precursors.
 * 5. Distinct autism-gene timing along the progenitor-to-neuron lineage (local regression over
 *    age): most autism genes peak early; GRIN2B and SCN2A rise during the last 3 months of
 *    pregnancy; FOXP2 peaks at the end of maturation, especially after birth.
 * 6. Interpretation scope & sampling gaps: results guide which cells and ages to study rather
 *    than proving causation; newborn and young-child samples remain scarce, and most postnatal
 *    samples come from the cortex.
 */
import {
  COLOR, HALO, area, clamp, dots, label, line, mean, mix, n1, normal, phase, phaseInOut, phaseOut, placeMotif,
  range, shuffle, type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_BRAIN_ADULT, MOTIF_BRAIN_FETAL, MOTIF_BRAIN_LATE } from './motifs/brain'

const DEFS =
  MOTIF_BRAIN_FETAL +
  MOTIF_BRAIN_LATE +
  MOTIF_BRAIN_ADULT +
  `<pattern id="brainatlas-gap-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
  `<line x1="0" y1="0" x2="0" y2="5" stroke="${COLOR.pink}" stroke-width="1.1" stroke-opacity="0.34"/>` +
  `</pattern>` +
  `<linearGradient id="brainatlas-late-grad" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0%" stop-color="${COLOR.ink}" stop-opacity="0.11"/>` +
  `<stop offset="100%" stop-color="${COLOR.ink}" stop-opacity="0.02"/>` +
  `</linearGradient>` +
  `<linearGradient id="brainatlas-sweep-glow" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0"/>` +
  `<stop offset="50%" stop-color="${COLOR.pink}" stop-opacity="0.22"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0"/>` +
  `</linearGradient>`

/** Ages run from 0 (7 pcw) through birth (0.42) to 1 (90 yr); prenatal time is expanded for visibility. */
const BIRTH = 0.42
const LATE_PREG = 0.28
const GAP_START = 0.435
const GAP_END = 0.545
const DONORS_PER_STUDY = 10 // 8 studies x 10 = 80 people
const CELLS_PER_DONOR = 8   // 640 simulated cells drawn on the map

/** Age span and short display tag for each of the 8 integrated studies. */
const STUDIES: Array<{ span: [number, number]; tag: Bilingual }> = [
  { span: [0.0, 1.0], tag: { en: '7w-90y', ko: '7주~90세' } },
  { span: [0.0, 0.24], tag: { en: '7w-16w', ko: '7~16주' } },
  { span: [0.03, 0.34], tag: { en: '8w-24w', ko: '8~24주' } },
  { span: [0.14, 0.42], tag: { en: '16w-birth', ko: '16주~출생' } },
  { span: [0.22, 0.88], tag: { en: '20w-70y', ko: '20주~70세' } },
  { span: [0.54, 1.0], tag: { en: '8y-90y', ko: '8~90세' } },
  { span: [0.6, 1.0], tag: { en: '15y-90y', ko: '15~90세' } },
  { span: [0.68, 1.0], tag: { en: '25y-90y', ko: '25~90세' } },
]

/** Five major cell types drawn on the BTS atlas (positions in normalized [0, 1] map space). */
const TYPES: Array<{ name: Bilingual; short: Bilingual; x: number; y: number; anchor: 'start' | 'middle' | 'end' }> = [
  { name: { en: 'Progenitors', ko: '전구세포' }, short: { en: 'Progenitors', ko: '전구세포' }, x: 0.14, y: 0.92, anchor: 'middle' },
  { name: { en: 'Young neurons', ko: '어린 신경세포' }, short: { en: 'Young neurons', ko: '어린 신경세포' }, x: 0.26, y: 0.24, anchor: 'middle' },
  { name: { en: 'Neurons', ko: '신경세포' }, short: { en: 'Neurons', ko: '신경세포' }, x: 0.80, y: 0.33, anchor: 'middle' },
  { name: { en: 'Microglia', ko: '면역세포(microglia)' }, short: { en: 'Microglia', ko: '면역세포(microglia)' }, x: 0.95, y: 0.92, anchor: 'end' },
  { name: { en: 'Myelin cells', ko: '수초 세포' }, short: { en: 'Myelin cells', ko: '수초 세포' }, x: 0.50, y: 0.92, anchor: 'middle' },
]

const LISTS: Array<{ name: Bilingual; shortName: Bilingual; cellNote: Bilingual; target: number; size: number }> = [
  {
    name: { en: 'Autism & dev. delay', ko: '자폐, 발달지연' },
    shortName: { en: 'Autism & DD', ko: '자폐, 발달지연' },
    cellNote: { en: 'Neurons', ko: '신경세포' },
    target: 2,
    size: 18,
  },
  {
    name: { en: "Alzheimer's disease", ko: '알츠하이머병' },
    shortName: { en: "Alzheimer's", ko: '알츠하이머병' },
    cellNote: { en: 'Immune (microglia)', ko: '면역세포(microglia)' },
    target: 3,
    size: 15,
  },
  {
    name: { en: "Parkinson's disease", ko: '파킨슨병' },
    shortName: { en: "Parkinson's", ko: '파킨슨병' },
    cellNote: { en: 'Myelin cells & precursors', ko: '수초 세포와 전구세포' },
    target: 4,
    size: 15,
  },
]
const GENES = 90

/** Layout constants on 480x300 viewBox. */
const PANEL = { x: 14, y: 50, w: 104, h: 95, stepX: 116, stepY: 113 }
const WIDE = { x: 18, y: 52, w: 444, h: 204 }
const COMPACT = { x: 14, y: 48, w: 302, h: 138 }
const RIGHT = { x: 326, y: 48, w: 140, h: 138 }
const BOTTOM = { x: 14, y: 194, w: 452, h: 94 }
const AXIS = { left: 26, right: 454, y: 256, top: 212 }
const LEVELS = 6

/** Timeline in seconds (38.6s total = 1.60x of original 24.2s). */
const STACK = 3.4
const ALIGN = 6.8
const AGES = 11.4
const SWEEP = [12.2, 18.4]
const LINKED = 19.0
const EACH = 2.6
const WHEN = LINKED + 3 * EACH // 26.8
const GAPS = 34.6
const END = 38.6

const logistic = (v: number) => 1 / (1 + Math.exp(-v))

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

/** Relative abundance of the five cell types across normalized age in [0, 1]. */
const shares = (age: number) => [
  1.15 * logistic((0.16 - age) / 0.028),
  1.15 * Math.exp(-(((age - 0.18) / 0.072) ** 2)),
  1.35 * logistic((age - 0.24) / 0.032),
  0.06 + 0.55 * logistic((age - 0.44) / 0.055),
  0.68 * logistic((age - 0.45) / 0.045),
]

function ageLabel(age: number): Bilingual {
  if (age < 0.10) return { en: `${Math.round(mix(7, 11, age / 0.10))} pcw`, ko: `임신 ${Math.round(mix(7, 11, age / 0.10))}주` }
  if (age < 0.28) return { en: `${Math.round(mix(12, 26, (age - 0.10) / 0.18))} pcw`, ko: `임신 ${Math.round(mix(12, 26, (age - 0.10) / 0.18))}주` }
  if (age < 0.40) return { en: `${Math.round(mix(27, 38, (age - 0.28) / 0.12))} pcw`, ko: `임신 ${Math.round(mix(27, 38, (age - 0.28) / 0.12))}주` }
  if (age < 0.44) return { en: 'Birth', ko: '출생' }
  if (age < 0.55) return { en: `${Math.round(mix(1, 8, (age - 0.44) / 0.11))} yr`, ko: `${Math.round(mix(1, 8, (age - 0.44) / 0.11))}세` }
  const yr = Math.round(mix(9, 90, clamp((age - 0.55) / 0.45)))
  return { en: `${yr} yr`, ko: `${yr}세` }
}

function pick(weights: number[], random: Random): number {
  let left = random() * weights.reduce((a, b) => a + b, 0)
  return Math.max(0, weights.findIndex((w) => (left -= w) < 0))
}

function poisson(rate: number, random: Random): number {
  const limit = Math.exp(-rate)
  let count = 0
  for (let p = random(); p > limit; p *= random()) count++
  return count
}

/** Cell coordinates on the BTS map; neurons branch into excitatory and inhibitory arms. */
function place(type: number, random: Random): [number, number] {
  const near = () => clamp(normal(random), -2.2, 2.2)
  const spread = (x: number, y: number, sx: number, sy = sx): [number, number] => [x + sx * near(), y + sy * near()]
  if (type === 0) return spread(0.14, 0.66, 0.032, 0.072)
  if (type === 1) {
    const t = random()
    return spread(mix(0.22, 0.41, t), mix(0.50, 0.37, t), 0.020, 0.044)
  }
  if (type === 2) {
    const t = random()
    const upper = random() < 0.56
    return spread(mix(0.51, 0.87, t), upper ? mix(0.32, 0.18, t) : mix(0.41, 0.55, t), 0.018, 0.032)
  }
  if (type === 3) return spread(0.84, 0.74, 0.026, 0.044)
  return spread(0.50, 0.72, 0.044, 0.052)
}

/** One-sided Fisher's exact test p-value. */
function fisher(both: number, drawn: number, marked: number, total: number): number {
  const choose = (n: number, k: number) => range(k).reduce((s, i) => s + Math.log((n - i) / (i + 1)), 0)
  let p = 0
  for (let k = both; k <= Math.min(drawn, marked); k++) {
    if (drawn - k <= total - marked) p += Math.exp(choose(marked, k) + choose(total - marked, drawn - k) - choose(total, drawn))
  }
  return p
}

/** Local linear regression with tricube weights, returning smoothed mean and local residual spread. */
function smoothWithBand(points: Array<[number, number]>, at: number, span: number): [number, number] {
  const near = [...points].sort((a, b) => Math.abs(a[0] - at) - Math.abs(b[0] - at)).slice(0, Math.ceil(span * points.length))
  const reach = Math.abs(near[near.length - 1][0] - at) + 1e-6
  const w = near.map(([x]) => (1 - (Math.abs(x - at) / reach) ** 3) ** 3)
  const sum = (f: (x: number, y: number) => number) => near.reduce((s, [x, y], i) => s + w[i] * f(x - at, y), 0)
  const [s0, s1, s2, t0, t1] = [sum(() => 1), sum((x) => x), sum((x) => x * x), sum((_, y) => y), sum((x, y) => x * y)]
  const fit = Math.max(0, (s2 * t0 - s1 * t1) / (s0 * s2 - s1 * s1 + 1e-9))
  const resid = Math.sqrt(near.reduce((s, [, y], i) => s + w[i] * (y - fit) ** 2, 0) / (s0 + 1e-9))
  return [fit, resid * 0.42]
}

function simulate(random: Random) {
  const home = shuffle(range(GENES).map((g) => g % 6), random)
  const base = home.map(() => 0.35 + 0.7 * random())
  const lists = LISTS.map(({ target, size }) => {
    const inside = Math.round(0.62 * size)
    const own = shuffle(range(GENES).filter((g) => home[g] === target), random).slice(0, inside)
    return [...own, ...shuffle(range(GENES).filter((g) => home[g] !== target), random).slice(0, size - own.length)]
  })

  const turn = random() * 2 * Math.PI
  const shift = STUDIES.map((_, s): [number, number] => {
    if (!s) return [0, 0]
    const angle = turn + 2.35 * s
    const far = 0.78 + 0.2 * random()
    return [0.115 * far * Math.cos(angle), 0.115 * far * Math.sin(angle)]
  })

  // Sample 80 donors across the 8 studies with realistic newborn/early-childhood scarcity (0.435..0.545).
  let gapCount = 0
  const donors = STUDIES.flatMap(({ span: [from, to] }, study) =>
    range(DONORS_PER_STUDY).map((d) => {
      let age = mix(from, to, clamp((d + 0.5 + 0.32 * normal(random)) / DONORS_PER_STUDY))
      if (age > GAP_START && age < GAP_END) {
        if (gapCount < 2) {
          gapCount++
        } else {
          age = age < (GAP_START + GAP_END) / 2 ? GAP_START - 0.018 * (0.4 + random()) : GAP_END + 0.025 * (0.4 + random())
        }
      }
      return { study, age: clamp(age, 0.01, 0.99) }
    })
  )

  const cells = donors.flatMap(({ study, age }) =>
    range(CELLS_PER_DONOR).map(() => {
      const type = pick(shares(age), random)
      const [x, y] = place(type, random)
      const counts = home.map((h, g) => Math.log1p(poisson(base[g] * (h === type ? 3.5 : h === 2 && type === 1 ? 1.5 : 1), random)))
      return { study, age, type, counts, x: x + shift[study][0], y: y + shift[study][1] }
    })
  )

  // Iterative study-by-study batch correction within marker-inferred cell types.
  const kinds = cells.map((c) => {
    const totals = TYPES.map(() => 0)
    home.forEach((h, g) => {
      if (h < TYPES.length) totals[h] += c.counts[g]
    })
    return range(TYPES.length).reduce((a, b) => (totals[b] > totals[a] ? b : a))
  })
  const aligned = cells.map(({ x, y }): [number, number] => [x, y])
  STUDIES.forEach((_, study) => {
    if (!study) return
    const own = range(cells.length).filter((i) => cells[i].study === study)
    const done = TYPES.map((_, t) => range(cells.length).filter((i) => cells[i].study < study && kinds[i] === t))
    for (let step = 0; step < 10; step++) {
      let dx = 0
      let dy = 0
      for (const i of own) {
        const [x, y] = aligned[i]
        let best = i
        let least = Infinity
        for (const j of done[kinds[i]]) {
          const d = (x - aligned[j][0]) ** 2 + (y - aligned[j][1]) ** 2
          if (d < least) [best, least] = [j, d]
        }
        dx += (aligned[best][0] - x) / own.length
        dy += (aligned[best][1] - y) / own.length
      }
      for (const i of own) aligned[i] = [aligned[i][0] + dx, aligned[i][1] + dy]
      if (Math.hypot(dx, dy) < 0.001) break
    }
  })

  const left = STUDIES.map((_, s) => {
    const i = cells.findIndex((c) => c.study === s)
    return Math.hypot(aligned[i][0] - cells[i].x + shift[s][0], aligned[i][1] - cells[i].y + shift[s][1])
  })

  // Condition-linked gene enrichment (one-sided Fisher's exact test with Bonferroni correction).
  const active = TYPES.map((_, t) => {
    const groups = [cells.filter((c) => c.type === t), cells.filter((c) => c.type !== t)]
    return range(GENES).filter((g) => {
      const [a, b] = groups.map((group) => {
        let sum = 0
        let squares = 0
        for (const c of group) {
          sum += c.counts[g]
          squares += c.counts[g] ** 2
        }
        const m = sum / group.length
        return { mean: m, error: (squares / group.length - m * m) / group.length }
      })
      return a.mean - b.mean > 0.2 && a.mean - b.mean > 3.5 * Math.sqrt(a.error + b.error)
    })
  })
  const tests = TYPES.length * LISTS.length
  const pvals = lists.map((list) =>
    active.map((genes) => Math.min(1, fisher(genes.filter((g) => list.includes(g)).length, genes.length, list.length, GENES) * tests))
  )
  const enriched = pvals.map((row) => row.map((p) => p < 0.05))

  // Spatially smoothed enrichment scores on the BTS map.
  const near = aligned.map(([x, y]) =>
    range(cells.length).filter((j) => (x - aligned[j][0]) ** 2 + (y - aligned[j][1]) ** 2 < 0.045 ** 2)
  )
  const score = lists.map((list) => {
    const own = cells.map((c) => mean(list.map((g) => c.counts[g])))
    const even = near.map((group) => mean(group.map((j) => own[j])))
    const order = [...even].sort((a, b) => a - b)
    const [low, high] = [order[Math.floor(0.32 * order.length)], order[Math.floor(0.95 * order.length)]]
    return even.map((v) => clamp((v - low) / (high - low)))
  })

  // Three distinct autism-gene trajectories in the neuronal lineage:
  // 0: Most autism & DD genes (peak early in progenitor-to-neuron maturation)
  // 1: GRIN2B, SCN2A (rise in neurons during the last 3 months of pregnancy)
  // 2: FOXP2 (peaks at the end of maturation, especially after birth)
  const rates = [
    (age: number) => 0.28 + 2.15 * logistic((0.18 - age) / 0.046),
    (age: number) => 0.28 + 1.65 * logistic((age - 0.33) / 0.030) - 0.14 * logistic((age - 0.72) / 0.09),
    (age: number) => 0.15 + 2.38 * logistic((age - 0.49) / 0.052),
  ]
  const donorMeans = rates.map((rate) =>
    donors.map(({ age }): [number, number] => [age, mean(range(24).map(() => poisson(rate(age), random)))])
  )

  // Study centroids before and after alignment for subtle correction indicators.
  const centroids = STUDIES.map((_, s) => {
    const idx = range(cells.length).filter((i) => cells[i].study === s)
    return {
      before: [mean(idx.map((i) => cells[i].x)), mean(idx.map((i) => cells[i].y))] as [number, number],
      after: [mean(idx.map((i) => aligned[i][0])), mean(idx.map((i) => aligned[i][1]))] as [number, number],
    }
  })

  const clear =
    left.every((d) => d < 0.055) &&
    TYPES.every((_, t) => cells.filter((c) => c.type === t).length >= 35) &&
    enriched.every((row, l) => row.every((yes, t) => yes === (t === LISTS[l].target)))
  return { donors, cells, aligned, pvals, enriched, score, donorMeans, centroids, clear }
}

export function create(random: Random): Scene {
  let sim = simulate(random)
  for (let i = 0; i < 60 && !sim.clear; i++) sim = simulate(random)
  const { donors, cells, aligned, pvals, enriched, score, donorMeans, centroids } = sim

  const ageX = (age: number) => mix(AXIS.left, AXIS.right, clamp(age))
  const curves = donorMeans.map((points) =>
    range(91).map((k): [number, number, number] => {
      const a = k / 90
      const [m, s] = smoothWithBand(points, a, 0.22)
      return [a, m, s]
    })
  )
  const topVal = Math.max(...curves.flat().map(([, m, s]) => m + s)) * 1.06
  const activityY = (v: number) => mix(AXIS.y - 3, AXIS.top + 3, clamp(v / topVal))
  const appear = cells.map(() => random())

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

  /** Map box smoothly transitions from wide (Act 2) to compact top-left (Acts 3-6). */
  const frame = (time: number) => {
    const s = phaseInOut(time, AGES - 0.5, AGES + 0.35)
    return {
      x: mix(WIDE.x, COMPACT.x, s),
      y: mix(WIDE.y, COMPACT.y, s),
      w: mix(WIDE.w, COMPACT.w, s),
      h: mix(WIDE.h, COMPACT.h, s),
    }
  }
  const panel = (study: number) => ({
    x: PANEL.x + (study % 4) * PANEL.stepX,
    y: PANEL.y + Math.floor(study / 4) * PANEL.stepY,
  })

  const shownList = (time: number) => (time >= WHEN ? 0 : clamp(Math.floor((time - LINKED) / EACH), 0, LISTS.length - 1))

  function at(i: number, time: number): [number, number] {
    const { x, y, w, h } = frame(time)
    const align = phaseInOut(time, ALIGN, ALIGN + 2.1)
    const u = mix(cells[i].x, aligned[i][0], align)
    const v = mix(cells[i].y, aligned[i][1], align)
    const fly = phaseInOut(time, STACK + 0.09 * cells[i].study, STACK + 0.09 * cells[i].study + 1.25)
    const own = panel(cells[i].study)
    const padX = 10
    const padTop = 12
    const padBot = 16
    return [
      mix(own.x + 8 + (PANEL.w - 16) * clamp(u, 0.04, 0.96), x + padX + (w - 2 * padX) * clamp(u, 0.03, 0.97), fly),
      mix(own.y + 20 + (PANEL.h - 32) * clamp(v, 0.04, 0.96), y + padTop + (h - padTop - padBot) * clamp(v, 0.04, 0.96), fly),
    ]
  }

  /** Top editorial header adapting smoothly across the six narrative stages. */
  function header(time: number): string {
    const s1 = 1 - phaseInOut(time, STACK + 0.7, STACK + 1.2)
    const s2 = phaseInOut(time, STACK + 0.8, STACK + 1.3) * (1 - phaseInOut(time, ALIGN + 1.8, ALIGN + 2.3))
    const s3 = phaseInOut(time, ALIGN + 1.9, ALIGN + 2.4) * (1 - phaseInOut(time, LINKED - 0.3, LINKED + 0.2))
    const s4 = phaseInOut(time, LINKED - 0.2, LINKED + 0.3) * (1 - phaseInOut(time, WHEN - 0.3, WHEN + 0.2))
    const s5 = phaseInOut(time, WHEN - 0.2, WHEN + 0.3) * (1 - phaseInOut(time, GAPS - 0.3, GAPS + 0.2))
    const s6 = phaseInOut(time, GAPS - 0.2, GAPS + 0.3)

    const headBlock = (op: number, title: Bilingual, sub: Bilingual) =>
      fade(
        op,
        label(14, 21, title, { color: COLOR.ink, role: 'head' }) +
          label(14, 36, sub, { color: COLOR.soft, role: 'meta' })
      )

    // Right-top scale badge (constant anchor, shows batch-shift meter only during alignment)
    const alignProg = phaseInOut(time, ALIGN, ALIGN + 2.1)
    const showMeter = phaseInOut(time, STACK + 0.8, STACK + 1.3) * (1 - phaseInOut(time, ALIGN + 2.1, ALIGN + 2.6))
    const meterW = 92
    const residual = 1 - alignProg
    const rightTop =
      fade(
        1 - showMeter,
        label(466, 21, { en: '393,060 cells', ko: '세포 393,060개' }, { anchor: 'end', color: COLOR.pink, role: 'head' }) +
          label(466, 36, { en: 'One dot = one cell', ko: '점 하나가 세포 하나' }, { anchor: 'end', color: COLOR.soft, role: 'meta' })
      ) +
      fade(
        showMeter,
        label(466, 20, residual > 0.12 ? { en: 'Study batch shift', ko: '연구 간 위치 편차' } : { en: 'Batch shift removed', ko: '연구 간 편차 보정 완료' }, {
          anchor: 'end',
          color: residual > 0.12 ? COLOR.pink : COLOR.ink,
          role: 'meta',
          extra: 'style="font-weight:600"',
        }) +
          rbox(466 - meterW, 27, meterW, 6, 3, COLOR.faint, 'fill-opacity="0.45"') +
          (residual > 0.04 ? rbox(466 - meterW, 27, Math.max(4, meterW * residual), 6, 3, COLOR.pink) : '')
      )

    return (
      headBlock(s1, { en: 'Eight published brain studies', ko: '뇌 단일세포 연구 8편 통합' }, { en: '80 people, 114 samples, 7 pcw to 90 yr', ko: '80명, 사후 뇌 시료 114개, 임신 7주~90세' }) +
      headBlock(s2, { en: 'Correcting study-to-study shifts', ko: '연구 간 측정 차이 보정' }, { en: 'Matching identical cell types across 8 data sets', ko: '같은 종류의 뇌세포를 맞춰 하나의 좌표로 정렬' }) +
      headBlock(s3, { en: 'BTS lifespan brain cell atlas', ko: '전 생애 뇌세포 지도 (BTS)' }, { en: 'Single-cell transcriptome from 7 pcw to 90 yr', ko: '임신 7주부터 90세까지 단일세포 전사체 지도' }) +
      headBlock(s4, { en: 'Condition-linked gene enrichment', ko: '질환별 관련 유전자 농축 세포' }, { en: "One-sided Fisher's exact test, Bonferroni-corrected", ko: '단측 Fisher 정확 검정, Bonferroni 다중검정 보정' }) +
      headBlock(s5, { en: 'Autism genes peak at distinct ages', ko: '자폐 유전자마다 다른 활성 시기' }, { en: 'Progenitor-to-neuron lineage across 7 pcw to 90 yr', ko: '전구세포에서 신경세포로 자라는 시기의 발현 변화' }) +
      headBlock(s6, { en: 'BTS atlas: targets and sampling gaps', ko: 'BTS 지도: 연구 단서와 시료 공백' }, { en: '8 studies, 80 people, 114 samples, 393,060 cells', ko: '연구 8편, 80명, 시료 114개, 세포 393,060개' }) +
      rightTop
    )
  }

  /** Act 1: 8 study cards with lifespan coverage bars. */
  function studies(time: number): string {
    const footOp = phaseOut(time, 0.2, 0.6) * (1 - phaseOut(time, STACK, STACK + 0.5))
    const cards = STUDIES.map(({ span: [from, to], tag }, s) => {
      const { x, y } = panel(s)
      const shown = phaseOut(time, 0.05 * s, 0.4 + 0.05 * s) * (1 - phaseOut(time, STACK + 0.09 * s, STACK + 0.09 * s + 0.45))
      if (shown <= 0) return ''
      const barX = x + 7
      const barW = PANEL.w - 14
      const barY = y + PANEL.h - 7
      return fade(
        shown,
        rbox(x, y, PANEL.w, PANEL.h, 5, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
          label(x + 7, y + 13, { en: `Study ${s + 1}`, ko: `연구 ${s + 1}` }, { color: COLOR.ink, extra: 'style="font-size:9.8px;font-weight:600"' }) +
          label(x + PANEL.w - 7, y + 13, tag, { anchor: 'end', color: s === 0 ? COLOR.pink : COLOR.soft, extra: 'style="font-size:8.6px"' }) +
          rbox(barX, barY, barW, 2.5, 1.2, COLOR.faint, 'fill-opacity="0.55"') +
          rbox(barX + barW * from, barY, Math.max(4, barW * (to - from)), 2.5, 1.2, s === 0 ? COLOR.pink : COLOR.soft)
      )
    }).join('')
    return (
      cards +
      fade(
        footOp,
        label(14, 282, {
          en: 'Bottom bar in each study shows covered age span (7 pcw to 90 yr).',
          ko: '각 연구 아래 막대는 시료가 다룬 연령 구간(임신 7주~90세)을 뜻함',
        }, { color: COLOR.soft, role: 'meta' })
      )
    )
  }

  /** Map container frame + batch-correction vectors + cell dots + lineage trajectory + cell-type labels. */
  function map(time: number): string {
    const { x, y, w, h } = frame(time)
    const boxShown = phaseOut(time, STACK + 0.5, STACK + 1.1)
    let out = ''

    // Clean editorial frame around the unified BTS map
    if (boxShown > 0) {
      const compact = phaseInOut(time, AGES - 0.5, AGES + 0.35)
      out += fade(
        boxShown,
        rbox(x, y, w, h, 6, COLOR.faint, `fill-opacity="0.12" stroke="${COLOR.faint}" stroke-width="0.95"`) +
          fade(
            compact,
            label(x + 8, y + 13, { en: 'BTS map', ko: 'BTS 지도' }, { color: COLOR.soft, extra: 'style="font-size:9.5px;font-weight:600"' })
          )
      )
    }

    // Brief displacement vectors showing batch shifts before/during alignment
    const vecShown = phaseInOut(time, STACK + 1.4, STACK + 2.0) * (1 - phaseInOut(time, ALIGN + 1.6, ALIGN + 2.2))
    if (vecShown > 0) {
      const align = phaseInOut(time, ALIGN, ALIGN + 2.1)
      const padX = 10
      const padTop = 12
      const padBot = 16
      let vecs = ''
      centroids.slice(1).forEach(({ before, after }) => {
        const bx = x + padX + (w - 2 * padX) * clamp(mix(before[0], after[0], align), 0.04, 0.96)
        const by = y + padTop + (h - padTop - padBot) * clamp(mix(before[1], after[1], align), 0.04, 0.96)
        const ax = x + padX + (w - 2 * padX) * clamp(after[0], 0.04, 0.96)
        const ay = y + padTop + (h - padTop - padBot) * clamp(after[1], 0.04, 0.96)
        if (Math.hypot(ax - bx, ay - by) > 3) {
          vecs +=
            line(`M${n1(bx)} ${n1(by)}L${n1(ax)} ${n1(ay)}`, COLOR.pink, 1.1, 'stroke-dasharray="2.5 2" opacity="0.65"') +
            `<circle cx="${n1(bx)}" cy="${n1(by)}" r="2" fill="${COLOR.pink}" opacity="0.7"/>`
        }
      })
      out += fade(vecShown, vecs)
    }

    // Cell dot cloud (quantized into opacity layers for crisp SVG performance)
    const white = range(LEVELS + 1).map((): Array<[number, number]> => [])
    const pink = range(LEVELS + 1).map((): Array<[number, number]> => [])
    const age = mix(-0.06, 1.08, clamp((time - SWEEP[0]) / (SWEEP[1] - SWEEP[0])))
    const sweeping = phase(time, SWEEP[0] - 0.5, SWEEP[0]) * (1 - phase(time, SWEEP[1], SWEEP[1] + 0.5))
    const linked = phase(time, LINKED, LINKED + 0.5)
    const l = shownList(time)
    const start = time >= WHEN ? WHEN : LINKED + l * EACH
    const glow =
      time >= LINKED
        ? phase(time, start + 0.1, start + 0.6) * (time >= WHEN ? 0.85 : 1 - phase(time, start + EACH - 0.25, start + EACH))
        : 0

    cells.forEach((c, i) => {
      if (time < 0.1 + 0.75 * appear[i]) return
      const p = at(i, time)
      const near = Math.exp(-(((c.age - age) / 0.072) ** 2))
      const light = mix(mix(0.64, mix(0.14, 1, near), sweeping), 0.25, linked)
      const s = glow * score[l][i]
      white[Math.round(LEVELS * light * (1 - s))].push(p)
      if (s > 0) pink[Math.round(LEVELS * s)].push(p)
    })

    const r = mix(1.8, 1.65, phaseInOut(time, AGES - 0.5, AGES + 0.35))
    const paint = (groups: Array<Array<[number, number]>>, color: string) =>
      groups.map((g, k) => (k ? dots(g, r, color, `opacity="${(k / LEVELS).toFixed(2)}"`) : '')).join('')
    out += paint(white, COLOR.ink) + paint(pink, COLOR.pink)

    // Neuronal maturation trajectory arc (Progenitors -> Young neurons -> Neurons) in Acts 5-6
    const trajOp = phaseOut(time, WHEN, WHEN + 0.65)
    if (trajOp > 0) {
      const p0x = x + 10 + (w - 20) * 0.16
      const p0y = y + 12 + (h - 28) * 0.64
      const p1x = x + 10 + (w - 20) * 0.30
      const p1y = y + 12 + (h - 28) * 0.36
      const p2x = x + 10 + (w - 20) * 0.66
      const p2y = y + 12 + (h - 28) * 0.28
      const d = `M${n1(p0x)} ${n1(p0y)}Q${n1(p1x)} ${n1(p1y)} ${n1(p2x)} ${n1(p2y)}`
      const head = `M${n1(p2x - 6)} ${n1(p2y - 3)}L${n1(p2x)} ${n1(p2y)}L${n1(p2x - 5)} ${n1(p2y + 4)}`
      out += fade(
        trajOp,
        line(d, COLOR.bg, 3.6, 'opacity="0.7"') +
          line(d, COLOR.pink, 1.5, 'stroke-dasharray="4 2.5"') +
          line(head, COLOR.pink, 1.5)
      )
    }

    // Cell-type labels (stay cleanly inside map bounds)
    const labelOp = phaseOut(time, ALIGN + 1.8, ALIGN + 2.3)
    if (labelOp > 0) {
      const compact = phaseInOut(time, AGES - 0.5, AGES + 0.35)
      const found = time >= LINKED + 0.55 && (time >= WHEN || time < LINKED + (l + 1) * EACH - 0.15)
      const padX = 10
      const padTop = 12
      const padBot = 16
      const labels = TYPES.map((t, idx) => {
        const lx = x + padX + (w - 2 * padX) * t.x
        const ly = y + padTop + (h - padTop - padBot) * t.y + 8
        const isPink = found && enriched[l][idx]
        const fSize = mix(11.5, 10.2, compact)
        return label(lx, ly, t.name, {
          anchor: t.anchor,
          color: isPink ? COLOR.pink : COLOR.ink,
          extra: `${HALO} style="font-size:${n1(fSize)}px;font-weight:${isPink ? 600 : 500}"`,
        })
      }).join('')
      out += fade(labelOp, labels)
    }

    return out
  }

  /** Right panel (x=326..466, y=48..186): live cell composition -> disease enrichment -> timing key -> summary & gaps. */
  function sidePanel(time: number): string {
    const shown = phaseInOut(time, AGES - 0.2, AGES + 0.4)
    if (shown <= 0) return ''

    const rx = RIGHT.x
    const ry = RIGHT.y
    const rw = RIGHT.w
    const rh = RIGHT.h
    const inL = rx + 10
    const inR = rx + rw - 10
    const barW = inR - inL

    let content = rbox(rx, ry, rw, rh, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.95"`)

    // Stage 3: Live cell-type composition during lifespan sweep
    const sweepCardOp = 1 - phaseInOut(time, LINKED - 0.45, LINKED)
    if (sweepCardOp > 0) {
      const curAge = clamp((time - SWEEP[0]) / (SWEEP[1] - SWEEP[0]))
      const raw = shares(curAge)
      const total = raw.reduce((a, b) => a + b, 0)
      const pcts = raw.map((v) => v / total)
      // Largest-remainder rounding so displayed percentages always sum to 100%.
      const floors = pcts.map((p) => Math.floor(p * 100))
      const rem = 100 - floors.reduce((a, b) => a + b, 0)
      const order = range(TYPES.length).sort((a, b) => (pcts[b] * 100 - floors[b]) - (pcts[a] * 100 - floors[a]))
      for (let k = 0; k < rem; k++) floors[order[k]]++
      const topIdx = range(TYPES.length).reduce((a, b) => (pcts[b] > pcts[a] ? b : a))
      const ageTxt = ageLabel(curAge)

      let bars =
        label(inL, ry + 15, { en: 'Age window', ko: '현재 시기' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
        label(inR, ry + 16, ageTxt, { anchor: 'end', color: COLOR.pink, extra: 'style="font-size:11.5px;font-weight:700"' }) +
        line(`M${inL} ${ry + 23}H${inR}`, COLOR.faint, 0.85)

      TYPES.forEach((t, idx) => {
        const by = ry + 36 + idx * 20
        const pct = floors[idx]
        const isLead = idx === topIdx
        bars +=
          label(inL, by, t.short, {
            color: isLead ? COLOR.ink : COLOR.soft,
            extra: `style="font-size:9.3px;font-weight:${isLead ? 600 : 400}"`,
          }) +
          label(inR, by, `${pct}%`, {
            anchor: 'end',
            color: isLead ? COLOR.pink : COLOR.soft,
            extra: 'style="font-size:9px;font-variant-numeric:tabular-nums"',
          }) +
          rbox(inL, by + 3.5, barW, 4.5, 2, COLOR.faint, 'fill-opacity="0.48"') +
          rbox(inL, by + 3.5, Math.max(2.5, barW * pcts[idx]), 4.5, 2, isLead ? COLOR.pink : COLOR.soft, isLead ? '' : 'fill-opacity="0.72"')
      })
      content += fade(sweepCardOp, bars)
    }

    // Stage 4: Disease-linked gene enrichment across cell types
    const enrichCardOp = phaseInOut(time, LINKED - 0.1, LINKED + 0.35) * (1 - phaseInOut(time, WHEN - 0.35, WHEN + 0.15))
    if (enrichCardOp > 0) {
      const cur = shownList(time)
      let block =
        label(inL, ry + 15, { en: 'Enriched cell type', ko: '유전자 농축 세포' }, { color: COLOR.ink, extra: 'style="font-size:10px;font-weight:600"' }) +
        line(`M${inL} ${ry + 22}H${inR}`, COLOR.faint, 0.85)

      LISTS.forEach((item, l) => {
        const start = LINKED + l * EACH
        const itemIn = phaseOut(time, start, start + 0.45)
        const resIn = phaseOut(time, start + 0.55, start + 1.0)
        const on = l === cur
        const by = ry + 38 + l * 34
        const logP = Math.min(8, -Math.log10(Math.max(1e-8, pvals[l][item.target])))
        const barFrac = clamp(logP / 5.8, 0.58, 0.96)

        block +=
          fade(
            itemIn,
            label(inL, by, item.name, {
              color: on ? COLOR.ink : COLOR.soft,
              extra: `style="font-size:10.2px;font-weight:${on ? 600 : 400}"`,
            })
          ) +
          fade(
            resIn,
            rbox(inL, by + 4, barW, 4, 2, COLOR.faint, 'fill-opacity="0.45"') +
              rbox(inL, by + 4, barW * barFrac, 4, 2, on ? COLOR.pink : COLOR.soft, on ? '' : 'fill-opacity="0.65"') +
              label(inL, by + 18, item.cellNote, {
                color: on ? COLOR.pink : COLOR.soft,
                extra: `style="font-size:9.3px;font-weight:${on ? 600 : 400}"`,
              })
          )
      })
      content += fade(enrichCardOp, block)
    }

    // Stage 5: Autism gene timing legend (3 distinct temporal windows)
    const timingCardOp = phaseInOut(time, WHEN - 0.1, WHEN + 0.35) * (1 - phaseInOut(time, GAPS - 0.35, GAPS + 0.15))
    if (timingCardOp > 0) {
      const rows: Array<{ start: number; title: Bilingual; sub: Bilingual; color: string; dashed?: boolean }> = [
        {
          start: WHEN + 0.2,
          title: { en: 'Most autism genes', ko: '대부분의 자폐 유전자' },
          sub: { en: 'Peak early in lineage', ko: '초기 분화 단계 정점' },
          color: COLOR.soft,
          dashed: true,
        },
        {
          start: WHEN + 2.5,
          title: { en: 'GRIN2B, SCN2A', ko: 'GRIN2B, SCN2A' },
          sub: { en: 'Rise in last 3 mo fetal', ko: '임신 마지막 석 달 증가' },
          color: COLOR.ink,
        },
        {
          start: WHEN + 5.1,
          title: { en: 'FOXP2', ko: 'FOXP2' },
          sub: { en: 'Peaks late, after birth', ko: '마지막, 특히 출생 후 정점' },
          color: COLOR.pink,
        },
      ]
      let block =
        label(inL, ry + 15, { en: 'Neuronal timing', ko: '신경세포 활성 시기' }, { color: COLOR.ink, extra: 'style="font-size:10px;font-weight:600"' }) +
        line(`M${inL} ${ry + 22}H${inR}`, COLOR.faint, 0.85)

      rows.forEach((row, idx) => {
        const by = ry + 40 + idx * 33
        const op = phaseOut(time, row.start, row.start + 0.5)
        block += fade(
          op,
          line(`M${inL} ${by - 3.5}H${inL + 14}`, row.color, 2.2, row.dashed ? 'stroke-dasharray="3.5 2"' : '') +
            label(inL + 19, by, row.title, {
              color: row.color === COLOR.soft ? COLOR.ink : row.color,
              extra: 'style="font-size:10px;font-weight:600"',
            }) +
            label(inL + 19, by + 13, row.sub, {
              color: COLOR.soft,
              extra: 'style="font-size:9px"',
            })
        )
      })
      content += fade(timingCardOp, block)
    }

    // Stage 6 & Infinity: Complete summary of cell-type links + study scope & sampling gaps
    const finalCardOp = phaseInOut(time, GAPS - 0.1, GAPS + 0.4)
    if (finalCardOp > 0) {
      const block =
        label(inL, ry + 15, { en: 'Cell-type links', ko: '질환별 주요 세포' }, { color: COLOR.ink, extra: 'style="font-size:10px;font-weight:600"' }) +
        label(inL, ry + 30, { en: 'Autism', ko: '자폐' }, { color: COLOR.ink, extra: 'style="font-size:9.3px;font-weight:600"' }) +
        label(inR, ry + 30, { en: 'Neurons', ko: '신경세포' }, { anchor: 'end', color: COLOR.pink, extra: 'style="font-size:9.3px;font-weight:600"' }) +
        label(inL, ry + 44, { en: "Alzheimer's", ko: '알츠하이머병' }, { color: COLOR.soft, extra: 'style="font-size:9.3px"' }) +
        label(inR, ry + 44, { en: 'Microglia', ko: '면역세포' }, { anchor: 'end', color: COLOR.ink, extra: 'style="font-size:9.3px"' }) +
        label(inL, ry + 58, { en: "Parkinson's", ko: '파킨슨병' }, { color: COLOR.soft, extra: 'style="font-size:9.3px"' }) +
        label(inR, ry + 58, { en: 'Myelin cells', ko: '수초 세포' }, { anchor: 'end', color: COLOR.ink, extra: 'style="font-size:9.3px"' }) +
        line(`M${inL} ${ry + 67}H${inR}`, COLOR.faint, 0.85) +
        label(inL, ry + 81, { en: 'Scope & gaps', ko: '해석 한계와 공백' }, { color: COLOR.ink, extra: 'style="font-size:10px;font-weight:600"' }) +
        line(`M${inL} ${ry + 93.5}h4.5`, COLOR.soft, 1.3) +
        label(inL + 8, ry + 96.5, { en: 'Guide, not causal proof', ko: '연구 단서, 원인 증명 아님' }, { color: COLOR.soft, extra: 'style="font-size:9px"' }) +
        line(`M${inL} ${ry + 108.5}h4.5`, COLOR.pink, 1.5) +
        label(inL + 8, ry + 111.5, { en: 'Newborn data scarce', ko: '신생아, 유아 시료 부족' }, { color: COLOR.pink, extra: 'style="font-size:9px;font-weight:600"' }) +
        line(`M${inL} ${ry + 123.5}h4.5`, COLOR.soft, 1.3) +
        label(inL + 8, ry + 126.5, { en: 'Postnatal: mostly cortex', ko: '출생 후: 대부분 대뇌피질' }, { color: COLOR.soft, extra: 'style="font-size:9px"' })
      content += fade(finalCardOp, block)
    }

    return fade(shown, content)
  }

  /** Bottom panel (x=14..466, y=194..288): Lifespan donor axis -> 3 autism gene curves -> scarce gap callout. */
  function timeline(time: number): string {
    const shown = phaseOut(time, AGES - 0.1, AGES + 0.45)
    if (shown <= 0) return ''

    const bx = BOTTOM.x
    const by = BOTTOM.y
    const bw = BOTTOM.w
    const bh = BOTTOM.h
    const birthX = ageX(BIRTH)
    const lateX = ageX(LATE_PREG)
    const gapX0 = ageX(GAP_START)
    const gapX1 = ageX(GAP_END)

    let out = rbox(bx, by, bw, bh, 6, COLOR.faint, `fill-opacity="0.12" stroke="${COLOR.faint}" stroke-width="0.95"`)

    // Subtle late-pregnancy shaded window (Acts 5-6)
    const lateWinOp = phaseOut(time, WHEN + 2.1, WHEN + 2.7)
    if (lateWinOp > 0) {
      out += fade(
        lateWinOp,
        `<rect x="${n1(lateX)}" y="${AXIS.top - 4}" width="${n1(birthX - lateX)}" height="${AXIS.y - AXIS.top + 4}" rx="2" fill="url(#brainatlas-late-grad)"/>` +
          label((lateX + birthX) / 2, AXIS.top - 6, { en: 'Last 3 mo', ko: '임신 말기 3개월' }, {
            anchor: 'middle',
            color: COLOR.soft,
            extra: 'style="font-size:8.6px"',
          })
      )
    }

    // Scarce newborn/young-child sampling gap (Act 6 & Infinity)
    const gapOp = phaseOut(time, GAPS, GAPS + 0.55)
    if (gapOp > 0) {
      out += fade(
        gapOp,
        rbox(gapX0, AXIS.top - 4, gapX1 - gapX0, AXIS.y - AXIS.top + 4, 2, 'url(#brainatlas-gap-hatch)', `stroke="${COLOR.pink}" stroke-opacity="0.52" stroke-width="0.85" stroke-dasharray="2.5 2"`) +
          label((gapX0 + gapX1) / 2, AXIS.top - 6, { en: 'Scarce gap', ko: '시료 부족' }, {
            anchor: 'middle',
            color: COLOR.pink,
            extra: 'style="font-size:8.6px;font-weight:600"',
          })
      )
    }

    // Donor/sample tick marks along the age axis (prominent in Acts 3-4, subtle baseline reference in Acts 5-6)
    const donorFull = 1 - phaseOut(time, WHEN - 0.3, WHEN + 0.2)
    const tickH = mix(4.5, 11, donorFull)
    const marks = donors.map((d) => `M${n1(ageX(d.age))} ${AXIS.y - 2}v${n1(-tickH)}`).join('')
    out += line(marks, COLOR.soft, 1.05, `opacity="${mix(0.32, 0.78, donorFull).toFixed(2)}"`)

    // Header inside bottom card before gene curves enter
    out += fade(
      donorFull,
      label(AXIS.left, by + 15, { en: '80 donors, 114 samples across life', ko: '전 생애 80명, 뇌 시료 114개 분포' }, { color: COLOR.ink, extra: 'style="font-size:10px;font-weight:600"' }) +
        label(AXIS.right, by + 15, { en: 'Tick: 1 donor', ko: '눈금: 기증자 1명' }, { anchor: 'end', color: COLOR.soft, extra: 'style="font-size:9.3px"' })
    )

    // Lifespan baseline, birth marker, and brain developmental motifs
    out +=
      line(`M${AXIS.left} ${AXIS.y}H${AXIS.right}`, COLOR.dim, 1) +
      line(`M${n1(birthX)} ${AXIS.top - 2}V${AXIS.y + 3}`, COLOR.dim, 0.95, `stroke-dasharray="2 3" opacity="${mix(0.45, 0.85, phaseOut(time, WHEN, WHEN + 0.4)).toFixed(2)}"`) +
      line(`M${n1(birthX)} ${AXIS.y - 3}v6`, COLOR.ink, 1.2) +
      placeMotif('m-brain-fetal', 35, 273, 0.044, { opacity: 0.78 }) +
      label(49, 276, { en: '7 pcw', ko: '임신 7주' }, { color: COLOR.soft, role: 'meta' }) +
      placeMotif('m-brain-late', birthX - 24, 273, 0.072, { opacity: 0.76 }) +
      label(birthX + 2, 276, { en: 'Birth', ko: '출생' }, { anchor: 'start', color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
      label(426, 276, { en: '90 yr', ko: '90세' }, { anchor: 'end', color: COLOR.soft, role: 'meta' }) +
      placeMotif('m-brain-adult', 442, 273, 0.044, { opacity: 0.78 })

    // Moving pink age scanner during Act 3 sweep
    const sweepU = (time - SWEEP[0]) / (SWEEP[1] - SWEEP[0])
    if (sweepU > 0 && sweepU < 1) {
      const cx = mix(AXIS.left, AXIS.right, sweepU)
      out +=
        `<rect x="${n1(cx - 14)}" y="${AXIS.top - 2}" width="28" height="${AXIS.y - AXIS.top + 2}" fill="url(#brainatlas-sweep-glow)"/>` +
        line(`M${n1(cx)} ${AXIS.top - 2}V${AXIS.y + 3}`, COLOR.pink, 1.8) +
        `<circle cx="${n1(cx)}" cy="${AXIS.top - 2}" r="2.8" fill="${COLOR.pink}"/>`
    }

    // Three autism-gene smoothed trajectories + confidence ribbons (Acts 5-6 & Infinity)
    if (time >= WHEN) {
      const curveOp = phaseOut(time, WHEN, WHEN + 0.45)
      const series: Array<{ start: number; dur: number; color: string; width: number; dash?: string }> = [
        { start: WHEN + 0.25, dur: 1.9, color: COLOR.soft, width: 1.75, dash: 'stroke-dasharray="4 2.5"' },
        { start: WHEN + 2.55, dur: 2.0, color: COLOR.ink, width: 1.95 },
        { start: WHEN + 5.15, dur: 2.1, color: COLOR.pink, width: 2.25 },
      ]

      let plot = label(AXIS.left, by + 13, { en: 'Gene activity', ko: '유전자 활성' }, { color: COLOR.soft, extra: 'style="font-size:9px"' })

      series.forEach((s, g) => {
        const reach = phaseOut(time, s.start, s.start + s.dur)
        if (reach <= 0) return
        const pts = curves[g].filter(([age]) => age <= reach)
        if (pts.length < 2) return
        const upper = pts.map(([a, m, sd], k) => `${k ? 'L' : 'M'}${n1(ageX(a))} ${n1(activityY(m + sd))}`).join('')
        const lower = [...pts].reverse().map(([a, m, sd]) => `L${n1(ageX(a))} ${n1(activityY(Math.max(0, m - sd)))}`).join('')
        const mid = pts.map(([a, m], k) => `${k ? 'L' : 'M'}${n1(ageX(a))} ${n1(activityY(m))}`).join('')
        plot +=
          area(`${upper}${lower}Z`, s.color, 'fill-opacity="0.11"') +
          line(mid, s.color, s.width, s.dash ?? '')
      })

      // Direct, non-overlapping gene labels placed cleanly in open zones near each curve
      const grinAt = curves[1][66]
      const foxAt = curves[2][86]
      plot +=
        fade(
          phaseOut(time, WHEN + 0.9, WHEN + 1.4),
          label(AXIS.left + 2, AXIS.y - 14, { en: 'Most autism genes', ko: '대부분의 자폐 유전자' }, {
            color: COLOR.soft,
            extra: `${HALO} style="font-size:9.2px;font-weight:500"`,
          })
        ) +
        fade(
          phaseOut(time, WHEN + 3.7, WHEN + 4.2),
          label(ageX(grinAt[0]), activityY(grinAt[1]) + 13, 'GRIN2B, SCN2A', {
            anchor: 'middle',
            color: COLOR.ink,
            extra: `${HALO} style="font-size:9.4px;font-weight:600"`,
          })
        ) +
        fade(
          phaseOut(time, WHEN + 6.4, WHEN + 6.9),
          label(ageX(foxAt[0]) - 2, activityY(foxAt[1]) - 5, 'FOXP2', {
            anchor: 'end',
            color: COLOR.pink,
            extra: `${HALO} style="font-size:10px;font-weight:700"`,
          })
        )

      out += fade(curveOp, plot)
    }

    return fade(shown, out)
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') +
      header(time) +
      studies(time) +
      map(time) +
      sidePanel(time) +
      timeline(time),
    caption(time) {
      if (time < STACK) return { en: 'Eight studies measured 393,060 brain cells from 80 people', ko: '연구 8편이 80명의 뇌세포 393,060개를 따로 측정함' }
      if (time < ALIGN) return { en: 'Each study covered part of life with its own batch shift', ko: '연구마다 다룬 시기와 측정 방식이 달라 위치가 어긋남' }
      if (time < AGES) return { en: 'Batch correction unites 393,060 cells into the BTS atlas', ko: '연구 간 차이를 보정해 세포 393,060개를 BTS 지도로 통합' }
      if (time < LINKED) return { en: 'Cell composition shifts from 7 weeks fetal to 90 years', ko: '임신 7주부터 90세까지 시기마다 뇌세포 구성이 변함' }
      if (time < LINKED + EACH) return { en: 'Autism and developmental delay genes stand out in neurons', ko: '자폐와 발달지연 관련 유전자는 신경세포에서 두드러짐' }
      if (time < LINKED + 2 * EACH) return { en: "Alzheimer's disease genes stand out in brain microglia", ko: '알츠하이머병 관련 유전자는 뇌 면역세포에서 두드러짐' }
      if (time < WHEN) return { en: "Parkinson's genes stand out in myelin cells and precursors", ko: '파킨슨병 관련 유전자는 수초 세포와 전구세포에서 두드러짐' }
      if (time < WHEN + 2.4) return { en: 'Most autism genes peak early as progenitors become neurons', ko: '대부분의 자폐 유전자는 신경세포 분화 초기에 가장 활발함' }
      if (time < WHEN + 5.0) return { en: 'GRIN2B and SCN2A rise in neurons late in pregnancy', ko: 'GRIN2B와 SCN2A는 임신 마지막 석 달에 신경세포에서 증가' }
      if (time < GAPS) return { en: 'FOXP2 peaks late in maturation, especially after birth', ko: 'FOXP2는 분화 마지막 단계, 특히 출생 뒤에 가장 활발함' }
      return { en: 'Guides cell and age targets, not proof; early data scarce', ko: '연구 단서일 뿐 원인 증명 아님, 신생아와 유아 시료 부족' }
    },
  }
}
