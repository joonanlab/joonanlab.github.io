/**
 * Gene activity and common DNA differences in the developing prefrontal cortex, after BrainVar
 * (Werling et al., 2020), Cell Reports.
 *
 * First, 48 synthetic genes are measured in 167 brains between 10 weeks after conception and 20
 * years of age. The activity is smoothed over age and the genes are split into three groups by the
 * shape of their curves (k-means here, a mixture of curves in the paper). The shares of rising,
 * falling and steady genes are those of the paper (29%, 22% and 49%).
 *
 * Then 150 pairs of a gene and a DNA letter are simulated in 112 brains from before birth and 60
 * from after birth, the sample sizes of the paper. Each pair is tested by linear regression before
 * birth, after birth and in all brains, and is sorted by the rule of the paper: false discovery
 * rate, nominal p-value in the other period and a z-test between the two slopes. The clearest gene
 * of each class is drawn. The effects are larger than most effects in the paper, so that single
 * genes can be read by eye. The DNA sequence and the amounts of RNA are schematic.
 */
import {
  COLOR, area, arrow, box, clamp, dots, label, line, mean, mix, n1, normal, phase, phaseInOut, phaseOut, placeMotif, range,
  shuffle, type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_BRAIN_ADULT, MOTIF_BRAIN_FETAL, MOTIF_BRAIN_LATE } from './motifs/brain'

const DEFS = MOTIF_BRAIN_FETAL + MOTIF_BRAIN_LATE + MOTIF_BRAIN_ADULT

/** Ages on the time axis run from 10 weeks after conception (0) over birth to 20 years (1). */
const BIRTH = 0.5
const TURN = { from: 0.16, to: 0.625 }
const AGED = [103, 64]
const GRID = 41
const GROUPS: Array<{ name: Bilingual; genes: number }> = [
  { name: { en: 'Falling', ko: '감소' }, genes: 11 },
  { name: { en: 'Little change', ko: '큰 변화 없음' }, genes: 23 },
  { name: { en: 'Rising', ko: '증가' }, genes: 14 },
]
const GENES = 48
const BARS = { left: 156, step: 6.46, base: 196, height: 142 }
const AXIS = { left: 24, right: 456, y: 250 }

const BRAINS = [112, 60]
const PAIRS = 150
const NOISE = 0.8
/** Effect of one G before and after birth, and the number of simulated pairs with it. */
const EFFECTS = [
  { before: 0.85, after: 0.85, pairs: 40 },
  { before: 1, after: 0, pairs: 25 },
  { before: 0, after: 1, pairs: 20 },
]
const FDR = 0.05
const LETTERS = ['AA', 'AG', 'GG']
/** DNA around the letter that differs, and the RNA drawn for each pair of letters. */
const SEQUENCE = ['TCCA', 'GTTC']
const COPIES = [2, 5, 8]
const PERSON_Y = [84, 164, 244]

/** Panels of the plots: large for the first gene, then one row for each class. */
const LARGE = { x: [[46, 236], [270, 460]], y: [58, 232] }
const SMALL = { x: [[160, 306], [320, 466]], y: [[42, 110], [124, 192], [206, 274]] }
/** Class of the gene that is shown first. */
const FIRST = 1

/** Start times in seconds. */
const GROW = [1.2, 7]
const SORT = 7.4
const DNA = 10.6
const RNA = 12.6
const PLOT = 16.4
const LATER = 19.4
const ROWS = 23
const END = 27.5

type Point = [number, number]

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

/** Upper tail of the normal distribution, two-sided (Abramowitz and Stegun 26.2.17). */
function pValue(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z))
  const tail = t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
  return clamp((2 * Math.exp((-z * z) / 2) * tail) / Math.sqrt(2 * Math.PI))
}

interface Fit {
  slope: number
  error: number
  middle: Point
  p: number
}

function regress(points: Point[]): Fit {
  const [mx, my] = [mean(points.map((d) => d[0])), mean(points.map((d) => d[1]))]
  const sxx = points.reduce((sum, [x]) => sum + (x - mx) ** 2, 0)
  const slope = points.reduce((sum, [x, y]) => sum + (x - mx) * (y - my), 0) / sxx
  const rest = points.reduce((sum, [x, y]) => sum + (y - my - slope * (x - mx)) ** 2, 0)
  const error = Math.sqrt(rest / (points.length - 2) / sxx)
  return { slope, error, middle: [mx, my], p: pValue(slope / error) }
}

/** Benjamini-Hochberg: true for the p-values below the false discovery rate. */
function discoveries(p: number[]): boolean[] {
  const sorted = [...p].sort((a, b) => a - b)
  const last = sorted.reduce((best, v, i) => (v <= (FDR * (i + 1)) / p.length ? v : best), -1)
  return p.map((v) => v <= last)
}

/** Activity of every gene over age, smoothed over the brains, and the three groups of genes. */
function trajectories(random: Random) {
  const ages = AGED.flatMap((n, k) => range(n).map(() => (k + random()) / 2))
  const curves = GROUPS.flatMap(({ genes }, g) =>
    range(genes).map(() => {
      const start = [0.62 + 0.3 * random(), 0.25 + 0.55 * random(), 0.16 + 0.26 * random()][g]
      const change = [-0.3 - 0.2 * random(), 0.04 * (random() - 0.5), 0.3 + 0.24 * random()][g]
      const centre = mix(0.34, 0.46, random())
      const values = ages.map((u) => start + change / (1 + Math.exp((centre - u) / 0.055)) + 0.05 * normal(random))
      return range(GRID).map((k) => {
        const w = ages.map((u) => Math.exp(-0.5 * ((u - k / (GRID - 1)) / 0.045) ** 2))
        return clamp(w.reduce((sum, v, i) => sum + v * values[i], 0) / w.reduce((a, b) => a + b, 0), 0.03, 1)
      })
    })
  )
  // k-means on the shape of the curves, started from the largest fall, no change and the largest rise.
  const change = curves.map((c) => c[GRID - 1] - c[0])
  const shapes = curves.map((c) => c.map((v) => v - mean(c)))
  const at = (v: number) => shapes[change.indexOf(v)]
  let centres = [at(Math.min(...change)), range(GRID).map(() => 0), at(Math.max(...change))]
  let group: number[] = []
  for (let round = 0; round < 10; round++) {
    group = shapes.map((s) => {
      const far = centres.map((c) => s.reduce((sum, v, k) => sum + (v - c[k]) ** 2, 0))
      return far.indexOf(Math.min(...far))
    })
    centres = centres.map((c, g) => {
      const own = shapes.filter((_, i) => group[i] === g)
      return own.length ? c.map((_, k) => mean(own.map((s) => s[k]))) : c
    })
  }
  const order = range(curves.length).sort((a, b) => group[a] - group[b] || change[a] - change[b])
  return { curves, group, order }
}

interface Pair {
  /** Letters (number of G) and activity in the brains from before and after birth. */
  periods: Point[][]
  fits: Fit[]
}

/** One gene with a constant effect, one with an effect mostly before and one mostly after birth. */
function associations(random: Random): Pair[] {
  const pairs = range(PAIRS).map((i): Pair => {
    let k = i
    const effect = EFFECTS.find((e) => (k -= e.pairs) < 0)
    const share = 0.42 + 0.16 * random()
    const periods = BRAINS.map((n, period) => {
      const slope = effect ? (period ? effect.after : effect.before) : 0
      return range(n).map((): Point => {
        const g = (random() < share ? 1 : 0) + (random() < share ? 1 : 0)
        return [g, slope * (g - 1) + NOISE * clamp(normal(random), -2.4, 2.4)]
      })
    })
    return { periods, fits: [...periods, periods.flat()].map(regress) }
  })
  const found = range(3).map((k) => discoveries(pairs.map((d) => d.fits[k].p)))
  const z = pairs.map(({ fits: [a, b] }) => (a.slope - b.slope) / Math.hypot(a.error, b.error))
  const differs = discoveries(z.map(pValue))
  const classes = [
    (i: number) => found[2][i] && pairs[i].fits[0].p <= 0.05 && pairs[i].fits[1].p <= 0.05 && pairs[i].fits[0].slope * pairs[i].fits[1].slope > 0,
    (i: number) => found[0][i] && pairs[i].fits[1].p > 0.05 && differs[i],
    (i: number) => found[1][i] && pairs[i].fits[0].p > 0.05 && differs[i],
  ]
  // The clearest gene: equal slopes for a constant effect, otherwise the largest difference.
  const score = [(i: number) => Math.abs(z[i]), (i: number) => -z[i], (i: number) => z[i]]
  return classes.map((inClass, c) => {
    const own = range(PAIRS).filter((i) => inClass(i) && pairs[i].fits[2].slope > 0)
    return pairs[own.reduce((best, i) => (score[c](i) < score[c](best) ? i : best))]
  })
}

/** Side view of a brain that faces left, cross-fading across real developmental brain motifs with a PFC highlight. */
function brain(x: number, y: number, scale: number, folds: number): string {
  const w = 180 * scale
  const fetal = 1 - phase(folds, 0.08, 0.52)
  const late = phase(folds, 0.08, 0.48) * (1 - phase(folds, 0.54, 0.94))
  const adult = phase(folds, 0.54, 0.94)
  const pfc = 'M-76 2C-78 -22 -60 -46 -36 -54C-31 -38 -33 -18 -40 -2C-54 6 -66 8 -76 2Z'
  return (
    placeMotif('m-brain-fetal', x, y, w / 382, { opacity: fetal }) +
    placeMotif('m-brain-late', x, y, w / 215.6, { opacity: late }) +
    placeMotif('m-brain-adult', x, y, w / 382.8, { opacity: adult }) +
    `<g transform="translate(${n1(x)} ${n1(y)}) scale(${scale.toFixed(3)})">` +
    area(pfc, COLOR.pink, 'fill-opacity="0.58"') +
    '</g>'
  )
}

export function create(random: Random): Scene {
  const { curves, group, order } = trajectories(random)
  const mixed = shuffle(range(GENES), random)
  const place = range(GENES).map((gene) => ({ from: mixed.indexOf(gene), to: order.indexOf(gene) }))
  const wait = place.map(() => 0.4 * random())

  const examples = associations(random).map(({ periods, fits }) => {
    const all = periods.flat().map((d) => d[1])
    const [low, high] = [Math.min(...all), Math.max(...all)]
    return {
      points: periods.map((points) => points.map(([g, v]) => ({ x: (g + 0.5 + 0.56 * (random() - 0.5)) / 3, y: (v - low) / (high - low) }))),
      lines: periods.map((_, k) => {
        const { slope, middle, p } = fits[k]
        const at = (g: number): Point => [(g + 0.5) / 3, (middle[1] + slope * (g - middle[0]) - low) / (high - low)]
        return { ends: [at(0), at(2)], seen: p <= 0.05 }
      }),
    }
  })

  const ageAt = (time: number) => phase(time, GROW[0], GROW[1]) * 0.6 + 0.4 * clamp((time - GROW[0]) / (GROW[1] - GROW[0]))

  /** The brain grows from 10 weeks after conception to 20 years, and each gene is one bar. */
  function growth(time: number): string {
    const shown = 1 - phaseInOut(time, DNA - 0.5, DNA + 0.15)
    if (shown <= 0) return ''
    const age = ageAt(time)
    const sorted = (gene: number) => phaseInOut(time, SORT + wait[gene], SORT + wait[gene] + 1)
    const fill = ['', '', '', '']
    let marks = ''
    let lost = ''
    curves.forEach((curve, gene) => {
      const k = Math.min(GRID - 2, Math.floor(age * (GRID - 1)))
      const now = mix(curve[k], curve[k + 1], age * (GRID - 1) - k)
      const x = BARS.left + BARS.step * mix(place[gene].from, place[gene].to, sorted(gene))
      const h = BARS.height * now
      const before = BARS.height * curve[0]
      const bar = box(x, BARS.base - h, BARS.step - 1.7, h)
      const moved = Math.abs(now - curve[0]) > 0.1 && group[gene] !== 1
      fill[moved ? group[gene] : 1] += bar
      if (!moved) return
      if (h < before) lost += box(x, BARS.base - before, BARS.step - 1.7, before - h)
      else marks += `M${n1(x)} ${n1(BARS.base - before)}h${n1(BARS.step - 1.7)}`
    })
    const named = phaseOut(time, SORT + 1.2, SORT + 1.7)
    const X = (u: number) => mix(AXIS.left, AXIS.right, u)
    const tick = (u: number, text: Bilingual, up: boolean, anchor: 'start' | 'middle' | 'end' = 'middle') =>
      line(`M${n1(X(u))} ${AXIS.y - 5}v10`, COLOR.soft) + label(X(u), AXIS.y + (up ? -11 : 20), text, { anchor, role: 'meta' })
    const turning = phaseOut(time, GROW[0] + 1.2, GROW[0] + 1.8)
    let first = 0
    const names = GROUPS.map(({ name }, g) => {
      const n = group.filter((v) => v === g).length
      const [a, b] = [BARS.left + BARS.step * first, BARS.left + BARS.step * (first + n) - 1.7]
      first += n
      const color = [COLOR.ink, COLOR.soft, COLOR.pink][g]
      return line(`M${n1(a + 1)} ${BARS.base + 5}H${n1(b - 1)}`, color, 1.4) + label((a + b) / 2, BARS.base + 21, name, { anchor: 'middle', color })
    }).join('')
    return fade(
      shown,
      brain(75, 112, mix(0.22, 0.68, age ** 0.8), phase(age, 0.2, 0.72)) +
        label(75, 190, { en: 'Prefrontal cortex', ko: '전전두엽' }, { anchor: 'middle', color: COLOR.pink, role: 'head' }) +
        label(BARS.left, 26, { en: 'Each bar: one gene', ko: '막대 하나: 유전자 하나' }, { role: 'meta' }) +
        label(466, 26, { en: 'Taller: more active', ko: '높을수록 활발' }, { anchor: 'end', role: 'meta' }) +
        area(lost, 'none', `stroke="${COLOR.dim}" stroke-width="0.7"`) +
        area(fill[1], COLOR.dim) +
        area(fill[0], COLOR.ink) +
        area(fill[2], COLOR.pink) +
        line(marks, COLOR.bg, 1.6) +
        fade(named, names) +
        fade(
          turning,
          area(box(X(TURN.from), AXIS.y - 5, X(TURN.to) - X(TURN.from), 10), COLOR.pink, 'opacity="0.35"') +
            tick(TURN.from, { en: '19 weeks', ko: '19주' }, true) +
            tick(TURN.to, { en: '6 months', ko: '6개월' }, true)
        ) +
        line(`M${AXIS.left} ${AXIS.y}H${AXIS.right}`, COLOR.soft) +
        tick(0, { en: '10 weeks after conception', ko: '수정 후 10주' }, false, 'start') +
        tick(BIRTH, { en: 'Birth', ko: '출생' }, false) +
        tick(1, { en: '20 years', ko: '20세' }, false, 'end') +
        `<circle cx="${n1(X(age))}" cy="${AXIS.y}" r="5" fill="${COLOR.ink}"/>`
    )
  }

  /** Three people who differ in one letter near the gene, and the RNA made from it. */
  function letters(time: number): string {
    const shown = phaseInOut(time, DNA - 0.25, DNA + 0.35) * (1 - phaseInOut(time, PLOT - 0.45, PLOT + 0.15))
    if (shown <= 0) return ''
    const lit = phaseOut(time, DNA + 1, DNA + 1.5)
    const step = 14.4
    const left = 78
    const big = 'style="font-size:15px"'
    const people = PERSON_Y.map((y, g) => {
      const seen = phaseOut(time, DNA + 0.25 * g, DNA + 0.25 * g + 0.5)
      const copies = [0, 1].map((copy) => {
        const base = copy < 2 - g ? 'A' : 'G'
        const at = y - 12 + 25 * copy
        const text = SEQUENCE[0] + base + SEQUENCE[1]
        const own = left + 4 * step
        return (
          line(`M${left - 3} ${at + 8}H${n1(left + 9 * step + 1)}`, COLOR.dim) +
          fade(lit, area(box(own - 0.5, at - 11, step + 1, 17), base === 'G' ? COLOR.pink : COLOR.soft)) +
          text
            .split('')
            .map((letter, i) => {
              const x = left + (i + 0.5) * step
              if (i !== 4) return label(x, at + 3, letter, { anchor: 'middle', color: COLOR.soft, extra: big })
              return label(x, at + 3, letter, { anchor: 'middle', color: lit > 0.5 ? COLOR.bg : COLOR.soft, extra: big })
            })
            .join('')
        )
      })
      // RNA leaves the gene one copy at a time.
      const rna = range(COPIES[g]).map((i) => {
        const start = RNA + 0.28 * i
        const t = phaseOut(time, start, start + 0.7)
        // The far places fill first, so that no copy passes over another one.
        const row = Math.floor(i / 4)
        const column = Math.min(4, COPIES[g] - 4 * row) - 1 - (i % 4)
        const [x, at] = [mix(222, 262 + 52 * column, t), mix(y, y - 13 + 26 * row, t)]
        return fade(phase(time, start, start + 0.25), line(`M${n1(x)} ${n1(at)}q4.500 -9 9 0t9 0t9 0t9 0`, COLOR.ink, 2))
      })
      return fade(
        seen,
        brain(38, y - 6, 0.25, 1) +
          label(38, y + 27, LETTERS[g], { anchor: 'middle', color: COLOR.ink, role: 'head' }) +
          copies.join('') +
          fade(phaseOut(time, RNA - 0.4, RNA), line(arrow([218, y], [246, y], 5), COLOR.soft, 1.4)) +
          rna.join('')
      )
    })
    return fade(
      shown,
      label(left - 3, 36, { en: 'DNA near a gene (two copies)', ko: '유전자 근처의 DNA (두 벌)' }, { color: COLOR.ink, role: 'head' }) +
        fade(phaseOut(time, RNA - 0.4, RNA), label(466, 36, { en: 'RNA from the gene', ko: '유전자에서 나온 RNA' }, { anchor: 'end', color: COLOR.ink, role: 'head' })) +
        people.join('')
    )
  }

  /** Activity against the letters in the brains of one period. */
  function panel(c: number, period: number, x: number[], y: number[], drawn: number, fitted: number): string {
    const { points, lines } = examples[c]
    const at = ({ x: u, y: v }: { x: number; y: number }): Point => [mix(x[0], x[1], u), mix(y[1] - 4, y[0] + 4, v)]
    const size = mix(1.6, 2.5, clamp((y[1] - y[0] - 68) / 106))
    const { ends, seen } = lines[period]
    const [a, b] = ends.map(([u, v]) => at({ x: u, y: v }))
    const tip = [mix(a[0], b[0], fitted), mix(a[1], b[1], fitted)]
    const own = points[period]
    return (
      `<rect x="${n1(x[0])}" y="${n1(y[0])}" width="${n1(x[1] - x[0])}" height="${n1(y[1] - y[0])}" rx="3" fill="${COLOR.faint}" fill-opacity="0.14"/>` +
      line(`M${n1(x[0])} ${n1(y[1])}H${n1(x[1])}`, COLOR.dim) +
      dots(own.filter((d) => d.x <= drawn).map(at), size, COLOR.soft, 'opacity="0.8"') +
      (fitted > 0
        ? line(`M${n1(a[0])} ${n1(a[1])}L${n1(tip[0])} ${n1(tip[1])}`, COLOR.bg, 6) +
          line(`M${n1(a[0])} ${n1(a[1])}L${n1(tip[0])} ${n1(tip[1])}`, seen ? COLOR.pink : COLOR.ink, seen ? 3 : 1.6, seen ? '' : 'stroke-dasharray="4 4"')
        : '')
    )
  }

  const ROW_NAMES: Bilingual[][] = [
    [{ en: 'Differs by letter', ko: '출생 전과 후 모두' }, { en: 'before and after', ko: '글자에 따라 차이' }],
    [{ en: 'Differs by letter', ko: '주로 출생 전에' }, { en: 'mostly before birth', ko: '글자에 따라 차이' }],
    [{ en: 'Differs by letter', ko: '주로 출생 후에' }, { en: 'mostly after birth', ko: '글자에 따라 차이' }],
  ]

  function plots(time: number): string {
    const shown = phaseInOut(time, PLOT - 0.2, PLOT + 0.4)
    if (shown <= 0) return ''
    const move = phaseInOut(time, ROWS, ROWS + 1)
    const spot = (from: number[], to: number[]) => from.map((v, i) => mix(v, to[i], move))
    const x = [0, 1].map((period) => spot(LARGE.x[period], SMALL.x[period]))
    const known = [phaseOut(time, PLOT, PLOT + 0.5), phaseOut(time, LATER, LATER + 0.5)]
    const heads: Bilingual[] = [{ en: 'Before birth', ko: '출생 전' }, { en: 'After birth', ko: '출생 후' }]
    let out = ''
    heads.forEach((head, period) => {
      const start = period ? LATER : PLOT
      const middle = mean(x[period])
      out += fade(
        known[period],
        label(middle, mix(40, 28, move), head, { anchor: 'middle', color: COLOR.ink, role: 'head' }) +
          LETTERS.map((text, g) => label(mix(x[period][0], x[period][1], (g + 0.5) / 3), mix(LARGE.y[1] + 18, 291, move), text, { anchor: 'middle', color: COLOR.ink, role: 'meta' })).join('') +
          panel(FIRST, period, x[period], spot(LARGE.y, SMALL.y[FIRST]), clamp((time - start - 0.3) / 1.4), phaseOut(time, start + 1.8, start + 2.4))
      )
    })
    const rows = ROW_NAMES.map((name, c) => {
      const start = ROWS + (c === FIRST ? 0.6 : c ? 1.9 : 1)
      const y = SMALL.y[c]
      const text = name.map((part, i) => label(14, mean(y) - 3 + 17 * i, part, { color: COLOR.ink })).join('')
      const fitted = phaseOut(time, start + 0.5, start + 1)
      return fade(phaseOut(time, start, start + 0.5), text + (c === FIRST ? '' : [0, 1].map((k) => panel(c, k, SMALL.x[k], y, 1, fitted)).join('')))
    })
    const guide = 1 - phaseOut(time, ROWS, ROWS + 0.4)
    const small = phaseOut(time, ROWS + 0.6, ROWS + 1.1)
    const dot: Bilingual = { en: 'Each dot: one brain', ko: '점 하나: 뇌 하나' }
    const activity: Bilingual = { en: 'Gene activity ↑', ko: '유전자 활동 ↑' }
    const dna: Bilingual = { en: 'DNA letters →', ko: 'DNA 글자 →' }
    return fade(
      shown,
      out +
        rows.join('') +
        fade(guide, label(14, 20, activity, { role: 'meta' }) + label(LARGE.x[0][0], 284, dot, { role: 'meta' }) + label(466, 284, { en: 'DNA letters in each brain', ko: '뇌마다 다른 DNA 글자' }, { anchor: 'end', role: 'meta' })) +
        fade(small, label(14, 15, dot, { role: 'meta' }) + label(14, 32, activity, { role: 'meta' }) + label(14, 291, dna, { role: 'meta' }))
    )
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') + growth(time) + letters(time) + plots(time),
    caption(time) {
      if (time < GROW[0] + 1.6) return { en: 'Gene activity in the prefrontal cortex as the brain grows', ko: '뇌가 자라는 동안 전전두엽의 유전자 활동' }
      if (time < DNA - 0.3) return { en: 'Over half of the genes become more or less active around birth', ko: '출생 무렵 활동이 늘거나 줄어드는 절반 넘는 유전자' }
      if (time < RNA - 0.4) return { en: 'One letter of the DNA near a gene differs between people', ko: '유전자 근처에서 사람마다 다른 DNA 한 글자' }
      if (time < PLOT - 0.2) return { en: 'More copies of G, more RNA: a more active gene', ko: 'G가 많을수록 RNA가 많은, 더 활발한 유전자' }
      if (time < LATER) return { en: 'Before birth: this gene is more active in brains with more G', ko: '출생 전: G가 많은 뇌에서 더 활발한 유전자' }
      if (time < ROWS + 0.6) return { en: 'After birth: the same gene no longer differs by letter', ko: '출생 후: 같은 유전자에서 사라진 글자별 차이' }
      return { en: 'The time when a DNA letter makes a difference varies by gene', ko: '유전자마다 다른, 글자에 따른 차이가 나타나는 시기' }
    },
  }
}
