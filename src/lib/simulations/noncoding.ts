/**
 * Noncoding genome, after CWAS-Plus (Kim et al., 2024).
 *
 * Synthetic de novo variants from cases and siblings are sorted into categories
 * (genomic region x conservation x cell-type annotation x gene set). The relative
 * risk and the two-sided binomial P-value of every category are computed again as
 * variants arrive. Only conserved promoter variants are drawn with an excess in cases.
 */
import { COLOR, HALO, area, box, clamp, dots, label, line, mix, n1, phase, range, type Random, type Scene } from './core'

const VARIANTS = 4200
const CASE_SHARE = 0.63 // among conserved promoter variants; 0.5 elsewhere
const FRAMES = 30
const FROM = 0.4
const TO = 8.6

const REGIONS = [
  { share: 0.15, spans: [[196, 232]] }, // promoter
  { share: 0.2, spans: [[100, 142], [420, 448]] }, // enhancer
  { share: 0.1, spans: [[362, 396]] }, // 3' UTR
  { share: 0.3, spans: [[252, 290], [310, 342]] }, // intron
  { share: 0.25, spans: [[84, 98], [146, 192], [400, 416], [450, 462]] }, // intergenic
]
const CELL_TYPES = 6
const GENE_SETS = 4
const EXONS = [[232, 252], [290, 310], [342, 362]]

const AXIS = 52 // y of the genome line
const PLOT = { left: 34, right: 462, top: 142, bottom: 258 }

function pick(shares: number[], random: Random): number {
  let r = random()
  for (let i = 0; i < shares.length; i++) if ((r -= shares[i]) < 0) return i
  return shares.length - 1
}

const LOG_FACTORIAL = (() => {
  const out = [0]
  for (let i = 1; i <= VARIANTS; i++) out.push(out[i - 1] + Math.log(i))
  return out
})()

/** Two-sided binomial test against a share of one half. */
export function binomialP(k: number, n: number): number {
  let tail = 0
  for (let i = Math.max(k, n - k); i <= n; i++) {
    const term = Math.exp(LOG_FACTORIAL[n] - LOG_FACTORIAL[i] - LOG_FACTORIAL[n - i] - n * Math.LN2)
    tail += term
    if (term < tail * 1e-9) break
  }
  return Math.min(1, 2 * tail)
}

interface Variant {
  region: number
  conserved: boolean
  cellType: number
  geneSet: number
  isCase: boolean
}

/** Draw again when chance hides the simulated excess or makes it larger than the plot. */
function drawVariants(random: Random): Variant[] {
  const shares = REGIONS.map((r) => r.share)
  for (;;) {
    const variants = range(VARIANTS).map((): Variant => {
      const region = pick(shares, random)
      const conserved = random() < 0.32
      return {
        region,
        conserved,
        cellType: Math.floor(random() * CELL_TYPES),
        geneSet: Math.floor(random() * GENE_SETS),
        isCase: random() < (region === 0 && conserved ? CASE_SHARE : 0.5),
      }
    })
    const target = variants.filter((v) => v.region === 0 && v.conserved)
    const p = -Math.log10(binomialP(target.filter((v) => v.isCase).length, target.length))
    if (p > 2.6 && p < 5.4) return variants
  }
}

function simulate(random: Random) {
  // Each feature also has an "any" value, as in CWAS, so a variant counts in 2^4 or 2^3 categories.
  const id = (r: number, c: number, t: number, g: number) => ((r * 2 + c) * (CELL_TYPES + 1) + t) * (GENE_SETS + 1) + g
  const size = (REGIONS.length + 1) * 2 * (CELL_TYPES + 1) * (GENE_SETS + 1)
  const cases = new Array<number>(size).fill(0)
  const all = new Array<number>(size).fill(0)
  const frames: Array<Array<{ rr: number; p: number; n: number }>> = [cases.map(() => ({ rr: 0, p: 0, n: 0 }))]
  const shown: Array<{ x: number; isCase: boolean; height: number; order: number }> = []

  drawVariants(random).forEach(({ region, conserved, cellType, geneSet, isCase }, i) => {
    for (const r of [region + 1, 0])
      for (const c of conserved ? [1, 0] : [0])
        for (const t of [cellType + 1, 0])
          for (const g of [geneSet + 1, 0]) {
            const key = id(r, c, t, g)
            all[key]++
            if (isCase) cases[key]++
          }
    if (i % 42 === 0) {
      const spans = REGIONS[region].spans
      const [a, b] = spans[Math.floor(random() * spans.length)]
      shown.push({ x: mix(a, b, random()), isCase, height: mix(9, 30, random()), order: i / VARIANTS })
    }
    if ((i + 1) % (VARIANTS / FRAMES) === 0) {
      frames.push(
        all.map((n, key) => ({
          rr: Math.log2((cases[key] + 0.5) / (n - cases[key] + 0.5)),
          p: n ? -Math.log10(binomialP(cases[key], n)) : 0,
          n,
        }))
      )
    }
  })

  const keep = range(size).filter((key) => all[key] >= 12)
  const promoter = new Set(range(CELL_TYPES + 1).flatMap((t) => range(GENE_SETS + 1).map((g) => id(1, 1, t, g))))
  return { frames, shown, keep, promoter }
}

export function create(random: Random): Scene {
  const { frames, shown, keep, promoter } = simulate(random)

  const peaks = [
    [120, 9, 11], [214, 8, 15], [242, 7, 13], [300, 7, 14], [352, 7, 12], [380, 9, 7], [434, 8, 10], [168, 10, 3],
  ].map(([x, w, h]) => ({ x, w, h: h * mix(0.75, 1.1, random()) }))
  const track = range(125).map((i) => {
    const x = 84 + i * 3.05
    return `${n1(x)} ${n1(120 - peaks.reduce((s, p) => s + p.h * Math.exp(-(((x - p.x) / p.w) ** 2)), 0.6))}`
  })

  const backdrop =
    line(`M84 ${AXIS}H462`, COLOR.dim, 1) +
    area(EXONS.map(([a, b]) => box(a, AXIS - 6, b - a, 12)).join(''), COLOR.soft) +
    area([...REGIONS[1].spans, ...REGIONS[2].spans].map(([a, b]) => box(a, AXIS - 3, b - a, 6)).join(''), COLOR.dim) +
    area(box(196, AXIS - 3, 36, 6), COLOR.pink) +
    area(`M84 120L${track.join('L')}L462 120z`, COLOR.faint) +
    label(76, 32, { en: 'Cases', ko: '환자' }, { anchor: 'end', color: COLOR.ink }) +
    label(76, 82, { en: 'Siblings', ko: '형제자매' }, { anchor: 'end' }) +
    label(76, 120, 'Conserved', { anchor: 'end', color: COLOR.dim }) +
    label(214, 100, 'Promoter', { anchor: 'middle', color: COLOR.pink }) +
    label(121, 100, 'Enhancer', { anchor: 'middle', color: COLOR.dim })

  const zero = (PLOT.left + PLOT.right) / 2
  const px = (rr: number) => zero + clamp(rr / 2.4, -1, 1) * (zero - PLOT.left)
  const py = (p: number) => PLOT.bottom - clamp(p / 5.6) * (PLOT.bottom - PLOT.top)
  const nominal = -Math.log10(0.05)
  const axes =
    line(`M${PLOT.left} ${PLOT.bottom}H${PLOT.right}`, COLOR.dim, 1) +
    line(`M${zero} ${PLOT.bottom}V${PLOT.top + 6}`, COLOR.faint, 1) +
    line(`M${PLOT.left} ${n1(py(nominal))}H${PLOT.right}`, COLOR.dim, 1, 'stroke-dasharray="2 4"') +
    label(PLOT.left, 278, { en: 'More in siblings', ko: '형제자매에 많음' }) +
    label(PLOT.right, 278, { en: 'More in cases', ko: '환자에 많음' }, { anchor: 'end', color: COLOR.ink }) +
    label(zero, 278, { en: 'Relative risk', ko: 'Relative risk' }, { anchor: 'middle', color: COLOR.dim })

  return {
    seconds: 10,
    draw(time) {
      const part = clamp((time - FROM) / (TO - FROM))
      let up = '', down = ''
      const heads: Array<Array<[number, number]>> = [[], [], [], []] // case, sibling; fresh, older
      for (const v of shown) {
        const age = (part - v.order) * (TO - FROM)
        if (age < 0) continue
        const reach = v.height * phase(age, 0, 0.25)
        const y = v.isCase ? AXIS - 7 - reach : AXIS + 7 + reach * 0.8
        const stem = `M${n1(v.x)} ${v.isCase ? AXIS - 6 : AXIS + 6}V${n1(y)}`
        if (v.isCase) up += stem
        else down += stem
        heads[(v.isCase ? 0 : 1) + (age < 0.7 && part < 1 ? 0 : 2)].push([v.x, y])
      }
      let out = backdrop + line(up, COLOR.ink, 0.8, 'opacity="0.4"') + line(down, COLOR.soft, 0.8, 'opacity="0.35"')
      out += dots(heads[2], 1.9, COLOR.ink, 'opacity="0.6"') + dots(heads[3], 1.9, COLOR.dim)
      out += dots(heads[0], 2.9, COLOR.ink) + dots(heads[1], 2.9, COLOR.soft)

      const f = part * FRAMES
      const i = Math.min(FRAMES - 1, Math.floor(f))
      const groups: Array<Array<[number, number]>> = [[], [], [], []] // small, large; other, promoter
      for (const key of keep) {
        const a = frames[i][key]
        const b = frames[i + 1][key]
        if (!b.n) continue
        const spot: [number, number] = [px(mix(a.rr, b.rr, f - i)), py(mix(a.p, b.p, f - i))]
        groups[(b.n > 90 ? 1 : 0) + (promoter.has(key) ? 2 : 0)].push(spot)
      }
      out += axes
      out += dots(groups[0], 1.5, COLOR.soft, 'opacity="0.45"') + dots(groups[1], 2.4, COLOR.soft, 'opacity="0.6"')
      out += label(PLOT.left, py(nominal) - 6, 'P = 0.05', { color: COLOR.dim, extra: HALO })
      out += dots(groups[2], 2, COLOR.pink, 'opacity="0.9"') + dots(groups[3], 3.6, COLOR.pink)
      return out
    },
    caption(time) {
      if (time < 3)
        return {
          en: 'De novo variants (DNVs) of autism cases and unaffected siblings',
          ko: '자폐 환자와 비자폐 형제자매의 de novo variant (DNV)',
        }
      if (time < TO)
        return {
          en: `Burden test in ${keep.length} categories as variants accumulate`,
          ko: `변이가 쌓이면서 바뀌는 범주 ${keep.length}개의 burden 비교`,
        }
      return {
        en: 'Excess of case variants in conserved promoter categories (pink)',
        ko: '환자의 변이가 더 많은 conserved promoter 범주(분홍)',
      }
    },
  }
}
