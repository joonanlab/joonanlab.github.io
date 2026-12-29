/**
 * Rare variants outside genes in autism and in Alzheimer's disease, after CWAS-Plus (Kim et al., 2024).
 *
 * This is the picture of the noncoding genome on the projects page, drawn once for each of the two
 * conditions of the paper. Synthetic variants of two sets of people fall around a gene and are
 * sorted into groups (genomic region x annotation x cell type x gene set). The relative risk and
 * the two-sided binomial P-value of every group are computed again as variants arrive. The
 * excess is put where the paper found it: for autism in conserved DNA between genes, and for
 * Alzheimer's disease in microglia regulatory elements of 3' UTRs. As in the paper, no single group
 * passes the threshold for all groups together. The size of the excess is not an estimate from the
 * paper.
 */
import {
  COLOR, HALO, area, box, clamp, dots, label, line, mix, n1, phase, phaseInOut, phaseOut, range, type Bilingual,
  type Random, type Scene,
} from './core'
import { binomialP } from './noncoding'

const VARIANTS = 4200
const FRAMES = 30
/** One variant in this many is drawn on the DNA, and more of those at the marked place. */
const DRAWN = 46
const DRAWN_MARKED = 17

/** Places on the drawn DNA, from 0 to 1, and the share of the variants in each region. */
const REGIONS = [
  { share: 0.25, spans: [[0.02, 0.27]] }, // between genes
  { share: 0.15, spans: [[0.31, 0.4]] }, // promoter
  { share: 0.32, spans: [[0.45, 0.56], [0.61, 0.72]] }, // intron
  { share: 0.14, spans: [[0.77, 0.9]] }, // 3' UTR
  { share: 0.14, spans: [[0.93, 0.99]] }, // after the gene
]
const EXONS = [[0.4, 0.45], [0.56, 0.61], [0.72, 0.77]]
const UTR = [0.77, 0.9]
const ANNOTATED = 0.32
const CELL_TYPES = 6
const GENE_SETS = 4

interface Condition {
  /** Region with the excess, the drawn place of its annotation, and the share of cases there. */
  region: number
  mark: [number, number]
  share: number
  up: Bilingual
  down: Bilingual
  right: Bilingual
  left: Bilingual
  place: Bilingual
}

const CONDITIONS: Condition[] = [
  {
    region: 0,
    mark: [0.09, 0.2],
    share: 0.605,
    up: { en: '↑ Autistic children', ko: '↑ 자폐인 자녀' },
    down: { en: '↓ Siblings', ko: '↓ 형제자매' },
    right: { en: 'Autistic children →', ko: '자폐인 자녀 →' },
    left: { en: '← Siblings', ko: '← 형제자매' },
    place: { en: 'Conserved DNA between genes', ko: '유전자 사이의 보존된 DNA' },
  },
  {
    region: 3,
    mark: [0.795, 0.875],
    share: 0.64,
    up: { en: '↑ Alzheimer’s disease', ko: '↑ 알츠하이머병 환자' },
    down: { en: '↓ Controls', ko: '↓ 대조군' },
    right: { en: 'Alzheimer’s disease →', ko: '알츠하이머병 환자 →' },
    left: { en: '← Controls', ko: '← 대조군' },
    place: { en: 'Microglia switches in 3′ UTRs', ko: '3′ UTR의 microglia 스위치' },
  },
]

const DNA = { y: 56, up: 27, down: 21 }
const TRACK = { base: 105, h: 17 }
const PLOT = { top: 144, bottom: 262, rr: 1.9 }
const FULL = [16, 464]
const LEFT = [8, 228]
const RIGHT = [252, 472]

/** Start times in seconds. */
const FALL = 1.3
const FALLEN = 9
const MOVE = 11.2
const SECOND = 12.6
const SECOND_FALLEN = 19
const END = 21.4

function pick(shares: number[], random: Random): number {
  let r = random()
  for (let i = 0; i < shares.length; i++) if ((r -= shares[i]) < 0) return i
  return shares.length - 1
}

interface Dot { rr: number; p: number; n: number }

function simulate({ region: target, mark, share }: Condition, random: Random) {
  // Each feature also has an "any" value, as in CWAS, so a variant counts in several groups.
  const id = (r: number, a: number, t: number, g: number) => ((r * 2 + a) * (CELL_TYPES + 1) + t) * (GENE_SETS + 1) + g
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
  const shown: Array<{ at: number; isCase: boolean; marked: boolean; height: number; order: number }> = []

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
      shown.push({ at, isCase, marked, height: mix(0.35, 1, random()), order: i / VARIANTS })
    }
    if ((i + 1) % (VARIANTS / FRAMES) === 0) frames.push(measure())
  }

  const keep = range(size).filter((key) => all[key] >= 14)
  const marked = new Set(range(CELL_TYPES + 1).flatMap((t) => range(GENE_SETS + 1).map((g) => id(target + 1, 1, t, g))))
  const last = frames[FRAMES]
  const threshold = -Math.log10(0.05 / keep.length)
  const own = keep.filter((key) => marked.has(key))
  // The few variants drawn at the marked place have to show the same excess as all of them.
  const drawn = shown.filter((v) => v.marked)
  const above = drawn.filter((v) => v.isCase).length / drawn.length
  const clear =
    Math.abs(above - share) < 0.07 &&
    frames.every((frame) => keep.every((key) => frame[key].p < threshold - 0.15)) &&
    last[id(target + 1, 1, 0, 0)].p > 2.5 &&
    own.filter((key) => last[key].rr > 0).length >= 0.9 * own.length
  return { frames, shown, keep, marked, threshold, clear }
}

export function create(random: Random): Scene {
  const parts = CONDITIONS.map((condition) => {
    let sim = simulate(condition, random)
    // Draw again when chance hides the excess or, at any moment, lifts a single group over the threshold.
    while (!sim.clear) sim = simulate(condition, random)
    const [from, to] = condition.mark
    const peaks = [[0.05, 0.02], [0.36, 0.03], [0.5, 0.018], [0.585, 0.016], [0.67, 0.02], [0.745, 0.016], [0.95, 0.02]]
      .filter(([at]) => at < from - 0.02 || at > to + 0.02)
      .map(([at, width]) => ({ at, width, h: 0.25 + 0.4 * random() }))
    peaks.push({ at: (from + to) / 2, width: (to - from) / 3.2, h: 1 })
    const track = range(161).map((i) => 0.03 + peaks.reduce((s, p) => s + p.h * Math.exp(-(((i / 160 - p.at) / p.width) ** 2)), 0))
    return { condition, track, ...sim }
  })
  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

  /** One condition between two edges, with a share `part` of its variants. */
  function panel(which: number, [left, right]: number[], part: number, seconds: number): string {
    const { condition, track, frames, shown, keep, marked, threshold } = parts[which]
    const x = (at: number) => mix(left, right, at)
    const span = ([a, b]: number[], y: number, h: number) => box(x(a), y - h / 2, x(b) - x(a), h)
    const [from, to] = condition.mark

    // The gene, its surroundings and the measured track of the annotation.
    const curve = (a: number, b: number) =>
      `M${n1(x(a / 160))} ${TRACK.base}${range(b - a + 1).map((i) => `L${n1(x((a + i) / 160))} ${n1(TRACK.base - TRACK.h * Math.min(1, track[a + i]))}`).join('')}V${TRACK.base}z`
    let out =
      area(box(x(from), DNA.y - DNA.up - 4, x(to) - x(from), TRACK.base - DNA.y + DNA.up + 4), COLOR.pink, 'opacity="0.13"') +
      area(curve(0, 160), COLOR.faint) +
      area(curve(Math.round(from * 160), Math.round(to * 160)), COLOR.pink) +
      line(`M${n1(left)} ${DNA.y}H${n1(right)}`, COLOR.dim, 1.2) +
      area(EXONS.map((e) => span(e, DNA.y, 12)).join(''), COLOR.soft) +
      area(span(UTR, DNA.y, 6), COLOR.soft) +
      label(left, 16, condition.up, { color: COLOR.ink, role: 'head' }) +
      label(right, 16, condition.down, { anchor: 'end', role: 'meta' }) +
      label(clamp(x((from + to) / 2), left + 100, right - 100), TRACK.base + 17, condition.place, { anchor: 'middle', color: COLOR.pink, extra: HALO })

    // Variants of the two sets of people, above and below the DNA.
    const stems = ['', '', '', '']
    const heads: Array<Array<[number, number]>> = [[], [], [], []]
    const fresh: Array<Array<[number, number]>> = [[], [], [], []]
    for (const v of shown) {
      const age = (part - v.order) * seconds
      if (age < 0 || part === 0) continue
      const reach = 6 + v.height * phase(age, 0, 0.3) * (v.isCase ? DNA.up - 6 : DNA.down - 3)
      const y = v.isCase ? DNA.y - reach : DNA.y + reach
      const kind = (v.isCase ? 0 : 1) + (v.marked ? 2 : 0)
      stems[kind] += `M${n1(x(v.at))} ${DNA.y + (v.isCase ? -6 : 6)}V${n1(y)}`
      ;(age < 0.6 && part < 1 ? fresh : heads)[kind].push([x(v.at), y])
    }
    const tones = [COLOR.ink, COLOR.soft, COLOR.pink, COLOR.soft]
    tones.forEach((color, kind) => {
      out += line(stems[kind], color, 0.8, 'opacity="0.45"') + dots(heads[kind], 1.9, color, 'opacity="0.85"') + dots(fresh[kind], 2.9, color)
    })

    // Every group of variants: relative risk across, P-value up.
    const zero = (left + right) / 2
    const px = (rr: number) => zero + clamp(rr / PLOT.rr, -1, 1) * (zero - left - 4)
    const py = (p: number) => PLOT.bottom - (p / threshold) * (PLOT.bottom - PLOT.top)
    const f = part * FRAMES
    const i = Math.min(FRAMES - 1, Math.floor(f))
    const groups: Array<Array<[number, number]>> = [[], [], [], []] // small, large; other, marked
    for (const key of keep) {
      const a = frames[i][key]
      const b = frames[i + 1][key]
      if (!b.n || part === 0) continue
      groups[(b.n > 90 ? 1 : 0) + (marked.has(key) ? 2 : 0)].push([px(mix(a.rr, b.rr, f - i)), py(mix(a.p, b.p, f - i))])
    }
    return (
      out +
      `<rect x="${n1(left)}" y="${PLOT.top}" width="${n1(right - left)}" height="${PLOT.bottom - PLOT.top}" rx="3" fill="${COLOR.faint}" fill-opacity="0.12"/>` +
      line(`M${n1(left)} ${PLOT.bottom}H${n1(right)}`, COLOR.dim) +
      line(`M${n1(zero)} ${PLOT.bottom}V${PLOT.top + 8}`, COLOR.faint) +
      line(`M${n1(left)} ${PLOT.top}H${n1(right)}`, COLOR.dim, 1, 'stroke-dasharray="2 4"') +
      label(left + 4, PLOT.top + 15, { en: 'Threshold', ko: '유의 기준' }, { color: COLOR.dim, extra: HALO, role: 'meta' }) +
      dots(groups[0], 1.6, COLOR.soft, 'opacity="0.4"') +
      dots(groups[1], 2.5, COLOR.soft, 'opacity="0.55"') +
      dots(groups[2], 2.3, COLOR.pink, 'opacity="0.9"') +
      dots(groups[3], 3.8, COLOR.pink) +
      label(left, PLOT.bottom + 16, condition.left, { role: 'meta' }) +
      label(right, PLOT.bottom + 16, condition.right, { anchor: 'end', color: COLOR.ink, role: 'meta' })
    )
  }

  return {
    seconds: END,
    draw(time) {
      const move = phaseInOut(time, MOVE, MOVE + 1.2)
      const edges = LEFT.map((to, k) => mix(FULL[k], to, move))
      const second = phaseOut(time, MOVE + 0.9, MOVE + 1.5)
      return (
        panel(0, edges, clamp((time - FALL) / (FALLEN - FALL)), FALLEN - FALL) +
        fade(second, second > 0 ? panel(1, RIGHT, clamp((time - SECOND) / (SECOND_FALLEN - SECOND)), SECOND_FALLEN - SECOND) : '') +
        fade(1 - phaseOut(time, FALL, FALL + 0.7), label(mix(FULL[0], FULL[1], 0.585), 42, { en: 'Gene', ko: '유전자' }, { anchor: 'middle', role: 'meta' })) +
        label(240, 296, { en: 'One dot is one group of variants', ko: '점 하나가 변이 묶음 하나' }, { anchor: 'middle', color: COLOR.dim, role: 'meta' })
      )
    },
    caption(time) {
      if (time < 4) return { en: 'Rare variants around genes, compared between two sets of people', ko: '유전자 주변에서 드물게 나타나는 변이를 두 집단에서 비교' }
      if (time < FALLEN) return { en: 'Variants grouped by place, function and cell type', ko: '위치와 기능, 세포 종류에 따라 묶어서 비교하는 변이' }
      if (time < MOVE) return { en: 'In autism, more variants in conserved DNA between genes', ko: '유전자 사이의 보존된 DNA에서 자폐인 자녀에게 더 많은 변이' }
      if (time < SECOND_FALLEN) return { en: 'The same method applied to Alzheimer’s disease', ko: '같은 방법으로 비교한 알츠하이머병' }
      return { en: 'Different places stand out in autism and Alzheimer’s disease', ko: '자폐와 알츠하이머병에서 서로 다르게 나타난 변이의 자리' }
    },
  }
}
