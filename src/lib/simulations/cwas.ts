/**
 * Category-wide association of rare variants outside genes, after CWAS-Plus (Kim et al., 2024).
 *
 * Synthetic new variants of autistic children and siblings are sorted into groups by two of the
 * features that CWAS-Plus combines: what the DNA at the variant does (columns) and which cell type
 * uses the gene nearby (rows). The names come from Fig. 3 of the paper. Each group is compared
 * between the children with a binomial test. As in the paper, no group passes the threshold for
 * all tests together, so the groups with P < 0.05 are counted instead, and the labels of the
 * children are shuffled many times to see how many such groups chance alone gives (burden shift
 * analysis). The excess is put into the rows of MGE-derived cells and astrocytes and, weaker, into
 * conserved DNA. Its size is not an estimate from the paper.
 */
import {
  COLOR, HALO, area, box, clamp, dots, label, line, mix, n1, phase, range, shuffle, type Bilingual, type Random, type Scene,
} from './core'
import { binomialP } from './noncoding'

const same = (name: string): Bilingual => ({ en: name, ko: name })
const site = (name: string): Bilingual => ({ en: `${name} binding site`, ko: `${name} 결합 부위` })
const FUNCTIONS: Array<{ name: Bilingual; long: Bilingual }> = [
  { name: same('Enhancer'), long: { en: 'Fetal brain enhancer', ko: '태아 뇌의 enhancer' } },
  { name: same('TBR1'), long: site('TBR1') },
  { name: same('BCL11A'), long: site('BCL11A') },
  { name: same('ARID1B'), long: site('ARID1B') },
  { name: same('TCF7L2'), long: site('TCF7L2') },
  { name: { en: 'Conserved', ko: '보존된 DNA' }, long: { en: 'Conserved DNA', ko: '진화에서 보존된 DNA' } },
]
const CELLS = ['MGE-derived', 'CGE-derived', 'Layer 2/3', 'Layer 4', 'Astrocyte', 'OL', 'Endothelial']
const [MGE, LAYER23, ASTROCYTE] = [0, 2, 4]
const [ENHANCER, TBR1, CONSERVED] = [0, 1, 5]
const GROUPS = CELLS.length * FUNCTIONS.length

/** Children in each of the two sets, variants, and the share of variants with each function. */
const CHILDREN = 400
const VARIANTS = 2100
const FUNCTION_SHARE = 0.36
const SHUFFLES = 300
/** Shuffles that are shown one by one, and the ones whose colours are drawn. */
const SLOW = 3
const DRAWN = 12

/** Letters of six children: top of each row and width of a letter. */
const LETTERS = 25
const ROW = { left: 120, y: [70, 100, 130, 198, 228, 258], step: 13.6 }
/** One variant and the gene nearby, above the groups. */
const STRIP = { left: 14, y: 54, gene: [392, 466] }
const SITE = 9
/** The groups below that variant, then over the whole picture, then above the chart. */
const GRID = { left: 108, right: 468, top: [139, 48, 37], row: [18.6, 32, 15] }
const WIDTH_OF = (GRID.right - GRID.left) / FUNCTIONS.length
const SLOTS = { columns: 10, step: 5.6, r: 2.4, apart: 5.5 }
const CHART = { left: 134, right: 464, top: 176, bottom: 262 }

/** Start times in seconds. */
const CHANGE = 0.9
const SORT = 5.8
const EXAMPLE = 2.6
const EXAMPLES = 3
const FLOOD = SORT + 0.8 + EXAMPLES * EXAMPLE
const COMPARE = FLOOD + 3.8
const COUNT = COMPARE + 2.6
const MOVE = COUNT + 2.6
const SHUFFLE = MOVE + 1.3
const EACH = 1.3
const FAST = SHUFFLE + SLOW * EACH
const REAL = FAST + 3.6
const END = REAL + 2.6

interface Compared { ratio: number; more: boolean; less: boolean }

/** Fewest variants of one side among n that give P < 0.05. */
const critical = (() => {
  const known = new Map<number, number>()
  return (n: number) => {
    let k = known.get(n)
    if (k === undefined) {
      k = Math.ceil(n / 2)
      while (k <= n && binomialP(k, n) >= 0.05) k++
      known.set(n, k)
    }
    return k
  }
})()

function simulate(random: Random) {
  // Children 0 to CHILDREN - 1 are autistic, the others are siblings.
  const variants = range(VARIANTS).map(() => {
    const cell = Math.floor(random() * CELLS.length)
    const functions = range(FUNCTIONS.length).filter(() => random() < FUNCTION_SHARE)
    const share = 0.5 + (cell === MGE || cell === ASTROCYTE ? 0.095 : 0) + (functions.includes(CONSERVED) ? 0.03 : 0)
    const child = Math.floor(random() * CHILDREN) + (random() < share ? 0 : CHILDREN)
    return { child, groups: functions.map((f) => cell * FUNCTIONS.length + f) }
  })
  const all = range(GROUPS).map(() => 0)
  for (const v of variants) for (const g of v.groups) all[g]++

  const count = (autistic: boolean[]) => {
    const cases = range(GROUPS).map(() => 0)
    for (const v of variants) if (autistic[v.child]) for (const g of v.groups) cases[g]++
    return cases
  }
  const compare = (cases: number[]): Compared[] =>
    cases.map((k, g) => ({ ratio: k / all[g] - 0.5, more: k >= critical(all[g]), less: all[g] - k >= critical(all[g]) }))
  const leaning = (groups: Compared[]) => groups.filter((g) => g.more).length

  const labels = range(2 * CHILDREN).map((i) => i < CHILDREN)
  const cases = count(labels)
  const real = compare(cases)
  const found = leaning(real)
  const rows = [MGE, ASTROCYTE].map((c) => leaning(real.slice(c * FUNCTIONS.length, (c + 1) * FUNCTIONS.length)))
  const fair =
    found >= 8 &&
    found <= 11 &&
    real.filter((g) => g.less).length <= 1 &&
    rows.every((n) => n >= 3) &&
    rows[0] + rows[1] >= found - 2 &&
    cases.every((k, g) => binomialP(k, all[g]) > 0.05 / GROUPS)
  if (!fair) return null

  const mixed = range(SHUFFLES).map(() => compare(count(shuffle(labels, random))))
  const numbers = mixed.map(leaning)
  if (numbers.filter((n) => n >= found).length > 1 || Math.max(...numbers) > found + 1) return null
  return { all, cases, real, found, mixed: mixed.slice(0, DRAWN), numbers }
}

export function create(random: Random): Scene {
  let sim = simulate(random)
  // Another set of children when chance hides the excess or makes a single group stand out.
  while (!sim) sim = simulate(random)
  const { all, cases, real, found, mixed, numbers } = sim

  const base = () => 'ACGT'[Math.floor(random() * 4)]
  const other = (letter: string) => shuffle('ACGT'.split('').filter((l) => l !== letter), random)[0]
  const sequence = range(LETTERS).map(base)

  // Three variants that are followed one by one. The first one is also the first row of letters.
  const examples = [
    { autistic: true, cell: MGE, fn: TBR1 },
    { autistic: false, cell: LAYER23, fn: ENHANCER },
    { autistic: true, cell: ASTROCYTE, fn: CONSERVED },
  ].map((e, i) => {
    const from = 3 + Math.floor(random() * 5)
    const at = from + 3 + Math.floor(random() * 3)
    const letters = i ? range(LETTERS).map(base) : sequence
    return { ...e, from, at, letters, changed: other(letters[at]) }
  })
  // Places of the six variants, at least two letters apart.
  const free = shuffle(range(12).map((k) => 1 + 2 * k), random).filter((p) => Math.abs(p - examples[0].at) > 1)
  const children = ROW.y.map((y, i) => {
    const at = i ? free[i] : examples[0].at
    return { y, at, autistic: i < 3, changed: i ? other(sequence[at]) : examples[0].changed }
  })

  // An eighth of the variants of every group, as dots in places that are filled in random order.
  const cellDots = range(GROUPS).map((g) => {
    const total = Math.min(2 * SLOTS.columns, Math.round(all[g] / 8))
    const pink = Math.round((total * cases[g]) / all[g])
    const order = shuffle(range(total), random)
    return range(total).map((k) => ({ autistic: k < pink, slot: order[k], sorted: k, start: random() }))
  })
  const icons = range(12).map((i) => i < 6)
  const iconSets = range(DRAWN).map(() => shuffle(icons, random))

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`
  const person = (x: number, y: number, color: string) =>
    `<g fill="${color}"><circle cx="${n1(x)}" cy="${n1(y - 5)}" r="3.8"/><path d="M${n1(x - 7.5)} ${n1(y + 7.5)}a7.500 7 0 0 1 15 0z"/></g>`
  const tone = (autistic: boolean) => (autistic ? COLOR.pink : COLOR.ink)

  /** A stretch of DNA with one changed letter; `change` runs from 0 to 1. */
  function dna(x: number, y: number, letters: string[], at: number, changed: string, autistic: boolean, change: number): string {
    const px = (i: number) => x + (i + 0.5) * ROW.step
    let out = line(`M${n1(x)} ${n1(y + 8)}h${n1(LETTERS * ROW.step)}`, COLOR.faint, 1.5)
    letters.forEach((letter, i) => {
      if (i !== at) out += label(px(i), y + 4, letter, { anchor: 'middle' })
    })
    out += fade(phase(change, 0.2, 1), area(box(px(at) - 7, y - 9.5, 14, 17.5), tone(autistic)))
    out += fade(1 - phase(change, 0, 0.5), label(px(at), y + 4, letters[at], { anchor: 'middle' }))
    return out + fade(phase(change, 0.5, 1), label(px(at), y + 4, changed, { anchor: 'middle', color: COLOR.bg }))
  }

  function stretch(time: number): string {
    const leave = phase(time, SORT - 0.7, SORT - 0.1)
    if (leave >= 1) return ''
    const set = (y: number, text: Bilingual, autistic: boolean) => label(14, y, text, { color: tone(autistic) })
    let out =
      label(14, 24, { en: 'The same stretch of DNA outside genes', ko: '유전자 바깥의 같은 DNA 구간' }) +
      set(53, { en: 'Autistic children', ko: '자폐인 자녀' }, true) +
      set(181, { en: 'Siblings', ko: '형제자매' }, false)
    children.forEach((c, i) => {
      const start = CHANGE + 0.55 * i
      out += person(98, c.y, tone(c.autistic))
      if (i) out += dna(ROW.left, c.y, sequence, c.at, c.changed, c.autistic, clamp((time - start) / 0.7))
    })
    return fade(1 - leave, out)
  }

  /** The variant that is being sorted: its DNA, what the DNA does, and the gene nearby. */
  function strip(time: number): string {
    const move = phase(time, SORT - 0.7, SORT + 0.2)
    const first = examples[0]
    if (move < 1)
      return dna(
        mix(ROW.left, STRIP.left, move), mix(ROW.y[0], STRIP.y, move), first.letters, first.at, first.changed, true, clamp((time - CHANGE) / 0.7)
      )
    const i = Math.min(EXAMPLES - 1, Math.floor(Math.max(0, time - SORT - 0.4) / EXAMPLE))
    const e = examples[i]
    const own = time - SORT - 0.4 - i * EXAMPLE
    const gone = i === EXAMPLES - 1 ? 1 - phase(time, FLOOD - 0.1, FLOOD + 0.4) : 1 - phase(own, EXAMPLE - 0.3, EXAMPLE)
    const shown = i ? phase(own, 0, 0.3) : 1
    const [left, right] = STRIP.gene
    const from = STRIP.left + e.from * ROW.step
    const { y } = STRIP
    return fade(
      gone * shown,
      person(22, 21, tone(e.autistic)) +
        label(36, 25, e.autistic ? { en: 'Variant of an autistic child', ko: '자폐인 자녀의 변이' } : { en: 'Variant of a sibling', ko: '형제자매의 변이' }, {
          color: tone(e.autistic),
        }) +
        fade(
          phase(own, 0.3, 0.7),
          area(box(from, y - 13, SITE * ROW.step, 25), COLOR.faint) + label(from, y + 28, FUNCTIONS[e.fn].long, { color: COLOR.ink })
        ) +
        dna(STRIP.left, y, e.letters, e.at, e.changed, e.autistic, 1) +
        fade(
          phase(own, 0.8, 1.2),
          line(`M${STRIP.left + LETTERS * ROW.step + 5} ${y + 8}H${left}`, COLOR.dim, 1.5, 'stroke-dasharray="1 5"') +
            area(box(left, y - 4, right - left, 15), COLOR.soft) +
            label((left + right) / 2, y - 12, { en: 'Gene nearby', ko: '가까운 유전자' }, { anchor: 'middle' }) +
            label(right, y + 28, { en: `Used by ${CELLS[e.cell]} cells`, ko: `${CELLS[e.cell]} 세포가 쓰는 유전자` }, { anchor: 'end', color: COLOR.ink })
        )
    )
  }

  /** Top left corner of a group, and the height of a row. */
  function place(time: number) {
    const at = phase(time, FLOOD + 0.1, FLOOD + 0.9) + phase(time, MOVE, MOVE + 1)
    const between = ([a, b, c]: number[]) => (at < 1 ? mix(a, b, at) : mix(b, c, at - 1))
    const row = between(GRID.row)
    const top = between(GRID.top)
    return { row, top, x: (g: number) => GRID.left + (g % FUNCTIONS.length) * WIDTH_OF, y: (g: number) => top + Math.floor(g / FUNCTIONS.length) * row }
  }

  function names(time: number): string {
    const { row, top } = place(time)
    // The row and the column of the variant that is being sorted.
    const own = time - SORT - 0.4
    const i = Math.floor(own / EXAMPLE)
    const lit = (from: number) => (i >= 0 && i < EXAMPLES ? phase(own - i * EXAMPLE, from, from + 0.3) * (1 - phase(own - i * EXAMPLE, EXAMPLE - 0.3, EXAMPLE)) : 0)
    const color = (on: boolean) => (on ? COLOR.ink : COLOR.soft)
    return (
      label(8, top - 23, { en: 'Cells using the gene', ko: '유전자를 쓰는 세포' }, { color: COLOR.dim }) +
      label(GRID.right, top - 23, { en: 'What the DNA there does', ko: '변이가 있는 DNA의 기능' }, { anchor: 'end', color: COLOR.dim }) +
      FUNCTIONS.map((f, c) => {
        // The last name is set to the right, so that it keeps clear of its neighbour on a phone.
        const end = c === FUNCTIONS.length - 1
        return label(end ? GRID.right + 9 : GRID.left + (c + 0.5) * WIDTH_OF, top - 6, f.name, {
          anchor: end ? 'end' : 'middle',
          color: color(lit(0.4) > 0.5 && examples[i].fn === c),
        })
      }).join('') +
      CELLS.map((name, r) => label(GRID.left - 6, top + (r + 0.5) * row + 4, name, { anchor: 'end', color: color(lit(0.9) > 0.5 && examples[i].cell === r) })).join('')
    )
  }

  /** The colours of all groups: vivid pink when P < 0.05, otherwise pale by the difference. */
  function colours(time: number, groups: Compared[]): string {
    const { row, x, y } = place(time)
    const cell = (g: number) => box(x(g) + 1, y(g) + 1, WIDTH_OF - 2, row - 2)
    return groups
      .map((v, g) => {
        const color = v.ratio > 0 ? COLOR.pink : COLOR.soft
        return area(cell(g), color, `opacity="${v.more ? 1 : v.less ? 0.75 : clamp(Math.abs(v.ratio) * 3.2, 0.03, 0.27).toFixed(2)}"`)
      })
      .join('')
  }

  function grid(time: number): string {
    const seen = phase(time, SORT - 0.2, SORT + 0.4)
    if (seen <= 0) return ''
    const { row, x, y } = place(time)
    let out = names(time)
    out += area(range(GROUPS).map((g) => box(x(g) + 1, y(g) + 1, WIDTH_OF - 2, row - 2)).join(''), COLOR.faint, 'opacity="0.55"')

    const paint = phase(time, COMPARE + 1.1, COMPARE + 1.9)
    if (paint < 1) {
      const gather = phase(time, COMPARE, COMPARE + 0.9)
      const spots: Array<Array<[number, number]>> = [[], []]
      const spot = (g: number, k: number): [number, number] => [
        x(g) + WIDTH_OF / 2 + (Math.floor(k / 2) - (Math.ceil(cellDots[g].length / 2) - 1) / 2) * SLOTS.step,
        y(g) + row / 2 + (k % 2 ? SLOTS.apart : -SLOTS.apart),
      ]
      cellDots.forEach((list, g) =>
        list.forEach((d) => {
          const start = FLOOD + 0.8 + 2.2 * d.start
          if (time < start) return
          const [a, b] = [spot(g, d.slot), spot(g, d.sorted)]
          const drop = phase(time, start, start + 0.25)
          spots[d.autistic ? 0 : 1].push([mix(a[0], b[0], gather), mix(a[1] - 7 * (1 - drop), b[1], gather)])
        })
      )
      // The variants that are followed one by one fall from their letter.
      examples.forEach((e, i) => {
        const start = SORT + 0.4 + i * EXAMPLE + 1.4
        if (time < start || time > FLOOD + 1.2) return
        const g = e.cell * FUNCTIONS.length + e.fn
        const fall = phase(time, start, start + 0.8)
        const ring = 1 - phase(time, start + 0.9, start + 1.4)
        out += fade(fall * ring, line(box(x(g) + 1, y(g) + 1, WIDTH_OF - 2, row - 2), tone(e.autistic), 1.5))
        const at: [number, number] = [mix(STRIP.left + (e.at + 0.5) * ROW.step, x(g) + WIDTH_OF / 2, fall), mix(STRIP.y, y(g) + row / 2, fall)]
        out += fade(1 - phase(time, FLOOD + 0.6, FLOOD + 1.1), dots([at], mix(5, 3.4, fall), tone(e.autistic)))
      })
      out += fade(1 - paint, dots(spots[0], SLOTS.r, COLOR.pink) + dots(spots[1], SLOTS.r, COLOR.ink))
    }

    if (time < SHUFFLE || time >= REAL + 0.5) out += fade(paint, colours(time, real))
    else {
      const { from, to, part } = turn(time)
      out += fade(1 - part, colours(time, from)) + fade(part, colours(time, to))
    }
    return fade(seen, out)
  }

  /** The two sets of colours between which the picture is at a moment of the shuffling. */
  function turn(time: number) {
    if (time >= REAL) return { from: mixed[DRAWN - 1], to: real, part: phase(time, REAL, REAL + 0.5), index: -1 }
    const slow = time < FAST
    const pace = slow ? EACH : (REAL - FAST) / (DRAWN - SLOW)
    const step = slow ? (time - SHUFFLE) / EACH : SLOW + (time - FAST) / pace
    const index = Math.min(DRAWN - 1, Math.floor(step))
    return { from: index ? mixed[index - 1] : real, to: mixed[index], part: phase((step - index) * pace, 0, 0.35), index }
  }

  function key(time: number): string {
    const one = (at: number, color: string, text: Bilingual) => area(box(at, 283, 10, 10), color) + label(at + 16, 292, text)
    return fade(
      phase(time, FLOOD, FLOOD + 0.5) * (1 - phase(time, MOVE - 0.2, MOVE + 0.3)),
      fade(
        1 - phase(time, COMPARE + 0.9, COMPARE + 1.3),
        dots([[114, 288]], 3, COLOR.pink) + label(124, 292, { en: 'Autistic children', ko: '자폐인 자녀의 변이' }) +
          dots([[304, 288]], 3, COLOR.ink) + label(314, 292, { en: 'Siblings', ko: '형제자매의 변이' })
      ) +
        fade(
          phase(time, COMPARE + 1.3, COMPARE + 1.9),
          one(110, COLOR.pink, { en: 'More in autistic children', ko: '자폐인 자녀에게 더 많음' }) + one(334, COLOR.soft, { en: 'More in siblings', ko: '형제자매에게 더 많음' })
        )
    )
  }

  const last = Math.max(found, ...numbers) + 1
  const bin = (CHART.right - CHART.left) / (last + 1)
  const X = (n: number) => CHART.left + (n + 0.5) * bin

  function chart(time: number): string {
    const seen = phase(time, MOVE + 0.6, MOVE + 1.2)
    if (seen <= 0) return ''
    const { bottom, top, left, right } = CHART
    const done =
      time < FAST ? range(SLOW).filter((i) => time >= SHUFFLE + i * EACH + 1.15).length : Math.round(mix(SLOW, SHUFFLES, clamp((time - FAST) / (REAL - 0.4 - FAST))))
    const heap = range(last + 1).map(() => 0)
    for (const n of numbers.slice(0, done)) heap[n]++
    const unit = Math.min(8, (bottom - top) / Math.max(1, ...heap))
    let out =
      line(`M${left} ${bottom + 0.5}H${right}`, COLOR.dim) +
      range(last + 1).map((n) => label(X(n), bottom + 14, String(n), { anchor: 'middle', color: COLOR.dim })).join('') +
      label((left + right) / 2, 294, { en: 'Groups leaning strongly toward autistic children', ko: '자폐인 자녀 쪽으로 크게 기운 묶음의 수' }, { anchor: 'middle' }) +
      area(heap.map((h, n) => (h ? box(X(n) - bin / 2 + 1.5, bottom - h * unit, bin - 3, h * unit) : '')).join(''), COLOR.soft)

    // One shuffle at a time: its number of groups drops onto the axis.
    range(SLOW).forEach((i) => {
      const own = time - SHUFFLE - i * EACH
      if (own < 0.5 || own >= 1.15) return
      const n = numbers[i]
      out += area(box(X(n) - bin / 2 + 1.5, mix(150, bottom - (heap[n] + 1) * unit, phase(own, 0.6, 1.15)), bin - 3, 8), COLOR.soft)
    })
    out += fade(
      phase(time, FAST + 0.4, FAST + 0.9),
      label(X(2) - bin / 2 + 4, 206, { en: `${SHUFFLES} shuffles`, ko: `${SHUFFLES}번 섞은 결과` }, { extra: HALO })
    )

    const { index } = time >= SHUFFLE ? turn(time) : { index: -1 }
    const shuffled = index >= 0
    const set = shuffled ? iconSets[index] : icons
    const two = (a: Bilingual, b: Bilingual) => label(8, 180, a, { color: COLOR.ink }) + label(8, 196, b, { color: COLOR.ink })
    out += shuffled
      ? two({ en: 'Who is autistic,', ko: '자폐 여부를' }, { en: 'shuffled', ko: '무작위로 섞음' })
      : two({ en: 'Who is autistic,', ko: '자폐 여부를' }, { en: 'not shuffled', ko: '섞지 않음' })
    out += set.map((autistic, i) => person(17 + (i % 6) * 17, 219 + Math.floor(i / 6) * 22, tone(autistic))).join('')

    const rise = phase(time, REAL + 0.3, REAL + 1)
    if (rise > 0)
      out +=
        line(`M${n1(X(found))} ${bottom}V${n1(mix(bottom, top + 6, rise))}`, COLOR.pink, 3) +
        fade(phase(time, REAL + 0.8, REAL + 1.3), label(X(found) + bin, top - 4, { en: `Not shuffled: ${found}`, ko: `섞지 않았을 때 ${found}개` }, { anchor: 'end', color: COLOR.pink }))
    return fade(seen, out)
  }

  return {
    seconds: END,
    draw: (time) => stretch(time) + (time < FLOOD + 0.5 ? strip(time) : '') + grid(time) + key(time) + chart(time),
    caption(time) {
      if (time < SORT - 0.4) return { en: 'New DNA variants, in a different place in each child', ko: '아이마다 다른 자리에 새로 생긴 유전변이' }
      if (time < COMPARE) return { en: 'Variants grouped by what the DNA does and by cell type', ko: 'DNA의 기능과 세포 종류에 따라 묶은 변이' }
      if (time < COUNT) return { en: 'Autistic children and siblings compared in every group', ko: '묶음마다 비교한 자폐인 자녀와 형제자매의 변이' }
      if (time < MOVE)
        return { en: 'No group is clear proof alone, so strong leans are counted', ko: '묶음 하나로는 확실하지 않아 크게 기운 묶음의 수를 세는 단계' }
      if (time < REAL) return { en: 'Shuffling shows how many groups lean strongly by chance', ko: '자폐 여부를 섞어서 알아본 우연히 크게 기우는 묶음의 수' }
      return { en: 'More groups lean toward autistic children than by chance', ko: '자폐인 자녀에게 변이가 더 많은 묶음이 우연히 생기는 수보다 많음' }
    },
  }
}
