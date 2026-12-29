/**
 * The de novo risk score and the promoter, after An et al. (2018), Science.
 *
 * 1. Synthetic families have new variants in groups inside genes, in promoters and in other DNA
 *    outside genes. A Lasso regression on the first families gives points to the groups that are
 *    more frequent in autistic children than in their siblings. Only some groups in genes and
 *    promoters are drawn with an excess, so points given to other groups come from chance. The
 *    excess is larger than in the paper so that few families are enough.
 * 2. The points are added up for every child in new families, and the averages of the two sets of
 *    children are compared with 95% intervals, for the same parts of the score as Fig. 2A. As in
 *    the paper, the part without promoters shows no clear difference: a draw of families in which
 *    chance alone makes one is replaced.
 * 3. Variants are placed along the 2,000 letters before a gene. Their expected numbers are the
 *    counts of the paper: 3,458 and 3,329 in all promoters, and the four distances of Fig. 4, A
 *    and B, for conserved sites and for transcription factor binding sites. The curves are the
 *    ratio in a sliding window over many such studies together, spread evenly within each distance,
 *    and the dots are one study.
 *    A curve is solid where the 95% interval for one study stays above an equal number.
 *
 * The letters of the animals are made up, and every family is simulated.
 */
import {
  COLOR, HALO, area, arrow, box, clamp, dots, easeOutBack, label, line, mean, mix, n1, phase, phaseInOut, phaseOut,
  placeMotif, range, shuffle, type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_CHICKEN, MOTIF_MOUSE_SIDE, MOTIF_PERSON_BUST, MOTIF_PRIMATE } from './motifs/common'
import { MOTIF_TF_DIMER } from './motifs/cells'

const DEFS = MOTIF_PERSON_BUST + MOTIF_PRIMATE + MOTIF_MOUSE_SIDE + MOTIF_CHICKEN + MOTIF_TF_DIMER

/** Groups of variants: their number, how many have an excess, and its size. */
const PARTS: Array<{ groups: number; excess: number[]; name: Bilingual }> = [
  { groups: 6, excess: [2.3, 2, 1.8], name: { en: 'In genes', ko: '유전자 안' } },
  { groups: 6, excess: [2, 1.8], name: { en: 'Promoters', ko: '프로모터' } },
  { groups: 11, excess: [], name: { en: 'Other DNA', ko: '그 밖의 DNA' } },
]
const [GENES, PROMOTERS, OTHER] = [0, 1, 2]
const FIRST = 1600
const NEW = 2600
/** New variants of one group per sibling, and the penalty of the regression. */
const RATE = 0.05
const PENALTY = 0.007
/** Variants of the first families per dot. */
const PER_DOT = 14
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
/** The strongest part of the promoter in the paper. */
const FAR = 750

const LETTERS = 'ACGT'
const PARENT = { left: 96, step: 15.4, y: [170, 198, 226], n: 24, at: 9 }
const MAP = { y: 62, promoter: [150, 318], gene: [318, 436] }
const COLUMNS = { left: 23, step: 18.4, gap: 16, base: 122, dot: 4.9, points: 226 }
const TEST = { zero: 262, right: 462, y: [82, 134, 190, 238] }
const ANIMAL = { left: 96, step: 16.8, y: [122, 152, 182, 212], n: 22, same: [7, 15], at: 10 }
const PLOT = { left: 14, right: 388, base: 154, unit: 108, top: 34, floor: 182 }
const BANDS = [198, 218]
const DNA = 250

/** Start times in seconds. */
const CHANGE = 2
const LEARN = 5.4
const POINTS = 8
const CHILD = 10.4
const TESTING = 14.2
const SPLIT = 17
const ANIMALS = 21.6
const BIND = 24
const CURVE = 27
const SITES = 29
const BOUND = 31
const END = 34.6

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`
const during = (time: number, from: number, to: number) =>
  (from ? phaseInOut(time, from - 0.25, from + 0.35) : 1) * (1 - phaseInOut(time, to - 0.45, to + 0.15))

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
  const child = [...pick(GENES, true, 1), ...pick(PROMOTERS, false, 1), ...pick(PROMOTERS, true, 1), ...pick(OTHER, false, 2)].sort((a, b) => a - b)
  const total = child.reduce((s, i) => s + points[i], 0)

  // Average scores in new families, in units of the standard deviation.
  let tested = range(NEW).map(family)
  const compare = (parts: number[]) => {
    const score = (counts: number[]) => counts.reduce((s, v, i) => (parts.includes(groups[i].part) ? s + v * points[i] : s), 0)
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
    { name: { en: 'Promoters only', ko: '프로모터만' }, indent: 1, ...compare([PROMOTERS]) },
    { name: { en: 'Without promoters', ko: '프로모터를 뺀 나머지' }, indent: 1, ...compare([OTHER]) },
  ]

  const scale = (TEST.right - TEST.zero) / Math.max(...tests.map(({ gap, error }) => gap + error))

  // Letters of a family and of four animals.
  const letter = () => LETTERS[Math.floor(4 * random())]
  const other = (base: string) => LETTERS[(LETTERS.indexOf(base) + 1 + Math.floor(3 * random())) % 4]
  const inherited = range(PARENT.n).map(letter)
  const changed = other(inherited[PARENT.at])
  const human = range(ANIMAL.n).map(letter)
  const conserved = (i: number) => i >= ANIMAL.same[0] && i < ANIMAL.same[1]
  const animals = [human, ...range(3).map((k) => human.map((base) => (random() < 0.35 + 0.12 * k ? other(base) : base)))].map((row) =>
    row.map((base, i) => (conserved(i) ? human[i] : base))
  )
  // Every other column differs in at least one animal.
  range(ANIMAL.n).forEach((i) => {
    if (!conserved(i) && animals.every((row) => row[i] === human[i])) animals[1 + Math.floor(3 * random())][i] = other(human[i])
  })
  const broken = other(human[ANIMAL.at])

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
      const x = X(PROMOTER * (1 - i / 75))
      const at = clamp(PROMOTER * (1 - i / 75), EDGES[0], PROMOTER - EDGES[1])
      const kernel = counts[0].map((_, b) => Math.exp(-0.5 * (((b + 0.5) * BIN - at) / WINDOW) ** 2))
      const near = counts.map((c) => c.reduce((s, v, b) => s + v * kernel[b], 0))
      const square = counts.map((c) => c.reduce((s, v, b) => s + v * kernel[b] ** 2, 0))
      const spread = 1.96 * Math.sqrt(STUDIES * square.reduce((s, v, k) => s + v / near[k] ** 2, 0))
      return { x, y: Y(near[0] / near[1]), clear: Math.log(near[0] / near[1]) > spread }
    })
  })
  const one = (values: number[]) =>
    [...values].sort((a, b) => a - b).filter((_, i) => i % STUDIES === STUDIES >> 1).map((v): [number, number] => [X(v), 12 * random()])
  const shown = sites.map((s, k) => ({
    rest: one(s.rest).map(([a, b]): [number, number] => [a, BANDS[k] - 6 + b]),
    bound: one(s.bound).map(([a, b]): [number, number] => [a, BANDS[k] - 6 + b]),
  }))

  const person = (px: number, y: number, color: string) =>
    placeMotif('m-person-bust', px, y, 0.08, { color })
  const base = (px: number, y: number, text: string, color: string) =>
    label(px, y, text, { anchor: 'middle', color, extra: 'style="font-size:15px"' })
  /** The bent arrow that marks where a gene starts. */
  const start = (px: number, y: number) => line(`M${px} ${y}v-15` + arrow([px, y - 15], [px + 17, y - 15], 5), COLOR.ink, 1.5)

  function family3(time: number): string {
    const seen = during(time, 0, LEARN)
    if (seen <= 0) return ''
    const at = PARENT.left + (PARENT.at + 0.5) * PARENT.step
    const from = MAP.promoter[0] + 74
    const zoom = phaseOut(time, 0.5, 1.1)
    const flip = phaseOut(time, CHANGE, CHANGE + 0.5)
    const oldOp = Math.max(0, 1 - flip * 2.2)
    const newOp = Math.max(0, (flip - 0.45) * 1.9)
    const names: Bilingual[] = [{ en: 'Mother', ko: '어머니' }, { en: 'Father', ko: '아버지' }, { en: 'Child', ko: '자녀' }]
    const right = PARENT.left + PARENT.n * PARENT.step
    const letters = names
      .map((name, k) => {
        const y = PARENT.y[k]
        return (
          label(14, y, name, { color: COLOR.ink, role: 'head' }) +
          inherited
            .map((b, i) => {
              const px = PARENT.left + (i + 0.5) * PARENT.step
              if (k < 2 || i !== PARENT.at) return base(px, y, b, i === PARENT.at ? COLOR.ink : COLOR.soft)
              return fade(oldOp, base(px, y, b, COLOR.ink)) + fade(newOp, area(box(px - 7.5, y - 14, 15, 19), COLOR.pink, 'fill-opacity="0.25"') + base(px, y, changed, COLOR.pink))
            })
            .join('')
        )
      })
      .join('')
    return fade(
      seen,
      line(`M14 ${MAP.y}H466`, COLOR.dim, 2) +
        area(box(MAP.promoter[0], MAP.y - 7, MAP.promoter[1] - MAP.promoter[0], 14), COLOR.pink, 'fill-opacity="0.45"') +
        area(box(MAP.gene[0], MAP.y - 7, MAP.gene[1] - MAP.gene[0], 14), COLOR.soft) +
        start(MAP.gene[0], MAP.y - 8) +
        label((MAP.promoter[0] + MAP.promoter[1]) / 2, MAP.y - 17, { en: 'Promoter', ko: '프로모터' }, { anchor: 'middle', color: COLOR.pink, role: 'head' }) +
        label((MAP.gene[0] + MAP.gene[1]) / 2 + 8, MAP.y - 17, { en: 'Gene', ko: '유전자' }, { anchor: 'middle', color: COLOR.ink, role: 'head' }) +
        fade(
          zoom,
          area(`M${from - 3} ${MAP.y + 8}h6L${n1(right)} ${PARENT.y[0] - 22}H${PARENT.left}z`, COLOR.ink, 'fill-opacity="0.07"') +
            letters +
            fade(flip, label(at, PARENT.y[2] + 30, { en: 'New variant: in neither parent', ko: '새로 생긴 변이: 부모에게 없던 글자' }, { anchor: 'middle', color: COLOR.pink }))
        )
    )
  }

  function learn(time: number): string {
    const seen = during(time, LEARN, TESTING)
    if (seen <= 0) return ''
    const filled = clamp((time - LEARN - 0.4) / 1.8)
    const chosen = phase(time, POINTS, POINTS + 0.8)
    const single = phase(time, CHILD, CHILD + 0.5)
    const { base: mid, dot } = COLUMNS
    const [win, rest]: Array<Array<[number, number]>> = [[], []]
    const [down, downRest]: Array<Array<[number, number]>> = [[], []]
    let blocks = ''
    let out = ''
    groups.forEach((_, i) => {
      const kept = points[i] > 0
      range(Math.round(filled * stacks[i][0])).forEach((j) => (kept ? win : rest).push([x[i], mid - 5 - j * dot]))
      range(Math.round(filled * stacks[i][1])).forEach((j) => (kept ? down : downRest).push([x[i], mid + 5 + j * dot]))
      if (kept) blocks += range(points[i]).map((j) => box(x[i] - 6, COLUMNS.points - 7 - j * 8, 12, 6.4)).join('')
    })
    const strength = 1 - 0.65 * chosen
    out += fade(
      1 - single,
      dots(win, 2, COLOR.pink) + dots(down, 2, COLOR.soft) +
        fade(strength, dots(rest, 2, COLOR.pink) + dots(downRest, 2, COLOR.soft)) +
        line(`M14 ${mid}H466`, COLOR.dim) +
        label(14, 24, { en: 'Autistic children', ko: '자폐인 자녀' }, { color: COLOR.pink }) +
        label(14, 187, { en: 'Siblings', ko: '형제자매' }, { extra: HALO }) +
        label(466, 24, { en: 'Each column: one group of variants', ko: '기둥 하나: 변이 묶음 하나' }, { anchor: 'end' })
    )
    out += fade(chosen, area(blocks, COLOR.ink))
    PARTS.forEach(({ name }, part) => {
      const own = x.filter((__, i) => groups[i].part === part)
      const [a, b] = [own[0] - 8, own[own.length - 1] + 8]
      out += line(`M${n1(a)} ${COLUMNS.points + 3}H${n1(b)}`, COLOR.soft) + label((a + b) / 2, COLUMNS.points + 21, name, { anchor: 'middle', color: COLOR.ink })
    })
    out += fade(chosen * (1 - single), label(466, 283, { en: '■ Points for groups that differ', ko: '■ 차이가 나는 묶음에 주는 점수' }, { anchor: 'end', color: COLOR.ink }))
    if (single > 0) {
      const lineY = 98
      const falling = phase(time, CHILD + 0.7, CHILD + 1.4)
      const added = phase(time, CHILD + 1.6, CHILD + 2.1)
      const at = child.map((i): [number, number] => [x[i], mix(lineY, COLUMNS.points - 14 - 8 * points[i], falling)])
      const lit = child.map((i) => range(points[i]).map((j) => box(x[i] - 6, COLUMNS.points - 7 - j * 8, 12, 6.4)).join('')).join('')
      out += fade(
        single,
        person(22, 70, COLOR.pink) +
          label(37, 74, { en: 'New variants of one child', ko: '한 자녀에게 새로 생긴 변이' }, { color: COLOR.ink }) +
          line(`M14 ${lineY}H466`, COLOR.dim, 1.5) +
          dots(at, 3.8, COLOR.pink) +
          fade(added, area(lit, COLOR.pink) + label(466, 283, { en: `Risk score of this child: ${total} points`, ko: `이 자녀의 위험 점수: ${total}점` }, { anchor: 'end', color: COLOR.pink }))
      )
    }
    return fade(seen, out)
  }

  function test(time: number): string {
    const seen = during(time, TESTING, ANIMALS)
    if (seen <= 0) return ''
    let out =
      line(`M${TEST.zero} 44V258`, COLOR.soft, 1.2, 'stroke-dasharray="3 4"') +
      label(TEST.zero, 32, { en: 'Siblings', ko: '형제자매' }, { anchor: 'middle' }) +
      label(466, 32, { en: 'Autistic children', ko: '자폐인 자녀' }, { anchor: 'end', color: COLOR.pink }) +
      line(arrow([TEST.zero, 280], [466, 280], 5), COLOR.soft, 1) +
      label(TEST.zero - 10, 284, { en: 'Average risk score', ko: '평균 위험 점수' }, { anchor: 'end' }) +
      fade(phase(time, SPLIT, SPLIT + 0.4), line(`M22 ${TEST.y[1] + 10}V${TEST.y[3] - 4}H34M22 ${TEST.y[2] - 4}H34`, COLOR.dim, 1.2))
    tests.forEach(({ name, indent, gap, error, clear }, k) => {
      const from = k < 2 ? TESTING + 0.5 + 0.9 * k : SPLIT + 0.3 + 1 * (k - 2)
      const grown = phase(time, from + 0.2, from + 0.9)
      const px = TEST.zero + scale * gap * grown
      const y = TEST.y[k]
      const color = clear ? COLOR.pink : COLOR.soft
      const reach = scale * error * grown
      out += fade(
        phase(time, from, from + 0.4),
        label(14 + 26 * indent, y, name, { color: COLOR.ink }) +
          dots([[TEST.zero, y - 4]], 4.5, COLOR.soft) +
          line(`M${TEST.zero} ${y - 4}H${n1(px)}`, color, 1.6) +
          line(`M${n1(px - reach)} ${y - 4}H${n1(px + reach)}M${n1(px - reach)} ${y - 9}v10M${n1(px + reach)} ${y - 9}v10`, color, 1.6) +
          dots([[px, y - 4]], 6, color) +
          (clear ? '' : fade(phase(time, from + 0.9, from + 1.3), label(TEST.zero + 56, y, { en: 'No clear difference', ko: '뚜렷한 차이 없음' })))
      )
    })
    return fade(seen, out)
  }

  function species(time: number): string {
    const seen = during(time, ANIMALS, CURVE)
    if (seen <= 0) return ''
    const entries: Array<{ name: Bilingual; id: string; scale: number; dy: number }> = [
      { name: { en: 'Human', ko: '사람' }, id: 'm-person-bust', scale: 0.082, dy: -4 },
      { name: { en: 'Primate', ko: '영장류' }, id: 'm-primate', scale: 0.09, dy: -4 },
      { name: { en: 'Mouse', ko: '생쥐' }, id: 'm-mouse-side', scale: 0.024, dy: -4 },
      { name: { en: 'Chicken', ko: '닭' }, id: 'm-chicken', scale: 0.098, dy: -5 },
    ]
    const px = (i: number) => ANIMAL.left + (i + 0.5) * ANIMAL.step
    const marked = phaseOut(time, ANIMALS + 0.8, ANIMALS + 1.3)
    const rawBind = clamp((time - BIND) / 0.65)
    const bind = phaseOut(time, BIND, BIND + 0.65)
    const snap = rawBind > 0 ? easeOutBack(rawBind, 0.9) : 0
    const hit = phaseOut(time, BIND + 1, BIND + 1.4)
    const oldOp = Math.max(0, 1 - hit * 2.2)
    const newOp = Math.max(0, (hit - 0.45) * 1.9)
    const [a, b] = [px(ANIMAL.same[0]) - ANIMAL.step / 2, px(ANIMAL.same[1]) - ANIMAL.step / 2]
    const mid = (a + b) / 2
    return fade(
      seen,
      fade(marked, area(box(a, ANIMAL.y[0] - 18, b - a, ANIMAL.y[3] - ANIMAL.y[0] + 28), COLOR.ink, 'fill-opacity="0.13"')) +
        animals
          .map((row, k) => {
            const y = ANIMAL.y[k]
            const e = entries[k]
            return (
              placeMotif(e.id, 22, y + e.dy, e.scale, { color: k === 0 ? COLOR.ink : COLOR.soft }) +
              label(38, y, e.name, { color: COLOR.ink }) +
              row
                .map((text, i) => {
                  const color = conserved(i) ? COLOR.ink : text === human[i] ? COLOR.soft : COLOR.dim
                  if (k || i !== ANIMAL.at) return base(px(i), y, text, color)
                  return fade(oldOp, base(px(i), y, text, color)) + fade(newOp, area(box(px(i) - 8, y - 14, 16, 19), COLOR.pink, 'fill-opacity="0.35"') + base(px(i), y, broken, COLOR.pink))
                })
                .join('')
            )
          })
          .join('') +
        fade(marked, label(mid, ANIMAL.y[3] + 34, { en: 'Conserved site: the same in all these animals', ko: '보존된 자리: 여러 동물에서 글자가 같은 곳' }, { anchor: 'middle', color: COLOR.ink })) +
        fade(
          bind,
          placeMotif('m-tf-dimer', mid, mix(46, 76, snap), 0.28, { color: COLOR.pink }) +
            label(mid + 30, mix(50, 80, snap), { en: 'Transcription factor', ko: '전사인자' }, { color: COLOR.ink, role: 'head' }) +
            label(mid, 26, { en: 'A protein that attaches here to control the gene', ko: '이 자리에 붙어 유전자를 조절하는 단백질' }, { anchor: 'middle', role: 'meta' })
        )
    )
  }

  function promoter(time: number): string {
    const seen = phaseInOut(time, CURVE - 0.25, CURVE + 0.35)
    if (seen <= 0) return ''
    const starts = [CURVE + 0.5, SITES, BOUND]
    const colors = [COLOR.soft, COLOR.ink, COLOR.pink]
    const done = starts.map((from) => clamp((time - from) / 1.5))
    const drawn = (k: number) => curves[k].slice(0, Math.max(1, Math.ceil(done[k] * curves[k].length)))
    /** The parts of a curve with a clear difference, or the other parts. */
    const path = (k: number, clear: boolean) =>
      drawn(k)
        .slice(1)
        .map((p, i) => (p.clear === clear ? `M${n1(curves[k][i].x)} ${n1(curves[k][i].y)}L${n1(p.x)} ${n1(p.y)}` : ''))
        .join('')
    const [far, near] = [X(PROMOTER), X(FAR)]
    const moving = done.findIndex((v) => v > 0 && v < 1)
    const names: Bilingual[] = [
      { en: 'All promoter sites', ko: '프로모터 전체' },
      { en: 'Conserved sites', ko: '보존된 자리' },
      { en: 'Conserved, where transcription factors attach', ko: '보존된 자리 가운데 전사인자가 붙는 곳' },
    ]
    // Each label stays clear of the part of its curve above or below it.
    const above = (k: number) => Math.min(...curves[k].slice(0, 45).map((p) => p.y))
    const at = [PLOT.base + 16, above(1) - 7, above(2) - 9]
    let out =
      fade(phase(time, BOUND + 1.4, BOUND + 1.9), area(box(far, PLOT.top - 4, near - far, DNA + 6 - PLOT.top + 4), COLOR.ink, 'fill-opacity="0.08"')) +
      line(`M${PLOT.left} ${PLOT.base}H${PLOT.right}`, COLOR.soft, 1, 'stroke-dasharray="3 4"') +
      label(PLOT.right, PLOT.base + 16, { en: 'Same as siblings', ko: '형제자매와 같음' }, { anchor: 'end' }) +
      label(466, 20, { en: 'Dotted: no clear difference', ko: '점선: 뚜렷하지 않은 차이' }, { anchor: 'end' }) +
      label(PLOT.left, 20, { en: '↑ More in autistic children', ko: '↑ 자폐인 자녀에게 더 많음' }, { color: COLOR.ink }) +
      label(PLOT.right + 6, Y(2) + 4, { en: '2 times', ko: '2배' }) +
      line(`M${PLOT.left} ${n1(Y(2))}H${PLOT.right}`, COLOR.faint)
    const lit = phase(time, BOUND, BOUND + 0.5)
    shown.forEach((s, k) => {
      const color = k ? COLOR.soft : COLOR.pink
      out +=
        fade(1 - lit, dots(s.rest, 1.3, color)) +
        dots(s.bound, 1.3 + 0.9 * lit, color) +
        label(PLOT.right + 6, BANDS[k] + 4, k ? { en: 'Siblings', ko: '형제자매' } : { en: 'Autistic', ko: '자폐인 자녀' }, { color })
    })
    curves.forEach((_, k) => {
      if (done[k] <= 0) return
      const width = k === 2 ? 3.2 : 2
      out +=
        line(path(k, true), colors[k], width) +
        line(path(k, false), colors[k], width, 'stroke-dasharray="0.1 6"') +
        fade(phase(time, starts[k], starts[k] + 0.4), label(PLOT.left + 4, at[k], names[k], { color: colors[k], extra: HALO }))
    })
    if (moving >= 0) {
      const px = mix(PLOT.left, PLOT.right, done[moving])
      out += area(box(Math.max(PLOT.left, px - 18), PLOT.top, Math.min(36, PLOT.right - px + 18), DNA - PLOT.top), COLOR.ink, 'fill-opacity="0.12"')
    }
    out +=
      area(box(PLOT.left, DNA - 5, PLOT.right - PLOT.left, 10), COLOR.pink, 'fill-opacity="0.45"') +
      area(box(PLOT.right, DNA - 5, 78, 10), COLOR.soft) +
      label(PLOT.right + 39, DNA + 22, { en: 'Gene', ko: '유전자' }, { anchor: 'middle', color: COLOR.ink }) +
      label(PLOT.left, DNA + 22, { en: '2,000 letters before', ko: '2,000글자 앞' }) +
      label(near, DNA + 22, String(FAR), { anchor: 'middle' }) +
      label(PLOT.left, DNA + 42, { en: 'Each dot: one new variant', ko: '점 하나: 새로 생긴 변이 하나' }) +
      start(PLOT.right, DNA - 5)
    return fade(seen, out)
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') + family3(time) + learn(time) + test(time) + species(time) + promoter(time),
    caption(time) {
      if (time < LEARN) return { en: 'Promoter: the DNA just before a gene, where its reading starts', ko: '프로모터: 유전자 바로 앞에서 유전자 읽기를 시작하게 하는 DNA' }
      if (time < CHILD) return { en: 'First families: points for groups that differ', ko: '첫 번째 가족들: 차이가 나는 변이 묶음에 점수 주기' }
      if (time < TESTING) return { en: 'Risk score: the points of all new variants of a child', ko: '위험 점수: 한 자녀에게 새로 생긴 변이의 점수를 더한 값' }
      if (time < SPLIT) return { en: 'New families: higher scores in autistic children on average', ko: '새로운 가족들: 평균 점수는 자폐인 자녀가 더 높음' }
      if (time < ANIMALS) return { en: 'Outside genes, most of the signal comes from promoters', ko: '유전자 바깥의 신호는 대부분 프로모터에서 나옴' }
      if (time < CURVE) return { en: 'Which promoter sites? Look at those conserved in evolution', ko: '프로모터의 어느 자리일까: 진화에서 보존된 자리' }
      if (time < BOUND + 1.4) return { en: 'Autistic children and siblings compared along the promoter', ko: '프로모터를 따라가며 자폐인 자녀와 형제자매 비교' }
      return { en: 'Strongest at conserved promoter sites far from the gene start', ko: '유전자 시작점에서 먼 쪽의 보존된 자리에서 가장 뚜렷한 차이' }
    },
  }
}
