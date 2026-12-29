/**
 * The category-wide association study (CWAS) of Werling et al. (2018), Nature Genetics.
 *
 * 1. One new variant near a gene is read against five groups of annotations, as in a genome
 *    browser. It is the example of Fig. 2: a conserved indel in an ATAC-seq promoter of an ASD gene.
 * 2. One annotation from each group makes a category. The sizes of the groups and their products
 *    are those of Fig. 2; only some annotations are written out.
 * 3. Synthetic variants get annotations at random and are counted in every category made from the
 *    annotations on the picture, so one variant is in many categories, as in the paper. Each
 *    variant falls to an autistic child or to a sibling with equal chance. Categories with at least
 *    seven variants get a two-sided binomial test, and all share the bar of the paper: 0.05 for
 *    4,123 effective tests. No category comes within a factor of ten of it, as in the paper.
 *
 * Shares of the annotations are larger than in the genome, and the category that is followed is
 * given a few variants of its own, so that it can be drawn.
 */
import {
  COLOR, HALO, area, box, dots, label, line, mix, n1, phase, phaseInOut, phaseOut, range, shuffle, type Bilingual,
  type Random, type Scene,
} from './core'
import { binomialP } from './noncoding'

const same = (name: string): Bilingual => ({ en: name, ko: name })
const ANY: Bilingual = { en: 'Any', ko: '전체' }

interface Group {
  name: Bilingual
  /** Annotations in the paper, "any" included. */
  size: number
  /** The ones on the picture; the first one is "any". */
  options: Bilingual[]
  /** Share of the synthetic variants with each of the others, and whether a variant has only one. */
  shares: number[]
  single: boolean
}
const GROUPS: Group[] = [
  { name: { en: 'Conservation', ko: '보존 정도' }, size: 3, options: [ANY, same('PhyloP'), same('phastCons')], shares: [0.14, 0.12], single: false },
  { name: { en: 'Variant type', ko: '변이 종류' }, size: 3, options: [ANY, same('SNV'), same('Indel')], shares: [0.85, 0.15], single: true },
  {
    name: { en: 'Regulation', ko: '조절 기능' }, size: 31,
    options: [ANY, same('ATAC-seq'), same('H3K27ac'), { en: 'Enhancer', ko: '인핸서' }], shares: [0.12, 0.3, 0.1], single: false,
  },
  {
    name: { en: 'Gene region', ko: '유전자 구조' }, size: 17,
    options: [ANY, { en: 'Promoter', ko: '프로모터' }, same('UTR'), { en: 'Intron', ko: '인트론' }, { en: 'Intergenic', ko: '유전자 사이' }],
    shares: [0.12, 0.06, 0.45, 0.37], single: true,
  },
  { name: { en: 'Gene list', ko: '유전자 목록' }, size: 14, options: [ANY, { en: 'Autism', ko: '자폐 관련' }, same('CHD8'), same('FMRP')], shares: [0.12, 0.2, 0.16], single: false },
]
const REGION = 3
const VARIANTS = 14000
const OWN = 13
const FEWEST = 7
const STRICT = -Math.log10(0.05 / 4123)

/** One annotation from every group, in the order of GROUPS. */
const FOLLOWED = [1, 2, 1, 1, 1]
const SHOWN: Array<{ pick: number[]; words: Bilingual }> = [
  {
    pick: FOLLOWED,
    words: { en: 'Conserved indels in ATAC-seq promoters of autism genes', ko: '자폐 관련 유전자의 ATAC-seq 프로모터에 생긴 보존된 indel' },
  },
  { pick: [0, 1, 2, 3, 2], words: { en: 'SNVs in H3K27ac introns of CHD8 target genes', ko: 'CHD8 표적 유전자의 H3K27ac 인트론에 생긴 SNV' } },
  { pick: [2, 0, 3, 4, 0], words: { en: 'Conserved variants in intergenic enhancers', ko: '유전자 사이의 인핸서에 생긴 보존된 변이' } },
]

/** Tracks of the first part: the label on the left, then the drawing. */
const TRACK = { left: 126, right: 462, at: 231, y: [30, 92, 150, 204, 254] }
const LETTERS = 24
const STEP = 14
const CHANGED = 7
/** Columns of annotations. */
const COLUMN = { first: 59, step: 90.5, head: 20, top: 44, row: 19, half: 35 }
const NUMBERS = 165
/** The plot of all categories. */
const PLOT = { left: 14, right: 466, base: 279, unit: 14.6 }

/** Start times in seconds. */
const READ = 1.1
const EACH = 1.45
const MOVE = 8.8
const PATH = 10
const SWITCH = [PATH, 13.4, 15.4]
const ALL = 17.4
const TEST = 21.4
/** Seconds for each of the other combinations. */
const PACE = 0.2
const DOT = 24.6
const FLOOD = 25.4
const BAR = 27.8
const END = 30.4

/** Upper tail of the standard normal curve (Abramowitz and Stegun 26.2.17). */
function tail(z: number): number {
  const t = 1 / (1 + 0.2316419 * z)
  const sum = t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
  return (Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI)) * sum
}
const evidence = (k: number, n: number) =>
  -Math.log10(n <= 4000 ? binomialP(k, n) : Math.min(1, 2 * tail(Math.abs(2 * k - n) / Math.sqrt(n))))

const key = (pick: number[]) => pick.reduce((k, option, g) => k * GROUPS[g].options.length + option, 0)
const SIZE = GROUPS.reduce((n, g) => n * g.options.length, 1)
const FOLLOWED_KEY = key(FOLLOWED)

function simulate(random: Random) {
  const all = new Array<number>(SIZE).fill(0)
  const autistic = new Array<number>(SIZE).fill(0)
  const count = (has: number[][]) => {
    const one = random() < 0.5
    let keys = [0]
    has.forEach((options, g) => {
      keys = keys.flatMap((k) => options.map((o) => k * GROUPS[g].options.length + o))
    })
    for (const k of keys) {
      all[k]++
      if (one) autistic[k]++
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

  const regions = GROUPS[REGION].options.length
  const width = (PLOT.right - PLOT.left) / regions
  const points = range(SIZE)
    .filter((k) => all[k] >= FEWEST)
    .map((k) => {
      const region = Math.floor(k / GROUPS[4].options.length) % regions
      return { key: k, region, x: PLOT.left + (region + 0.05 + 0.9 * random()) * width, height: evidence(autistic[k], all[k]) }
    })
  const followed = points.find((p) => p.key === FOLLOWED_KEY)
  const counts = [autistic[FOLLOWED_KEY], all[FOLLOWED_KEY] - autistic[FOLLOWED_KEY]]
  const highest = Math.max(...points.map((p) => p.height))
  const fair = followed && Math.abs(counts[0] - counts[1]) >= 2 && Math.abs(counts[0] - counts[1]) <= 4 && counts[0] + counts[1] <= 20 && highest > 2 && highest < STRICT - 1
  return fair ? { points, followed, counts } : null
}

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`
const columnX = (g: number) => COLUMN.first + g * COLUMN.step
const optionY = (o: number) => COLUMN.top + o * COLUMN.row
const plotY = (height: number) => PLOT.base - height * PLOT.unit

/** The line that joins one annotation of every group. */
const route = (pick: number[]) =>
  pick
    .map((o, g) => {
      const [x, y] = [columnX(g), optionY(o)]
      const before = g ? optionY(pick[g - 1]) : y
      const [from, to] = [x - COLUMN.step + COLUMN.half, x - COLUMN.half]
      const middle = (from + to) / 2
      return g ? `M${n1(from)} ${before}C${n1(middle)} ${before} ${n1(middle)} ${y} ${n1(to)} ${y}` : ''
    })
    .join('')

export function create(random: Random): Scene {
  let sim = simulate(random)
  // Another set when chance puts a category near the bar, or makes the followed one look like a finding.
  while (!sim) sim = simulate(random)
  const { points, followed, counts } = sim

  const sequence = range(LETTERS).map(() => 'ACGT'[Math.floor(random() * 4)])
  const { left, right, at, y: rows } = TRACK
  const hills = [[at, 11, 27], [148, 9, 6], [356, 13, 9], [438, 9, 13]].map(([x, w, h]) => [x, w, h * mix(0.9, 1.1, random())])
  const signal = range(113).map((i) => {
    const x = left + 3 * i
    return `L${n1(x)} ${n1(rows[2] + 10 - hills.reduce((s, [c, w, h]) => s + h * Math.exp(-(((x - c) / w) ** 2)), 0.8))}`
  }).join('')
  const conserved = range(84).map((i) => {
    const x = left + 4 * i
    const high = Math.abs(x - at) < 14 || (x >= 290 && x < 318) || (x >= 402 && x < 432)
    return { x, h: high ? mix(14, 24, random()) : mix(1, 7, random()), here: Math.abs(x - at) < 14 }
  })
  /** Other combinations, drawn faintly. */
  const others = range(16).map(() => GROUPS.map((g) => Math.floor(random() * g.options.length)))
  const order = shuffle(range(counts[0] + counts[1]), random)

  /** The variant and its annotations in five tracks. */
  function tracks(time: number): string {
    const leave = phaseOut(time, MOVE - 0.15, MOVE + 0.12)
    if (leave >= 1) return ''
    const lit = (i: number) => phase(time, READ + i * EACH, READ + i * EACH + 0.4)
    const names: Bilingual[] = [GROUPS[1].name, GROUPS[3].name, GROUPS[2].name, GROUPS[0].name, GROUPS[4].name]
    const reach = mix(rows[0] + 12, rows[4] + 12, phase(time, READ + 0.6, READ + 4 * EACH + 0.2))
    const tone = (i: number) => (lit(i) > 0.5 ? COLOR.pink : COLOR.soft)
    const found = (i: number, x: number, y: number, text: Bilingual) => fade(lit(i), label(x, y, text, { color: COLOR.pink, extra: HALO }))
    let out = names.map((name, i) => label(14, rows[i] + 4, name, { color: lit(i) > 0.5 ? COLOR.ink : COLOR.dim })).join('')

    // Letters of the DNA around the variant, and the place on the map below.
    out += line(`M${left} ${rows[0] + 13}L${at - 3} ${rows[1] - 24}M${right} ${rows[0] + 13}L${at + 3} ${rows[1] - 24}`, COLOR.faint)
    out += fade(lit(0), line(`M${at} ${rows[0] + 12}V${n1(reach)}`, COLOR.pink, 1.3, 'stroke-dasharray="2 4"'))
    sequence.forEach((letter, i) => {
      const x = at + (i - CHANGED) * STEP
      if (i !== CHANGED) out += label(x, rows[0] + 4, letter, { anchor: 'middle' })
      else
        out +=
          fade(lit(0), area(box(x - 7, rows[0] - 9, 14, 18), COLOR.pink)) +
          label(x, rows[0] + 4, letter, { anchor: 'middle', color: lit(0) > 0.5 ? COLOR.bg : COLOR.soft }) +
          fade(lit(0), line(`M${x - 6} ${rows[0] + 6}l12 -12`, COLOR.bg, 1.6))
    })
    out += found(0, at + 14, rows[0] + 25, { en: 'Indel: a letter is lost', ko: 'indel: 글자가 사라진 변이' })

    // Parts of the gene.
    const map = rows[1]
    out +=
      line(`M${left} ${map}H${right}`, COLOR.dim) +
      area(box(200, map - 5, 62, 10), tone(1)) +
      area(box(262, map - 4, 28, 8), COLOR.dim) +
      area(box(290, map - 8, 28, 16) + box(402, map - 8, 30, 16), COLOR.soft) +
      label(231, map + 23, { en: 'Promoter', ko: '프로모터' }, { anchor: 'middle', color: tone(1), extra: HALO }) +
      label(281, map + 23, 'UTR', { anchor: 'middle' }) +
      label(360, map + 23, { en: 'Intron', ko: '인트론' }, { anchor: 'middle' }) +
      label(162, map + 23, { en: 'Intergenic', ko: '유전자 사이' }, { anchor: 'middle' })

    // Open DNA, conservation, and the list that holds the gene.
    out += area(`M${left} ${rows[2] + 10}${signal}L${right} ${rows[2] + 10}z`, COLOR.dim)
    out += found(2, at + 27, rows[2] - 6, { en: 'ATAC-seq peak: open DNA', ko: 'ATAC-seq peak: 열려 있는 DNA' })
    const bars = (here: boolean) => conserved.filter((c) => c.here === here).map((c) => box(c.x - 1.4, rows[3] + 10 - c.h, 2.8, c.h)).join('')
    out += area(bars(false), COLOR.dim) + area(bars(true), tone(3))
    out += found(3, at + 20, rows[3] - 19, { en: 'PhyloP: kept during evolution', ko: 'PhyloP: 진화에서 보존된 자리' })
    out += area(box(262, rows[4] - 5, 170, 10), tone(4)) + line(`M${at} ${rows[4]}H262`, tone(4), 1.4)
    out += found(4, 262, rows[4] + 24, { en: 'The gene is linked to autism', ko: '자폐 관련 유전자' })
    return fade(1 - leave, out)
  }

  /** The five annotations of the variant on their way from the tracks to the columns. */
  function moving(time: number): string {
    if (time < MOVE + 0.13 || time > MOVE + 1.15) return ''
    const go = phaseInOut(time, MOVE + 0.15, MOVE + 1.0)
    const from = [[330, rows[3] - 19], [310, rows[0] + 25], [330, rows[2] - 6], [231, rows[1] + 23], [340, rows[4] + 24]]
    return fade(
      phaseOut(time, MOVE + 0.13, MOVE + 0.3) * (1 - phaseOut(time, MOVE + 1.0, MOVE + 1.14)),
      FOLLOWED.map((o, g) =>
        label(mix(from[g][0], columnX(g), go), mix(from[g][1], optionY(o) + 4, go), GROUPS[g].options[o], { anchor: 'middle', color: COLOR.pink })
      ).join('')
    )
  }

  /** Five groups of annotations; one from each group makes a category. */
  function columns(time: number): string {
    const seen = phaseOut(time, MOVE + 1.15, MOVE + 1.45)
    if (seen <= 0) return ''
    const back = time >= TEST - 0.6
    const step = back ? 0 : SWITCH.filter((s) => time >= s).length - 1
    const since = back ? TEST - 0.6 : step >= 0 ? SWITCH[step] : PATH
    const run = Math.floor((time - ALL) / PACE)
    const running = !back && run >= 0
    const pick = running ? (others[run] ?? null) : step >= 0 ? SHOWN[step].pick : null
    const drawn = running ? 1 : phase(time, since, since + 0.6)
    let out = ''
    const cloud = others.slice(0, Math.max(0, run))
    out += line(cloud.map(route).join(''), COLOR.soft, 0.8, `opacity="${(back ? mix(0.45, 0.2, drawn) : 0.45).toFixed(2)}"`)
    if (pick) {
      out += fade(drawn, line(route(pick), COLOR.pink, 1.8))
      out += fade(drawn, line(pick.map((o, g) => box(columnX(g) - COLUMN.half, optionY(o) - 8.5, 2 * COLUMN.half, 17)).join(''), COLOR.pink, 1.4))
    }
    GROUPS.forEach((group, g) => {
      const x = columnX(g)
      out += label(x, COLUMN.head, group.name, { anchor: 'middle', color: COLOR.ink, role: 'head' })
      group.options.forEach((option, o) => {
        out += label(x, optionY(o) + 4, option, { anchor: 'middle', color: pick?.[g] === o ? COLOR.pink : COLOR.soft })
      })
      const more = group.size - group.options.length
      if (more) out += label(x, optionY(group.options.length) + 4, { en: `+${more} more`, ko: `외 ${more}개` }, { anchor: 'middle', color: COLOR.dim, role: 'meta' })
    })
    const numbers = phaseOut(time, ALL, ALL + 0.6)
    out += fade(
      numbers,
      GROUPS.map((group, g) => label(columnX(g), NUMBERS, String(group.size), { anchor: 'middle', color: COLOR.ink, role: 'head' })).join('') +
        range(GROUPS.length - 1).map((g) => label(columnX(g) + COLUMN.step / 2, NUMBERS, '×', { anchor: 'middle', role: 'meta' })).join('')
    )
    return fade(seen, out)
  }

  /** What the followed combinations are called, and how many there are. */
  function words(time: number): string {
    let out = ''
    SHOWN.forEach(({ words: text }, i) => {
      const until = i + 1 < SHOWN.length ? SWITCH[i + 1] : ALL
      out += fade(
        phaseOut(time, SWITCH[i] + 0.5, SWITCH[i] + 0.9) * (1 - phaseOut(time, until - 0.3, until)),
        label(240, 206, { en: 'One category', ko: '카테고리 하나' }, { anchor: 'middle', role: 'meta' }) + label(240, 230, text, { anchor: 'middle', color: COLOR.pink })
      )
    })
    out += fade(
      phaseOut(time, ALL + 0.8, ALL + 1.3) * (1 - phaseOut(time, TEST - 0.6, TEST - 0.2)),
      label(240, 200, { en: '= 66,402 combinations', ko: '= 조합 66,402개' }, { anchor: 'middle', color: COLOR.ink, role: 'head' }) +
        fade(phaseOut(time, ALL + 1.8, ALL + 2.3), label(240, 226, { en: '51,801 categories without duplicates', ko: '겹치는 조합을 뺀 카테고리 51,801개' }, { anchor: 'middle', color: COLOR.ink }))
    )
    return out
  }

  /** The variants of the followed category, by child. */
  function test(time: number): string {
    const seen = phase(time, TEST - 0.1, TEST + 0.4) * (1 - phase(time, DOT, DOT + 0.5))
    if (seen <= 0) return ''
    const row = (i: number, name: Bilingual) => {
      const y = 228 + 28 * i
      const mine = order.filter((k) => (i ? k >= counts[0] : k < counts[0]))
      const placed = mine.filter((k) => time > TEST + 0.4 + (order.indexOf(k) * 1.3) / order.length).length
      return (
        label(150, y + 4, name, { anchor: 'end', color: COLOR.ink }) +
        dots(range(placed).map((k): [number, number] => [166 + k * 13, y]), 4.4, COLOR.pink) +
        fade(phase(time, TEST + 1.9, TEST + 2.3), label(166 + counts[i] * 13, y + 4, String(counts[i]), { color: COLOR.ink }))
      )
    }
    return fade(
      seen,
      label(240, 198, SHOWN[0].words, { anchor: 'middle', color: COLOR.pink }) +
        row(0, { en: 'Autistic children', ko: '자폐인 자녀' }) + row(1, { en: 'Siblings', ko: '형제자매' }) +
        label(240, 286, { en: 'Each dot: one new variant', ko: '점 하나: 새로 생긴 변이 하나' }, { anchor: 'middle' })
    )
  }

  /** Every category with its test. */
  function plot(time: number): string {
    const seen = phase(time, DOT, DOT + 0.6)
    if (seen <= 0) return ''
    const regions = GROUPS[REGION].options
    const width = (PLOT.right - PLOT.left) / regions.length
    const sets: Array<Array<[number, number]>> = [[], []]
    for (const p of points) {
      if (p === followed) continue
      const start = FLOOD + (1.5 * (p.x - PLOT.left)) / (PLOT.right - PLOT.left)
      if (time >= start) sets[p.region % 2].push([p.x, plotY(p.height * phase(time, start, start + 0.5))])
    }
    const fall = phaseInOut(time, DOT, DOT + 0.7)
    const barred = phaseOut(time, BAR, BAR + 0.6)
    return fade(
      seen,
      `<rect x="${PLOT.left}" y="${n1(plotY(STRICT) - 20)}" width="${PLOT.right - PLOT.left}" height="${n1(PLOT.base - plotY(STRICT) + 20)}" rx="3" fill="${COLOR.faint}" fill-opacity="0.12"/>` +
        line(`M${PLOT.left} ${PLOT.base}H${PLOT.right}`, COLOR.dim) +
        regions.map((name, i) => label(PLOT.left + (i + 0.5) * width, 294, name, { anchor: 'middle', role: 'meta' })).join('') +
        dots(sets[0], 1.9, COLOR.soft) + dots(sets[1], 1.9, COLOR.dim) +
        dots([[mix(240, followed.x, fall), mix(235, plotY(followed.height), fall)]], mix(6, 3.6, fall), COLOR.pink) +
        fade(
          (1 - phaseOut(time, BAR - 0.5, BAR - 0.1)) * phaseOut(time, FLOOD, FLOOD + 0.4),
          label(PLOT.left, 200, { en: 'Each dot: one category', ko: '점 하나: 카테고리 하나' }, { color: COLOR.ink, role: 'meta' }) +
            label(PLOT.right, 200, { en: 'Higher: a clearer difference', ko: '위로 갈수록: 더 뚜렷한 차이' }, { anchor: 'end', role: 'meta' })
        ) +
        fade(
          barred,
          line(`M${PLOT.left} ${n1(plotY(STRICT))}H${PLOT.right}`, COLOR.ink, 1.6, 'stroke-dasharray="5 4"') +
            label(PLOT.left, plotY(STRICT) - 7, { en: 'One bar for all the tests', ko: '모든 검정에 함께 쓰는 기준' }, { color: COLOR.ink, role: 'meta' }) +
            label(PLOT.right, plotY(STRICT) - 7, { en: 'Each dot: one category', ko: '점 하나: 카테고리 하나' }, { anchor: 'end', role: 'meta' })
        )
    )
  }

  return {
    seconds: END,
    draw: (time) => tracks(time) + columns(time) + moving(time) + words(time) + test(time) + plot(time),
    caption(time) {
      if (time < MOVE) return { en: 'A new variant near a gene, described in five ways', ko: '유전자 가까이에 새로 생긴 변이를 다섯 가지로 살펴봅니다' }
      if (time < ALL) return { en: 'One label from each group: together they make a category', ko: '다섯 가지에서 하나씩 골라 조합하면 카테고리가 됩니다' }
      if (time < TEST - 0.6) return { en: 'Every combination is tried, not only the promising ones', ko: '그럴듯한 조합만 고르지 않고 모든 조합을 만듭니다' }
      if (time < DOT) return { en: 'Test of one category: autistic children against siblings', ko: '카테고리마다 자폐인 자녀와 형제자매의 변이 수를 비교합니다' }
      if (time < BAR) return { en: 'The same test in every category: category-wide association', ko: '모든 카테고리를 같은 방법으로 검정합니다' }
      return { en: 'CWAS tests all categories together; in this study none passed', ko: 'CWAS는 모든 카테고리를 함께 검정합니다. 여기서 통과한 것은 없었습니다' }
    },
  }
}
