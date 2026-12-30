/**
 * Gene activity and common DNA differences in the developing prefrontal cortex, after BrainVar
 * (Werling et al., 2020), Cell Reports.
 *
 * 1. Developmental transcriptome shift: 48 representative synthetic genes are profiled across 167
 *    brains spanning 6 weeks post-conception to 20 years (reflecting 176 BrainVar brains and
 *    23,782 measured genes). Over 12,000 genes shift around the perinatal window (19 pcw to 6 mo),
 *    sorting by curve shape (k-means) into Falling (22%), Steady (49%), and Rising (29%).
 * 2. cis-eQTL mechanism: common single-letter DNA differences near a gene (AA, AG, GG) modulate
 *    RNA transcript output; 8,421 of 23,782 genes show significant eQTL effects in BrainVar.
 * 3. Developmental timing of one eQTL: 150 gene-SNP pairs are simulated across 112 prenatal and
 *    60 postnatal brains and tested via OLS regression, Benjamini-Hochberg FDR, and a z-test
 *    between slopes. A prenatal-predominant gene is examined before birth (strong slope) and after
 *    birth (flat slope), then morphs into the 3-class timing grid.
 * 4. Timing classes & zero direction flips: all 8,421 eQTL genes divide into both periods (35%),
 *    mostly prenatal (20%), mostly postnatal (14%), and leaning/unsorted (31%). Plotting prenatal
 *    vs postnatal slopes shows zero opposite-direction reversals across birth.
 * 5. Trait overlap & study scope: some eQTL loci overlap GWAS signals for schizophrenia or
 *    educational attainment (candidate clues, not causal proof), while bulk cell-type mixture and
 *    fewer postnatal samples (60 vs 112) bound detection of age-dependent effects.
 */
import {
  COLOR, HALO, area, arrow, box, clamp, dots, label, line, mean, mix, n1, normal, phase, phaseInOut,
  phaseOut, placeMotif, range, shuffle, type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_BRAIN_ADULT, MOTIF_BRAIN_FETAL, MOTIF_BRAIN_LATE } from './motifs/brain'

const MONO = 'font-family:var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)'

const DEFS =
  MOTIF_BRAIN_FETAL +
  MOTIF_BRAIN_LATE +
  MOTIF_BRAIN_ADULT +
  `<pattern id="brainvar-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
  `<line x1="0" y1="0" x2="0" y2="6" stroke="${COLOR.faint}" stroke-width="1.2" opacity="0.65"/>` +
  `</pattern>`

/** Ages on the timeline run from 6 pcw (0) across birth (0.5) to 20 years (1). */
const BIRTH = 0.5
const TURN = { from: 0.2, to: 0.62 }
const AGED = [103, 64]
const GRID = 41
const GROUPS: Array<{ name: Bilingual; share: string; genes: number }> = [
  { name: { en: 'Fall 22%', ko: '감소 22%' }, share: '22%', genes: 11 },
  { name: { en: 'Steady 49%', ko: '유지 49%' }, share: '49%', genes: 23 },
  { name: { en: 'Rise 29%', ko: '증가 29%' }, share: '29%', genes: 14 },
]
const GENES = 48
const BARS = { left: 168, step: 6.0, base: 194, height: 110 }
const AXIS = { left: 24, right: 456, y: 258 }

const BRAINS = [112, 60]
const PAIRS = 150
const NOISE = 0.8
/** Effect of one G copy before and after birth, and the number of simulated pairs with it. */
const EFFECTS = [
  { before: 0.85, after: 0.85, pairs: 42 },
  { before: 1.0, after: 0, pairs: 26 },
  { before: 0, after: 1.0, pairs: 20 },
  { before: 0.55, after: 0.2, pairs: 18 },
  { before: 0.2, after: 0.55, pairs: 14 },
]
const FDR = 0.05
const LETTERS = ['AA', 'AG', 'GG']
const SEQUENCE = ['TCCA', 'GTTC']
const COPIES = [2, 5, 8]
const PERSON_Y = [90, 162, 234]

/** Plot frames: large two-panel Act 3 view morphing into Row 1 of the compact left column. */
const LARGE = { x: [[44, 234], [272, 462]], y: [60, 234] }
const SMALL = { x: [[102, 182], [192, 272]], y: [[48, 102], [110, 164], [172, 226]] }
/** Index of the prenatal-predominant class showcased first in Act 3. */
const FIRST = 1

/** Timeline in seconds (~42.0s = 1.53x of original 27.5s). */
const GROW = [1.0, 6.8]
const SORT = 7.2
const DNA = 11.4
const RNA = 13.6
const PLOT = 19.0
const LATER = 22.8
const ROWS = 26.8
const QUAD = 30.2
const SCOPE = 35.4
const LIMITS = 38.4
const END = 42.0

type Point = [number, number]

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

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

/** Benjamini-Hochberg: true for p-values below the false discovery rate. */
function discoveries(p: number[]): boolean[] {
  const sorted = [...p].sort((a, b) => a - b)
  const last = sorted.reduce((best, v, i) => (v <= (FDR * (i + 1)) / p.length ? v : best), -1)
  return p.map((v) => v <= last)
}

/** Activity of every gene over age, smoothed over brains, and clustered into three trajectory groups. */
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
        return clamp(w.reduce((sum, v, i) => sum + v * values[i], 0) / w.reduce((a, b) => a + b, 0), 0.04, 1)
      })
    })
  )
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
  periods: Point[][]
  fits: Fit[]
}

interface QuadPoint {
  before: number
  after: number
  kind: 'both' | 'pre' | 'post' | 'lean'
  delay: number
}

/** Simulate 150 gene-SNP pairs, extract clearest examples of the 3 timing classes and slope cloud. */
function associations(random: Random): { examples: Pair[]; quad: QuadPoint[] } {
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
  const score = [(i: number) => Math.abs(z[i]), (i: number) => -z[i], (i: number) => z[i]]
  const examples = classes.map((inClass, c) => {
    const own = range(PAIRS).filter((i) => inClass(i) && pairs[i].fits[2].slope > 0)
    return pairs[own.reduce((best, i) => (score[c](i) < score[c](best) ? i : best))]
  })

  // Slope-vs-slope cloud across all detected eQTLs (symmetric across reference-allele sign, 0 flips).
  const quad: QuadPoint[] = []
  range(PAIRS).forEach((i) => {
    const [a, b] = pairs[i].fits
    const anyFound = found[0][i] || found[1][i] || found[2][i]
    if (!anyFound) return
    const sign = random() < 0.5 ? 1 : -1
    let kind: QuadPoint['kind'] = 'lean'
    let sx = Math.max(0.02, a.slope)
    let sy = Math.max(0.02, b.slope)
    if (classes[0](i)) {
      kind = 'both'
      sx = clamp(a.slope, 0.35, 1.35)
      sy = clamp(b.slope, 0.35, 1.35)
    } else if (classes[1](i)) {
      kind = 'pre'
      sx = clamp(a.slope, 0.45, 1.38)
      sy = clamp(Math.abs(b.slope) * 0.25, 0.01, 0.14)
    } else if (classes[2](i)) {
      kind = 'post'
      sx = clamp(Math.abs(a.slope) * 0.25, 0.01, 0.14)
      sy = clamp(b.slope, 0.45, 1.38)
    } else {
      sx = clamp(Math.max(0.06, a.slope), 0.06, 1.2)
      sy = clamp(Math.max(0.06, b.slope), 0.06, 1.2)
    }
    quad.push({
      before: sign * sx,
      after: sign * sy,
      kind,
      delay: random() * 0.9,
    })
  })

  return { examples, quad }
}

/** Side view of a brain facing left, cross-fading across real developmental motifs with PFC highlight. */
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
  const wait = place.map(() => 0.45 * random())

  const { examples: rawExamples, quad } = associations(random)
  const examples = rawExamples.map(({ periods, fits }) => {
    const all = periods.flat().map((d) => d[1])
    const [low, high] = [Math.min(...all), Math.max(...all)]
    return {
      points: periods.map((points) =>
        points.map(([g, v]) => ({
          x: (g + 0.5 + 0.54 * (random() - 0.5)) / 3,
          y: (v - low) / (high - low),
        }))
      ),
      lines: periods.map((_, k) => {
        const { slope, middle, p } = fits[k]
        const at = (g: number): Point => [
          (g + 0.5) / 3,
          clamp((middle[1] + slope * (g - middle[0]) - low) / (high - low), 0.06, 0.94),
        ]
        return { ends: [at(0), at(2)], seen: p <= 0.05 }
      }),
    }
  })

  const ageAt = (time: number) =>
    phase(time, GROW[0], GROW[1]) * 0.62 + 0.38 * clamp((time - GROW[0]) / (GROW[1] - GROW[0]))

  /** Act 1: Developing prefrontal cortex and perinatal transcriptome shift across 23,782 genes. */
  function growth(time: number): string {
    const shown = phase(time, 0, 0.35) * (1 - phaseInOut(time, DNA - 0.55, DNA + 0.1))
    if (shown <= 0) return ''

    const age = ageAt(time)
    const sorted = (gene: number) => phaseInOut(time, SORT + wait[gene], SORT + wait[gene] + 0.95)
    const fill = ['', '', '']
    let marks = ''
    let lost = ''

    curves.forEach((curve, gene) => {
      const k = Math.min(GRID - 2, Math.floor(age * (GRID - 1)))
      const now = mix(curve[k], curve[k + 1], age * (GRID - 1) - k)
      const x = BARS.left + BARS.step * mix(place[gene].from, place[gene].to, sorted(gene))
      const h = BARS.height * now
      const before = BARS.height * curve[0]
      const w = BARS.step - 1.7
      const bar = box(x, BARS.base - h, w, h)
      const moved = Math.abs(now - curve[0]) > 0.09 && group[gene] !== 1
      fill[moved ? group[gene] : 1] += bar
      if (!moved) return
      if (h < before) lost += box(x, BARS.base - before, w, before - h)
      else marks += `M${n1(x)} ${n1(BARS.base - before)}h${n1(w)}`
    })

    const named = phaseOut(time, SORT + 1.15, SORT + 1.7)
    const turning = phaseOut(time, GROW[0] + 1.4, GROW[0] + 2.1)
    const surgeBadge = phaseOut(time, GROW[0] + 2.4, GROW[0] + 3.0)
    const X = (u: number) => mix(AXIS.left, AXIS.right, u)
    const tick = (u: number, text: Bilingual, up: boolean, anchor: 'start' | 'middle' | 'end' = 'middle', color: string = COLOR.soft) =>
      line(`M${n1(X(u))} ${AXIS.y - 4.5}v9`, color, 1) +
      label(X(u), AXIS.y + (up ? -10 : 19), text, { anchor, role: 'meta', color })

    let first = 0
    const names = GROUPS.map(({ name }, g) => {
      const n = group.filter((v) => v === g).length
      const [a, b] = [BARS.left + BARS.step * first, BARS.left + BARS.step * (first + n) - 1.7]
      first += n
      const color = [COLOR.ink, COLOR.soft, COLOR.pink][g]
      return (
        line(`M${n1(a + 1)} ${BARS.base + 5}H${n1(b - 1)}`, color, 1.5) +
        label((a + b) / 2, BARS.base + 21, name, {
          anchor: 'middle',
          color,
          extra: 'style="font-size:10.5px;font-weight:600"',
        })
      )
    }).join('')

    const stageLabel: Bilingual =
      age < 0.28
        ? { en: 'Prenatal', ko: '출생 전' }
        : age < 0.62
          ? { en: 'Perinatal shift', ko: '출생 무렵 전환' }
          : { en: 'Postnatal', ko: '출생 후' }
    const stageColor = age >= 0.28 && age < 0.62 ? COLOR.pink : COLOR.soft

    return fade(
      shown,
      // Editorial top header
      label(14, 22, { en: 'BrainVar: developing prefrontal cortex', ko: 'BrainVar: 발달하는 전전두엽' }, { color: COLOR.ink, role: 'head' }) +
        label(466, 22, { en: '176 brains, 6 pcw to 20 yr', ko: '뇌 176명, 수정 6주~20세' }, { anchor: 'end', color: COLOR.soft, role: 'meta' }) +
        label(14, 37, { en: 'Paired whole-genome DNA and 23,782 measured genes', ko: '같은 시료의 전장유전체 DNA와 유전자 23,782개 측정' }, { color: COLOR.dim, role: 'meta' }) +
        // Left brain anatomy card
        rbox(14, 48, 134, 178, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(24, 64, stageLabel, { color: stageColor, role: 'meta', extra: 'style="font-weight:600"' }) +
        brain(81, 120, mix(0.24, 0.62, age ** 0.8), phase(age, 0.18, 0.72)) +
        label(81, 187, { en: 'Prefrontal cortex', ko: '전전두엽' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:11px;font-weight:600"' }) +
        rbox(29, 197, 104, 18, 9, COLOR.faint, `fill-opacity="0.24" stroke="${COLOR.dim}" stroke-opacity="0.45" stroke-width="0.85"`) +
        label(81, 209, { en: 'WGS + RNA-seq', ko: '전장유전체 + RNA' }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:9.5px;font-weight:500"' }) +
        // Right gene trajectory card
        rbox(158, 48, 308, 178, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(168, 64, { en: '48 representative genes', ko: '대표 유전자 48개' }, { role: 'meta', color: COLOR.soft }) +
        fade(
          1 - surgeBadge,
          label(456, 64, { en: 'Taller: more RNA', ko: '높을수록 RNA 증가' }, { anchor: 'end', role: 'meta', color: COLOR.dim })
        ) +
        fade(
          surgeBadge,
          label(456, 64, { en: '>12,000 / 23,782 shift', ko: '12,000개 이상 변동' }, { anchor: 'end', role: 'meta', color: COLOR.pink, extra: 'style="font-weight:600"' })
        ) +
        line(`M168 ${BARS.base}H456`, COLOR.dim, 0.9, 'opacity="0.65"') +
        area(lost, 'none', `stroke="${COLOR.dim}" stroke-width="0.7" opacity="0.75"`) +
        area(fill[1], COLOR.dim) +
        area(fill[0], COLOR.ink) +
        area(fill[2], COLOR.pink) +
        line(marks, COLOR.bg, 1.5) +
        fade(named, names) +
        // Bottom developmental timeline
        fade(
          turning,
          rbox(X(TURN.from), AXIS.y - 6, X(TURN.to) - X(TURN.from), 12, 3, COLOR.pink, 'fill-opacity="0.28"') +
            tick(TURN.from, { en: '19 wk', ko: '19주' }, true, 'middle', COLOR.pink) +
            tick(TURN.to, { en: '6 mo', ko: '6개월' }, true, 'middle', COLOR.pink) +
            label((X(TURN.from) + X(TURN.to)) / 2, AXIS.y - 10, { en: 'Largest shift', ko: '최대 변화기' }, {
              anchor: 'middle',
              role: 'meta',
              color: COLOR.pink,
              extra: 'style="font-weight:600"',
            })
        ) +
        line(`M${AXIS.left} ${AXIS.y}H${AXIS.right}`, COLOR.soft, 1) +
        tick(0, { en: '6 pcw', ko: '수정 후 6주' }, false, 'start') +
        tick(BIRTH, { en: 'Birth', ko: '출생' }, false, 'middle', COLOR.ink) +
        tick(1, { en: '20 yr', ko: '20세' }, false, 'end') +
        `<circle cx="${n1(X(age))}" cy="${AXIS.y}" r="8" fill="${COLOR.pink}" fill-opacity="0.2"/>` +
        `<circle cx="${n1(X(age))}" cy="${AXIS.y}" r="4.3" fill="${COLOR.ink}" stroke="${COLOR.bg}" stroke-width="1"/>`
    )
  }

  /** Act 2: Common single-letter DNA differences near a gene and resulting RNA output. */
  function letters(time: number): string {
    const shown = phaseInOut(time, DNA - 0.25, DNA + 0.35) * (1 - phaseInOut(time, PLOT - 0.5, PLOT + 0.1))
    if (shown <= 0) return ''
    const lit = phaseOut(time, DNA + 1.0, DNA + 1.55)
    const rnaHead = phaseOut(time, RNA - 0.4, RNA + 0.1)
    const summaryIn = phaseOut(time, RNA + 2.8, RNA + 3.4)
    const step = 14.2
    const left = 84
    const meterLabels: Bilingual[] = [
      { en: 'Low', ko: '낮음' },
      { en: 'Mid', ko: '중간' },
      { en: 'High', ko: '높음' },
    ]

    const people = PERSON_Y.map((y, g) => {
      const seen = phaseOut(time, DNA + 0.24 * g, DNA + 0.24 * g + 0.5)
      const accent = g === 0 ? COLOR.soft : g === 1 ? COLOR.ink : COLOR.pink
      const copies = [0, 1].map((copy) => {
        const base = copy < 2 - g ? 'A' : 'G'
        const at = y - 11 + 22 * copy
        const text = SEQUENCE[0] + base + SEQUENCE[1]
        const own = left + 4 * step
        return (
          line(`M${left - 3} ${at + 6.5}H${n1(left + 9 * step + 1)}`, COLOR.faint, 1) +
          fade(lit, rbox(own - 0.6, at - 9.5, step + 1.2, 16, 3, base === 'G' ? COLOR.pink : COLOR.soft)) +
          text
            .split('')
            .map((ch, i) => {
              const x = left + (i + 0.5) * step
              if (i !== 4) {
                return label(x, at + 3, ch, {
                  anchor: 'middle',
                  color: COLOR.soft,
                  extra: `style="${MONO};font-size:13.5px"`,
                })
              }
              return label(x, at + 3, ch, {
                anchor: 'middle',
                color: lit > 0.45 ? COLOR.bg : COLOR.ink,
                extra: `style="${MONO};font-size:13.5px;font-weight:700"`,
              })
            })
            .join('')
        )
      })

      const rna = range(COPIES[g]).map((i) => {
        const start = RNA + 0.24 * i
        const t = phaseOut(time, start, start + 0.65)
        const row = Math.floor(i / 4)
        const column = Math.min(4, COPIES[g] - 4 * row) - 1 - (i % 4)
        const targetY = COPIES[g] <= 4 ? y : y - 10 + 20 * row
        const [x, at] = [mix(234, 256 + 38 * column, t), mix(y, targetY, t)]
        return fade(
          phase(time, start, start + 0.25),
          line(`M${n1(x)} ${n1(at)}q3.5 -6.5 7 0t7 0t7 0t7 0`, accent, 1.85)
        )
      })

      // Live RNA level bar on right of each genotype card
      const barProg = phaseOut(time, RNA + 0.2, RNA + 0.24 * COPIES[g] + 0.6)
      const maxW = 34
      const barW = (COPIES[g] / 8) * maxW * barProg
      const meter = fade(
        rnaHead,
        rbox(420, y - 8, maxW, 8, 2.5, COLOR.faint, 'fill-opacity="0.45"') +
          (barW > 0.5 ? rbox(420, y - 8, barW, 8, 2.5, accent) : '') +
          fade(
            barProg,
            label(437, y + 13, meterLabels[g], {
              anchor: 'middle',
              color: accent,
              role: 'meta',
              extra: 'style="font-weight:600"',
            })
          )
      )

      return fade(
        seen,
        rbox(14, y - 30, 452, 60, 6, COLOR.faint, `fill-opacity="0.14" stroke="${g === 2 ? COLOR.pink : COLOR.faint}" stroke-opacity="${g === 2 ? '0.42' : '1'}" stroke-width="0.9"`) +
          brain(44, y - 7, 0.21, 1) +
          rbox(27, y + 10, 34, 14, 7, g === 2 ? COLOR.pink : COLOR.faint, `fill-opacity="${g === 2 ? '0.20' : '0.40'}"`) +
          label(44, y + 20.5, LETTERS[g], {
            anchor: 'middle',
            color: g === 2 ? COLOR.pink : COLOR.ink,
            extra: `style="${MONO};font-size:10px;font-weight:700"`,
          }) +
          copies.join('') +
          fade(rnaHead, line(arrow([222, y], [244, y], 4.5), COLOR.soft, 1.3)) +
          rna.join('') +
          meter
      )
    })

    return fade(
      shown,
      label(14, 22, { en: 'Common DNA letter differences near a gene', ko: '유전자 근처의 흔한 DNA 한 글자 차이' }, { color: COLOR.ink, role: 'head' }) +
        label(466, 22, { en: 'cis-eQTL mechanism', ko: '유전자 발현 조절 (eQTL)' }, { anchor: 'end', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' }) +
        label(left - 3, 46, { en: 'DNA sequence (two copies)', ko: 'DNA 염기서열 (두 벌)' }, { role: 'meta', color: COLOR.soft }) +
        fade(rnaHead, label(256, 46, { en: 'RNA copies from the gene', ko: '유전자에서 만든 RNA' }, { role: 'meta', color: COLOR.soft })) +
        fade(rnaHead, label(454, 46, { en: 'Activity', ko: '활동량' }, { anchor: 'end', role: 'meta', color: COLOR.soft })) +
        people.join('') +
        fade(
          summaryIn,
          label(14, 286, {
            en: 'Across 23,782 BrainVar genes, 8,421 differ by a nearby DNA letter',
            ko: '전체 유전자 23,782개 중 8,421개에서 글자별 활동 차이 확인',
          }, { role: 'meta', color: COLOR.ink })
        )
    )
  }

  /** Scatter + OLS regression panel for one timing class and one developmental period. */
  function panel(
    c: number,
    period: number,
    x: number[],
    y: number[],
    drawn: number,
    fitted: number,
    showBadge = 0
  ): string {
    const { points, lines } = examples[c]
    const at = ({ x: u, y: v }: { x: number; y: number }): Point => [mix(x[0] + 4, x[1] - 4, u), mix(y[1] - 4, y[0] + 5, v)]
    const h = y[1] - y[0]
    const size = mix(1.45, 2.35, clamp((h - 54) / 118))
    const { ends, seen } = lines[period]
    const [a, b] = ends.map(([u, v]) => at({ x: u, y: v }))
    const tip = [mix(a[0], b[0], fitted), mix(a[1], b[1], fitted)]
    const own = points[period]
    const grid = [0.25, 0.5, 0.75]
      .map((u) => line(`M${n1(x[0] + 2)} ${n1(mix(y[1], y[0], u))}H${n1(x[1] - 2)}`, COLOR.faint, 0.65, 'opacity="0.45"'))
      .join('')
    const badge =
      showBadge > 0
        ? fade(
            showBadge,
            rbox(
              x[0] + 8,
              y[0] + 8,
              seen ? 72 : 78,
              17,
              8.5,
              seen ? COLOR.pink : COLOR.faint,
              `fill-opacity="${seen ? '0.18' : '0.35'}" stroke="${seen ? COLOR.pink : COLOR.dim}" stroke-opacity="0.6" stroke-width="0.85"`
            ) +
              label(x[0] + (seen ? 44 : 47), y[0] + 19.8, seen ? { en: 'Clear effect', ko: '차이 뚜렷' } : { en: 'No clear effect', ko: '차이 없음' }, {
                anchor: 'middle',
                color: seen ? COLOR.pink : COLOR.soft,
                extra: 'style="font-size:9.5px;font-weight:600"',
              })
          )
        : ''

    return (
      rbox(x[0], y[0], x[1] - x[0], h, 5, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.85"`) +
      grid +
      line(`M${n1(x[0] + 2)} ${n1(y[1])}H${n1(x[1] - 2)}`, COLOR.dim, 0.85) +
      dots(own.filter((d) => d.x <= drawn).map(at), size, COLOR.soft, 'opacity="0.78"') +
      (fitted > 0
        ? line(`M${n1(a[0])} ${n1(a[1])}L${n1(tip[0])} ${n1(tip[1])}`, COLOR.bg, h > 90 ? 5.5 : 4.2) +
          line(
            `M${n1(a[0])} ${n1(a[1])}L${n1(tip[0])} ${n1(tip[1])}`,
            seen ? COLOR.pink : COLOR.ink,
            seen ? (h > 90 ? 2.8 : 2.3) : 1.5,
            seen ? '' : 'stroke-dasharray="3.5 3.5"'
          )
        : '') +
      badge
    )
  }

  /** Right column in Act 4: Before-birth vs After-birth slope quadrant plot showing 0 direction reversals. */
  function quadrantPanel(time: number): string {
    const shown = phaseOut(time, QUAD, QUAD + 0.55) * (1 - phaseInOut(time, SCOPE - 0.15, SCOPE + 0.45))
    if (shown <= 0) return ''

    const cx = 376
    const cy = 158
    const halfX = 64
    const halfY = 54
    const toX = (s: number) => cx + clamp(s / 1.45, -1, 1) * halfX
    const toY = (s: number) => cy - clamp(s / 1.45, -1, 1) * halfY
    const dotsIn = phaseOut(time, QUAD + 0.35, QUAD + 1.5)
    const zeroIn = phaseOut(time, QUAD + 1.6, QUAD + 2.2)

    let pts = ''
    if (dotsIn > 0) {
      quad.forEach((p) => {
        const u = phaseOut(time, QUAD + 0.3 + p.delay, QUAD + 0.9 + p.delay)
        if (u <= 0) return
        const px = mix(cx, toX(p.before), u)
        const py = mix(cy, toY(p.after), u)
        const color = p.kind === 'both' ? COLOR.ink : p.kind === 'lean' ? COLOR.soft : COLOR.pink
        const r = p.kind === 'lean' ? 1.5 : 2.0
        pts += `<circle cx="${n1(px)}" cy="${n1(py)}" r="${r}" fill="${color}" opacity="${(0.85 * u).toFixed(2)}"/>`
      })
    }

    return fade(
      shown,
      rbox(286, 48, 180, 238, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(296, 65, { en: 'Effect direction across birth', ko: '출생 전후 효과 방향' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
        label(296, 79, { en: 'Before vs after birth slope', ko: '출생 전후 회귀 기울기 비교' }, { role: 'meta', color: COLOR.soft }) +
        // Shaded empty opposite-sign quadrants (Q2 and Q4)
        `<rect x="${cx - halfX}" y="${cy - halfY}" width="${halfX}" height="${halfY}" rx="2" fill="url(#brainvar-hatch)" opacity="0.75"/>` +
        `<rect x="${cx}" y="${cy}" width="${halfX}" height="${halfY}" rx="2" fill="url(#brainvar-hatch)" opacity="0.75"/>` +
        // Quadrant frame and axes
        rbox(cx - halfX, cy - halfY, halfX * 2, halfY * 2, 3, 'none', `stroke="${COLOR.faint}" stroke-width="0.85"`) +
        line(`M${cx - halfX + 6} ${cy + halfY - 5}L${cx + halfX - 6} ${cy - halfY + 5}`, COLOR.faint, 0.85, 'stroke-dasharray="2 3"') +
        line(`M${cx - halfX} ${cy}H${cx + halfX}`, COLOR.dim, 0.95) +
        line(`M${cx} ${cy - halfY}V${cy + halfY}`, COLOR.dim, 0.95) +
        label(cx + halfX - 3, cy + 10, { en: 'Before +', ko: '전 +' }, { anchor: 'end', color: COLOR.dim, extra: 'style="font-size:8.6px"' }) +
        label(cx - 4, cy - halfY + 10, { en: 'After +', ko: '후 +' }, { anchor: 'end', color: COLOR.dim, extra: 'style="font-size:8.6px"' }) +
        label(cx - halfX + 3, cy - 4, { en: 'Before −', ko: '전 −' }, { color: COLOR.dim, extra: 'style="font-size:8.6px"' }) +
        label(cx + 4, cy + halfY - 4, { en: 'After −', ko: '후 −' }, { color: COLOR.dim, extra: 'style="font-size:8.6px"' }) +
        pts +
        // Explicit "0" marks inside empty opposite-sign quadrants
        fade(
          zeroIn,
          label(cx - halfX * 0.54, cy - halfY * 0.48 + 4, '0', { anchor: 'middle', color: COLOR.dim, extra: `style="font-size:13px;font-weight:700" ${HALO}` }) +
            label(cx + halfX * 0.54, cy + halfY * 0.48 + 4, '0', { anchor: 'middle', color: COLOR.dim, extra: `style="font-size:13px;font-weight:700" ${HALO}` }) +
            rbox(296, 226, 160, 48, 5, COLOR.pink, `fill-opacity="0.13" stroke="${COLOR.pink}" stroke-opacity="0.48" stroke-width="0.9"`) +
            label(376, 245, { en: '0 direction reversals', ko: '방향 반전 유전자: 0개' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:11px;font-weight:700"' }) +
            label(376, 261, { en: 'Never + before and − after', ko: '출생 전후 반대 작용 사례 없음' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9.5px"' })
        )
    )
  }

  /** Right column in Act 5 (held at Infinity): GWAS trait overlap & two study scope limits. */
  function scopeCards(time: number): string {
    const shown = phaseOut(time, SCOPE + 0.15, SCOPE + 0.75)
    if (shown <= 0) return ''
    const linkDraw = phaseOut(time, SCOPE + 0.65, SCOPE + 1.45)
    const limitsIn = phaseOut(time, LIMITS, LIMITS + 0.65)
    const barsIn = phaseOut(time, LIMITS + 0.55, LIMITS + 1.35)

    // Top card: GWAS overlap schematic + zero reversals summary
    const gwasArc = 'M324 111Q376 90 422 111'
    const topCard =
      rbox(286, 48, 180, 117, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(296, 64, { en: 'GWAS trait overlap', ko: 'GWAS 연관 자리 겹침' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
      // Trait pills
      rbox(296, 72, 82, 17, 8.5, COLOR.pink, `fill-opacity="0.16" stroke="${COLOR.pink}" stroke-opacity="0.55" stroke-width="0.85"`) +
      label(337, 83.6, { en: 'Schizophrenia', ko: '조현병' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
      rbox(384, 72, 72, 17, 8.5, COLOR.faint, `fill-opacity="0.32" stroke="${COLOR.dim}" stroke-opacity="0.6" stroke-width="0.85"`) +
      label(420, 83.6, { en: 'Education', ko: '교육 기간' }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
      // Genomic locus -> candidate gene arc
      line('M298 115H454', COLOR.dim, 1) +
      `<path d="${gwasArc}" pathLength="100" fill="none" stroke="${COLOR.pink}" stroke-width="1.35" stroke-linecap="round" stroke-dasharray="100" stroke-dashoffset="${n1(100 * (1 - linkDraw))}"/>` +
      `<circle cx="324" cy="115" r="3.4" fill="${COLOR.pink}" stroke="${COLOR.bg}" stroke-width="0.9"/>` +
      rbox(406, 110, 38, 10, 2.5, COLOR.ink, `fill-opacity="0.22" stroke="${COLOR.ink}" stroke-width="0.9"`) +
      label(324, 129, { en: 'GWAS site', ko: 'GWAS 자리' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:8.8px"' }) +
      label(425, 129, { en: 'Candidate', ko: '후보 유전자' }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:8.8px"' }) +
      label(296, 144, { en: 'Suggests gene, not causal proof', ko: '관여 유전자 단서, 인과 증명 아님' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
      label(296, 157, { en: '0 opposite-sign eQTLs across birth', ko: '출생 전후 효과 방향 반전 0개' }, { color: COLOR.pink, extra: 'style="font-size:9.2px;font-weight:600"' })

    // Bottom card: Bulk cell mixture + postnatal sample size (60 vs 112)
    const barMax = 76
    const bottomCard = fade(
      limitsIn,
      rbox(286, 173, 180, 113, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(296, 189, { en: 'Study scope and limits', ko: '해석 시 두 가지 한계' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
        // Mixed bulk tissue icon
        rbox(296, 197, 28, 26, 4, COLOR.faint, `fill-opacity="0.3" stroke="${COLOR.dim}" stroke-width="0.85"`) +
        `<circle cx="305" cy="206" r="3" fill="${COLOR.pink}"/>` +
        `<circle cx="315" cy="205" r="2.2" fill="${COLOR.ink}"/>` +
        `<circle cx="310" cy="214" r="2.6" fill="${COLOR.soft}"/>` +
        `<circle cx="303" cy="217" r="2" fill="${COLOR.dim}"/>` +
        `<circle cx="317" cy="216" r="2.3" fill="${COLOR.pink}" fill-opacity="0.55"/>` +
        label(330, 208, { en: 'Mixed bulk tissue', ko: '여러 세포 혼합 시료' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
        label(330, 221, { en: 'Cell mix vs cell change', ko: '세포 비율과 내재 변화 미구분' }, { color: COLOR.soft, extra: 'style="font-size:9.3px"' }) +
        line('M296 232H456', COLOR.faint, 0.85) +
        label(296, 246, { en: 'Fewer postnatal samples', ko: '출생 후 시료 수 부족' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
        // Before vs After sample bars
        label(296, 260, { en: 'Before', ko: '출생 전' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
        rbox(344, 253, barMax, 7.5, 2.2, COLOR.faint, 'fill-opacity="0.4"') +
        rbox(344, 253, barMax * barsIn, 7.5, 2.2, COLOR.ink) +
        label(456, 260, '112', { anchor: 'end', color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
        label(296, 276, { en: 'After', ko: '출생 후' }, { color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
        rbox(344, 269, barMax, 7.5, 2.2, COLOR.faint, 'fill-opacity="0.4"') +
        rbox(344, 269, barMax * (60 / 112) * barsIn, 7.5, 2.2, COLOR.pink) +
        label(456, 276, '60', { anchor: 'end', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' })
    )

    return fade(shown, topCard + bottomCard)
  }

  const ROW_INFO: Array<{ name: Bilingual; pct: string; color: string }> = [
    { name: { en: 'Both periods', ko: '출생 전후 모두' }, pct: '35%', color: COLOR.ink },
    { name: { en: 'Mostly before', ko: '주로 출생 전' }, pct: '20%', color: COLOR.pink },
    { name: { en: 'Mostly after', ko: '주로 출생 후' }, pct: '14%', color: COLOR.pink },
  ]

  /** Acts 3, 4, and 5: One gene before vs after birth, morphing into the 8,421-gene timing breakdown. */
  function plots(time: number): string {
    const shown = phaseInOut(time, PLOT - 0.25, PLOT + 0.35)
    if (shown <= 0) return ''

    const move = phaseInOut(time, ROWS, ROWS + 1.0)
    const spot = (from: number[], to: number[]) => from.map((v, i) => mix(v, to[i], move))
    const x = [0, 1].map((period) => spot(LARGE.x[period], SMALL.x[period]))
    const known = [phaseOut(time, PLOT, PLOT + 0.5), phaseOut(time, LATER, LATER + 0.5)]
    const largeHead = 1 - phaseOut(time, ROWS + 0.05, ROWS + 0.5)
    const smallHead = phaseOut(time, ROWS + 0.35, ROWS + 0.85)

    const largePeriodHeads: Bilingual[] = [
      { en: 'Before birth (n = 112)', ko: '출생 전 (112명)' },
      { en: 'After birth (n = 60)', ko: '출생 후 (60명)' },
    ]
    const smallPeriodHeads: Bilingual[] = [
      { en: 'Before (112)', ko: '출생 전 (112)' },
      { en: 'After (60)', ko: '출생 후 (60)' },
    ]

    let out = ''

    // Top headers cross-fade cleanly from Act 3 question to Act 4/5 8,421-gene title
    out +=
      fade(
        largeHead,
        label(14, 22, { en: 'Does the same DNA letter act before and after birth?', ko: '같은 DNA 글자가 출생 전후에 똑같이 작용할까?' }, { color: COLOR.ink, role: 'head' }) +
          label(466, 22, { en: 'One prenatal eQTL', ko: '출생 전 eQTL 예시' }, { anchor: 'end', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' })
      ) +
      fade(
        smallHead,
        label(14, 22, { en: '8,421 eQTL genes by developmental timing', ko: '발달 시기별 eQTL 유전자 8,421개' }, { color: COLOR.ink, role: 'head' }) +
          label(466, 22, { en: 'BrainVar PFC', ko: 'BrainVar 전전두엽' }, { anchor: 'end', color: COLOR.soft, role: 'meta' }) +
          label(14, 41, { en: 'Timing class', ko: '작용 시기' }, { role: 'meta', color: COLOR.dim })
      )

    // The showcased prenatal gene panels (morph smoothly from Act 3 LARGE into Row 1 SMALL)
    ;[0, 1].forEach((period) => {
      const start = period ? LATER : PLOT
      const middle = mean(x[period])
      const fitted = phaseOut(time, start + 1.85, start + 2.45)
      const badgeOp = phaseOut(time, start + 2.35, start + 2.75) * largeHead
      out += fade(
        known[period],
        fade(
          largeHead,
          label(middle, 47, largePeriodHeads[period], { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:12px;font-weight:600"' })
        ) +
          fade(
            smallHead,
            label(middle, 41, smallPeriodHeads[period], { anchor: 'middle', color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' })
          ) +
          LETTERS.map((text, g) =>
            label(
              mix(x[period][0] + 4, x[period][1] - 4, (g + 0.5) / 3),
              mix(LARGE.y[1] + 17, 239, move),
              text,
              {
                anchor: 'middle',
                color: move > 0.5 ? COLOR.dim : COLOR.ink,
                extra: `style="${MONO};font-size:${mix(10.5, 9, move).toFixed(1)}px"`,
              }
            )
          ).join('') +
          panel(FIRST, period, x[period], spot(LARGE.y, SMALL.y[FIRST]), clamp((time - start - 0.3) / 1.4), fitted, badgeOp)
      )
    })

    // Row labels + other two timing classes (Row 0: Both 35%, Row 2: Postnatal 14%)
    const rows = ROW_INFO.map(({ name, pct, color }, c) => {
      const start = ROWS + (c === FIRST ? 0.65 : c === 0 ? 1.05 : 1.75)
      const y = SMALL.y[c]
      const midY = mean(y)
      const fitted = phaseOut(time, start + 0.45, start + 1.0)
      const text =
        label(14, midY - 3, name, { color: COLOR.ink, extra: 'style="font-size:10.8px;font-weight:500"' }) +
        label(14, midY + 12, pct, { color, extra: 'style="font-size:11.5px;font-weight:700"' })
      return fade(
        phaseOut(time, start, start + 0.45),
        text + (c === FIRST ? '' : [0, 1].map((k) => panel(c, k, SMALL.x[k], y, 1, fitted)).join(''))
      )
    }).join('')

    // Bottom 4-segment stacked proportion bar under the 3 rows (35%, 20%, 14%, 31%)
    const barIn = phaseOut(time, ROWS + 2.35, ROWS + 2.95)
    const barW = 258
    const gap = 1.5
    const w0 = barW * 0.35 - gap
    const w1 = barW * 0.2 - gap
    const w2 = barW * 0.14 - gap
    const w3 = barW - w0 - w1 - w2 - gap * 3
    const stackedBar = fade(
      barIn,
      rbox(14, 250, w0, 8, 2.5, COLOR.ink, 'fill-opacity="0.78"') +
        rbox(14 + w0 + gap, 250, w1, 8, 2.2, COLOR.pink) +
        rbox(14 + w0 + w1 + gap * 2, 250, w2, 8, 2.2, COLOR.pink, 'fill-opacity="0.48"') +
        rbox(14 + w0 + w1 + w2 + gap * 3, 250, w3, 8, 2.5, COLOR.dim, 'fill-opacity="0.48"') +
        label(14, 272, {
          en: '35% both, 20% pre, 14% post, 31% unclear',
          ko: '모두 35%, 전 20%, 후 14%, 미분류 31%',
        }, { role: 'meta', color: COLOR.ink }) +
        label(14, 286, {
          en: '31% lean to one period, not clearly sorted',
          ko: '31%는 한쪽 경향이나 명확히 분류되지 않음',
        }, { role: 'meta', color: COLOR.dim })
    )

    // Large-mode axis guides (Act 3 only)
    const largeGuides = fade(
      largeHead,
      label(27, 147, { en: 'Gene activity →', ko: '유전자 활동 →' }, {
        anchor: 'middle',
        role: 'meta',
        color: COLOR.soft,
        extra: 'transform="rotate(-90 27 147)"',
      }) +
        label(LARGE.x[0][0], 278, { en: 'Each dot: one prefrontal cortex sample', ko: '점 하나: 전전두엽 뇌 시료 하나' }, { role: 'meta', color: COLOR.dim }) +
        label(462, 278, { en: 'DNA genotype (copies of G)', ko: 'DNA 유전자형 (G 보유 수)' }, { anchor: 'end', role: 'meta', color: COLOR.dim })
    )

    return fade(shown, out + rows + stackedBar + largeGuides + quadrantPanel(time) + scopeCards(time))
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') + growth(time) + letters(time) + plots(time),
    caption(time) {
      if (time < 3.4) {
        return {
          en: 'BrainVar tracks gene activity in 176 developing PFC brains',
          ko: '전전두엽 176개 시료로 뇌 발달 중 유전자 활동 추적',
        }
      }
      if (time < SORT) {
        return {
          en: 'Over 12,000 of 23,782 genes shift around birth (19 wk-6 mo)',
          ko: '출생 무렵 유전자 23,782개 중 12,000개 이상 변동',
        }
      }
      if (time < DNA - 0.2) {
        return {
          en: 'Genes split by trajectory: 22% fall, 49% steady, 29% rise',
          ko: '발달 경로별 유전자 비율: 감소 22%, 유지 49%, 증가 29%',
        }
      }
      if (time < RNA) {
        return {
          en: 'One common DNA letter near a gene differs between people',
          ko: '유전자 근처의 흔한 DNA 한 글자는 사람마다 다름',
        }
      }
      if (time < PLOT - 0.2) {
        return {
          en: 'More G copies yield more RNA: 8,421 genes show eQTL effects',
          ko: 'G가 많을수록 RNA 증가, 8,421개 유전자에서 eQTL 확인',
        }
      }
      if (time < LATER) {
        return {
          en: 'Before birth (n=112): this gene rises with more G copies',
          ko: '출생 전(112명): G가 많을수록 활발해지는 유전자',
        }
      }
      if (time < ROWS) {
        return {
          en: 'After birth (n=60): the same gene no longer differs by DNA',
          ko: '출생 후(60명): 같은 유전자에서 사라진 글자별 차이',
        }
      }
      if (time < QUAD) {
        return {
          en: '8,421 eQTLs: 35% both, 20% prenatal, 14% postnatal, 31% mix',
          ko: '8,421개 eQTL: 모두 35%, 전 20%, 후 14%, 미분류 31%',
        }
      }
      if (time < SCOPE) {
        return {
          en: 'Zero DNA letters flip direction between before and after',
          ko: '출생 전후로 효과 방향이 반대로 바뀐 DNA 글자는 0개',
        }
      }
      if (time < LIMITS) {
        return {
          en: 'Some loci overlap schizophrenia or education: clues only',
          ko: '일부는 조현병, 교육 기간 GWAS와 겹치며 후보 단서 제시',
        }
      }
      return {
        en: 'Bulk cell mix and fewer postnatal brains limit detection',
        ko: '세포 혼합과 적은 출생 후 시료(60명)로 추가 연구 필요',
      }
    },
  }
}
