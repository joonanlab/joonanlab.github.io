/**
 * Category-wide association study (CWAS), after Werling et al. (2018), Nature Genetics.
 *
 * 1. The noncoding testing challenge: inside genes, the triplet genetic code identifies protein-
 *    disrupting changes; outside genes, regulatory switches lack a single code and many overlapping
 *    genomic maps exist, so de novo variants must be grouped systematically.
 * 2. Five-axis variant annotation: one de novo noncoding variant near an autism gene (Fig. 2
 *    example: a conserved indel in an ATAC-seq promoter of an ASD gene) is annotated across five
 *    domains: Variant type, Gene region, Regulation, Conservation, and Gene list.
 * 3. Category builder, "Any" nesting & combinatorial scale: picking one label per axis (including
 *    "Any") assigns each variant to many nested categories, from broad to narrow. Across the five
 *    axes (3 x 3 x 31 x 17 x 14), 66,402 combinations yield 51,801 unique categories and ~4,123
 *    effective independent tests due to shared variants.
 * 4. Quartet burden test & shared-variant correlation: in 519 Simons Simplex Collection quartet
 *    families (autistic child vs unaffected sibling), each category is tested by a two-sided
 *    binomial test. Shared variants link nested categories, setting one strict CWAS bar
 *    (P = 0.05 / 4,123 = 1.2e-5).
 * 5. Bidirectional category-wide volcano landscape: across all 51,801 categories, sibling-enriched
 *    peaks rise just as high as autism-enriched peaks above nominal P = 0.05, showing how cherry-
 *    picking mistakes chance for discovery. No category passes the strict CWAS bar; noncoding de
 *    novo effects are modest and require much larger cohorts.
 */
import {
  COLOR, HALO, area, clamp, dots, label, line, mix, n1, phase, phaseInOut, phaseOut, placeMotif, range, shuffle,
  type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_PERSON_BUST } from './motifs/common'
import { binomialP } from './noncoding'

const MONO = 'font-family:var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)'

const DEFS =
  MOTIF_PERSON_BUST +
  `<linearGradient id="wgsframework-peak" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0.48"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0.06"/>` +
  `</linearGradient>` +
  `<linearGradient id="wgsframework-clear" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0.12"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0"/>` +
  `</linearGradient>` +
  `<linearGradient id="wgsframework-rail" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `<stop offset="12%" stop-color="${COLOR.faint}" stop-opacity="0.85"/>` +
  `<stop offset="88%" stop-color="${COLOR.faint}" stop-opacity="0.85"/>` +
  `<stop offset="100%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `</linearGradient>`

const same = (name: string): Bilingual => ({ en: name, ko: name })
const ANY: Bilingual = { en: 'Any', ko: '전체' }

interface Group {
  name: Bilingual
  /** Annotations in the paper, "Any" included. */
  size: number
  /** Shown options; index 0 is always "Any". */
  options: Bilingual[]
  /** Synthetic variant shares for non-"Any" options, and whether mutually exclusive. */
  shares: number[]
  single: boolean
}

const GROUPS: Group[] = [
  {
    name: { en: 'Conservation', ko: '보존 정도' },
    size: 3,
    options: [ANY, same('PhyloP'), same('phastCons')],
    shares: [0.14, 0.12],
    single: false,
  },
  {
    name: { en: 'Variant type', ko: '변이 종류' },
    size: 3,
    options: [ANY, same('SNV'), same('Indel')],
    shares: [0.85, 0.15],
    single: true,
  },
  {
    name: { en: 'Regulation', ko: '조절 신호' },
    size: 31,
    options: [ANY, same('ATAC-seq'), same('H3K27ac'), { en: 'Enhancer', ko: '인핸서' }],
    shares: [0.12, 0.3, 0.1],
    single: false,
  },
  {
    name: { en: 'Gene region', ko: '유전자 구조' },
    size: 17,
    options: [ANY, { en: 'Promoter', ko: '프로모터' }, same('UTR'), { en: 'Intron', ko: '인트론' }, { en: 'Intergenic', ko: '유전자 사이' }],
    shares: [0.12, 0.06, 0.45, 0.37],
    single: true,
  },
  {
    name: { en: 'Gene list', ko: '유전자 목록' },
    size: 14,
    options: [ANY, { en: 'Autism', ko: '자폐 관련' }, same('CHD8'), same('FMRP')],
    shares: [0.12, 0.2, 0.16],
    single: false,
  },
]

const VARIANTS = 14000
const OWN = 14
const FEWEST = 7
const EFF_TESTS = 4123
const STRICT = -Math.log10(0.05 / EFF_TESTS) // 4.9162
const NOMINAL = -Math.log10(0.05) // 1.301

/** Example categories traced in Act 2. */
const FOLLOWED = [1, 2, 1, 1, 1]
const SHOWN: Array<{ pick: number[]; tag: Bilingual; words: Bilingual; detail: Bilingual }> = [
  {
    pick: FOLLOWED,
    tag: { en: 'Narrow category (5 specific labels)', ko: '좁은 카테고리 (다섯 기준 모두 지정)' },
    words: { en: 'Conserved indels in ATAC-seq promoters of autism genes', ko: '자폐 관련 유전자 ATAC-seq 프로모터의 보존된 indel' },
    detail: { en: 'Targets one highly specific regulatory subset', ko: '매우 좁은 조절 영역의 변이만 모아 검정' },
  },
  {
    pick: [0, 2, 0, 1, 1],
    tag: { en: 'Broader category using "Any"', ko: '전체 선택을 쓴 더 넓은 카테고리' },
    words: { en: 'Any indels in promoters of autism genes', ko: '자폐 관련 유전자 프로모터의 모든 indel' },
    detail: { en: 'The same variant is counted here too', ko: '앞선 변이가 이 카테고리에도 함께 집계됨' },
  },
  {
    pick: [2, 0, 3, 4, 0],
    tag: { en: 'Distant regulatory category', ko: '유전자 바깥 조절 카테고리 예시' },
    words: { en: 'Conserved variants in intergenic enhancers', ko: '유전자 사이 인핸서의 보존된 변이' },
    detail: { en: 'Captures switches far from protein-coding exons', ko: '단백질 암호 구역에서 멀리 떨어진 스위치 포함' },
  },
]

/** Track geometry for Act 1B. */
const TRACK = { left: 124, right: 462, at: 238, y: [68, 114, 162, 208, 254] }
const LETTERS = 22
const STEP = 14.5
const CHANGED = 7

/** 5-column annotation matrix geometry for Act 2. */
const COLUMN = { first: 58, step: 91, head: 24, top: 48, row: 20, half: 36 }
const NUMBERS_Y = 178

/** Signed CWAS volcano plot geometry for Acts 4–5. */
const VOLC = {
  cardX: 14,
  cardY: 50,
  cardW: 302,
  cardH: 208,
  x0: 46,
  x1: 304,
  xMid: 175,
  y0: 68,
  y1: 224,
  maxLogRR: 1.65,
  maxLogP: 5.75,
}
const CARD_R = { x: 326, y: 50, w: 140, h: 208 }

/** Timeline in seconds (45.6s = 1.50x of original 30.4s). */
const T_TRACKS = 4.4
const T_READ = 5.0
const T_EACH = 1.12
const T_MOVE = 11.4
const T_COLS = 12.4
const T_SWITCH = [T_COLS, 14.6, 16.4]
const T_ALL = 18.0
const T_FUNNEL = 19.6
const T_QUARTET = 22.4
const T_OVERLAP = 25.4
const T_VOLC = 29.4
const T_FLOOD = 30.2
const T_NOMINAL = 33.4
const T_STRICT = 36.2
const T_TAKEAWAY = 40.0
const END = 45.6

/** Upper tail of the standard normal curve (Abramowitz and Stegun 26.2.17). */
function tail(z: number): number {
  const t = 1 / (1 + 0.2316419 * z)
  const sum = t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
  return (Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI)) * sum
}

const pValue = (k: number, n: number) =>
  n <= 4000 ? binomialP(k, n) : Math.min(1, 2 * tail(Math.abs(2 * k - n) / Math.sqrt(n)))

const evidence = (k: number, n: number) => -Math.log10(Math.max(1e-12, pValue(k, n)))

const key = (pick: number[]) => pick.reduce((k, option, g) => k * GROUPS[g].options.length + option, 0)
const SIZE = GROUPS.reduce((n, g) => n * g.options.length, 1)
const FOLLOWED_KEY = key(FOLLOWED)

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

const columnX = (g: number) => COLUMN.first + g * COLUMN.step
const optionY = (o: number) => COLUMN.top + o * COLUMN.row
const volcX = (logRR: number) => mix(VOLC.x0, VOLC.x1, clamp((logRR + VOLC.maxLogRR) / (2 * VOLC.maxLogRR)))
const volcY = (logP: number) => mix(VOLC.y1, VOLC.y0, clamp(logP / VOLC.maxLogP))

/** Smooth cubic route connecting one annotation per column. */
const route = (pick: number[]) =>
  pick
    .map((o, g) => {
      const [x, y] = [columnX(g), optionY(o)]
      const before = g ? optionY(pick[g - 1]) : y
      const [from, to] = [x - COLUMN.step + COLUMN.half, x - COLUMN.half]
      const mid = (from + to) / 2
      return g ? `M${n1(from)} ${n1(before)}C${n1(mid)} ${n1(before)} ${n1(mid)} ${n1(y)} ${n1(to)} ${n1(y)}` : ''
    })
    .join('')

interface SimPoint {
  key: number
  logRR: number
  x: number
  height: number
  aut: number
  sib: number
  delay: number
}

function simulate(random: Random) {
  const all = new Array<number>(SIZE).fill(0)
  const autistic = new Array<number>(SIZE).fill(0)

  const count = (has: number[][]) => {
    const isAut = random() < 0.5
    let keys = [0]
    has.forEach((options, g) => {
      keys = keys.flatMap((k) => options.map((o) => k * GROUPS[g].options.length + o))
    })
    for (const k of keys) {
      all[k]++
      if (isAut) autistic[k]++
    }
  }

  for (let i = 0; i < VARIANTS; i++) {
    count(
      GROUPS.map(({ shares, single }) => {
        if (!single) return [0, ...range(shares.length).filter((s) => random() < shares[s]).map((s) => s + 1)]
        let r = random()
        const s = shares.findIndex((share) => (r -= share) < 0)
        return [0, (s < 0 ? shares.length - 1 : s) + 1]
      })
    )
  }
  for (let i = 0; i < OWN; i++) count(FOLLOWED.map((o) => [0, o]))

  const points: SimPoint[] = range(SIZE)
    .filter((k) => all[k] >= FEWEST)
    .map((k) => {
      const aut = autistic[k]
      const sib = all[k] - aut
      const rawLogRR = Math.log2((aut + 2) / (sib + 2))
      const jitter = (random() - 0.5) * 0.05
      const logRR = clamp(rawLogRR + jitter, -VOLC.maxLogRR * 0.9, VOLC.maxLogRR * 0.9)
      const height = evidence(aut, all[k])
      return { key: k, logRR, x: volcX(logRR), height, aut, sib, delay: random() * 1.4 }
    })

  const followed = points.find((p) => p.key === FOLLOWED_KEY)
  const counts: [number, number] = [autistic[FOLLOWED_KEY], all[FOLLOWED_KEY] - autistic[FOLLOWED_KEY]]
  const autPoints = points.filter((p) => p.logRR > 0.02)
  const sibPoints = points.filter((p) => p.logRR < -0.02)
  if (!followed || !autPoints.length || !sibPoints.length) return null

  const maxAut = Math.max(...autPoints.map((p) => p.height))
  const maxSib = Math.max(...sibPoints.map((p) => p.height))
  const highest = Math.max(maxAut, maxSib)
  const autNominal = autPoints.filter((p) => p.height >= NOMINAL).length
  const sibNominal = sibPoints.filter((p) => p.height >= NOMINAL).length

  const fair =
    counts[0] - counts[1] >= 4 &&
    counts[0] - counts[1] <= 6 &&
    counts[0] + counts[1] >= 12 &&
    counts[0] + counts[1] <= 19 &&
    maxAut >= 2.0 &&
    maxSib >= 2.0 &&
    Math.abs(maxAut - maxSib) <= 0.55 &&
    highest <= STRICT - 1.35 &&
    autNominal >= 3 &&
    sibNominal >= 3

  if (!fair) return null

  const topAut = [...autPoints].sort((a, b) => b.height - a.height).slice(0, 3)
  const topSib = [...sibPoints].sort((a, b) => b.height - a.height).slice(0, 3)
  return { points, followed, counts, maxAut, maxSib, topAut, topSib }
}

export function create(random: Random): Scene {
  let sim = simulate(random)
  while (!sim) sim = simulate(random)
  const { points, followed, counts, maxAut, maxSib, topAut, topSib } = sim

  const sequence = range(LETTERS).map(() => 'ACGT'[Math.floor(random() * 4)])
  const { left, right, at, y: rows } = TRACK

  // ATAC-seq accessibility profile across the noncoding promoter track
  const hills = [
    [at, 12, 26],
    [152, 9, 7],
    [354, 14, 10],
    [434, 9, 13],
  ].map(([x, w, h]) => [x, w, h * mix(0.92, 1.08, random())])

  const signalPath = (xStart: number, xEnd: number) => {
    const pts: string[] = []
    for (let x = xStart; x <= xEnd; x += 3) {
      const h = hills.reduce((s, [c, w, amp]) => s + amp * Math.exp(-(((x - c) / w) ** 2)), 1.0)
      pts.push(`L${n1(x)} ${n1(rows[2] + 10 - h)}`)
    }
    return `M${n1(xStart)} ${n1(rows[2] + 10)}${pts.join('')}L${n1(xEnd)} ${n1(rows[2] + 10)}z`
  }
  const fullSignal = signalPath(left, right)
  const peakSignal = signalPath(at - 24, at + 24)

  // PhyloP conservation bars
  const conserved = range(84).map((i) => {
    const x = left + 4 * i
    const high = Math.abs(x - at) < 14 || (x >= 292 && x < 322) || (x >= 400 && x < 430)
    return { x, h: high ? mix(13, 22, random()) : mix(2, 7, random()), here: Math.abs(x - at) < 14 }
  })

  // Sweep paths during Act 2B
  const sweepPaths = range(18).map(() => GROUPS.map((g) => Math.floor(random() * g.options.length)))
  const dotOrder = shuffle(range(counts[0] + counts[1]), random)

  const person = (x: number, y: number, color: string, scale = 0.075) =>
    placeMotif('m-person-bust', x, y, scale, { color })

  /** Act 1A (0.0s - 4.4s): Coding triplet code vs Noncoding regulatory ambiguity. */
  function intro(time: number): string {
    const shown = phaseOut(time, 0, 0.4) * (1 - phaseInOut(time, T_TRACKS - 0.55, T_TRACKS + 0.05))
    if (shown <= 0) return ''

    const leftIn = phaseOut(time, 0.25, 0.9)
    const rightIn = phaseOut(time, 1.35, 2.05)
    const pulse = phaseOut(time, 2.25, 3.0)

    const cardY = 56
    const cardH = 194
    const lx = 14
    const rx = 248
    const cw = 218

    // Left card: Inside genes (clear triplet genetic code)
    const codons = ['ATG', 'CGA', 'TAC', 'GGT']
    let codingMarkup =
      rbox(lx, cardY, cw, cardH, 6, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.95"`) +
      label(lx + 12, cardY + 21, { en: 'Inside genes (~2%)', ko: '유전자 안 (약 2%)' }, { color: COLOR.ink, role: 'head' }) +
      label(lx + 12, cardY + 36, { en: 'Triplet code spells proteins', ko: 'DNA 세 글자씩 단백질을 지정' }, { role: 'meta', color: COLOR.soft })

    codons.forEach((c, i) => {
      const cx = lx + 35 + i * 49
      const broken = i === 1
      if (i > 0) {
        codingMarkup += line(`M${n1(cx - 30)} ${cardY + 70}H${n1(cx - 19)}`, COLOR.dim, 1, 'opacity="0.6"')
      }
      codingMarkup +=
        rbox(
          cx - 19,
          cardY + 58,
          38,
          24,
          4,
          broken ? COLOR.soft : COLOR.faint,
          `fill-opacity="${broken ? '0.26' : '0.32'}" stroke="${broken ? COLOR.ink : COLOR.dim}" stroke-width="${broken ? '1.1' : '0.8'}"`
        ) +
        label(cx, cardY + 74, c, {
          anchor: 'middle',
          color: broken ? COLOR.ink : COLOR.soft,
          extra: `style="${MONO};font-size:10.5px;font-weight:${broken ? '700' : '500'}"`,
        })
    })

    // Arrow down to amino acid chain with clear stop break (connectors strictly between pills)
    codingMarkup +=
      line(`M${lx + 84} ${cardY + 86}V${cardY + 104}`, COLOR.ink, 1.1) +
      `<path d="M${lx + 80.5} ${cardY + 100}L${lx + 84} ${cardY + 105}L${lx + 87.5} ${cardY + 100}" fill="none" stroke="${COLOR.ink}" stroke-width="1.1"/>` +
      rbox(lx + 24, cardY + 113, 28, 18, 9, COLOR.soft, `fill-opacity="0.22" stroke="${COLOR.soft}" stroke-width="0.9"`) +
      label(lx + 38, cardY + 125.5, 'Met', { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:9px;font-weight:600"' }) +
      line(`M${lx + 52} ${cardY + 122}H${lx + 68}`, COLOR.soft, 1.4) +
      rbox(lx + 68, cardY + 113, 32, 18, 9, COLOR.ink, `fill-opacity="0.16" stroke="${COLOR.ink}" stroke-width="1.1"`) +
      label(lx + 84, cardY + 125.5, 'STOP', { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:8.5px;font-weight:700"' }) +
      line(`M${lx + 102} ${cardY + 122}H${lx + 118}`, COLOR.dim, 1.15, 'stroke-dasharray="2.5 2.5" opacity="0.65"') +
      rbox(lx + 120, cardY + 113, 28, 18, 9, COLOR.faint, `fill-opacity="0.3" stroke="${COLOR.dim}" stroke-width="0.8" stroke-dasharray="2 2"`) +
      line(`M${lx + 150} ${cardY + 122}H${lx + 156}`, COLOR.dim, 1.15, 'stroke-dasharray="2.5 2.5" opacity="0.65"') +
      rbox(lx + 158, cardY + 113, 28, 18, 9, COLOR.faint, `fill-opacity="0.3" stroke="${COLOR.dim}" stroke-width="0.8" stroke-dasharray="2 2"`) +
      line(`M${lx + 12} ${cardY + 148}H${lx + cw - 12}`, COLOR.faint, 0.85) +
      label(lx + 12, cardY + 165, { en: 'Clear rule for grouping:', ko: '분류 규칙이 분명함:' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
      label(lx + 12, cardY + 181, { en: 'Damaging variants break the protein', ko: '단백질을 망가뜨리는 변이끼리 묶음' }, { role: 'meta', color: COLOR.soft })

    // Right card: Outside genes (regulatory switches, many candidate maps, no single code)
    const mapY = [cardY + 62, cardY + 86, cardY + 110]
    const mapNames: Bilingual[] = [
      { en: 'Open DNA', ko: '열린 DNA' },
      { en: 'Histone', ko: '히스톤' },
      { en: 'Conserved', ko: '진화 보존' },
    ]
    const pinX = rx + 132
    let noncodingMarkup =
      rbox(rx, cardY, cw, cardH, 6, COLOR.pink, `fill-opacity="0.06" stroke="${COLOR.pink}" stroke-opacity="0.52" stroke-width="1"`) +
      label(rx + 12, cardY + 21, { en: 'Outside genes (~98%)', ko: '유전자 바깥 (약 98%)' }, { color: COLOR.pink, role: 'head' }) +
      label(rx + 12, cardY + 36, { en: 'Switches, but no triplet code', ko: '조절 스위치만 있고 암호 규칙 없음' }, { role: 'meta', color: COLOR.soft })

    mapY.forEach((my, i) => {
      noncodingMarkup +=
        label(rx + 12, my + 3, mapNames[i], { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
        line(`M${rx + 68} ${my}H${rx + cw - 14}`, COLOR.faint, 1.2)
    })
    // Candidate switch blocks scattered across the 3 tracks
    noncodingMarkup +=
      rbox(rx + 78, mapY[0] - 4, 24, 8, 2.5, COLOR.soft, 'fill-opacity="0.35"') +
      rbox(rx + 118, mapY[0] - 5, 28, 10, 3, COLOR.pink, 'fill-opacity="0.45"') +
      rbox(rx + 168, mapY[0] - 4, 22, 8, 2.5, COLOR.soft, 'fill-opacity="0.35"') +
      rbox(rx + 104, mapY[1] - 4, 48, 8, 2.5, COLOR.soft, 'fill-opacity="0.42"') +
      rbox(rx + 162, mapY[1] - 4, 30, 8, 2.5, COLOR.dim, 'fill-opacity="0.45"') +
      rbox(rx + 84, mapY[2] - 4, 16, 8, 2.5, COLOR.dim, 'fill-opacity="0.5"') +
      rbox(rx + 124, mapY[2] - 5, 16, 10, 3, COLOR.pink, 'fill-opacity="0.55"') +
      rbox(rx + 178, mapY[2] - 4, 14, 8, 2.5, COLOR.dim, 'fill-opacity="0.5"') +
      // Dropping de novo variant pin across overlapping maps
      fade(
        pulse,
        line(`M${pinX} ${cardY + 46}V${cardY + 128}`, COLOR.pink, 1.4, 'stroke-dasharray="2 3"') +
          `<circle cx="${pinX}" cy="${cardY + 48}" r="4" fill="${COLOR.pink}"/>` +
          rbox(rx + 148, cardY + 122, 56, 16, 8, COLOR.pink, `fill-opacity="0.16" stroke="${COLOR.pink}" stroke-opacity="0.7" stroke-width="0.85"`) +
          label(rx + 176, cardY + 133, { en: 'Which map?', ko: '어느 지도?' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9px;font-weight:600"' })
      ) +
      line(`M${rx + 12} ${cardY + 148}H${rx + cw - 12}`, COLOR.faint, 0.85) +
      label(rx + 12, cardY + 165, { en: 'CWAS solution:', ko: 'CWAS의 해법:' }, { color: COLOR.pink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
      label(rx + 12, cardY + 181, { en: 'Combine all maps into categories', ko: '여러 지도를 카테고리로 모두 조합' }, { role: 'meta', color: COLOR.ink })

    return fade(
      shown,
      label(14, 24, { en: 'Why test noncoding variants in categories?', ko: '유전자 바깥 변이를 카테고리로 묶는 이유' }, { color: COLOR.ink, role: 'head' }) +
        label(14, 41, { en: 'Each child has dozens of unique de novo variants that must be grouped', ko: '아이마다 다른 자리에 생기는 새 변이 수십 개는 묶어서 검정해야 함' }, { role: 'meta', color: COLOR.soft }) +
        fade(leftIn, codingMarkup) +
        fade(rightIn, noncodingMarkup) +
        label(14, 274, { en: 'Werling et al. (2018): systematic framework for noncoding whole-genome association', ko: 'Werling et al. (2018): 비암호화 전장유전체 연관성 분석 틀 제안' }, { role: 'meta', color: COLOR.dim })
    )
  }

  /** Act 1B (4.4s - 11.4s): One de novo noncoding variant annotated across 5 genome-browser tracks. */
  function tracks(time: number): string {
    const enter = phaseInOut(time, T_TRACKS - 0.1, T_TRACKS + 0.45)
    const leave = phaseOut(time, T_MOVE - 0.25, T_MOVE + 0.12)
    const shown = enter * (1 - leave)
    if (shown <= 0) return ''

    const lit = (i: number) => phase(time, T_READ + i * T_EACH, T_READ + i * T_EACH + 0.42)
    const names: Bilingual[] = [GROUPS[1].name, GROUPS[3].name, GROUPS[2].name, GROUPS[0].name, GROUPS[4].name]
    const reach = mix(rows[0] + 10, rows[4] + 12, phase(time, T_READ + 0.4, T_READ + 4 * T_EACH + 0.2))
    const tone = (i: number) => (lit(i) > 0.5 ? COLOR.pink : COLOR.soft)

    let out =
      label(14, 22, { en: 'Annotating one de novo variant in five ways', ko: '새 변이 하나를 다섯 가지 기준으로 주석 달기' }, { color: COLOR.ink, role: 'head' }) +
      label(14, 37, { en: 'Example: a conserved indel in an open promoter near an autism gene', ko: '예시: 자폐 관련 유전자의 열린 프로모터에 생긴 보존된 indel' }, { role: 'meta', color: COLOR.soft })

    // Subtle track guide rails & left axis labels
    rows.forEach((ry, i) => {
      out +=
        `<rect x="${left}" y="${n1(ry + 12)}" width="${right - left}" height="1" fill="url(#wgsframework-rail)" opacity="0.55"/>` +
        label(14, ry + 4, `${i + 1}.`, { color: lit(i) > 0.5 ? COLOR.pink : COLOR.dim, role: 'meta', extra: 'style="font-weight:600"' }) +
        label(28, ry + 4, names[i], { color: lit(i) > 0.5 ? COLOR.ink : COLOR.dim, extra: lit(i) > 0.5 ? 'style="font-weight:600"' : '' })
    })

    // Zoom funnel from sequence to promoter locus
    out += line(`M${left} ${rows[0] + 12}L${at - 3} ${rows[1] - 18}M${right} ${rows[0] + 12}L${at + 3} ${rows[1] - 18}`, COLOR.faint, 0.9, 'opacity="0.7"')
    out += fade(lit(0), line(`M${at} ${rows[0] + 12}V${n1(reach)}`, COLOR.pink, 1.35, 'stroke-dasharray="2 3.5"'))

    // Track 0: DNA sequence & deleted base (Indel)
    sequence.forEach((letter, i) => {
      const x = at + (i - CHANGED) * STEP
      if (x < left + 4 || x > right - 4) return
      if (i !== CHANGED) {
        out += label(x, rows[0] + 4, letter, { anchor: 'middle', color: COLOR.soft, extra: `style="${MONO};font-size:11.5px"` })
      } else {
        out +=
          fade(lit(0), rbox(x - 7.5, rows[0] - 9, 15, 17, 3, COLOR.pink)) +
          label(x, rows[0] + 4, letter, { anchor: 'middle', color: lit(0) > 0.5 ? COLOR.bg : COLOR.soft, extra: `style="${MONO};font-size:11.5px;font-weight:700"` }) +
          fade(lit(0), line(`M${n1(x - 5.5)} ${rows[0] + 5.5}l11 -11`, COLOR.bg, 1.5))
      }
    })
    out += fade(
      lit(0),
      label(at + 16, rows[0] + 24, { en: 'Indel: DNA letter lost', ko: 'indel: DNA 글자 손실' }, { color: COLOR.pink, role: 'meta', extra: `style="font-weight:600" ${HALO}` })
    )

    // Track 1: Gene structure (Intergenic, Promoter, UTR, Exon, Intron, Exon)
    const mapY = rows[1]
    out +=
      line(`M${left} ${mapY}H${right}`, COLOR.dim, 1.1) +
      rbox(208, mapY - 5, 60, 10, 3, tone(1), `fill-opacity="${lit(1) > 0.5 ? '0.92' : '0.45'}"`) +
      rbox(268, mapY - 4, 26, 8, 2, COLOR.dim) +
      rbox(294, mapY - 8, 28, 16, 3, COLOR.soft) +
      rbox(402, mapY - 8, 30, 16, 3, COLOR.soft) +
      label(164, mapY + 21, { en: 'Intergenic', ko: '유전자 사이' }, { anchor: 'middle', role: 'meta', color: COLOR.dim }) +
      label(238, mapY + 21, { en: 'Promoter', ko: '프로모터' }, { anchor: 'middle', role: 'meta', color: tone(1), extra: `style="font-weight:600" ${HALO}` }) +
      label(282, mapY + 21, 'UTR', { anchor: 'middle', role: 'meta', color: COLOR.dim }) +
      label(360, mapY + 21, { en: 'Intron', ko: '인트론' }, { anchor: 'middle', role: 'meta', color: COLOR.dim })

    // Track 2: ATAC-seq chromatin accessibility peak
    out +=
      area(fullSignal, COLOR.dim, 'opacity="0.45"') +
      fade(lit(2), area(peakSignal, 'url(#wgsframework-peak)')) +
      fade(
        lit(2),
        label(at + 24, rows[2] - 8, { en: 'ATAC-seq: open in fetal brain', ko: 'ATAC-seq: 발달 뇌 열린 영역' }, { color: COLOR.pink, role: 'meta', extra: `style="font-weight:600" ${HALO}` })
      )

    // Track 3: PhyloP evolutionary conservation bars
    conserved.forEach((c) => {
      out += rbox(c.x - 1.3, rows[3] + 10 - c.h, 2.6, c.h, 0.8, c.here ? tone(3) : COLOR.dim, c.here ? '' : 'opacity="0.55"')
    })
    out += fade(
      lit(3),
      label(at + 22, rows[3] - 15, { en: 'PhyloP: conserved in evolution', ko: 'PhyloP: 진화 과정 보존 자리' }, { color: COLOR.pink, role: 'meta', extra: `style="font-weight:600" ${HALO}` })
    )

    // Track 4: Gene list membership
    out +=
      line(`M${at} ${rows[4]}H268`, tone(4), 1.4) +
      `<circle cx="${at}" cy="${rows[4]}" r="3" fill="${tone(4)}"/>` +
      rbox(268, rows[4] - 5.5, 164, 11, 3.5, tone(4), `fill-opacity="${lit(4) > 0.5 ? '0.88' : '0.4'}"`) +
      fade(
        lit(4),
        label(268, rows[4] + 22, { en: 'Autism gene list', ko: '자폐 관련 유전자 목록' }, { color: COLOR.pink, role: 'meta', extra: `style="font-weight:600" ${HALO}` })
      )

    return fade(shown, out)
  }

  /** Smooth morph transition: 5 pink labels travel from genome tracks into the 5-axis matrix. */
  function moving(time: number): string {
    if (time < T_MOVE + 0.08 || time > T_COLS + 0.15) return ''
    const go = phaseInOut(time, T_MOVE + 0.12, T_COLS - 0.04)
    const from = [
      [316, rows[3] - 12],
      [296, rows[0] + 24],
      [316, rows[2] - 8],
      [238, rows[1] + 21],
      [330, rows[4] + 22],
    ]
    const arcY = [24, -28, 22, -22, 0]
    const op = phaseOut(time, T_MOVE + 0.08, T_MOVE + 0.25) * (1 - phaseOut(time, T_COLS - 0.08, T_COLS + 0.12))
    return fade(
      op,
      FOLLOWED.map((o, g) => {
        const cx = mix(from[g][0], columnX(g), go)
        const cy = mix(from[g][1], optionY(o), go) + arcY[g] * Math.sin(Math.PI * go)
        return (
          rbox(cx - 32, cy - 8.5, 64, 17, 4, COLOR.pink, `fill-opacity="0.18" stroke="${COLOR.pink}" stroke-width="1"`) +
          label(cx, cy + 3.8, GROUPS[g].options[o], { anchor: 'middle', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' })
        )
      }).join('')
    )
  }

  /** Act 2 (12.4s - 22.4s): 5-axis category builder, "Any" nesting, and 66,402 -> 51,801 -> 4,123 funnel. */
  function columns(time: number): string {
    const enter = phaseOut(time, T_COLS - 0.05, T_COLS + 0.35)
    const leave = phaseInOut(time, T_QUARTET - 0.5, T_QUARTET + 0.1)
    const shown = enter * (1 - leave)
    if (shown <= 0) return ''

    const step = T_SWITCH.filter((s) => time >= s).length - 1
    const run = Math.floor((time - T_ALL) / 0.14)
    const running = time >= T_ALL
    const pick = running ? (sweepPaths[run] ?? FOLLOWED) : step >= 0 ? SHOWN[step].pick : FOLLOWED
    const since = step >= 0 ? T_SWITCH[step] : T_COLS
    const drawn = running ? 1 : phase(time, since, since + 0.5)

    let out = ''

    // Subtle vertical column cards
    GROUPS.forEach((group, g) => {
      const x = columnX(g)
      out +=
        rbox(x - COLUMN.half - 4, 10, 2 * COLUMN.half + 8, 152, 5, COLOR.faint, `fill-opacity="0.13" stroke="${COLOR.faint}" stroke-width="0.85"`) +
        label(x, COLUMN.head, group.name, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
        line(`M${n1(x - COLUMN.half + 2)} 31H${n1(x + COLUMN.half - 2)}`, COLOR.faint, 0.8) +
        // Highlighted "Any" slot background
        rbox(x - COLUMN.half + 1, optionY(0) - 8.5, 2 * COLUMN.half - 2, 17, 3.5, COLOR.faint, 'fill-opacity="0.24"')
    })

    // During step 1 ("Any" nesting), keep the original narrow category softly ghosted to show nested overlap!
    if (!running && step === 1) {
      out += line(route(FOLLOWED), COLOR.soft, 1.2, 'stroke-dasharray="3 3" opacity="0.55"')
    }

    // Sweeping cloud of other combinations during Act 2B
    if (running) {
      const cloud = sweepPaths.slice(0, Math.min(sweepPaths.length, Math.max(0, run)))
      out += line(cloud.map(route).join(''), COLOR.soft, 0.85, 'opacity="0.34"')
    }

    // Active category route & highlighted option pills
    out += fade(drawn, line(route(pick), COLOR.pink, 1.85))
    out += fade(
      drawn,
      pick
        .map((o, g) =>
          rbox(columnX(g) - COLUMN.half, optionY(o) - 8.5, 2 * COLUMN.half, 17, 4, COLOR.pink, `fill-opacity="0.16" stroke="${COLOR.pink}" stroke-width="1.25"`)
        )
        .join('')
    )

    // Option labels & "+N more" counts
    GROUPS.forEach((group, g) => {
      const x = columnX(g)
      group.options.forEach((option, o) => {
        const selected = pick[g] === o
        out += label(x, optionY(o) + 3.8, option, {
          anchor: 'middle',
          color: selected ? COLOR.pink : o === 0 ? COLOR.ink : COLOR.soft,
          extra: `style="font-size:10.5px;font-weight:${selected ? '600' : '400'}"`,
        })
      })
      const more = group.size - group.options.length
      if (more) {
        out += label(x, optionY(group.options.length) + 3.5, { en: `+${more} more`, ko: `외 ${more}개` }, {
          anchor: 'middle',
          color: COLOR.dim,
          extra: 'style="font-size:9.5px"',
        })
      }
    })

    // Bottom editorial info area (Act 2A: example category callouts)
    SHOWN.forEach((item, i) => {
      const until = i + 1 < SHOWN.length ? T_SWITCH[i + 1] : T_ALL
      const vis = phaseOut(time, T_SWITCH[i] + 0.3, T_SWITCH[i] + 0.7) * (1 - phaseOut(time, until - 0.25, until))
      if (vis <= 0) return
      out += fade(
        vis,
        rbox(14, 184, 452, 92, 6, COLOR.faint, `fill-opacity="0.15" stroke="${COLOR.faint}" stroke-width="0.9"`) +
          rbox(28, 196, 174, 18, 9, COLOR.pink, `fill-opacity="0.15" stroke="${COLOR.pink}" stroke-opacity="0.55" stroke-width="0.85"`) +
          label(115, 208.5, item.tag, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
          label(28, 236, item.words, { color: COLOR.ink, extra: 'style="font-size:12.5px;font-weight:600"' }) +
          label(28, 258, item.detail, { color: COLOR.soft, role: 'meta' })
      )
    })

    // Bottom combinatorial funnel (Act 2B: 3 x 3 x 31 x 17 x 14 = 66,402 -> 51,801 -> ~4,123 effective tests)
    const multIn = phaseOut(time, T_ALL, T_ALL + 0.55)
    const uniqIn = phaseOut(time, T_ALL + 0.85, T_ALL + 1.35)
    const effIn = phaseOut(time, T_FUNNEL, T_FUNNEL + 0.55)
    if (multIn > 0) {
      out += fade(
        multIn,
        GROUPS.map((group, g) =>
          label(columnX(g), NUMBERS_Y, String(group.size), { anchor: 'middle', color: COLOR.ink, role: 'head' })
        ).join('') +
          range(GROUPS.length - 1)
            .map((g) => label(columnX(g) + COLUMN.step / 2, NUMBERS_Y, '×', { anchor: 'middle', color: COLOR.dim, role: 'meta' }))
            .join('')
      )

      const boxY = 194
      const boxH = 62
      const b1 = { x: 14, w: 132 }
      const b2 = { x: 174, w: 132 }
      const b3 = { x: 334, w: 132 }

      out += fade(
        multIn,
        rbox(b1.x, boxY, b1.w, boxH, 6, COLOR.faint, `fill-opacity="0.18" stroke="${COLOR.faint}" stroke-width="0.9"`) +
          label(b1.x + b1.w / 2, boxY + 26, '66,402', { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:16px;font-weight:700"' }) +
          label(b1.x + b1.w / 2, boxY + 45, { en: 'All combinations', ko: '전체 조합' }, { anchor: 'middle', color: COLOR.soft, role: 'meta' })
      )
      out += fade(
        uniqIn,
        line(`M${b1.x + b1.w + 6} ${boxY + 31}H${b2.x - 6}M${b2.x - 10} ${boxY + 27.5}L${b2.x - 6} ${boxY + 31}L${b2.x - 10} ${boxY + 34.5}`, COLOR.soft, 1.2) +
          rbox(b2.x, boxY, b2.w, boxH, 6, COLOR.faint, `fill-opacity="0.22" stroke="${COLOR.dim}" stroke-width="0.95"`) +
          label(b2.x + b2.w / 2, boxY + 26, '51,801', { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:16px;font-weight:700"' }) +
          label(b2.x + b2.w / 2, boxY + 45, { en: 'Unique categories', ko: '중복 제거 카테고리' }, { anchor: 'middle', color: COLOR.soft, role: 'meta' })
      )
      out += fade(
        effIn,
        line(`M${b2.x + b2.w + 6} ${boxY + 31}H${b3.x - 6}M${b3.x - 10} ${boxY + 27.5}L${b3.x - 6} ${boxY + 31}L${b3.x - 10} ${boxY + 34.5}`, COLOR.pink, 1.3) +
          rbox(b3.x, boxY, b3.w, boxH, 6, COLOR.pink, `fill-opacity="0.10" stroke="${COLOR.pink}" stroke-opacity="0.72" stroke-width="1.1"`) +
          label(b3.x + b3.w / 2, boxY + 26, '~4,123', { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:16px;font-weight:700"' }) +
          label(b3.x + b3.w / 2, boxY + 45, { en: 'Effective tests', ko: '실효 검정 수' }, { anchor: 'middle', color: COLOR.ink, role: 'meta' }) +
          label(240, 276, {
            en: 'Shared variants correlate categories, reducing effective independent tests',
            ko: '여러 카테고리가 같은 변이를 공유해 실제 독립 검정 수는 약 4,123개',
          }, { anchor: 'middle', color: COLOR.soft, role: 'meta' })
      )
    }

    return fade(shown, out)
  }

  /** Act 3 (22.4s - 29.4s): Single-category quartet burden test (519 families) + shared-variant correlation. */
  function quartet(time: number): string {
    const enter = phaseInOut(time, T_QUARTET - 0.1, T_QUARTET + 0.45)
    const leave = phaseInOut(time, T_VOLC - 0.5, T_VOLC + 0.1)
    const shown = enter * (1 - leave)
    if (shown <= 0) return ''

    const leftX = 14
    const leftW = 226
    const rightX = 252
    const rightW = 214
    const cardY = 54
    const cardH = 200

    const countIn = phaseOut(time, T_QUARTET + 1.8, T_QUARTET + 2.3)
    const overlapIn = phaseOut(time, T_OVERLAP, T_OVERLAP + 0.65)
    const cutoffIn = phaseOut(time, T_OVERLAP + 1.6, T_OVERLAP + 2.2)

    // Left card: 519 quartet families & dot comparison for followed category
    const autPlaced = dotOrder
      .filter((k) => k < counts[0])
      .filter((k) => time > T_QUARTET + 0.45 + (dotOrder.indexOf(k) * 1.25) / dotOrder.length).length
    const sibPlaced = dotOrder
      .filter((k) => k >= counts[0])
      .filter((k) => time > T_QUARTET + 0.45 + (dotOrder.indexOf(k) * 1.25) / dotOrder.length).length

    const rrVal = (counts[0] / Math.max(1, counts[1])).toFixed(2)
    const pVal = pValue(counts[0], counts[0] + counts[1])
    const pStr = pVal < 0.01 ? pVal.toExponential(1) : pVal.toFixed(2)

    const leftCard =
      rbox(leftX, cardY, leftW, cardH, 6, COLOR.faint, `fill-opacity="0.15" stroke="${COLOR.faint}" stroke-width="0.95"`) +
      // Quartet family diagram
      person(leftX + 30, cardY + 22, COLOR.dim, 0.056) +
      person(leftX + 52, cardY + 22, COLOR.dim, 0.056) +
      line(`M${leftX + 41} ${cardY + 30}V${cardY + 37}M${leftX + 26} ${cardY + 37}H${leftX + 56}`, COLOR.dim, 0.9) +
      person(leftX + 26, cardY + 47, COLOR.pink, 0.056) +
      person(leftX + 56, cardY + 47, COLOR.soft, 0.056) +
      label(leftX + 74, cardY + 22, { en: '519 quartet families', ko: '519개 사인 가족 (쿼텟)' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
      label(leftX + 74, cardY + 36, { en: 'Autistic child vs sibling', ko: '자폐 자녀와 형제자매 짝비교' }, { role: 'meta', color: COLOR.soft }) +
      label(leftX + 74, cardY + 50, { en: 'Paired within each family', ko: '같은 부모 배경에서 대조' }, { role: 'meta', color: COLOR.dim }) +
      line(`M${leftX + 12} ${cardY + 64}H${leftX + leftW - 12}`, COLOR.faint, 0.85) +
      // Followed category tag
      label(leftX + 12, cardY + 80, { en: 'Followed category:', ko: '예시 카테고리:' }, { role: 'meta', color: COLOR.dim }) +
      label(leftX + 12, cardY + 94, { en: 'PhyloP indel, ATAC promoter, ASD', ko: '보존 indel, ATAC 프로모터, 자폐 유전자' }, { color: COLOR.pink, extra: 'style="font-size:10px;font-weight:600"' }) +
      // Variant counts (Autism vs Siblings)
      label(leftX + 12, cardY + 120, { en: 'Autism', ko: '자폐 자녀' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
      dots(range(autPlaced).map((i): [number, number] => [leftX + 68 + i * 11.5, cardY + 116]), 3.8, COLOR.pink) +
      fade(countIn, label(leftX + leftW - 12, cardY + 120, String(counts[0]), { anchor: 'end', color: COLOR.pink, extra: 'style="font-size:11.5px;font-weight:700"' })) +
      label(leftX + 12, cardY + 144, { en: 'Siblings', ko: '형제자매' }, { color: COLOR.soft, extra: 'style="font-size:10.5px"' }) +
      dots(range(sibPlaced).map((i): [number, number] => [leftX + 68 + i * 11.5, cardY + 140]), 3.8, COLOR.soft) +
      fade(countIn, label(leftX + leftW - 12, cardY + 144, String(counts[1]), { anchor: 'end', color: COLOR.soft, extra: 'style="font-size:11.5px;font-weight:600"' })) +
      // Quantitative binomial test readout
      fade(
        countIn,
        rbox(leftX + 12, cardY + 158, leftW - 24, 30, 4, COLOR.faint, 'fill-opacity="0.26"') +
          label(leftX + 20, cardY + 176.5, { en: `Rate ratio ${rrVal}×`, ko: `상대 비율 ${rrVal}배` }, { color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
          label(leftX + leftW - 20, cardY + 176.5, `P = ${pStr}`, { anchor: 'end', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' })
      )

    // Right card: Shared-variant nesting & effective tests derivation (labels left, nested bars + pins right)
    const tiers: Array<{ w: number; name: Bilingual; highlight?: boolean }> = [
      { w: 102, name: { en: 'All noncoding', ko: '전체 비암호화' } },
      { w: 78, name: { en: 'Promoters', ko: '프로모터' } },
      { w: 56, name: { en: 'ATAC prom.', ko: 'ATAC 프로모터' } },
      { w: 36, name: { en: 'Followed', ko: '예시 카테고리' }, highlight: true },
    ]
    const barX = rightX + 98
    let nestedBars = ''
    tiers.forEach((tier, i) => {
      const ty = cardY + 56 + i * 21
      const barOp = phaseOut(time, T_OVERLAP + 0.12 * i, T_OVERLAP + 0.45 + 0.12 * i)
      nestedBars += fade(
        barOp,
        label(rightX + 12, ty + 10.5, tier.name, {
          color: tier.highlight ? COLOR.pink : COLOR.soft,
          extra: `style="font-size:9.5px;font-weight:${tier.highlight ? '600' : '400'}"`,
        }) +
          rbox(
            barX,
            ty,
            tier.w,
            13,
            3,
            tier.highlight ? COLOR.pink : COLOR.faint,
            `fill-opacity="${tier.highlight ? '0.22' : '0.32'}" stroke="${tier.highlight ? COLOR.pink : COLOR.dim}" stroke-opacity="${tier.highlight ? '0.82' : '0.45'}" stroke-width="0.9"`
          )
      )
    })
    // Vertical variant pins piercing across multiple nested bars without touching any text
    const pinXs = [barX + 12, barX + 26, barX + 46, barX + 68]
    const pinDepths = [4, 4, 3, 2]
    const pinMarkup = pinXs
      .map((px, i) => {
        const py0 = cardY + 48
        const py1 = cardY + 56 + (pinDepths[i] - 1) * 21 + 13
        return (
          line(`M${px} ${py0}V${py1}`, i < 2 ? COLOR.pink : COLOR.soft, 1.15, 'stroke-dasharray="2 2" opacity="0.82"') +
          `<circle cx="${px}" cy="${py0}" r="2.2" fill="${i < 2 ? COLOR.pink : COLOR.soft}"/>`
        )
      })
      .join('')

    const rightCard = fade(
      overlapIn,
      rbox(rightX, cardY, rightW, cardH, 6, COLOR.faint, `fill-opacity="0.15" stroke="${COLOR.faint}" stroke-width="0.95"`) +
        label(rightX + 14, cardY + 21, { en: 'Why 4,123 effective tests?', ko: '실효 검정이 4,123개인 이유' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
        label(rightX + 14, cardY + 35, { en: 'Nested categories share variants', ko: '겹친 카테고리가 같은 변이를 공유' }, { role: 'meta', color: COLOR.soft }) +
        nestedBars +
        fade(phaseOut(time, T_OVERLAP + 0.65, T_OVERLAP + 1.15), pinMarkup) +
        fade(
          cutoffIn,
          line(`M${rightX + 14} ${cardY + 146}H${rightX + rightW - 14}`, COLOR.faint, 0.85) +
            label(rightX + 14, cardY + 163, { en: 'Strict CWAS threshold:', ko: 'CWAS 다중검정 기준:' }, { role: 'meta', color: COLOR.soft }) +
            rbox(rightX + 14, cardY + 170, rightW - 28, 22, 4, COLOR.pink, `fill-opacity="0.14" stroke="${COLOR.pink}" stroke-opacity="0.6" stroke-width="0.9"`) +
            label(rightX + rightW / 2, cardY + 184.5, 'P = 0.05 / 4,123 = 1.2×10⁻⁵', {
              anchor: 'middle',
              color: COLOR.pink,
              extra: `style="${MONO};font-size:9.8px;font-weight:600"`,
            })
        )
    )

    return fade(
      shown,
      label(14, 24, { en: 'Burden test per category and multiple testing', ko: '카테고리별 변이 부담 검정과 다중검정 보정' }, { color: COLOR.ink, role: 'head' }) +
        label(14, 41, { en: 'Each dot is one de novo variant counted in an autistic child or sibling', ko: '점 하나는 자폐 자녀나 형제자매에게 새로 생긴 변이 하나' }, { role: 'meta', color: COLOR.soft }) +
        leftCard +
        rightCard +
        label(14, 276, {
          en: 'Testing only promising categories mistakes chance for a real discovery',
          ko: '그럴듯한 카테고리만 골라 검정하면 우연을 발견으로 착각하기 쉬움',
        }, { role: 'meta', color: COLOR.dim })
    )
  }

  /** Acts 4–5 (29.4s - 45.6s & Infinity): Bidirectional CWAS volcano plot + quantitative takeaway card. */
  function volcano(time: number): string {
    const shown = phaseInOut(time, T_VOLC, T_VOLC + 0.55)
    if (shown <= 0) return ''

    const nominalIn = phaseOut(time, T_NOMINAL, T_NOMINAL + 0.55)
    const strictIn = phaseOut(time, T_STRICT, T_STRICT + 0.6)
    const statIn = phaseOut(time, T_FLOOD + 0.4, T_FLOOD + 1.0)
    const symIn = phaseOut(time, T_NOMINAL + 0.65, T_NOMINAL + 1.25)
    const takeIn = phaseOut(time, T_TAKEAWAY, T_TAKEAWAY + 0.65)
    const fall = phaseInOut(time, T_VOLC + 0.1, T_VOLC + 0.8)

    const yStrict = volcY(STRICT)
    const yNominal = volcY(NOMINAL)

    // Partition active points into 3 visual tiers for crisp layering
    const nullPts: Array<[number, number]> = []
    const sibPts: Array<[number, number]> = []
    const autPts: Array<[number, number]> = []

    for (const p of points) {
      if (p === followed) continue
      const start = T_FLOOD + p.delay
      if (time < start) continue
      const rise = phaseOut(time, start, start + 0.45)
      const pt: [number, number] = [p.x, volcY(p.height * rise)]
      if (p.height < NOMINAL) nullPts.push(pt)
      else if (p.logRR < 0) sibPts.push(pt)
      else autPts.push(pt)
    }

    // Left panel: Bidirectional CWAS volcano landscape
    let plot =
      rbox(VOLC.cardX, VOLC.cardY, VOLC.cardW, VOLC.cardH, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.95"`) +
      // Shaded clearance band above strict cutoff
      fade(strictIn, `<rect x="${VOLC.x0}" y="${VOLC.y0}" width="${VOLC.x1 - VOLC.x0}" height="${n1(yStrict - VOLC.y0)}" rx="2" fill="url(#wgsframework-clear)"/>`)

    // Y gridlines & ticks (-log10 P)
    ;[1, 2, 3, 4, 5].forEach((lp) => {
      const gy = volcY(lp)
      plot +=
        line(`M${VOLC.x0} ${n1(gy)}H${VOLC.x1}`, COLOR.faint, 0.7, 'opacity="0.48"') +
        label(VOLC.x0 - 6, gy + 3.5, String(lp), { anchor: 'end', color: COLOR.dim, role: 'meta' })
    })
    plot +=
      label(VOLC.x0 - 6, VOLC.y1 + 3.5, '0', { anchor: 'end', color: COLOR.dim, role: 'meta' }) +
      label(VOLC.cardX + 8, VOLC.y0 - 4, '-log10 P', { color: COLOR.dim, extra: 'style="font-size:9px"' }) +
      // Axes & central RR = 1.0 symmetry axis
      line(`M${VOLC.x0} ${VOLC.y0}V${VOLC.y1}H${VOLC.x1}`, COLOR.dim, 0.9, 'opacity="0.72"') +
      line(`M${VOLC.xMid} ${VOLC.y0}V${VOLC.y1}`, COLOR.dim, 0.85, 'stroke-dasharray="2 3" opacity="0.55"') +
      label(VOLC.xMid, VOLC.y1 + 13, '1.0×', { anchor: 'middle', color: COLOR.dim, extra: 'style="font-size:9.5px"' }) +
      label(VOLC.x0 + 4, VOLC.y1 + 25, { en: '← More in siblings', ko: '← 형제자매 우세' }, { color: COLOR.soft, extra: 'style="font-size:10px;font-weight:500"' }) +
      label(VOLC.x1 - 4, VOLC.y1 + 25, { en: 'More in autism →', ko: '자폐 자녀 우세 →' }, { anchor: 'end', color: COLOR.pink, extra: 'style="font-size:10px;font-weight:600"' })

    // Nominal P = 0.05 dashed reference line (label drawn above points for guaranteed readability)
    plot += fade(
      nominalIn,
      line(`M${VOLC.x0} ${n1(yNominal)}H${VOLC.x1}`, COLOR.dim, 0.95, 'stroke-dasharray="3 3" opacity="0.85"')
    )

    // Batched scatter points
    plot +=
      dots(nullPts, 1.7, COLOR.dim, 'opacity="0.62"') +
      dots(sibPts, 2.1, COLOR.soft) +
      dots(autPts, 2.1, COLOR.pink)

    // Nominal P = 0.05 label on top of scatter layer in clear right margin
    plot += fade(
      nominalIn,
      label(VOLC.x1 - 4, yNominal - 5, { en: 'Naive P = 0.05', ko: '단일 기준 P = 0.05' }, { anchor: 'end', color: COLOR.soft, extra: `style="font-size:9px" ${HALO}` })
    )

    // Top 3 peak halos on both sides to emphasize null symmetry
    if (nominalIn > 0) {
      let peakRings = ''
      topSib.forEach((p) => {
        peakRings += `<circle cx="${n1(p.x)}" cy="${n1(volcY(p.height))}" r="4.6" fill="none" stroke="${COLOR.soft}" stroke-width="1.1" opacity="0.8"/>`
      })
      topAut.forEach((p) => {
        peakRings += `<circle cx="${n1(p.x)}" cy="${n1(volcY(p.height))}" r="4.6" fill="none" stroke="${COLOR.pink}" stroke-width="1.1" opacity="0.8"/>`
      })
      plot += fade(nominalIn * (1 - 0.35 * strictIn), peakRings)
    }

    // Followed example category dot
    const fx = mix(VOLC.xMid, followed.x, fall)
    const fy = mix(VOLC.y1 - 30, volcY(followed.height), fall)
    plot +=
      `<circle cx="${n1(fx)}" cy="${n1(fy)}" r="${n1(mix(6.5, 4.4, fall))}" fill="${COLOR.pink}" stroke="${COLOR.ink}" stroke-width="1.1"/>` +
      fade(
        1 - strictIn,
        label(fx + 7, fy + 3, { en: 'Followed', ko: '예시' }, { color: COLOR.pink, extra: `style="font-size:9.5px;font-weight:600" ${HALO}` })
      )

    // Strict CWAS threshold bar (P = 0.05 / 4,123)
    plot += fade(
      strictIn,
      line(`M${VOLC.x0} ${n1(yStrict)}H${VOLC.x1}`, COLOR.ink, 1.5, 'stroke-dasharray="5 3.5"') +
        label(VOLC.x0 + 4, yStrict - 5.5, { en: 'CWAS bar (4,123 eff. tests)', ko: 'CWAS 기준 (실효 검정 4,123개)' }, { color: COLOR.ink, extra: `style="font-size:9.5px;font-weight:600" ${HALO}` }) +
        label(VOLC.x1 - 4, yStrict + 12, { en: '0 categories pass', ko: '통과 0개' }, { anchor: 'end', color: COLOR.pink, extra: `style="font-size:9.5px;font-weight:600" ${HALO}` })
    )

    // Right editorial summary card (study scale, symmetry check, and power takeaway)
    const rx = CARD_R.x
    const rw = CARD_R.w
    const inL = rx + 11
    const inR = rx + rw - 11
    const barTrackW = 54

    const autBarW = (maxAut / STRICT) * barTrackW
    const sibBarW = (maxSib / STRICT) * barTrackW

    const rightCard =
      rbox(rx, CARD_R.y, rw, CARD_R.h, 6, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.95"`) +
      // Section 1: Study scale
      fade(
        statIn,
        label(inL, CARD_R.y + 18, { en: '519 families', ko: '519가족 분석' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:700"' }) +
          label(inL, CARD_R.y + 34, { en: 'Categories', ko: '카테고리' }, { role: 'meta', color: COLOR.soft }) +
          label(inR, CARD_R.y + 34, '51,801', { anchor: 'end', role: 'meta', color: COLOR.ink, extra: 'style="font-weight:600"' }) +
          label(inL, CARD_R.y + 49, { en: 'Effective tests', ko: '실효 검정' }, { role: 'meta', color: COLOR.soft }) +
          label(inR, CARD_R.y + 49, '4,123', { anchor: 'end', role: 'meta', color: COLOR.pink, extra: 'style="font-weight:600"' }) +
          line(`M${inL} ${CARD_R.y + 60}H${inR}`, COLOR.faint, 0.85)
      ) +
      // Section 2: Symmetry check (max -log10 P autism vs sibling)
      fade(
        symIn,
        label(inL, CARD_R.y + 76, { en: 'Peak symmetry', ko: '양쪽 최대치 대칭' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
          label(inL, CARD_R.y + 92, { en: 'Autism', ko: '자폐' }, { extra: 'style="font-size:9.5px"', color: COLOR.pink }) +
          rbox(inL + 38, CARD_R.y + 85, barTrackW, 7, 2.2, COLOR.faint, 'fill-opacity="0.38"') +
          rbox(inL + 38, CARD_R.y + 85, autBarW * symIn, 7, 2.2, COLOR.pink) +
          label(inR, CARD_R.y + 92, maxAut.toFixed(1), { anchor: 'end', extra: 'style="font-size:9.2px;font-weight:600"', color: COLOR.pink }) +
          label(inL, CARD_R.y + 108, { en: 'Sibling', ko: '형제' }, { extra: 'style="font-size:9.5px"', color: COLOR.soft }) +
          rbox(inL + 38, CARD_R.y + 101, barTrackW, 7, 2.2, COLOR.faint, 'fill-opacity="0.38"') +
          rbox(inL + 38, CARD_R.y + 101, sibBarW * symIn, 7, 2.2, COLOR.soft) +
          label(inR, CARD_R.y + 108, maxSib.toFixed(1), { anchor: 'end', extra: 'style="font-size:9.2px;font-weight:600"', color: COLOR.soft }) +
          label(inL, CARD_R.y + 123, { en: 'Matches chance noise', ko: '우연 변동과 같은 수준' }, { extra: 'style="font-size:9.2px"', color: COLOR.dim }) +
          line(`M${inL} ${CARD_R.y + 133}H${inR}`, COLOR.faint, 0.85)
      ) +
      // Section 3: Outcome & cohort-size takeaway
      fade(
        takeIn,
        rbox(inL, CARD_R.y + 141, rw - 22, 20, 4, COLOR.pink, `fill-opacity="0.14" stroke="${COLOR.pink}" stroke-opacity="0.65" stroke-width="0.9"`) +
          label(rx + rw / 2, CARD_R.y + 154.5, { en: '0 / 51,801 passed', ko: '기준 통과: 0개' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:10px;font-weight:700"' }) +
          label(inL, CARD_R.y + 176, { en: 'Effect is modest;', ko: '비암호화 효과는 작아' }, { extra: 'style="font-size:10px;font-weight:600"', color: COLOR.ink }) +
          label(inL, CARD_R.y + 190, { en: 'larger cohorts needed', ko: '더 큰 연구 규모 필요' }, { extra: 'style="font-size:10px"', color: COLOR.soft })
      )

    return fade(
      shown,
      label(14, 24, { en: 'Category-wide association across 51,801 categories', ko: '카테고리 51,801개 전체 연관성 검정 (CWAS)' }, { color: COLOR.ink, role: 'head' }) +
        label(14, 40, { en: 'Two-sided binomial burden test in 519 autism quartet families', ko: '자폐 519가족 대상, 양측 이항검정 결과 비교' }, { role: 'meta', color: COLOR.soft }) +
        plot +
        rightCard +
        label(14, 276, {
          en: 'Each dot: one category (n ≥ 7 variants). Sibling peaks match autism peaks.',
          ko: '점 하나: 변이 7개 이상 카테고리 하나. 형제자매 쪽과 자폐 쪽 최대치가 대칭',
        }, { role: 'meta', color: COLOR.dim })
    )
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') +
      intro(time) +
      tracks(time) +
      moving(time) +
      columns(time) +
      quartet(time) +
      volcano(time),
    caption(time) {
      if (time < T_TRACKS) return { en: 'Outside genes, no triplet code tells which variants matter', ko: '유전자 바깥은 암호 규칙이 없어 중요한 변이를 알기 어렵습니다' }
      if (time < T_MOVE) return { en: 'CWAS describes each new variant across five annotation axes', ko: 'CWAS는 새로 생긴 변이 하나를 다섯 가지 기준으로 주석합니다' }
      if (time < T_SWITCH[1]) return { en: 'One label from each axis combines into a specific category', ko: '다섯 가지에서 하나씩 골라 조합하면 카테고리 하나가 됩니다' }
      if (time < T_ALL) return { en: 'Using "Any", one variant enters many broad-to-narrow groups', ko: '전체 선택 덕분에 변이 하나가 넓은 것부터 좁은 카테고리에 들어갑니다' }
      if (time < T_QUARTET) return { en: '66,402 combinations yield 51,801 unique CWAS categories', ko: '조합 66,402개에서 중복을 빼면 카테고리 51,801개가 남습니다' }
      if (time < T_OVERLAP) return { en: 'Each category compares autistic children to siblings (519)', ko: '519가족에서 카테고리마다 자폐 자녀와 형제자매의 변이를 비교합니다' }
      if (time < T_VOLC) return { en: 'Shared variants equal about 4,123 effective tests in CWAS', ko: '같은 변이를 공유해 전체 검정은 실효 검정 4,123개와 같습니다' }
      if (time < T_NOMINAL) return { en: 'CWAS runs the same burden test across all 51,801 categories', ko: '유전자 바깥 카테고리 51,801개를 모두 같은 방법으로 검정합니다' }
      if (time < T_STRICT) return { en: 'Sibling and autism peaks match, showing how chance misleads', ko: '형제자매 우세와 자폐 우세가 대칭을 이뤄 우연 신호를 보여 줍니다' }
      if (time < T_TAKEAWAY) return { en: 'Under one strict bar for 4,123 tests, no category passed', ko: '실효 검정 4,123개 기준을 넘은 카테고리는 하나도 없었습니다' }
      return { en: 'No category passed CWAS; larger studies are needed next', ko: '기준을 넘은 카테고리는 없었고 더 큰 규모의 연구가 필요합니다' }
    },
  }
}
