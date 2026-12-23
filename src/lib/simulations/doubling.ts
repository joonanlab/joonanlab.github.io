/**
 * Whole-genome doubling in cancer, after the pan-cancer study of Chang et al. (2024).
 *
 * Synthetic cells hold six chromosomes in two copies each. A cell either divides after it
 * has copied them or keeps all four copies. Next, random events act on three genomes before
 * they double: whole chromosomes and shattered ones, short pieces only, or nothing. Genes
 * with random scores then pass the three filters that the paper used to look for candidate
 * targets. Last, a candidate is turned down in two dishes. A cell dies when it needs more of
 * the gene than is left, and cells with a doubled genome need more of it on average.
 */
import {
  COLOR, area, box, clamp, label, line, mix, n1, normal, phase, range, shuffle, type Bilingual, type Random, type Scene,
} from './core'

const CHROMOSOMES = 6
const PIECES = 10
const ROD = { step: 5.4, width: 4, height: 36, rowGap: 7, column: 38 }

const DIVISION = { left: 118, right: 362, y: 146 }
const TYPES = { x: [80, 240, 400], y: 130, r: 74 }
const SIEVE = { left: 20, right: 228, top: [112, 168, 224], text: 246 }
const GENES = 44
const DOT = 9.4
const DISH = { x: [122, 358], y: 140, r: 78, cells: 44 }
const BAR = { y: 257, w: 156, h: 10 }

/** Start times in seconds. */
const COPY = 1.1
const SPLIT = 2.7
const THREE = 6
const DAMAGE = THREE + 1
const DOUBLE = THREE + 3.4
const FILTER = 13.2
const DROP = [FILTER + 1.1, FILTER + 2.2, FILTER + 3.3]
const DISHES = 19.4
const TURN_DOWN = DISHES + 1
const END = 24.6

/** Mean numbers of events: lost chromosomes, shattered chromosomes, lost short pieces. */
const EVENTS = [[1.6, 1.6, 0.6], [0, 0, 4.5], [0, 0, 0]]

const NAMES: Array<{ name: Bilingual; cancers: Bilingual[] }> = [
  { name: { en: 'Highly unstable', ko: '매우 불안정' }, cancers: [{ en: 'Lung,', ko: '폐암,' }, { en: 'head and neck', ko: '두경부암' }] },
  { name: { en: 'Unstable in places', ko: '일부만 불안정' }, cancers: [{ en: 'Breast,', ko: '유방암,' }, { en: 'ovary', ko: '난소암' }] },
  {
    name: { en: 'Four full sets', ko: '온전한 네 벌' },
    cancers: [{ en: 'Kidney, colon, brain,', ko: '신장암, 대장암, 뇌종양,' }, { en: 'pancreas, uterus', ko: '췌장암, 자궁내막암' }],
  },
]

const FILTERS: Bilingual[][] = [
  [{ en: 'More of its protein', ko: '유전체가 두 배인 종양에' }, { en: 'in doubled tumours', ko: '단백질이 더 많음' }],
  [{ en: 'Doubled cancer cells', ko: '유전체가 두 배인 암세포가' }, { en: 'depend on it more', ko: '더 많이 의존함' }],
  [{ en: 'Shorter survival in', ko: '단백질이 많은 환자의' }, { en: 'patients with more of it', ko: '생존 기간이 짧음' }],
]
const THRESHOLDS = [0.35, 0.2, 0.2]

/** One chromosome: which pieces each of the two copies still has, and which pieces are multiplied. */
interface Chromosome { copies: boolean[][]; extra: boolean[] }

const intact = (): Chromosome[] =>
  range(CHROMOSOMES).map(() => ({ copies: range(2).map(() => range(PIECES).map(() => true)), extra: range(PIECES).map(() => false) }))

function poisson(rate: number, random: Random): number {
  let n = 0
  for (let p = random(); p > Math.exp(-rate); p *= random()) n++
  return n
}

/** A genome after random events, and how many of each kind there were. */
function damaged([whole, shattered, short]: number[], random: Random) {
  const genome = intact()
  const order = shuffle(range(CHROMOSOMES), random)
  const counts = [poisson(whole, random), poisson(shattered, random), poisson(short, random)]
  if (counts[0] + counts[1] + counts[2] > CHROMOSOMES) return null
  const hit = (n: number) => order.splice(0, n).map((i) => ({ chromosome: genome[i], copy: Math.floor(random() * 2) }))
  for (const { chromosome, copy } of hit(counts[0])) chromosome.copies[copy].fill(false)
  for (const { chromosome, copy } of hit(counts[1])) {
    // A shattered copy is put back together with some pieces missing and others multiplied.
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
    const from = Math.floor(random() * (PIECES - 3))
    chromosome.copies[copy].fill(false, from, from + 3)
  }
  return { genome, counts }
}

function threeGenomes(random: Random): Chromosome[][] {
  return EVENTS.map((rates, type) => {
    for (;;) {
      const result = damaged(rates, random)
      if (!result) continue
      const [whole, shattered, short] = result.counts
      const pieces = result.genome.reduce((s, c) => s + c.extra.filter(Boolean).length, 0)
      if (type === 0 ? whole >= 1 && whole <= 3 && shattered >= 1 && pieces >= 4 : type === 1 ? short >= 3 : true) return result.genome
    }
  })
}

/** For every gene the first filter that stops it (3 when it passes all). */
function filterGenes(random: Random): number[] {
  for (;;) {
    const stops = range(GENES).map(() => {
      const shared = 0.4 * normal(random)
      const fails = THRESHOLDS.findIndex((t) => shared + normal(random) < t)
      return fails < 0 ? 3 : fails
    })
    const count = range(4).map((k) => stops.filter((s) => s === k).length)
    if (count[3] >= 2 && count[3] <= 4 && count[1] >= 4 && count[2] >= 3 && count[0] <= 36) return stops
  }
}

interface Cell { x: number; y: number; dies: number }

/** Two dishes after the gene is turned down: doubled cells, then the others. */
function twoDishes(random: Random): Cell[][] {
  const left = 0.5 // share of the gene's activity that remains
  for (;;) {
    const dishes = [0.66, 0.44].map((need, d) =>
      range(DISH.cells).map((k) => {
        const radius = (DISH.r - 11) * Math.sqrt((k + 0.5) / DISH.cells)
        const angle = k * 2.39996 + d
        const short = need + 0.2 * normal(random) - left
        return {
          x: DISH.x[d] + radius * Math.cos(angle) + 0.7 * normal(random),
          y: DISH.y + radius * Math.sin(angle) + 0.7 * normal(random),
          dies: short > 0 ? 0.3 + 2.4 * random() : Infinity,
        }
      })
    )
    const [doubled, others] = dishes.map((cells) => alive(cells, Infinity))
    if (doubled > 0.1 && others < 0.85 && others - doubled > 0.2) return dishes
  }
}
/** Share of cells still alive, seconds after the gene is turned down. */
const alive = (cells: Cell[], time: number) => cells.filter((c) => c.dies === Infinity || c.dies > time).length / cells.length

const circle = (x: number, y: number, r: number) =>
  `M${n1(x - r)} ${n1(y)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0z`

/** One or more touching cells with a single outline around them. */
function membrane(cells: Array<[number, number, number]>): string {
  const d = cells.map(([x, y, r]) => circle(x, y, r)).join('')
  return line(d, COLOR.soft, 2.6) + area(d, COLOR.bg) + area(d, COLOR.faint, 'fill-opacity="0.45"')
}

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

/** The runs of a rod where `on` holds, as one path. */
function rod(x: number, top: number, on: (piece: number) => boolean): string {
  const h = ROD.height / PIECES
  let d = ''
  for (let k = 0; k < PIECES; k++) {
    if (!on(k) || (k > 0 && on(k - 1))) continue
    let end = k
    while (end < PIECES && on(end)) end++
    d += `M${n1(x)} ${n1(top + k * h + ROD.width / 2)}V${n1(top + end * h - ROD.width / 2)}`
  }
  return d
}

/** Top centre of a chromosome in a cell. */
const place = (i: number, x: number, y: number, column = ROD.column): [number, number] => [
  x + ((i % 3) - 1) * column,
  y + (i < 3 ? -ROD.height - ROD.rowGap / 2 : ROD.rowGap / 2),
]

export function create(random: Random): Scene {
  const genomes = threeGenomes(random)
  const stops = filterGenes(random)
  const dishes = twoDishes(random)

  // Where each gene starts and where it comes to rest.
  const cloud = shuffle(range(GENES), random)
  const seats = range(4).map(() => 0)
  const genes = stops.map((stop, i) => {
    const seat = seats[stop]++
    const total = stops.filter((s) => s === stop).length
    const perRow = Math.floor((SIEVE.right - SIEVE.left) / DOT)
    const row = Math.floor(seat / perRow)
    const inRow = Math.min(perRow, total - row * perRow)
    const spread = stop === 3 ? 24 : DOT
    return {
      stop,
      x: SIEVE.left + 10 + ((cloud[i] % 15) + 0.5) * 12.6 + 1.6 * normal(random),
      y: 34 + Math.floor(cloud[i] / 15) * 13 + 1.6 * normal(random),
      restX: (SIEVE.left + SIEVE.right) / 2 + ((seat % perRow) - (inRow - 1) / 2) * spread,
      restY: stop === 3 ? 272 : SIEVE.top[stop] - 5.5 - row * DOT,
      late: 0.35 * random(),
    }
  })

  function division(time: number): string {
    const copied = phase(time, COPY, COPY + 0.9)
    const apart = phase(time, SPLIT, SPLIT + 1.3)
    const { left, right, y } = DIVISION
    const r = mix(62, 68, copied)
    const small = mix(r, 52, apart)
    let out = membrane([[left - 54 * apart, y, small], [left + 54 * apart, y, small]]) + membrane([[right, y, mix(r, 74, apart)]])
    const all = () => true
    let rods = ''
    for (let i = 0; i < CHROMOSOMES; i++) {
      for (let copy = 0; copy < 4; copy++) {
        if (copy > 1 && copied === 0) continue
        const half = copy % 2 ? 0.5 : -0.5
        const slot = copy < 2 ? half * (1 + 2 * copied) : half
        const [x, top] = place(i, right, y)
        rods += rod(x + slot * ROD.step, top, all)
        const [x2, top2] = place(i, left + (copy < 2 ? -54 : 54) * apart, y, mix(ROD.column, 25, apart))
        rods += rod(x2 + mix(slot, half, apart) * ROD.step, top2, all)
      }
    }
    out += line(rods, COLOR.ink, ROD.width)
    const mid = { anchor: 'middle' as const }
    const ink = { ...mid, color: COLOR.ink }
    out += label(left, 40, { en: 'Usual cell division', ko: '보통의 세포 분열' }, ink)
    out += label(right, 40, { en: 'Genome doubling', ko: '유전체가 두 배가 될 때' }, ink)
    out += fade(
      phase(time, SPLIT + 1.2, SPLIT + 1.7),
      label(left, 242, { en: 'Two cells with', ko: '염색체가 두 벌씩' }, mid) + label(left, 260, { en: 'two sets each', ko: '들어 있는 두 세포' }, mid) +
        label(right, 242, { en: 'One cell with', ko: '염색체가 네 벌' }, mid) + label(right, 260, { en: 'four sets', ko: '들어 있는 한 세포' }, mid)
    )
    return out
  }

  function types(time: number): string {
    const doubled = phase(time, DOUBLE, DOUBLE + 1.2)
    let out = ''
    genomes.forEach((genome, type) => {
      const x = TYPES.x[type]
      out += membrane([[x, TYPES.y, mix(66, TYPES.r, doubled)]])
      let whole = ''
      let kept = ''
      let lost = ''
      let extra = ''
      genome.forEach(({ copies, extra: more }, i) => {
        const [cx, top] = place(i, x, TYPES.y)
        for (let copy = 0; copy < 4; copy++) {
          if (copy > 1 && doubled === 0) continue
          const half = copy % 2 ? 0.5 : -0.5
          const at = cx + (copy < 2 ? half * (1 + 2 * doubled) : half) * ROD.step
          whole += rod(at, top, () => true)
          kept += rod(at, top, (k) => copies[copy % 2][k])
          lost += rod(at, top, (k) => !copies[copy % 2][k])
        }
        extra += rod(cx + mix(1.5, 2.5, doubled) * ROD.step, top, (k) => more[k])
        if (doubled > 0) extra += rod(cx + mix(1.5, 3.5, doubled) * ROD.step, top, (k) => more[k])
      })
      const hurt = phase(time, DAMAGE + 0.2, DAMAGE + 1.4)
      out += line(lost, COLOR.soft, 1.2, `stroke-dasharray="1.5 2.5" opacity="${hurt.toFixed(2)}"`)
      out += fade(1 - hurt, line(whole, COLOR.ink, ROD.width))
      if (hurt > 0) out += line(kept, COLOR.ink, ROD.width)
      out += fade(hurt, line(extra, COLOR.pink, ROD.width))
      const mid = { anchor: 'middle' as const }
      out += label(x, 38, NAMES[type].name, { ...mid, color: COLOR.ink })
      out += fade(phase(time, DOUBLE + 1.2, DOUBLE + 1.7), NAMES[type].cancers.map((text, k) => label(x, 224 + 18 * k, text, mid)).join(''))
    })
    out += fade(
      phase(time, DAMAGE + 0.2, DAMAGE + 0.8),
      line('M132 270v14', COLOR.soft, 1.2, 'stroke-dasharray="1.5 2.5"') + label(142, 282, { en: 'Lost part', ko: '잃은 부분' }) +
        line('M252 272v10', COLOR.pink, ROD.width) + label(262, 282, { en: 'Extra copies', ko: '더 늘어난 부분' })
    )
    return out
  }

  function filters(time: number): string {
    let out = ''
    SIEVE.top.forEach((y, k) => {
      const on = phase(time, DROP[k] - 0.5, DROP[k])
      out += line(`M${SIEVE.left} ${y}H${SIEVE.right}`, COLOR.soft, 1.4, 'stroke-dasharray="7 5"')
      out += fade(mix(0.45, 1, on), FILTERS[k].map((text, row) => label(SIEVE.text, y - 7 + 17 * row, text, { color: on > 0.5 ? COLOR.ink : COLOR.soft })).join(''))
    })
    out +=
      label(SIEVE.text, 44, { en: 'Genes more active', ko: '유전체가 두 배인 종양에서' }) +
      label(SIEVE.text, 61, { en: 'in doubled tumours', ko: '더 활발한 유전자' })
    let quiet = ''
    let live = ''
    let chosen = ''
    for (const g of genes) {
      // Falls from filter to filter until one of them stops it.
      let x = g.x
      let y = g.y
      for (let k = 0; k <= g.stop && k < 3; k++) {
        const s = phase(time, DROP[k] + g.late, DROP[k] + g.late + 0.6)
        const last = k === g.stop
        const to = last ? g.restY : SIEVE.top[k] + 14
        x = mix(x, last ? g.restX : mix(g.x, g.restX, (k + 1) / 4), s)
        y = mix(y, to, s * s)
      }
      if (g.stop === 3) {
        const s = phase(time, DROP[2] + 0.9, DROP[2] + 1.4)
        x = mix(x, g.restX, s)
        y = mix(y, g.restY, s)
      }
      const d = `M${n1(x)} ${n1(y)}h.01`
      if (g.stop === 3 && time > DROP[2] + 0.9) chosen += d
      else if (g.stop < 3 && time > DROP[g.stop] + g.late + 0.6) quiet += d
      else live += d
    }
    return (
      out + line(quiet, COLOR.dim, 7) + line(live, COLOR.ink, 7) + line(chosen, COLOR.pink, 9) +
      fade(phase(time, DROP[2] + 1.1, DROP[2] + 1.6), label(SIEVE.text, 276, { en: 'Candidate genes', ko: '후보 유전자' }, { color: COLOR.pink }))
    )
  }

  function dish(time: number): string {
    const since = time - TURN_DOWN
    const mid = { anchor: 'middle' as const }
    let out = ''
    dishes.forEach((cells, d) => {
      const x = DISH.x[d]
      out += line(circle(x, DISH.y, DISH.r + 3), COLOR.dim, 1.6)
      const r = d ? 6.4 : 7.8
      let bodies = ''
      let ghosts = ''
      let rods = ''
      for (const c of cells) {
        const gone = c.dies === Infinity ? 0 : clamp((since - c.dies) / 0.5)
        if (gone > 0) ghosts += circle(c.x, c.y, r - 1.5)
        if (gone >= 1) continue
        bodies += circle(c.x, c.y, r * (1 - gone))
        if (gone > 0) continue
        const n = d ? 2 : 4
        for (let k = 0; k < n; k++) rods += `M${n1(c.x + (k - (n - 1) / 2) * 2.6)} ${n1(c.y - 2.6)}v5.2`
      }
      out += line(ghosts, COLOR.faint, 1.1) + area(bodies, COLOR.ink) + line(rods, COLOR.bg, 1.3)
      const left = x - BAR.w / 2
      out += label(x, 46, d ? { en: 'Genome not doubled', ko: '두 배가 아닌 암세포' } : { en: 'Genome doubled', ko: '유전체가 두 배인 암세포' }, { ...mid, color: COLOR.ink })
      out += area(box(left, BAR.y, BAR.w, BAR.h), COLOR.faint) + area(box(left, BAR.y, BAR.w * alive(cells, since), BAR.h), COLOR.ink)
      out += label(x, BAR.y + 28, { en: 'Living cells', ko: '살아 있는 세포' }, mid)
    })
    const on = phase(time, TURN_DOWN - 0.4, TURN_DOWN)
    return out + fade(on, label(240, 20, { en: 'Candidate gene turned down', ko: '후보 유전자의 활동을 줄인 뒤' }, { ...mid, color: COLOR.pink }))
  }

  const between = (time: number, from: number, to: number) => phase(time, from, from + 0.4) * (1 - phase(time, to - 0.4, to))

  return {
    seconds: END,
    draw(time) {
      return (
        (time < THREE ? fade(1 - phase(time, THREE - 0.4, THREE), division(time)) : '') +
        (time >= THREE && time < FILTER ? fade(between(time, THREE, FILTER), types(time)) : '') +
        (time >= FILTER && time < DISHES ? fade(between(time, FILTER, DISHES), filters(time)) : '') +
        (time >= DISHES ? fade(phase(time, DISHES, DISHES + 0.4), dish(time)) : '')
      )
    },
    caption(time) {
      if (time < THREE) return { en: 'A cell that ends up with twice the usual genome', ko: '유전체가 보통의 두 배가 된 세포' }
      if (time < FILTER) return { en: 'Three patterns of doubled genomes across cancers', ko: '암의 종류에 따라 세 가지로 나뉜 두 배 유전체의 모습' }
      if (time < DISHES) return { en: 'Filters that narrow many genes down to a few candidates', ko: '많은 유전자를 몇 개의 후보로 좁히는 과정' }
      return {
        en: 'A larger drop among doubled cancer cells after a candidate gene is turned down',
        ko: '유전체가 두 배인 암세포에서 더 크게 나타난 후보 유전자 감소의 영향',
      }
    },
  }
}
