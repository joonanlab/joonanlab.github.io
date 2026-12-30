/**
 * Rare noncoding variants in autism and Alzheimer's disease, after CWAS-Plus (Kim et al., 2024).
 *
 * 1. Noncoding challenge & CWAS-Plus engine: rare variants outside protein-coding genes are too
 *    sparse to test one site at a time. CWAS-Plus (~50x faster than earlier CWAS, supporting
 *    user-supplied cell-type datasets) sorts variants into categories by 4 features: genomic
 *    region, functional/conservation annotation, cell type, and gene set.
 * 2. Autism (474,788 de novo variants in 4,354 autistic individuals vs 2,926 unaffected siblings):
 *    no single noncoding category passes multiple-testing correction, yet intergenic DNA shows an
 *    excess of categories leaning toward autism, led by conserved DNA, binding sites of proteins
 *    encoded by autism-linked genes, and genes expressed in astrocytes and fetal MGE-derived cells.
 * 3. Alzheimer's disease (rare variants in 734 patients vs 353 controls, with AD-specific switches
 *    and genes): no single category passes the strict cutoff, while 3' UTR categories linked to
 *    microglia regulatory switches stand out.
 * 4. Side-by-side synthesis & interpretive limits: distinct noncoding landscapes across the two
 *    conditions, small variance explained (~0.2% intergenic in autism; ~1.5% 3' UTR in AD),
 *    associations rather than causal proof, not individually diagnostic, and small AD cohort size.
 *
 * Synthetic variants and category counts model the burden patterns reported in the paper; plotted
 * dot positions and relative-risk shifts are illustrative simulations, not published effect sizes.
 */
import {
  COLOR, HALO, area, clamp, dots, label, line, mix, n1, phase, phaseInOut, phaseOut, placeMotif, range,
  type Bilingual, type Random, type Scene,
} from './core'
import { binomialP } from './noncoding'

const VARIANTS = 4200
const FRAMES = 30
const DRAWN = 44
const DRAWN_MARKED = 16

/** Normalized genomic regions along [0, 1] and synthetic share of variants per region. */
const REGIONS = [
  { share: 0.26, spans: [[0.02, 0.27]] }, // intergenic (between genes)
  { share: 0.14, spans: [[0.30, 0.39]] }, // promoter
  { share: 0.30, spans: [[0.45, 0.55], [0.61, 0.70]] }, // intron
  { share: 0.16, spans: [[0.76, 0.90]] }, // 3' UTR
  { share: 0.14, spans: [[0.92, 0.98]] }, // downstream
]
const EXONS: Array<[number, number]> = [
  [0.39, 0.45],
  [0.55, 0.61],
  [0.70, 0.76],
]
const UTR: [number, number] = [0.76, 0.90]
const ANNOTATED = 0.32
const CELL_TYPES = 6
const GENE_SETS = 4

/** Timeline in seconds (36.0s total = ~1.68x of original 21.4s). */
const T_GROUP = 3.5
const T_ASD = 8.2
const T_ASD_FALL = 8.7
const T_ASD_DONE = 14.1
const T_AD = 17.6
const T_AD_FALL = 18.2
const T_AD_DONE = 23.4
const T_COMPARE = 26.8
const T_SCOPE = 30.0
const END = 36.0

const DEFS =
  `<linearGradient id="cwas-rail-fade" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `<stop offset="12%" stop-color="${COLOR.faint}" stop-opacity="0.85"/>` +
  `<stop offset="88%" stop-color="${COLOR.faint}" stop-opacity="0.85"/>` +
  `<stop offset="100%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `</linearGradient>` +
  `<linearGradient id="cwas-pink-band" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0.18"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0.04"/>` +
  `</linearGradient>` +
  `<linearGradient id="cwas-peak-pink" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0.82"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0.20"/>` +
  `</linearGradient>` +
  `<linearGradient id="cwas-peak-bg" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0%" stop-color="${COLOR.dim}" stop-opacity="0.52"/>` +
  `<stop offset="100%" stop-color="${COLOR.faint}" stop-opacity="0.16"/>` +
  `</linearGradient>` +
  // Icon: evolutionarily conserved DNA blocks across species
  `<g id="cwas-ico-conserved">` +
  `<rect x="-6.5" y="-5.2" width="13" height="2" rx="1" fill="${COLOR.dim}" fill-opacity="0.55"/>` +
  `<rect x="-3.2" y="-5.2" width="6.4" height="2" rx="1" fill="currentColor"/>` +
  `<rect x="-6.5" y="-1" width="13" height="2" rx="1" fill="${COLOR.dim}" fill-opacity="0.55"/>` +
  `<rect x="-3.2" y="-1" width="6.4" height="2" rx="1" fill="currentColor"/>` +
  `<rect x="-6.5" y="3.2" width="13" height="2" rx="1" fill="${COLOR.dim}" fill-opacity="0.55"/>` +
  `<rect x="-3.2" y="3.2" width="6.4" height="2" rx="1" fill="currentColor"/>` +
  `</g>` +
  // Icon: ASD-linked protein binding onto regulatory DNA
  `<g id="cwas-ico-binding">` +
  `<path d="M-7 4.2H7" fill="none" stroke="${COLOR.soft}" stroke-width="1.4" stroke-linecap="round"/>` +
  `<rect x="-3.4" y="2.8" width="6.8" height="2.8" rx="1" fill="currentColor"/>` +
  `<path d="M-4.6 1.5C-5.4 -2.2 -2.6 -5.4 0 -4.8C2.6 -5.4 5.4 -2.2 4.6 1.5Z" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.15" stroke-linejoin="round"/>` +
  `</g>` +
  // Icon: stellate astrocyte / MGE-derived neural cell
  `<g id="cwas-ico-astro">` +
  `<path d="M0 0L0 -6.4M0 0L5.6 -3.2M0 0L5.2 3.8M0 0L-1.2 6.2M0 0L-5.8 2.6M0 0L-5.2 -3.6M2.8 -1.6L5.8 -0.6M-2.6 -1.8L-4.6 -5.4" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/>` +
  `<circle cx="0" cy="0" r="2.2" fill="currentColor"/>` +
  `</g>` +
  // Icon: 3' UTR noncoding tail at gene end
  `<g id="cwas-ico-utr">` +
  `<path d="M-7 0H7" fill="none" stroke="${COLOR.dim}" stroke-width="1.1" stroke-linecap="round"/>` +
  `<rect x="-6.5" y="-3.6" width="5.2" height="7.2" rx="1.4" fill="${COLOR.soft}" fill-opacity="0.72"/>` +
  `<rect x="-0.5" y="-2.2" width="6.8" height="4.4" rx="1.2" fill="currentColor"/>` +
  `<path d="M1.2 -4.8V-2.6M3.8 -4.8V-2.6" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round"/>` +
  `</g>` +
  // Icon: ramified microglial immune cell
  `<g id="cwas-ico-microglia">` +
  `<path d="M-2.4 0L-6.2 -2.6M-4.6 -1.5L-6.4 1.2M2.4 0L6.2 -2.2M4.4 -1.1L6.4 1.8M0 -1.8L1.6 -5.8M0 1.8L-1.8 5.8M-1.1 3.8L1.8 5.4" fill="none" stroke="currentColor" stroke-width="1.05" stroke-linecap="round"/>` +
  `<rect x="-2.8" y="-1.7" width="5.6" height="3.4" rx="1.7" fill="currentColor"/>` +
  `</g>` +
  // Icon: small cohort replication check
  `<g id="cwas-ico-cohort">` +
  `<circle cx="-3.8" cy="-2.2" r="1.7" fill="currentColor"/>` +
  `<circle cx="0.6" cy="-2.2" r="1.7" fill="${COLOR.soft}"/>` +
  `<circle cx="4.8" cy="-2.2" r="1.7" fill="none" stroke="${COLOR.dim}" stroke-width="1" stroke-dasharray="1.5 1.2"/>` +
  `<path d="M-6.2 4.2C-6.2 2 -1.4 2 -1.4 4.2M-1.8 4.2C-1.8 2 3 2 3 4.2" fill="none" stroke="${COLOR.soft}" stroke-width="1.1" stroke-linecap="round"/>` +
  `</g>`

interface Condition {
  region: number
  mark: [number, number]
  share: number
  title: Bilingual
  cohort: Bilingual
  shortName: Bilingual
  shortCohort: Bilingual
  up: Bilingual
  down: Bilingual
  left: Bilingual
  right: Bilingual
  place: Bilingual
  placeShort: Bilingual
  variance: string
  signalHead: Bilingual
  signals: Array<{ icon: string; title: Bilingual; sub: Bilingual }>
  signalFoot: Bilingual
  summaryTags: Bilingual
}

const CONDITIONS: Condition[] = [
  {
    region: 0,
    mark: [0.07, 0.22],
    share: 0.608,
    title: { en: 'Autism: 474,788 de novo variants', ko: '자폐: 부모에게 없는 새 변이 474,788개' },
    cohort: { en: '4,354 autistic vs 2,926 siblings', ko: '자폐인 4,354명, 형제자매 2,926명' },
    shortName: { en: 'Autism', ko: '자폐' },
    shortCohort: { en: '4,354 vs 2,926', ko: '4,354명 대 2,926명' },
    up: { en: '↑ Autistic', ko: '↑ 자폐인' },
    down: { en: '↓ Siblings', ko: '↓ 형제자매' },
    left: { en: '← Siblings', ko: '← 형제자매' },
    right: { en: 'Autistic →', ko: '자폐인 →' },
    place: { en: 'Conserved DNA between genes', ko: '유전자 사이의 보존된 DNA' },
    placeShort: { en: 'Intergenic DNA', ko: '유전자 사이 DNA' },
    variance: '~0.2%',
    signalHead: { en: 'Intergenic signals', ko: '유전자 사이 주요 신호' },
    signals: [
      {
        icon: 'cwas-ico-conserved',
        title: { en: 'Conserved DNA', ko: '진화적 보존 DNA' },
        sub: { en: 'Little evolutionary change', ko: '진화 중 변화가 적은 서열' },
      },
      {
        icon: 'cwas-ico-binding',
        title: { en: 'ASD protein sites', ko: '자폐 단백질 결합' },
        sub: { en: 'ASD-gene protein targets', ko: '자폐 유전자 단백질 자리' },
      },
      {
        icon: 'cwas-ico-astro',
        title: { en: 'Astrocytes & MGE', ko: 'Astrocyte, MGE' },
        sub: { en: 'Fetal MGE-derived cells', ko: '태아 MGE 유래 뇌세포' },
      },
    ],
    signalFoot: { en: 'Excess across many groups', ko: '여러 묶음에서 자폐 치우침' },
    summaryTags: {
      en: 'Conserved, ASD-protein, Astrocyte, MGE',
      ko: '보존 DNA, 자폐 단백질, Astrocyte, MGE',
    },
  },
  {
    region: 3,
    mark: [0.78, 0.89],
    share: 0.635,
    title: { en: 'Alzheimer’s disease: rare noncoding variants', ko: '알츠하이머병: 희귀 비암호화 변이' },
    cohort: { en: '734 patients vs 353 controls', ko: '환자 734명, 대조군 353명' },
    shortName: { en: 'Alzheimer’s disease', ko: '알츠하이머병' },
    shortCohort: { en: '734 vs 353', ko: '734명 대 353명' },
    up: { en: '↑ AD patients', ko: '↑ 환자' },
    down: { en: '↓ Controls', ko: '↓ 대조군' },
    left: { en: '← Controls', ko: '← 대조군' },
    right: { en: 'AD patients →', ko: '환자 →' },
    place: { en: 'Microglia switches in 3′ UTRs', ko: '3′ UTR의 microglia 스위치' },
    placeShort: { en: '3′ UTR switches', ko: '3′ UTR 스위치' },
    variance: '~1.5%',
    signalHead: { en: '3′ UTR signals', ko: '3′ UTR 주요 신호' },
    signals: [
      {
        icon: 'cwas-ico-utr',
        title: { en: '3′ UTR region', ko: '유전자 끝 3′ UTR' },
        sub: { en: 'Noncoding end of gene', ko: '단백질 비암호화 말단' },
      },
      {
        icon: 'cwas-ico-microglia',
        title: { en: 'Microglia switches', ko: 'Microglia 스위치' },
        sub: { en: 'Brain immune cells', ko: '뇌 면역세포 조절 영역' },
      },
      {
        icon: 'cwas-ico-cohort',
        title: { en: 'Small sample size', ko: '적은 표본 수' },
        sub: { en: 'Needs larger cohorts', ko: '더 큰 연구로 검증 필요' },
      },
    ],
    signalFoot: { en: 'Fits prior microglia links', ko: '기존 microglia 연구와 일치' },
    summaryTags: {
      en: '3′ UTR, Microglia switches (small cohort)',
      ko: '3′ UTR, Microglia 스위치 (소규모 표본)',
    },
  },
]

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

function pick(shares: number[], random: Random): number {
  let r = random()
  for (let i = 0; i < shares.length; i++) if ((r -= shares[i]) < 0) return i
  return shares.length - 1
}

interface Dot {
  rr: number
  p: number
  n: number
}

interface DrawnVariant {
  at: number
  isCase: boolean
  marked: boolean
  height: number
  order: number
}

function simulate({ region: target, mark, share }: Condition, random: Random) {
  // Each feature includes an "any" wildcard, as in CWAS, so a variant counts across multiple categories.
  const id = (r: number, a: number, t: number, g: number) =>
    ((r * 2 + a) * (CELL_TYPES + 1) + t) * (GENE_SETS + 1) + g
  const size = (REGIONS.length + 1) * 2 * (CELL_TYPES + 1) * (GENE_SETS + 1)
  const cases = new Array<number>(size).fill(0)
  const all = new Array<number>(size).fill(0)
  const measure = (): Dot[] =>
    all.map((n, key) => ({
      rr: Math.log2((cases[key] + 0.5) / (n - cases[key] + 0.5)),
      p: n ? -Math.log10(binomialP(cases[key], n)) : 0,
      n,
    }))
  const shares = REGIONS.map((r) => r.share)
  const frames: Dot[][] = [measure()]
  const shown: DrawnVariant[] = []

  let markedCount = 0
  for (let i = 0; i < VARIANTS; i++) {
    const region = pick(shares, random)
    const annotated = random() < ANNOTATED
    const marked = region === target && annotated
    const isCase = random() < (marked ? share : 0.5)
    const cellType = Math.floor(random() * CELL_TYPES)
    const geneSet = Math.floor(random() * GENE_SETS)
    for (const r of [region + 1, 0])
      for (const a of annotated ? [1, 0] : [0])
        for (const t of [cellType + 1, 0])
          for (const g of [geneSet + 1, 0]) {
            const key = id(r, a, t, g)
            all[key]++
            if (isCase) cases[key]++
          }
    if (marked ? markedCount++ % DRAWN_MARKED === 0 : i % DRAWN === 0) {
      const { spans } = REGIONS[region]
      const [from, to] = marked ? mark : spans[Math.floor(random() * spans.length)]
      let at = mix(from, to, random())
      while (!marked && at > mark[0] - 0.01 && at < mark[1] + 0.01) at = mix(from, to, random())
      shown.push({ at, isCase, marked, height: mix(0.36, 1, random()), order: i / VARIANTS })
    }
    if ((i + 1) % (VARIANTS / FRAMES) === 0) frames.push(measure())
  }

  const keep = range(size).filter((key) => all[key] >= 14)
  const markedSet = new Set(
    range(CELL_TYPES + 1).flatMap((t) => range(GENE_SETS + 1).map((g) => id(target + 1, 1, t, g)))
  )
  const last = frames[FRAMES]
  const threshold = -Math.log10(0.05 / keep.length)
  const own = keep.filter((key) => markedSet.has(key))
  const drawn = shown.filter((v) => v.marked)
  const above = drawn.filter((v) => v.isCase).length / drawn.length
  const clear =
    Math.abs(above - share) < 0.07 &&
    frames.every((frame) => keep.every((key) => frame[key].p < threshold - 0.16)) &&
    last[id(target + 1, 1, 0, 0)].p > 2.5 &&
    own.filter((key) => last[key].rr > 0).length >= 0.9 * own.length
  return { frames, shown, keep, marked: markedSet, threshold, clear }
}

export function create(random: Random): Scene {
  const parts = CONDITIONS.map((condition) => {
    let sim = simulate(condition, random)
    while (!sim.clear) sim = simulate(condition, random)
    const [from, to] = condition.mark
    const peaks = [
      [0.05, 0.018],
      [0.345, 0.026],
      [0.5, 0.018],
      [0.58, 0.015],
      [0.655, 0.019],
      [0.83, 0.024],
      [0.95, 0.018],
    ]
      .filter(([at]) => at < from - 0.03 || at > to + 0.03)
      .map(([at, width]) => ({ at, width, h: 0.24 + 0.36 * random() }))
    peaks.push({ at: (from + to) / 2, width: (to - from) / 3.1, h: 1 })
    const track = range(161).map(
      (i) => 0.04 + peaks.reduce((s, p) => s + p.h * Math.exp(-(((i / 160 - p.at) / p.width) ** 2)), 0)
    )
    return { condition, track, ...sim }
  })

  // Act 1 sparse noncoding variants on the illustrative locus
  const introVariants = [
    { at: 0.06, isCase: true, h: 14, t: 0.45 },
    { at: 0.12, isCase: false, h: 9, t: 0.72 },
    { at: 0.18, isCase: true, h: 18, t: 0.98 },
    { at: 0.24, isCase: true, h: 12, t: 1.25 },
    { at: 0.33, isCase: false, h: 10, t: 1.52 },
    { at: 0.49, isCase: true, h: 16, t: 1.78 },
    { at: 0.64, isCase: false, h: 9, t: 2.02 },
    { at: 0.80, isCase: true, h: 17, t: 2.28 },
    { at: 0.86, isCase: false, h: 8, t: 2.52 },
    { at: 0.95, isCase: true, h: 13, t: 2.76 },
  ]

  // Act 1b subtle matrix cells (5 cols x 6 rows = 30 category cells)
  const matrixCells = range(30).map((idx) => ({
    col: idx % 5,
    row: Math.floor(idx / 5),
    highlight: idx % 7 === 1 || idx === 11 || idx === 17 || idx === 22,
    delay: 0.05 * idx + 0.12 * random(),
  }))

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

  /** Shared gene structure ribbon: DNA backbone, TSS promoter arrow, 3 exons, 3' UTR. */
  function geneRibbon(left: number, right: number, dnaY: number, exonH: number, utrH: number): string {
    const x = (at: number) => mix(left, right, at)
    const tssX = x(0.39)
    const tssTop = dnaY - exonH / 2 - 5
    const tssArrow =
      `M${n1(tssX)} ${n1(dnaY - exonH / 2)}V${n1(tssTop)}H${n1(tssX + 8)}` +
      `M${n1(tssX + 5.5)} ${n1(tssTop - 2.3)}L${n1(tssX + 8)} ${n1(tssTop)}L${n1(tssX + 5.5)} ${n1(tssTop + 2.3)}`
    return (
      line(`M${n1(left)} ${n1(dnaY)}H${n1(right)}`, COLOR.dim, 1.15) +
      line(tssArrow, COLOR.soft, 1.05) +
      EXONS.map(([a, b]) => rbox(x(a), dnaY - exonH / 2, x(b) - x(a), exonH, 2, COLOR.soft)).join('') +
      rbox(x(UTR[0]), dnaY - utrH / 2, x(UTR[1]) - x(UTR[0]), utrH, 1.5, COLOR.soft, 'fill-opacity="0.72"')
    )
  }

  /** Signal track polygon along a horizontal baseline. */
  function signalCurve(track: number[], left: number, right: number, baseY: number, h: number, a: number, b: number): string {
    const x = (at: number) => mix(left, right, at)
    const pts = range(b - a + 1)
      .map((i) => `L${n1(x((a + i) / 160))} ${n1(baseY - h * Math.min(1, track[a + i]))}`)
      .join('')
    return `M${n1(x(a / 160))} ${n1(baseY)}${pts}V${n1(baseY)}Z`
  }

  /** Variant stems and heads along a DNA axis for a condition simulation. */
  function variantLollipops(
    shown: DrawnVariant[],
    left: number,
    right: number,
    dnaY: number,
    upH: number,
    downH: number,
    part: number,
    duration: number,
    compact = false
  ): string {
    if (part <= 0) return ''
    const x = (at: number) => mix(left, right, at)
    const stems = ['', '', '', '']
    const heads: Array<Array<[number, number]>> = [[], [], [], []]
    const fresh: Array<Array<[number, number]>> = [[], [], [], []]
    const baseOff = compact ? 3.5 : 5
    for (const v of shown) {
      const age = (part - v.order) * duration
      if (age < 0) continue
      const reach = baseOff + 2 + v.height * phase(age, 0, 0.28) * (v.isCase ? upH - baseOff - 2 : downH - baseOff - 2)
      const y = v.isCase ? dnaY - reach : dnaY + reach
      const kind = (v.isCase ? 0 : 1) + (v.marked ? 2 : 0)
      stems[kind] += `M${n1(x(v.at))} ${n1(dnaY + (v.isCase ? -baseOff : baseOff))}V${n1(y)}`
      ;(age < 0.5 && part < 1 && !compact ? fresh : heads)[kind].push([x(v.at), y])
    }
    const tones = [COLOR.ink, COLOR.soft, COLOR.pink, COLOR.soft]
    const rMain = compact ? 1.25 : 1.7
    const rFresh = compact ? 1.7 : 2.65
    let out = ''
    tones.forEach((color, kind) => {
      out +=
        line(stems[kind], color, compact ? 0.65 : 0.8, 'opacity="0.44"') +
        dots(heads[kind], rMain, color, 'opacity="0.86"') +
        dots(fresh[kind], rFresh, color)
    })
    return out
  }

  /** Category-wide burden scatter (log2 RR across, -log10 P up, dashed multiple-testing cutoff). */
  function burdenPlot(
    which: number,
    left: number,
    right: number,
    top: number,
    bottom: number,
    part: number,
    { compact = false, showCallout = 0 }: { compact?: boolean; showCallout?: number } = {}
  ): string {
    const { condition, frames, keep, marked, threshold } = parts[which]
    const zero = (left + right) / 2
    const rrSpan = 1.9
    const px = (rr: number) => zero + clamp(rr / rrSpan, -1, 1) * (zero - left - 5)
    const py = (p: number) => bottom - clamp(p / threshold, 0, 1.02) * (bottom - top)

    const f = clamp(part) * FRAMES
    const idx = Math.min(FRAMES - 1, Math.floor(f))
    const groups: Array<Array<[number, number]>> = [[], [], [], []]
    for (const key of keep) {
      const a = frames[idx][key]
      const b = frames[idx + 1][key]
      if (!b.n || part <= 0) continue
      groups[(b.n > 90 ? 1 : 0) + (marked.has(key) ? 2 : 0)].push([
        px(mix(a.rr, b.rr, f - idx)),
        py(mix(a.p, b.p, f - idx)),
      ])
    }

    const rSmall = compact ? 1.15 : 1.5
    const rBig = compact ? 1.75 : 2.3
    const rMarkSmall = compact ? 1.65 : 2.15
    const rMarkBig = compact ? 2.5 : 3.4

    let out =
      rbox(left, top, right - left, bottom - top, 4, COLOR.faint, 'fill-opacity="0.10"') +
      line(`M${n1(left)} ${n1(bottom)}H${n1(right)}`, COLOR.dim, 0.9) +
      line(`M${n1(zero)} ${n1(bottom)}V${n1(top + 4)}`, COLOR.faint, 0.9) +
      line(`M${n1(left)} ${n1(top)}H${n1(right)}`, COLOR.dim, 0.95, 'stroke-dasharray="3 3"') +
      label(
        left + 4,
        top - (compact ? 3 : 5),
        compact ? { en: 'Cutoff', ko: '유의 기준' } : { en: 'Multiple-testing cutoff', ko: '다중검정 유의 기준' },
        { color: COLOR.dim, extra: `style="font-size:${compact ? '8.5' : '9.5'}px"` }
      ) +
      (compact
        ? ''
        : label(right, top - 5, '-log10 P', { anchor: 'end', color: COLOR.dim, extra: 'style="font-size:9px"' })) +
      dots(groups[0], rSmall, COLOR.soft, 'opacity="0.38"') +
      dots(groups[1], rBig, COLOR.soft, 'opacity="0.52"') +
      dots(groups[2], rMarkSmall, COLOR.pink, 'opacity="0.90"') +
      dots(groups[3], rMarkBig, COLOR.pink)

    // Place multi-category callouts in the unobstructed upper-left sky so right-side pink dots stay 100% clear
    if (!compact && showCallout > 0) {
      const ax0 = left + 6
      const ax1 = zero - 8
      const ay = top + 45
      out += fade(
        showCallout,
        label(ax0, top + 17, { en: 'No single group passes', ko: '단일 묶음은 기준 미달' }, {
          color: COLOR.soft,
          extra: `style="font-size:9.3px" ${HALO}`,
        }) +
          label(
            ax0,
            top + 33,
            which === 0
              ? { en: 'More groups lean right', ko: '자폐 쪽 묶음이 우연 초과' }
              : { en: '3′ UTR groups lean right', ko: '3′ UTR 묶음이 환자 우세' },
            { color: COLOR.pink, extra: `style="font-size:9.3px;font-weight:600" ${HALO}` }
          ) +
          line(
            `M${n1(ax0)} ${n1(ay)}H${n1(ax1)}M${n1(ax1 - 4)} ${n1(ay - 2.5)}L${n1(ax1)} ${n1(ay)}L${n1(ax1 - 4)} ${n1(ay + 2.5)}`,
            COLOR.pink,
            1.15,
            'opacity="0.82"'
          )
      )
    }

    // X-axis labels
    const axisY = bottom + (compact ? 12 : 15)
    out +=
      label(left, axisY, condition.left, {
        color: COLOR.soft,
        extra: `style="font-size:${compact ? '9' : '10'}px"`,
      }) +
      (compact
        ? ''
        : label(zero, axisY, { en: 'Relative risk', ko: '상대 위험' }, {
            anchor: 'middle',
            color: COLOR.dim,
            extra: 'style="font-size:9.5px"',
          })) +
      label(right, axisY, condition.right, {
        anchor: 'end',
        color: COLOR.ink,
        extra: `style="font-size:${compact ? '9' : '10'}px;font-weight:500"`,
      })

    return out
  }

  /** Act 1 (0.0s - 8.2s): Rare noncoding variants & CWAS-Plus 4-feature category matrix. */
  function actIntro(time: number): string {
    const shown = phaseOut(time, 0, 0.45) * (1 - phaseInOut(time, T_ASD - 0.35, T_ASD + 0.25))
    if (shown <= 0) return ''

    const phaseB = phaseInOut(time, T_GROUP - 0.2, T_GROUP + 0.55)
    const phaseA = 1 - phaseB
    const locusL = 28
    const locusR = 452
    const dnaY = 66
    const x = (at: number) => mix(locusL, locusR, at)

    // Top header
    let out =
      label(16, 22, { en: 'CWAS-Plus: rare noncoding variants', ko: 'CWAS-Plus: 유전자 바깥 희귀 변이' }, {
        color: COLOR.ink,
        role: 'head',
      }) +
      fade(
        phaseA,
        label(464, 22, { en: 'Most DNA lies outside genes', ko: '대부분의 DNA는 유전자 바깥' }, {
          anchor: 'end',
          color: COLOR.soft,
          role: 'meta',
        })
      ) +
      fade(
        phaseB,
        label(464, 22, { en: '~50× faster than earlier CWAS', ko: '이전 버전보다 약 50배 빠름' }, {
          anchor: 'end',
          color: COLOR.pink,
          role: 'meta',
          extra: 'style="font-weight:600"',
        })
      )

    // Top genomic locus card (shared across Act 1a & 1b)
    const introTrack = parts[0].track
    out +=
      rbox(16, 32, 448, 84, 6, COLOR.faint, `fill-opacity="0.11" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      area(signalCurve(introTrack, locusL, locusR, 112, 11, 0, 160), 'url(#cwas-peak-bg)') +
      geneRibbon(locusL, locusR, dnaY, 10, 5.5) +
      label(x(0.14), 108, { en: 'Intergenic', ko: '유전자 사이' }, { anchor: 'middle', color: COLOR.soft, extra: `style="font-size:9px" ${HALO}` }) +
      label(x(0.345), 108, { en: 'Promoter', ko: '프로모터' }, { anchor: 'middle', color: COLOR.dim, extra: `style="font-size:9px" ${HALO}` }) +
      label(x(0.575), 108, { en: 'Exons & introns', ko: '엑손과 인트론' }, { anchor: 'middle', color: COLOR.dim, extra: `style="font-size:9px" ${HALO}` }) +
      label(x(0.83), 108, '3′ UTR', { anchor: 'middle', color: COLOR.soft, extra: `style="font-size:9px" ${HALO}` })

    // Sparse rare variants popping onto distinct noncoding coordinates
    introVariants.forEach((v) => {
      const pop = phaseOut(time, v.t, v.t + 0.35)
      if (pop <= 0) return
      const vx = x(v.at)
      const col = v.isCase ? COLOR.pink : COLOR.soft
      const yEnd = v.isCase ? dnaY - 5 - v.h * pop : dnaY + 5 + v.h * pop
      out +=
        line(`M${n1(vx)} ${n1(dnaY + (v.isCase ? -5 : 5))}V${n1(yEnd)}`, col, 0.9, 'opacity="0.58"') +
        `<circle cx="${n1(vx)}" cy="${n1(yEnd)}" r="${n1(2.2 * pop)}" fill="${col}"/>` +
        fade(
          phaseA * phase(pop, 0.6, 1),
          label(vx, v.isCase ? yEnd - 4 : yEnd + 9, '1', {
            anchor: 'middle',
            color: COLOR.dim,
            extra: 'style="font-size:8.2px"',
          })
        )
    })

    // Act 1a (0.4s - 3.6s): Single-site sparsity vs feature-based pooling contrast
    if (phaseA > 0) {
      const leftIn = phaseOut(time, 0.65, 1.35)
      const rightIn = phaseOut(time, 1.65, 2.35)
      const lociX = [46, 82, 118, 154, 190]
      let singleSites = ''
      lociX.forEach((lx, i) => {
        const isCase = i !== 1 && i !== 3
        singleSites +=
          rbox(lx - 12, 174, 24, 34, 4, COLOR.faint, `fill-opacity="0.24" stroke="${COLOR.faint}" stroke-width="0.8"`) +
          `<circle cx="${lx}" cy="${isCase ? 185 : 197}" r="2.6" fill="${isCase ? COLOR.pink : COLOR.soft}"/>` +
          label(lx, 222, isCase ? '1 vs 0' : '0 vs 1', { anchor: 'middle', color: COLOR.dim, extra: 'style="font-size:8.5px"' })
      })

      const poolIn = phaseOut(time, 1.9, 2.8)
      const casePool: Array<[number, number]> = range(14).map((i) => [274 + (i % 7) * 9, 182 + Math.floor(i / 7) * 9])
      const ctrlPool: Array<[number, number]> = range(8).map((i) => [366 + (i % 4) * 9, 182 + Math.floor(i / 4) * 9])

      out += fade(
        phaseA,
        fade(
          leftIn,
          rbox(16, 128, 214, 144, 6, COLOR.faint, `fill-opacity="0.11" stroke="${COLOR.faint}" stroke-width="0.9"`) +
            label(28, 147, { en: 'One site at a time', ko: '한 자리씩 비교할 때' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
            label(28, 161, { en: 'Found in only 1 or a few people', ko: '한두 사람에게만 나타나는 변이' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
            singleSites +
            label(28, 246, { en: 'Too sparse for statistical power', ko: '너무 드물어 차이를 알기 어려움' }, { color: COLOR.dim, role: 'meta' })
        ) +
          fade(
            rightIn,
            rbox(242, 128, 222, 144, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.pink}" stroke-opacity="0.38" stroke-width="0.9"`) +
              label(254, 147, { en: 'Grouped by shared features', ko: '공통 특성으로 묶어 비교' }, { color: COLOR.pink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
              label(254, 161, { en: 'Variants in similar switches pool together', ko: '비슷한 스위치 변이를 한 묶음으로 집계' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
              rbox(262, 172, 82, 36, 4, COLOR.pink, `fill-opacity="0.12" stroke="${COLOR.pink}" stroke-opacity="0.45" stroke-width="0.85"`) +
              rbox(356, 172, 56, 36, 4, COLOR.faint, `fill-opacity="0.28" stroke="${COLOR.dim}" stroke-opacity="0.45" stroke-width="0.85"`) +
              fade(poolIn, dots(casePool, 2.2, COLOR.pink) + dots(ctrlPool, 2.2, COLOR.soft, 'opacity="0.85"')) +
              label(303, 222, { en: 'Cases', ko: '질환군' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9.2px;font-weight:600"' }) +
              label(384, 222, { en: 'Controls', ko: '대조군' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9.2px"' }) +
              label(254, 246, { en: 'Tests group-by-group burden', ko: '묶음마다 변이 수 차이를 검정' }, { color: COLOR.ink, role: 'meta' })
          )
      )
    }

    // Act 1b (3.5s - 8.2s): 4-Feature CWAS-Plus Category Matrix + 50x speed & custom cell data
    if (phaseB > 0) {
      const features: Array<{ num: string; title: Bilingual; items: Bilingual[]; accent?: boolean }> = [
        {
          num: '1',
          title: { en: 'Region', ko: '위치' },
          items: [
            { en: 'Intergenic', ko: '유전자 사이' },
            { en: 'Promoter', ko: '프로모터' },
            { en: 'Intron', ko: '인트론' },
            { en: '3′ UTR', ko: '3′ UTR' },
          ],
        },
        {
          num: '2',
          title: { en: 'Function', ko: '기능' },
          items: [
            { en: 'Conserved', ko: '보존 서열' },
            { en: 'Switches', ko: '조절 스위치' },
            { en: 'TF binding', ko: '단백질 결합' },
          ],
        },
        {
          num: '3',
          title: { en: 'Cell type', ko: '세포' },
          items: [
            { en: 'Astrocyte', ko: 'Astrocyte' },
            { en: 'MGE cells', ko: 'MGE 세포' },
            { en: 'Microglia', ko: 'Microglia' },
            { en: '+ Custom', ko: '+ 연구자 자료' },
          ],
          accent: true,
        },
        {
          num: '4',
          title: { en: 'Gene set', ko: '유전자군' },
          items: [
            { en: 'ASD-linked', ko: '자폐 관련' },
            { en: 'AD-altered', ko: '알츠하이머' },
            { en: 'Brain genes', ko: '뇌 발현' },
          ],
        },
      ]

      const cardW = 81
      const gap = 10
      const startX = 16
      const cardY = 132
      const cardH = 104
      let pillars = ''

      features.forEach((feat, i) => {
        const cx = startX + i * (cardW + gap)
        const midX = cx + cardW / 2
        const fIn = phaseOut(time, T_GROUP + 0.25 + i * 0.26, T_GROUP + 0.72 + i * 0.26)
        const srcX = mix(80, 390, i / 3)
        // Curved routing filament from DNA strip to each feature card
        pillars += fade(
          fIn,
          line(`M${n1(srcX)} 116C${n1(srcX)} 124 ${n1(midX)} 123 ${n1(midX)} ${cardY}`, feat.accent ? COLOR.pink : COLOR.dim, 0.9, 'opacity="0.55"') +
            rbox(
              cx,
              cardY,
              cardW,
              cardH,
              5,
              feat.accent ? COLOR.pink : COLOR.faint,
              `fill-opacity="${feat.accent ? '0.09' : '0.13'}" stroke="${feat.accent ? COLOR.pink : COLOR.faint}" stroke-opacity="${feat.accent ? '0.52' : '0.95'}" stroke-width="0.9"`
            ) +
            label(midX, cardY + 17, { en: `${feat.num}. ${feat.title.en}`, ko: `${feat.num}. ${feat.title.ko}` }, {
              anchor: 'middle',
              color: feat.accent ? COLOR.pink : COLOR.ink,
              extra: 'style="font-size:10.5px;font-weight:600"',
            }) +
            line(`M${n1(cx + 8)} ${cardY + 23}H${n1(cx + cardW - 8)}`, COLOR.faint, 0.8) +
            feat.items
              .map((item, k) => {
                const isCustom = feat.accent && k === 3
                return label(midX, cardY + 38 + k * 17, item, {
                  anchor: 'middle',
                  color: isCustom ? COLOR.pink : COLOR.soft,
                  extra: `style="font-size:9.3px${isCustom ? ';font-weight:600' : ''}"`,
                })
              })
              .join('')
        )
        if (i < 3) {
          pillars += fade(
            fIn,
            label(cx + cardW + gap / 2, cardY + 55, '×', {
              anchor: 'middle',
              color: COLOR.dim,
              extra: 'style="font-size:11px;font-weight:600"',
            })
          )
        }
      })

      // Arrow to Categories output card
      const outIn = phaseOut(time, T_GROUP + 1.35, T_GROUP + 1.95)
      const outX = 386
      const outW = 78
      let cells = ''
      matrixCells.forEach((cell) => {
        const cIn = phaseOut(time, T_GROUP + 1.55 + cell.delay, T_GROUP + 1.9 + cell.delay)
        if (cIn <= 0) return
        const mx = outX + 11 + cell.col * 11.5
        const my = cardY + 29 + cell.row * 9.5
        cells += rbox(
          mx,
          my,
          9,
          7.2,
          1.8,
          cell.highlight ? COLOR.pink : COLOR.soft,
          `fill-opacity="${(cIn * (cell.highlight ? 0.82 : 0.28)).toFixed(2)}"`
        )
      })

      const badgesIn = phaseOut(time, T_GROUP + 2.2, T_GROUP + 2.85)
      out += fade(
        phaseB,
        pillars +
          fade(
            outIn,
            line('M373 184H382M379.5 181.5L382 184L379.5 186.5', COLOR.pink, 1.15) +
              rbox(outX, cardY, outW, cardH, 5, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.dim}" stroke-width="0.95"`) +
              label(outX + outW / 2, cardY + 17, { en: 'Categories', ko: '변이 묶음' }, {
                anchor: 'middle',
                color: COLOR.ink,
                extra: 'style="font-size:10.5px;font-weight:600"',
              }) +
              line(`M${outX + 8} ${cardY + 23}H${outX + outW - 8}`, COLOR.faint, 0.8) +
              cells +
              label(outX + outW / 2, cardY + 98, { en: 'Burden test', ko: '묶음별 검정' }, {
                anchor: 'middle',
                color: COLOR.pink,
                extra: 'style="font-size:9px;font-weight:600"',
              })
          ) +
          fade(
            badgesIn,
            rbox(16, 246, 218, 24, 5, COLOR.pink, `fill-opacity="0.10" stroke="${COLOR.pink}" stroke-opacity="0.42" stroke-width="0.85"`) +
              label(125, 261.5, { en: 'Speed: ~50× faster than prior CWAS', ko: '속도: 기존 프로그램보다 약 50배 빠름' }, {
                anchor: 'middle',
                color: COLOR.pink,
                extra: 'style="font-size:9.8px;font-weight:600"',
              }) +
              rbox(244, 246, 220, 24, 5, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.dim}" stroke-opacity="0.55" stroke-width="0.85"`) +
              label(354, 261.5, { en: 'Extensible: add your own cell-type data', ko: '확장성: 연구자 세포 자료를 넣어 적용' }, {
                anchor: 'middle',
                color: COLOR.ink,
                extra: 'style="font-size:9.8px;font-weight:500"',
              })
          )
      )
    }

    out += label(
      16,
      290,
      {
        en: 'Each rare variant joins every category matching its features',
        ko: '희귀 변이 하나가 특성이 맞는 모든 묶음에 함께 포함됨',
      },
      { color: COLOR.dim, role: 'meta' }
    )

    return fade(shown, out)
  }

  /** Acts 2 & 3: Full-width condition analysis (Autism or Alzheimer's disease). */
  function actCondition(which: 0 | 1, time: number, tStart: number, tFall: number, tDone: number, tEnd: number): string {
    const shown =
      phaseInOut(time, tStart - 0.15, tStart + 0.45) * (1 - phaseInOut(time, tEnd - 0.35, tEnd + 0.25))
    if (shown <= 0) return ''

    const { condition, track, shown: variants } = parts[which]
    const part = clamp((time - tFall) / (tDone - tFall))
    const calloutIn = phaseOut(time, tDone - 0.55, tDone + 0.25)
    const sigCardIn = phaseOut(time, tDone - 0.75, tDone - 0.05)

    const locusL = 28
    const locusR = 452
    const dnaY = 62
    const trackBase = 100
    const trackH = 14
    const x = (at: number) => mix(locusL, locusR, at)
    const [from, to] = condition.mark

    // Place ↑/↓ labels on the side opposite to the highlighted pink zone
    const labelOnRight = which === 0
    const udX = labelOnRight ? 452 : 24
    const udAnchor = labelOnRight ? 'end' : 'start'
    const placeX = which === 0 ? 24 : 452
    const placeAnchor = which === 0 ? 'start' : 'end'

    // Header
    let out =
      label(16, 20, condition.title, { color: COLOR.ink, role: 'head' }) +
      label(464, 20, condition.cohort, { anchor: 'end', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' })

    // Top genomic card
    out +=
      rbox(16, 30, 448, 85, 6, COLOR.faint, `fill-opacity="0.10" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      rbox(x(from), 32, x(to) - x(from), trackBase - 32, 3, 'url(#cwas-pink-band)') +
      area(signalCurve(track, locusL, locusR, trackBase, trackH, 0, 160), 'url(#cwas-peak-bg)') +
      area(
        signalCurve(track, locusL, locusR, trackBase, trackH, Math.round(from * 160), Math.round(to * 160)),
        'url(#cwas-peak-pink)'
      ) +
      geneRibbon(locusL, locusR, dnaY, 10, 5.5) +
      variantLollipops(variants, locusL, locusR, dnaY, 21, 17, part, tDone - tFall) +
      label(udX, 42, condition.up, {
        anchor: udAnchor,
        color: COLOR.pink,
        extra: `style="font-size:9.8px;font-weight:600" ${HALO}`,
      }) +
      label(udX, 85, condition.down, {
        anchor: udAnchor,
        color: COLOR.soft,
        extra: `style="font-size:9.5px" ${HALO}`,
      }) +
      label(placeX, 110, condition.place, {
        anchor: placeAnchor,
        color: COLOR.pink,
        extra: `style="font-size:9.8px;font-weight:600" ${HALO}`,
      })

    // In AD act, place custom-data pill in the open bottom-left zone below the variant stems
    if (which === 1) {
      const plugIn = phaseOut(time, tStart + 0.25, tStart + 0.85)
      out += fade(
        plugIn,
        rbox(24, 96, 158, 15, 7.5, COLOR.bg) +
          rbox(24, 96, 158, 15, 7.5, COLOR.faint, `fill-opacity="0.22" stroke="${COLOR.dim}" stroke-opacity="0.55" stroke-width="0.8"`) +
          label(103, 106.5, { en: '+ AD switches & gene data', ko: '+ 알츠하이머병 스위치 자료' }, {
            anchor: 'middle',
            color: COLOR.ink,
            extra: 'style="font-size:8.9px;font-weight:500"',
          })
      )
    }

    // Bottom Left: Category-wide burden volcano card
    out +=
      rbox(16, 124, 288, 150, 6, COLOR.faint, `fill-opacity="0.11" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      burdenPlot(which, 28, 294, 146, 244, part, { showCallout: calloutIn })

    // Bottom Right: Standout biological signals card
    const sx = 314
    const sw = 150
    let sigRows = ''
    condition.signals.forEach((sig, i) => {
      const rIn = phaseOut(time, tDone - 0.5 + i * 0.38, tDone + 0.05 + i * 0.38)
      const ry = 169 + i * 31
      sigRows += fade(
        rIn,
        placeMotif(sig.icon, sx + 16, ry + 1, 1, { color: i === 2 && which === 1 ? COLOR.soft : COLOR.pink }) +
          label(sx + 30, ry - 1, sig.title, {
            color: COLOR.ink,
            extra: 'style="font-size:10.3px;font-weight:600"',
          }) +
          label(sx + 30, ry + 10.5, sig.sub, {
            color: COLOR.dim,
            extra: 'style="font-size:8.8px"',
          })
      )
    })

    out += fade(
      sigCardIn,
      rbox(sx, 124, sw, 150, 6, COLOR.faint, `fill-opacity="0.13" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(sx + 11, 143, condition.signalHead, {
          color: COLOR.pink,
          extra: 'style="font-size:11px;font-weight:600"',
        }) +
        line(`M${sx + 11} 150H${sx + sw - 11}`, COLOR.faint, 0.85) +
        sigRows +
        line(`M${sx + 11} 251H${sx + sw - 11}`, COLOR.faint, 0.85) +
        fade(
          calloutIn,
          label(sx + 11, 265, condition.signalFoot, {
            color: which === 0 ? COLOR.pink : COLOR.soft,
            extra: 'style="font-size:9.3px;font-weight:500"',
          })
        )
    )

    out += label(
      16,
      290,
      {
        en: 'One dot is one variant category; simulated pattern after Kim et al. (2024)',
        ko: '점 하나가 변이 묶음 하나, 논문 결과를 모의 자료로 표현',
      },
      { color: COLOR.dim, role: 'meta' }
    )

    return fade(shown, out)
  }

  /** Acts 4 & 5 (26.8s - 36.0s & Infinity): Side-by-side comparison + variance explained & limits. */
  function actCompare(time: number): string {
    const shown = phaseInOut(time, T_COMPARE - 0.15, T_COMPARE + 0.5)
    if (shown <= 0) return ''

    const leftIn = phaseOut(time, T_COMPARE + 0.05, T_COMPARE + 0.65)
    const rightIn = phaseOut(time, T_COMPARE + 0.35, T_COMPARE + 0.95)
    const scopeIn = phaseOut(time, T_SCOPE, T_SCOPE + 0.75)
    const bar1 = phaseOut(time, T_SCOPE + 0.45, T_SCOPE + 1.15)
    const bar2 = phaseOut(time, T_SCOPE + 0.85, T_SCOPE + 1.55)
    const caveatIn = phaseOut(time, T_SCOPE + 1.85, T_SCOPE + 2.65)

    let out =
      label(
        16,
        20,
        {
          en: 'Two conditions, distinct noncoding signals',
          ko: '두 질환에서 서로 다르게 나타난 비암호화 신호',
        },
        { color: COLOR.ink, role: 'head' }
      ) +
      label(464, 20, { en: 'CWAS-Plus (~50× faster)', ko: 'CWAS-Plus (약 50배 고속)' }, {
        anchor: 'end',
        color: COLOR.dim,
        role: 'meta',
      })

    const cards: Array<{ which: 0 | 1; x: number; vis: number }> = [
      { which: 0, x: 16, vis: leftIn },
      { which: 1, x: 246, vis: rightIn },
    ]

    cards.forEach(({ which, x: cx, vis }) => {
      const { condition, track, shown: variants } = parts[which]
      const w = 218
      const innerL = cx + 10
      const innerR = cx + w - 10
      const dnaY = 66
      const trackBase = 81
      const lx = (at: number) => mix(innerL, innerR, at)
      const [from, to] = condition.mark

      out += fade(
        vis,
        rbox(cx, 30, w, 174, 6, COLOR.faint, `fill-opacity="0.11" stroke="${COLOR.faint}" stroke-width="0.9"`) +
          label(innerL, 46, condition.shortName, {
            color: COLOR.ink,
            extra: 'style="font-size:11.5px;font-weight:600"',
          }) +
          label(innerR, 46, condition.shortCohort, {
            anchor: 'end',
            color: COLOR.soft,
            extra: 'style="font-size:9.3px"',
          }) +
          // Mini genomic ribbon
          rbox(lx(from), 53, lx(to) - lx(from), trackBase - 53, 2, 'url(#cwas-pink-band)') +
          area(signalCurve(track, innerL, innerR, trackBase, 9, 0, 160), 'url(#cwas-peak-bg)') +
          area(
            signalCurve(track, innerL, innerR, trackBase, 9, Math.round(from * 160), Math.round(to * 160)),
            'url(#cwas-peak-pink)'
          ) +
          geneRibbon(innerL, innerR, dnaY, 7, 4) +
          variantLollipops(variants, innerL, innerR, dnaY, 12, 10, 1, 1, true) +
          label(which === 0 ? innerL : innerR, 91, condition.placeShort, {
            anchor: which === 0 ? 'start' : 'end',
            color: COLOR.pink,
            extra: 'style="font-size:9.3px;font-weight:600"',
          }) +
          label(
            which === 0 ? innerR : innerL,
            91,
            which === 0 ? { en: '474,788 DNVs', ko: '새 변이 474,788개' } : { en: 'Rare variants', ko: '희귀 변이' },
            {
              anchor: which === 0 ? 'end' : 'start',
              color: COLOR.dim,
              extra: 'style="font-size:8.8px"',
            }
          ) +
          // Mini category burden plot
          burdenPlot(which, innerL, innerR, 106, 168, 1, { compact: true }) +
          // Biological signature strip
          line(`M${innerL} 185H${innerR}`, COLOR.faint, 0.8) +
          label(innerL, 197, condition.summaryTags, {
            color: COLOR.pink,
            extra: 'style="font-size:8.8px;font-weight:500"',
          })
      )
    })

    // Bottom Quantitative Variance Explained & Interpretive Limits Card
    const railX = 142
    const railW = 108
    out += fade(
      scopeIn,
      rbox(16, 214, 448, 76, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        // Left: Variance explained on 0-100% scale
        label(28, 231, { en: 'Variance explained (out of 100%)', ko: '설명되는 개인차 비율 (100% 기준)' }, {
          color: COLOR.ink,
          extra: 'style="font-size:10.3px;font-weight:600"',
        }) +
        // Autism ~0.2%
        label(28, 250, { en: 'Autism (intergenic)', ko: '자폐 (유전자 사이)' }, {
          color: COLOR.soft,
          extra: 'style="font-size:9.3px"',
        }) +
        rbox(railX, 243, railW, 7.5, 2.5, COLOR.faint, 'fill-opacity="0.50"') +
        (bar1 > 0 ? rbox(railX, 243, Math.max(2.4, 2.6 * bar1), 7.5, 2, COLOR.pink) : '') +
        fade(
          bar1,
          label(292, 250, '~0.2%', {
            anchor: 'end',
            color: COLOR.pink,
            extra: 'style="font-size:10.5px;font-weight:700"',
          })
        ) +
        // Alzheimer's ~1.5%
        label(28, 268, { en: 'AD (3′ UTR)', ko: '알츠하이머병 (3′ UTR)' }, {
          color: COLOR.soft,
          extra: 'style="font-size:9.3px"',
        }) +
        rbox(railX, 261, railW, 7.5, 2.5, COLOR.faint, 'fill-opacity="0.50"') +
        (bar2 > 0 ? rbox(railX, 261, Math.max(2.4, 4.8 * bar2), 7.5, 2, COLOR.pink) : '') +
        fade(
          bar2,
          label(292, 268, '~1.5%', {
            anchor: 'end',
            color: COLOR.pink,
            extra: 'style="font-size:10.5px;font-weight:700"',
          })
        ) +
        label(railX, 281, '0%', { color: COLOR.dim, extra: 'style="font-size:8.4px"' }) +
        label(railX + railW, 281, '100%', { anchor: 'end', color: COLOR.dim, extra: 'style="font-size:8.4px"' }) +
        // Divider & Right: Interpretive limits
        line('M304 224V280', COLOR.faint, 0.9) +
        fade(
          caveatIn,
          label(315, 231, { en: 'Interpretive limits', ko: '해석상 주의점' }, {
            color: COLOR.ink,
            extra: 'style="font-size:10.3px;font-weight:600"',
          }) +
            `<circle cx="319" cy="245.5" r="1.6" fill="${COLOR.pink}"/>` +
            label(325, 249, { en: 'Statistical links, not cause', ko: '원인이 아닌 통계적 관련성' }, {
              color: COLOR.soft,
              extra: 'style="font-size:9.3px"',
            }) +
            `<circle cx="319" cy="260.5" r="1.6" fill="${COLOR.pink}"/>` +
            label(325, 264, { en: 'Cannot predict one person', ko: '개인 진단에는 사용 불가' }, {
              color: COLOR.soft,
              extra: 'style="font-size:9.3px"',
            }) +
            `<circle cx="319" cy="275.5" r="1.6" fill="${COLOR.dim}"/>` +
            label(325, 279, { en: 'AD needs larger cohorts', ko: '알츠하이머병 대규모 검증 필요' }, {
              color: COLOR.dim,
              extra: 'style="font-size:9.3px"',
            })
        )
    )

    return fade(shown, out)
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') +
      actIntro(time) +
      actCondition(0, time, T_ASD, T_ASD_FALL, T_ASD_DONE, T_AD) +
      actCondition(1, time, T_AD, T_AD_FALL, T_AD_DONE, T_COMPARE) +
      actCompare(time),
    caption(time) {
      if (time < T_GROUP)
        return {
          en: 'Rare variants outside genes are too sparse to test alone',
          ko: '유전자 바깥 희귀 변이는 한 자리씩 비교하기 어려움',
        }
      if (time < T_ASD)
        return {
          en: 'CWAS-Plus groups variants by 4 features, ~50× faster',
          ko: 'CWAS-Plus는 4가지 특성으로 묶어 약 50배 빠르게 비교',
        }
      if (time < 12.2)
        return {
          en: 'Autism: 474,788 new variants in 4,354 cases, 2,926 siblings',
          ko: '자폐: 자폐인 4,354명과 형제자매 2,926명의 새 변이 비교',
        }
      if (time < 14.8)
        return {
          en: 'No single group passes cutoff, so many groups are checked',
          ko: '단일 묶음은 기준 미달, 여러 묶음의 전체 치우침을 확인',
        }
      if (time < T_AD)
        return {
          en: 'Autism: conserved intergenic DNA, astrocytes and MGE cells',
          ko: '자폐: 유전자 사이 보존 DNA, astrocyte와 MGE 세포',
        }
      if (time < 21.8)
        return {
          en: 'Same method with AD data: 734 patients vs 353 controls',
          ko: '같은 방법에 알츠하이머병 자료 적용: 환자 734명, 대조 353명',
        }
      if (time < T_COMPARE)
        return {
          en: 'Alzheimer’s: microglia regulatory switches in 3′ UTRs',
          ko: '알츠하이머병: 3′ UTR의 microglia 스위치 묶음이 두드러짐',
        }
      if (time < T_SCOPE)
        return {
          en: 'Distinct noncoding regions stand out in the two conditions',
          ko: '자폐와 알츠하이머병에서 서로 다른 비암호화 영역이 나타남',
        }
      if (time < 33.2)
        return {
          en: 'Small variance share: ~0.2% in autism, ~1.5% in AD',
          ko: '설명 비율은 자폐 약 0.2%, 알츠하이머병 약 1.5%로 작음',
        }
      return {
        en: 'Associations only, not diagnostic; AD needs larger studies',
        ko: '원인 입증이나 진단 불가, 알츠하이머병은 더 큰 연구 필요',
      }
    },
  }
}
