/**
 * Rare variants in two genes of the same person, after Lee et al. (2026), Genome Biology.
 *
 * 1. A child inherits a rare variant in TIAM2 from one parent and one in WDR19 from the other.
 *    For each pair in the paper, at least 60% of the cases in autistic people came from both
 *    parents in this way. The DNA letters are made up.
 * 2. Two simulated groups have the same number of carriers for each gene. In people without
 *    autism the two variants are dealt out independently. In autistic people, carriers of the
 *    first are more likely to get the second as well, which is the pattern of the paper.
 * 3. As in the paper, the number of people with both variants is compared with the number
 *    expected by chance: share with the first x share with the second x number of people.
 *
 * TIAM2 and WDR19 are one of the 162 pairs, and the one tested in cells. Carriers are far more
 * frequent here than in reality, so that single people can be drawn. Each group is the middle
 * one of many simulated groups, ordered by the number of people with both variants.
 */
import {
  COLOR, HALO, area, box, label, line, mix, n1, phase, range, shuffle, type Bilingual, type Random, type Scene,
} from './core'

const GENES = ['TIAM2', 'WDR19']
const PEOPLE = 72
const CARRIERS = 12
/** How much likelier a carrier of the first variant gets the second: autistic, not autistic. */
const TOGETHER = [12, 1]
const REPEATS = 301
const EXPECTED = (CARRIERS / PEOPLE) * (CARRIERS / PEOPLE) * PEOPLE

/** The two groups side by side. */
const PANEL = { x: [10, 252], width: 218 }
const GRID = { columns: 12, top: 25, dx: PANEL.width / 12, dy: 23, size: 1.3 }
const COUNT_Y = [180, 198]
/** Rows under the groups: people with both variants, then the number expected by chance. */
const ROW = { both: 208, chance: 236, from: 96, step: 15 }

/** The family: left edge and first line of the DNA of father, mother and child. */
const STEP = 11.5
const HOME = [
  { x: 14, y: 100 },
  { x: 324, y: 100 },
  { x: 169, y: 232 },
]
const CENTRE = 71
const LINE = 23
const BIG = 3.4

/** Start times in seconds. */
const PASS = 1.6
const MEET = 3.1
const MOVE = 5
const GROUPS = 5.2
const SINGLE = [7.6, 9.8]
const PAIR = 12.2
const LINED = 13.8
const CHANCE = 16
const NOTE = 18.2
const END = 20.4

interface Group {
  first: Set<number>
  second: Set<number>
  both: number[]
}

/** Deals out both variants; `weight` favours people who already carry the first one. */
function deal(weight: number, random: Random): Group {
  const first = new Set(shuffle(range(PEOPLE), random).slice(0, CARRIERS))
  const second = new Set<number>()
  while (second.size < CARRIERS) {
    const person = Math.floor(random() * PEOPLE)
    if (random() * weight < (first.has(person) ? weight : 1)) second.add(person)
  }
  return { first, second, both: [...first].filter((p) => second.has(p)).sort((a, b) => a - b) }
}

function typical(weight: number, random: Random): Group {
  const groups = range(REPEATS).map(() => deal(weight, random))
  return groups.sort((a, b) => a.both.length - b.both.length)[(REPEATS - 1) / 2]
}

/** Half of a person, or a whole one, 9 x 15 units at size 1. The top of the head is at (x, y). */
function person(x: number, y: number, size: number, side: 'left' | 'right' | 'whole'): string {
  const u = (v: number) => n1(v * size)
  const half = (s: 1 | -1) => {
    const turn = s > 0 ? 1 : 0
    return (
      `M${n1(x)} ${n1(y)}a${u(2.7)} ${u(2.7)} 0 0 ${turn} 0 ${u(5.4)}z` +
      `M${n1(x)} ${n1(y + 6.2 * size)}h${u(1.5 * s)}a${u(3)} ${u(3)} 0 0 ${turn} ${u(3 * s)} ${u(3)}v${u(5.8)}h${u(-4.5 * s)}z`
    )
  }
  if (side !== 'whole') return half(side === 'left' ? -1 : 1)
  return (
    `M${n1(x)} ${n1(y)}a${u(2.7)} ${u(2.7)} 0 0 1 0 ${u(5.4)}a${u(2.7)} ${u(2.7)} 0 0 1 0 ${u(-5.4)}z` +
    `M${n1(x - 1.5 * size)} ${n1(y + 6.2 * size)}h${u(3)}a${u(3)} ${u(3)} 0 0 1 ${u(3)} ${u(3)}v${u(5.8)}h${u(-9)}v${u(-5.8)}a${u(3)} ${u(3)} 0 0 1 ${u(3)} ${u(-3)}z`
  )
}

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

export function create(random: Random): Scene {
  const groups = TOGETHER.map((weight) => typical(weight, random))
  /** Order in which the carriers light up. */
  const orders = groups.map((g) => [shuffle([...g.first], random), shuffle([...g.second], random)])

  const spot = (group: number, p: number): [number, number] => [
    PANEL.x[group] + ((p % GRID.columns) + 0.5) * GRID.dx,
    GRID.top + Math.floor(p / GRID.columns) * GRID.dy,
  ]
  /** The child of the first part is one of the autistic people with both variants. */
  const child = groups[0].both[Math.floor(groups[0].both.length / 2)]

  /** Usual letters of each gene, the place of the variant and its new letter. */
  const dna = GENES.map(() => {
    const usual = shuffle([...'ACGTACGT'], random)
    const at = 2 + Math.floor(random() * (usual.length - 4))
    const others = [...'ACGT'].filter((l) => l !== usual[at])
    return { usual, at, changed: others[Math.floor(3 * random())] }
  })

  /** One gene as letters. The changed letter sits in a box. */
  function gene(g: number, x: number, y: number, carrier: boolean, color: string): string {
    const { usual, at, changed } = dna[g]
    const left = x + 50
    return (
      (carrier ? area(box(left + at * STEP - 0.5, y - 12, STEP + 1, 16), color) : '') +
      usual
        .map((l, i) =>
          label(left + (i + 0.5) * STEP, y, carrier && i === at ? changed : l, {
            anchor: 'middle',
            color: carrier && i === at ? COLOR.bg : COLOR.soft,
            extra: carrier && i === at ? 'font-weight="700"' : '',
          })
        )
        .join('')
    )
  }

  function family(time: number): string {
    const shown = 1 - phase(time, MOVE, MOVE + 0.5)
    if (shown <= 0) return ''
    const names: Bilingual[] = [
      { en: 'Father', ko: '아버지' },
      { en: 'Mother', ko: '어머니' },
      { en: 'Autistic child', ko: '자폐인 자녀' },
    ]
    // Down first and then sideways, so that the letters pass below the child.
    const down = phase(time, PASS, PASS + 0.9)
    const across = phase(time, PASS + 0.5, PASS + 1.4)
    const met = phase(time, MEET, MEET + 0.5)
    let out = line('M85 134V182H206M395 134V182H274', COLOR.dim, 1, 'stroke-dasharray="3 4"')
    HOME.forEach(({ x, y }, who) => {
      const centre = x + CENTRE
      const head = y - 78
      if (who < 2) {
        out +=
          area(person(centre, head, BIG, 'whole'), COLOR.dim) +
          area(person(centre, head, BIG, who ? 'right' : 'left'), COLOR.ink) +
          label(who ? centre - 24 : centre + 24, head + 24, names[who], { anchor: who ? 'end' : 'start', color: COLOR.ink }) +
          label(who ? centre - 24 : centre + 24, head + 42, { en: `${GENES[who]} variant`, ko: `${GENES[who]} 변이` }, { anchor: who ? 'end' : 'start' })
      } else {
        out += label(centre + 24, head + 18, names[2], { color: COLOR.ink }) + fade(met, label(centre + 40, head + 48, { en: 'Both variants', ko: '두 변이 모두' }, { color: COLOR.pink, extra: HALO }))
      }
      GENES.forEach((name, g) => {
        const row = y + g * LINE
        out += fade(who < 2 ? 1 : phase(time, PASS + 1.1, PASS + 1.5), label(x, row, name, { color: COLOR.ink }))
        // The parents keep their own copy; the child's comes from the parent with the variant.
        if (who < 2) out += gene(g, x, row, who === g, COLOR.ink)
        else {
          const from = HOME[g]
          const [gx, gy] = [mix(from.x, x, across), mix(from.y + g * LINE, row, down)]
          if (time > PASS) out += gene(g, gx, gy, true, COLOR.ink) + fade(met, gene(g, gx, gy, true, COLOR.pink))
        }
      })
    })
    return fade(shown, out)
  }

  /** The child, first large and then one person in the autistic group. */
  function first(time: number): string {
    if (time >= LINED) return ''
    const moved = phase(time, MOVE, MOVE + 1.2)
    const [tx, ty] = spot(0, child)
    const x = mix(HOME[2].x + CENTRE, tx, moved)
    const y = mix(HOME[2].y - 78, ty, moved)
    const size = mix(BIG, GRID.size, moved)
    const met = phase(time, MEET, MEET + 0.5)
    return (
      area(person(x, y, size, 'whole'), COLOR.dim) +
      fade(met, area(person(x, y, size, 'whole'), COLOR.pink))
    )
  }

  function people(time: number): string {
    const seen = phase(time, GROUPS, GROUPS + 0.8)
    if (seen <= 0) return ''
    const titles: Bilingual[] = [
      { en: `${PEOPLE} autistic people`, ko: `자폐인 ${PEOPLE}명` },
      { en: `${PEOPLE} people without autism`, ko: `자폐가 없는 사람 ${PEOPLE}명` },
    ]
    const paired = phase(time, PAIR, PAIR + 0.6)
    let out = ''
    groups.forEach((group, k) => {
      const x = PANEL.x[k]
      const isBoth = new Set(group.both)
      const all = range(PEOPLE).filter((p) => k || p !== child || time >= LINED)
      out += label(x, 15, titles[k], { color: COLOR.ink })
      out += area(all.filter((p) => time < LINED || !isBoth.has(p)).map((p) => person(...spot(k, p), GRID.size, 'whole')).join(''), COLOR.faint)

      orders[k].forEach((order, g) => {
        const start = SINGLE[g]
        const known = phase(time, start - 0.4, start)
        if (known <= 0) return
        const side = g ? 'right' : 'left'
        const lit = order.filter((_, i) => time >= start + (1.3 * i) / CARRIERS)
        const drawn = lit.filter((p) => !isBoth.has(p) || (paired < 1 && (k || p !== child)))
        out += area(drawn.map((p) => person(...spot(k, p), GRID.size, side)).join(''), COLOR.ink)
        const y = COUNT_Y[g]
        out += fade(
          known,
          area(person(x + 5, y - 12, 1, 'whole'), COLOR.faint) +
            area(person(x + 5, y - 12, 1, side), COLOR.ink) +
            label(x + 17, y, { en: `${GENES[g]} variant: ${lit.length}`, ko: `${GENES[g]} 변이 ${lit.length}명` }, { color: COLOR.ink })
        )
      })

      // People with both variants turn pink and line up below; an outline keeps their place.
      if (paired > 0) {
        const where = group.both.map((p, i): [number, number] => {
          const t = phase(time, LINED + 0.08 * i, LINED + 0.08 * i + 0.9)
          const [px, py] = spot(k, p)
          return [mix(px, x + ROW.from + (i + 0.5) * ROW.step, t), mix(py, ROW.both, t)]
        })
        if (time >= LINED) {
          out += area(group.both.map((p) => person(...spot(k, p), GRID.size, 'whole')).join(''), 'none', `stroke="${COLOR.pink}" stroke-width="0.7" opacity="0.75"`)
        }
        out += fade(paired, area(where.map(([px, py]) => person(px, py, GRID.size, 'whole')).join(''), COLOR.pink))
        out += fade(phase(time, LINED + 0.4, LINED + 0.9), label(x, ROW.both + 15, { en: `Both: ${group.both.length}`, ko: `둘 다 ${group.both.length}명` }, { color: COLOR.pink }))
      }
      const slots = range(Math.round(EXPECTED)).map((i) => person(x + ROW.from + (i + 0.5) * ROW.step, ROW.chance, GRID.size, 'whole')).join('')
      out += fade(
        phase(time, CHANCE, CHANCE + 0.6),
        label(x, ROW.chance + 15, { en: `By chance: ${Math.round(EXPECTED)}`, ko: `우연이면 ${Math.round(EXPECTED)}명` }) +
          area(slots, 'none', `stroke="${COLOR.soft}" stroke-width="1" stroke-dasharray="2 1.4"`)
      )
    })
    out += fade(
      phase(time, NOTE, NOTE + 0.6),
      label(240, 288, { en: '162 such pairs were found, rich in genes of the cell skeleton', ko: '논문이 찾은 유전자 쌍은 162개, 세포의 뼈대(세포골격) 유전자가 많음' }, { anchor: 'middle' })
    )
    return fade(seen, out)
  }

  return {
    seconds: END,
    draw: (time) => family(time) + people(time) + first(time),
    caption(time) {
      if (time < MOVE) return { en: 'One rare variant from each parent, both in the same child', ko: '부모에게서 하나씩 물려받아 한 아이에게 함께 있는 두 변이' }
      if (time < SINGLE[0] - 0.4) return { en: 'Each figure is one person', ko: '사람 그림 하나가 한 사람' }
      if (time < PAIR) return { en: 'Each gene by itself: as many carriers in both groups', ko: '유전자를 하나씩 보면 변이가 있는 사람 수는 두 집단이 같음' }
      if (time < CHANCE) return { en: 'Variants in both genes of one person: more often in autism', ko: '두 유전자에 변이가 함께 있는 사람은 자폐인에게 더 많음' }
      return { en: 'Both together more often than chance, only in autistic people', ko: '자폐인에게서만 우연히 예상되는 수보다 자주 함께 있는 두 변이' }
    },
  }
}
