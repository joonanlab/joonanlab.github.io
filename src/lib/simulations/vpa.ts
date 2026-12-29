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
  COLOR,
  HALO,
  area,
  arrow,
  clamp,
  dots,
  easeOutBack,
  label,
  line,
  mean,
  mix,
  n1,
  normal,
  phase,
  phaseInOut,
  phaseOut,
  range,
  shuffle,
  type Bilingual,
  type Random,
  type Scene,
} from './core'
import { VPA_DEFS } from './motifs/vpa'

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
const CHAMBER = { top: 24, h: 74, wall: 24, door: 15, gap: 9 }
const CUP = { x: 45, y: -10, r: 10.5 }
const TIME = { y: 118, h: 8 }
const BRAIN = { y: 166, scale: 0.185, pfcX: 17.0, pfcY: -6.0 }
const CELL = { top: 194, h: 68 }
/** The boxes stand vertically centered while there is nothing under them. */
const LOW = 54

/** Start times in seconds. */
const PUPS = 2.3
const TEST = 5.4
const RUN = 5.6
const INSIDE = 11.4
const EXTRA = 12.8
const THIRD = 16.8
const RAISE = 18.2
const TEST_THREE = 20.8
const END = 27.8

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

const placeMotif = (
  id: string,
  x: number,
  y: number,
  scale: number,
  { turn = 0, color, extra = '' }: { turn?: number; color?: string; extra?: string } = {}
) => {
  const rot = turn ? ` rotate(${n1(turn)})` : ''
  const col = color ? ` color="${color}"` : ''
  return `<use href="#${id}" transform="translate(${n1(x)} ${n1(y)})${rot} scale(${scale.toFixed(4)})"${col} ${extra}/>`
}

/** A mouse from above, nose to the right, drawn from the refined Nano Banana 3 vector. */
function above(x: number, y: number, turn: number, color: string, scale = 0.104): string {
  return placeMotif('vpa-mouse-top', x, y, scale, { turn, color })
}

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

  /** Act 1: Two pregnant mice (saline vs VPA) and their young growing to 6–7 weeks. */
  function pregnancy(time: number): string {
    const mothers = [122, 358].map((x, g) => {
      const isVpa = g === 1
      const approach = phaseOut(time, 0.25, 0.85)
      const press = phaseInOut(time, 0.85, 1.85)
      const spread = phaseOut(time, 1.0, 2.25)
      const tint = isVpa ? phase(time, 1.35, 2.35) : 0

      const syrTipX = x - 3 + mix(12, 0, approach)
      const syrTipY = 72 + mix(-8, 0, approach)
      // Three embryo centers inside the uterine window of vpa-pregnant at scale 0.36
      const uterus: Point[] = [
        [x - 6, 80],
        [x - 11, 93],
        [x + 2, 89],
      ]
      const flow = drops.map(([a, b], i): Point => {
        const [ex, ey] = uterus[i % uterus.length]
        return [mix(syrTipX, ex + 8 * a, spread), mix(syrTipY, ey + 6 * b, spread)]
      })
      const pups = range(3).map((i) => {
        const born = phaseOut(time, PUPS + 0.16 * i, PUPS + 0.65 + 0.16 * i)
        const grow = phaseInOut(time, PUPS + 0.25 + 0.1 * i, PUPS + 2.0)
        const scale = mix(0.026, 0.056, grow)
        const px = x - 52 + 52 * i
        const py = 216 - 5 * grow
        return fade(born, placeMotif('vpa-mouse-side', px, py, scale))
      })

      // For VPA, smoothly overlay a pink-tinted embryo layer while keeping pure 6-token colours.
      const motherSvg =
        placeMotif('vpa-pregnant', x, 84, 0.36, { color: COLOR.dim }) +
        (tint > 0 ? fade(tint, placeMotif('vpa-pregnant', x, 84, 0.36, { color: COLOR.pink })) : '')

      const syrOut = phaseOut(time, 2.35, 2.95)
      const syrOpacity = phaseOut(time, 0.15, 0.6) * (1 - syrOut)
      const arrowProg = phaseOut(time, PUPS - 0.35, PUPS + 0.15)
      const pupsReady = phaseOut(time, PUPS + 0.4, PUPS + 1.0)

      return (
        label(x - 36, 26, isVpa ? 'VPA' : { en: 'Saline', ko: '식염수' }, {
          anchor: 'middle',
          color: isVpa ? COLOR.pink : COLOR.soft,
          role: 'head',
        }) +
        motherSvg +
        fade(
          phase(time, 0.95, 1.2) * (1 - phase(time, 2.2, 2.7)),
          dots(flow, 1.7, isVpa ? COLOR.pink : COLOR.soft, 'opacity="0.85"')
        ) +
        fade(
          syrOpacity,
          placeMotif('vpa-syringe', syrTipX - 3 * press + 10 * syrOut, syrTipY + 2 * press - 7 * syrOut, 0.205, {
            color: isVpa ? COLOR.pink : COLOR.dim,
          })
        ) +
        fade(arrowProg, line(arrow([x, 146], [x, 178], 4.5), COLOR.dim, 1.1)) +
        pups.join('') +
        (isVpa && pupsReady > 0
          ? fade(pupsReady, line(`M${n1(x - 72)} 237H${n1(x + 72)}`, COLOR.pink, 1, 'stroke-opacity="0.45"'))
          : '')
      )
    })

    return (
      mothers.join('') +
      label(240, 134, { en: 'Day 10 of pregnancy', ko: '임신 10일째' }, { anchor: 'middle', color: COLOR.soft, role: 'meta' }) +
      fade(
        phaseOut(time, PUPS + 0.85, PUPS + 1.35),
        label(240, 260, { en: 'Young mice, 6–7 weeks after birth', ko: '태어난 지 6~7주 된 새끼' }, {
          anchor: 'middle',
          color: COLOR.soft,
          role: 'meta',
        })
      )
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
      .map(
        (s) =>
          `M${n1(x + s * CHAMBER.wall)} ${n1(top)}V${n1(door - CHAMBER.gap)}M${n1(x + s * CHAMBER.wall)} ${n1(door + CHAMBER.gap)}V${n1(bottom)}`
      )
      .join('')
    // Subtle shading in the "new mouse" side chamber to anchor the comparison cleanly.
    const novelTint = `<rect x="${n1(x + CHAMBER.wall)}" y="${n1(top)}" width="${n1(HALF - CHAMBER.wall)}" height="${CHAMBER.h}" fill="${COLOR.ink}" fill-opacity="0.035"/>`

    const cups = [-1, 1]
      .map((s) => {
        const [cx, cy] = [x + s * CUP.x, middle + CUP.y]
        return (
          `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="${CUP.r + 1.8}" fill="${COLOR.bg}" stroke="${s > 0 ? COLOR.soft : COLOR.dim}" stroke-width="1.15" stroke-dasharray="2.2 1.8"/>` +
          `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="${CUP.r - 1.2}" fill="none" stroke="${COLOR.faint}" stroke-width="0.6"/>` +
          above(cx + (s > 0 ? -0.5 : 0.5), cy, s > 0 ? 158 : 22, s > 0 ? COLOR.ink : COLOR.dim, 0.066)
        )
      })
      .join('')

    const at = Math.min(STEPS - 1, Math.floor(k))
    const trail = range(Math.floor(at / 5)).map((i): Point => [x + path[i * 5][0], middle + path[i * 5][1]])
    const recentStart = Math.max(0, at - 48)
    const ribbon =
      at > 2
        ? 'M' +
          range(Math.floor((at - recentStart) / 3) + 1)
            .map((j) => {
              const p = path[Math.min(at, recentStart + j * 3)]
              return `${n1(x + p[0])} ${n1(middle + p[1])}`
            })
            .join('L')
        : ''
    const [now, before, after] = [path[at], path[Math.max(0, at - 5)], path[Math.min(STEPS - 1, at + 5)]]
    const turn = k <= 0 ? 0 : (Math.atan2(after[1] - before[1], after[0] - before[0]) * 180) / Math.PI
    const width = (side: number) => (near[side][Math.min(STEPS, Math.floor(k))] / longest) * (HALF - 3)
    const bar = y + TIME.y

    return (
      novelTint +
      `<rect x="${n1(x - HALF)}" y="${n1(top)}" width="${2 * HALF}" height="${CHAMBER.h}" rx="2.5" fill="none" stroke="${COLOR.soft}" stroke-width="1.2"/>` +
      line(walls, COLOR.soft, 1.15) +
      // Density build-up where the mouse stays longer, plus a fine recent trajectory trace.
      range(6)
        .map((layer) => dots(trail.filter((_, i) => i % 6 === layer), 3.3, COLOR.soft, 'opacity="0.14"'))
        .join('') +
      line(ribbon, COLOR.soft, 0.85, 'stroke-opacity="0.28"') +
      cups +
      above(x + now[0], middle + now[1], turn, COLOR.ink, 0.104) +
      label(x - 38, bottom + 13, { en: 'Familiar', ko: '아는 마우스' }, { anchor: 'middle', color: COLOR.soft, role: 'meta' }) +
      label(x + 38, bottom + 13, { en: 'New', ko: '낯선 마우스' }, { anchor: 'middle', color: COLOR.ink, role: 'meta' }) +
      `<rect x="${n1(x - 1.5 - width(0))}" y="${n1(bar)}" width="${n1(width(0))}" height="${TIME.h}" rx="1.5" fill="${COLOR.dim}"/>` +
      `<rect x="${n1(x + 1.5)}" y="${n1(bar)}" width="${n1(width(1))}" height="${TIME.h}" rx="1.5" fill="${COLOR.ink}"/>` +
      line(`M${n1(x)} ${n1(bar - 2.5)}V${n1(bar + TIME.h + 2.5)}`, COLOR.soft, 0.9)
    )
  }

  /** Rnf146 and beta-catenin in the prefrontal cortex; `rise` goes from the control level to the level of the group. */
  function inside(g: number, x: number, shown: number, rise: number): string {
    const { extra, tags } = groups[g]
    const usual = groups[0].tags
    const spot: Point = [x + BRAIN.pfcX, BRAIN.y + BRAIN.pfcY]
    const isElevated = g > 0 && rise > 0.05

    const calloutBeam = area(
      `M${n1(spot[0])} ${n1(spot[1] + 2)}L${n1(x - HALF + 1)} ${CELL.top}H${n1(x + HALF - 1)}Z`,
      isElevated ? COLOR.pink : COLOR.soft,
      `fill-opacity="${isElevated ? '0.06' : '0.035'}"`
    )
    const calloutLines = line(
      `M${n1(spot[0])} ${n1(spot[1] + 2)}L${n1(x - HALF + 1)} ${CELL.top}M${n1(spot[0])} ${n1(spot[1] + 2)}L${n1(x + HALF - 1)} ${CELL.top}`,
      COLOR.dim,
      0.75,
      'stroke-opacity="0.7"'
    )

    const proteins = range(RNF146 + extra)
      .map((i) => {
        const raw = i < RNF146 ? 1 : clamp((rise - ((i - RNF146) / extra) * 0.45) / 0.18)
        const size = i < RNF146 ? 1 : raw <= 0 ? 0 : easeOutBack(raw, 1.2)
        return size > 0
          ? `<circle cx="${n1(x - 21 + 8.6 * i)}" cy="${CELL.top + 17}" r="${n1(3.5 * size)}" fill="${COLOR.pink}"/>`
          : ''
      })
      .join('')

    const catenin = range(CATENIN)
      .map((i) => {
        const [cx, cy] = [x - 4 + 12.6 * (i % 6), CELL.top + 40 + 15.5 * Math.floor(i / 6)]
        const lost =
          rank[i] >= tags && rank[i] < usual
            ? phaseOut(rise, 0.52 + 0.3 * ((rank[i] - tags) / (usual - tags)), 0.72 + 0.3 * ((rank[i] - tags) / (usual - tags)))
            : 0
        const on = rank[i] < usual ? 1 - lost : 0
        return (
          `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="5.2" fill="none" stroke="${COLOR.soft}" stroke-width="1"/>` +
          fade(
            on,
            `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="5.2" fill="${COLOR.ink}"/>` +
              `<text x="${n1(cx)}" y="${n1(cy + 3.1)}" text-anchor="middle" font-size="8.5" font-weight="700" fill="${COLOR.bg}">P</text>`
          )
        )
      })
      .join('')

    return fade(
      shown,
      calloutBeam +
        calloutLines +
        placeMotif('vpa-brain', x, BRAIN.y, BRAIN.scale) +
        `<circle cx="${n1(spot[0])}" cy="${n1(spot[1])}" r="${n1(5.8 + 1.4 * rise)}" fill="${COLOR.pink}" fill-opacity="${(0.18 + 0.14 * rise).toFixed(2)}"/>` +
        `<circle cx="${n1(spot[0])}" cy="${n1(spot[1])}" r="2.7" fill="${COLOR.pink}"/>` +
        `<rect x="${n1(x - HALF)}" y="${CELL.top}" width="${2 * HALF}" height="${CELL.h}" rx="3" fill="${COLOR.bg}" stroke="${COLOR.dim}" stroke-width="0.9"/>` +
        `<rect x="${n1(x - HALF)}" y="${CELL.top}" width="${2 * HALF}" height="${CELL.h}" rx="3" fill="${COLOR.faint}" fill-opacity="0.14"/>` +
        line(`M${n1(x - HALF + 6)} ${CELL.top + 30}H${n1(x + HALF - 6)}`, COLOR.faint, 0.75) +
        label(x - HALF + 6, CELL.top + 20.5, 'Rnf146', { color: COLOR.pink, role: 'meta' }) +
        label(x - HALF + 6, CELL.top + 51, 'β-catenin', { color: COLOR.soft, role: 'meta' }) +
        proteins +
        catenin
    )
  }

  function render(time: number): string {
    // Smooth crossfade between Act 1 (pregnancy) and Act 2 (three-chamber), eliminating any dark flash.
    const early = 1 - phaseInOut(time, TEST - 0.55, TEST + 0.05)
    const boxes = phaseInOut(time, TEST - 0.35, TEST + 0.2)
    let out = early > 0 ? fade(early, pregnancy(time)) : ''
    if (boxes <= 0) return out

    const y = LOW * (1 - phaseInOut(time, INSIDE - 0.35, INSIDE + 0.55))
    const third = phaseInOut(time, THIRD, THIRD + 0.9)
    const xs = [mix(130, 80, third), mix(350, 240, third), 400]
    const k = ((time - TEST) / RUN) * STEPS
    const late = ((time - TEST_THREE) / RUN) * STEPS
    const shown = phaseOut(time, INSIDE + 0.35, INSIDE + 0.9)
    const joined = phaseOut(time, THIRD + 0.55, THIRD + 1.15)

    xs.forEach((x, g) => {
      const last = g === 2
      if (last && joined <= 0) return
      out += fade(
        last ? joined : boxes,
        label(x, y + 15, GROUPS[g].name, { anchor: 'middle', color: COLOR.ink, role: 'head' }) +
          chamber(g, x, y, Math.max(0, last ? late : k))
      )
      const start = last ? RAISE : EXTRA
      out += inside(g, x, last ? joined : shown, phaseInOut(time, start, start + 2.4))
    })

    // Stereotaxic-like delivery of Rnf146 directly into the prefrontal cortex of the third group.
    const syrIn = phaseOut(time, RAISE - 0.85, RAISE - 0.35)
    const syrOut = 1 - phaseOut(time, RAISE + 1.35, RAISE + 1.85)
    const needle = syrIn * syrOut
    if (needle > 0) {
      const push = phaseInOut(time, RAISE - 0.3, RAISE + 1.0)
      const tx = xs[2] + BRAIN.pfcX + mix(9, 1, syrIn) - 1.5 * push
      const ty = BRAIN.y + BRAIN.pfcY + mix(-6, -1, syrIn) + 1 * push
      out += fade(needle, placeMotif('vpa-syringe', tx, ty, 0.142, { color: COLOR.pink }))
    }

    return (
      out +
      fade(
        boxes,
        label(240, y + 139, { en: 'Time near each mouse', ko: '곁에 머문 시간' }, {
          anchor: 'middle',
          color: COLOR.soft,
          role: 'meta',
          extra: HALO,
        })
      ) +
      fade(
        shown,
        label(8, 285, { en: 'Prefrontal cortex: Wnt/β-catenin signal', ko: '전전두엽의 Wnt/β-catenin 신호' }, {
          color: COLOR.soft,
          role: 'meta',
        }) +
          label(472, 285, { en: 'P: tag for breakdown', ko: 'P: 분해하라는 표시' }, {
            anchor: 'end',
            color: COLOR.soft,
            role: 'meta',
          })
      )
    )
  }

  return {
    seconds: END,
    defs: VPA_DEFS,
    draw: (time, includeDefs = true) => (includeDefs ? `<defs>${VPA_DEFS}</defs>` : '') + render(time),
    caption(time) {
      if (time < TEST - 0.2) return { en: 'Mice exposed to VPA in the womb', ko: '어미 배 속에서 VPA에 노출된 마우스' }
      if (time < INSIDE) return { en: 'Control mice prefer the new mouse; VPA-exposed mice do not', ko: '낯선 마우스를 더 찾는 대조군과 그렇지 않은 VPA 노출 마우스' }
      if (time < THIRD) return { en: 'VPA-exposed mice: more Rnf146, altered Wnt/β-catenin signal', ko: 'VPA 노출 마우스: Rnf146 증가와 Wnt/β-catenin 신호 변화' }
      if (time < TEST_THREE) return { en: 'Raising only Rnf146 in ordinary adult mice', ko: '평범한 어른 마우스에서 Rnf146만 늘린 실험' }
      return { en: 'Raising only Rnf146 also ends the preference for the new mouse', ko: 'Rnf146만 늘려도 사라지는 낯선 마우스에 대한 선호' }
    },
  }
}
