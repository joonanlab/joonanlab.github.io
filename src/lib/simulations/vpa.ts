/**
 * Prenatal VPA, Rnf146 and social behaviour in mice, after Park et al. (2023), Experimental &
 * Molecular Medicine.
 *
 * Three groups of simulated mice: control, exposed to VPA in the womb, and ordinary adults with
 * more Rnf146 in the prefrontal cortex. Each mouse walks through the three-chamber box of the
 * paper between a familiar and a new mouse. Only how long it stays at each side differs between
 * the groups: controls stay longer with the new mouse, the other two show no preference. The
 * bars are group means and the walk on screen is the mouse closest to its group mean. The two
 * control groups of the paper (saline, eGFP) are drawn as one.
 *
 * Below, Rnf146 is raised by the measured change (log2 fold change 0.72) in VPA-exposed mice and
 * doubled in the third group (an assumed value). Rnf146 breaks down Axin, and Axin is needed to
 * put the phosphate tag on beta-catenin, so more Rnf146 leaves fewer tags. The total amount of
 * beta-catenin stays the same, as it did not differ significantly in the paper. The number of
 * tags is simulated, not measured.
 */
import {
  COLOR, HALO, area, arrow, box, dots, label, line, mean, mix, n1, normal, phase, range, shuffle, type Bilingual, type Random, type Scene,
} from './core'

/** Length of one test, in steps. */
const STEPS = 600
const CROSSING = 36

interface Group {
  name: Bilingual
  /** Number of mice, as in the paper. */
  mice: number
  /** Mean stay near the familiar and the new mouse, in steps. */
  stay: [number, number]
  /** Amount of Rnf146 relative to control. */
  rnf146: number
}

const GROUPS: Group[] = [
  { name: { en: 'Control', ko: '대조군' }, mice: 19, stay: [58, 150], rnf146: 1 },
  { name: { en: 'VPA in the womb', ko: '태아기 VPA 노출' }, mice: 20, stay: [100, 100], rnf146: 2 ** 0.72 },
  { name: { en: 'Only Rnf146 raised', ko: 'Rnf146만 늘림' }, mice: 11, stay: [100, 100], rnf146: 2 },
]
const RNF146 = 5
const CATENIN = 12

/** Half the width of a column. */
const HALF = 72
const CHAMBER = { top: 26, h: 78, wall: 24, door: 17, gap: 9 }
const CUP = { x: 45, y: -10, r: 10 }
const TIME = { y: 124, h: 9 }
const BRAIN = 169
const CELL = { top: 188, h: 70 }
/** The boxes stand lower while there is nothing under them. */
const LOW = 62

/** Start times in seconds. */
const PUPS = 2.1
const TEST = 5.2
const RUN = 5.6
const INSIDE = 11.4
const EXTRA = 12.8
const THIRD = 16.6
const RAISE = 18
const TEST_THREE = 20.6
const END = 27.6

/** Share of beta-catenin with a tag, from the amount of Rnf146: Axin is made at a steady rate and Rnf146 breaks it down. */
function tagged(rnf146: number): number {
  const axin = 1 / (0.25 + rnf146)
  const bound = (axin / 0.6) ** 2
  return bound / (1 + bound)
}

type Point = [number, number]

/** One mouse in the box, measured from the centre of the box. `side` is the side it visits first. */
function walk(stay: [number, number], side: number, random: Random) {
  const path: Point[] = []
  const near = [[0], [0]]
  /** The way out of the side it is in: around the cup, then straight to the door. */
  let leave: Point[] = [[0, CHAMBER.door]]
  const add = (p: Point, at: number | null) => {
    path.push(p)
    near.forEach((n, s) => n.push(n[n.length - 1] + (at === s ? 1 : 0)))
  }
  while (path.length < STEPS) {
    const sign = side ? 1 : -1
    let angle = Math.PI / 2 + sign * 0.7 * random()
    const spot = (a: number): Point => [sign * CUP.x + 17 * Math.cos(a), CUP.y + 17 * Math.sin(a)]
    const route: Point[] = [...leave, [sign * (CHAMBER.wall + 7), CHAMBER.door - 1], spot(angle)]
    const legs = route.slice(1).map((p, i) => Math.hypot(p[0] - route[i][0], p[1] - route[i][1]))
    const whole = legs.reduce((a, b) => a + b, 0)
    for (let k = 1; k <= CROSSING; k++) {
      let left = (whole * k) / CROSSING
      let i = 0
      while (i < legs.length - 1 && left > legs[i]) left -= legs[i++]
      const t = Math.min(1, left / legs[i])
      add([mix(route[i][0], route[i + 1][0], t), mix(route[i][1], route[i + 1][1], t)], null)
    }
    // A stay is the sum of twelve exponential times: it varies, but is rarely very short or long.
    const length = Math.round((stay[side] / 12) * range(12).reduce((sum) => sum - Math.log(1 - random()), 0))
    let turn = 0
    for (let k = 0; k < length; k++) {
      turn = 0.94 * turn + 0.014 * normal(random)
      angle += turn
      add(spot(angle), side)
    }
    const exit = Math.PI / 2 + sign * 0.5
    const back = Math.atan2(Math.sin(exit - angle), Math.cos(exit - angle))
    leave = [...range(9).map((i) => spot(angle + (back * i) / 8)), [sign * (CHAMBER.wall + 7), CHAMBER.door - 1]]
    side = 1 - side
  }
  return { path: path.slice(0, STEPS), near }
}

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

const place = (x: number, y: number, scale: number, turn: number, markup: string) =>
  `<g transform="translate(${n1(x)} ${n1(y)}) rotate(${n1(turn)}) scale(${scale.toFixed(3)})">${markup}</g>`

/** A mouse from above, nose to the right. */
function above(x: number, y: number, turn: number, color: string): string {
  return place(
    x, y, 1, turn,
    line('M-6 0C-8 -3 -10 3 -12.5 0', color, 1.1) +
      `<ellipse cx="-1" cy="0" rx="6.4" ry="4" fill="${color}" stroke="${COLOR.bg}" stroke-width="0.8"/>` +
      area('M3 -3C6 -3 8.5 -1 9.5 0C8.5 1 6 3 3 3z', color) +
      `<circle cx="3.6" cy="-3" r="1.9" fill="${color}"/><circle cx="3.6" cy="3" r="1.9" fill="${color}"/>`
  )
}

/** A mouse from the side, nose to the right. */
function aside(x: number, y: number, scale: number, fill: string): string {
  return place(
    x, y, scale, 0,
    line('M-38 15C-56 20 -58 2 -72 8', COLOR.soft, 2.4) +
      area('M-41 19C-48 -8 -24 -27 4 -25C18 -24 26 -18 33 -14C42 -10 50 -2 56 6C53 12 45 14 36 15L31 20z', fill, `stroke="${COLOR.soft}" stroke-width="1.6" stroke-linejoin="round"`) +
      `<circle cx="28" cy="-17" r="7.5" fill="${fill}" stroke="${COLOR.soft}" stroke-width="1.6"/>` +
      `<circle cx="43" cy="-1" r="1.9" fill="${COLOR.ink}"/>`
  )
}

/** A syringe with its needle tip at (0, 0), lying to the left. */
const syringe = (x: number, y: number, turn: number, level: number, color: string) =>
  place(
    x, y, 1, turn,
    line('M0 0H-13', COLOR.soft, 1) +
      area(box(-35, -4, 22 * level, 8), color, `transform="translate(${n1(22 * (1 - level))} 0)"`) +
      line(`${box(-35, -4, 22, 8)}M${n1(-35 + 22 * (1 - level))} 0H-41M-41 -4V4`, COLOR.soft, 1.1)
  )

export function create(random: Random): Scene {
  const groups = GROUPS.map((group) => {
    const all = range(group.mice).map((i) => walk(group.stay, i % 2, random))
    const near = [0, 1].map((side) => range(STEPS + 1).map((k) => mean(all.map((m) => m.near[side][k]))))
    const share = (n: number[][]) => n[1][STEPS] / (n[0][STEPS] + n[1][STEPS])
    const typical = all.reduce((a, b) => (Math.abs(share(b.near) - share(near)) < Math.abs(share(a.near) - share(near)) ? b : a))
    return {
      ...group,
      near,
      path: typical.path,
      extra: Math.round(RNF146 * group.rnf146) - RNF146,
      tags: Math.round(CATENIN * tagged(group.rnf146)),
    }
  })
  // The longest bar of the three groups fills half a column.
  const longest = Math.max(...groups.flatMap((g) => g.near.map((n) => n[STEPS])))
  const order = shuffle(range(CATENIN), random)
  const rank = range(CATENIN).map((i) => order.indexOf(i))
  const drops = range(9).map((): Point => [random() - 0.5, random() - 0.5])

  /** Two pregnant mice, one given VPA, and their young. */
  function pregnancy(time: number): string {
    const mothers = [130, 350].map((x, g) => {
      const press = phase(time, 0.7, 1.5)
      const embryos = range(4).map((i): Point => [x - 27 + 14 * i, 78 + (i % 2 ? 4 : 0)])
      const spread = phase(time, 0.9, 2.1)
      const flow = drops.map(([a, b], i): Point => {
        const [ex, ey] = embryos[i % 4]
        return [mix(x + 2, ex + 7 * a, spread), mix(56, ey + 6 * b, spread)]
      })
      const pups = range(3).map((i) => {
        const born = phase(time, PUPS + 0.15 * i, PUPS + 0.5 + 0.15 * i)
        const size = mix(0.14, 0.46, phase(time, PUPS + 0.3, PUPS + 1.9))
        return fade(born, aside(x - 46 + 46 * i, 214 - 9 * (size - 0.14), size, COLOR.faint))
      })
      return (
        aside(x, 74, 1, COLOR.faint) +
        embryos.map(([ex, ey]) => `<ellipse cx="${n1(ex)}" cy="${n1(ey)}" rx="5.5" ry="4.2" fill="${COLOR.dim}" stroke="${COLOR.soft}" stroke-width="0.8"/>`).join('') +
        fade(phase(time, 0.8, 1), dots(flow, 1.5, g ? COLOR.ink : COLOR.dim)) +
        syringe(x + 2, 51, 38, 1 - 0.8 * press, g ? COLOR.ink : COLOR.dim) +
        label(x - 40, 24, g ? 'VPA' : { en: 'Saline', ko: '식염수' }, { anchor: 'end', color: g ? COLOR.ink : COLOR.soft }) +
        fade(phase(time, PUPS - 0.3, PUPS), line(arrow([x, 146], [x, 180], 5), COLOR.dim, 1.2)) +
        pups.join('')
      )
    })
    return (
      mothers.join('') +
      label(240, 126, { en: 'Day 10 of pregnancy', ko: '임신 10일째' }, { anchor: 'middle' }) +
      fade(phase(time, PUPS + 0.9, PUPS + 1.3), label(240, 254, { en: 'Young mice, 6–7 weeks after birth', ko: '태어난 지 6~7주 된 새끼' }, { anchor: 'middle' }))
    )
  }

  /** The three-chamber box, the mouse in it and the time it spent at each side. */
  function chamber(g: number, x: number, y: number, k: number): string {
    const { path, near } = groups[g]
    const top = y + CHAMBER.top
    const middle = top + CHAMBER.h / 2
    const door = middle + CHAMBER.door
    const bottom = top + CHAMBER.h
    const walls = [-1, 1]
      .map((s) => `M${n1(x + s * CHAMBER.wall)} ${n1(top)}V${n1(door - CHAMBER.gap)}M${n1(x + s * CHAMBER.wall)} ${n1(door + CHAMBER.gap)}V${n1(bottom)}`)
      .join('')
    const cups = [-1, 1]
      .map((s) => {
        const [cx, cy] = [x + s * CUP.x, middle + CUP.y]
        return (
          `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="${CUP.r + 1.5}" fill="${COLOR.bg}" stroke="${COLOR.soft}" stroke-width="1.3" stroke-dasharray="2 1.8"/>` +
          place(cx, cy, 0.72, 0, above(s > 0 ? 1.5 : 2.5, 0, s > 0 ? 160 : 20, s > 0 ? COLOR.ink : COLOR.dim))
        )
      })
      .join('')
    const at = Math.min(STEPS - 1, Math.floor(k))
    const trail = range(Math.floor(at / 5)).map((i): Point => [x + path[i * 5][0], middle + path[i * 5][1]])
    const [now, before, after] = [path[at], path[Math.max(0, at - 5)], path[Math.min(STEPS - 1, at + 5)]]
    const turn = k <= 0 ? 0 : (Math.atan2(after[1] - before[1], after[0] - before[0]) * 180) / Math.PI
    const width = (side: number) => (near[side][Math.min(STEPS, Math.floor(k))] / longest) * (HALF - 2)
    const bar = y + TIME.y
    return (
      line(box(x - HALF, top, 2 * HALF, CHAMBER.h) + walls, COLOR.soft, 1.3) +
      // Places where the mouse stayed longer build up, as in the heat maps of the paper.
      range(6).map((layer) => dots(trail.filter((_, i) => i % 6 === layer), 3.4, COLOR.soft, 'opacity="0.17"')).join('') +
      cups +
      above(x + now[0], middle + now[1], turn, COLOR.ink) +
      label(x - 37, bottom + 14, { en: 'Familiar', ko: '아는 마우스' }, { anchor: 'middle' }) +
      label(x + 37, bottom + 14, { en: 'New', ko: '낯선 마우스' }, { anchor: 'middle', color: COLOR.ink }) +
      area(box(x - 1 - width(0), bar, width(0), TIME.h), COLOR.dim) +
      area(box(x + 1, bar, width(1), TIME.h), COLOR.ink) +
      line(`M${n1(x)} ${n1(bar - 3)}V${n1(bar + TIME.h + 3)}`, COLOR.soft, 1)
    )
  }

  /** Rnf146 and beta-catenin in the prefrontal cortex; `rise` goes from the control level to the level of the group. */
  function inside(g: number, x: number, shown: number, rise: number): string {
    const { extra, tags } = groups[g]
    const usual = groups[0].tags
    const spot: Point = [x + 13, BRAIN - 1]
    const outline = area(
      `M${n1(x + 24)} ${BRAIN + 5}c4 -3 2 -8 -4 -8c-3 -9 -22 -11 -30 -5c-4 -4 -14 -2 -13 6c-1 8 7 9 12 8l4 4l8 -2c6 2 13 2 17 -2z`,
      COLOR.faint, `stroke="${COLOR.soft}" stroke-width="1.1" stroke-linejoin="round"`
    )
    const proteins = range(RNF146 + extra)
      .map((i) => {
        const size = i < RNF146 ? 1 : phase(rise, ((i - RNF146) / extra) * 0.45, ((i - RNF146) / extra) * 0.45 + 0.15)
        return size > 0 ? `<circle cx="${n1(x - 13 + 8.4 * i)}" cy="${CELL.top + 16}" r="${n1(3.8 * size)}" fill="${COLOR.pink}"/>` : ''
      })
      .join('')
    const catenin = range(CATENIN)
      .map((i) => {
        const [cx, cy] = [x + 2 + 12.3 * (i % 6), CELL.top + 38 + 15 * Math.floor(i / 6)]
        const lost = rank[i] >= tags && rank[i] < usual ? phase(rise, 0.55 + 0.3 * ((rank[i] - tags) / (usual - tags)), 0.7 + 0.3 * ((rank[i] - tags) / (usual - tags))) : 0
        const on = rank[i] < usual ? 1 - lost : 0
        return (
          `<circle cx="${n1(cx)}" cy="${cy}" r="5.4" fill="none" stroke="${COLOR.soft}" stroke-width="1.1"/>` +
          fade(on, `<circle cx="${n1(cx)}" cy="${cy}" r="5.4" fill="${COLOR.ink}"/><text x="${n1(cx)}" y="${cy + 3.2}" text-anchor="middle" font-size="9" font-weight="700" fill="${COLOR.bg}">P</text>`)
        )
      })
      .join('')
    return fade(
      shown,
      line(`M${n1(spot[0])} ${BRAIN}L${n1(x - HALF)} ${CELL.top}M${n1(spot[0])} ${BRAIN}L${n1(x + HALF)} ${CELL.top}`, COLOR.dim, 0.8) +
        outline +
        `<circle cx="${n1(spot[0])}" cy="${spot[1]}" r="3.8" fill="${COLOR.pink}"/>` +
        area(box(x - HALF, CELL.top, 2 * HALF, CELL.h), COLOR.bg, `stroke="${COLOR.dim}"`) +
        label(x - HALF + 4, CELL.top + 20, 'Rnf146', { color: COLOR.pink }) +
        label(x - HALF + 4, CELL.top + 50, 'β-catenin') +
        proteins +
        catenin
    )
  }

  function draw(time: number): string {
    const early = 1 - phase(time, TEST - 0.8, TEST - 0.4)
    if (early > 0) return fade(early, pregnancy(time))
    const boxes = phase(time, TEST - 0.4, TEST)
    const y = LOW * (1 - phase(time, INSIDE - 0.4, INSIDE + 0.4))
    const third = phase(time, THIRD, THIRD + 0.8)
    const xs = [mix(130, 80, third), mix(350, 240, third), 400]
    const k = ((time - TEST) / RUN) * STEPS
    const late = ((time - TEST_THREE) / RUN) * STEPS
    const shown = phase(time, INSIDE + 0.3, INSIDE + 0.8)
    const joined = phase(time, THIRD + 0.6, THIRD + 1.1)
    let out = ''
    xs.forEach((x, g) => {
      const last = g === 2
      if (last && joined <= 0) return
      out += fade(
        last ? joined : boxes,
        label(x, y + 16, GROUPS[g].name, { anchor: 'middle', color: COLOR.ink }) + chamber(g, x, y, Math.max(0, last ? late : k))
      )
      const start = last ? RAISE : EXTRA
      out += inside(g, x, last ? joined : shown, phase(time, start, start + 2.4))
    })
    // More Rnf146 is brought into the prefrontal cortex of the third group.
    const needle = phase(time, RAISE - 0.8, RAISE - 0.4) * (1 - phase(time, RAISE + 1.4, RAISE + 1.8))
    out += fade(needle, syringe(xs[2] + 15, BRAIN - 3, 180 - 24, 1 - 0.85 * phase(time, RAISE - 0.3, RAISE + 1), COLOR.pink))
    return (
      out +
      fade(boxes, label(240, y + 148, { en: 'Time near each mouse', ko: '곁에 머문 시간' }, { anchor: 'middle', extra: HALO })) +
      fade(
        shown,
        label(8, 282, { en: 'Prefrontal cortex: Wnt/β-catenin signal', ko: '전전두엽의 Wnt/β-catenin 신호' }) +
          label(472, 282, { en: 'P: tag for breakdown', ko: 'P: 분해하라는 표시' }, { anchor: 'end' })
      )
    )
  }

  return {
    seconds: END,
    draw,
    caption(time) {
      if (time < TEST - 0.4) return { en: 'Mice exposed to VPA in the womb', ko: '어미 배 속에서 VPA에 노출된 마우스' }
      if (time < INSIDE) return { en: 'Control mice prefer the new mouse; VPA-exposed mice do not', ko: '낯선 마우스를 더 찾는 대조군과 그렇지 않은 VPA 노출 마우스' }
      if (time < THIRD) return { en: 'VPA-exposed mice: more Rnf146, altered Wnt/β-catenin signal', ko: 'VPA 노출 마우스: Rnf146 증가와 Wnt/β-catenin 신호 변화' }
      if (time < TEST_THREE) return { en: 'Raising only Rnf146 in ordinary adult mice', ko: '평범한 어른 마우스에서 Rnf146만 늘린 실험' }
      return { en: 'Raising only Rnf146 also ends the preference for the new mouse', ko: 'Rnf146만 늘려도 사라지는 낯선 마우스에 대한 선호' }
    },
  }
}
