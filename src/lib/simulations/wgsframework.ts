/**
 * Testing many categories of variants at once, after Werling et al. (2018), Nature Genetics.
 *
 * Every simulated category holds variants that are new in a child. Each variant falls to an
 * autistic child or to a sibling with equal chance, so no category has a real difference. The
 * two-sided binomial P-value is the height of a dot: up when autistic children have more, down
 * when siblings have more. The letters at the start put variants of many children on one short
 * stretch of DNA per category. Some dots still pass P = 0.05, on both sides. The strict bar is the
 * one of the paper, 0.05 for 4,123 effective tests, and no dot comes within a factor of ten of
 * it, as in the paper. The categories are drawn independently and are far fewer than the 51,801
 * of the paper, where many share variants.
 *
 * The panel on the right is a calculation, not a result: the expected evidence for a category
 * about as strong and as large as the missense variants in Fig. 5b (relative risk 1.08, 0.6
 * variants per child), with the bar rising as the number of effective tests grows with the
 * number of families. It is still under the bar at 8,000 families, as in the paper.
 */
import {
  COLOR, HALO, area, box, clamp, dots, label, line, mix, n1, phase, range, shuffle, type Bilingual, type Random, type Scene,
} from './core'
import { binomialP } from './noncoding'

const REGIONS: Bilingual[] = [
  { en: 'Promoter', ko: '프로모터' },
  { en: 'UTR', ko: 'UTR' },
  { en: 'Intron', ko: '인트론' },
  { en: 'Intergenic', ko: '유전자 사이' },
]
const PER_REGION = 200
const SMALLEST = 10
const LARGEST = 1200

const log = (p: number) => -Math.log10(p)
const USUAL = log(0.05)
const FAMILIES = 519
/** Effective tests: 4,123 at 519 families, about 7,600 at 4,000, levelling off near 10,000. */
const tests = (families: number) => 10000 - 5877 * Math.exp((FAMILIES - families) / 3885)
const strict = (families: number) => log(0.05 / tests(families))
const STRICT = strict(FAMILIES)

/** The three categories that are followed one by one: region, and number of variants. */
const EXAMPLES = [
  { region: 0, variants: 18, y: 66 },
  { region: 2, variants: 20, y: 146 },
  { region: 3, variants: 16, y: 226 },
]
const LETTERS = 32
const STEP = 14
const FIRST = 16

/** Middle line of the dots, height of one unit, and their right edge before and after. */
const MIDDLE = 146
const UNIT = 19.5
const LEFT = 14
const WIDE = 466
const NARROW = 296
const SIDE = { left: 326, right: 466, most: 12000 }

/** Start times in seconds. */
const POP = 0.5
const SORT = 3.6
const GATHER = 6.8
const FLOOD = 8.2
const BAR = 11.2
const RAISE = 15.4
const SPLIT = 19.6
const GROW = 21
/** The curve passes 8,000 families. */
const NEEDED = 23.4
const END = 26

interface Category {
  region: number
  variants: number
  autistic: number
  /** Evidence of a difference: up for autistic children, down for siblings. */
  height: number
  /** Place within the region, from 0 to 1. */
  place: number
}

function category(region: number, variants: number, random: Random): Category {
  let autistic = 0
  for (let i = 0; i < variants; i++) if (random() < 0.5) autistic++
  const height = log(binomialP(autistic, variants)) * (2 * autistic >= variants ? 1 : -1)
  return { region, variants, autistic, height, place: 0.03 + 0.94 * random() }
}

function simulate(random: Random) {
  const examples = EXAMPLES.map((e) => category(e.region, e.variants, random))
  const others = range(REGIONS.length * PER_REGION).map((i) =>
    category(i % REGIONS.length, Math.round(SMALLEST * (LARGEST / SMALLEST) ** random()), random)
  )
  const up = others.filter((c) => c.height > USUAL).length
  const down = others.filter((c) => c.height < -USUAL).length
  const fair =
    examples.every((c) => Math.abs(c.height) > 0.15 && Math.abs(c.height) < 1) &&
    examples.some((c) => c.height > 0) &&
    examples.some((c) => c.height < 0) &&
    up >= 12 && down >= 12 &&
    others.every((c) => Math.abs(c.height) < STRICT - 1)
  return fair ? { examples, others, up, down } : null
}

/** Upper tail of the standard normal curve (Abramowitz and Stegun 26.2.17). */
function tail(z: number): number {
  const t = 1 / (1 + 0.2316419 * z)
  const sum = t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
  return (Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI)) * sum
}

/** Expected evidence for a real but weak effect in a study of this many families. */
function weak(families: number): number {
  const siblings = 0.6 * families
  return log(2 * tail((0.08 * siblings) / Math.sqrt(2.08 * siblings)))
}

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`
const person = (x: number, y: number, color: string) =>
  `<g fill="${color}"><circle cx="${n1(x)}" cy="${n1(y - 5)}" r="3.8"/><path d="M${n1(x - 7.5)} ${n1(y + 7.5)}a7.500 7 0 0 1 15 0z"/></g>`
const Y = (height: number) => MIDDLE - height * UNIT

export function create(random: Random): Scene {
  let sim = simulate(random)
  // Another set when chance puts a dot near the strict bar or leaves one side almost empty.
  while (!sim) sim = simulate(random)
  const { examples, others, up, down } = sim

  const base = () => 'ACGT'[Math.floor(random() * 4)]
  const rows = examples.map((c) => {
    const letters = range(LETTERS).map(base)
    const order = shuffle(range(c.variants), random)
    const spots = shuffle(range(LETTERS), random).slice(0, c.variants).sort((a, b) => a - b)
    const count = [0, 0]
    return {
      letters,
      variants: spots.map((spot, i) => {
        const autistic = order[i] < c.autistic
        return {
          spot,
          autistic,
          rank: count[autistic ? 1 : 0]++,
          letter: shuffle('ACGT'.split('').filter((l) => l !== letters[spot]), random)[0],
          start: POP + 2.4 * random(),
        }
      }),
    }
  })

  const tone = (autistic: boolean) => (autistic ? COLOR.pink : COLOR.ink)
  const right = (time: number) => mix(WIDE, NARROW, phase(time, SPLIT, SPLIT + 1.1))
  const X = (c: Category, edge: number) => LEFT + ((c.region + c.place) * (edge - LEFT)) / REGIONS.length

  /** Three categories: the letters that changed in each of them, sorted by child. */
  function letters(time: number): string {
    const leave = phase(time, GATHER, GATHER + 0.6)
    if (leave >= 1) return ''
    // Down from the letters first, then to the two sides.
    const [down, sort] = [phase(time, SORT, SORT + 0.5), phase(time, SORT + 0.4, SORT + 1.6)]
    const head =
      person(24, 16, COLOR.ink) + label(38, 21, { en: 'Siblings', ko: '형제자매' }, { color: COLOR.ink }) +
      person(456, 16, COLOR.pink) + label(442, 21, { en: 'Autistic children', ko: '자폐인 자녀' }, { color: COLOR.pink, anchor: 'end' })
    const body = rows.map(({ letters: sequence, variants }, r) => {
      const { y, region } = EXAMPLES[r]
      const x = (i: number) => FIRST + (i + 0.5) * STEP
      const changed = new Set(variants.filter((v) => time > v.start + 0.15).map((v) => v.spot))
      const plain = sequence.map((l, i) => (changed.has(i) ? '' : label(x(i), y + 4, l, { anchor: 'middle', color: COLOR.dim }))).join('')
      const moving = variants.map((v) => {
        const side = v.autistic ? 1 : -1
        const at = [mix(x(v.spot), 240 + side * (10 + v.rank * STEP), sort), mix(y, y + 25, down)]
        return fade(
          phase(time, v.start, v.start + 0.3),
          area(box(at[0] - 6.5, at[1] - 8, 13, 16), tone(v.autistic)) + label(at[0], at[1] + 4, v.letter, { anchor: 'middle', color: COLOR.bg })
        )
      })
      const { autistic, variants: all } = examples[r]
      const counts = [all - autistic, autistic].map((n, s) =>
        label(240 + (s ? 1 : -1) * (n * STEP + 12), y + 29, String(n), { anchor: s ? 'start' : 'end', color: tone(!!s) })
      )
      return (
        label(FIRST, y - 16, REGIONS[region], { color: COLOR.ink }) +
        plain + moving.join('') +
        fade(phase(time, SORT + 1.5, SORT + 2), line(`M240 ${y + 14}v22`, COLOR.soft, 1.2) + counts.join(''))
      )
    })
    return fade(1 - leave, head + body.join(''))
  }

  /** All categories: one dot each, above or below the middle line. */
  function plot(time: number): string {
    const seen = phase(time, GATHER + 0.3, GATHER + 1)
    if (seen <= 0) return ''
    const edge = right(time)
    const barred = phase(time, BAR, BAR + 0.7)
    const bar = mix(USUAL, STRICT, phase(time, RAISE, RAISE + 1.8))
    const over: Array<Array<[number, number]>> = [[], []]
    const rest: Array<[number, number]> = []
    for (const c of others) {
      const start = FLOOD + (2.1 * (c.region + c.place)) / REGIONS.length
      if (time < start) continue
      const dot: [number, number] = [X(c, edge), Y(c.height * phase(time, start, start + 0.6))]
      if (barred > 0 && Math.abs(c.height) > bar) over[c.height > 0 ? 1 : 0].push(dot)
      else rest.push(dot)
    }
    // The three followed categories shrink from their rows to their dots.
    const go = phase(time, GATHER + 0.2, GATHER + 1.2)
    const small = phase(time, FLOOD, FLOOD + 0.8)
    const followed = examples.map((c, i): [number, number] => [mix(240, X(c, edge), go), mix(EXAMPLES[i].y + 25, Y(c.height), go)])
    const bars = [1, -1].map((s) => line(`M${LEFT} ${n1(Y(s * bar))}H${n1(edge)}`, COLOR.ink, 1.6, 'stroke-dasharray="5 4"')).join('')

    const usual = barred * (1 - phase(time, RAISE - 0.2, RAISE + 0.3))
    const counted = phase(time, BAR + 0.9, BAR + 1.4) * usual
    const raised = phase(time, RAISE + 1.5, RAISE + 2.1)
    const passed = (n: number): Bilingual => ({ en: `${n} over the bar by luck`, ko: `우연히 기준을 넘은 묶음 ${n}개` })
    const none: Bilingual = { en: 'None over the bar', ko: '기준을 넘은 묶음 없음' }
    const width = (edge - LEFT) / REGIONS.length
    return fade(
      seen,
      line(`M${LEFT} ${MIDDLE}H${n1(edge)}`, COLOR.dim) +
        label(LEFT, 16, { en: '↑ More in autistic children', ko: '↑ 자폐인 자녀에게 더 많음' }, { color: COLOR.pink }) +
        label(LEFT, 270, { en: '↓ More in siblings', ko: '↓ 형제자매에게 더 많음' }, { color: COLOR.ink }) +
        REGIONS.map((name, i) => label(LEFT + (i + 0.5) * width, 292, name, { anchor: 'middle' })).join('') +
        dots(rest, 1.9, COLOR.dim) +
        dots(followed, mix(5, 1.9, small), small < 1 ? COLOR.ink : COLOR.dim) +
        fade(barred, dots(over[1], 2.3, COLOR.pink) + dots(over[0], 2.3, COLOR.ink) + bars) +
        fade(usual, label(LEFT, Y(3.9), { en: 'Usual bar for one test: P = 0.05', ko: '한 번 검정할 때의 기준: P = 0.05' }, { color: COLOR.ink, extra: HALO })) +
        fade(counted, label(WIDE, Y(3.9), passed(up), { anchor: 'end', color: COLOR.pink, extra: HALO }) + label(WIDE, Y(-4.2), passed(down), { anchor: 'end', color: COLOR.ink, extra: HALO })) +
        fade(
          raised,
          label(LEFT, Y(STRICT) - 7, { en: 'Strict bar for all tests together', ko: '모든 검정을 함께 고려한 엄격한 기준' }, { color: COLOR.ink }) +
            [1, -1].map((s) => label((LEFT + edge) / 2, Y(s * 4.35) + 4, none, { anchor: 'middle', extra: HALO })).join('')
        )
    )
  }

  /** How the evidence for a weak effect grows with the number of families. */
  function families(time: number): string {
    const seen = phase(time, SPLIT + 0.8, SPLIT + 1.4)
    if (seen <= 0) return ''
    const { left, right: end, most } = SIDE
    const x = (n: number) => left + ((end - left) * n) / most
    const now = mix(FAMILIES, most, clamp((time - GROW) / 3.6))
    const path = (f: (n: number) => number, to: number) =>
      range(41).map((i) => mix(FAMILIES, to, i / 40)).map((n, i) => `${i ? 'L' : 'M'}${n1(x(n))} ${n1(Y(f(n)))}`).join('')
    const grid = range(Math.min(80, Math.floor(now / 100))).map((i): [number, number] => [left + 3.5 + (i % 20) * 7, 226 + Math.floor(i / 20) * 7])
    const wanted = phase(now, 7900, 8300)
    return fade(
      seen,
      fade(wanted, area(box(x(8000), 34, end - x(8000), MIDDLE - 34), COLOR.faint, 'opacity="0.7"')) +
        line(`M${left} ${MIDDLE}H${end}`, COLOR.dim) +
        line(path(strict, most), COLOR.ink, 1.6, 'stroke-dasharray="5 4"') +
        line(path(weak, now), COLOR.pink, 2.2) +
        dots([[x(now), Y(weak(now))]], 3.4, COLOR.pink) +
        label(end, 16, { en: 'If there is a weak effect', ko: '약한 효과가 있다면' }, { anchor: 'end', color: COLOR.pink }) +
        label(x(FAMILIES), 161, '519', { anchor: 'middle' }) +
        label(x(8000), 161, { en: '8,000 families', ko: '8,000가족' }, { anchor: 'middle' }) +
        label(left, 184, { en: 'This study: 519', ko: '이 연구: 519가족' }, { color: COLOR.ink }) +
        dots(range(5).map((i): [number, number] => [left + 3.5 + i * 7, 194]), 2.5, COLOR.ink) +
        fade(wanted, label(left, 216, { en: 'Needed: over 8,000', ko: '필요: 8,000가족 넘게' }, { color: COLOR.pink })) +
        dots(grid, 2.5, COLOR.pink) +
        label(left, 268, { en: 'One dot: 100 families', ko: '점 하나: 100가족' })
    )
  }

  return {
    seconds: END,
    draw: (time) => letters(time) + plot(time) + families(time),
    caption(time) {
      if (time < SORT) return { en: 'New DNA variants from many children, in three categories', ko: '여러 아이에게 새로 생긴 DNA 변이를 세 묶음으로 나누었습니다' }
      if (time < GATHER) return { en: 'In each category, count which children have more', ko: '묶음마다 어느 쪽에 변이가 더 많은지 셉니다' }
      if (time < BAR) return { en: 'Each dot is one category; far from the line, a larger gap', ko: '점 하나가 묶음 하나입니다. 가운데 선에서 멀수록 차이가 뚜렷합니다' }
      if (time < RAISE) return { en: 'With many tests, luck alone lifts some over the usual bar', ko: '검정을 많이 하면 우연만으로도 보통 기준을 넘는 묶음이 생깁니다' }
      if (time < SPLIT) return { en: 'The paper tested 51,801 categories: none passed the strict bar', ko: '논문은 51,801개 묶음을 검정했고 엄격한 기준을 넘은 묶음은 없었습니다' }
      if (time < NEEDED) return { en: 'With more families, a weak effect would climb toward the bar', ko: '약한 효과가 있다면 가족이 많아질수록 기준에 가까워집니다' }
      return { en: 'None passed; finding a weak effect takes over 8,000 families', ko: '통과한 묶음은 없었고 약한 효과를 찾으려면 8,000가족이 넘게 필요합니다' }
    },
  }
}
