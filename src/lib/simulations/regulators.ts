/**
 * Functional convergence of five regulators, after Fazel Darbandi, An et al. (2024).
 *
 * 1. Five regulators are present in the developing cortex. Each tries every place on a stretch
 *    of DNA and stays with a high chance where the DNA is open and a low chance elsewhere.
 *    They meet at the open place, just before a gene.
 * 2. Genes with such a place share one activity program. Pairs with correlated activity are
 *    linked, and the genes are active in progenitor cells and neurons (Fig. 6A).
 * 3. DNA letters are drawn at random for many such places, most of which carry a motif. A scan
 *    finds the motif, the rows are lined up, and the letter heights are its information content.
 *    The motif is a simplified ZNF143 pattern, one of those enriched in Fig. 3.
 * 4. One regulator at a time is lowered in brain cells grown in a dish. The cells change by the
 *    amounts measured on day 8 in Fig. 6B (3 times fewer neurons, 4.5 times more glia).
 * The brain outline and its growth are schematic. How many copies stay on the DNA after
 * lowering was not measured; the open outlines only stand for less of that regulator.
 */
import {
  COLOR, area, arrow, box, dots, label, line, mean, mix, n1, normal, phase, range, shuffle, type Bilingual, type Random, type Scene,
} from './core'

const NAMES = ['ARID1B', 'BCL11A', 'FOXP1', 'TBR1', 'TCF7L2']
const ALL = NAMES.length
/** The two regulators that are lowered, in this order. */
const LOWERED = [0, 3]

/** Places on the DNA. Only the middle one is open. */
const PLACES = [48, 144, 240, 336, 432]
const SHARED = 2
const STAY = { open: 0.97, closed: 0.2 }

const MOTIF = 'ACTACAATTCCC'
const LETTERS = 'ACGT'
const SITES = 60
const ROWS = 6
const COLUMNS = 28
/** First column of the motif once the rows are lined up. */
const START = 8

const GENES = 8
const STAGES = 5

const CELLS = { neurons: 15, glia: 3 }
const CHANGE = { neurons: 1 / 3, glia: 4.5 }

const TOP = 28
const NAME_Y = 55
const MIDDLE = 240
/** Height of the shared point: large at first, then higher up to make room below. */
const VIEW = { y: [186, 112], radius: [19, 11.5], size: [10.5, 6.2] }
const DISH = { y: 243, rx: 70, ry: 35, x: [78, 240, 402], label: 295 }

/** Start times in seconds. */
const OUT = 3
const FALL = 4
const EACH = 0.6
const POINT = FALL + ALL * EACH + 0.4
const NETWORK = POINT + 2.4
const LETTER = NETWORK + 5
const TEST = LETTER + 5.4
const LOWER = [TEST + 1, TEST + 3.9]
const SAME = LOWER[1] + 2.6
const END = SAME + 2.2

type Spot = [number, number]
interface Cell { x: number; y: number; neuron: boolean; turn: number }

const regulatorX = (r: number) => 48 + 96 * r

/** One outline per regulator: circle, square, triangle, diamond, hexagon. */
function shape(r: number, x: number, y: number, s: number): string {
  if (r === 0) return `M${n1(x - s)} ${n1(y)}a${n1(s)} ${n1(s)} 0 1 0 ${n1(2 * s)} 0a${n1(s)} ${n1(s)} 0 1 0 ${n1(-2 * s)} 0z`
  if (r === 1) return box(x - 0.88 * s, y - 0.88 * s, 1.76 * s, 1.76 * s)
  const corners = [
    [[0, -1.05], [1.1, 0.88], [-1.1, 0.88]],
    [[0, -1.15], [1.1, 0], [0, 1.15], [-1.1, 0]],
    [[-0.55, -0.95], [0.55, -0.95], [1.1, 0], [0.55, 0.95], [-0.55, 0.95], [-1.1, 0]],
  ][r - 2]
  return `M${corners.map(([a, b]) => `${n1(x + a * s)} ${n1(y + b * s)}`).join('L')}z`
}

/** Which regulators stay at each place. */
function attach(random: Random): number[][] {
  for (;;) {
    const kept = PLACES.map((_, p) => range(ALL).filter(() => random() < (p === SHARED ? STAY.open : STAY.closed)))
    const rest = kept.filter((_, p) => p !== SHARED)
    if (kept[SHARED].length === ALL && rest.every((k) => k.length <= 2) && rest.flat().length >= 3) return kept
  }
}

/** Activity of the shared genes over many cells, and the pairs that rise and fall together. */
function network(random: Random) {
  const cells = range(80).map(() => normal(random))
  const activity = range(GENES).map(() => cells.map((c) => c + 1.05 * normal(random)))
  const correlation = (a: number[], b: number[]) => {
    const [ma, mb] = [mean(a), mean(b)]
    const cov = (u: number[], mu: number, v: number[], mv: number) => mean(u.map((x, i) => (x - mu) * (v[i] - mv)))
    return cov(a, ma, b, mb) / Math.sqrt(cov(a, ma, a, ma) * cov(b, mb, b, mb))
  }
  const pairs = range(GENES).flatMap((a) => range(GENES).filter((b) => b > a && b - a <= 3).map((b) => ({ a, b, r: correlation(activity[a], activity[b]) })))
  return pairs.sort((p, q) => q.r - p.r).slice(0, 12)
}

/** DNA letters at the shared places, the motif found in each, and its information content. */
function sequences(random: Random) {
  const letter = () => LETTERS[Math.floor(4 * random())]
  const long = COLUMNS + 16
  for (;;) {
    const sites = range(SITES).map(() => {
      const text = range(long).map(letter)
      if (random() < 0.8) {
        const at = START + 2 + Math.floor(12 * random())
        ;[...MOTIF].forEach((m, k) => (text[at + k] = random() < 0.95 ? m : letter()))
      }
      // The scan does not know where the motif was put.
      const score = (at: number) => [...MOTIF].filter((m, k) => text[at + k] === m).length
      const best = range(long - MOTIF.length + 1).reduce((a, b) => (score(b) > score(a) ? b : a))
      return { text, at: score(best) >= 10 ? best : -1 }
    })
    const shown = sites.slice(0, ROWS)
    const without = shown.filter((s) => s.at < 0).length
    if (without !== 1 || shown.some((s) => s.at >= 0 && (s.at < START || s.at > START + 14))) continue
    if (new Set(shown.map((s) => s.at)).size < 5) continue
    const found = sites.filter((s) => s.at >= 0)
    const logo = range(MOTIF.length).map((k) => {
      const share = [...LETTERS].map((l) => found.filter((s) => s.text[s.at + k] === l).length / found.length)
      const bits = 2 + share.reduce((sum, p) => sum + (p > 0 ? p * Math.log2(p) : 0), 0)
      return { letter: LETTERS[share.indexOf(Math.max(...share))], bits }
    })
    return { shown, logo }
  }
}

/** Numbers of cells in the three dishes, by chance around the measured change. */
function dishes(random: Random) {
  const count = (n: number) => range(4 * n).filter(() => random() < 0.25).length
  const near = (n: number): number => {
    for (;;) {
      const c = count(n)
      if (Math.abs(c - n) <= 1) return c
    }
  }
  return range(3).map((d) => ({
    neurons: near(Math.round(CELLS.neurons * (d ? CHANGE.neurons : 1))),
    glia: near(Math.round(CELLS.glia * (d ? CHANGE.glia : 1))),
  }))
}

/** Places for `n` more cells, spread apart by keeping the farthest of several tries. */
function places(n: number, taken: Spot[], random: Random): Spot[] {
  const all = [...taken]
  const gap = (a: Spot) => Math.min(99, ...all.map((b) => Math.hypot(a[0] - b[0], 1.25 * (a[1] - b[1]))))
  for (let k = 0; k < n; k++) {
    const tries = range(60).map((): Spot => {
      const r = Math.sqrt(random())
      const a = 2 * Math.PI * random()
      return [(DISH.rx - 13) * r * Math.cos(a), (DISH.ry - 12) * r * Math.sin(a)]
    })
    all.push(tries.reduce((best, t) => (gap(t) > gap(best) ? t : best)))
  }
  return all.slice(taken.length)
}

export function create(random: Random): Scene {
  const kept = attach(random)
  const links = network(random)
  const { shown, logo } = sequences(random)

  const grow = (n: number, neuron: boolean, taken: Cell[]): Cell[] =>
    places(n, taken.map((c): Spot => [c.x, c.y]), random).map(([x, y]) => ({ x, y, neuron, turn: Math.PI * random() }))
  const [first, ...treated] = dishes(random)
  const neurons = grow(first.neurons, true, [])
  const glia = grow(first.glia, false, neurons)
  /** A treated dish starts as the untreated one, loses neurons and gains glia. */
  const changes = treated.map((dish) => {
    const order = shuffle(neurons, random)
    const stay = order.slice(0, dish.neurons)
    return { stay, lost: order.slice(dish.neurons), added: grow(dish.glia - glia.length, false, [...stay, ...glia]) }
  })

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`
  const view = (time: number, [from, to]: number[]) => mix(from, to, phase(time, NETWORK, NETWORK + 0.9))
  const between = (time: number, from: number, to: number) => phase(time, from, from + 0.5) * (1 - phase(time, to - 0.4, to))
  const dna = (time: number) => view(time, VIEW.y) + view(time, VIEW.radius) + view(time, VIEW.size) + 2

  /** Amount of a regulator: 1 is normal. It falls, stays low while its dish changes, and returns. */
  function amount(time: number, r: number): number {
    const k = LOWERED.indexOf(r)
    if (k < 0) return 1
    return 1 - phase(time, LOWER[k], LOWER[k] + 0.6) + phase(time, LOWER[k] + 2.4, LOWER[k] + 2.8)
  }

  const grown = (time: number) => mix(0.75, 1.42, phase(time, 0, 2.4))

  /** Side view of a fetal brain, still smooth at 23 weeks. */
  function brain(time: number): string {
    const week = Math.round(mix(10, 23, phase(time, 0, 2.4)))
    const at = `transform="translate(240 158) scale(${grown(time).toFixed(3)})"`
    const outline = 'M-84 18C-104 -14 -88 -58 -44 -72C2 -86 62 -78 86 -44C104 -16 94 16 68 28C48 38 26 32 8 38C-10 46 -40 50 -52 34C-66 34 -76 30 -84 18z'
    const parts = 'M-50 32C-30 14 -4 4 28 -4M30 33C34 52 62 56 76 38C80 32 78 26 74 24M10 38C16 52 18 62 18 74'
    return fade(
      1 - phase(time, OUT, OUT + 0.7),
      `<g ${at}>${area(outline, COLOR.faint)}${line(outline, COLOR.soft, 1.3)}${line(parts, COLOR.soft, 1.3)}</g>` +
        label(8, 290, { en: `Human brain, week ${week} of pregnancy`, ko: `임신 ${week}주의 사람 뇌` })
    )
  }

  /** The five regulators: first in the cortex, then in a row with their names. */
  function regulators(time: number): string {
    const inside = [[-69, -28], [-40, -50], [0, -58], [40, -52], [70, -28]].map(([x, y]): Spot => [240 + x * grown(time), 158 + y * grown(time)])
    return NAMES.map((name, r) => {
      const t = phase(time, OUT, OUT + 0.8)
      const [x, y] = [mix(inside[r][0], regulatorX(r), t), mix(inside[r][1], TOP, t)]
      const left = amount(time, r)
      return fade(
        phase(time, 0.5 + 0.35 * r, 0.9 + 0.35 * r),
        (left < 1 ? line(shape(r, x, y, 12), COLOR.soft, 1.2) + line(`M${x + 22} ${TOP - 9}v18m-5 -5l5 5l5 -5`, COLOR.ink, 2, `opacity="${(1 - left).toFixed(2)}"`) : '') +
          area(shape(r, x, y, 12 * mix(0.4, 1, left)), COLOR.ink) +
          fade(t, label(x, NAME_Y, name, { anchor: 'middle', color: COLOR.ink }))
      )
    }).join('')
  }

  /** Where a copy of regulator `r` sits at the shared point: five corners around the centre. */
  function corner(time: number, r: number): Spot {
    const a = -Math.PI / 2 + (2 * Math.PI * ((r + 3) % ALL)) / ALL
    const radius = view(time, VIEW.radius)
    return [MIDDLE + radius * Math.cos(a), view(time, VIEW.y) + radius * Math.sin(a)]
  }

  function funnel(time: number): string {
    const end = view(time, VIEW.y) - view(time, VIEW.radius) - view(time, VIEW.size) - 3
    return range(ALL).map((r) => {
      const x = regulatorX(r)
      const bend = mix(62, end, 0.6)
      return line(
        `M${x} 62C${x} ${n1(bend)} ${MIDDLE + (r - 2) * 9} ${n1(bend - 6)} ${MIDDLE + (r - 2) * 5} ${n1(end)}`,
        COLOR.pink, 1.6, `opacity="${(0.75 * phase(time, POINT, POINT + 0.6) * mix(0.15, 1, amount(time, r))).toFixed(2)}"`
      )
    }).join('')
  }

  function point(time: number): string {
    const y = dna(time)
    const size = view(time, VIEW.size)
    const pink = time >= POINT
    const others = 1 - phase(time, NETWORK, NETWORK + 0.5)
    const gene = (x: number, color: string) => area(box(x + 18, y - 4, 40, 8), color)
    let out = fade(phase(time, OUT + 0.3, OUT + 0.9), line(`M8 ${n1(y)}H472`, COLOR.dim, 1.6) + gene(MIDDLE, pink ? COLOR.pink : COLOR.soft)) +
      fade(phase(time, OUT + 0.3, OUT + 0.9) * others, PLACES.map((x, p) => (p === SHARED || x > 430 ? '' : gene(x, COLOR.soft))).join(''))
    const glow = phase(time, POINT, POINT + 0.6)
    const reach = view(time, VIEW.radius) + size + 5
    out += `<circle cx="${MIDDLE}" cy="${n1(view(time, VIEW.y))}" r="${n1(reach)}" fill="${COLOR.pink}" fill-opacity="${(0.2 * glow).toFixed(2)}"/>`
    kept.forEach((list, p) =>
      list.forEach((r, level) => {
        const start = FALL + EACH * r + 0.05 * p
        const t = phase(time, start, start + 0.85)
        if (t <= 0) return
        const [ex, ey] = p === SHARED ? corner(time, r) : [PLACES[p], y - 5 - size * (1.1 + 2.3 * level)]
        const [x, yy] = [mix(regulatorX(r), ex, t), mix(TOP, ey, t * t)]
        if (p !== SHARED) return void (out += fade(others, area(shape(r, x, yy, size), COLOR.dim)))
        const left = amount(time, r)
        if (left < 1) out += line(shape(r, x, yy, size), COLOR.soft, 1)
        out += fade(left, area(shape(r, x, yy, size), pink ? COLOR.pink : COLOR.ink))
      })
    )
    const words = fade(
      between(time, POINT + 0.3, NETWORK),
      label(MIDDLE, y + 30, { en: 'One shared point', ko: '하나의 공통 지점' }, { anchor: 'middle', color: COLOR.ink }) +
        label(MIDDLE, y + 48, { en: 'Functional convergence', ko: '기능적 수렴' }, { anchor: 'middle', color: COLOR.pink })
    )
    return out + words + fade(between(time, OUT + 0.4, POINT + 0.2), label(8, y + 24, { en: 'DNA (boxes: genes)', ko: 'DNA (상자: 유전자)' }))
  }

  /** Linked genes, and a progenitor cell that turns into a neuron while they are active. */
  function development(time: number): string {
    const from = NETWORK + 0.8
    const node = (g: number): Spot => [134 + 45 * g, g % 2 ? 190 : 170]
    const start: Spot = [MIDDLE, dna(time) + 5]
    const linked = phase(time, from + 0.7, from + 1.4)
    let out = range(GENES).map((g) => {
      const s = phase(time, from + 0.05 * g, from + 0.6 + 0.05 * g)
      const [x, y] = node(g)
      if (s <= 0) return ''
      return line(`M${start[0]} ${n1(start[1])}L${n1(mix(start[0], x, s))} ${n1(mix(start[1], y, s))}`, COLOR.pink, 1, 'opacity="0.45"') + fade(s, dots([[x, y]], 5.5, COLOR.pink))
    }).join('')
    out += fade(linked, line(links.map(({ a, b }) => `M${node(a).join(' ')}L${node(b).join(' ')}`).join(''), COLOR.pink, 1.4, 'opacity="0.8"'))
    out += fade(phase(time, from, from + 0.5), label(8, 176, { en: 'Network of', ko: '공통 유전자' }) + label(8, 193, { en: 'shared genes', ko: '네트워크' }))
    range(STAGES).forEach((k) => {
      const at = from + 1.2 + 0.4 * k
      const s = phase(time, at, at + 0.4)
      const x = 44 + 98 * k
      const y = 240
      const m = k / (STAGES - 1)
      const body = mix(14, 8.5, m)
      const tip = (a: number, d: number) => `${n1(x + d * Math.cos(a))} ${n1(y + d * Math.sin(a))}`
      // Short branches on top and at the sides, and one long fibre below.
      const branches = [-2.9, -2.15, -1.3, -0.5, 0.2].map((a, i) => {
        const reach = body + (i % 2 ? 21 : 16) * m
        return m ? `M${tip(a, body)}L${tip(a, reach)}` + (m > 0.4 ? `M${tip(a, mix(body, reach, 0.5))}L${tip(a + 0.4, reach)}` : '') : ''
      }).join('')
      const fibre = m ? `M${tip(1.7, body)}q${n1(4 * m)} ${n1(13 * m)} ${n1(-3 * m)} ${n1(29 * m)}` : ''
      const active = range(5).map((i): Spot => [x + 0.42 * body * Math.cos((2 * Math.PI * i) / 5), y + 0.42 * body * Math.sin((2 * Math.PI * i) / 5)])
      out += fade(s, line(branches, COLOR.ink, 1.5) + line(fibre, COLOR.ink, 2.2) + `<circle cx="${x}" cy="${y}" r="${n1(body)}" fill="${COLOR.bg}" stroke="${COLOR.ink}" stroke-width="1.6"/>` + dots(active, 1.8, COLOR.pink))
      if (k) out += fade(s, line(arrow([x - 62, y], [x - 38, y], 5), COLOR.soft, 1.3))
    })
    out += fade(phase(time, from + 1.2, from + 1.6), label(8, 294, { en: 'Progenitor cell', ko: '신경 전구세포' }, { color: COLOR.ink }))
    out += fade(phase(time, from + 2, from + 2.4), label(MIDDLE, 294, { en: 'Cell differentiation', ko: '세포 분화' }, { anchor: 'middle' }))
    out += fade(phase(time, from + 2.8, from + 3.2), label(436, 294, { en: 'Neuron', ko: '신경세포' }, { anchor: 'middle', color: COLOR.ink }))
    return fade(1 - phase(time, LETTER - 0.4, LETTER), out)
  }

  /** The letters at six shared places, lined up on the motif, with its logo below. */
  function motif(time: number): string {
    const pitch = 16
    const seen = between(time, LETTER, TEST)
    if (seen <= 0) return ''
    const found = phase(time, LETTER + 1.2, LETTER + 1.7)
    const aligned = phase(time, LETTER + 1.9, LETTER + 2.9)
    const y0 = dna(time) + 5
    let out = line(`M234 ${n1(y0)}L12 158M246 ${n1(y0)}L468 158`, COLOR.dim, 1)
    const write = (list: Array<[number, string]>, y: number, color: string) =>
      list.length ? `<text class="sim-label" x="${list.map(([x]) => n1(x)).join(' ')}" y="${y}" text-anchor="middle" fill="${color}">${list.map(([, l]) => l).join('')}</text>` : ''
    shown.forEach(({ text, at }, row) => {
      const shift = at < 0 ? 0 : (at - START) * aligned
      const plain: Array<[number, string]> = []
      const marked: Array<[number, string]> = []
      text.forEach((l, k) => {
        const x = 24 + pitch * (k - shift)
        if (x < 16 || x > 464) return
        if (at >= 0 && k >= at && k < at + MOTIF.length && found > 0) marked.push([x, l])
        else plain.push([x, l])
      })
      out += write(plain, 175 + 15 * row, found > 0 ? COLOR.dim : COLOR.soft) + write(marked, 175 + 15 * row, COLOR.pink)
    })
    const rise = phase(time, LETTER + 2.9, LETTER + 3.6)
    out += fade(
      rise,
      label(8, 284, { en: 'ZNF143 motif', ko: 'ZNF143 모티프' }, { color: COLOR.ink }) +
        logo.map(({ letter, bits }, k) => {
          const h = (bits / 2) * rise * 2.6
          return `<text class="sim-label" transform="translate(${24 + pitch * (START + k)} 294) scale(1.5 ${h.toFixed(2)})" text-anchor="middle" font-weight="700" fill="${COLOR.pink}">${letter}</text>`
        }).join('')
    )
    return fade(seen, out)
  }

  /** A neuron has a round body and long branches. A glial cell is a small star. */
  function drawCell(c: Cell, cx: number, cy: number, grown: number): string {
    if (grown <= 0) return ''
    const [x, y] = [cx + c.x, cy + c.y]
    const ray = (angle: number, from: number, to: number) =>
      `M${n1(x + from * Math.cos(angle))} ${n1(y + from * Math.sin(angle))}L${n1(x + to * Math.cos(angle))} ${n1(y + to * Math.sin(angle))}`
    if (c.neuron) return fade(grown, line(range(3).map((k) => ray(c.turn + (2 * Math.PI * k) / 3, 2, 9)).join(''), COLOR.ink, 1.3) + dots([[x, y]], 3.6, COLOR.ink))
    return fade(grown, line(range(3).map((k) => ray(c.turn + (Math.PI * k) / 3, -4.6, 4.6)).join(''), COLOR.soft, 1.5))
  }

  function dish(time: number, d: number): string {
    const x = DISH.x[d]
    const start = d ? LOWER[d - 1] : TEST
    const draw = (list: Cell[], grown: number) => list.map((c) => drawCell(c, x, DISH.y, grown)).join('')
    const { stay, lost, added } = d ? changes[d - 1] : { stay: neurons, lost: [], added: [] }
    const names: Bilingual[] = [
      { en: 'Not changed', ko: '그대로 둔 세포' },
      { en: 'Less ARID1B', ko: 'ARID1B를 줄임' },
      { en: 'Less TBR1', ko: 'TBR1을 줄임' },
    ]
    const rim = (color: string, width: number) =>
      `<ellipse cx="${x}" cy="${DISH.y}" rx="${DISH.rx}" ry="${DISH.ry}" fill="none" stroke="${color}" stroke-width="${width}"/>`
    return fade(
      phase(time, start, start + 0.5),
      rim(COLOR.dim, 1.4) +
        fade(d ? phase(time, SAME, SAME + 0.5) : 0, rim(COLOR.pink, 2.2)) +
        draw([...stay, ...glia], 1) +
        draw(lost, 1 - phase(time, start + 0.8, start + 1.4)) +
        draw(added, phase(time, start + 1.3, start + 2)) +
        label(x, DISH.label, names[d], { anchor: 'middle', color: COLOR.ink })
    )
  }

  function key(time: number): string {
    const y = 190
    const sample = (x: number, neuron: boolean) => drawCell({ x: 0, y: 0, neuron, turn: 0.5 }, x, y - 4, 1)
    return fade(
      phase(time, TEST, TEST + 0.5),
      label(8, y, { en: 'Test: mouse brain cells in a dish', ko: '실험: 배양 접시의 생쥐 뇌세포' }) +
        sample(292, true) + label(306, y, { en: 'Neuron', ko: '신경세포' }) +
        sample(392, false) + label(404, y, { en: 'Glia', ko: '교세포' })
    )
  }

  return {
    seconds: END,
    draw: (time) =>
      brain(time) + funnel(time) + point(time) + regulators(time) + development(time) + motif(time) + range(3).map((d) => dish(time, d)).join('') + key(time),
    caption(time) {
      if (time < OUT + 0.4) return { en: 'Five autism-linked regulators in the developing cortex', ko: '발달하는 대뇌 피질에 함께 나타나는 자폐 관련 조절 단백질 다섯 가지' }
      if (time < POINT) return { en: 'All five gather at one place, just before a gene', ko: '유전자 바로 앞의 한 지점으로 모이는 다섯 가지' }
      if (time < NETWORK) return { en: 'About 12,000 such shared points in the genome', ko: '유전체의 약 12,000곳에서 나타나는 공통 지점' }
      if (time < LETTER) return { en: 'Shared genes, most autism genes included, as neurons form', ko: '신경세포가 만들어질 때 활동하는 공통 유전자, 자폐 유전자도 대부분 포함' }
      if (time < TEST) return { en: 'A motif: a short DNA pattern common at the shared points', ko: '공통 지점의 DNA에 자주 나타나는 짧은 글자 배열, 모티프' }
      if (time < LOWER[0]) return { en: 'The test: lowering one regulator at a time', ko: '조절 단백질을 하나씩 줄여 보는 실험' }
      if (time < LOWER[1]) return { en: 'Less ARID1B: fewer neurons and more glia', ko: 'ARID1B를 줄인 뒤 줄어든 신경세포와 늘어난 교세포' }
      if (time < SAME) return { en: 'Less TBR1: again fewer neurons and more glia', ko: 'TBR1을 줄인 뒤에도 줄어든 신경세포와 늘어난 교세포' }
      return { en: 'Lowering either one led to the same kind of change', ko: '둘 중 어느 하나를 줄여도 같은 방향으로 일어난 변화' }
    },
  }
}
