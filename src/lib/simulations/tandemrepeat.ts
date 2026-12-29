/**
 * Rare tandem repeat expansions in autism, after Kim et al. (2024), Psychiatry and Clinical
 * Neurosciences.
 *
 * The scene opens on the letters of one place: CAG units are added one by one and push the rest
 * of the DNA along, and then the view draws back until each unit is one small box.
 *
 * Every person has a number of repeats at each place in a synthetic genome, and a few people
 * have far more. As in the paper, DBSCAN runs on the repeat counts of one place at a time and
 * the people it leaves out as noise carry a rare expansion. Rare expansions are then counted
 * in simulated autistic children and siblings; the ratios between the two groups are the odds
 * ratios of the paper (1.09 in protein-coding genes, 1.23 in genes active early in layer 2/3
 * neurons). Last, scores are drawn for autistic children with and without an expansion in a
 * switch of layer 4 neurons, around the published group means (SRS 71.9 and 76.5, VABS 68.0
 * and 62.7). Every person here is simulated.
 */
import {
  COLOR, HALO, area, arrow, box, clamp, dots, label, line, mean, mix, n1, normal, phase, phaseInOut, phaseOut,
  placeMotif, range, shuffle, type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_PERSON_BUST, MOTIF_PYRAMIDAL_MINI } from './motifs/common'

const DEFS = MOTIF_PERSON_BUST + MOTIF_PYRAMIDAL_MINI

const PEOPLE = 80
const PLACES = 9
/** People drawn one by one at the first place. */
const SHOWN = 8
/** The person with the long repeat at the first place, and a neighbour with a usual one. */
const CARRIER = 5
const NEIGHBOUR = 4
const UNIT = 'CAG'
const PAIR: Record<string, string> = { A: 'T', T: 'A', C: 'G', G: 'C' }
/** Letters before and after the repeat. */
const FLANK = ['GAT', 'TCA']
/** Units in the neighbour's repeat, and units added letter by letter to the other one. */
const USUAL = 4
const ADDED = 5
/** The letters of two people: top of each row, width of one letter and height of both strands. */
const STRAND = { left: 14, right: 466, top: [82, 190], step: 13.6, h: 37 }

const COUNT = { left: 92, right: 466, max: 46 }
const PERSON = { top: 72, row: 23, h: 11 }
const PLACE = { top: 48, row: 23.5 }

/** Children per group. The counts are drawn as the number of expansions in 25 children. */
const CHILDREN = 4000
const DRAWN = 25
/** Rare expansions per child without autism, and the ratio in autistic children. */
const GENES = [
  { rate: 4, ratio: 1.09 },
  { rate: 1.6, ratio: 1.23 },
]
const BAR = { left: 232, step: 6.4, lines: 3 }
const GROUP_Y = [
  [72, 104],
  [194, 226],
]

const SCORES = [
  { means: [71.9, 76.5], sd: 10, from: 40, to: 108, left: 14, right: 226 },
  { means: [68, 62.7], sd: 15, from: 17, to: 119, left: 254, right: 466 },
]
const GROUPS = [90, 50]
const BASE = [150, 252]
const BIN = 5.4
const SHARE = 20

/** Start times in seconds. */
const SECOND = 2.2
const ADD = 3.1
const ADD_STEP = 0.6
const ZOOM = 6.7
const FAR = 7.9
const GATHER = 10.6
const SCAN = 13.8
const COMPARE = 18.2
const LAYER = 21.5
const PHENOTYPE = 25.4
const END = 31

const X = (count: number) => mix(COUNT.left, COUNT.right, count / COUNT.max)

/** DBSCAN on one row of numbers: true for the values that belong to no cluster. */
function outliers(values: number[]): boolean[] {
  const center = mean(values)
  const eps = 4 * Math.sqrt(mean(values.map((v) => (v - center) ** 2)))
  // The spread itself grows with an outlier, so the neighbourhood is wide, as in the paper.
  const near = values.map((v) => values.filter((w) => Math.abs(v - w) <= eps).length)
  const cores = values.filter((_, i) => near[i] >= Math.log2(values.length))
  return values.map((v) => cores.every((c) => Math.abs(c - v) > eps))
}

/** Number of rare events in one child (Knuth). */
function poisson(rate: number, random: Random): number {
  const limit = Math.exp(-rate)
  let count = 0
  for (let p = random(); p > limit; p *= random()) count++
  return count
}

/**
 * Standard normal draws, one from each of n equal shares of the distribution. A small group
 * drawn this way keeps the mean and the spread of a large one.
 */
function spread(n: number, random: Random): number[] {
  const many = range(n * SHARE).map(() => normal(random)).sort((a, b) => a - b)
  return range(n).map((i) => clamp(many[i * SHARE + Math.floor(random() * SHARE)], -2.3, 2.3))
}

/** Rows of dots stacked over an axis: the height of each dot in its bin. */
function stack(values: number[], x: (v: number) => number): Array<[number, number]> {
  const used = new Map<number, number>()
  return values.map((v) => {
    const bin = Math.round(x(v) / BIN)
    const level = used.get(bin) ?? 0
    used.set(bin, level + 1)
    return [bin * BIN, level]
  })
}

export function create(random: Random): Scene {
  // One or two people with a long repeat at the first place and at most of the others.
  const carriers = [1, ...shuffle([0, 0, 1, 1, 1, 2, 2, 1], random)]
  const places = range(PLACES).map((place) => {
    const usual = place ? 6 + 6 * random() : USUAL + 0.6
    const width = 0.7 + 0.5 * random()
    const counts = range(PEOPLE).map((i) => {
      if (place === 0 && i === NEIGHBOUR) return USUAL
      const carrier = place === 0 ? i === CARRIER : i < carriers[place]
      return Math.max(2, Math.round(usual + (carrier ? 22 + 11 * random() : width * clamp(normal(random), -2.4, 2.4))))
    })
    return { counts, rare: outliers(counts), lift: counts.map(() => random() - 0.5) }
  })

  const burden = GENES.map(({ rate, ratio }) =>
    [rate, rate * ratio].map((r) => Math.round(DRAWN * mean(range(CHILDREN).map(() => poisson(r, random)))))
  )

  const scores = SCORES.map(({ means, sd, from, to, left, right }) => {
    const x = (v: number) => mix(left, right, (v - from) / (to - from))
    const groups = GROUPS.map((n, g) => {
      const values = spread(n, random).map((z) => means[g] + sd * z)
      return { points: stack(shuffle(values, random), x), mean: x(mean(values)) }
    })
    return { left, right, groups }
  })

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`
  const window = (time: number, from: number, to: number) =>
    phaseInOut(time, from - 0.25, from + 0.35) * (1 - phaseInOut(time, to - 0.45, to + 0.15))

  /** A run of repeat units, `shown` of which may be a fraction. */
  function boxes(x: number, y: number, step: number, h: number, shown: number): string {
    let d = ''
    for (let i = 0; i < shown; i++) d += box(x + i * step, y, (step - 1.6) * Math.min(1, shown - i), h)
    return d
  }

  const rowY = (person: number) => PERSON.top + person * PERSON.row
  const placeY = (place: number) => PLACE.top + place * PLACE.row

  const person = (x: number, y: number, color: string = COLOR.soft) =>
    placeMotif('m-person-bust', x, y + 6, 0.072, { color })

  /**
   * The repeats of two people, first as the letters of both DNA strands and then, as the view
   * draws back, as rows of boxes among the other people.
   */
  function strands(time: number): string {
    const far = phase(time, ZOOM, FAR)
    const near = 1 - phase(time, ZOOM, ZOOM + 0.6)
    const step = mix(3 * STRAND.step, (COUNT.right - COUNT.left) / COUNT.max, far)
    const letter = step / 3
    const left = mix(STRAND.left + 3 * STRAND.step, COUNT.left, far)
    const h = mix(STRAND.h, PERSON.h, far)
    const size = `style="font-size:${n1(1.15 * letter)}px"`
    // The DNA opens first, and then a new unit drops into the gap.
    const units = range(USUAL + ADDED).map((k) => {
      const start = ADD + ADD_STEP * (k - USUAL)
      return k < USUAL ? { gap: 1, in: 1 } : { gap: phase(time, start, start + 0.3), in: phase(time, start + 0.15, start + 0.5) }
    })

    /** Both strands of a short piece of DNA. */
    const pairs = (text: string, x: number, y: number, top: string, bottom: string) =>
      text
        .split('')
        .map((base, i) => {
          const at = x + (i + 0.5) * letter
          return (
            label(at, y + 0.4 * h, base, { anchor: 'middle', color: top, extra: size }) +
            label(at, y + 0.93 * h, PAIR[base], { anchor: 'middle', color: bottom, extra: size }) +
            line(`M${n1(at)} ${n1(y + 0.47 * h)}v${n1(0.08 * h)}`, COLOR.dim)
          )
        })
        .join('')

    const names: Bilingual[] = [
      { en: 'Most people', ko: '대부분의 사람' },
      { en: 'One person', ko: '한 사람' },
    ]
    const strand = (row: number) => {
      const y = mix(STRAND.top[row], rowY(row ? CARRIER : NEIGHBOUR), far)
      const more = row ? Math.min(first.counts[CARRIER] - USUAL - ADDED, 22 * Math.max(0, time - FAR + 0.2)) : 0
      let tiles = ''
      let text = ''
      let x = left
      units.slice(0, row ? USUAL + ADDED : USUAL).forEach((unit, k) => {
        const isNew = k >= USUAL
        const lit = row ? 1 : phase(time, 0.6 + 0.25 * k, 0.9 + 0.25 * k)
        const top = y - 0.8 * h * (1 - unit.in)
        const at = x - 0.5 * step * (1 - unit.gap)
        if (unit.in > 0) {
          tiles += area(box(at, top, step - 1.6, h), isNew ? COLOR.pink : COLOR.soft, `opacity="${(unit.in * lit * mix(0.24, 1, far)).toFixed(2)}"`)
          if (near > 0) text += fade(unit.in, pairs(UNIT, at - 0.8, top, isNew ? COLOR.pink : COLOR.ink, isNew ? COLOR.pink : COLOR.soft))
        }
        x += step * unit.gap
      })
      const count = row ? units.filter((unit) => unit.in > 0.5).length : range(USUAL).filter((k) => time > 0.75 + 0.25 * k).length
      const end = x + 3 * letter
      const rails = `M${STRAND.left} ${n1(y - 3)}H${n1(end)}M${STRAND.left} ${n1(y + h + 3)}H${n1(end)}`
      return (
        person(mix(STRAND.left + 8, 66, far), mix(y - 28, y, far), row && count > USUAL ? COLOR.pink : COLOR.soft) +
        tiles +
        (more > 0 ? area(boxes(x, y, step, h, more), COLOR.pink) : '') +
        fade(
          near,
          line(rails, COLOR.dim) +
            pairs(FLANK[0], STRAND.left, y, COLOR.dim, COLOR.dim) +
            text +
            pairs(FLANK[1], x, y, COLOR.dim, COLOR.dim) +
            fade(1 - phase(time, ZOOM, ZOOM + 0.25), label(STRAND.left + 24, y - 14, names[row], { color: COLOR.ink })) +
            (count ? label(STRAND.right, y - 14, `${UNIT} × ${count}`, { anchor: 'end', color: count > USUAL ? COLOR.pink : COLOR.ink, extra: 'style="font-size:17px"' }) : '')
        )
      )
    }
    return strand(0) + fade(phase(time, SECOND, SECOND + 0.6), strand(1))
  }

  const [first] = places

  function people(time: number): string {
    const gone = phase(time, GATHER, GATHER + 0.7)
    if (gone >= 1) return ''
    const step = (COUNT.right - COUNT.left) / COUNT.max
    let bars = ''
    let icons = ''
    range(SHOWN).forEach((i) => {
      if (i === CARRIER || i === NEIGHBOUR) return
      const y = rowY(i)
      bars += boxes(COUNT.left, y, step, PERSON.h, Math.min(first.counts[i], 16 * Math.max(0, time - FAR - 0.08 * i)))
      icons += person(66, y)
    })
    const seen = phase(time, FAR - 0.1, FAR + 0.3)
    const known = phase(time, FAR + 1.2, FAR + 1.7)
    return fade(
      1 - gone,
      fade(seen, icons + area(box(COUNT.left, 31, 6.5, PERSON.h), COLOR.soft) + label(COUNT.left + 13, 41, `= ${UNIT}`, { role: 'meta' })) +
        area(bars, COLOR.soft) +
        strands(time) +
        fade(known, label(COUNT.right, rowY(CARRIER) - 6, { en: 'Much longer than in others', ko: '다른 사람보다 훨씬 긴 반복' }, { anchor: 'end', color: COLOR.pink }))
    )
  }

  function genome(time: number): string {
    const shown = 1 - phaseInOut(time, COMPARE - 0.45, COMPARE + 0.15)
    if (time < GATHER || shown <= 0) return ''
    const usual: Array<[number, number]> = []
    const rare: Array<[number, number]> = []
    let rows = ''
    places.forEach(({ counts, rare: noise, lift }, p) => {
      const start = p ? GATHER + 0.9 + 0.14 * p : GATHER
      const seen = phase(time, start, start + 0.5)
      if (seen <= 0) return
      const y = placeY(p)
      rows += fade(seen, line(`M${COUNT.left} ${n1(y)}H${COUNT.right}`, COLOR.faint) + label(82, y + 4, { en: `Place ${p + 1}`, ko: `자리 ${p + 1}` }, { anchor: 'end' }))
      const scanned = time >= SCAN + 0.32 * p + 0.2
      counts.forEach((count, i) => {
        // At the first place the end of each person's repeat becomes a dot.
        const from = p === 0 && i < SHOWN ? rowY(i) + PERSON.h / 2 : y
        const at: [number, number] = [X(count + 0.7 * lift[i]), mix(from, y + 11 * lift[(i + 7) % PEOPLE], phase(time, start, start + 0.9))]
        if (seen >= 0.5 || (p === 0 && i < SHOWN)) (scanned && noise[i] ? rare : usual).push(at)
      })
      const looking = clamp((time - SCAN - 0.32 * p) / 0.4)
      if (looking > 0 && looking < 1) rows += area(box(COUNT.left, y - 9, (COUNT.right - COUNT.left) * looking, 18), COLOR.ink, 'fill-opacity="0.12"')
    })
    return fade(
      shown,
      fade(phase(time, GATHER + 0.5, GATHER + 1), label(COUNT.right, 24, { en: 'More repeats →', ko: '반복 횟수가 많음 →' }, { anchor: 'end' }) + label(COUNT.left, 24, { en: 'Each dot: a person', ko: '점 하나: 한 사람' })) +
        rows +
        dots(usual, 2, COLOR.soft, 'opacity="0.75"') +
        dots(rare, 3.8, COLOR.pink) +
        fade(
          phase(time, SCAN + 0.6, SCAN + 1.1),
          dots([[COUNT.left + 4, 270]], 3.8, COLOR.pink) + label(COUNT.left + 15, 274, { en: 'Rare expansion', ko: '드문 확장' }, { color: COLOR.pink })
        )
    )
  }

  /** Neurons in the layers of the cortex. */
  const neurons = [0, 1, 2].map((layer) =>
    range(3).flatMap((row) =>
      range(5).map((k): [number, number] => [24 + 19 * k + 5 * (random() - 0.5) + (row % 2) * 6, 66 + 62 * layer + 19 * row + 4 * (random() - 0.5)])
    )
  )

  function cortex(time: number): string {
    const lit = phaseOut(time, LAYER, LAYER + 0.6)
    const cells = (layer: number, color: string, opacity = 1) =>
      neurons[layer].map(([x, y]) => placeMotif('m-pyramidal-mini', x, y, 0.088, { color, opacity })).join('')
    return (
      `<rect x="10" y="48" width="112" height="186" rx="3" fill="${COLOR.faint}" fill-opacity="0.14" stroke="${COLOR.faint}"/>` +
      line('M10 110H122M10 172H122', COLOR.faint, 1, 'stroke-dasharray="3 4"') +
      fade(lit, area(box(10, 48, 112, 62), COLOR.pink, 'fill-opacity="0.12"')) +
      cells(0, COLOR.dim, 0.85) +
      fade(lit, cells(0, COLOR.ink, 0.95)) +
      cells(1, COLOR.dim, 0.78) +
      cells(2, COLOR.dim, 0.78) +
      label(10, 38, { en: 'Cortex', ko: '대뇌피질' }, { color: COLOR.ink, role: 'head' }) +
      fade(
        lit,
        line('M122 79H136V172H145', COLOR.soft) +
          area(box(10, 246, 9, 9), COLOR.ink) +
          label(24, 255, { en: 'Upper layers', ko: '위쪽 층' }, { color: COLOR.ink, role: 'meta' })
      )
    )
  }

  function compare(time: number): string {
    const shown = window(time, COMPARE, PHENOTYPE)
    if (shown <= 0) return ''
    const heads: Bilingual[] = [
      { en: 'Rare expansions in genes', ko: '유전자 안의 드문 확장' },
      { en: 'Genes active in the upper layers', ko: '위쪽 층에서 활발한 유전자' },
    ]
    const names: Bilingual[] = [
      { en: 'Siblings', ko: '형제자매' },
      { en: 'Autistic', ko: '자폐인 자녀' },
    ]
    let out = cortex(time)
    burden.forEach((counts, k) => {
      const start = k ? LAYER + 0.3 : COMPARE + 0.4
      const seen = phase(time, start, start + 0.5)
      if (seen <= 0) return
      let part = label(150, GROUP_Y[k][0] - 18, heads[k], { color: COLOR.ink })
      counts.forEach((count, g) => {
        const y = GROUP_Y[k][g]
        const drawn = Math.round(count * clamp((time - start - 0.3) / 1.6))
        const at = range(drawn).map((i): [number, number] => [BAR.left + Math.floor(i / BAR.lines) * BAR.step, y + (i % BAR.lines) * BAR.step])
        part += label(222, y + 11, names[g], { anchor: 'end' }) + dots(at, 2.4, COLOR.pink, g ? '' : 'opacity="0.6"')
      })
      const edge = BAR.left + (counts[0] / BAR.lines) * BAR.step - BAR.step / 2 + 0.4
      part += fade(phase(time, start + 2, start + 2.4), line(`M${n1(edge)} ${GROUP_Y[k][0] - 7}V${GROUP_Y[k][1] + 21}`, COLOR.ink, 1, 'stroke-dasharray="2 3"'))
      out += fade(seen, part)
    })
    return fade(
      shown,
      out + label(466, 290, { en: 'Same number of children in each group', ko: '두 집단에서 같은 수의 자녀를 비교' }, { anchor: 'end' })
    )
  }

  function phenotype(time: number): string {
    const shown = phaseInOut(time, PHENOTYPE - 0.25, PHENOTYPE + 0.35)
    if (shown <= 0) return ''
    const titles: Bilingual[] = [
      { en: 'Social difficulties', ko: '사회적 어려움' },
      { en: 'Everyday living skills', ko: '일상생활 능력' },
    ]
    const groupNames: Bilingual[] = [
      { en: 'Autistic, no rare expansion', ko: '드문 확장이 없는 자폐인 자녀' },
      { en: 'Autistic, with a rare expansion', ko: '드문 확장이 있는 자폐인 자녀' },
    ]
    let out = ''
    GROUPS.forEach((n, g) => {
      const y = BASE[g]
      const color = g ? COLOR.pink : COLOR.soft
      const top = y - (g ? 66 : 92)
      out += area(boxes(14, top - 9, 6.6, 9, g ? 17 : 5), color) + label(g ? 134 : 55, top, groupNames[g], { color: g ? COLOR.pink : COLOR.ink })
      scores.forEach(({ left, right, groups }) => {
        const { points, mean: center } = groups[g]
        const start = PHENOTYPE + 0.6 + 1.5 * g
        const at = points.filter((_, i) => time >= start + (1.2 * i) / n).map(([x, level]): [number, number] => [x, y - 4 - level * BIN])
        out += line(`M${left} ${y}H${right}`, COLOR.dim) + dots(at, 2.3, color, g ? '' : 'opacity="0.8"')
        const marked = phase(time, start + 1.3, start + 1.7)
        out += fade(marked, line(`M${n1(center)} ${y + 5}V${y - 48}`, COLOR.ink, 2))
        if (g) {
          const usual = groups[0].mean
          out += fade(marked, line(`M${n1(usual)} ${y - 48}V${y + 5}`, COLOR.soft, 1, 'stroke-dasharray="2 3"') + line(arrow([usual, y + 10], [center, y + 10], 4), COLOR.ink, 1.4))
        }
      })
    })
    scores.forEach(({ left, right }, k) => {
      out += label(left, 22, titles[k], { color: COLOR.ink, extra: HALO, role: 'head' }) + label(right, 282, { en: 'Higher →', ko: '높음 →' }, { anchor: 'end', role: 'meta' })
    })
    return fade(shown, out + label(14, 282, { en: 'Line: average', ko: '세로선: 평균' }, { role: 'meta' }))
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') + people(time) + genome(time) + compare(time) + phenotype(time),
    caption(time) {
      if (time < ADD - 0.3) return { en: 'DNA letters: at this place CAG is repeated', ko: 'DNA 글자: CAG가 되풀이되는 자리' }
      if (time < ZOOM + 0.6) return { en: 'Expansion: extra CAGs make the DNA longer', ko: '반복서열 확장: CAG가 더해져 길어지는 DNA' }
      if (time < GATHER) return { en: 'One place in the genome: repeat numbers differ between people', ko: '유전체의 한 자리: 사람마다 다른 반복 횟수' }
      if (time < COMPARE) return { en: 'Many places searched for repeats far longer than in other people', ko: '여러 자리에서 찾는 유난히 긴 반복서열' }
      if (time < LAYER) return { en: 'Rare expansions in genes: slightly more in autistic children', ko: '유전자 안의 드문 확장: 자폐인 자녀에게 조금 더 많음' }
      if (time < PHENOTYPE) return { en: 'Genes active early in upper-layer neurons: a clearer difference', ko: '발달 초기 위쪽 층 신경세포에서 활발한 유전자: 더 뚜렷한 차이' }
      return { en: 'Rare expansion in a DNA switch: different averages, large overlap', ko: 'DNA 스위치의 드문 확장: 평균은 다르지만 많이 겹치는 점수' }
    },
  }
}
