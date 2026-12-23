/**
 * Annotation uncertainty as a measure of change, after AnnQ (Lee, Byeon et al., 2026).
 *
 * Cells are points on a map of cell states. A softmax classifier is fitted by gradient
 * descent to reference cells of three known types and gives every new cell a probability for
 * each type. The types follow the Fezf2 case study: neurons that reach the spinal cord, the
 * thalamus (deep in the brain) and the other side of the brain. Cells missing the gene start
 * as the first type, and some of them drift towards the other two without forming a group of
 * their own. As in the paper, four features of the
 * probabilities (highest value, gap to the second, their ratio, entropy) are turned into an
 * out-of-reference score: the squared Mahalanobis distance from normal cells of the same
 * name, with the covariance shrunk by 0.1 towards its diagonal. The dashed line is the 90th
 * percentile of the normal cells. Only cells named as the first type are
 * shown.
 */
import {
  COLOR, HALO, area, box, clamp, dots, label, line, mean, mix, n1, normal, phase, range, type Bilingual, type Random,
  type Scene,
} from './core'

type Point = [number, number]
interface Cell { at: Point; p: number[]; score: number }

/** Where the neurons of each type reach: names on the map and next to the bars. */
const TYPES: Array<{ map: Bilingual; bar: Bilingual }> = [
  { map: { en: 'Neurons to spinal cord', ko: '척수로 뻗는 세포' }, bar: { en: 'Spinal cord', ko: '척수' } },
  { map: { en: 'Neurons to deep brain', ko: '뇌 깊은 곳으로 뻗는 세포' }, bar: { en: 'Deep brain', ko: '뇌 깊은 곳' } },
  { map: { en: 'Neurons to other side', ko: '반대쪽 뇌로 뻗는 세포' }, bar: { en: 'Other side', ko: '반대쪽 뇌' } },
]
const CENTERS: Point[] = [[84, 196], [186, 92], [196, 228]]
const NAMES: Point[] = [[86, 250], [186, 44], [186, 278]]
const SPREAD = 13
const ATLAS = 46
const CELLS = 44
/** Share of cells missing the gene that drift, and how far they go towards another type. */
const DRIFTING = 0.62
const DRIFT = [0.2, 0.52]
const SHRINK = 0.1
const NORMAL_BELOW = 0.9

const PANEL = { left: 270, right: 466 }
const BAR = { left: 350, right: 428, h: 9, row: 17 }
const BLOCK = [52, 164]
const PLOT = { line: 338, base: [138, 236], r: 2.7, height: 58 }

/** Start times in seconds. */
const FIRST = 2.2
const SECOND = 5.4
const NAMED = 8.8
const MANY = 12
const SCORE = 14.6
const FLAG = 18.2
const END = 21.4

const softmax = (w: number[][], [x, y]: Point) => {
  const f = [1, (x - 150) / 60, (y - 170) / 60]
  const up = w.map((v) => Math.exp(v.reduce((s, k, i) => s + k * f[i], 0)))
  const sum = up.reduce((a, b) => a + b, 0)
  return { f, p: up.map((v) => v / sum) }
}

/** Highest probability, gap to the second, ratio of the two, and entropy scaled to 0-1. */
function features(p: number[]): number[] {
  const [first, second] = [...p].sort((a, b) => b - a)
  const entropy = -p.reduce((s, v) => s + (v > 0 ? v * Math.log(v) : 0), 0) / Math.log(p.length)
  return [first, first - second, second / first, entropy]
}

/** Solves m x = v by elimination with pivoting. */
function solve(m: number[][], v: number[]): number[] {
  const a = m.map((row, i) => [...row, v[i]])
  const n = v.length
  for (let i = 0; i < n; i++) {
    const best = range(n).slice(i).reduce((b, k) => (Math.abs(a[k][i]) > Math.abs(a[b][i]) ? k : b), i)
    ;[a[i], a[best]] = [a[best], a[i]]
    for (let k = 0; k < n; k++) {
      if (k === i) continue
      const by = a[k][i] / a[i][i]
      for (let j = i; j <= n; j++) a[k][j] -= by * a[i][j]
    }
  }
  return a.map((row, i) => row[n] / row[i])
}

function simulate(random: Random) {
  const near = (): number => {
    const v = normal(random)
    return Math.abs(v) < 2.2 ? v : near()
  }
  const around = ([x, y]: Point): Point => [x + SPREAD * near(), y + SPREAD * near()]

  const atlas = CENTERS.map((center) => range(ATLAS).map(() => around(center)))
  const weights = TYPES.map(() => [0, 0, 0])
  for (let step = 0; step < 260; step++) {
    const slope = weights.map((w) => w.map((v) => 0.004 * v))
    atlas.forEach((cells, type) =>
      cells.forEach((at) => {
        const { f, p } = softmax(weights, at)
        p.forEach((v, t) => f.forEach((x, i) => (slope[t][i] += ((v - (t === type ? 1 : 0)) * x) / (ATLAS * TYPES.length))))
      })
    )
    weights.forEach((w, t) => w.forEach((_, i) => (w[i] -= 0.9 * slope[t][i])))
  }

  /** New cells that get the name of the first type. */
  const sample = (draw: () => Point) => {
    const out: Cell[] = []
    while (out.length < CELLS) {
      const at = draw()
      const { p } = softmax(weights, at)
      if (p[0] === Math.max(...p)) out.push({ at, p, score: 0 })
    }
    return out
  }
  const normals = sample(() => around(CENTERS[0]))
  const missing = sample(() => {
    const at = around(CENTERS[0])
    if (random() > DRIFTING) return at
    const goal = CENTERS[random() < 0.5 ? 1 : 2]
    const by = mix(DRIFT[0], DRIFT[1], random())
    return [at[0] + by * (goal[0] - CENTERS[0][0]), at[1] + by * (goal[1] - CENTERS[0][1])]
  })

  const seen = normals.map((c) => features(c.p))
  const center = range(4).map((i) => mean(seen.map((f) => f[i])))
  const covariance = range(4).map((i) =>
    range(4).map((j) => {
      const value = mean(seen.map((f) => (f[i] - center[i]) * (f[j] - center[j])))
      return i === j ? value + 1e-9 : (1 - SHRINK) * value
    })
  )
  for (const cell of [...normals, ...missing]) {
    const off = features(cell.p).map((v, i) => v - center[i])
    cell.score = solve(covariance, off).reduce((s, v, i) => s + v * off[i], 0)
  }
  const limit = normals.map((c) => c.score).sort((a, b) => a - b)[Math.ceil(NORMAL_BELOW * CELLS) - 1]
  return { atlas, normals, missing, limit }
}

export function create(random: Random): Scene {
  const { atlas, normals, missing, limit } = simulate(random)
  const groups = [normals, missing]
  const above = (c: Cell) => c.score > limit

  // One example of each group: a clear normal cell, and a changed cell that still gets the same name.
  const closest = (cells: Cell[], p: number) => cells.reduce((a, b) => (Math.abs(b.p[0] - p) < Math.abs(a.p[0] - p) ? b : a))
  const example = [
    closest(normals, 0.96),
    closest(missing, 0.52),
  ]

  // Dots pile up from the base line at their score, on a log scale centred on the limit.
  const scaleX = (score: number) => {
    const v = Math.log10(Math.max(score, 1e-6) / limit)
    return v < 0 ? mix(PLOT.line, PANEL.left + 4, clamp(-v / 1.5)) : mix(PLOT.line, PANEL.right - 4, clamp(v / 3.9))
  }
  const places = groups.map((cells, g) => {
    const step = 2 * PLOT.r + 0.7
    const used = new Map<number, number>()
    const slots = cells.map((c) => {
      const side = above(c) ? 1 : -1
      const column = side * (Math.max(0, Math.round(Math.abs(scaleX(c.score) - PLOT.line) / step - 0.5)) + 0.5)
      const height = used.get(column) ?? 0
      used.set(column, height + 1)
      return [column, height]
    })
    const rise = Math.min(step, PLOT.height / Math.max(...used.values()))
    return slots.map(([column, height]): Point => [PLOT.line + column * step, PLOT.base[g] - 4 - height * rise])
  })
  const leaves = groups.map((cells) => cells.map(() => SCORE + 0.2 + 1.1 * random()))

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`
  const tint = [COLOR.dim, COLOR.ink]
  const TITLES: Bilingual[] = [
    { en: 'Normal cells', ko: '정상 세포' },
    { en: 'Cells missing one gene', ko: '유전자 하나가 없는 세포' },
  ]
  const ONE: Bilingual[] = [
    { en: 'Normal cell', ko: '정상 세포' },
    { en: 'Cell missing one gene', ko: '유전자 하나가 없는 세포' },
  ]

  function map(time: number): string {
    const start = [FIRST, SECOND]
    let out = atlas.map((cells) => dots(cells, 2.4, COLOR.dim, 'opacity="0.5"')).join('')
    // Every new cell of the two groups, then those beyond the limit in pink.
    const flagged = phase(time, FLAG, FLAG + 0.6)
    groups.forEach((cells, g) => {
      const shown = phase(time, MANY + 0.7 * g, MANY + 0.7 * g + 0.6)
      if (shown <= 0) return
      const low = cells.filter((c) => !above(c)).map((c) => c.at)
      const high = cells.filter(above).map((c) => c.at)
      out += fade(shown, dots(low, PLOT.r, tint[g]) + (flagged < 1 ? dots(high, PLOT.r, tint[g]) : '') + fade(flagged, dots(high, PLOT.r, COLOR.pink)))
    })
    const single = 1 - phase(time, MANY - 0.4, MANY + 0.1)
    if (single > 0)
      out += fade(
        single,
        example
          .map((cell, g) => {
            const near = phase(time, start[g], start[g] + 0.4)
            const reach = phase(time, start[g] + 0.4, start[g] + 1.2)
            const links = cell.p
              .map((p, t) =>
                line(
                  `M${n1(cell.at[0])} ${n1(cell.at[1])}L${n1(mix(cell.at[0], CENTERS[t][0], reach))} ${n1(mix(cell.at[1], CENTERS[t][1], reach))}`,
                  COLOR.ink, 0.6 + 4 * p, `opacity="${(0.2 + 0.5 * p).toFixed(2)}"`
                )
              )
              .join('')
            const quiet = g === 0 ? 1 - phase(time, SECOND - 0.3, SECOND + 0.1) : 1 - phase(time, NAMED - 0.3, NAMED + 0.1)
            return fade(
              near,
              fade(quiet, reach > 0 ? links : '') +
                `<circle cx="${n1(cell.at[0])}" cy="${n1(cell.at[1])}" r="5" fill="${tint[g]}" stroke="${COLOR.bg}" stroke-width="1.4"/>`
            )
          })
          .join('')
      )
    TYPES.forEach((t, i) => {
      out += label(NAMES[i][0], NAMES[i][1], t.map, { anchor: 'middle', color: COLOR.ink, extra: HALO })
    })
    return out + label(16, 20, { en: 'Map of neurons (closer: more alike)', ko: '신경세포 지도 (가까울수록 비슷한 세포)' })
  }

  /** The probabilities of the two example cells. */
  function bars(time: number): string {
    const shown = 1 - phase(time, MANY - 0.4, MANY + 0.1)
    if (shown <= 0) return ''
    const named = phase(time, NAMED, NAMED + 0.5)
    let out = fade(phase(time, FIRST, FIRST + 0.4), label(PANEL.left, 20, { en: 'Probability of each type', ko: '각 종류일 확률' }))
    example.forEach((cell, g) => {
      const start = [FIRST, SECOND][g]
      const top = BLOCK[g]
      const grow = phase(time, start + 0.6, start + 1.4)
      const width = BAR.right - BAR.left
      // Whole percentages that add up to 100.
      const percent = cell.p.map((p) => Math.round(100 * p))
      percent[0] = 100 - percent[1] - percent[2]
      const rows = cell.p
        .map((p, t) => {
          const y = top + 12 + t * BAR.row
          return (
            label(PANEL.left + 4, y + 9, TYPES[t].bar, { color: COLOR.ink }) +
            area(box(BAR.left, y, width, BAR.h), COLOR.faint, 'fill-opacity="0.6"') +
            (grow > 0 ? area(box(BAR.left, y, Math.max(0.6, width * p * grow), BAR.h), tint[g]) : '') +
            fade(grow, label(PANEL.right, y + 9, `${percent[t]}%`, { anchor: 'end' }))
          )
        })
        .join('')
      out += fade(
        phase(time, start, start + 0.4),
        `<circle cx="${PANEL.left + 5}" cy="${top - 4}" r="4.5" fill="${tint[g]}"/>` +
          label(PANEL.left + 16, top, ONE[g], { color: COLOR.ink }) +
          fade(1 - 0.65 * named, rows) +
          fade(named, label(PANEL.left, top + 80, { en: 'Named: neuron to spinal cord', ko: '붙은 이름: 척수로 뻗는 세포' }, { color: COLOR.ink }))
      )
    })
    return fade(shown, out)
  }

  function scores(time: number): string {
    const shown = phase(time, MANY, MANY + 0.5)
    if (shown <= 0) return ''
    const ready = phase(time, SCORE - 0.4, SCORE + 0.1)
    const flagged = phase(time, FLAG, FLAG + 0.6)
    const limitShown = phase(time, FLAG - 1.4, FLAG - 0.8)
    let out = fade(ready, label(PANEL.left, 20, { en: 'How unlike normal cells', ko: '정상 세포와 다른 정도' }))
    groups.forEach((cells, g) => {
      out += fade(
        phase(time, MANY + 0.7 * g, MANY + 0.7 * g + 0.5),
        `<circle cx="${PANEL.left + 4}" cy="${PLOT.base[g] - 80}" r="3.4" fill="${tint[g]}"/>` +
          label(PANEL.left + 14, PLOT.base[g] - 76, TITLES[g], { color: COLOR.ink })
      )
      out += fade(ready, line(`M${PANEL.left} ${PLOT.base[g]}H${PANEL.right}`, COLOR.dim))
      const low: Point[] = []
      const high: Point[] = []
      cells.forEach((c, i) => {
        const go = phase(time, leaves[g][i], leaves[g][i] + 1)
        if (go <= 0) return
        const at: Point = [mix(c.at[0], places[g][i][0], go), mix(c.at[1], places[g][i][1], go)]
        ;(above(c) ? high : low).push(at)
      })
      out += dots(low, PLOT.r, tint[g]) + (flagged < 1 ? dots(high, PLOT.r, tint[g]) : '') + fade(flagged, dots(high, PLOT.r, COLOR.pink))
    })
    out += fade(
      limitShown,
      line(`M${PLOT.line} 76V${PLOT.base[0]}M${PLOT.line} 174V${PLOT.base[1]}`, COLOR.soft, 1.1, 'stroke-dasharray="3 3"')
    )
    out += fade(
      ready,
      label(PANEL.left, PLOT.base[1] + 17, { en: 'Similar', ko: '비슷함' }) +
        label(PANEL.right, PLOT.base[1] + 17, { en: 'Different', ko: '다름' }, { anchor: 'end' })
    )
    out += fade(
      flagged,
      dots([[PANEL.left + 4, 280]], 3.4, COLOR.pink) +
        label(PANEL.left + 14, 284, { en: 'Beyond 90% of normal cells', ko: '정상 세포 90%의 범위 밖' })
    )
    return fade(shown, out)
  }

  return {
    seconds: END,
    draw: (time) => map(time) + bars(time) + scores(time),
    caption(time) {
      if (time < FIRST) return { en: 'A map of known neurons, grouped by where they reach', ko: '어디로 뻗는지 이미 아는 신경세포들의 지도' }
      if (time < SECOND) return { en: 'A normal cell that clearly matches one type', ko: '척수로 뻗는 종류가 분명한 정상 세포' }
      if (time < NAMED) return { en: 'A cell missing one gene that matches more than one type', ko: '유전자 하나가 없어서 두 종류 이상과 비슷해진 세포' }
      if (time < MANY) return { en: 'The same name for both cells, although one has changed', ko: '달라진 세포에도 똑같이 붙는 이름' }
      if (time < SCORE) return { en: 'Many cells with the same name and no new group on the map', ko: '모두 같은 이름이 붙고 새로운 무리를 이루지 않는 세포들' }
      if (time < FLAG) return { en: 'AnnQ: a score from the probabilities of each cell', ko: 'AnnQ: 세포마다 확률로 계산한 점수' }
      return { en: 'Many high scores in cells missing one gene', ko: '유전자 하나가 없는 세포에서 많이 나온 높은 점수' }
    },
  }
}
