/**
 * The de novo risk score and distal promoter variation in autism, after An et al. (2018), Science.
 *
 * 1. Genome context & quartet de novo variants: only ~1.5% of DNA encodes proteins; the remaining
 *    ~98.5% includes promoters (defined as 2,000 bp upstream of a gene's transcription start site).
 *    Whole-genome sequencing of 1,902 quartet families (two parents, an autistic child and an
 *    unaffected sibling) finds ~67 de novo variants per child. Protein-truncating variants (PTVs)
 *    are excluded because their link to autism was already established.
 * 2. Annotation & Lasso de novo risk score: variants are sorted into 55,143 functional categories;
 *    no single noncoding category reaches significance alone. Synthetic families undergo Lasso
 *    regression (representing the 519 training families) to weight informative categories across
 *    coding genes, promoters and other noncoding DNA, then sum a child's weighted variants into
 *    one de novo risk score.
 * 3. Independent test (1,383 families, Fig. 2A): standardized score differences with 95% intervals
 *    show coding variants contribute most, noncoding variants also contribute, and splitting
 *    noncoding reveals promoters carry nearly all of the signal while other noncoding DNA shows
 *    no clear difference.
 * 4. Evolutionary conservation & TF binding: within promoters, excess de novo variants concentrate
 *    at evolutionarily conserved nucleotides across species and especially where transcription
 *    factors bind DNA.
 * 5. Spatial profile along the 2,000 bp promoter (Fig. 4A–B): sliding-window ratios over synthetic
 *    draws matching published counts (all promoters: 3,458 vs 3,329; conserved: 522 vs 409;
 *    conserved TF-bound: 160 vs 103) peak 750–2,000 bp upstream rather than near the TSS.
 * 6. Effect size & scope: the full score explains only ~1.7% of case-sibling variance, cannot
 *    classify individuals, does not identify which of the 522 variants are causal, and requires
 *    larger replication cohorts.
 */
import {
  COLOR, arrow, clamp, dots, easeOutBack, label, line, mean, mix, n1, phase, phaseInOut, phaseOut,
  placeMotif, range, shuffle, type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_CHICKEN, MOTIF_MOUSE_SIDE, MOTIF_PERSON_BUST, MOTIF_PRIMATE } from './motifs/common'
import { MOTIF_TF_DIMER } from './motifs/cells'

const MONO = 'font-family:var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)'

const DEFS =
  MOTIF_PERSON_BUST +
  MOTIF_PRIMATE +
  MOTIF_MOUSE_SIDE +
  MOTIF_CHICKEN +
  MOTIF_TF_DIMER +
  `<linearGradient id="promoterrisk-distal-grad" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0.16"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0.03"/>` +
  `</linearGradient>` +
  `<linearGradient id="promoterrisk-cone-grad" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0%" stop-color="${COLOR.ink}" stop-opacity="0.12"/>` +
  `<stop offset="100%" stop-color="${COLOR.ink}" stop-opacity="0.02"/>` +
  `</linearGradient>`

/** Groups of variants: their number, how many have an excess, and its size. */
const PARTS: Array<{ groups: number; excess: number[]; name: Bilingual }> = [
  { groups: 6, excess: [2.3, 2, 1.8], name: { en: 'In genes', ko: '유전자 안' } },
  { groups: 6, excess: [2, 1.8], name: { en: 'Promoters', ko: '프로모터' } },
  { groups: 11, excess: [], name: { en: 'Other noncoding', ko: '그 밖의 DNA' } },
]
const [GENES, PROMOTERS, OTHER] = [0, 1, 2]
const FIRST = 1600
const NEW = 2600
/** New variants of one group per sibling, and the penalty of the regression. */
const RATE = 0.05
const PENALTY = 0.007
/** Variants of the first families per dot. */
const PER_DOT = 15
const TOP_POINTS = 4

/** Distances from the gene start, and variants of autistic children and siblings (Fig. 4). */
const ZONES = [
  { from: 1000, to: 2000, conserved: [241, 182], bound: [76, 37] },
  { from: 250, to: 1000, conserved: [165, 126], bound: [55, 43] },
  { from: 80, to: 250, conserved: [70, 69], bound: [20, 18] },
  { from: 0, to: 80, conserved: [46, 32], bound: [9, 5] },
]
const ALL = [3458, 3329]
const PROMOTER = 2000
const STUDIES = 30
const BIN = 10
const WINDOW = 190
/** The centre of the window stays this far from the gene start and from the other end. */
const EDGES = [120, 380]
/** The strongest part of the promoter in the paper (750–2,000 bp upstream). */
const FAR = 750

const LETTERS = 'ACGT'
const QUARTET = { left: 138, step: 15.6, y: [137, 166, 195, 224], n: 20, at: 8 }
const COLUMNS = { left: 29, step: 17.6, gap: 14, base: 129, dot: 4.1, points: 222 }
const TEST = { zero: 248, right: 446, y: [104, 146, 188, 228] }
const ANIMAL = { left: 114, step: 16.6, y: [138, 166, 194, 222], n: 20, same: [6, 14], at: 9 }
const PLOT = { left: 44, right: 252, geneRight: 294, base: 150, unit: 90, top: 68, floor: 170 }
const BANDS = [184, 202]
const DNA = 235

/** Timeline in seconds (50.4s total, ~1.46x of original 34.6s). */
const FAMILY = 4.2
const CHANGE = 5.6
const LEARN = 9.4
const POINTS = 13.4
const CHILD = 16.4
const TESTING = 20.2
const SPLIT = 24.4
const ANIMALS = 29.2
const BIND = 32.8
const HIT = 34.4
const CURVE = 36.8
const SITES = 39.2
const BOUND = 41.4
const CONCL = 44.6
const END = 50.4

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

const during = (time: number, from: number, to: number) =>
  (from ? phaseInOut(time, from - 0.25, from + 0.35) : 1) * (1 - phaseInOut(time, to - 0.4, to + 0.15))

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

/** Number of rare events in one child (Knuth). */
function poisson(rate: number, random: Random): number {
  const limit = Math.exp(-rate)
  let count = 0
  for (let p = random(); p > limit; p *= random()) count++
  return count
}

/** Lasso regression of the difference within each family, by coordinate descent. */
function lasso(rows: number[][], penalty: number): number[] {
  const k = rows[0].length
  const sum = range(k).map((i) => mean(rows.map((row) => row[i])))
  const cross = range(k).map((i) => range(k).map((j) => mean(rows.map((row) => row[i] * row[j]))))
  const out = range(k).map(() => 0)
  for (let round = 0; round < 30; round++) {
    for (let i = 0; i < k; i++) {
      const rest = sum[i] - out.reduce((s, b, j) => (j === i ? s : s + b * cross[i][j]), 0)
      out[i] = (Math.sign(rest) * Math.max(0, Math.abs(rest) - penalty)) / cross[i][i]
    }
  }
  return out
}

export function create(random: Random): Scene {
  // The groups, with the excess at random places inside each part.
  const groups = PARTS.flatMap(({ groups: n, excess }, part) =>
    shuffle(range(n).map((i) => excess[i] ?? 1), random).map((ratio) => ({ part, ratio }))
  )
  const x = groups.map(({ part }, i) => COLUMNS.left + i * COLUMNS.step + part * COLUMNS.gap)
  const family = () => [
    groups.map(({ ratio }) => poisson(RATE * ratio, random)),
    groups.map(() => poisson(RATE, random)),
  ]
  const first = range(FIRST).map(family)
  const weights = lasso(first.map(([a, b]) => a.map((v, i) => v - b[i])), PENALTY)
  const most = Math.max(...weights)
  const points = weights.map((w) => Math.max(0, Math.ceil((TOP_POINTS * w) / most)))
  const stacks = groups.map((_, i) => [0, 1].map((k) => Math.round(first.reduce((s, f) => s + f[k][i], 0) / PER_DOT)))

  // One autistic child with variants in groups with and without points.
  const pick = (part: number, scored: boolean, n: number) =>
    shuffle(range(groups.length).filter((i) => groups[i].part === part && points[i] > 0 === scored), random).slice(0, n)
  const child = [
    ...pick(GENES, true, 1),
    ...pick(PROMOTERS, false, 1),
    ...pick(PROMOTERS, true, 1),
    ...pick(OTHER, false, 2),
  ].sort((a, b) => a - b)
  const total = child.reduce((s, i) => s + points[i], 0)

  // Average scores in new families (representing 1,383 held-out families), in SD units.
  let tested = range(NEW).map(family)
  const compare = (parts: number[]) => {
    const score = (counts: number[]) =>
      counts.reduce((s, v, i) => (parts.includes(groups[i].part) ? s + v * points[i] : s), 0)
    const pairs = tested.map((f) => f.map(score))
    const all = pairs.flat()
    const centre = mean(all)
    const sd = Math.sqrt(mean(all.map((v) => (v - centre) ** 2))) || 1
    const apart = pairs.map(([a, b]) => (a - b) / sd)
    const gap = mean(apart)
    const error = 1.96 * Math.sqrt(mean(apart.map((v) => (v - gap) ** 2)) / NEW)
    return { gap, error, clear: gap - error > 0 }
  }
  for (let draw = 0; draw < 5 && compare([OTHER]).clear; draw++) tested = range(NEW).map(family)
  const tests: Array<{ name: Bilingual; indent: number; gap: number; error: number; clear: boolean }> = [
    { name: { en: 'Variants in genes', ko: '유전자 안의 변이' }, indent: 0, ...compare([GENES]) },
    { name: { en: 'Variants outside genes', ko: '유전자 바깥의 변이' }, indent: 0, ...compare([PROMOTERS, OTHER]) },
    { name: { en: 'Promoters (2,000 bp)', ko: '프로모터 (2,000글자)' }, indent: 1, ...compare([PROMOTERS]) },
    { name: { en: 'Without promoters', ko: '프로모터를 뺀 나머지' }, indent: 1, ...compare([OTHER]) },
  ]

  const scale = (TEST.right - TEST.zero - 14) / Math.max(...tests.map(({ gap, error }) => gap + error))

  // Synthetic letters of a quartet family and four animals.
  const letter = () => LETTERS[Math.floor(4 * random())]
  const other = (base: string) => LETTERS[(LETTERS.indexOf(base) + 1 + Math.floor(3 * random())) % 4]
  const inherited = range(QUARTET.n).map(letter)
  const changed = other(inherited[QUARTET.at])

  const human = range(ANIMAL.n).map(letter)
  const conserved = (i: number) => i >= ANIMAL.same[0] && i < ANIMAL.same[1]
  const animals = [
    human,
    ...range(3).map((k) => human.map((base) => (random() < 0.35 + 0.12 * k ? other(base) : base))),
  ].map((row) => row.map((base, i) => (conserved(i) ? human[i] : base)))
  // Every non-conserved column differs in at least one animal.
  range(ANIMAL.n).forEach((i) => {
    if (!conserved(i) && animals.every((row) => row[i] === human[i])) {
      animals[1 + Math.floor(3 * random())][i] = other(human[i])
    }
  })
  const broken = other(human[ANIMAL.at])

  // Conservation scores per column for the mini bar chart below the alignment.
  const consScore = range(ANIMAL.n).map((i) => {
    if (conserved(i)) return 1
    const matches = animals.filter((row) => row[i] === human[i]).length
    return matches / animals.length * 0.55
  })

  // Distances of the variants of many studies, and one study taken evenly from them.
  const place = (count: number, from: number, to: number) =>
    range(STUDIES * count).map((i) => mix(from, to, (i + random()) / (STUDIES * count)))
  const sites = [0, 1].map((k) => {
    const bound = ZONES.flatMap((zone) => place(zone.bound[k], zone.from, zone.to))
    const rest = ZONES.flatMap((zone) => place(zone.conserved[k] - zone.bound[k], zone.from, zone.to))
    const plain = place(ALL[k] - ZONES.reduce((s, zone) => s + zone.conserved[k], 0), 0, PROMOTER)
    return { bound, conserved: [...bound, ...rest], rest, all: [...bound, ...rest, ...plain] }
  })
  const X = (distance: number) => mix(PLOT.right, PLOT.left, distance / PROMOTER)
  const Y = (ratio: number) => clamp(PLOT.base - PLOT.unit * Math.log(ratio), PLOT.top, PLOT.floor)
  const histogram = (values: number[]) => {
    const out = range(PROMOTER / BIN).map(() => 0)
    values.forEach((v) => out[Math.min(out.length - 1, Math.floor(v / BIN))]++)
    return out
  }
  const curves = (['all', 'conserved', 'bound'] as const).map((kind) => {
    const counts = sites.map((s) => histogram(s[kind]))
    return range(76).map((i) => {
      const cx = X(PROMOTER * (1 - i / 75))
      const at = clamp(PROMOTER * (1 - i / 75), EDGES[0], PROMOTER - EDGES[1])
      const kernel = counts[0].map((_, b) => Math.exp(-0.5 * (((b + 0.5) * BIN - at) / WINDOW) ** 2))
      const near = counts.map((c) => c.reduce((s, v, b) => s + v * kernel[b], 0))
      const square = counts.map((c) => c.reduce((s, v, b) => s + v * kernel[b] ** 2, 0))
      const spread = 1.96 * Math.sqrt(STUDIES * square.reduce((s, v, k) => s + v / near[k] ** 2, 0))
      return { x: cx, y: Y(near[0] / near[1]), clear: Math.log(near[0] / near[1]) > spread }
    })
  })
  const one = (values: number[]) =>
    [...values]
      .sort((a, b) => a - b)
      .filter((_, i) => i % STUDIES === STUDIES >> 1)
      .map((v): [number, number] => [X(v), 10 * random()])
  const shown = sites.map((s, k) => ({
    rest: one(s.rest).map(([a, b]): [number, number] => [a, BANDS[k] - 5 + b]),
    bound: one(s.bound).map(([a, b]): [number, number] => [a, BANDS[k] - 5 + b]),
  }))

  const person = (px: number, y: number, color: string, scale = 0.078) =>
    placeMotif('m-person-bust', px, y, scale, { color })

  const base = (px: number, y: number, text: string, color: string, bold = false) =>
    label(px, y, text, {
      anchor: 'middle',
      color,
      extra: `style="${MONO};font-size:13.5px;font-weight:${bold ? 700 : 500}"`,
    })

  /** The bent arrow that marks where gene transcription starts (TSS). */
  const tssArrow = (px: number, y: number, h = 13, w = 15) =>
    line(`M${n1(px)} ${n1(y)}v${n1(-h)}` + arrow([px, y - h], [px + w, y - h], 4.5), COLOR.ink, 1.4)

  /** Act 1: 1.5% coding vs 98.5% noncoding DNA -> Promoter architecture -> Quartet de novo variant. */
  function intro(time: number): string {
    const seen = during(time, 0, LEARN)
    if (seen <= 0) return ''

    const toFam = phaseInOut(time, FAMILY - 0.35, FAMILY + 0.35)
    const partA = 1 - toFam
    const partB = toFam
    const locusIn = phaseOut(time, 0.7, 1.45)

    // Stage 1a: Genome composition bar + zoomed promoter-gene architecture
    const barX = 14
    const barW = 452
    const codingW = 10
    const noncodingX = barX + codingW + 3
    const noncodingW = barW - codingW - 3
    const locusY = 170
    const pStart = 88
    const pEnd = 296
    const gEnd = 438
    const farX = mix(pEnd, pStart, FAR / PROMOTER)

    const stageA =
      partA > 0
        ? fade(
            partA,
            label(14, 24, { en: 'Genome composition and promoters', ko: '유전체 구성과 프로모터 영역' }, { color: COLOR.ink, role: 'head' }) +
              label(466, 24, { en: '1.5% coding, 98.5% noncoding', ko: '단백질 1.5%, 조절 포함 98.5%' }, { anchor: 'end', color: COLOR.soft, role: 'meta' }) +
              // Proportional genome bar
              rbox(barX, 42, codingW, 14, 3, COLOR.ink) +
              rbox(
                noncodingX,
                42,
                noncodingW,
                14,
                3,
                COLOR.faint,
                `fill-opacity="0.48" stroke="${COLOR.dim}" stroke-opacity="0.45" stroke-width="0.9"`
              ) +
              // Tiny pink promoter window inside the noncoding 98.5% bar
              rbox(188, 42, 16, 14, 2, COLOR.pink, 'fill-opacity="0.82"') +
              label(barX, 71, { en: '1.5% Protein-coding genes', ko: '1.5% 단백질 유전자' }, { color: COLOR.ink, role: 'meta' }) +
              label(466, 71, { en: '98.5% Noncoding DNA (regulates gene use)', ko: '98.5% 유전자 바깥 DNA (발현 조절)' }, { anchor: 'end', color: COLOR.soft, role: 'meta' }) +
              fade(
                locusIn,
                `<path d="M188 58H204L${pEnd} 112H${pStart}Z" fill="url(#promoterrisk-cone-grad)"/>` +
                  rbox(14, 112, 452, 124, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
                  line(`M30 ${locusY}H452`, COLOR.dim, 1.8) +
                  rbox(
                    pStart,
                    locusY - 9,
                    pEnd - pStart,
                    18,
                    4,
                    COLOR.pink,
                    `fill-opacity="0.28" stroke="${COLOR.pink}" stroke-opacity="0.78" stroke-width="1.1"`
                  ) +
                  rbox(
                    pEnd + 1,
                    locusY - 9,
                    gEnd - pEnd - 1,
                    18,
                    4,
                    COLOR.soft,
                    `fill-opacity="0.28" stroke="${COLOR.soft}" stroke-opacity="0.65" stroke-width="1"`
                  ) +
                  tssArrow(pEnd, locusY - 10, 16, 16) +
                  label((pStart + pEnd) / 2, locusY - 21, { en: 'Promoter (2,000 bp)', ko: '프로모터 (앞 2,000글자)' }, { anchor: 'middle', color: COLOR.pink, role: 'head' }) +
                  label((pEnd + gEnd) / 2 + 12, locusY - 21, { en: 'Gene', ko: '유전자' }, { anchor: 'middle', color: COLOR.ink, role: 'head' }) +
                  label(pEnd + 6, locusY - 38, { en: 'Reading starts', ko: '읽기 시작점' }, { color: COLOR.soft, role: 'meta' }) +
                  // Ruler ticks along promoter
                  line(`M${pStart} ${locusY + 14}V${locusY + 19}M${n1(farX)} ${locusY + 14}V${locusY + 19}M${pEnd} ${locusY + 14}V${locusY + 19}`, COLOR.dim, 1) +
                  label(pStart, locusY + 31, '-2,000 bp', { anchor: 'middle', color: COLOR.soft, role: 'meta' }) +
                  label(farX, locusY + 31, '-750 bp', { anchor: 'middle', color: COLOR.dim, role: 'meta' }) +
                  label(pEnd, locusY + 31, '0 (TSS)', { anchor: 'middle', color: COLOR.soft, role: 'meta' }) +
                  label(28, 224, {
                    en: 'Controls when, where and how much the gene is read',
                    ko: '유전자를 언제, 어디서, 얼마나 읽을지 조절하는 구간',
                  }, { color: COLOR.soft, role: 'meta' })
              ) +
              label(14, 274, {
                en: 'Variants inside genes were known; noncoding variants were largely uncharted',
                ko: '유전자 안 변이는 알려져 있었으나 유전자 바깥 변이의 영향은 미지수',
              }, { color: COLOR.dim, role: 'meta' })
          )
        : ''

    // Stage 1b: 1,902 quartet families & de novo variant in promoter
    let stageB = ''
    if (partB > 0) {
      const stripY = 66
      const sProm0 = 110
      const sProm1 = 306
      const sGene1 = 442
      const zoomFrom = 198
      const flip = phaseOut(time, CHANGE, CHANGE + 0.55)
      const oldOp = Math.max(0, 1 - flip * 2.2)
      const newOp = Math.max(0, (flip - 0.45) * 1.95)
      const statsIn = phaseOut(time, CHANGE + 1.1, CHANGE + 1.7)
      const rightSeq = QUARTET.left + QUARTET.n * QUARTET.step
      const names: Array<{ text: Bilingual; color: string }> = [
        { text: { en: 'Mother', ko: '어머니' }, color: COLOR.soft },
        { text: { en: 'Father', ko: '아버지' }, color: COLOR.soft },
        { text: { en: 'Autistic child', ko: '자폐인 자녀' }, color: COLOR.pink },
        { text: { en: 'Sibling', ko: '형제자매' }, color: COLOR.soft },
      ]

      const rowsMarkup = names
        .map((entry, k) => {
          const y = QUARTET.y[k]
          const isChild = k === 2
          return (
            (isChild ? rbox(20, y - 15, 440, 23, 4, COLOR.pink, 'fill-opacity="0.06"') : '') +
            person(31, y - 3, isChild ? COLOR.pink : COLOR.soft, 0.068) +
            label(44, y + 1, entry.text, {
              color: isChild ? COLOR.ink : COLOR.soft,
              extra: isChild ? 'style="font-size:11.5px;font-weight:600"' : 'style="font-size:11.5px"',
            }) +
            inherited
              .map((b, i) => {
                const px = QUARTET.left + (i + 0.5) * QUARTET.step
                if (!isChild || i !== QUARTET.at) {
                  return base(px, y + 1, b, i === QUARTET.at ? COLOR.ink : COLOR.soft, i === QUARTET.at)
                }
                return (
                  fade(oldOp, base(px, y + 1, b, COLOR.ink, true)) +
                  fade(
                    newOp,
                    rbox(px - 7.5, y - 12, 15, 18, 3, COLOR.pink, `fill-opacity="0.24" stroke="${COLOR.pink}" stroke-opacity="0.82" stroke-width="1"`) +
                      base(px, y + 1, changed, COLOR.pink, true)
                  )
                )
              })
              .join('')
          )
        })
        .join('')

      const atX = QUARTET.left + (QUARTET.at + 0.5) * QUARTET.step
      stageB = fade(
        partB,
        label(14, 24, { en: 'Whole genomes of 1,902 quartet families', ko: '1,902가족 전체 유전체 해독' }, { color: COLOR.ink, role: 'head' }) +
          label(466, 24, { en: '~67 de novo variants / child', ko: '자녀당 새로 생긴 변이 약 67개' }, { anchor: 'end', color: COLOR.pink, role: 'meta' }) +
          // Compact promoter-gene header bar
          line(`M14 ${stripY}H466`, COLOR.dim, 1.4) +
          rbox(sProm0, stripY - 6, sProm1 - sProm0, 12, 3, COLOR.pink, `fill-opacity="0.34" stroke="${COLOR.pink}" stroke-opacity="0.72" stroke-width="0.9"`) +
          rbox(sProm1 + 1, stripY - 6, sGene1 - sProm1 - 1, 12, 3, COLOR.soft, 'fill-opacity="0.34"') +
          tssArrow(sProm1, stripY - 7, 11, 13) +
          label((sProm0 + sProm1) / 2, stripY - 12, { en: 'Promoter (2,000 bp)', ko: '프로모터 (2,000글자)' }, { anchor: 'middle', color: COLOR.pink, role: 'meta' }) +
          label((sProm1 + sGene1) / 2 + 5, stripY - 12, { en: 'Gene', ko: '유전자' }, { anchor: 'middle', color: COLOR.ink, role: 'meta' }) +
          `<path d="M${zoomFrom - 4} ${stripY + 7}h8L${n1(rightSeq)} 110H${QUARTET.left}Z" fill="url(#promoterrisk-cone-grad)"/>` +
          // Quartet alignment card
          rbox(14, 110, 452, 138, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
          rowsMarkup +
          // De novo callout under column
          fade(
            flip,
            line(`M${n1(atX)} 234V250`, COLOR.pink, 1, 'stroke-dasharray="2 2"') +
              rbox(atX - 112, 253, 224, 20, 10, COLOR.pink, `fill-opacity="0.14" stroke="${COLOR.pink}" stroke-opacity="0.62" stroke-width="0.9"`) +
              label(atX, 266.5, { en: 'New variant: absent in both parents', ko: '새로 생긴 변이: 부모에게 없던 글자' }, { anchor: 'middle', color: COLOR.pink, role: 'meta' })
          ) +
          fade(
            statsIn,
            label(14, 289, {
              en: 'Protein-truncating variants excluded (already linked to autism)',
              ko: '단백질을 중간에 끊는 변이는 관련성이 이미 뚜렷해 점수에서 제외',
            }, { color: COLOR.dim, role: 'meta' })
          )
      )
    }

    return fade(seen, stageA + stageB)
  }

  /** Act 2: 55,143 categories -> Lasso regression in 519 training families -> One child's risk score. */
  function learn(time: number): string {
    const seen = during(time, LEARN, TESTING)
    if (seen <= 0) return ''

    const filled = clamp((time - LEARN - 0.35) / 1.9)
    const noSingle = phaseOut(time, LEARN + 2.0, LEARN + 2.6) * (1 - phase(time, POINTS - 0.2, POINTS + 0.3))
    const chosen = phaseInOut(time, POINTS, POINTS + 0.85)
    const single = phaseInOut(time, CHILD, CHILD + 0.55)
    const { base: mid, dot } = COLUMNS
    const [win, rest]: Array<Array<[number, number]>> = [[], []]
    const [down, downRest]: Array<Array<[number, number]>> = [[], []]

    let blocks = ''
    groups.forEach((_, i) => {
      const kept = points[i] > 0
      range(Math.round(filled * stacks[i][0])).forEach((j) => (kept ? win : rest).push([x[i], mid - 5 - j * dot]))
      range(Math.round(filled * stacks[i][1])).forEach((j) => (kept ? down : downRest).push([x[i], mid + 5 + j * dot]))
      if (kept) {
        blocks += range(points[i])
          .map((j) => rbox(x[i] - 5.5, COLUMNS.points - 7 - j * 7.5, 11, 5.8, 1.5, COLOR.ink))
          .join('')
      }
    })

    const div1 = (x[5] + x[6]) / 2
    const div2 = (x[11] + x[12]) / 2
    const strength = 1 - 0.68 * chosen

    let out =
      // Header switches cleanly from Training (519 families) to Single child score
      fade(
        1 - single,
        label(14, 24, { en: '55,143 variant groups in 519 training families', ko: '519가족 변이를 55,143개 묶음으로 분류' }, { color: COLOR.ink, role: 'head' }) +
          label(466, 24, { en: '23 representative groups shown', ko: '대표 묶음 23개 예시' }, { anchor: 'end', color: COLOR.dim, role: 'meta' })
      ) +
      fade(
        single,
        label(14, 24, { en: 'De novo risk score for one child', ko: '한 자녀의 새로 생긴 변이 위험 점수' }, { color: COLOR.ink, role: 'head' }) +
          label(466, 24, { en: 'Weighted sum across categories', ko: '선택된 묶음 가중치 합산' }, { anchor: 'end', color: COLOR.pink, role: 'meta' })
      ) +
      // Main card container
      rbox(14, 38, 452, 212, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      line(`M${n1(div1)} 48V240M${n1(div2)} 48V240`, COLOR.faint, 0.9, 'stroke-dasharray="2 3"')

    // 519-family variant dot stacks
    out += fade(
      1 - single,
      dots(win, 1.9, COLOR.pink) +
        dots(down, 1.9, COLOR.soft) +
        fade(strength, dots(rest, 1.9, COLOR.pink) + dots(downRest, 1.9, COLOR.soft)) +
        line(`M22 ${mid}H458`, COLOR.dim, 0.9) +
        `<circle cx="26" cy="53" r="3" fill="${COLOR.pink}"/>` +
        label(34, 56.5, { en: 'Autistic children', ko: '자폐인 자녀' }, { color: COLOR.pink, role: 'meta' }) +
        `<circle cx="128" cy="53" r="3" fill="${COLOR.soft}"/>` +
        label(136, 56.5, { en: 'Siblings', ko: '형제자매' }, { color: COLOR.soft, role: 'meta' }) +
        fade(
          1 - chosen,
          label(456, 56.5, { en: 'Each column: one functional group', ko: '기둥 하나: 기능별 변이 묶음' }, { anchor: 'end', color: COLOR.dim, role: 'meta' })
        ) +
        fade(
          chosen,
          rbox(316, 44, 140, 18, 9, COLOR.ink, `fill-opacity="0.12" stroke="${COLOR.soft}" stroke-opacity="0.45" stroke-width="0.85"`) +
            label(386, 56.5, { en: 'Lasso weights (n = 519)', ko: 'Lasso 가중치 (519가족)' }, { anchor: 'middle', color: COLOR.ink, role: 'meta' })
        ) +
        // Callout before Lasso: no single noncoding group stands out
        fade(
          noSingle,
          rbox(262, 66, 194, 20, 4, COLOR.bg, `fill-opacity="0.90" stroke="${COLOR.dim}" stroke-opacity="0.55" stroke-width="0.85"`) +
            label(359, 79.5, { en: 'No single noncoding group stands out', ko: '유전자 바깥 단일 묶음 차이 미미' }, { anchor: 'middle', color: COLOR.soft, role: 'meta' })
        )
    )

    // Learned Lasso weight blocks
    out += fade(chosen, blocks)

    // 3 genomic partition labels along card bottom
    PARTS.forEach(({ name }, part) => {
      const own = x.filter((__, i) => groups[i].part === part)
      const [a, b] = [own[0] - 7, own[own.length - 1] + 7]
      out +=
        line(`M${n1(a)} ${COLUMNS.points + 4}H${n1(b)}`, COLOR.soft, 1) +
        label((a + b) / 2, COLUMNS.points + 20, name, {
          anchor: 'middle',
          color: part === PROMOTERS ? COLOR.pink : COLOR.ink,
          extra: 'style="font-size:11px;font-weight:500"',
        })
    })

    // Footer before single-child step
    out += fade(
      chosen * (1 - single),
      rbox(14, 268, 10, 6, 1.5, COLOR.ink) +
        label(29, 274.5, { en: 'Learned weight assigned to groups enriched in autistic children', ko: '자폐인 자녀에게 더 많은 묶음에 부여한 가중치' }, { color: COLOR.soft, role: 'meta' })
    )

    // Single child risk score calculation
    if (single > 0) {
      const lineY = 104
      const falling = phaseInOut(time, CHILD + 0.65, CHILD + 1.45)
      const added = phaseOut(time, CHILD + 1.65, CHILD + 2.2)
      const at = child.map((i): [number, number] => [x[i], mix(lineY, COLUMNS.points - 15 - 7.5 * points[i], falling)])
      const lit = child
        .map((i) =>
          range(points[i])
            .map((j) => rbox(x[i] - 5.5, COLUMNS.points - 7 - j * 7.5, 11, 5.8, 1.5, COLOR.pink))
            .join('')
        )
        .join('')
      const dropGuides = child
        .map((i) => line(`M${n1(x[i])} ${lineY}V${n1(COLUMNS.points - 12 - 7.5 * points[i])}`, COLOR.pink, 0.85, 'stroke-dasharray="2 3" opacity="0.45"'))
        .join('')

      out += fade(
        single,
        person(32, 68, COLOR.pink, 0.082) +
          label(48, 65, { en: 'One child’s de novo variants', ko: '한 자녀에게 새로 생긴 변이' }, { color: COLOR.ink, extra: 'style="font-size:12px;font-weight:600"' }) +
          label(48, 80, { en: 'Variants fall into weighted and unweighted groups', ko: '가중치가 있는 묶음과 없는 묶음에 분포' }, { color: COLOR.soft, role: 'meta' }) +
          line(`M24 ${lineY}H456`, COLOR.dim, 1.3) +
          fade(falling, dropGuides) +
          dots(at, 3.6, COLOR.pink) +
          fade(
            added,
            lit +
              label(14, 276, { en: 'Only variants in weighted groups add to the score', ko: '가중치가 있는 묶음의 변이만 점수에 더해짐' }, { color: COLOR.soft, role: 'meta' }) +
              rbox(314, 261, 152, 24, 12, COLOR.pink, `fill-opacity="0.16" stroke="${COLOR.pink}" stroke-opacity="0.72" stroke-width="1"`) +
              label(390, 277, { en: `Risk score: ${total} points`, ko: `위험 점수: ${total}점` }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:11.5px;font-weight:600"' })
          )
      )
    }

    return fade(seen, out)
  }

  /** Act 3: Independent validation in 1,383 held-out families (Fig. 2A forest plot). */
  function test(time: number): string {
    const seen = during(time, TESTING, ANIMALS)
    if (seen <= 0) return ''

    const splitIn = phaseOut(time, SPLIT, SPLIT + 0.45)
    const takeawayIn = phaseOut(time, SPLIT + 2.4, SPLIT + 3.0)

    let out =
      label(14, 24, { en: 'Independent test in 1,383 new families', ko: '나머지 1,383가족에서 위험 점수 검증' }, { color: COLOR.ink, role: 'head' }) +
      label(14, 40, { en: 'Mean score difference (autistic vs siblings, 95% interval)', ko: '자폐인 자녀와 형제자매의 평균 점수 차이 (95% 신뢰구간)' }, { color: COLOR.soft, role: 'meta' }) +
      // Main forest plot card
      rbox(14, 52, 452, 204, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      // Vertical grid and zero reference line
      line(`M${TEST.zero} 76V244`, COLOR.soft, 1.15, 'stroke-dasharray="3 4"') +
      line(`M314 76V244M380 76V244M446 76V244`, COLOR.faint, 0.75, 'opacity="0.55"') +
      label(TEST.zero, 69, { en: '0 (Siblings)', ko: '0 (형제자매)' }, { anchor: 'middle', color: COLOR.soft, role: 'meta' }) +
      label(452, 69, { en: 'Higher in autistic children', ko: '자폐인 자녀가 더 높음' }, { anchor: 'end', color: COLOR.pink, role: 'meta' }) +
      line(arrow([TEST.zero + 8, 244], [450, 244], 4.5), COLOR.dim, 0.95) +
      // Subtle horizontal guide between coding/noncoding and promoter split
      fade(splitIn, line(`M26 164H454`, COLOR.faint, 0.85, 'opacity="0.55"')) +
      // Bracket linking "Variants outside genes" to its two sub-partitions
      fade(splitIn, line(`M30 ${TEST.y[1] + 10}V${TEST.y[3] - 4}H42M30 ${TEST.y[2] - 4}H42`, COLOR.dim, 1.15))

    tests.forEach(({ name, indent, gap, error, clear }, k) => {
      const from = k < 2 ? TESTING + 0.5 + 1.2 * k : SPLIT + 0.35 + 1.25 * (k - 2)
      const appear = phaseOut(time, from, from + 0.4)
      if (appear <= 0) return
      const grown = phaseOut(time, from + 0.2, from + 0.95)
      const px = TEST.zero + scale * gap * grown
      const y = TEST.y[k]
      const cy = y - 4
      const color = clear ? COLOR.pink : COLOR.soft
      const reach = scale * error * grown
      const isProm = k === 2

      out += fade(
        appear,
        (isProm ? rbox(22, cy - 14, 436, 28, 4, COLOR.pink, 'fill-opacity="0.06"') : '') +
          label(26 + 22 * indent, y, name, {
            color: isProm ? COLOR.pink : clear ? COLOR.ink : COLOR.soft,
            extra: isProm ? 'style="font-size:12px;font-weight:600"' : 'style="font-size:12px"',
          }) +
          `<circle cx="${TEST.zero}" cy="${cy}" r="3.4" fill="${COLOR.soft}" opacity="0.7"/>` +
          line(`M${TEST.zero} ${cy}H${n1(px)}`, color, 1.6) +
          line(`M${n1(px - reach)} ${cy}H${n1(px + reach)}M${n1(px - reach)} ${cy - 5}v10M${n1(px + reach)} ${cy - 5}v10`, color, 1.5) +
          (clear ? `<circle cx="${n1(px)}" cy="${cy}" r="7.5" fill="${COLOR.pink}" fill-opacity="0.18"/>` : '') +
          `<circle cx="${n1(px)}" cy="${cy}" r="4.6" fill="${color}" stroke="${COLOR.bg}" stroke-width="1"/>` +
          (clear
            ? ''
            : fade(
                phaseOut(time, from + 0.95, from + 1.4),
                rbox(TEST.zero + 56, cy - 10, 114, 20, 10, COLOR.faint, `fill-opacity="0.48" stroke="${COLOR.dim}" stroke-opacity="0.55" stroke-width="0.85"`) +
                  label(TEST.zero + 113, cy + 3.5, { en: 'No clear difference', ko: '뚜렷한 차이 없음' }, { anchor: 'middle', color: COLOR.soft, role: 'meta' })
              ))
      )
    })

    out +=
      label(14, 278, { en: 'Learned in 519 families, tested in 1,383 new families', ko: '519가족 학습 모델을 1,383가족에서 독립 검증' }, { color: COLOR.dim, role: 'meta' }) +
      fade(
        takeawayIn,
        label(466, 278, { en: 'Promoters drive noncoding signal', ko: '비부호화 신호는 프로모터가 주도' }, { anchor: 'end', color: COLOR.pink, role: 'meta' })
      )

    return fade(seen, out)
  }

  /** Act 4: Evolutionarily conserved promoter sites across species + TF dimer docking + de novo hit. */
  function species(time: number): string {
    const seen = during(time, ANIMALS, CURVE)
    if (seen <= 0) return ''

    const entries: Array<{ name: Bilingual; id: string; scale: number; dy: number }> = [
      { name: { en: 'Human', ko: '사람' }, id: 'm-person-bust', scale: 0.074, dy: -4 },
      { name: { en: 'Primate', ko: '영장류' }, id: 'm-primate', scale: 0.082, dy: -4 },
      { name: { en: 'Mouse', ko: '생쥐' }, id: 'm-mouse-side', scale: 0.022, dy: -4 },
      { name: { en: 'Chicken', ko: '닭' }, id: 'm-chicken', scale: 0.088, dy: -5 },
    ]
    const px = (i: number) => ANIMAL.left + (i + 0.5) * ANIMAL.step
    const marked = phaseOut(time, ANIMALS + 0.75, ANIMALS + 1.35)
    const rawBind = clamp((time - BIND) / 0.65)
    const bind = phaseOut(time, BIND, BIND + 0.65)
    const snap = rawBind > 0 ? easeOutBack(rawBind, 0.9) : 0
    const hit = phaseOut(time, HIT, HIT + 0.45)
    const oldOp = Math.max(0, 1 - hit * 2.2)
    const newOp = Math.max(0, (hit - 0.45) * 1.95)
    const countIn = phaseOut(time, HIT + 0.7, HIT + 1.25)

    const a = px(ANIMAL.same[0]) - ANIMAL.step / 2
    const b = px(ANIMAL.same[1]) - ANIMAL.step / 2
    const mid = (a + b) / 2

    const consBars = range(ANIMAL.n)
      .map((i) => {
        const bh = 11 * consScore[i] * marked
        const isC = conserved(i)
        return bh > 0.4
          ? rbox(px(i) - 4.2, 248 - bh, 8.4, bh, 1.5, isC ? COLOR.ink : COLOR.dim, `fill-opacity="${isC ? '0.68' : '0.35'}"`)
          : ''
      })
      .join('')

    return fade(
      seen,
      label(14, 24, { en: 'Pinpointing sites inside the promoter', ko: '프로모터 안의 핵심 자리 탐색' }, { color: COLOR.ink, role: 'head' }) +
        label(14, 40, { en: 'Comparing promoter letters across animals reveals conserved regulatory motifs', ko: '여러 동물의 프로모터 서열을 비교해 보존된 조절 자리 확인' }, { color: COLOR.soft, role: 'meta' }) +
        // Alignment card
        rbox(14, 52, 452, 206, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        // Conserved motif highlight box
        fade(
          marked,
          rbox(a - 2, 120, b - a + 4, 113, 5, COLOR.ink, `fill-opacity="0.10" stroke="${COLOR.soft}" stroke-opacity="0.48" stroke-width="0.95"`) +
            label(28, 86, { en: 'Conserved motif', ko: '진화적 보존 구간' }, { color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
            label(28, 100, { en: 'Unchanged across species', ko: '여러 동물에서 글자 유지' }, { color: COLOR.soft, role: 'meta' }) +
            line(`M136 83H226V117`, COLOR.dim, 0.9, 'stroke-dasharray="2 2"') +
            `<circle cx="226" cy="117" r="2" fill="${COLOR.soft}"/>`
        ) +
        // Transcription factor dimer docking onto conserved motif
        fade(
          bind,
          placeMotif('m-tf-dimer', mid, mix(72, 96, snap), 0.25, { color: COLOR.pink }) +
            label(mid + 30, mix(66, 86, snap), { en: 'Transcription factor', ko: '전사인자' }, { color: COLOR.pink, role: 'head' }) +
            label(mid + 30, mix(80, 100, snap), { en: 'Controls gene expression', ko: '유전자 발현 조절 단백질' }, { color: COLOR.soft, role: 'meta' })
        ) +
        // 4 species sequence rows
        animals
          .map((row, k) => {
            const y = ANIMAL.y[k]
            const e = entries[k]
            return (
              placeMotif(e.id, 33, y + e.dy, e.scale, { color: k === 0 ? COLOR.ink : COLOR.soft }) +
              label(49, y + 1, e.name, {
                color: k === 0 ? COLOR.ink : COLOR.soft,
                extra: k === 0 ? 'style="font-size:11.5px;font-weight:600"' : 'style="font-size:11.5px"',
              }) +
              row
                .map((text, i) => {
                  const color = conserved(i) ? COLOR.ink : text === human[i] ? COLOR.soft : COLOR.dim
                  if (k || i !== ANIMAL.at) return base(px(i), y + 1, text, color, conserved(i))
                  return (
                    fade(oldOp, base(px(i), y + 1, text, color, true)) +
                    fade(
                      newOp,
                      rbox(px(i) - 7.8, y - 12, 15.6, 18, 3, COLOR.pink, `fill-opacity="0.28" stroke="${COLOR.pink}" stroke-opacity="0.88" stroke-width="1.1"`) +
                        base(px(i), y + 1, broken, COLOR.pink, true)
                    )
                  )
                })
                .join('')
            )
          })
          .join('') +
        // Conservation score track along bottom of alignment card
        fade(
          marked,
          label(49, 246, { en: 'Conservation', ko: '보존도' }, { color: COLOR.dim, role: 'meta' }) +
            line(`M114 248H446`, COLOR.faint, 0.8) +
            consBars
        ) +
        // Footer preview of published counts
        fade(
          countIn,
          label(14, 278, { en: 'Conserved promoter hits: 522 autistic vs 409 siblings', ko: '보존된 프로모터 변이: 자폐인 자녀 522개, 형제자매 409개' }, { color: COLOR.ink, role: 'meta' }) +
            label(466, 278, { en: 'De novo hit disrupts motif', ko: '새 변이가 결합 자리 교란' }, { anchor: 'end', color: COLOR.pink, role: 'meta' })
        )
    )
  }

  /** Act 5 & Act 6 (and Infinity): Spatial enrichment along 2,000 bp promoter + Effect size (~1.7%) & caveat. */
  function promoter(time: number): string {
    const seen = phaseInOut(time, CURVE - 0.25, CURVE + 0.35)
    if (seen <= 0) return ''

    const starts = [CURVE + 0.35, SITES, BOUND]
    const colors = [COLOR.soft, COLOR.ink, COLOR.pink]
    const done = starts.map((from) => clamp((time - from) / 1.45))
    const drawn = (k: number) => curves[k].slice(0, Math.max(1, Math.ceil(done[k] * curves[k].length)))
    const path = (k: number, clear: boolean) =>
      drawn(k)
        .slice(1)
        .map((p, i) => (p.clear === clear ? `M${n1(curves[k][i].x)} ${n1(curves[k][i].y)}L${n1(p.x)} ${n1(p.y)}` : ''))
        .join('')

    const far = X(PROMOTER)
    const near = X(FAR)
    const moving = done.findIndex((v) => v > 0 && v < 1)
    const distalLit = phaseOut(time, BOUND + 1.35, BOUND + 1.95)
    const lit = phaseOut(time, BOUND, BOUND + 0.55)
    const concl = phaseOut(time, CONCL, CONCL + 0.75)

    // Left plot card (x=14..304, y=50..272)
    let left =
      rbox(14, 50, 290, 222, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      // Distal 750–2,000 bp peak zone highlight
      fade(
        distalLit,
        `<rect x="${n1(far)}" y="${PLOT.top}" width="${n1(near - far)}" height="${n1(DNA - 6 - PLOT.top)}" rx="3" fill="url(#promoterrisk-distal-grad)"/>` +
          line(`M${n1(near)} ${PLOT.top}V${DNA - 6}`, COLOR.pink, 0.9, 'stroke-dasharray="3 3" opacity="0.55"') +
          rbox(far + 6, PLOT.base + 5, 118, 16, 8, COLOR.bg, `fill-opacity="0.88" stroke="${COLOR.pink}" stroke-opacity="0.55" stroke-width="0.85"`) +
          label(far + 65, PLOT.base + 16, { en: 'Peak: 750 to 2,000 bp', ko: '최대 구간: 750~2,000' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9.3px;font-weight:600"' })
      ) +
      // Grid lines & ratio Y-axis ticks
      line(`M${PLOT.left} ${n1(Y(2))}H${PLOT.right}`, COLOR.faint, 0.75, 'opacity="0.65"') +
      line(`M${PLOT.left} ${n1(Y(1.5))}H${PLOT.right}`, COLOR.faint, 0.7, 'opacity="0.45"') +
      line(`M${PLOT.left} ${PLOT.base}H${PLOT.right}`, COLOR.soft, 1, 'stroke-dasharray="3 4"') +
      line(`M${PLOT.left} ${PLOT.top}V${PLOT.floor}`, COLOR.dim, 0.8, 'opacity="0.55"') +
      label(PLOT.left - 5, Y(2) + 3.5, '2×', { anchor: 'end', color: COLOR.soft, role: 'meta' }) +
      label(PLOT.left - 5, Y(1.5) + 3.5, '1.5×', { anchor: 'end', color: COLOR.dim, role: 'meta' }) +
      label(PLOT.left - 5, PLOT.base + 3.5, '1×', { anchor: 'end', color: COLOR.soft, role: 'meta' }) +
      label(PLOT.left + 4, 62, { en: '↑ Autistic / sibling ratio', ko: '↑ 자폐 / 형제자매 비율' }, { color: COLOR.ink, extra: 'style="font-size:9.8px;font-weight:500"' }) +
      label(PLOT.right, PLOT.base + 12, { en: 'Equal', ko: '동일' }, { anchor: 'end', color: COLOR.dim, extra: 'style="font-size:9px"' })

    // Individual variant dot tracks
    shown.forEach((s, k) => {
      const color = k ? COLOR.soft : COLOR.pink
      left +=
        fade(1 - 0.75 * lit, dots(s.rest, 1.2, color)) +
        dots(s.bound, 1.25 + 0.8 * lit, color) +
        label(PLOT.right + 5, BANDS[k] + 3.5, k ? { en: 'Siblings', ko: '형제자매' } : { en: 'Autistic', ko: '자폐' }, {
          color,
          extra: 'style="font-size:9.5px;font-weight:500"',
        })
    })

    // 3 sliding-window ratio curves
    curves.forEach((_, k) => {
      if (done[k] <= 0) return
      const width = k === 2 ? 2.8 : k === 1 ? 1.9 : 1.5
      left +=
        line(path(k, true), colors[k], width) +
        line(path(k, false), colors[k], width, 'stroke-dasharray="0.1 5"')
    })

    // Scanning window bar while drawing a curve
    if (moving >= 0) {
      const px = mix(PLOT.left, PLOT.right, done[moving])
      left += rbox(
        Math.max(PLOT.left, px - 12),
        PLOT.top,
        Math.min(24, PLOT.right - px + 12),
        DNA - 8 - PLOT.top,
        2,
        COLOR.ink,
        'fill-opacity="0.11"'
      )
    }

    // Promoter + TSS + Gene schematic bar at bottom of plot card
    left +=
      rbox(PLOT.left, DNA - 4.5, PLOT.right - PLOT.left, 9, 2.5, COLOR.pink, `fill-opacity="0.32" stroke="${COLOR.pink}" stroke-opacity="0.68" stroke-width="0.85"`) +
      rbox(PLOT.right + 1, DNA - 4.5, PLOT.geneRight - PLOT.right - 1, 9, 2.5, COLOR.soft, 'fill-opacity="0.40"') +
      tssArrow(PLOT.right, DNA - 5, 11, 12) +
      label(PLOT.left, DNA + 17, '-2,000 bp', { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
      label(near, DNA + 17, '-750', { anchor: 'middle', color: distalLit > 0.4 ? COLOR.pink : COLOR.soft, extra: 'style="font-size:9.5px;font-weight:600"' }) +
      label(PLOT.right, DNA + 17, 'TSS', { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
      label((PLOT.right + PLOT.geneRight) / 2 + 12, DNA + 17, { en: 'Gene', ko: '유전자' }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
      label(PLOT.left, DNA + 30, { en: 'Dots: conserved variants (bold = TF-bound)', ko: '점: 보존 자리 변이 (진한 점: 전사인자 결합)' }, { color: COLOR.dim, extra: 'style="font-size:9px"' })

    // Right quantitative summary & caveat card (x=314..466, y=50..272)
    const rx = 314
    const rw = 152
    const innerL = rx + 11
    const innerR = rx + rw - 11
    const innerW = innerR - innerL
    const rowIn = starts.map((from) => phaseOut(time, from, from + 0.45))

    const right =
      rbox(rx, 50, rw, 222, 6, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(innerL, 67, { en: 'Promoter variant sets', ko: '프로모터 변이 묶음' }, { color: COLOR.soft, extra: 'style="font-size:10px;font-weight:600"' }) +
      // Row 1: All promoter sites
      fade(
        rowIn[0],
        line(`M${innerL} 82H${innerL + 12}`, COLOR.soft, 1.8, 'stroke-dasharray="0.1 4"') +
          label(innerL + 16, 85.5, { en: 'All sites', ko: '전체 자리' }, { color: COLOR.soft, extra: 'style="font-size:10.5px"' }) +
          label(innerR, 85.5, { en: '1.04×', ko: '1.04배' }, { anchor: 'end', color: COLOR.dim, role: 'meta' }) +
          label(innerL + 16, 98, { en: '3,458 vs 3,329', ko: '3,458 대 3,329' }, { color: COLOR.dim, extra: 'style="font-size:9.3px"' })
      ) +
      // Row 2: Conserved sites
      fade(
        rowIn[1],
        line(`M${innerL} 112H${innerL + 12}`, COLOR.ink, 2) +
          label(innerL + 16, 115.5, { en: 'Conserved', ko: '보존된 자리' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
          label(innerR, 115.5, { en: '1.28×', ko: '1.28배' }, { anchor: 'end', color: COLOR.ink, role: 'meta' }) +
          label(innerL + 16, 128, { en: '522 vs 409', ko: '522 대 409' }, { color: COLOR.soft, extra: 'style="font-size:9.3px"' })
      ) +
      // Row 3: Conserved + TF binding
      fade(
        rowIn[2],
        line(`M${innerL} 142H${innerL + 12}`, COLOR.pink, 2.8) +
          label(innerL + 16, 145.5, { en: 'Conserved + TF', ko: '보존 + 전사인자' }, { color: COLOR.pink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
          label(innerR, 145.5, { en: '~2×', ko: '~2배' }, { anchor: 'end', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:700"' }) +
          label(innerL + 16, 158, { en: '160 vs 103 (distal peak)', ko: '160 대 103 (원위부 최대)' }, { color: COLOR.soft, extra: 'style="font-size:9.3px"' })
      ) +
      // Act 6: Effect size (~1.7%) and scientific scope/caveat
      fade(
        concl,
        line(`M${innerL} 169H${innerR}`, COLOR.faint, 0.9) +
          label(innerL, 185, { en: 'Full score variance', ko: '전체 점수 설명력' }, { color: COLOR.ink, extra: 'style="font-size:10.3px;font-weight:600"' }) +
          label(innerR, 185, '~1.7%', { anchor: 'end', color: COLOR.pink, extra: 'style="font-size:11.5px;font-weight:700"' }) +
          rbox(innerL, 192, innerW, 9, 3, COLOR.faint, 'fill-opacity="0.55"') +
          rbox(innerL, 192, 4.5, 9, 2.2, COLOR.pink) +
          label(innerL, 213, { en: '1.7% of case-sibling diff.', ko: '자폐와 형제자매 차이의 1.7%' }, { color: COLOR.soft, extra: 'style="font-size:9.2px"' }) +
          line(`M${innerL} 222H${innerR}`, COLOR.faint, 0.75, 'opacity="0.6"') +
          label(innerL, 236, { en: 'Cannot classify one person', ko: '개인 자폐 여부 판별 불가' }, { color: COLOR.ink, extra: 'style="font-size:9.6px;font-weight:500"' }) +
          label(innerL, 250, { en: 'Active hits among 522', ko: '522개 중 핵심 변이 미확정' }, { color: COLOR.dim, extra: 'style="font-size:9.1px"' }) +
          label(innerL, 262, { en: 'unknown; needs replication', ko: '대규모 후속 검증 필요' }, { color: COLOR.dim, extra: 'style="font-size:9.1px"' })
      )

    const header =
      label(14, 24, { en: 'Enrichment along the 2,000 bp promoter', ko: '2,000글자 프로모터 위치별 변이 차이' }, { color: COLOR.ink, role: 'head' }) +
      fade(
        1 - concl,
        label(14, 40, {
          en: 'Sliding-window autistic/sibling ratio (solid: 95% CI > 1x, dotted: n.s.)',
          ko: '구간별 자폐인 자녀 대비 형제자매 비율 (실선: 뚜렷한 차이, 점선: 미미)',
        }, { color: COLOR.soft, role: 'meta' })
      ) +
      fade(
        concl,
        label(14, 40, {
          en: 'Strongest 750–2,000 bp upstream at TF sites; full score explains ~1.7%',
          ko: '유전자 750~2,000글자 앞 전사인자 자리 최대, 전체 설명력은 약 1.7%',
        }, { color: COLOR.soft, role: 'meta' })
      )

    const footer =
      label(14, 288, { en: 'An et al. (2018) Science, 1,902 quartet families', ko: 'An et al. (2018) Science, 1,902가족 분석' }, { color: COLOR.dim, role: 'meta' }) +
      label(466, 288, { en: 'Dotted: 95% CI includes 1x', ko: '점선: 뚜렷하지 않은 차이' }, { anchor: 'end', color: COLOR.dim, role: 'meta' })

    return fade(seen, header + left + right + footer)
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') + intro(time) + learn(time) + test(time) + species(time) + promoter(time),
    caption(time) {
      if (time < FAMILY) return { en: 'Only 1.5% of DNA encodes proteins; promoters control genes', ko: 'DNA의 1.5%만 단백질을 만들고 나머지는 조절에 관여' }
      if (time < LEARN) return { en: '1,902 quartet families: ~67 de novo variants per child', ko: '1,902가족 분석: 자녀당 부모에게 없는 변이 약 67개' }
      if (time < POINTS) return { en: '55,143 groups tested; no single noncoding group stands out', ko: '55,143개 묶음 분류, 유전자 바깥 단일 묶음 차이 미미' }
      if (time < CHILD) return { en: 'Lasso learns group weights in 519 training families', ko: '519가족 학습으로 차이가 나는 변이 묶음에 가중치 부여' }
      if (time < TESTING) return { en: 'Summing weighted variants into one de novo risk score', ko: '한 자녀의 새로 생긴 변이 가중치를 더해 위험 점수 산출' }
      if (time < SPLIT) return { en: 'Tested in 1,383 new families: genes and noncoding both add', ko: '나머지 1,383가족 검증: 유전자 안과 바깥 모두 기여' }
      if (time < ANIMALS) return { en: 'Promoters drive noncoding signal; other regions show none', ko: '유전자 바깥 신호는 프로모터가 주도, 나머지는 차이 없음' }
      if (time < BIND) return { en: 'Promoter signal concentrates at conserved animal sites', ko: '프로모터 차이는 여러 동물에서 보존된 자리에 집중' }
      if (time < CURVE) return { en: 'Stronger still where transcription factors bind to DNA', ko: '유전자를 조절하는 전사인자가 붙는 자리에서 차이 확대' }
      if (time < SITES) return { en: 'Across all 2,000 bp promoter sites, excess is minimal', ko: '2,000글자 프로모터 전체에서는 자폐인 자녀 초과가 미미' }
      if (time < BOUND) return { en: 'Conserved promoter sites: 522 autistic vs 409 sibling hits', ko: '보존된 자리 변이: 자폐인 자녀 522개, 형제자매 409개' }
      if (time < CONCL) return { en: 'TF-bound conserved sites peak 750 to 2,000 bp before genes', ko: '전사인자 보존 자리는 유전자 750~2,000글자 앞이 최대' }
      return { en: 'Score explains ~1.7%; not diagnostic and needs replication', ko: '전체 설명력은 약 1.7%, 개인 판별 불가하며 후속 검증 필요' }
    },
  }
}
