/**
 * Genetic variants that add up, after the Korean Alzheimer's genome study (Kim et al., 2025).
 *
 * Synthetic people carry APOE e4, a number of small variants and sometimes a large change.
 * Each adds to a liability together with a random part for everything else, and amyloid is a
 * sigmoid of that sum. The averages come from all simulated people. The dots are an evenly
 * spaced sample of each group. As in the paper, the other variants change the average little on
 * their own and more in people with e4, and the groups overlap widely, so that the picture
 * does not read as a test for one person. The amounts are not estimates from the paper.
 */
import {
  COLOR, HALO, area, box, clamp, label, line, mean, mix, n1, normal, phase, range, shuffle, type Bilingual, type Random,
  type Scene,
} from './core'
import { sigmoid } from './logistic'

const PEOPLE = 4000
const LOCI = 44
const SHOWN = 30
/** Share of people with e4, with a large change, and counted as having many small variants. */
const E4_SHARE = 0.4
const LARGE_SHARE = 0.12
const MANY_SHARE = 0.2

/** Liability: starting value, the added parts, and the spread of everything else. */
const BASE = -3.8
const E4 = 3.8
const OTHER = 1.2
const REST = 2.1

const GENOME = { left: 62, right: 462, person: 32, y: [66, 111, 156, 201], e4: 0.72 }
const PLOT = { top: 66, bottom: 232, x: [88, 198, 308, 418], r: 3.4, half: 40 }

/** Start times in seconds. */
const SCAN = 0.8
const SCANNED = 5.2
const CROWD = 6.6
const SORT = 8.8
const RISE = 12.2
const AVERAGE = 15.4
const APART = 18.2
const END = 20.6

const GROUPS: Bilingual[] = [
  { en: 'None', ko: '없음' },
  { en: 'Others only', ko: '다른 변이만' },
  { en: 'ε4 only', ko: 'ε4만' },
  { en: 'ε4 + others', ko: 'ε4 + 다른 변이' },
]

interface Person {
  small: number[]
  large: boolean
  group: number
  amyloid: number
}

function population(random: Random): Person[] {
  const drawn = range(PEOPLE).map(() => ({
    small: range(LOCI).filter(() => random() < 0.3),
    large: random() < LARGE_SHARE,
    e4: random() < E4_SHARE,
  }))
  const many = drawn.map((p) => p.small.length).sort((a, b) => b - a)[Math.floor(PEOPLE * MANY_SHARE)]
  return drawn.map(({ small, large, e4 }) => {
    const other = large || small.length > many
    const liability = BASE + (e4 ? E4 : 0) + (other ? OTHER : 0) + REST * normal(random)
    return { small, large, group: (e4 ? 2 : 0) + (other ? 1 : 0), amyloid: clamp(sigmoid(liability) + 0.03 * normal(random)) }
  })
}

/** Sideways places for dots at the given heights, so that they do not overlap. */
function swarm(heights: number[]): number[] {
  const placed: Array<[number, number]> = []
  return heights.map((y) => {
    const near = placed.filter((p) => Math.abs(p[1] - y) < 2 * PLOT.r + 0.6)
    const x = range(80)
      .map((k) => (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 1.5)
      .find((dx) => near.every((p) => Math.hypot(p[0] - dx, p[1] - y) >= 2 * PLOT.r + 0.6))
    placed.push([x ?? 0, y])
    return x ?? 0
  })
}

export function create(random: Random): Scene {
  const people = population(random)
  const groups = GROUPS.map((_, g) => people.filter((p) => p.group === g).sort((a, b) => a.amyloid - b.amyloid))
  const averages = groups.map((list) => mean(list.map((p) => p.amyloid)))
  const height = (amyloid: number) => mix(PLOT.bottom, PLOT.top, amyloid)

  // Four people whose genomes are read, one from each group.
  const fewest = (list: Person[]) => list.reduce((a, b) => (b.small.length < a.small.length ? b : a))
  const most = (list: Person[]) => list.reduce((a, b) => (b.small.length > a.small.length ? b : a))
  const readers = [
    fewest(groups[0].filter((p) => p.small.length > 6)),
    most(groups[1].filter((p) => !p.large)),
    fewest(groups[2].filter((p) => p.small.length > 6)),
    fewest(groups[3].filter((p) => p.large && p.small.length > 6)),
  ]
  // Variant places keep clear of e4 and of the large change.
  const largeAt = mix(0.2, 0.5, random())
  const free = (v: number) => Math.abs(v - GENOME.e4) > 0.025 && (v < largeAt - 0.015 || v > largeAt + 0.115)
  const places = range(LOCI).map((i) => (i + 0.2 + 0.6 * random()) / LOCI)
  const along = (v: number) => mix(GENOME.left, GENOME.right, v)

  // The sampled dots of each group, their place in the crowd, in a block and at their amyloid level.
  const order = shuffle(range(SHOWN * GROUPS.length), random)
  const dots = groups.flatMap((list, g) => {
    const sample = range(SHOWN).map((k) => list[Math.floor(((k + 0.5) / SHOWN) * list.length)])
    const heights = sample.map((p) => height(p.amyloid))
    const sideways = swarm(heights)
    const seats = shuffle(range(SHOWN), random)
    return heights.map((y, k) => {
      const spot = order[g * SHOWN + k]
      return {
        g,
        crowd: [96 + (spot % 15) * 20.5 + 5 * (random() - 0.5), 72 + Math.floor(spot / 15) * 20.5 + 5 * (random() - 0.5)],
        block: [PLOT.x[g] + ((seats[k] % 6) - 2.5) * 9.5, 128 + Math.floor(seats[k] / 6) * 9.5],
        level: [PLOT.x[g] + sideways[k], y],
        delay: random(),
      }
    })
  })
  // The person farthest from the average in the first and in the last group.
  const apart = [dots[SHOWN - 1], dots[3 * SHOWN]]

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

  /** A person: pink with e4, with a white ring for the other variants. */
  function person(x: number, y: number, r: number, e4: boolean, other: boolean): string {
    const ring = other ? `stroke="${COLOR.ink}" stroke-width="1.5"` : `stroke="${COLOR.bg}" stroke-width="0.8"`
    return `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" fill="${e4 ? COLOR.pink : COLOR.dim}" ${ring}/>`
  }

  const e4Mark = (x: number, y: number) => area(box(x - 3, y - 11, 6, 22), COLOR.pink)
  const smallMark = (x: number, y: number) => `M${n1(x)} ${n1(y - 5)}v10`
  const largeMark = (x: number, y: number, blocks: number) =>
    area(range(blocks).map((k) => box(x + 7.4 * k, y - 7, 5.6, 14)).join(''), COLOR.ink)

  function genomes(time: number): string {
    const head = phase(time, SCAN, SCANNED) * 1.02
    let out = label(GENOME.left, 34, { en: 'The genomes of four people', ko: '네 사람의 유전체' }, { color: COLOR.ink })
    readers.forEach((p, row) => {
      const y = GENOME.y[row]
      const e4 = p.group > 1
      const seen = places.filter((v, i) => v < head && p.small.includes(i) && (!e4 || Math.abs(v - GENOME.e4) > 0.025) && (!p.large || free(v)))
      const blocks = p.large ? clamp(Math.floor((head - largeAt) / 0.0185), 0, 6) : 0
      const other = p.large ? blocks === 6 : p.group === 1 && head > 0.9
      out +=
        line(`M${GENOME.left} ${y}H${GENOME.right}`, COLOR.faint, 5) +
        line(seen.map((v) => smallMark(along(v), y)).join(''), COLOR.soft, 1.6) +
        (blocks ? largeMark(along(largeAt), y, blocks) : '') +
        (e4 && head > GENOME.e4 ? e4Mark(along(GENOME.e4), y) : '') +
        person(GENOME.person, y, 8, e4 && head > GENOME.e4, other)
    })
    const beam = phase(time, SCAN - 0.4, SCAN) * (1 - phase(time, SCANNED, SCANNED + 0.3))
    out += fade(beam, line(`M${n1(along(Math.min(1, head)))} ${GENOME.y[0] - 18}V${GENOME.y[3] + 18}`, COLOR.ink, 1.2))
    const key = 258
    return (
      out +
      e4Mark(GENOME.left + 3, key - 4) +
      label(GENOME.left + 14, key, 'APOE ε4') +
      line([0, 5, 10].map((dx) => smallMark(178 + dx, key - 4)).join(''), COLOR.soft, 1.6) +
      label(196, key, { en: 'Small variants', ko: '작은 변이' }) +
      largeMark(322, key - 4, 3) +
      label(350, key, { en: 'Large change', ko: '큰 변이' })
    )
  }

  function crowd(time: number): string {
    const rise = phase(time, RISE - 0.3, RISE + 0.2)
    const plain = { anchor: 'middle' as const, color: COLOR.ink }
    let out = fade(
      rise,
      label(24, 38, { en: '↑ Amyloid in the brain', ko: '↑ 뇌에 쌓인 아밀로이드' }) +
        line(`M28 ${PLOT.top - 8}V${PLOT.bottom + 8}H470`, COLOR.dim)
    )
    for (const d of dots) {
      const shown = phase(time, CROWD + 0.7 * d.delay, CROWD + 0.7 * d.delay + 0.4)
      if (shown <= 0) continue
      const sorted = phase(time, SORT + 0.9 * d.delay, SORT + 0.9 * d.delay + 1.3)
      const up = phase(time, RISE + 0.7 * d.delay, RISE + 0.7 * d.delay + 1.5)
      const at = [0, 1].map((i) => mix(mix(d.crowd[i], d.block[i], sorted), d.level[i], up))
      out += person(at[0], at[1], PLOT.r * shown, d.g > 1, d.g % 2 === 1)
    }
    out += fade(
      phase(time, SORT + 0.2, SORT + 0.8),
      GROUPS.map((name, g) => label(PLOT.x[g], 257, name, plain)).join('') +
        label(24, 285, { en: 'Others: many small variants or a large change', ko: '다른 변이: 작은 변이가 많거나 큰 변이가 있음' })
    )
    const grown = PLOT.half * phase(time, AVERAGE, AVERAGE + 0.8)
    if (grown > 0) {
      const marks = averages.map((a, g) => `M${n1(PLOT.x[g] - grown)} ${n1(height(a))}h${n1(2 * grown)}`).join('')
      out +=
        line(marks, COLOR.bg, 6) +
        line(marks, COLOR.ink, 2.6) +
        fade(
          phase(time, AVERAGE, AVERAGE + 0.6),
          line('M356 34h20', COLOR.ink, 2.6) + label(384, 38, { en: 'Group average', ko: '그룹 평균' }, { extra: HALO })
        )
    }
    const ring = phase(time, APART, APART + 0.6)
    if (ring > 0)
      for (const d of apart)
        out += `<circle cx="${n1(d.level[0])}" cy="${n1(d.level[1])}" r="${n1(mix(16, 8, ring))}" fill="none" stroke="${COLOR.ink}" stroke-width="1.3" opacity="${ring.toFixed(2)}"/>`
    return out
  }

  return {
    seconds: END,
    draw: (time) =>
      fade(1 - phase(time, CROWD - 0.6, CROWD - 0.1), genomes(time)) + (time > CROWD ? crowd(time) : ''),
    caption(time) {
      if (time < CROWD) return { en: 'Reading whole genomes to find several kinds of variant', ko: '유전체 전체를 읽어 여러 종류의 변이를 찾는 과정' }
      if (time < RISE) return { en: 'People grouped by the variants they carry', ko: '가지고 있는 변이에 따라 나눈 사람들' }
      if (time < APART) return { en: 'In people with ε4, a higher average when other variants add up', ko: 'ε4가 있는 사람에게 다른 변이가 더해질 때 높아지는 평균' }
      return { en: 'Averages differ, but some people (circled) are far from theirs', ko: '평균은 다르지만 평균에서 먼 사람(동그라미)도 있음' }
    },
  }
}
