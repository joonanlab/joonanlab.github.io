/**
 * Prenatal VPA, prefrontal Rnf146/Wnt signaling and social behavior in mice,
 * after Park et al. (2023), Experimental & Molecular Medicine (10.1038/s12276-023-01065-2).
 *
 * 1. Prenatal exposure: pregnant mice receive saline or valproic acid (VPA) on pregnancy day 10;
 *    offspring grow to 6–7 weeks of age (mouse behavior changes are not the same as human autism).
 * 2. Three-chamber social novelty test: control mice spend more time near a newly met mouse than
 *    a familiar mouse; VPA-exposed mice spend roughly equal time near each.
 * 3. Prefrontal cortex (PFC) proteomics: 5,624 proteins profiled in male mice; 941 differ in VPA
 *    offspring, enriched in the Wnt/β-catenin pathway, led by a ~1.6× rise in Rnf146 (log2FC 0.72),
 *    while total β-catenin does not clearly change.
 * 4. Causal adult PFC manipulation & synaptic physiology: raising only Rnf146 in adult PFC without
 *    prenatal VPA lowers breakdown-tagged (phosphorylated) β-catenin (leaving total β-catenin stable)
 *    and drives stronger, more frequent excitatory synaptic signals onto PFC neurons.
 * 5. Three-group comparison: adult Rnf146 overexpression reproduces the loss of social novelty
 *    preference alongside the shared drop in tagged β-catenin.
 * 6. Behavioral dissociation & scope: when choosing between a mouse and an empty cup (sociability),
 *    Rnf146-raised mice still prefer the mouse whereas prenatal VPA mice do not. Male mice were used
 *    for proteomics and Rnf146 overexpression; results do not guide clinical VPA therapy.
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

const DEFS =
  VPA_DEFS +
  `<linearGradient id="vpa-trace-fade" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.faint}" stop-opacity="0.15"/>` +
  `<stop offset="50%" stop-color="${COLOR.faint}" stop-opacity="0.85"/>` +
  `<stop offset="100%" stop-color="${COLOR.faint}" stop-opacity="0.15"/>` +
  `</linearGradient>`

/** Length of one simulated three-chamber trial, in steps. */
const STEPS = 600
const CROSSING = 36

interface Group {
  name: Bilingual
  shortName: Bilingual
  /** Number of mice, as in the paper. */
  mice: number
  /** Mean stay near the familiar and the new mouse, in steps. */
  stay: [number, number]
  /** Amount of Rnf146 relative to control. */
  rnf146: number
  /** Sociability preference (% time near mouse vs empty cup). */
  sociabilityPct: number
}

const GROUPS: Group[] = [
  {
    name: { en: 'Control', ko: '대조군' },
    shortName: { en: 'Control', ko: '대조군' },
    mice: 19,
    stay: [58, 150],
    rnf146: 1,
    sociabilityPct: 70,
  },
  {
    name: { en: 'Prenatal VPA', ko: '태아기 VPA' },
    shortName: { en: 'Prenatal VPA', ko: '태아기 VPA' },
    mice: 20,
    stay: [100, 100],
    rnf146: 2 ** 0.72,
    sociabilityPct: 50,
  },
  {
    name: { en: 'Rnf146 raised', ko: 'Rnf146만 증가' },
    shortName: { en: 'Rnf146 raised', ko: 'Rnf146 증가' },
    mice: 11,
    stay: [100, 100],
    rnf146: 2,
    sociabilityPct: 68,
  },
]

const RNF146 = 5
const CATENIN = 12

/** Geometry for three-chamber columns. */
const HALF_3 = 72
const HALF_2 = 82
const CHAMBER = { top: 24, h: 70, wall: 24, door: 14, gap: 9 }
const CUP = { x: 45, y: -9, r: 10 }
const BRAIN = { y: 165, scale: 0.165, pfcX: 15.2, pfcY: -5.4 }
const CELL = { top: 192, h: 74 }

/** Volcano plot bounds (Act 3). */
const VOLC = {
  x0: 54,
  x1: 278,
  y0: 64,
  y1: 218,
  minFC: -1.15,
  maxFC: 1.15,
  maxP: 5.4,
  cutP: 1.3,
}

/** Timeline in seconds (~42.8s = ~1.54× of original 27.8s). */
const ACT1_PUPS = 2.4
const ACT2 = 6.2
const ACT2_RUN = 5.0
const ACT3 = 13.4
const ACT3_WNT = 15.6
const ACT3_RNF = 17.0
const ACT4 = 20.6
const ACT4_SYN = 24.0
const ACT5 = 28.4
const ACT5_TEST = 28.9
const ACT5_RUN = 5.0
const ACT6 = 36.2
const ACT6_SOC = 38.2
const ACT6_SCOPE = 40.0
const END = 42.8

/** Share of beta-catenin with a phosphate breakdown tag, given relative Rnf146 level. */
function tagged(rnf146: number): number {
  const axin = 1 / (0.25 + rnf146)
  const bound = (axin / 0.6) ** 2
  return bound / (1 + bound)
}

type Point = [number, number]

/** Simulated mouse trajectory inside the three-chamber arena, measured from box center. */
function walk(stay: [number, number], side: number, random: Random) {
  const path: Point[] = []
  const near = [[0], [0]]
  let leave: Point[] = [[0, CHAMBER.door]]
  const add = (p: Point, at: number | null) => {
    path.push(p)
    near.forEach((n, s) => n.push(n[n.length - 1] + (at === s ? 1 : 0)))
  }
  while (path.length < STEPS) {
    const sign = side ? 1 : -1
    let angle = Math.PI / 2 + sign * 0.7 * random()
    const spot = (a: number): Point => [sign * CUP.x + 16.5 * Math.cos(a), CUP.y + 16.5 * Math.sin(a)]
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

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

const placeMotif = (
  id: string,
  x: number,
  y: number,
  scale: number,
  { turn = 0, color, extra = '' }: { turn?: number; color?: string; extra?: string } = {}
) => {
  const rot = turn ? ` rotate(${n1(turn)})` : ''
  const col = color ? ` color="${color}"` : ''
  return `<use href="#${id}" transform="translate(${n1(x)} ${n1(y)})${rot} scale(${scale.toFixed(4)})"${col}${extra ? ` ${extra}` : ''}/>`
}

function above(x: number, y: number, turn: number, color: string, scale = 0.1): string {
  return placeMotif('vpa-mouse-top', x, y, scale, { turn, color })
}

const volcX = (fc: number) => mix(VOLC.x0, VOLC.x1, clamp((fc - VOLC.minFC) / (VOLC.maxFC - VOLC.minFC)))
const volcY = (p: number) => mix(VOLC.y1, VOLC.y0, clamp(p / VOLC.maxP))

/** Deterministic electrophysiological trace path with inward excitatory synaptic current spikes. */
function synTracePath(
  x0: number,
  y0: number,
  w: number,
  spikes: Array<{ u: number; amp: number; tau: number }>,
  progress: number
): string {
  if (progress <= 0.01) return ''
  const steps = 110
  const maxIdx = Math.max(1, Math.floor(steps * clamp(progress)))
  const pts: string[] = []
  for (let i = 0; i <= maxIdx; i++) {
    const u = i / steps
    let dy = 0
    for (const s of spikes) {
      const dt = u - s.u
      if (dt >= 0 && dt < s.tau * 4.5) {
        const rise = 1 - Math.exp(-dt / (s.tau * 0.14))
        const decay = Math.exp(-dt / s.tau)
        dy += s.amp * rise * decay
      }
    }
    const ripple = 0.55 * Math.sin(i * 1.7) + 0.35 * Math.cos(i * 2.9)
    pts.push(`${n1(x0 + u * w)} ${n1(y0 + dy + ripple)}`)
  }
  return pts.length > 1 ? `M${pts[0]}L${pts.slice(1).join('L')}` : ''
}

export function create(random: Random): Scene {
  const groups = GROUPS.map((group) => {
    const all = range(group.mice).map((i) => walk(group.stay, i % 2, random))
    const near = [0, 1].map((side) => range(STEPS + 1).map((k) => mean(all.map((m) => m.near[side][k]))))
    const share = (n: number[][]) => n[1][STEPS] / (n[0][STEPS] + n[1][STEPS])
    const typical = all.reduce((a, b) =>
      Math.abs(share(b.near) - share(near)) < Math.abs(share(a.near) - share(near)) ? b : a
    )
    const finalNewPct = Math.round(share(near) * 100)
    return {
      ...group,
      near,
      path: typical.path,
      finalNewPct,
      extra: Math.round(RNF146 * group.rnf146) - RNF146,
      tags: Math.round(CATENIN * tagged(group.rnf146)),
    }
  })

  const longest = Math.max(...groups.flatMap((g) => g.near.map((n) => n[STEPS])))
  const order = shuffle(range(CATENIN), random)
  const rank = range(CATENIN).map((i) => order.indexOf(i))
  const drops = range(9).map((): Point => [random() - 0.5, random() - 0.5])

  // Simulated 5,624-protein PFC proteome volcano cloud (representative background + 941 changed + Wnt subset)
  const bgProteins = range(118).map(() => {
    const fc = clamp(normal(random) * 0.24, -0.82, 0.82)
    const p = Math.min(VOLC.cutP - 0.08, Math.pow(random(), 1.35) * 1.24 + Math.abs(fc) * 0.28)
    return { x: volcX(fc), y: volcY(p), delay: random() * 0.55 }
  })
  const depProteins = range(42).map((_, i) => {
    const sign = i % 2 === 0 ? 1 : -1
    const mag = 0.26 + Math.pow(random(), 0.9) * 0.68
    const fc = clamp(sign * mag, -1.04, 1.02)
    const p = clamp(VOLC.cutP + 0.22 + Math.pow(random(), 1.15) * 2.75 + mag * 0.65, 1.48, 4.75)
    return { x: volcX(fc), y: volcY(p), delay: random() * 0.7 }
  })
  const wntCoords: Array<[number, number]> = [
    [0.54, 3.65],
    [0.45, 2.95],
    [0.62, 2.45],
    [0.36, 2.15],
    [0.52, 1.88],
    [-0.48, 3.15],
    [-0.38, 2.4],
    [-0.58, 2.05],
  ]
  const wntProteins = wntCoords.map(([fc, p], i) => ({
    x: volcX(fc),
    y: volcY(p),
    delay: i * 0.07,
  }))
  const rnfPt = { x: volcX(0.72), y: volcY(4.58) }
  const bcatPt = { x: volcX(0.04), y: volcY(0.55) }

  // Excitatory synaptic current spikes (Act 4): Control (sparse, moderate) vs Rnf146 raised (frequent, stronger)
  const ctrlSpikes = [
    { u: 0.14, amp: 8.5, tau: 0.024 },
    { u: 0.41, amp: 10.5, tau: 0.026 },
    { u: 0.66, amp: 7.5, tau: 0.023 },
    { u: 0.86, amp: 9.5, tau: 0.025 },
  ]
  const rnfSpikes = [
    { u: 0.06, amp: 16.5, tau: 0.024 },
    { u: 0.15, amp: 19.5, tau: 0.025 },
    { u: 0.24, amp: 14.5, tau: 0.022 },
    { u: 0.34, amp: 21.5, tau: 0.026 },
    { u: 0.44, amp: 16.0, tau: 0.023 },
    { u: 0.53, amp: 18.5, tau: 0.024 },
    { u: 0.63, amp: 22.0, tau: 0.025 },
    { u: 0.72, amp: 15.5, tau: 0.022 },
    { u: 0.81, amp: 20.0, tau: 0.025 },
    { u: 0.90, amp: 17.5, tau: 0.024 },
  ]

  /** Act 1 (0.0–6.2s): Two pregnant mice (saline vs VPA on day 10) and offspring growing to 6–7 weeks. */
  function pregnancy(time: number): string {
    const shown = 1 - phaseInOut(time, ACT2 - 0.5, ACT2 + 0.1)
    if (shown <= 0) return ''

    const cards = [14, 248].map((left, g) => {
      const isVpa = g === 1
      const cx = left + 109
      const approach = phaseOut(time, 0.25, 0.85)
      const press = phaseInOut(time, 0.85, 1.85)
      const spread = phaseOut(time, 1.0, 2.25)
      const tint = isVpa ? phase(time, 1.35, 2.35) : 0
      const syrOut = phaseOut(time, 2.35, 2.95)
      const syrOp = phaseOut(time, 0.15, 0.6) * (1 - syrOut)
      const arrowProg = phaseOut(time, ACT1_PUPS - 0.3, ACT1_PUPS + 0.2)
      const pupsReady = phaseOut(time, ACT1_PUPS + 0.45, ACT1_PUPS + 1.05)

      const syrTipX = cx + 2 + mix(12, 0, approach)
      const syrTipY = 100 + mix(-8, 0, approach)
      const uterus: Point[] = [
        [cx - 3, 108],
        [cx - 8, 118],
        [cx + 4, 115],
      ]
      const flow = drops.map(([a, b], i): Point => {
        const [ex, ey] = uterus[i % uterus.length]
        return [mix(syrTipX, ex + 7 * a, spread), mix(syrTipY, ey + 5 * b, spread)]
      })

      const pups = range(3).map((i) => {
        const born = phaseOut(time, ACT1_PUPS + 0.15 * i, ACT1_PUPS + 0.65 + 0.15 * i)
        const grow = phaseInOut(time, ACT1_PUPS + 0.25 + 0.1 * i, ACT1_PUPS + 2.15)
        const scale = mix(0.024, 0.05, grow)
        const px = cx - 54 + 54 * i
        const py = 213 - 4 * grow
        return fade(born, placeMotif('vpa-mouse-side', px, py, scale))
      })

      const motherSvg =
        placeMotif('vpa-pregnant', cx + 4, 112, 0.295, { color: COLOR.dim }) +
        (tint > 0 ? fade(tint, placeMotif('vpa-pregnant', cx + 4, 112, 0.295, { color: COLOR.pink })) : '')

      const cardStroke = isVpa && tint > 0.2 ? COLOR.pink : COLOR.faint
      const cardStrokeOp = isVpa && tint > 0.2 ? (0.2 + 0.28 * tint).toFixed(2) : '0.9'

      return (
        rbox(
          left,
          36,
          218,
          224,
          6,
          COLOR.faint,
          `fill-opacity="0.14" stroke="${cardStroke}" stroke-opacity="${cardStrokeOp}" stroke-width="0.95"`
        ) +
        label(cx, 53, isVpa ? { en: 'Valproic acid (VPA)', ko: '발프로산 (VPA)' } : { en: 'Saline (control)', ko: '식염수 (대조군)' }, {
          anchor: 'middle',
          color: isVpa ? COLOR.pink : COLOR.ink,
          extra: 'style="font-size:12px;font-weight:600"',
        }) +
        motherSvg +
        fade(
          phase(time, 0.95, 1.2) * (1 - phase(time, 2.2, 2.7)),
          dots(flow, 1.6, isVpa ? COLOR.pink : COLOR.soft, 'opacity="0.85"')
        ) +
        fade(
          syrOp,
          placeMotif('vpa-syringe', syrTipX - 3 * press + 10 * syrOut, syrTipY + 2 * press - 7 * syrOut, 0.15, {
            color: isVpa ? COLOR.pink : COLOR.dim,
          })
        ) +
        fade(
          arrowProg,
          line(arrow([cx, 148], [cx, 173], 4.2), isVpa ? COLOR.pink : COLOR.dim, 1.1) +
            label(cx + 10, 164, { en: '6–7 wk', ko: '6~7주 성장' }, { color: COLOR.soft, role: 'meta' })
        ) +
        pups.join('') +
        fade(
          pupsReady,
          line(`M${n1(cx - 82)} 228H${n1(cx + 82)}`, isVpa ? COLOR.pink : COLOR.faint, 1, isVpa ? 'stroke-opacity="0.5"' : '') +
            label(
              cx,
              248,
              isVpa ? { en: 'Prenatal VPA offspring', ko: '태아기 VPA 노출 새끼' } : { en: 'Unexposed offspring', ko: '비노출 대조군 새끼' },
              { anchor: 'middle', color: isVpa ? COLOR.pink : COLOR.soft, role: 'meta' }
            )
        )
      )
    })

    return fade(
      shown,
      label(14, 22, { en: 'Prenatal VPA exposure in mice', ko: '마우스의 태아기 VPA 노출 모델' }, { color: COLOR.ink, role: 'head' }) +
        label(466, 22, { en: 'Day 10 of pregnancy', ko: '임신 10일째 투여' }, { anchor: 'end', color: COLOR.soft, role: 'meta' }) +
        cards.join('') +
        fade(
          phaseOut(time, ACT1_PUPS + 1.0, ACT1_PUPS + 1.5),
          label(240, 282, { en: 'Mouse behavior changes are not the same as human autism', ko: '마우스 행동 변화는 사람의 자폐와 같지 않음' }, {
            anchor: 'middle',
            color: COLOR.dim,
            role: 'meta',
          })
        )
    )
  }

  /** Reusable three-chamber arena with cups, walking focal mouse, dwell density and diverging bars. */
  function chamberBlock(
    g: number,
    x: number,
    top: number,
    k: number,
    {
      half = HALF_3,
      h = CHAMBER.h,
      barOffset = 94,
      barH = 8,
      showPct = false,
      accentPink = g > 0,
      mouseScale = 0.1,
    }: {
      half?: number
      h?: number
      barOffset?: number
      barH?: number
      showPct?: boolean
      accentPink?: boolean
      mouseScale?: number
    } = {}
  ): string {
    const { path, near } = groups[g]
    const sx = half / HALF_3
    const sy = h / CHAMBER.h
    const middle = top + h / 2
    const door = middle + CHAMBER.door * sy
    const bottom = top + h
    const wallX = CHAMBER.wall * sx
    const gap = CHAMBER.gap * sy

    const walls = [-1, 1]
      .map((s) => `M${n1(x + s * wallX)} ${n1(top)}V${n1(door - gap)}M${n1(x + s * wallX)} ${n1(door + gap)}V${n1(bottom)}`)
      .join('')
    const novelTint = rbox(x + wallX, top, half - wallX, h, 1.5, COLOR.ink, 'fill-opacity="0.035"')

    const cups = [-1, 1]
      .map((s) => {
        const cx = x + s * CUP.x * sx
        const cy = middle + CUP.y * sy
        const cr = CUP.r * Math.min(sx, sy)
        return (
          `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="${n1(cr + 1.8)}" fill="${COLOR.bg}" stroke="${s > 0 ? COLOR.soft : COLOR.dim}" stroke-width="1.1" stroke-dasharray="2.2 1.8"/>` +
          `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="${n1(cr - 1.2)}" fill="none" stroke="${COLOR.faint}" stroke-width="0.6"/>` +
          above(cx + (s > 0 ? -0.5 : 0.5), cy, s > 0 ? 158 : 22, s > 0 ? COLOR.ink : COLOR.dim, mouseScale * 0.64)
        )
      })
      .join('')

    const at = Math.min(STEPS - 1, Math.max(0, Math.floor(k)))
    const trail = range(Math.floor(at / 5)).map((i): Point => [x + path[i * 5][0] * sx, middle + path[i * 5][1] * sy])
    const recentStart = Math.max(0, at - 48)
    const ribbon =
      at > 2
        ? 'M' +
          range(Math.floor((at - recentStart) / 3) + 1)
            .map((j) => {
              const p = path[Math.min(at, recentStart + j * 3)]
              return `${n1(x + p[0] * sx)} ${n1(middle + p[1] * sy)}`
            })
            .join('L')
        : ''
    const [now, before, after] = [path[at], path[Math.max(0, at - 5)], path[Math.min(STEPS - 1, at + 5)]]
    const turn = k <= 0 ? 0 : (Math.atan2((after[1] - before[1]) * sy, (after[0] - before[0]) * sx) * 180) / Math.PI

    const kIdx = Math.min(STEPS, Math.max(0, Math.floor(k)))
    const leftVal = near[0][kIdx]
    const rightVal = near[1][kIdx]
    const width = (val: number) => (val / longest) * (half - 4)
    const barY = top + barOffset
    const rightColor = accentPink ? COLOR.pink : COLOR.ink

    const tot = leftVal + rightVal
    const famPct = tot > 1 ? Math.round((leftVal / tot) * 100) : 50
    const newPct = 100 - famPct

    return (
      novelTint +
      rbox(x - half, top, 2 * half, h, 2.5, 'none', `stroke="${COLOR.soft}" stroke-width="1.15"`) +
      line(walls, COLOR.soft, 1.1) +
      range(6)
        .map((layer) => dots(trail.filter((_, i) => i % 6 === layer), 3.1, accentPink ? COLOR.pink : COLOR.soft, 'opacity="0.13"'))
        .join('') +
      line(ribbon, accentPink ? COLOR.pink : COLOR.soft, 0.85, 'stroke-opacity="0.30"') +
      cups +
      above(x + now[0] * sx, middle + now[1] * sy, turn, COLOR.ink, mouseScale) +
      label(x - half * 0.52, bottom + 13, { en: 'Familiar', ko: '아는 마우스' }, { anchor: 'middle', color: COLOR.soft, role: 'meta' }) +
      label(x + half * 0.52, bottom + 13, { en: 'New', ko: '낯선 마우스' }, { anchor: 'middle', color: COLOR.ink, role: 'meta' }) +
      rbox(x - 1.5 - width(leftVal), barY, Math.max(0, width(leftVal)), barH, 1.8, COLOR.dim) +
      rbox(x + 1.5, barY, Math.max(0, width(rightVal)), barH, 1.8, rightColor) +
      line(`M${n1(x)} ${n1(barY - 2.5)}V${n1(barY + barH + 2.5)}`, COLOR.soft, 0.9) +
      (showPct && tot > 1
        ? label(x - half * 0.52, barY + barH + 13, `${famPct}%`, { anchor: 'middle', color: COLOR.dim, role: 'meta' }) +
          label(x + half * 0.52, barY + barH + 13, `${newPct}%`, {
            anchor: 'middle',
            color: rightColor,
            role: 'meta',
            extra: 'style="font-weight:600"',
          })
        : '')
    )
  }

  /** Act 2 (6.2–13.4s): Three-chamber social novelty test comparing Control vs Prenatal VPA. */
  function noveltyTwo(time: number): string {
    const shown = phaseInOut(time, ACT2 - 0.3, ACT2 + 0.3) * (1 - phaseInOut(time, ACT3 - 0.45, ACT3 + 0.15))
    if (shown <= 0) return ''

    const k = clamp((time - (ACT2 + 0.15)) / ACT2_RUN) * STEPS
    const verdict = phaseOut(time, ACT2 + ACT2_RUN - 0.25, ACT2 + ACT2_RUN + 0.45)

    const cards = [0, 1].map((g) => {
      const left = g === 0 ? 14 : 248
      const cx = left + 109
      const isVpa = g === 1
      const title: Bilingual = isVpa
        ? { en: 'Prenatal VPA (n = 20)', ko: '태아기 VPA (20마리)' }
        : { en: 'Control (n = 19)', ko: '대조군 (19마리)' }
      const pillText: Bilingual = isVpa
        ? { en: 'No novelty preference', ko: '머문 시간 차이 없음' }
        : { en: 'Prefers new mouse', ko: '낯선 마우스 선호' }

      return (
        rbox(
          left,
          36,
          218,
          224,
          6,
          COLOR.faint,
          `fill-opacity="0.14" stroke="${isVpa ? COLOR.pink : COLOR.faint}" stroke-opacity="${isVpa ? '0.32' : '0.9'}" stroke-width="0.95"`
        ) +
        label(cx, 56, title, {
          anchor: 'middle',
          color: isVpa ? COLOR.pink : COLOR.ink,
          extra: 'style="font-size:12px;font-weight:600"',
        }) +
        chamberBlock(g, cx, 68, k, {
          half: HALF_2,
          h: 82,
          barOffset: 108,
          barH: 9,
          showPct: true,
          accentPink: isVpa,
          mouseScale: 0.108,
        }) +
        fade(
          verdict,
          rbox(
            cx - 72,
            224,
            144,
            22,
            11,
            isVpa ? COLOR.pink : COLOR.ink,
            `fill-opacity="${isVpa ? '0.14' : '0.10'}" stroke="${isVpa ? COLOR.pink : COLOR.soft}" stroke-opacity="${isVpa ? '0.58' : '0.45'}" stroke-width="0.85"`
          ) +
            label(cx, 238.5, pillText, {
              anchor: 'middle',
              color: isVpa ? COLOR.pink : COLOR.ink,
              role: 'meta',
              extra: 'style="font-weight:600"',
            })
        )
      )
    })

    return fade(
      shown,
      label(14, 22, { en: 'Three-chamber social novelty test', ko: '3실 사회적 새로움 선호 실험' }, { color: COLOR.ink, role: 'head' }) +
        label(466, 22, { en: 'Time near familiar vs new mouse', ko: '아는 마우스 vs 낯선 마우스' }, { anchor: 'end', color: COLOR.soft, role: 'meta' }) +
        cards.join('') +
        label(240, 282, { en: 'Bars show group means; track shows mouse closest to mean', ko: '막대는 군 평균, 궤적은 군 평균에 가장 가까운 개체 경로' }, {
          anchor: 'middle',
          color: COLOR.dim,
          role: 'meta',
        })
    )
  }

  /** Act 3 (13.4–20.6s): Prefrontal cortex proteomics (5,624 proteins, 941 changed, Wnt/β-catenin, Rnf146 1.6×). */
  function proteomics(time: number): string {
    const shown = phaseInOut(time, ACT3 - 0.3, ACT3 + 0.3) * (1 - phaseInOut(time, ACT4 - 0.45, ACT4 + 0.15))
    if (shown <= 0) return ''

    const cloudIn = phaseOut(time, ACT3 + 0.2, ACT3 + 1.2)
    const depIn = phaseOut(time, ACT3 + 0.7, ACT3 + 1.8)
    const wntIn = phaseOut(time, ACT3_WNT, ACT3_WNT + 0.9)
    const rnfIn = phaseOut(time, ACT3_RNF, ACT3_RNF + 0.85)
    const bcatIn = phaseOut(time, ACT3_RNF + 0.95, ACT3_RNF + 1.6)
    const cutY = volcY(VOLC.cutP)
    const zeroX = volcX(0)

    let leftCard =
      rbox(14, 36, 280, 224, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(22, 56, '-log10 P', { color: COLOR.dim, extra: 'style="font-size:9.3px"' })

    ;[2, 4].forEach((val) => {
      const gy = volcY(val)
      leftCard +=
        line(`M${VOLC.x0} ${n1(gy)}H${VOLC.x1}`, COLOR.faint, 0.7, 'opacity="0.45"') +
        label(VOLC.x0 - 6, gy + 3.2, String(val), { anchor: 'end', color: COLOR.dim, role: 'meta' })
    })
    leftCard += label(VOLC.x0 - 6, VOLC.y1 + 3.2, '0', { anchor: 'end', color: COLOR.dim, role: 'meta' })

    ;[
      { fc: -1, txt: '0.5×' },
      { fc: 0, txt: '1×' },
      { fc: 1, txt: '2×' },
    ].forEach(({ fc, txt }) => {
      const gx = volcX(fc)
      leftCard +=
        line(`M${n1(gx)} ${VOLC.y1}V${VOLC.y1 + 4}`, COLOR.dim, 0.9) +
        label(gx, VOLC.y1 + 14, txt, { anchor: 'middle', color: COLOR.dim, role: 'meta' })
    })

    leftCard +=
      line(`M${VOLC.x0} ${VOLC.y0}V${VOLC.y1}H${VOLC.x1}`, COLOR.dim, 0.9, 'opacity="0.72"') +
      line(`M${n1(zeroX)} ${VOLC.y0}V${VOLC.y1}`, COLOR.dim, 0.8, 'stroke-dasharray="2 3" opacity="0.45"') +
      line(`M${VOLC.x0} ${n1(cutY)}H${VOLC.x1}`, COLOR.soft, 0.9, 'stroke-dasharray="3 3" opacity="0.55"') +
      label(VOLC.x0 + 4, cutY - 4, { en: '941 changed', ko: '변화 941개' }, { color: COLOR.soft, extra: 'style="font-size:9px"' }) +
      label((VOLC.x0 + VOLC.x1) / 2, 248, { en: 'Protein ratio (VPA / control)', ko: '단백질 양 비율 (VPA / 대조군)' }, {
        anchor: 'middle',
        color: COLOR.soft,
        role: 'meta',
      })

    if (cloudIn > 0) {
      let bgDots = ''
      bgProteins.forEach((pt) => {
        const u = phaseOut(time, ACT3 + 0.15 + pt.delay, ACT3 + 0.75 + pt.delay)
        if (u <= 0) return
        bgDots += `<circle cx="${n1(pt.x)}" cy="${n1(mix(VOLC.y1, pt.y, u))}" r="1.45" fill="${COLOR.dim}" opacity="${(0.52 * u).toFixed(2)}"/>`
      })
      leftCard += bgDots
    }

    if (depIn > 0) {
      let depDots = ''
      depProteins.forEach((pt) => {
        const u = phaseOut(time, ACT3 + 0.65 + pt.delay, ACT3 + 1.35 + pt.delay)
        if (u <= 0) return
        depDots += `<circle cx="${n1(pt.x)}" cy="${n1(mix(VOLC.y1, pt.y, u))}" r="1.75" fill="${COLOR.soft}" opacity="${(0.75 * u).toFixed(2)}"/>`
      })
      leftCard += depDots
    }

    if (wntIn > 0) {
      let wntDots = ''
      wntProteins.forEach((pt) => {
        const u = phaseOut(time, ACT3_WNT + pt.delay, ACT3_WNT + 0.45 + pt.delay)
        if (u <= 0) return
        wntDots +=
          `<circle cx="${n1(pt.x)}" cy="${n1(pt.y)}" r="${n1(3.8 * u)}" fill="${COLOR.ink}" fill-opacity="0.16"/>` +
          `<circle cx="${n1(pt.x)}" cy="${n1(pt.y)}" r="${n1(2.2 * u)}" fill="${COLOR.ink}"/>`
      })
      leftCard +=
        wntDots +
        fade(
          wntIn,
          rbox(72, 44, 96, 17, 8.5, COLOR.ink, `fill-opacity="0.10" stroke="${COLOR.soft}" stroke-opacity="0.45" stroke-width="0.8"`) +
            `<circle cx="81" cy="52.5" r="2.2" fill="${COLOR.ink}"/>` +
            label(88, 55.8, 'Wnt/β-catenin', { color: COLOR.ink, extra: 'style="font-size:9.5px;font-weight:600"' })
        )
    }

    // Top Wnt hit: Rnf146 (~1.6x)
    if (rnfIn > 0) {
      const pop = easeOutBack(rnfIn, 1.25)
      leftCard +=
        fade(
          rnfIn,
          `<circle cx="${n1(rnfPt.x)}" cy="${n1(rnfPt.y)}" r="${n1(9.5 * pop)}" fill="${COLOR.pink}" fill-opacity="0.18"/>` +
            `<circle cx="${n1(rnfPt.x)}" cy="${n1(rnfPt.y)}" r="${n1(4.3 * pop)}" fill="${COLOR.pink}" stroke="${COLOR.ink}" stroke-width="1"/>` +
            label(rnfPt.x - 11, rnfPt.y + 1, 'Rnf146', {
              anchor: 'end',
              color: COLOR.pink,
              extra: `style="font-size:11.5px;font-weight:700" ${HALO}`,
            }) +
            label(rnfPt.x - 11, rnfPt.y + 13, { en: '~1.6× higher', ko: '약 1.6배 증가' }, {
              anchor: 'end',
              color: COLOR.ink,
              extra: `style="font-size:9.5px;font-weight:600" ${HALO}`,
            })
        )
    }

    // Total beta-catenin unchanged near 1x
    if (bcatIn > 0) {
      leftCard += fade(
        bcatIn,
        `<circle cx="${n1(bcatPt.x)}" cy="${n1(bcatPt.y)}" r="3.4" fill="${COLOR.bg}" stroke="${COLOR.ink}" stroke-width="1.2"/>` +
          line(`M${n1(bcatPt.x + 3.5)} ${n1(bcatPt.y - 1.5)}L${n1(bcatPt.x + 17)} ${n1(bcatPt.y - 12)}`, COLOR.soft, 0.85) +
          label(bcatPt.x + 20, bcatPt.y - 10, { en: 'Total β-cat ≈ 1×', ko: '전체 β-cat 유지' }, {
            color: COLOR.ink,
            extra: `style="font-size:9.5px" ${HALO}`,
          })
      )
    }

    // Right panel: PFC anatomical anchor & protein funnel
    const rx = 306
    const rw = 160
    const il = rx + 12
    const ir = rx + rw - 12
    const trackW = ir - il
    const pfcX = 368 + 16.5
    const pfcY = 82 - 5.8
    const bar1 = phaseOut(time, ACT3 + 0.35, ACT3 + 1.05)
    const bar2 = phaseOut(time, ACT3 + 0.95, ACT3 + 1.75)

    const rightCard =
      rbox(rx, 36, rw, 224, 6, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      placeMotif('vpa-brain', 368, 82, 0.175) +
      `<circle cx="${n1(pfcX)}" cy="${n1(pfcY)}" r="${n1(6.2 + 1.4 * rnfIn)}" fill="${COLOR.pink}" fill-opacity="${(0.18 + 0.14 * rnfIn).toFixed(2)}"/>` +
      `<circle cx="${n1(pfcX)}" cy="${n1(pfcY)}" r="2.7" fill="${COLOR.pink}"/>` +
      label(pfcX + 12, pfcY - 2, { en: 'PFC', ko: '전전두엽' }, { color: COLOR.pink, extra: 'style="font-size:10px;font-weight:700"' }) +
      line(`M${il} 122H${ir}`, COLOR.faint, 0.85) +
      label(il, 138, { en: 'Proteins profiled', ko: '측정 단백질' }, { color: COLOR.soft, role: 'meta' }) +
      label(ir, 138, '5,624', { anchor: 'end', color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
      rbox(il, 144, trackW, 5.5, 2.5, COLOR.faint, 'fill-opacity="0.45"') +
      rbox(il, 144, trackW * bar1, 5.5, 2.5, COLOR.soft) +
      label(il, 168, { en: 'Changed in VPA', ko: 'VPA군 변화' }, { color: COLOR.soft, role: 'meta' }) +
      label(ir, 168, '941', { anchor: 'end', color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
      rbox(il, 174, trackW, 5.5, 2.5, COLOR.faint, 'fill-opacity="0.45"') +
      rbox(il, 174, trackW * (941 / 5624) * bar2, 5.5, 2.5, COLOR.ink) +
      fade(
        rnfIn,
        rbox(il, 192, trackW, 56, 5, COLOR.pink, `fill-opacity="0.10" stroke="${COLOR.pink}" stroke-opacity="0.48" stroke-width="0.9"`) +
          label(il + 8, 208, { en: 'Top Wnt/β-catenin hit', ko: 'Wnt 경로 최대 변화' }, { color: COLOR.soft, extra: 'style="font-size:9.2px"' }) +
          label(il + 8, 226, 'Rnf146', { color: COLOR.pink, extra: 'style="font-size:13px;font-weight:700"' }) +
          label(ir - 8, 226, { en: '~1.6×', ko: '약 1.6배' }, { anchor: 'end', color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:700"' }) +
          label(il + 8, 240, { en: 'Male mouse PFC', ko: '수컷 전전두엽 분석' }, { color: COLOR.dim, extra: 'style="font-size:9px"' })
      )

    return fade(
      shown,
      label(14, 22, { en: 'Prefrontal cortex proteomics', ko: '전전두엽 단백질 5,624개 정량 비교' }, { color: COLOR.ink, role: 'head' }) +
        label(466, 22, { en: 'VPA-exposed vs control', ko: 'VPA 노출군 vs 대조군' }, { anchor: 'end', color: COLOR.soft, role: 'meta' }) +
        leftCard +
        rightCard +
        label(240, 282, { en: 'Wnt/β-catenin guides brain development and neuronal signaling', ko: 'Wnt/β-catenin은 뇌 발달과 신경세포 신호 전달에 필요' }, {
          anchor: 'middle',
          color: COLOR.dim,
          role: 'meta',
        })
    )
  }

  /** Act 4 (20.6–28.4s): Causal adult PFC Rnf146 rise -> lower P-β-catenin tagging + stronger/frequent excitation. */
  function mechanismAndSynapse(time: number): string {
    const shown = phaseInOut(time, ACT4 - 0.3, ACT4 + 0.3) * (1 - phaseInOut(time, ACT5 - 0.45, ACT5 + 0.15))
    if (shown <= 0) return ''

    const syrIn = phaseOut(time, ACT4 + 0.15, ACT4 + 0.75)
    const syrPush = phaseInOut(time, ACT4 + 0.7, ACT4 + 1.7)
    const syrOut = phaseOut(time, ACT4 + 2.0, ACT4 + 2.55)
    const rise = phaseInOut(time, ACT4 + 0.85, ACT4 + 3.1)
    const synProg = phaseOut(time, ACT4_SYN, ACT4_SYN + 2.9)
    const synPills = phaseOut(time, ACT4_SYN + 1.7, ACT4_SYN + 2.35)

    // Left card: Adult PFC stereotaxic Rnf146 elevation & β-catenin phospho-tagging
    const bx = 88
    const by = 92
    const pfcX = bx + 14.0
    const pfcY = by - 5.0
    const totalRnf = RNF146 + groups[2].extra
    const rnfDots = range(totalRnf)
      .map((i) => {
        const raw = i < RNF146 ? 1 : clamp((rise - ((i - RNF146) / groups[2].extra) * 0.42) / 0.18)
        const s = i < RNF146 ? 1 : raw <= 0 ? 0 : easeOutBack(raw, 1.2)
        return s > 0 ? `<circle cx="${n1(82 + 12.2 * i)}" cy="132" r="${n1(3.8 * s)}" fill="${COLOR.pink}"/>` : ''
      })
      .join('')

    const usualTags = groups[0].tags
    const targetTags = groups[2].tags
    const cateninDots = range(CATENIN)
      .map((i) => {
        const cx = 92 + 20.5 * (i % 6)
        const cy = 172 + 17.5 * Math.floor(i / 6)
        const lost =
          rank[i] >= targetTags && rank[i] < usualTags
            ? phaseOut(
                rise,
                0.45 + 0.35 * ((rank[i] - targetTags) / (usualTags - targetTags)),
                0.68 + 0.35 * ((rank[i] - targetTags) / (usualTags - targetTags))
              )
            : 0
        const on = rank[i] < usualTags ? 1 - lost : 0
        return (
          `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="5.5" fill="none" stroke="${COLOR.soft}" stroke-width="1"/>` +
          fade(
            on,
            `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="5.5" fill="${COLOR.ink}"/>` +
              `<text x="${n1(cx)}" y="${n1(cy + 3.2)}" text-anchor="middle" font-size="8.5" font-weight="700" fill="${COLOR.bg}">P</text>`
          )
        )
      })
      .join('')

    const tagBarW = mix(94 * (usualTags / CATENIN), 94 * (targetTags / CATENIN), rise)
    const leftCard =
      rbox(14, 36, 220, 224, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(24, 53, { en: '1. Raise only Rnf146 in adult PFC', ko: '1. 성체 전전두엽 Rnf146만 증가' }, {
        color: COLOR.ink,
        extra: 'style="font-size:11px;font-weight:600"',
      }) +
      placeMotif('vpa-brain', bx, by, 0.15) +
      `<circle cx="${n1(pfcX)}" cy="${n1(pfcY)}" r="${n1(5.2 + 2.0 * rise)}" fill="${COLOR.pink}" fill-opacity="${(0.18 + 0.18 * rise).toFixed(2)}"/>` +
      `<circle cx="${n1(pfcX)}" cy="${n1(pfcY)}" r="2.5" fill="${COLOR.pink}"/>` +
      fade(
        syrIn * (1 - syrOut),
        placeMotif('vpa-syringe', pfcX + mix(8, 1, syrIn) - 1.5 * syrPush, pfcY + mix(-6, -1, syrIn) + 1.2 * syrPush, 0.1, {
          color: COLOR.pink,
        })
      ) +
      label(138, 86, { en: 'Adult mice', ko: '성체 마우스' }, { color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
      label(138, 100, { en: 'No prenatal VPA', ko: '태아기 VPA 없음' }, { color: COLOR.dim, role: 'meta' }) +
      line('M24 114H224', COLOR.faint, 0.85) +
      label(24, 135.5, 'Rnf146', { color: COLOR.pink, extra: 'style="font-size:10.5px;font-weight:700"' }) +
      rnfDots +
      line(arrow([124, 143], [124, 158], 3.5), COLOR.dim, 1) +
      label(132, 154, { en: 'fewer P tags', ko: '분해 표시 감소' }, { color: COLOR.dim, extra: 'style="font-size:9px"' }) +
      label(24, 184, 'β-catenin', { color: COLOR.soft, extra: 'style="font-size:10.5px"' }) +
      cateninDots +
      line('M24 208H224', COLOR.faint, 0.75, 'opacity="0.7"') +
      label(24, 226, { en: 'Tagged (P)', ko: '표시 β-cat' }, { color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
      rbox(90, 219, 94, 7.5, 2.5, COLOR.faint, 'fill-opacity="0.45"') +
      rbox(90, 219, tagBarW, 7.5, 2.5, COLOR.pink) +
      label(224, 226, { en: 'Falls ↓', ko: '감소 ↓' }, { anchor: 'end', color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
      label(24, 246, { en: 'Total β-cat', ko: '전체 β-cat' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
      rbox(90, 239, 94, 7.5, 2.5, COLOR.faint, 'fill-opacity="0.45"') +
      rbox(90, 239, 72, 7.5, 2.5, COLOR.soft) +
      label(224, 246, { en: 'Same', ko: '유지' }, { anchor: 'end', color: COLOR.soft, extra: 'style="font-size:9.5px"' })

    // Right card: Excitatory synaptic junction + mEPSC-like electrophysiological traces
    const synActive = phaseOut(time, ACT4_SYN - 0.15, ACT4_SYN + 0.7)
    const cleftVesicles: Point[] = [
      [349, 82],
      [353, 88],
      [350, 94],
      [354, 100],
      [348, 104],
    ]
    const preVesicles: Point[] = [
      [325, 84],
      [333, 81],
      [327, 94],
      [335, 92],
      [326, 103],
      [334, 101],
    ]
    const synDiagram =
      // Presynaptic axon terminal
      `<path d="M274 87H306C316 87 322 72 334 74C344 76 346 84 346 93C346 102 344 110 334 112C322 114 316 99 306 99H274" fill="${COLOR.faint}" fill-opacity="0.32" stroke="${COLOR.soft}" stroke-width="1.15" stroke-linecap="round"/>` +
      dots(preVesicles.slice(0, 3), 2.1, COLOR.soft, 'opacity="0.85"') +
      fade(synActive, dots(preVesicles.slice(3), 2.2, COLOR.pink, 'opacity="0.92"')) +
      // Transmitters crossing cleft
      fade(
        synActive,
        dots(
          cleftVesicles.map(([vx, vy], i): Point => [vx + 5 * ((synProg * 1.8 + i * 0.25) % 1), vy]),
          1.45,
          COLOR.pink,
          'opacity="0.88"'
        )
      ) +
      // Postsynaptic dendritic spine
      `<path d="M438 87H402C392 87 386 73 374 75C365 77 363 85 363 93C363 101 365 109 374 111C386 113 392 99 402 99H438" fill="${COLOR.faint}" fill-opacity="0.28" stroke="${synActive > 0.3 ? COLOR.pink : COLOR.soft}" stroke-opacity="${(0.65 + 0.35 * synActive).toFixed(2)}" stroke-width="1.2" stroke-linecap="round"/>` +
      // Postsynaptic receptor ticks
      line('M362 83H367M361 90H366M361 96H366M362 103H367', synActive > 0.3 ? COLOR.pink : COLOR.ink, 1.4) +
      // Excitatory depolarization arcs radiating into postsynaptic neuron
      fade(
        synActive,
        line('M378 85Q384 93 378 101', COLOR.pink, 1.15, 'opacity="0.75"') +
          line('M386 81Q394 93 386 105', COLOR.pink, 1.1, 'opacity="0.45"')
      ) +
      label(356, 122, { en: 'Excitatory synapse onto PFC neuron', ko: '전전두엽 신경세포의 흥분성 시냅스' }, {
        anchor: 'middle',
        color: COLOR.soft,
        extra: 'style="font-size:9.3px"',
      })

    const ctrlTrace = synTracePath(264, 155, 184, ctrlSpikes, phaseOut(time, ACT4 + 0.5, ACT4 + 2.4))
    const rnfTrace = synTracePath(264, 193, 184, rnfSpikes, synProg)

    const rightCard =
      rbox(
        246,
        36,
        220,
        224,
        6,
        COLOR.faint,
        `fill-opacity="0.14" stroke="${synActive > 0.3 ? COLOR.pink : COLOR.faint}" stroke-opacity="${synActive > 0.3 ? '0.35' : '0.9'}" stroke-width="0.95"`
      ) +
      label(256, 54, { en: '2. Stronger, frequent excitation', ko: '2. 더 강하고 잦은 흥분 신호' }, {
        color: COLOR.ink,
        extra: 'style="font-size:11px;font-weight:600"',
      }) +
      synDiagram +
      rbox(256, 130, 200, 96, 4.5, COLOR.bg, `stroke="${COLOR.faint}" stroke-width="0.85"`) +
      label(264, 144, { en: 'Control PFC neuron', ko: '대조군 신경세포' }, { color: COLOR.soft, extra: 'style="font-size:9.2px"' }) +
      line('M264 155H448', COLOR.faint, 0.7, 'opacity="0.45"') +
      line(ctrlTrace, COLOR.soft, 1.15) +
      line('M262 174H450', 'url(#vpa-trace-fade)', 0.8) +
      label(264, 186, { en: 'Rnf146-raised PFC neuron', ko: 'Rnf146 증가 신경세포' }, { color: COLOR.pink, extra: 'style="font-size:9.2px;font-weight:600"' }) +
      line('M264 193H448', COLOR.faint, 0.7, 'opacity="0.45"') +
      line(rnfTrace, COLOR.pink, 1.25) +
      fade(
        synPills,
        rbox(256, 234, 96, 18, 9, COLOR.pink, `fill-opacity="0.14" stroke="${COLOR.pink}" stroke-opacity="0.58" stroke-width="0.85"`) +
          label(304, 246.2, { en: 'Stronger ↑', ko: '신호 강도 ↑' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
          rbox(360, 234, 96, 18, 9, COLOR.pink, `fill-opacity="0.14" stroke="${COLOR.pink}" stroke-opacity="0.58" stroke-width="0.85"`) +
          label(408, 246.2, { en: 'More frequent ↑', ko: '신호 빈도 ↑' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' })
      )

    return fade(
      shown,
      label(14, 22, { en: 'Rnf146 shifts Wnt tagging & excitation', ko: 'Rnf146과 Wnt 표시 감소, 흥분 신호 증가' }, { color: COLOR.ink, role: 'head' }) +
        label(466, 22, { en: 'Adult PFC causal test', ko: '성체 전전두엽 단독 실험' }, { anchor: 'end', color: COLOR.pink, role: 'meta' }) +
        leftCard +
        rightCard +
        label(240, 282, { en: 'P: breakdown tag on β-catenin; total β-catenin stays stable', ko: 'P: 분해 표시, 전체 β-catenin 양은 뚜렷한 변화 없음' }, {
          anchor: 'middle',
          color: COLOR.dim,
          role: 'meta',
        })
    )
  }

  /** Compact brain-to-cell molecular readout used beneath each column in Act 5. */
  function molecularColumn(g: number, x: number, rise: number): string {
    const { extra, tags } = groups[g]
    const usual = groups[0].tags
    const spot: Point = [x + BRAIN.pfcX, BRAIN.y + BRAIN.pfcY]
    const isElevated = g > 0 && rise > 0.05

    const calloutBeam = area(
      `M${n1(spot[0])} ${n1(spot[1] + 2)}L${n1(x - HALF_3 + 2)} ${CELL.top}H${n1(x + HALF_3 - 2)}Z`,
      isElevated ? COLOR.pink : COLOR.soft,
      `fill-opacity="${isElevated ? '0.06' : '0.035'}"`
    )
    const calloutLines = line(
      `M${n1(spot[0])} ${n1(spot[1] + 2)}L${n1(x - HALF_3 + 2)} ${CELL.top}M${n1(spot[0])} ${n1(spot[1] + 2)}L${n1(x + HALF_3 - 2)} ${CELL.top}`,
      COLOR.dim,
      0.7,
      'stroke-opacity="0.65"'
    )

    const proteins = range(RNF146 + extra)
      .map((i) => {
        const raw = i < RNF146 ? 1 : clamp((rise - ((i - RNF146) / extra) * 0.45) / 0.2)
        const size = i < RNF146 ? 1 : raw <= 0 ? 0 : easeOutBack(raw, 1.15)
        return size > 0
          ? `<circle cx="${n1(x - 20 + 8.5 * i)}" cy="${CELL.top + 15}" r="${n1(3.3 * size)}" fill="${COLOR.pink}"/>`
          : ''
      })
      .join('')

    const catenin = range(CATENIN)
      .map((i) => {
        const cx = x - 3 + 12.5 * (i % 6)
        const cy = CELL.top + 37 + 14.5 * Math.floor(i / 6)
        const lost =
          rank[i] >= tags && rank[i] < usual
            ? phaseOut(rise, 0.45 + 0.35 * ((rank[i] - tags) / (usual - tags)), 0.7 + 0.35 * ((rank[i] - tags) / (usual - tags)))
            : 0
        const on = rank[i] < usual ? 1 - lost : 0
        return (
          `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="4.9" fill="none" stroke="${COLOR.soft}" stroke-width="0.95"/>` +
          fade(
            on,
            `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="4.9" fill="${COLOR.ink}"/>` +
              `<text x="${n1(cx)}" y="${n1(cy + 2.9)}" text-anchor="middle" font-size="8" font-weight="700" fill="${COLOR.bg}">P</text>`
          )
        )
      })
      .join('')

    const footerTag: Bilingual =
      g === 0
        ? { en: 'Baseline Rnf146, prefers new', ko: '정상 Rnf146, 낯선 쪽 선호' }
        : g === 1
          ? { en: 'Rnf146 1.6×, no preference', ko: 'Rnf146 1.6배, 선호 없음' }
          : { en: 'Rnf146 ↑, no preference', ko: 'Rnf146 증가, 선호 없음' }

    return (
      calloutBeam +
      calloutLines +
      placeMotif('vpa-brain', x, BRAIN.y, BRAIN.scale) +
      `<circle cx="${n1(spot[0])}" cy="${n1(spot[1])}" r="${n1(5.4 + 1.5 * rise)}" fill="${COLOR.pink}" fill-opacity="${(0.16 + 0.16 * rise).toFixed(2)}"/>` +
      `<circle cx="${n1(spot[0])}" cy="${n1(spot[1])}" r="2.5" fill="${COLOR.pink}"/>` +
      rbox(x - HALF_3, CELL.top, 2 * HALF_3, CELL.h, 3.5, COLOR.bg, `stroke="${isElevated ? COLOR.pink : COLOR.dim}" stroke-opacity="${isElevated ? '0.45' : '0.8'}" stroke-width="0.9"`) +
      rbox(x - HALF_3, CELL.top, 2 * HALF_3, CELL.h, 3.5, COLOR.faint, 'fill-opacity="0.14"') +
      line(`M${n1(x - HALF_3 + 6)} ${CELL.top + 26}H${n1(x + HALF_3 - 6)}`, COLOR.faint, 0.7) +
      label(x - HALF_3 + 6, CELL.top + 18.2, 'Rnf146', { color: COLOR.pink, extra: 'style="font-size:9.8px;font-weight:600"' }) +
      label(x - HALF_3 + 6, CELL.top + 47, 'β-cat', { color: COLOR.soft, extra: 'style="font-size:9.8px"' }) +
      proteins +
      catenin +
      label(x, CELL.top + 68.5, footerTag, {
        anchor: 'middle',
        color: g === 0 ? COLOR.ink : COLOR.pink,
        extra: 'style="font-size:8.8px;font-weight:600"',
      })
    )
  }

  /** Act 5 (28.4–36.2s): Three-group social novelty + PFC molecular summary (Control vs VPA vs Adult Rnf146↑). */
  function threeGroupSynthesis(time: number): string {
    const shown = phaseInOut(time, ACT5 - 0.3, ACT5 + 0.3) * (1 - phaseInOut(time, ACT6 - 0.45, ACT6 + 0.15))
    if (shown <= 0) return ''

    const xs = [80, 240, 400]
    const kThird = clamp((time - ACT5_TEST) / ACT5_RUN) * STEPS
    const thirdIn = phaseOut(time, ACT5 + 0.15, ACT5 + 0.75)

    let out = ''
    xs.forEach((x, g) => {
      const colOp = g === 2 ? thirdIn : 1
      const k = g === 2 ? kThird : STEPS
      const rise = g === 0 ? 0 : g === 1 ? 1 : phaseInOut(time, ACT5 + 0.25, ACT5 + 1.55)
      out += fade(
        colOp,
        label(x, 16, GROUPS[g].name, {
          anchor: 'middle',
          color: g === 0 ? COLOR.ink : COLOR.pink,
          role: 'head',
        }) +
          chamberBlock(g, x, 24, k, {
            half: HALF_3,
            h: CHAMBER.h,
            barOffset: 92,
            barH: 7.5,
            showPct: true,
            accentPink: g > 0,
            mouseScale: 0.098,
          }) +
          molecularColumn(g, x, rise)
      )
    })

    return fade(
      shown,
      out +
        label(8, 286, { en: 'Prefrontal cortex Rnf146 reproduces novelty loss', ko: '전전두엽 Rnf146 증가만으로 새로움 선호 상실 재현' }, {
          color: COLOR.soft,
          role: 'meta',
        }) +
        label(472, 286, { en: 'P: breakdown tag', ko: 'P: 분해 표시' }, {
          anchor: 'end',
          color: COLOR.dim,
          role: 'meta',
        })
    )
  }

  /** Mini 3-chamber schematic icon for Act 6 behavioral dissociation cards. */
  function miniChamberIcon(cx: number, top: number, emptyLeftCup: boolean): string {
    const w = 148
    const h = 36
    const x0 = cx - w / 2
    const midY = top + h / 2
    const wallOff = 24
    const cupOff = 48
    const walls = [-1, 1]
      .map((s) => `M${n1(cx + s * wallOff)} ${n1(top)}V${n1(midY - 4)}M${n1(cx + s * wallOff)} ${n1(midY + 6)}V${n1(top + h)}`)
      .join('')
    const leftCup =
      `<circle cx="${n1(cx - cupOff)}" cy="${n1(midY)}" r="9.5" fill="${COLOR.bg}" stroke="${COLOR.dim}" stroke-width="1" stroke-dasharray="2 1.6"/>` +
      (emptyLeftCup
        ? line(`M${n1(cx - cupOff - 4)} ${n1(midY)}H${n1(cx - cupOff + 4)}`, COLOR.faint, 0.9)
        : above(cx - cupOff + 0.5, midY, 20, COLOR.dim, 0.052))
    const rightCup =
      `<circle cx="${n1(cx + cupOff)}" cy="${n1(midY)}" r="9.5" fill="${COLOR.bg}" stroke="${COLOR.soft}" stroke-width="1" stroke-dasharray="2 1.6"/>` +
      above(cx + cupOff - 0.5, midY, 160, COLOR.ink, 0.052)

    return (
      rbox(cx + wallOff, top, w / 2 - wallOff, h, 1.5, COLOR.ink, 'fill-opacity="0.04"') +
      rbox(x0, top, w, h, 3, 'none', `stroke="${COLOR.dim}" stroke-width="1"`) +
      line(walls, COLOR.dim, 0.95) +
      leftCup +
      rightCup +
      above(cx, midY + 1, 0, COLOR.soft, 0.062)
    )
  }

  /** Act 6 (36.2–42.8s & Infinity still): Behavioral dissociation (Social novelty vs Sociability) + Mechanism & Scope. */
  function dissociationAndScope(time: number): string {
    const shown = phaseInOut(time, ACT6 - 0.3, ACT6 + 0.35)
    if (shown <= 0) return ''

    const leftBars = phaseOut(time, ACT6 + 0.25, ACT6 + 1.25)
    const rightCardIn = phaseOut(time, ACT6_SOC - 0.45, ACT6_SOC + 0.2)
    const rightBars = phaseOut(time, ACT6_SOC, ACT6_SOC + 1.1)
    const diffRing = phaseOut(time, ACT6_SOC + 0.85, ACT6_SOC + 1.5)
    const scopeIn = phaseOut(time, ACT6_SCOPE - 0.35, ACT6_SCOPE + 0.45)

    const novPcts = [groups[0].finalNewPct, groups[1].finalNewPct, groups[2].finalNewPct]
    const socPcts = GROUPS.map((g) => g.sociabilityPct)

    const renderPrefRows = (
      baseX: number,
      pcts: number[],
      grow: number,
      labels: Bilingual[],
      highlightThirdInk: boolean
    ) => {
      const trackX = baseX + 78
      const trackW = 72
      const midX = trackX + trackW * 0.5
      let rows =
        line(`M${n1(midX)} 114V186`, COLOR.dim, 0.85, 'stroke-dasharray="2 2.5" opacity="0.65"') +
        label(midX, 110, '50%', { anchor: 'middle', color: COLOR.dim, extra: 'style="font-size:8.5px"' })

      GROUPS.forEach((grp, i) => {
        const y = 130 + i * 24
        const isPref = pcts[i] > 58
        const isThirdHighlight = highlightThirdInk && i === 2
        const barColor = isPref ? COLOR.ink : COLOR.pink
        const fillW = trackW * (pcts[i] / 100) * grow

        if (isThirdHighlight) {
          rows += fade(
            diffRing,
            rbox(
              baseX - 4,
              y - 12.5,
              208,
              19.5,
              4,
              COLOR.ink,
              `fill-opacity="0.08" stroke="${COLOR.ink}" stroke-opacity="0.42" stroke-width="0.9"`
            )
          )
        }
        rows +=
          label(baseX, y, grp.shortName, {
            color: isThirdHighlight ? COLOR.ink : i === 0 ? COLOR.ink : COLOR.soft,
            extra: isThirdHighlight ? 'style="font-size:10px;font-weight:600"' : 'style="font-size:10px"',
          }) +
          rbox(trackX, y - 7.2, trackW, 7.5, 2.4, COLOR.faint, 'fill-opacity="0.35"') +
          (fillW > 0.3 ? rbox(trackX, y - 7.2, fillW, 7.5, 2.4, barColor) : '') +
          fade(
            grow,
            label(baseX + 200, y, labels[i], {
              anchor: 'end',
              color: barColor,
              extra: isThirdHighlight || !isPref ? 'style="font-size:9.5px;font-weight:600"' : 'style="font-size:9.5px"',
            })
          )
      })
      return rows
    }

    const leftTest =
      rbox(14, 36, 220, 158, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(24, 53, { en: 'Social novelty', ko: '사회적 새로움 선호' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
      label(224, 53, { en: 'Familiar vs new', ko: '아는 vs 낯선' }, { anchor: 'end', color: COLOR.soft, extra: 'style="font-size:9.3px"' }) +
      miniChamberIcon(124, 61, false) +
      renderPrefRows(
        24,
        novPcts,
        leftBars,
        [
          { en: 'New ↑', ko: '선호' },
          { en: 'Equal', ko: '비슷' },
          { en: 'Equal', ko: '비슷' },
        ],
        false
      )

    const rightTest = fade(
      rightCardIn,
      rbox(
        246,
        36,
        220,
        158,
        6,
        COLOR.faint,
        `fill-opacity="0.14" stroke="${diffRing > 0.3 ? COLOR.soft : COLOR.faint}" stroke-opacity="${diffRing > 0.3 ? '0.65' : '0.9'}" stroke-width="0.95"`
      ) +
        label(256, 53, { en: 'Sociability', ko: '마우스 vs 빈 통' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
        label(456, 53, { en: 'Empty cup vs mouse', ko: '물체 vs 마우스' }, { anchor: 'end', color: COLOR.soft, extra: 'style="font-size:9.3px"' }) +
        miniChamberIcon(356, 61, true) +
        renderPrefRows(
          256,
          socPcts,
          rightBars,
          [
            { en: 'Mouse ↑', ko: '선호' },
            { en: 'Equal', ko: '비슷' },
            { en: 'Still ↑', ko: '유지' },
          ],
          true
        )
    )

    const scopeCard = fade(
      scopeIn,
      rbox(14, 202, 452, 84, 6, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        // Left half: compact causal pathway
        label(24, 219, { en: 'Prefrontal cortex pathway (male mice)', ko: '전전두엽 분자 경로 (수컷 마우스)' }, {
          color: COLOR.soft,
          extra: 'style="font-size:9.8px;font-weight:600"',
        }) +
        rbox(24, 229, 60, 22, 4.5, COLOR.faint, `fill-opacity="0.45" stroke="${COLOR.dim}" stroke-width="0.8"`) +
        label(54, 243.2, { en: 'VPA (E10)', ko: '태아기 VPA' }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:9.2px;font-weight:600"' }) +
        line(arrow([87, 240], [97, 240], 3.2), COLOR.dim, 1) +
        rbox(100, 229, 68, 22, 4.5, COLOR.pink, `fill-opacity="0.16" stroke="${COLOR.pink}" stroke-opacity="0.68" stroke-width="0.9"`) +
        label(134, 243.2, { en: 'Rnf146 1.6×', ko: 'Rnf146 1.6배' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9.2px;font-weight:700"' }) +
        line(arrow([171, 240], [181, 240], 3.2), COLOR.pink, 1) +
        rbox(184, 229, 62, 22, 4.5, COLOR.faint, `fill-opacity="0.45" stroke="${COLOR.soft}" stroke-width="0.8"`) +
        label(215, 243.2, 'P-β-cat ↓', { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:9.2px;font-weight:600"' }) +
        label(24, 272, { en: 'Excitatory input ↑; total β-catenin unchanged', ko: '흥분 신호 증가, 전체 β-catenin 양은 변화 없음' }, {
          color: COLOR.soft,
          extra: 'style="font-size:9.3px"',
        }) +
        // Divider
        line('M256 212V276', COLOR.faint, 0.9) +
        // Right half: Scope & limits
        label(268, 219, { en: 'Scope & limits', ko: '해석 범위와 한계' }, {
          color: COLOR.soft,
          extra: 'style="font-size:9.8px;font-weight:600"',
        }) +
        `<circle cx="271" cy="235.5" r="1.6" fill="${COLOR.ink}"/>` +
        label(278, 238.5, { en: '5,624 PFC proteins (941 changed)', ko: '전전두엽 단백질 5,624개, 941개 변화' }, {
          color: COLOR.ink,
          extra: 'style="font-size:9.3px"',
        }) +
        `<circle cx="271" cy="252.5" r="1.6" fill="${COLOR.soft}"/>` +
        label(278, 255.5, { en: 'Mouse model, not human autism', ko: '마우스 행동 변화는 사람 자폐와 다름' }, {
          color: COLOR.soft,
          extra: 'style="font-size:9.3px"',
        }) +
        `<circle cx="271" cy="269.5" r="1.6" fill="${COLOR.soft}"/>` +
        label(278, 272.5, { en: 'Not clinical guidance on VPA use', ko: '임상 복약 지침 아님, 의사와 상의 필요' }, {
          color: COLOR.soft,
          extra: 'style="font-size:9.3px"',
        })
    )

    return fade(
      shown,
      label(14, 22, { en: 'What Rnf146 explains, and where groups differ', ko: 'Rnf146이 설명하는 변화와 두 군의 차이' }, {
        color: COLOR.ink,
        role: 'head',
      }) +
        label(466, 22, 'Park et al., 2023', { anchor: 'end', color: COLOR.dim, role: 'meta' }) +
        leftTest +
        rightTest +
        scopeCard
    )
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') +
      pregnancy(time) +
      noveltyTwo(time) +
      proteomics(time) +
      mechanismAndSynapse(time) +
      threeGroupSynthesis(time) +
      dissociationAndScope(time),
    caption(time) {
      if (time < ACT2 - 0.2) {
        return {
          en: 'VPA given on pregnancy day 10; young grow to 6–7 weeks',
          ko: '임신 10일째 VPA 투여 후 새끼가 6~7주로 자람',
        }
      }
      if (time < ACT3 - 0.2) {
        return {
          en: 'Controls prefer the new mouse; VPA-exposed mice do not',
          ko: '대조군은 낯선 마우스를 선호하나 VPA군은 차이 없음',
        }
      }
      if (time < ACT3_RNF) {
        return {
          en: '5,624 PFC proteins profiled; 941 differ after prenatal VPA',
          ko: '전전두엽 단백질 5,624개 중 941개가 VPA군에서 달라짐',
        }
      }
      if (time < ACT4 - 0.2) {
        return {
          en: 'Wnt/β-catenin shifts; Rnf146 rises 1.6× in VPA-exposed PFC',
          ko: 'Wnt/β-catenin 경로 변화, Rnf146이 약 1.6배 증가',
        }
      }
      if (time < ACT4_SYN) {
        return {
          en: 'Higher Rnf146 lowers tagged β-catenin; total stays stable',
          ko: 'Rnf146 증가로 분해 표시 β-catenin 감소, 전체는 유지',
        }
      }
      if (time < ACT5 - 0.2) {
        return {
          en: 'Raising adult PFC Rnf146 boosts excitatory neural signals',
          ko: '전전두엽 Rnf146만 늘려도 신경 흥분 신호가 강하고 잦아짐',
        }
      }
      if (time < ACT6 - 0.2) {
        return {
          en: 'Raising only Rnf146 also ends preference for the new mouse',
          ko: 'Rnf146만 늘려도 낯선 마우스 선호 행동이 사라짐',
        }
      }
      if (time < ACT6_SOC) {
        return {
          en: 'Both groups lose novelty preference, yet differ elsewhere',
          ko: '두 군 모두 새로움 선호는 잃지만 다른 행동은 다름',
        }
      }
      return {
        en: 'Rnf146 mice still prefer mouse over cup; VPA mice do not',
        ko: 'Rnf146군은 마우스를 더 찾지만 VPA군은 빈 통과 비슷',
      }
    },
  }
}
