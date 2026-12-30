/**
 * Whole-genome doubling in cancer, after the pan-cancer proteogenomic study of Chang et al. (2024),
 * Clinical and Translational Medicine 14(8):e1796.
 *
 * 1. Mechanism (2n -> 4n): a synthetic diploid cell duplicates its chromosomes and either divides
 *    via the mitotic spindle into two 2n cells or skips cytokinesis to retain four sets (4n, WGD).
 * 2. Pan-cancer prevalence: 1,060 CPTAC tumours across 10 cancer types (20 synthetic tumours drawn
 *    per cancer following published shares, Fig. 1C): 42% WGD+ overall, spanning 83% (ovary) to
 *    9.4% (pancreas).
 * 3. Three structural WGD types: cancers regroup into Type 1 (lung adeno, lung squamous, head and
 *    neck: whole-chromosome loss and shattering), Type 2 (ovary, breast: focal short losses), and
 *    Type 3 (brain, colon, kidney, uterus, pancreas: predominantly intact four-set tetraploidy).
 * 4. Proteogenomic divergence: integrating DNA, RNA, protein, and phosphoprotein layers reveals
 *    dosage buffering alongside kinase signaling; only Type 1 combines upregulated cell-division
 *    programs (MYC, E2F, kinases) with downregulated immune response.
 * 5. Candidate WGD+ vulnerabilities: multi-omics prioritization highlights candidate targets
 *    (BPTF, E2F3, TFDP1/2, SREBF2) that selectively impair WGD+ cell viability in cell-line models,
 *    requiring further preclinical validation before clinical translation.
 */
import {
  COLOR, area, clamp, label, line, mix, n1, phaseInOut, phaseOut, placeMotif, range, shuffle,
  type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_SPINDLE } from './motifs/cells'

const MONO = 'font-family:var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)'

const DEFS =
  MOTIF_SPINDLE +
  `<linearGradient id="doubling-rule" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `<stop offset="12%" stop-color="${COLOR.faint}" stop-opacity="0.9"/>` +
  `<stop offset="88%" stop-color="${COLOR.faint}" stop-opacity="0.9"/>` +
  `<stop offset="100%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `</linearGradient>` +
  `<linearGradient id="doubling-vuln-grad" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0.28"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0.06"/>` +
  `</linearGradient>`

const CHROMOSOMES = 6
const PIECES = 10
const ROD = { step: 6.8, width: 4.6, height: 42 }

const DIVISION = { left: 124, right: 356, y: 158, column: 28, rowGap: 7, scale: 0.64 }
const TUMOURS = 20
const ROWS = { name: 14, top: 61, pitch: 20.2, dots: 122, step: 14.4 }
const PANEL = { left: 128, first: 162, pitch: 54, line: 118 }

/** Timeline in seconds (40.5s total, ~1.59x of original 25.4s). */
const COPY = 1.4
const SPLIT = 3.4
const SHARES = 7.4
const FOUND = SHARES + 1.0
const SORT = SHARES + 3.2
const REGROUP = 15.0
const TYPE = [16.8, 19.8, 22.6]
const PROTEO = 25.8
const PATHWAY = 29.0
const TARGETS = 33.4
const VULN = 36.8
const END = 40.5

/** The 10 CPTAC cancer types: published WGD+ share (Fig. 1C) and WGD structural type (0 to 2). */
const CANCERS: Array<{ name: Bilingual; share: number; pct: string; type: number }> = [
  { name: { en: 'Ovary', ko: '난소암' }, share: 0.83, pct: '83%', type: 1 },
  { name: { en: 'Breast', ko: '유방암' }, share: 0.59, pct: '59%', type: 1 },
  { name: { en: 'Brain', ko: '뇌종양' }, share: 0.53, pct: '53%', type: 2 },
  { name: { en: 'Colon', ko: '대장암' }, share: 0.52, pct: '52%', type: 2 },
  { name: { en: 'Kidney', ko: '신장암' }, share: 0.42, pct: '42%', type: 2 },
  { name: { en: 'Lung, adeno', ko: '폐 선암' }, share: 0.39, pct: '39%', type: 0 },
  { name: { en: 'Lung, squamous', ko: '폐 편평상피암' }, share: 0.36, pct: '36%', type: 0 },
  { name: { en: 'Head and neck', ko: '두경부암' }, share: 0.35, pct: '35%', type: 0 },
  { name: { en: 'Uterus', ko: '자궁내막암' }, share: 0.26, pct: '26%', type: 2 },
  { name: { en: 'Pancreas', ko: '췌장암' }, share: 0.094, pct: '9.4%', type: 2 },
]

/** `rates` are mean numbers of events: lost chromosomes, shattered chromosomes, lost short pieces. */
const TYPES: Array<{
  name: Bilingual
  tag: Bilingual
  tagColor: string
  rates: number[]
  top: number
  height: number
  namePitch: number
}> = [
  {
    name: { en: 'Type 1: Highly unstable', ko: '1형: 고도 불안정 유전체' },
    tag: { en: 'Whole loss + shattering', ko: '염색체 소실과 파쇄' },
    tagColor: COLOR.pink,
    rates: [2, 3, 0.3],
    top: 10,
    height: 76,
    namePitch: 19,
  },
  {
    name: { en: 'Type 2: Focal instability', ko: '2형: 국소적 불안정' },
    tag: { en: 'Short focal losses', ko: '짧은 구간 소실' },
    tagColor: COLOR.soft,
    rates: [0, 0, 4],
    top: 94,
    height: 76,
    namePitch: 20,
  },
  {
    name: { en: 'Type 3: Tetraploidy (4n)', ko: '3형: 4배체(4n) 우세' },
    tag: { en: 'Four intact sets', ko: '온전한 네 벌 유지' },
    tagColor: COLOR.ink,
    rates: [0, 0, 0],
    top: 178,
    height: 92,
    namePitch: 16.5,
  },
]

/** Proteogenomic dosage layers from DNA copy gain to active kinase signaling. */
const OMICS_LAYERS: Array<{
  name: Bilingual
  status: Bilingual
  fill: number
  color: string
  fillOp: number
  accentCap?: boolean
}> = [
  { name: { en: 'DNA copy', ko: 'DNA 복제 수' }, status: { en: '2× gain', ko: '2배 증가' }, fill: 0.94, color: COLOR.ink, fillOp: 0.62 },
  { name: { en: 'RNA activity', ko: 'RNA 발현' }, status: { en: 'Attenuated', ko: '부분 반영' }, fill: 0.72, color: COLOR.soft, fillOp: 0.65 },
  { name: { en: 'Protein', ko: '단백질량' }, status: { en: 'Buffered', ko: '용량 완충' }, fill: 0.54, color: COLOR.dim, fillOp: 0.72, accentCap: true },
  { name: { en: 'Phospho', ko: '인산화 신호' }, status: { en: 'Kinase surge', ko: '효소 활성' }, fill: 0.86, color: COLOR.pink, fillOp: 0.88 },
]

/** Diverging pathway shifts (WGD+ vs WGD-) across the three WGD types, normalized to [-1, 1]. */
const PATHWAYS: Array<{ line1: Bilingual; line2: Bilingual; values: [number, number, number] }> = [
  {
    line1: { en: 'Cell cycle', ko: '세포 분열' },
    line2: { en: 'MYC, E2F', ko: 'MYC, E2F' },
    values: [0.92, 0.14, -0.06],
  },
  {
    line1: { en: 'Kinase', ko: '인산화' },
    line2: { en: 'signaling', ko: '효소 신호' },
    values: [0.82, 0.24, 0.05],
  },
  {
    line1: { en: 'Immune', ko: '면역 반응' },
    line2: { en: 'response', ko: '경로 활성' },
    values: [-0.86, 0.16, 0.12],
  },
]

/** Candidate WGD+ vulnerability targets prioritized in Chang et al. (2024). */
const CANDIDATES: Array<{ gene: string; role: Bilingual; score: number }> = [
  { gene: 'BPTF', role: { en: 'Chromatin remodeling', ko: '염색질 재구성' }, score: 0.90 },
  { gene: 'E2F3', role: { en: 'Cell-cycle TF', ko: '세포주기 전사인자' }, score: 0.84 },
  { gene: 'TFDP1/2', role: { en: 'E2F partner', ko: 'E2F 결합 인자' }, score: 0.76 },
  { gene: 'SREBF2', role: { en: 'Lipid metabolism', ko: '지질 대사 조절' }, score: 0.70 },
]

/** One chromosome: pieces kept by each parental copy, excess amplified pieces, and shatter offsets. */
interface Chromosome {
  copies: boolean[][]
  extra: boolean[]
  shattered: number
  fly: Array<[number, number]>
}

function poisson(rate: number, random: Random): number {
  let n = 0
  for (let p = random(); p > Math.exp(-rate); p *= random()) n++
  return n
}

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

/** A genome after random structural events, and how many of each kind occurred. */
function damaged([whole, shattered, short]: number[], random: Random) {
  const genome: Chromosome[] = range(CHROMOSOMES).map(() => ({
    copies: range(2).map(() => range(PIECES).map(() => true)),
    extra: range(PIECES).map(() => false),
    shattered: -1,
    fly: range(PIECES).map(() => [16 * (random() - 0.5), 12 * (random() - 0.5)]),
  }))
  const counts = [poisson(whole, random), poisson(shattered, random), poisson(short, random)]
  if (counts[0] + counts[1] + counts[2] > CHROMOSOMES) return null
  const order = shuffle(range(CHROMOSOMES), random)
  const hit = (n: number) => order.splice(0, n).map((i) => ({ chromosome: genome[i], copy: Math.floor(random() * 2) }))
  for (const { chromosome, copy } of hit(counts[0])) chromosome.copies[copy].fill(false)
  for (const { chromosome, copy } of hit(counts[1])) {
    chromosome.shattered = copy
    for (let from = 0; from < PIECES; ) {
      const to = Math.min(PIECES, from + 2 + Math.floor(random() * 2))
      const fate = random()
      for (let k = from; k < to; k++) {
        if (fate < 0.4) chromosome.copies[copy][k] = false
        else if (fate > 0.6) chromosome.extra[k] = true
      }
      from = to
    }
  }
  for (const { chromosome, copy } of hit(counts[2])) {
    const from = Math.floor(random() * (PIECES - 2))
    chromosome.copies[copy].fill(false, from, from + 3)
  }
  return { genome, counts }
}

function threeGenomes(random: Random): Chromosome[][] {
  return TYPES.map(({ rates }, type) => {
    for (;;) {
      const result = damaged(rates, random)
      if (!result) continue
      const [whole, shattered, short] = result.counts
      const pieces = result.genome.reduce((s, c) => s + c.extra.filter(Boolean).length, 0)
      if (type === 0 ? whole >= 2 && whole <= 3 && shattered >= 2 && pieces >= 9 : type === 1 ? short >= 3 && short <= 5 : true) {
        return result.genome
      }
    }
  })
}

const circle = (x: number, y: number, r: number) =>
  `M${n1(x - r)} ${n1(y)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0z`

/** One or more touching cells with a unified membrane outline and subtle inner nuclear ring. */
function membrane(cells: Array<[number, number, number]>, stroke: string = COLOR.soft, accent = 0): string {
  const d = cells.map(([x, y, r]) => circle(x, y, r)).join('')
  const inner = cells
    .map(([x, y, r]) => `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(Math.max(4, r - 6))}" fill="none" stroke="${COLOR.faint}" stroke-width="0.9" stroke-dasharray="2.5 3" opacity="0.65"/>`)
    .join('')
  return (
    line(d, stroke, 2.2) +
    area(d, COLOR.bg) +
    area(d, COLOR.faint, 'fill-opacity="0.24"') +
    (accent > 0 ? area(d, COLOR.pink, `fill-opacity="${(0.08 * accent).toFixed(2)}"`) : '') +
    inner
  )
}

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

/** The runs of a chromosome rod where `on` holds, as one path. */
function rod(x: number, top: number, on: (piece: number) => boolean, scale = 1): string {
  const h = (ROD.height * scale) / PIECES
  const cap = (ROD.width * scale) / 2
  let d = ''
  for (let k = 0; k < PIECES; k++) {
    if (!on(k) || (k > 0 && on(k - 1))) continue
    let end = k
    while (end < PIECES && on(end)) end++
    d += `M${n1(x)} ${n1(top + k * h + cap)}V${n1(top + end * h - cap)}`
  }
  return d
}
const all = () => true

/** Colours of the copies from the two parents. */
const PARENT = [COLOR.ink, COLOR.dim]
const LOST = 'stroke-dasharray="0.6 3.8"'
const before = (parent: number) => parent - 0.5
const after = (parent: number, second: boolean) => (parent ? 1 : -1) * (second ? 0.5 : 1.5)

export function create(random: Random): Scene {
  const genomes = threeGenomes(random)

  // Tumours stand in random order first; sorting moves the WGD+ ones to the left.
  const rows = CANCERS.map(({ share }) => {
    const doubled = Math.round(TUMOURS * share)
    const order = shuffle(range(TUMOURS), random)
    return order.map((seat, k) => ({ seat, sorted: k, doubled: k < doubled, found: 1.2 * random() }))
  })

  // Vertical baselines of the 10 cancer names once regrouped into the 3 WGD types.
  const grouped = CANCERS.map(({ type }, i) => {
    const members = CANCERS.flatMap((c, k) => (c.type === type ? [k] : []))
    const { top, height, namePitch } = TYPES[type]
    return top + height / 2 + 4 + (members.indexOf(i) - (members.length - 1) / 2) * namePitch
  })

  /** Act 1: Usual diploid mitosis (2n -> 2n + 2n) vs whole-genome doubling (2n -> 4n). */
  function division(time: number): string {
    const shown = 1 - phaseInOut(time, SHARES - 0.55, SHARES)
    if (shown <= 0) return ''

    const copied = phaseOut(time, COPY, COPY + 1.0)
    const apart = phaseInOut(time, SPLIT, SPLIT + 1.4)
    const settled = phaseOut(time, SPLIT + 1.15, SPLIT + 1.7)
    const { left, right, y, column, rowGap, scale } = DIVISION
    const step = ROD.step * scale
    const height = ROD.height * scale
    const rBase = mix(46, 51, copied)
    const rSplit = mix(rBase, 40, apart)
    const rWgd = mix(rBase, 55, apart)
    const place = (i: number, x: number, width: number): [number, number] => [
      x + ((i % 3) - 1) * width,
      y + (i < 3 ? -height - rowGap / 2 : rowGap / 2),
    ]

    const sides = ['', '']
    let centromeres = ''
    for (const i of range(CHROMOSOMES)) {
      for (const parent of [0, 1]) {
        for (const second of [false, true]) {
          if (second && copied === 0) continue
          const slot = mix(before(parent), after(parent, second), copied)
          const [rx, rtop] = place(i, right, column)
          const rcx = rx + slot * step
          sides[parent] += rod(rcx, rtop, all, scale)
          centromeres += `M${n1(rcx)} ${n1(rtop + height * 0.42)}h.01`

          const [lx, ltop] = place(i, left + (second ? 45 : -45) * apart, mix(column, 17, apart))
          const lcx = lx + mix(slot, before(parent), apart) * step
          sides[parent] += rod(lcx, ltop, all, scale)
          centromeres += `M${n1(lcx)} ${n1(ltop + height * 0.42)}h.01`
        }
      }
    }

    const spindleOp = phaseOut(time, SPLIT - 0.15, SPLIT + 0.35) * (1 - 0.35 * phaseOut(time, SPLIT + 1.5, SPLIT + 2.3))
    const failOp = phaseOut(time, SPLIT + 0.2, SPLIT + 0.8) * (1 - 0.3 * phaseOut(time, SPLIT + 1.8, SPLIT + 2.4))
    const ploidyRight = copied > 0.5 ? '4n' : '2n'
    const ploidyLeft = apart > 0.55 ? '2n + 2n' : copied > 0.5 ? '4n → 2n' : '2n'

    // Editorial header + two comparison cards
    let out =
      label(14, 22, { en: 'Normal mitosis vs whole-genome doubling', ko: '보통 세포 분열과 전장 유전체 배수화' }, { color: COLOR.ink, role: 'head' }) +
      label(14, 37, { en: 'Diploid cells (2n) copy DNA and either divide or retain four sets', ko: '2배체(2n) 복제 후 정상 분열하거나 세포질 분열 없이 4배체로 남음' }, { role: 'meta' }) +
      // Left card: Usual cell division
      rbox(14, 48, 220, 212, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(25, 67, { en: 'Usual cell division', ko: '보통 세포 분열' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
      rbox(174, 54, 50, 17, 8.5, COLOR.faint, `fill-opacity="0.35" stroke="${COLOR.dim}" stroke-opacity="0.55" stroke-width="0.8"`) +
      label(199, 66, ploidyLeft, { anchor: 'middle', color: COLOR.ink, extra: `style="${MONO};font-size:9.5px;font-weight:600"` }) +
      // Right card: Whole-genome doubling
      rbox(246, 48, 220, 212, 6, COLOR.faint, `fill-opacity="0.14" stroke="${apart > 0.5 ? COLOR.pink : COLOR.faint}" stroke-opacity="${apart > 0.5 ? '0.55' : '1'}" stroke-width="0.95"`) +
      label(257, 67, { en: 'Whole-genome doubling', ko: '전장 유전체 배수화' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
      rbox(416, 54, 40, 17, 8.5, copied > 0.5 ? COLOR.pink : COLOR.faint, `fill-opacity="${copied > 0.5 ? '0.20' : '0.35'}" stroke="${copied > 0.5 ? COLOR.pink : COLOR.dim}" stroke-opacity="0.65" stroke-width="0.8"`) +
      label(436, 66, ploidyRight, { anchor: 'middle', color: copied > 0.5 ? COLOR.pink : COLOR.ink, extra: `style="${MONO};font-size:9.5px;font-weight:700"` })

    // Membranes, spindle, failed cytokinesis guide, chromosomes
    out +=
      membrane([[left - 45 * apart, y, rSplit], [left + 45 * apart, y, rSplit]]) +
      membrane([[right, y, rWgd]], apart > 0.45 ? COLOR.pink : COLOR.soft, apart) +
      fade(spindleOp * 0.65, placeMotif('m-spindle', left, y, mix(0.36, 0.72, apart))) +
      fade(
        failOp,
        line(`M${right} ${y - rWgd - 5}V${y + rWgd + 5}`, COLOR.pink, 1.1, 'stroke-dasharray="3 3" opacity="0.65"') +
          line(`M${right - 4} ${y - rWgd - 9}L${right + 4} ${y - rWgd - 1}M${right + 4} ${y - rWgd - 9}L${right - 4} ${y - rWgd - 1}`, COLOR.pink, 1.3)
      ) +
      sides.map((d, parent) => line(d, PARENT[parent], ROD.width * scale)).join('') +
      line(centromeres, COLOR.bg, 1.6, 'opacity="0.85"')

    // Stage badges inside cards
    out +=
      fade(
        phaseOut(time, COPY + 0.1, COPY + 0.5) * (1 - phaseOut(time, SPLIT + 0.2, SPLIT + 0.6)),
        label(left, 232, { en: 'DNA replicated (4n)', ko: 'DNA 복제 완료 (4n)' }, { anchor: 'middle', role: 'meta', color: COLOR.soft }) +
          label(right, 232, { en: 'DNA replicated (4n)', ko: 'DNA 복제 완료 (4n)' }, { anchor: 'middle', role: 'meta', color: COLOR.pink })
      ) +
      fade(
        settled,
        label(left, 231, { en: 'Two cells, 2 sets each', ko: '염색체 2벌씩 두 세포' }, { anchor: 'middle', role: 'meta', color: COLOR.ink }) +
          label(left, 246, { en: 'Balanced diploid state', ko: '정상 2배체 유지' }, { anchor: 'middle', role: 'meta', color: COLOR.dim }) +
          label(right, 231, { en: 'One cell, 4 sets (WGD)', ko: '염색체 4벌 한 세포 (WGD)' }, { anchor: 'middle', role: 'meta', color: COLOR.pink }) +
          label(right, 246, { en: 'No division: tetraploidy', ko: '세포질 분열 실패로 4배체' }, { anchor: 'middle', role: 'meta', color: COLOR.soft })
      )

    // Bottom legend bar
    out +=
      line('M18 273V283', COLOR.ink, 3.2) +
      line('M25 273V283', COLOR.dim, 3.2) +
      label(34, 282, { en: 'Two parental chromosome sets', ko: '부모에게서 받은 염색체 두 벌' }, { role: 'meta', color: COLOR.soft }) +
      label(466, 282, { en: '6 representative chromosome pairs', ko: '대표 염색체 6쌍 모식도' }, { anchor: 'end', role: 'meta', color: COLOR.dim })

    return fade(shown, out)
  }

  /** Shift and vertical baseline of each cancer: ordered by share (Act 2), then grouped by type (Act 3). */
  function lineUp(time: number): Array<[number, number]> {
    const s = phaseInOut(time, REGROUP + 0.25, REGROUP + 1.55)
    return CANCERS.map(({ type }, i) => [
      type === 0 ? 48 * Math.sin(Math.PI * s) : 0,
      mix(ROWS.top + i * ROWS.pitch, grouped[i], s),
    ])
  }

  const names = (time: number) =>
    lineUp(time)
      .map(([shift, y], i) =>
        label(ROWS.name + shift, y, CANCERS[i].name, {
          color: COLOR.ink,
          extra: 'style="font-size:10.8px"',
        })
      )
      .join('')

  /** Act 2: Pan-cancer WGD+ prevalence across 1,060 tumours in 10 cancer types (CPTAC). */
  function shares(time: number): string {
    const shown = phaseOut(time, SHARES, SHARES + 0.45) * (1 - phaseOut(time, REGROUP, REGROUP + 0.45))
    if (shown <= 0) return ''

    const sort = phaseInOut(time, SORT, SORT + 1.5)
    const foundBadge = phaseOut(time, FOUND + 0.6, FOUND + 1.1)
    const meanIn = phaseOut(time, SORT + 0.9, SORT + 1.5)
    const at = lineUp(time)
    const others = 1 - phaseOut(time, REGROUP, REGROUP + 0.35)

    let plain = ''
    let doubled = ''
    let rising = ''
    let tracks = ''
    let pctLabels = ''

    rows.forEach((row, i) => {
      const [shift, y] = at[i]
      tracks += rbox(ROWS.dots - 6 + shift, y - 9.5, (TUMOURS - 1) * ROWS.step + 12, 10, 5, COLOR.faint, `fill-opacity="${(0.16 * others).toFixed(2)}"`)
      for (const t of row) {
        const cx = ROWS.dots + shift + mix(t.seat, t.sorted, sort) * ROWS.step
        const d = `M${n1(cx)} ${n1(y - 4.5)}h.01`
        const s = t.doubled ? phaseOut(time, FOUND + t.found, FOUND + t.found + 0.32) : 0
        if (s >= 1) doubled += d
        else {
          plain += d
          if (s > 0) rising += line(d, COLOR.pink, mix(4.5, 9.6, s))
        }
      }
      const isExtreme = i === 0 || i === CANCERS.length - 1
      pctLabels += fade(
        sort * others,
        label(466, y, CANCERS[i].pct, {
          anchor: 'end',
          color: isExtreme ? COLOR.pink : COLOR.soft,
          role: 'meta',
          extra: isExtreme ? 'style="font-weight:700"' : '',
        })
      )
    })

    // 42% pan-cancer mean vertical reference line (cleanly in the gap after 8 dots = 42% Kidney)
    const meanX = ROWS.dots + 7.5 * ROWS.step
    const meanLine = fade(
      meanIn * others,
      line(`M${n1(meanX)} 51V256`, COLOR.ink, 1, 'stroke-dasharray="3 3" opacity="0.65"') +
        rbox(meanX - 31, 258, 62, 16, 8, COLOR.bg, `stroke="${COLOR.dim}" stroke-width="0.85"`) +
        label(meanX, 269, { en: '42% mean', ko: '평균 42%' }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:9px;font-weight:600"' })
    )

    const header = fade(
      others,
      label(14, 22, { en: 'WGD in 1,060 tumours (10 cancers)', ko: '암 10종 1,060개 종양의 WGD 비율' }, { color: COLOR.ink, role: 'head' }) +
        fade(
          foundBadge,
          rbox(340, 9, 126, 19, 9.5, COLOR.pink, `fill-opacity="0.16" stroke="${COLOR.pink}" stroke-opacity="0.62" stroke-width="0.9"`) +
            label(403, 21.8, { en: '42% WGD+ overall', ko: '전체 42% WGD 양성' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:10px;font-weight:600"' })
        ) +
        line('M122 40h.01', COLOR.pink, 8.6) +
        label(132, 44, { en: 'WGD+ tumour', ko: 'WGD 양성 종양' }, { role: 'meta', color: COLOR.pink }) +
        line('M232 40h.01', COLOR.dim, 6.2) +
        label(242, 44, { en: 'WGD− tumour', ko: '비배수화 종양' }, { role: 'meta', color: COLOR.soft }) +
        label(466, 44, { en: 'WGD+ share', ko: '양성 비율' }, { anchor: 'end', role: 'meta', color: COLOR.dim }) +
        `<rect x="14" y="49" width="452" height="1" fill="url(#doubling-rule)"/>` +
        label(14, 289, { en: 'CPTAC cohort: 20 synthetic tumours per cancer type', ko: 'CPTAC 공개 자료: 암종별 20개 모의 종양으로 비율 표시' }, { role: 'meta', color: COLOR.dim })
    )

    return fade(
      shown,
      header +
        tracks +
        fade(others, line(plain, COLOR.dim, 6.2)) +
        line(doubled, COLOR.pink, 9.6) +
        rising +
        meanLine +
        pctLabels
    )
  }

  /** One panel of 6 chromosome pairs undergoing type-specific damage and doubling (Act 3). */
  function genomePanel(type: number, time: number): string {
    const start = TYPE[type]
    const hurt = type === 2 ? 0 : phaseOut(time, start + 0.65, start + 1.55)
    const dblStart = start + (type === 2 ? 0.7 : 1.75)
    const twice = phaseInOut(time, dblStart, dblStart + 0.85)
    const top = TYPES[type].top + 25
    const h = ROD.height / PIECES
    const sides = ['', '']
    let whole = ''
    let lost = ''
    let extra = ''
    let centro = ''

    genomes[type].forEach((c, i) => {
      const x = PANEL.first + i * PANEL.pitch
      for (const parent of [0, 1]) {
        const kept = c.copies[parent]
        for (const second of [false, true]) {
          if (second && twice === 0) continue
          const at = x + mix(before(parent), after(parent, second), twice) * ROD.step
          if (hurt > 0 && hurt < 1 && c.shattered === parent) {
            const far = Math.sin(Math.PI * hurt)
            c.fly.forEach(([dx, dy], k) => {
              const d = `M${n1(at + dx * far)} ${n1(top + (k + 0.5) * h + dy * far - 0.8)}v1.6`
              if (kept[k]) sides[parent] += d
              else whole += line(d, PARENT[parent], ROD.width, `opacity="${(1 - hurt).toFixed(2)}"`)
            })
          } else {
            sides[parent] += rod(at, top, (k) => hurt === 0 || kept[k])
            if (hurt > 0 && hurt < 1) {
              whole += line(rod(at, top, all), PARENT[parent], ROD.width, `opacity="${(1 - hurt).toFixed(2)}"`)
            }
            if (hurt === 0 || kept[4]) centro += `M${n1(at)} ${n1(top + ROD.height * 0.42)}h.01`
          }
          lost += rod(at, top, (k) => !kept[k])
        }
      }
      for (const slot of [2.5, 3.5]) {
        if (slot < 3 || twice > 0) extra += rod(x + mix(1.5, slot, twice) * ROD.step, top, (k) => c.extra[k])
      }
    })

    const cfg = TYPES[type]
    return (
      label(PANEL.left + 8, cfg.top + 14, cfg.name, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
      label(458, cfg.top + 14, cfg.tag, { anchor: 'end', color: cfg.tagColor, extra: 'style="font-size:9.8px;font-weight:500"' }) +
      sides.map((d, parent) => line(d, PARENT[parent], ROD.width)).join('') +
      whole +
      line(centro, COLOR.bg, 1.7, 'opacity="0.78"') +
      fade(hurt, line(lost, COLOR.pink, 1.9, LOST) + line(extra, COLOR.pink, ROD.width))
    )
  }

  /** Act 3: Three WGD structural types (chromosomal instability, focal loss, tetraploidy). */
  function types(time: number): string {
    const outFade = 1 - phaseInOut(time, PROTEO - 0.55, PROTEO)
    if (outFade <= 0) return ''
    const yLeg = 287
    return fade(
      outFade,
      TYPES.map(({ top, height }, type) =>
        fade(
          phaseOut(time, TYPE[type] + 0.05, TYPE[type] + 0.55),
          rbox(
            PANEL.left,
            top,
            466 - PANEL.left,
            height,
            6,
            COLOR.faint,
            `fill-opacity="0.14" stroke="${type === 0 ? COLOR.pink : COLOR.faint}" stroke-opacity="${type === 0 ? '0.45' : '0.95'}" stroke-width="0.9"`
          ) +
            line(`M${PANEL.line} ${top + 5}v${height - 10}`, type === 0 ? COLOR.pink : COLOR.dim, 1.4) +
            genomePanel(type, time)
        )
      ).join('') +
        fade(
          phaseOut(time, TYPE[0] + 1.1, TYPE[0] + 1.6),
          line(`M${PANEL.left + 4} ${yLeg - 10}v11`, COLOR.pink, 1.9, LOST) +
            label(PANEL.left + 13, yLeg, { en: 'Lost region', ko: '소실 구간' }, { role: 'meta', color: COLOR.soft }) +
            line(`M${PANEL.left + 98} ${yLeg - 8}v8`, COLOR.pink, ROD.width) +
            label(PANEL.left + 108, yLeg, { en: 'Extra copies', ko: '증폭 복제본' }, { role: 'meta', color: COLOR.soft }) +
            line(`M${PANEL.left + 206} ${yLeg - 8}v8`, COLOR.ink, 3.6) +
            line(`M${PANEL.left + 213} ${yLeg - 8}v8`, COLOR.dim, 3.6) +
            label(PANEL.left + 222, yLeg, { en: 'Parental copies', ko: '부계 및 모계 염색체' }, { role: 'meta', color: COLOR.dim })
        )
    )
  }

  /** Act 4: Proteogenomic dosage buffering (left) and pathway divergence across the 3 WGD types (right). */
  function proteogenomics(time: number): string {
    const shown = phaseInOut(time, PROTEO, PROTEO + 0.55) * (1 - phaseInOut(time, TARGETS - 0.55, TARGETS))
    if (shown <= 0) return ''

    const leftCardX = 14
    const leftCardW = 188
    const rightCardX = 214
    const rightCardW = 252
    const cardY = 50
    const cardH = 208

    let out =
      label(14, 22, { en: 'Proteogenomic profiling of WGD types', ko: '다중오믹스로 본 WGD 유형별 분자 특성' }, { color: COLOR.ink, role: 'head' }) +
      label(14, 38, { en: 'DNA, RNA, protein and phosphoprotein across 1,060 tumours', ko: '종양 1,060개의 DNA, RNA, 단백질, 인산화 통합 분석' }, { role: 'meta' }) +
      // Left card: multi-omics dosage buffering
      rbox(leftCardX, cardY, leftCardW, cardH, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(leftCardX + 12, cardY + 19, { en: 'Dosage buffering to signal', ko: '복제 수 완충과 신호 활성' }, { color: COLOR.ink, extra: 'style="font-size:11.2px;font-weight:600"' })

    // 4 stacked omics layers
    OMICS_LAYERS.forEach((layer, i) => {
      const enter = phaseOut(time, PROTEO + 0.35 + i * 0.45, PROTEO + 0.95 + i * 0.45)
      if (enter <= 0) return
      const ly = cardY + 34 + i * 40
      const barX = leftCardX + 12
      const barW = leftCardW - 24
      const fillW = barW * layer.fill * enter
      out += fade(
        enter,
        label(barX, ly + 8, layer.name, { color: i === 3 ? COLOR.pink : COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
          label(barX + barW, ly + 8, layer.status, { anchor: 'end', color: i === 3 ? COLOR.pink : COLOR.soft, extra: 'style="font-size:9.8px"' }) +
          rbox(barX, ly + 13, barW, 8.5, 3, COLOR.faint, 'fill-opacity="0.34"') +
          rbox(barX, ly + 13, Math.max(4, fillW), 8.5, 3, layer.color, `fill-opacity="${layer.fillOp.toFixed(2)}"`) +
          (layer.accentCap ? rbox(barX + fillW - 9, ly + 13, 9, 8.5, 2.5, COLOR.pink, 'fill-opacity="0.88"') : '') +
          (i < 3 ? line(`M${leftCardX + leftCardW / 2} ${ly + 24.5}v5.5m-2.5-2.5l2.5 2.5l2.5-2.5`, COLOR.dim, 1, 'opacity="0.7"') : '')
      )
    })

    out += fade(
      phaseOut(time, PROTEO + 2.0, PROTEO + 2.6),
      label(leftCardX + 12, cardY + cardH - 10, { en: 'Proteome uncovers active hubs', ko: '단백질체로 실제 활성 경로 규명' }, { color: COLOR.dim, extra: 'style="font-size:9.5px"' })
    )

    // Right card: 3x3 diverging pathway matrix across WGD Type 1, Type 2, Type 3
    const rightIn = phaseOut(time, PATHWAY - 0.5, PATHWAY + 0.1)
    const barsIn = phaseOut(time, PATHWAY, PATHWAY + 1.1)
    const calloutIn = phaseOut(time, PATHWAY + 1.25, PATHWAY + 1.85)
    const colCenters = [326, 380, 434]
    const rowCenters = [120, 162, 199]
    const typeHeads: Bilingual[] = [
      { en: 'Type 1', ko: '1형' },
      { en: 'Type 2', ko: '2형' },
      { en: 'Type 3', ko: '3형' },
    ]

    let right =
      rbox(rightCardX, cardY, rightCardW, cardH, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(rightCardX + 12, cardY + 19, { en: 'Pathway activity (WGD+ vs −)', ko: '유형별 경로 활성 차이' }, { color: COLOR.ink, extra: 'style="font-size:11.2px;font-weight:600"' }) +
      // Type 1 highlight column
      rbox(301, cardY + 25, 50, 155, 5, COLOR.pink, `fill-opacity="0.08" stroke="${COLOR.pink}" stroke-opacity="0.45" stroke-width="0.9"`)

    typeHeads.forEach((h, c) => {
      right += label(colCenters[c], cardY + 38, h, {
        anchor: 'middle',
        color: c === 0 ? COLOR.pink : COLOR.soft,
        extra: `style="font-size:10.5px;font-weight:${c === 0 ? '700' : '500'}"`,
      })
    })

    PATHWAYS.forEach((pw, r) => {
      const cy = rowCenters[r]
      const rowEnter = phaseOut(time, PATHWAY + r * 0.35, PATHWAY + 0.85 + r * 0.35)
      if (r > 0) {
        const divY = r === 1 ? 137 : 178
        right += line(`M${rightCardX + 10} ${divY}H${rightCardX + rightCardW - 10}`, COLOR.faint, 0.8, 'opacity="0.55"')
      }
      right +=
        label(rightCardX + 12, cy - 2, pw.line1, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
        label(rightCardX + 12, cy + 10, pw.line2, { color: COLOR.soft, extra: 'style="font-size:9.3px"' })

      pw.values.forEach((val, c) => {
        const cx = colCenters[c]
        // Zero baseline inside each cell
        right += line(`M${cx - 16} ${cy}H${cx + 16}`, COLOR.dim, 0.8, 'opacity="0.55"')
        const mag = Math.abs(val) * 13.5 * rowEnter
        const isUp = val >= 0
        const barW = 14
        const barY = isUp ? cy - mag : cy
        const barColor = c === 0 ? (isUp ? COLOR.pink : COLOR.ink) : COLOR.soft
        const barOp = c === 0 ? (isUp ? 0.90 : 0.82) : 0.45
        if (mag > 0.6) {
          right += rbox(cx - barW / 2, barY, barW, Math.max(2, mag), 2, barColor, `fill-opacity="${barOp.toFixed(2)}"`)
        }
        // Compact directional sign on strong Type 1 changes
        if (c === 0 && rowEnter > 0.65) {
          const sign = isUp ? '↑' : '↓'
          const sy = isUp ? cy - mag - 2.5 : cy + mag + 8.8
          right += label(cx, sy, sign, {
            anchor: 'middle',
            color: isUp ? COLOR.pink : COLOR.ink,
            extra: 'style="font-size:9.2px;font-weight:700"',
          })
        } else if (c > 0 && barsIn > 0.7) {
          right += label(cx, cy - 4, '≈', { anchor: 'middle', color: COLOR.dim, extra: 'style="font-size:9px"' })
        }
      })
    })

    // Type 1 callout pill
    right += fade(
      calloutIn,
      rbox(rightCardX + 10, cardY + cardH - 25, rightCardW - 20, 18, 9, COLOR.pink, `fill-opacity="0.14" stroke="${COLOR.pink}" stroke-opacity="0.55" stroke-width="0.85"`) +
        label(rightCardX + rightCardW / 2, cardY + cardH - 12.8, {
          en: 'Type 1 only: high division, low immunity',
          ko: '1형 특이: 세포 분열 증가, 면역 저하',
        }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9.8px;font-weight:600"' })
    )

    out += fade(rightIn, right)
    out += label(14, 281, {
      en: 'Same WGD event drives distinct pathway states by cancer type',
      ko: '같은 전장 유전체 배수화라도 암종 유형에 따라 세포 반응이 다름',
    }, { role: 'meta', color: COLOR.dim })

    return fade(shown, out)
  }

  /** Act 5 (and Infinity still): Candidate WGD+ targets and ploidy-selective cell viability. */
  function vulnerabilities(time: number): string {
    const shown = phaseInOut(time, TARGETS, TARGETS + 0.55)
    if (shown <= 0) return ''

    const leftX = 14
    const leftW = 214
    const rightX = 240
    const rightW = 226
    const cardY = 50
    const cardH = 202

    let out =
      label(14, 22, { en: 'Candidate WGD+ weak points', ko: 'WGD 양성 암세포의 약점 후보' }, { color: COLOR.ink, role: 'head' }) +
      rbox(310, 9, 156, 19, 9.5, COLOR.faint, `fill-opacity="0.28" stroke="${COLOR.dim}" stroke-opacity="0.5" stroke-width="0.85"`) +
      label(388, 21.8, { en: '1,060 tumours, 42% WGD+', ko: '종양 1,060개, WGD 42%' }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:9.8px;font-weight:500"' }) +
      label(14, 38, { en: 'Prioritized via TF activity, proteome, dependency and survival', ko: '전사인자 활성, 단백질체, 암 의존성, 생존 자료 통합 선별' }, { role: 'meta' })

    // Left Card: Prioritized candidate targets (BPTF, E2F3, TFDP1/2, SREBF2)
    out +=
      rbox(leftX, cardY, leftW, cardH, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(leftX + 12, cardY + 19, { en: 'Prioritized candidates', ko: '우선순위 표적 후보' }, { color: COLOR.ink, extra: 'style="font-size:11.2px;font-weight:600"' })

    const evidencePills: Bilingual[] = [
      { en: 'TF', ko: '전사' },
      { en: 'Prot', ko: '단백' },
      { en: 'Dep', ko: '의존' },
      { en: 'Surv', ko: '생존' },
    ]
    const pillIn = phaseOut(time, TARGETS + 0.2, TARGETS + 0.7)
    evidencePills.forEach((txt, i) => {
      const px = leftX + 12 + i * 48
      out += fade(
        pillIn,
        rbox(px, cardY + 27, 44, 15, 7.5, COLOR.faint, `fill-opacity="0.32" stroke="${COLOR.dim}" stroke-opacity="0.45" stroke-width="0.75"`) +
          label(px + 22, cardY + 37.5, txt, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9px;font-weight:500"' })
      )
    })
    out += line(`M${leftX + 12} ${cardY + 49}H${leftX + leftW - 12}`, COLOR.faint, 0.85, 'opacity="0.75"')

    CANDIDATES.forEach((cand, i) => {
      const cIn = phaseOut(time, TARGETS + 0.55 + i * 0.42, TARGETS + 1.15 + i * 0.42)
      if (cIn <= 0) return
      const ry = cardY + 67 + i * 32
      const barW = leftW - 24
      out += fade(
        cIn,
        label(leftX + 12, ry, cand.gene, { color: COLOR.ink, extra: `style="${MONO};font-size:11px;font-weight:700"` }) +
          label(leftX + leftW - 12, ry, cand.role, { anchor: 'end', color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
          rbox(leftX + 12, ry + 5.5, barW, 5.5, 2.5, COLOR.faint, 'fill-opacity="0.38"') +
          rbox(leftX + 12, ry + 5.5, barW * cand.score * cIn, 5.5, 2.5, COLOR.pink, `fill-opacity="${(0.88 - i * 0.1).toFixed(2)}"`)
      )
    })

    out += fade(
      phaseOut(time, TARGETS + 2.2, TARGETS + 2.7),
      label(leftX + 12, cardY + cardH - 9, { en: 'Ranked from pan-cancer multi-omics', ko: '팬암 다중오믹스 기반 우선순위화' }, { color: COLOR.dim, extra: 'style="font-size:9.3px"' })
    )

    // Right Card: Selective vulnerability curve in cell-line models (WGD+ 4n vs WGD- 2n)
    const curveIn = phaseInOut(time, VULN - 0.25, VULN + 1.2)
    const gapIn = phaseOut(time, VULN + 0.85, VULN + 1.45)
    const miniIn = phaseOut(time, VULN + 1.2, VULN + 1.8)

    const pX0 = 276
    const pX1 = 450
    const pY0 = 86
    const pY1 = 166
    const steps = 16
    const curvePts = (wgd: boolean) =>
      range(steps + 1).map((k) => {
        const u = k / steps
        const x = mix(pX0, pX1, u)
        const v = wgd ? 0.95 - 0.65 * Math.pow(u, 1.35) : 0.96 - 0.16 * Math.pow(u, 1.2)
        const y = mix(pY1, pY0, v)
        return [x, y] as [number, number]
      })

    const pts2n = curvePts(false)
    const pts4n = curvePts(true)
    const toPath = (pts: Array<[number, number]>) =>
      pts.map(([x, y], idx) => `${idx === 0 ? 'M' : 'L'}${n1(x)} ${n1(y)}`).join('')
    const gapArea =
      toPath(pts2n) +
      pts4n
        .slice()
        .reverse()
        .map(([x, y]) => `L${n1(x)} ${n1(y)}`)
        .join('') +
      'Z'

    const drawDash = (d: string, stroke: string, width: number, progress: number) =>
      `<path d="${d}" pathLength="100" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-dasharray="100" stroke-dashoffset="${n1(100 * (1 - clamp(progress)))}"/>`

    let right =
      rbox(rightX, cardY, rightW, cardH, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(rightX + 12, cardY + 19, { en: 'Cell-line viability test', ko: '세포주 모델 생존율 비교' }, { color: COLOR.ink, extra: 'style="font-size:11.2px;font-weight:600"' })

    // Plot grid & axes
    ;[0, 0.5, 1].forEach((v) => {
      const gy = mix(pY1, pY0, v)
      right +=
        line(`M${pX0} ${n1(gy)}H${pX1}`, COLOR.faint, 0.7, 'opacity="0.45"') +
        label(pX0 - 5, gy + 3, `${Math.round(v * 100)}%`, { anchor: 'end', color: COLOR.dim, extra: 'style="font-size:8.8px"' })
    })
    right +=
      line(`M${pX0} ${pY0}V${pY1}H${pX1}`, COLOR.dim, 0.9, 'opacity="0.7"') +
      label((pX0 + pX1) / 2, pY1 + 13, { en: 'Candidate target perturbation →', ko: '후보 표적 억제 강도 →' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9.3px"' })

    // Shaded vulnerability gap + animated curves
    right +=
      fade(gapIn, area(gapArea, 'url(#doubling-vuln-grad)')) +
      drawDash(toPath(pts2n), COLOR.soft, 2.0, curveIn) +
      drawDash(toPath(pts4n), COLOR.pink, 2.4, curveIn) +
      fade(
        gapIn,
        label(pX1 - 2, pts2n[steps][1] - 8, 'WGD− (2n)', { anchor: 'end', color: COLOR.soft, extra: 'style="font-size:9.5px;font-weight:600"' }) +
          label(pX1 - 2, pts4n[steps][1] + 15, 'WGD+ (4n)', { anchor: 'end', color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:700"' }) +
          line(`M439 ${n1(pts2n[15][1] + 4)}V${n1(pts4n[15][1] - 4)}`, COLOR.pink, 1.1, 'stroke-dasharray="2 2"') +
          label(433, 111, { en: 'Selective', ko: '선택적 저하' }, { anchor: 'end', color: COLOR.pink, extra: 'style="font-size:8.8px;font-weight:600"' }) +
          label(433, 121, { en: 'drop', ko: '' }, { anchor: 'end', color: COLOR.pink, extra: 'style="font-size:8.8px;font-weight:600"' })
      )

    // Bottom mini comparison: 2n surviving cell vs 4n vulnerable cell (ties visually back to Act 1)
    const miniY = 223
    const miniChrom = (cx: number, cy: number, sets: number, color: string) =>
      range(sets)
        .map((k) => {
          const ox = (k - (sets - 1) / 2) * 4.2
          return line(`M${n1(cx + ox)} ${n1(cy - 5)}v10`, k % 2 === 0 ? color : COLOR.dim, 2.0)
        })
        .join('')

    right += fade(
      miniIn,
      line(`M${rightX + 12} 195H${rightX + rightW - 12}`, COLOR.faint, 0.85, 'opacity="0.7"') +
        `<circle cx="268" cy="${miniY}" r="12" fill="${COLOR.faint}" fill-opacity="0.24" stroke="${COLOR.soft}" stroke-width="1.3"/>` +
        miniChrom(268, miniY, 2, COLOR.ink) +
        label(286, miniY - 1, { en: '2n cell', ko: '2n 세포' }, { color: COLOR.ink, extra: 'style="font-size:9.8px;font-weight:600"' }) +
        label(286, miniY + 10, { en: 'Survives', ko: '생존 유지' }, { color: COLOR.soft, extra: 'style="font-size:9px"' }) +
        `<circle cx="366" cy="${miniY}" r="14" fill="${COLOR.pink}" fill-opacity="0.10" stroke="${COLOR.pink}" stroke-width="1.4" stroke-dasharray="3 2.5"/>` +
        miniChrom(366, miniY, 4, COLOR.pink) +
        label(386, miniY - 1, { en: '4n cell', ko: '4n 세포' }, { color: COLOR.pink, extra: 'style="font-size:9.8px;font-weight:700"' }) +
        label(386, miniY + 10, { en: 'Vulnerable', ko: '생존 취약' }, { color: COLOR.pink, extra: 'style="font-size:9px"' })
    )

    out += right

    // Bottom scientific caution strip + citation
    out += fade(
      phaseOut(time, TARGETS + 0.4, TARGETS + 0.9),
      rbox(14, 260, 452, 26, 5, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(24, 276.5, {
          en: 'Candidates only: drug efficacy requires preclinical validation',
          ko: '표적 후보 단계로 실제 약물 효과는 전임상 검증 필요',
        }, { color: COLOR.soft, extra: 'style="font-size:10px"' }) +
        label(456, 276.5, 'Chang et al. 2024', { anchor: 'end', color: COLOR.dim, extra: 'style="font-size:9.8px"' })
    )

    return fade(shown, out)
  }

  return {
    seconds: END,
    defs: DEFS,
    draw(time, includeDefs = true) {
      const head = includeDefs ? `<defs>${DEFS}</defs>` : ''
      if (time < SHARES) return head + division(time)
      if (time < PROTEO) {
        const namesFade = phaseOut(time, SHARES, SHARES + 0.45) * (1 - phaseInOut(time, PROTEO - 0.55, PROTEO))
        return head + fade(namesFade, names(time)) + shares(time) + types(time)
      }
      if (time < TARGETS) return head + proteogenomics(time)
      return head + vulnerabilities(time)
    },
    caption(time) {
      if (time < COPY) return { en: 'Two sets of chromosomes (2n), one from each parent', ko: '정상 세포는 부모에게서 한 벌씩 받은 염색체 두 벌을 가짐' }
      if (time < SHARES) return { en: 'In WGD, failed division leaves four sets (4n) in one cell', ko: '전장 유전체 배수화는 한 세포에 염색체 네 벌(4n)을 남김' }
      if (time < SORT) return { en: 'CPTAC survey of 1,060 tumours across 10 cancer types', ko: '암 10종의 종양 1,060개에서 전장 유전체 배수화 탐색' }
      if (time < REGROUP) return { en: '42% doubled overall, from 83% in ovary to 9.4% in pancreas', ko: '전체 42%가 WGD 양성, 난소암 83%에서 췌장암 9.4%까지' }
      if (time < TYPE[1]) return { en: 'Type 1 (lung, head & neck): chromosome loss and shattering', ko: '1형(폐암, 두경부암): 염색체 통째 소실과 산산이 파쇄됨' }
      if (time < TYPE[2]) return { en: 'Type 2 (ovary, breast): focal losses in parts of the genome', ko: '2형(난소암, 유방암): 유전체 일부 구간만 국소적으로 불안정' }
      if (time < PROTEO) return { en: 'Type 3 (5 cancers): mostly intact four-set tetraploidy (4n)', ko: '3형(5개 암종): 염색체 네 벌이 유지된 4배체 양상이 우세' }
      if (time < PATHWAY) return { en: 'Proteogenomics links DNA copy gain to protein and kinases', ko: '단백질체와 인산화 분석으로 WGD의 실제 기능 변화를 확인' }
      if (time < TARGETS) return { en: 'Only type 1 shows high cell division with low immune genes', ko: '1형에서만 세포 분열 활성이 높고 면역 반응 유전자가 낮음' }
      if (time < VULN) return { en: 'Multi-omics prioritizes candidate WGD+ targets like BPTF', ko: '통합 분석으로 BPTF, E2F3 같은 WGD+ 표적 후보 선별' }
      return { en: 'Candidate WGD+ weak points still need preclinical testing', ko: 'WGD+ 약점 후보로 실제 약물 효과는 추가 전임상 검증 필요' }
    },
  }
}
