/**
 * Within-family phenotype deviation for de novo variants in autism,
 * after Kim et al. (2025), Genome Medicine (doi:10.1186/s13073-025-01532-7).
 *
 * 1. Identical child score, distinct familial baselines: two autistic children with a
 *    de novo variant share the same SRS T-score (~73, population mean 50, SD 10), yet
 *    differ sharply in distance from their mid-parent averages (+3.5 SD vs +1.5 SD).
 * 2. Cohort distributions across three studies including Korea (78,685 individuals in
 *    21,735 families; ~2,700 families with parent scores): unaffected siblings score near
 *    the mid-parent average, autistic probands score well above it, and carriers of
 *    damaging de novo variants show a slightly larger average distance from parents.
 * 3. Mid-parent baseline alignment (16 simulated families): judging severe symptoms by
 *    score alone (T >= 76) vs distance from parents (Delta >= +2.6 SD). Aligning every
 *    family so its parents sit at 50 turns the first rule into the second, moving
 *    children across the cutoff in both directions with more newly rising above.
 * 4. Downstream discoveries: within-family severity sharpens the link with damaging
 *    de novo variants, uncovers 38 genes missed by score alone (20 in SFARI Gene, 18
 *    not in SFARI Gene requiring further study), and highlights 11 genes whose effects
 *    vary widely across families, in some cases depending on variant position in the gene.
 */
import {
  COLOR, arrow, clamp, dots, label, line, mix, n1, normal, phaseInOut, phaseOut, placeMotif, range,
  type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_PERSON_BUST } from './motifs/common'

const MONO = 'font-family:var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)'

const DEFS =
  MOTIF_PERSON_BUST +
  `<linearGradient id="familial-pink-fade" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0.34"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0.04"/>` +
  `</linearGradient>` +
  `<linearGradient id="familial-soft-fade" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0%" stop-color="${COLOR.soft}" stop-opacity="0.26"/>` +
  `<stop offset="100%" stop-color="${COLOR.soft}" stop-opacity="0.03"/>` +
  `</linearGradient>` +
  `<linearGradient id="familial-ink-fade" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0%" stop-color="${COLOR.ink}" stop-opacity="0.24"/>` +
  `<stop offset="100%" stop-color="${COLOR.ink}" stop-opacity="0.03"/>` +
  `</linearGradient>`

const FAMILIES = 16
const POPULATION = 50
const SD = 10
const SEVERE = POPULATION + 2.6 * SD // 76

const PLACES = [3, 11]

/** Timeline in seconds (34.0s total, ~1.67x of original 20.4s). */
const SAME = 1.1
const PARENTS = 2.0
const DISTANCE = 4.2
const COHORT = 8.0
const MANY = 13.8
const LINE = 15.8
const ALIGN = 18.0
const RESULT = 21.6
const DISCOVERY = 24.0
const GENES38 = 26.6
const VAR11 = 29.6
const END = 34.0

/** Plot frames. */
const ACT1_PLOT = { x: 104, y: 48, w: 362, h: 204, top: 58, bottom: 244, low: 26, high: 94 }
const ACT3_PLOT = { x: 104, y: 48, w: 362, h: 200, left: 120, right: 452, top: 58, bottom: 240, low: 32, high: 98 }

const y1 = (score: number) =>
  mix(ACT1_PLOT.bottom, ACT1_PLOT.top, (score - ACT1_PLOT.low) / (ACT1_PLOT.high - ACT1_PLOT.low))

const y3 = (score: number) =>
  mix(ACT3_PLOT.bottom, ACT3_PLOT.top, (score - ACT3_PLOT.low) / (ACT3_PLOT.high - ACT3_PLOT.low))

const colX = (i: number) => mix(ACT3_PLOT.left, ACT3_PLOT.right, i / (FAMILIES - 1))

interface Family {
  parents: [number, number]
  middle: number
  child: number
}

function makeFamily(middle: number, child: number, random: Random): Family {
  const apart = mix(2, 3.6, random())
  return {
    parents: random() < 0.5 ? [middle - apart, middle + apart] : [middle + apart, middle - apart],
    middle,
    child,
  }
}

/** Keep every child inside the plot before and after alignment, and clear of the cutoff line. */
const fits = (child: number, middle: number) =>
  [child, child - middle + POPULATION].every((v) => v > 59 && v < 95.5 && Math.abs(v - SEVERE) > 1.8)

function simulate(random: Random) {
  const same = mix(72.2, 73.6, random())
  const pair = [makeFamily(mix(37.2, 38.8, random()), same, random), makeFamily(mix(57.2, 58.8, random()), same, random)]
  const families = range(FAMILIES).map((i) => {
    const place = PLACES.indexOf(i)
    if (place >= 0) return pair[place]
    const middle = clamp(47 + 5 * normal(random), 37, 60)
    let child = 0
    while (!fits(child, middle)) child = 79 + 0.2 * (middle - 47) + 9 * normal(random)
    return makeFamily(middle, child, random)
  })
  const byScore = families.map((f) => f.child >= SEVERE)
  const byFamily = families.map((f) => f.child - f.middle >= SEVERE - POPULATION)
  const risen = range(FAMILIES).filter((i) => byFamily[i] && !byScore[i])
  const fallen = range(FAMILIES).filter((i) => byScore[i] && !byFamily[i])
  return {
    families,
    byScoreCount: byScore.filter(Boolean).length,
    byFamilyCount: byFamily.filter(Boolean).length,
    risen,
    fallen,
    clear: fallen.length >= 1 && fallen.length <= 2 && risen.length >= fallen.length + 2 && risen.length <= 6,
  }
}

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

function pill(
  x: number,
  y: number,
  w: number,
  h: number,
  text: string | Bilingual,
  {
    fill = COLOR.faint,
    fillOp = 0.26,
    stroke = COLOR.dim,
    strokeOp = 0.45,
    color = COLOR.ink,
    fontSize = 9.5,
    weight = 500,
  }: {
    fill?: string
    fillOp?: number
    stroke?: string
    strokeOp?: number
    color?: string
    fontSize?: number
    weight?: number
  } = {}
): string {
  return (
    rbox(
      x,
      y,
      w,
      h,
      h / 2,
      fill,
      `fill-opacity="${fillOp.toFixed(2)}" stroke="${stroke}" stroke-opacity="${strokeOp.toFixed(2)}" stroke-width="0.85"`
    ) +
    label(x + w / 2, y + h * 0.67, text, {
      anchor: 'middle',
      color,
      extra: `style="font-size:${fontSize}px;font-weight:${weight}"`,
    })
  )
}

/** Smooth Gaussian density curve path + filled area for Act 2 distributions. */
function bellPaths(
  xOfSd: (sd: number) => number,
  baseY: number,
  peakH: number,
  mu: number,
  sigma: number,
  sdMin: number,
  sdMax: number,
  steps = 44
): { stroke: string; fill: string } {
  const pts: Array<[number, number]> = []
  for (let i = 0; i <= steps; i++) {
    const sd = mix(sdMin, sdMax, i / steps)
    const z = (sd - mu) / sigma
    const h = peakH * Math.exp(-0.5 * z * z)
    pts.push([xOfSd(sd), baseY - h])
  }
  const top = pts.map(([x, y], idx) => `${idx === 0 ? 'M' : 'L'}${n1(x)} ${n1(y)}`).join('')
  const closed = `${top}L${n1(pts[pts.length - 1][0])} ${n1(baseY)}L${n1(pts[0][0])} ${n1(baseY)}Z`
  return { stroke: top, fill: closed }
}

/** Schematic gene-position variants for Act 4 right bottom panel (domain-dependent Delta). */
const GENE_VARIANTS = [
  { pos: 0.10, delta: 0.85, high: false },
  { pos: 0.21, delta: 1.15, high: false },
  { pos: 0.40, delta: 3.15, high: true },
  { pos: 0.48, delta: 3.70, high: true },
  { pos: 0.57, delta: 3.35, high: true },
  { pos: 0.64, delta: 2.85, high: true },
  { pos: 0.79, delta: 1.05, high: false },
  { pos: 0.90, delta: 0.75, high: false },
]

/** Typical vs variable-effect gene Delta spread points (in SD units) for Act 4 right top panel. */
const TYPICAL_DELTAS = [2.05, 2.22, 2.38, 2.52, 2.66, 2.80]
const VARIABLE_DELTAS = [0.65, 1.25, 1.95, 2.55, 3.10, 3.60, 4.05]

export function create(random: Random): Scene {
  let sim = simulate(random)
  for (let i = 0; i < 2000 && !sim.clear; i++) sim = simulate(random)
  const { families, byScoreCount, risen, fallen } = sim

  const enters = families.map((_, i) => MANY + 0.45 + 0.08 * i)
  const moves = families.map((_, i) => ALIGN + 0.45 + 0.10 * i)

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

  const person = (x: number, y: number, color: string, scale = 0.082, opacity = 1) =>
    placeMotif('m-person-bust', x, y, scale, { color, opacity })

  /** Act 1 (0.0s – 8.0s): Two autistic children with the same score, contrasting mid-parent baselines. */
  function act1(time: number): string {
    const shown = phaseOut(time, 0, 0.35) * (1 - phaseInOut(time, COHORT - 0.35, COHORT + 0.25))
    if (shown <= 0) return ''

    const fa = families[PLACES[0]]
    const fb = families[PLACES[1]]
    const childScore = Math.round(fa.child)
    const childY = y1(fa.child)
    const popY = y1(POPULATION)

    const childIn = phaseOut(time, 0.1, 0.65)
    const tieIn = phaseOut(time, SAME, SAME + 0.75)
    const pillIn = phaseOut(time, SAME + 0.45, SAME + 0.95)

    // Left axis ticks
    let axis =
      rbox(ACT1_PLOT.x, ACT1_PLOT.y, ACT1_PLOT.w, ACT1_PLOT.h, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      line(`M${ACT1_PLOT.x} ${ACT1_PLOT.bottom}V${ACT1_PLOT.top}`, COLOR.dim, 0.95, 'opacity="0.75"')

    ;[30, 50, 70, 90].forEach((sc) => {
      const gy = y1(sc)
      const isPop = sc === POPULATION
      axis +=
        line(
          `M${ACT1_PLOT.x} ${n1(gy)}H${ACT1_PLOT.x + ACT1_PLOT.w}`,
          isPop ? COLOR.dim : COLOR.faint,
          isPop ? 1 : 0.7,
          isPop ? 'stroke-dasharray="3 4" opacity="0.78"' : 'opacity="0.40"'
        ) +
        label(ACT1_PLOT.x - 8, gy + 3.5, String(sc), {
          anchor: 'end',
          color: isPop ? COLOR.ink : COLOR.dim,
          role: 'meta',
          extra: isPop ? 'style="font-weight:600"' : '',
        })
    })
    axis +=
      label(ACT1_PLOT.x - 8, popY + 15, { en: 'Pop. mean', ko: '일반 평균' }, { anchor: 'end', color: COLOR.soft, extra: 'style="font-size:9.3px"' }) +
      label(ACT1_PLOT.x - 8, ACT1_PLOT.y + 8, { en: 'T-score', ko: 'T-점수' }, { anchor: 'end', color: COLOR.soft, role: 'meta' })

    // Family A and Family B columns inside the plot frame (clean single divider below tie pill)
    const cols = [
      {
        f: fa,
        x0: 114,
        w: 166,
        title: { en: 'Family A', ko: '가족 A' },
        deltaLabel: { en: 'Large shift', ko: '큰 차이' },
        highlight: true,
        delay: 0,
      },
      {
        f: fb,
        x0: 290,
        w: 166,
        title: { en: 'Family B', ko: '가족 B' },
        deltaLabel: { en: 'Small shift', ko: '작은 차이' },
        highlight: false,
        delay: 0.75,
      },
    ]

    let pairSvg = line('M285 130V244', COLOR.faint, 0.9, 'stroke-dasharray="3 3" opacity="0.75"')
    cols.forEach(({ f, x0, w, title, deltaLabel, highlight, delay }) => {
      const p1X = x0 + 24
      const p2X = x0 + 48
      const childX = x0 + 82
      const boxX = x0 + 93
      const baseY = y1(f.middle)
      const p1Y = y1(f.parents[0])
      const p2Y = y1(f.parents[1])
      const delta = f.child - f.middle
      const sdVal = (delta / SD).toFixed(1)
      const midScore = Math.round(f.middle)
      const rawParLabelY = Math.min(242, Math.max(p1Y, p2Y) + 17.5)
      const parLabelY = Math.abs(rawParLabelY - popY) < 9 ? popY + 12 : rawParLabelY

      const parIn = phaseOut(time, PARENTS + delay * 0.8, PARENTS + 0.65 + delay * 0.8)
      const arrIn = phaseOut(time, DISTANCE + delay, DISTANCE + 0.85 + delay)
      const badgeIn = phaseOut(time, DISTANCE + 0.65 + delay, DISTANCE + 1.15 + delay)

      pairSvg += label(x0 + w / 2, 69, title, {
        anchor: 'middle',
        color: COLOR.ink,
        extra: 'style="font-size:11px;font-weight:600"',
      })

      // Child figure at identical vertical position
      pairSvg += fade(
        childIn,
        person(childX, childY, COLOR.pink, 0.082, 1) +
          `<circle cx="${n1(childX)}" cy="${n1(childY)}" r="12.5" fill="none" stroke="${COLOR.pink}" stroke-opacity="0.34" stroke-width="1"/>`
      )

      // Parents & mid-parent bar
      pairSvg += fade(
        parIn,
        line(`M${n1(x0 + 10)} ${n1(baseY)}H${n1(childX + 8)}`, COLOR.soft, 1.4) +
          person(p1X, p1Y, COLOR.soft, 0.068, 0.82) +
          person(p2X, p2Y, COLOR.soft, 0.068, 0.82) +
          label(x0 + 36, parLabelY, { en: `Parents: ${midScore}`, ko: `부모: ${midScore}` }, {
            anchor: 'middle',
            color: COLOR.soft,
            extra: 'style="font-size:9.3px"',
          })
      )

      // Vertical deviation arrow from mid-parent bar up to child
      const arrowTop = childY + 13
      if (arrIn > 0.04) {
        const curTop = mix(baseY, arrowTop, arrIn)
        pairSvg += line(arrow([childX, baseY], [childX, curTop], 5.5), highlight ? COLOR.pink : COLOR.ink, highlight ? 2 : 1.5)
      }

      // Quantitative delta callout box beside arrow (opaque bg under tint to clear gridlines)
      const boxH = 34
      const boxY = clamp((baseY + arrowTop) / 2 - boxH / 2, 134, 198)
      pairSvg += fade(
        badgeIn,
        rbox(boxX, boxY, 65, boxH, 4, COLOR.bg) +
          rbox(
            boxX,
            boxY,
            65,
            boxH,
            4,
            highlight ? COLOR.pink : COLOR.faint,
            `fill-opacity="${highlight ? '0.16' : '0.28'}" stroke="${highlight ? COLOR.pink : COLOR.dim}" stroke-opacity="${highlight ? '0.78' : '0.55'}" stroke-width="0.9"`
          ) +
          label(boxX + 32.5, boxY + 14, `+${sdVal} SD`, {
            anchor: 'middle',
            color: highlight ? COLOR.pink : COLOR.ink,
            extra: `style="${MONO};font-size:10.5px;font-weight:700"`,
          }) +
          label(boxX + 32.5, boxY + 27, deltaLabel, {
            anchor: 'middle',
            color: highlight ? COLOR.ink : COLOR.soft,
            extra: 'style="font-size:9.2px;font-weight:500"',
          })
      )
    })

    // Tie-line joining the two children at identical score
    const leftChildX = 114 + 82
    const rightChildX = 290 + 82
    const midX = (leftChildX + rightChildX) / 2
    let tie = ''
    if (tieIn > 0) {
      tie += line(
        `M${n1(leftChildX + 15)} ${n1(childY)}H${n1(mix(leftChildX + 15, rightChildX - 15, tieIn))}`,
        COLOR.pink,
        1.25,
        'stroke-dasharray="3 3"'
      )
    }
    tie += fade(
      childIn,
      label(midX, 86, { en: 'Autistic children with a de novo variant', ko: '새로운 유전변이가 있는 자폐인 자녀' }, {
        anchor: 'middle',
        color: COLOR.ink,
        extra: 'style="font-size:10.5px;font-weight:500"',
      })
    )
    tie += fade(
      pillIn,
      rbox(midX - 46, childY - 9.5, 92, 19, 9.5, COLOR.bg, `stroke="${COLOR.pink}" stroke-opacity="0.82" stroke-width="1"`) +
        label(midX, childY + 3.2, { en: `Same score: ${childScore}`, ko: `같은 점수: ${childScore}` }, {
          anchor: 'middle',
          color: COLOR.pink,
          extra: 'style="font-size:9.8px;font-weight:600"',
        })
    )

    // Bottom takeaway strip
    const footer =
      rbox(14, 260, 452, 26, 5, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(24, 276.5, {
        en: 'Absolute score alone hides how far a child shifted from their parents',
        ko: '자녀 점수만으로는 부모 평균에서 얼마나 벗어났는지 알기 어려움',
      }, { color: COLOR.soft, extra: 'style="font-size:9.8px"' }) +
      label(456, 276.5, 'Kim et al. 2025', { anchor: 'end', color: COLOR.dim, extra: 'style="font-size:9.5px"' })

    return fade(
      shown,
      label(14, 22, { en: 'Autism symptom score (SRS T-score)', ko: '자폐 증상 점수 (SRS T-점수)' }, { color: COLOR.ink, role: 'head' }) +
        pill(318, 9, 148, 19, { en: '21,735 families, 3 studies', ko: '3개 연구 21,735가족' }) +
        label(14, 38, { en: 'Why absolute score alone can misread a de novo variant', ko: '자녀 점수만 보면 새로운 유전변이의 영향을 오해할 수 있음' }, { role: 'meta' }) +
        axis +
        pairSvg +
        tie +
        footer
    )
  }

  /** Act 2 (8.0s – 13.8s): Empirical within-family distributions across ~2,700 families & pedigree design. */
  function act2(time: number): string {
    const shown = phaseInOut(time, COHORT, COHORT + 0.55) * (1 - phaseInOut(time, MANY - 0.35, MANY + 0.25))
    if (shown <= 0) return ''

    const sibIn = phaseOut(time, COHORT + 0.4, COHORT + 1.2)
    const noVarIn = phaseOut(time, COHORT + 1.4, COHORT + 2.3)
    const dmgIn = phaseOut(time, COHORT + 2.5, COHORT + 3.4)
    const diffIn = phaseOut(time, COHORT + 3.5, COHORT + 4.3)
    const pedIn = phaseOut(time, COHORT + 0.6, COHORT + 1.6)
    const statIn = phaseOut(time, COHORT + 1.9, COHORT + 2.9)

    // Left distribution card (x: 14..264, w: 250)
    const lx = 14
    const lw = 250
    const sdMin = -1.2
    const sdMax = 4.6
    const xSd = (sd: number) => mix(lx + 18, lx + lw - 14, (sd - sdMin) / (sdMax - sdMin))
    const zeroX = xSd(0)

    let left =
      rbox(lx, 48, lw, 202, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(lx + 12, 66, { en: 'Distance from mid-parent (Δ)', ko: '부모 평균과의 점수 차이 (Δ)' }, {
        color: COLOR.ink,
        extra: 'style="font-size:11.2px;font-weight:600"',
      }) +
      // Segmented zero reference line cleanly clearing each row label strip
      line(`M${n1(zeroX)} 98V124M${n1(zeroX)} 146V172M${n1(zeroX)} 194V224`, COLOR.dim, 1, 'stroke-dasharray="3 3" opacity="0.72"') +
      label(zeroX, 81, { en: 'Mid-parent = 0', ko: '부모 평균 = 0' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:8.6px"' }) +
      line(`M${lx + 18} 224H${lx + lw - 14}`, COLOR.dim, 0.9, 'opacity="0.75"')

    ;[0, 1, 2, 3, 4].forEach((sd) => {
      const gx = xSd(sd)
      left +=
        line(`M${n1(gx)} 224V228`, COLOR.dim, 0.85) +
        label(gx, 239, sd === 0 ? '0' : `+${sd}`, { anchor: 'middle', color: COLOR.dim, extra: 'style="font-size:9px"' })
    })
    left += label(lx + lw - 14, 239, 'SD', { anchor: 'end', color: COLOR.dim, extra: 'style="font-size:8.8px"' })

    // 3 stacked density curves
    const groups = [
      {
        y: 122,
        mu: 0.05,
        sigma: 0.56,
        peak: 26,
        stroke: COLOR.soft,
        grad: 'familial-soft-fade',
        name: { en: 'Unaffected siblings', ko: '자폐 없는 형제자매' },
        tag: { en: 'Near parents', ko: '부모와 비슷' },
        prog: sibIn,
        tagRight: true,
      },
      {
        y: 170,
        mu: 2.15,
        sigma: 0.76,
        peak: 25,
        stroke: COLOR.ink,
        grad: 'familial-ink-fade',
        name: { en: 'Autistic (no damaging variant)', ko: '자폐인 (손상 변이 없음)' },
        tag: { en: 'Well above', ko: '크게 높음' },
        prog: noVarIn,
        tagRight: false,
      },
      {
        y: 218,
        mu: 2.65,
        sigma: 0.78,
        peak: 27,
        stroke: COLOR.pink,
        grad: 'familial-pink-fade',
        name: { en: 'Autistic (damaging de novo)', ko: '자폐인 (손상 변이 보유)' },
        tag: { en: 'Larger avg. Δ', ko: '평균 차이 더 큼' },
        prog: dmgIn,
        tagRight: false,
      },
    ]

    groups.forEach(({ y, mu, sigma, peak, stroke, grad, name, tag, prog, tagRight }) => {
      if (prog <= 0) return
      const { stroke: dStroke, fill: dFill } = bellPaths(xSd, y, peak * prog, mu, sigma, sdMin, sdMax)
      const mx = xSd(mu)
      left += fade(
        prog,
        line(`M${lx + 18} ${y}H${lx + lw - 14}`, COLOR.faint, 0.75, 'opacity="0.65"') +
          `<path d="${dFill}" fill="url(#${grad})"/>` +
          line(dStroke, stroke, stroke === COLOR.pink ? 1.8 : 1.35) +
          line(`M${n1(mx)} ${n1(y - peak * prog - 2)}V${y}`, stroke, 1.1, 'stroke-dasharray="2 2"') +
          `<circle cx="${n1(mx)}" cy="${n1(y - peak * prog)}" r="2.3" fill="${stroke}"/>` +
          label(lx + 14, y - 30, name, {
            color: stroke === COLOR.pink ? COLOR.pink : COLOR.ink,
            extra: `style="font-size:9.6px;font-weight:${stroke === COLOR.pink ? 600 : 500}"`,
          }) +
          label(tagRight ? lx + lw - 14 : lx + lw - 14, y - 30, tag, {
            anchor: 'end',
            color: stroke === COLOR.pink ? COLOR.pink : COLOR.soft,
            extra: 'style="font-size:9px"',
          })
      )
    })

    // Stepped bracket highlighting the slightly larger average Δ with damaging de novo variants
    const xNo = xSd(2.15)
    const xDmg = xSd(2.65)
    left += fade(
      diffIn,
      line(`M${n1(xNo)} 172V181H${n1(xDmg)}V188`, COLOR.pink, 1.3) +
        `<path d="M${n1(xDmg - 2.4)} 185.5L${n1(xDmg)} 188.5L${n1(xDmg + 2.4)} 185.5" fill="none" stroke="${COLOR.pink}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>`
    )

    // Right card: Family pedigree schematic + Cohort scale (x: 276..466, w: 190)
    const rx = 276
    const rw = 190
    const cx = rx + rw / 2 // 371
    let right =
      rbox(rx, 48, rw, 202, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(rx + 12, 66, { en: 'Within-family baseline', ko: '가족 내 비교 구조' }, {
        color: COLOR.ink,
        extra: 'style="font-size:11.2px;font-weight:600"',
      })

    // Pedigree schematic
    const pLeft = cx - 38
    const pRight = cx + 38
    const pY = 92
    const sibX = cx - 42
    const proX = cx + 42
    const kidY = 136
    right += fade(
      pedIn,
      line(`M${pLeft + 11} ${pY}H${pRight - 11}`, COLOR.soft, 1.2) +
        line(`M${cx} ${pY}V114`, COLOR.dim, 1.1) +
        line(`M${sibX} 114H${proX}`, COLOR.dim, 1.1) +
        line(`M${sibX} 114V${kidY - 11}`, COLOR.soft, 1.1) +
        line(`M${proX} 114V${kidY - 11}`, COLOR.pink, 1.35) +
        person(pLeft, pY, COLOR.soft, 0.068, 0.85) +
        person(pRight, pY, COLOR.soft, 0.068, 0.85) +
        `<circle cx="${cx}" cy="${pY}" r="3.4" fill="${COLOR.ink}"/>` +
        label(cx, pY - 8, { en: 'Mid-parent', ko: '부모 평균' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:8.8px"' }) +
        person(sibX, kidY, COLOR.soft, 0.068, 0.85) +
        person(proX, kidY, COLOR.pink, 0.072, 1) +
        label(sibX, kidY + 18, { en: 'Sibling (Δ ≈ 0)', ko: '형제 (Δ ≈ 0)' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:8.8px"' }) +
        label(proX, kidY + 18, { en: 'Autistic (Δ >> 0)', ko: '자폐인 (큰 Δ)' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:8.8px;font-weight:600"' })
    )

    // Divider + 3 cohort count rows
    const stats = [
      { label: { en: 'Total people', ko: '전체 참여자' }, val: '78,685', color: COLOR.ink },
      { label: { en: 'Families (3 studies)', ko: '전체 가족 (한국 포함)' }, val: '21,735', color: COLOR.ink },
      { label: { en: 'With parent scores', ko: '부모 점수 보유 가족' }, val: '~2,700', color: COLOR.pink },
    ]
    right += line(`M${rx + 12} 166H${rx + rw - 12}`, COLOR.faint, 0.9)
    stats.forEach((st, idx) => {
      const sy = 186 + idx * 23
      const sProg = phaseOut(time, COHORT + 1.8 + idx * 0.25, COHORT + 2.4 + idx * 0.25)
      right += fade(
        statIn * sProg,
        label(rx + 12, sy, st.label, { color: COLOR.soft, extra: 'style="font-size:10px"' }) +
          label(rx + rw - 12, sy, st.val, {
            anchor: 'end',
            color: st.color,
            extra: `style="${MONO};font-size:11px;font-weight:700"`,
          }) +
          (idx < 2 ? line(`M${rx + 12} ${sy + 7.5}H${rx + rw - 12}`, COLOR.faint, 0.6, 'opacity="0.55"') : '')
      )
    })

    const footer =
      rbox(14, 260, 452, 26, 5, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(24, 276.5, {
        en: 'Autistic probands score far above parents; unaffected siblings sit near parents',
        ko: '자폐인은 부모 평균을 크게 웃돌고 비자폐 형제자매는 부모 평균 근처에 분포',
      }, { color: COLOR.soft, extra: 'style="font-size:9.8px"' }) +
      label(456, 276.5, 'Kim et al. 2025', { anchor: 'end', color: COLOR.dim, extra: 'style="font-size:9.5px"' })

    return fade(
      shown,
      label(14, 22, { en: 'Within-family scores across three cohorts', ko: '3개 연구 코호트의 가족 내 점수 분포' }, { color: COLOR.ink, role: 'head' }) +
        pill(318, 9, 148, 19, { en: '~2,700 parent-score families', ko: '부모 점수 약 2,700가족' }) +
        label(14, 38, { en: '78,685 individuals in 21,735 families, including a Korean cohort', ko: '한국 코호트를 포함한 21,735가족 78,685명 유전체와 증상 자료' }, { role: 'meta' }) +
        left +
        right +
        footer
    )
  }

  /** Act 3 (13.8s – 24.0s): 16 simulated families aligned to mid-parent baseline; bidirectional crossings. */
  function act3(time: number): string {
    const shown = phaseInOut(time, MANY, MANY + 0.55) * (1 - phaseInOut(time, DISCOVERY - 0.35, DISCOVERY + 0.25))
    if (shown <= 0) return ''

    const within = phaseOut(time, ALIGN, ALIGN + 0.7)
    const oldOp = Math.max(0, 1 - within * 2.2)
    const newOp = Math.max(0, (within - 0.45) * 1.9)
    const severeIn = phaseOut(time, LINE, LINE + 0.7)
    const resIn = phaseOut(time, RESULT, RESULT + 0.55)
    const judged = time >= LINE + 0.55

    // Dynamic top-right pill
    let topPill = ''
    if (time < LINE + 0.4) {
      topPill = pill(326, 9, 140, 19, { en: `${FAMILIES} simulated families`, ko: `모의 가족 ${FAMILIES}가구` })
    } else if (time < RESULT) {
      topPill = pill(320, 9, 146, 19, {
        en: `Above score 76: ${byScoreCount} / ${FAMILIES}`,
        ko: `점수 76 이상: ${byScoreCount} / ${FAMILIES}`,
      })
    } else {
      topPill = pill(
        304,
        9,
        162,
        19,
        {
          en: `Newly above +${risen.length}, below -${fallen.length}`,
          ko: `새로 넘음 +${risen.length}, 아래 -${fallen.length}`,
        },
        { fill: COLOR.pink, fillOp: 0.16, stroke: COLOR.pink, strokeOp: 0.72, color: COLOR.pink, weight: 600 }
      )
    }

    // Plot backdrop & axes
    const popY = y3(POPULATION)
    const sevY = y3(SEVERE)
    let plot =
      rbox(ACT3_PLOT.x, ACT3_PLOT.y, ACT3_PLOT.w, ACT3_PLOT.h, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      line(`M${ACT3_PLOT.x} ${ACT3_PLOT.bottom}V${ACT3_PLOT.top}`, COLOR.dim, 0.95, 'opacity="0.75"')

    ;[40, 60, 90].forEach((sc) => {
      const gy = y3(sc)
      plot +=
        line(`M${ACT3_PLOT.x} ${n1(gy)}H${ACT3_PLOT.x + ACT3_PLOT.w}`, COLOR.faint, 0.7, 'opacity="0.35"') +
        label(ACT3_PLOT.x - 8, gy + 3.2, String(sc), { anchor: 'end', color: COLOR.dim, extra: 'style="font-size:9px"' })
    })

    // Population mean / aligned mid-parent baseline at 50
    plot +=
      line(
        `M${ACT3_PLOT.x} ${n1(popY)}H${ACT3_PLOT.x + ACT3_PLOT.w}`,
        within > 0.5 ? COLOR.ink : COLOR.dim,
        within > 0.5 ? 1.15 : 1,
        'stroke-dasharray="3 4" opacity="0.85"'
      ) +
      fade(
        oldOp,
        label(ACT3_PLOT.x - 8, popY - 2, { en: 'Pop. mean', ko: '일반 평균' }, { anchor: 'end', color: COLOR.soft, role: 'meta' }) +
          label(ACT3_PLOT.x - 8, popY + 10.5, '(50)', { anchor: 'end', color: COLOR.dim, extra: `style="${MONO};font-size:9.3px"` })
      ) +
      fade(
        newOp,
        label(ACT3_PLOT.x - 8, popY - 2, { en: 'Parents', ko: '부모 평균' }, { anchor: 'end', color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
          label(ACT3_PLOT.x - 8, popY + 10.5, 'Δ = 0', { anchor: 'end', color: COLOR.ink, extra: `style="${MONO};font-size:9.3px"` })
      )

    // Severe threshold line at 76 (or Δ >= +2.6 SD after alignment)
    plot += fade(
      severeIn,
      line(`M${ACT3_PLOT.x} ${n1(sevY)}H${n1(mix(ACT3_PLOT.x, ACT3_PLOT.x + ACT3_PLOT.w, severeIn))}`, COLOR.pink, 1.25, 'stroke-dasharray="5 3"') +
        fade(
          oldOp,
          label(ACT3_PLOT.x - 8, sevY - 2, { en: 'Severe cut', ko: '심한 기준' }, { anchor: 'end', color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
            label(ACT3_PLOT.x - 8, sevY + 10.5, '≥ 76', { anchor: 'end', color: COLOR.pink, extra: `style="${MONO};font-size:9.5px;font-weight:600"` })
        ) +
        fade(
          newOp,
          label(ACT3_PLOT.x - 8, sevY - 2, { en: 'Severe Δ', ko: '심한 차이' }, { anchor: 'end', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' }) +
            label(ACT3_PLOT.x - 8, sevY + 10.5, '≥ +2.6 SD', { anchor: 'end', color: COLOR.pink, extra: `style="${MONO};font-size:9.2px;font-weight:600"` })
        )
    )

    // 16 family stems, mid-parent bars, child dots, and reclassification rings
    let stems = ''
    let risenStems = ''
    let parentBars = ''
    let alignedBars = ''
    let rings = ''
    const above: Array<[number, number]> = []
    const below: Array<[number, number]> = []

    families.forEach((f, i) => {
      const grown = phaseOut(time, enters[i], enters[i] + 0.48)
      if (grown <= 0) return
      const x = colX(i)
      const moved = phaseInOut(time, moves[i], moves[i] + 1.25)
      const shift = (POPULATION - f.middle) * moved
      const base = y3(f.middle + shift)
      const top = y3(mix(f.middle, f.child, grown) + shift)
      const isRisen = risen.includes(i)
      const isFallen = fallen.includes(i)

      if (isRisen && resIn > 0.2) risenStems += `M${n1(x)} ${n1(base)}V${n1(top)}`
      else stems += `M${n1(x)} ${n1(base)}V${n1(top)}`

      if (moved > 0.85) alignedBars += `M${n1(x - 5.5)} ${n1(base)}h11`
      else parentBars += `M${n1(x - 5.5)} ${n1(base)}h11`

      ;(!judged || f.child + shift >= SEVERE ? above : below).push([x, top])

      if (isRisen) {
        const r = 7.6 * phaseOut(time, RESULT + 0.09 * risen.indexOf(i), RESULT + 0.48 + 0.09 * risen.indexOf(i))
        if (r > 0.3) {
          rings +=
            `<circle cx="${n1(x)}" cy="${n1(top)}" r="${n1(r)}" fill="none" stroke="${COLOR.ink}" stroke-width="1.5"/>` +
            `<path d="M${n1(x - 3)} ${n1(top - 11.5)}L${n1(x)} ${n1(top - 15)}L${n1(x + 3)} ${n1(top - 11.5)}" fill="none" stroke="${COLOR.ink}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>`
        }
      } else if (isFallen) {
        const fProg = phaseOut(time, RESULT + 0.12 * fallen.indexOf(i), RESULT + 0.5 + 0.12 * fallen.indexOf(i))
        if (fProg > 0.1) {
          rings += fade(
            fProg,
            `<circle cx="${n1(x)}" cy="${n1(top)}" r="6.8" fill="none" stroke="${COLOR.dim}" stroke-width="1.1" stroke-dasharray="2 2"/>` +
              `<path d="M${n1(x - 2.8)} ${n1(top + 10.5)}L${n1(x)} ${n1(top + 13.5)}L${n1(x + 2.8)} ${n1(top + 10.5)}" fill="none" stroke="${COLOR.dim}" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"/>`
          )
        }
      }
    })

    const colsMarkup =
      line(stems, COLOR.pink, 1.15, 'opacity="0.40"') +
      line(risenStems, COLOR.pink, 1.65, 'opacity="0.82"') +
      line(parentBars, COLOR.soft, 2.3) +
      line(alignedBars, COLOR.ink, 2.3) +
      dots(above, 4.3, COLOR.pink) +
      below
        .map(
          ([x, at]) =>
            `<circle cx="${n1(x)}" cy="${n1(at)}" r="3.7" fill="${COLOR.bg}" stroke="${COLOR.pink}" stroke-width="1.4"/>`
        )
        .join('') +
      rings

    // Bottom legend bar
    const legend =
      rbox(14, 260, 452, 26, 5, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      line('M25 273h11', COLOR.soft, 2.4) +
      label(41, 276.5, { en: 'Mid-parent', ko: '부모 평균' }, { color: COLOR.soft, extra: 'style="font-size:9.6px"' }) +
      dots([[116, 273]], 4, COLOR.pink) +
      label(125, 276.5, { en: 'Above cutoff', ko: '기준 이상' }, { color: COLOR.soft, extra: 'style="font-size:9.6px"' }) +
      `<circle cx="212" cy="273" r="3.5" fill="${COLOR.bg}" stroke="${COLOR.pink}" stroke-width="1.35"/>` +
      label(221, 276.5, { en: 'Below cutoff', ko: '기준 미만' }, { color: COLOR.soft, extra: 'style="font-size:9.6px"' }) +
      fade(
        resIn,
        `<circle cx="308" cy="273" r="5" fill="none" stroke="${COLOR.ink}" stroke-width="1.4"/>` +
          label(318, 276.5, {
            en: `Newly above (+${risen.length})`,
            ko: `새로 넘음 (+${risen.length})`,
          }, { color: COLOR.ink, extra: 'style="font-size:9.6px;font-weight:600"' })
      )

    return fade(
      shown,
      fade(oldOp, label(14, 22, { en: 'Judged by child score alone', ko: '자녀 점수만으로 나눈 기준' }, { color: COLOR.ink, role: 'head' })) +
        fade(newOp, label(14, 22, { en: 'Aligned to each family mid-parent', ko: '가족별 부모 평균선에 맞춘 기준' }, { color: COLOR.ink, role: 'head' })) +
        topPill +
        fade(
          oldOp,
          label(14, 38, { en: 'Severe cutoff: child score ≥ 76 regardless of parent score', ko: '심한 증상 기준: 부모 점수와 무관하게 자녀 76 이상' }, { role: 'meta' })
        ) +
        fade(
          newOp,
          label(14, 38, { en: 'Aligning parents at 50 turns the cutoff into Δ ≥ +2.6 SD', ko: '부모 평균을 50에 맞추면 같은 선이 부모 대비 +2.6 SD 기준' }, { role: 'meta' })
        ) +
        plot +
        colsMarkup +
        legend
    )
  }

  /** Act 4 (24.0s – 34.0s, and Infinity still): 38 newly discovered genes & 11 variable-effect genes. */
  function act4(time: number): string {
    const shown = phaseInOut(time, DISCOVERY, DISCOVERY + 0.55)
    if (shown <= 0) return ''

    const sigBar1 = phaseOut(time, DISCOVERY + 0.45, DISCOVERY + 1.15)
    const sigBar2 = phaseOut(time, DISCOVERY + 0.95, DISCOVERY + 1.75)
    const gridDone = phaseOut(time, GENES38 + 1.5, GENES38 + 2.2)
    const spreadIn = phaseOut(time, VAR11, VAR11 + 0.95)
    const genePosIn = phaseOut(time, VAR11 + 1.1, VAR11 + 2.1)
    const caveatIn = phaseOut(time, VAR11 + 1.8, VAR11 + 2.6)

    // Left card: Clearer damaging-variant link + 38 genes missed by score alone
    const lx = 14
    const lw = 220
    const barX = 96
    const barW = 124
    let left =
      rbox(lx, 48, lw, 204, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(lx + 12, 66, { en: 'Link to damaging de novo', ko: '유전자 손상 변이 관련성' }, {
        color: COLOR.ink,
        extra: 'style="font-size:11px;font-weight:600"',
      }) +
      // Bar 1: Score alone
      label(lx + 12, 86, { en: 'Score alone', ko: '점수 단독' }, { color: COLOR.soft, extra: 'style="font-size:9.6px"' }) +
      rbox(barX, 78, barW, 8, 2.5, COLOR.faint, 'fill-opacity="0.42"') +
      (sigBar1 > 0.02 ? rbox(barX, 78, 60 * sigBar1, 8, 2.5, COLOR.soft) : '') +
      // Bar 2: Distance from parents
      label(lx + 12, 105, { en: 'Parent Δ', ko: '부모 차이' }, { color: COLOR.pink, extra: 'style="font-size:9.6px;font-weight:600"' }) +
      rbox(barX, 97, barW, 8, 2.5, COLOR.faint, 'fill-opacity="0.42"') +
      (sigBar2 > 0.02 ? rbox(barX, 97, 104 * sigBar2, 8, 2.5, COLOR.pink) : '') +
      fade(
        sigBar2,
        label(lx + lw - 12, 117, { en: 'Clearer association', ko: '관련성이 더 뚜렷함' }, {
          anchor: 'end',
          color: COLOR.pink,
          extra: 'style="font-size:9px;font-weight:600"',
        })
      ) +
      line(`M${lx + 12} 124H${lx + lw - 12}`, COLOR.faint, 0.9) +
      label(lx + 12, 141, { en: '38 genes missed by score alone', ko: '점수만으로 놓친 유전자 38개' }, {
        color: COLOR.ink,
        extra: 'style="font-size:10.8px;font-weight:600"',
      })

    // 38-gene tile matrix (10 cols x 4 rows, exact 38 tiles: 20 SFARI + 18 non-SFARI)
    const colsN = 10
    const tileW = 14
    const tileH = 11.5
    const pitchX = 19.6
    const pitchY = 15.5
    const gridX = lx + 14
    const gridY = 150
    for (let i = 0; i < 38; i++) {
      const col = i % colsN
      const row = Math.floor(i / colsN)
      const isNew = i >= 20 // 18 not in SFARI Gene
      const tIn = phaseOut(time, GENES38 + i * 0.04, GENES38 + 0.35 + i * 0.04)
      if (tIn <= 0) continue
      const tx = gridX + col * pitchX
      const ty = gridY + row * pitchY
      left += fade(
        tIn,
        rbox(
          tx,
          ty,
          tileW,
          tileH,
          2.5,
          isNew ? COLOR.pink : COLOR.soft,
          `fill-opacity="${isNew ? '0.28' : '0.22'}" stroke="${isNew ? COLOR.pink : COLOR.soft}" stroke-opacity="${isNew ? '0.88' : '0.58'}" stroke-width="0.9"`
        ) +
          (isNew
            ? `<circle cx="${n1(tx + tileW / 2)}" cy="${n1(ty + tileH / 2)}" r="1.7" fill="${COLOR.pink}"/>`
            : '')
      )
    }

    left += fade(
      gridDone,
      rbox(lx + 14, 217, 9, 9, 2, COLOR.soft, `fill-opacity="0.26" stroke="${COLOR.soft}" stroke-width="0.9"`) +
        label(lx + 27, 225, { en: '20 in SFARI', ko: 'SFARI 등재 20' }, { color: COLOR.soft, extra: 'style="font-size:9.3px"' }) +
        rbox(lx + 114, 217, 9, 9, 2, COLOR.pink, `fill-opacity="0.30" stroke="${COLOR.pink}" stroke-width="0.9"`) +
        label(lx + 127, 225, { en: '18 not in SFARI', ko: 'SFARI 미등재 18' }, { color: COLOR.pink, extra: 'style="font-size:9.3px;font-weight:600"' }) +
        label(lx + 14, 241, { en: '18 candidates need further study', ko: '미등재 18개는 역할 추가 연구 필요' }, {
          color: COLOR.dim,
          extra: 'style="font-size:9.1px"',
        })
    )

    // Right card: 11 variable-effect genes & variant position within a gene
    const rx = 246
    const rw = 220
    const spX0 = 322
    const spX1 = 452
    const sdToX = (sd: number) => mix(spX0, spX1, clamp(sd / 4.4))

    let right =
      rbox(rx, 48, rw, 204, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(rx + 12, 66, { en: '11 variable-effect genes', ko: '가족별 영향 차가 큰 11개 유전자' }, {
        color: COLOR.ink,
        extra: 'style="font-size:11px;font-weight:600"',
      }) +
      label(rx + 12, 80, { en: 'Effect differs widely from family to family', ko: '같은 유전자라도 가족마다 점수 차가 크게 다름' }, {
        color: COLOR.soft,
        extra: 'style="font-size:9.2px"',
      })

    // Family-to-family spread schematic (Typical vs 11 variable genes)
    const typY = 102
    const varY = 126
    right += fade(
      spreadIn,
      label(rx + 12, typY + 3.5, { en: 'Consistent', ko: '일정한 영향' }, { color: COLOR.soft, extra: 'style="font-size:9.4px"' }) +
        line(`M${spX0} ${typY}H${spX1}`, COLOR.faint, 1) +
        line(`M${n1(sdToX(TYPICAL_DELTAS[0]))} ${typY}H${n1(sdToX(TYPICAL_DELTAS[TYPICAL_DELTAS.length - 1]))}`, COLOR.soft, 2.2) +
        dots(
          TYPICAL_DELTAS.map((d) => [sdToX(d), typY]),
          2.6,
          COLOR.soft
        ) +
        label(rx + 12, varY + 3.5, { en: '11 genes', ko: '변동 11개' }, { color: COLOR.pink, extra: 'style="font-size:9.6px;font-weight:700"' }) +
        line(`M${spX0} ${varY}H${spX1}`, COLOR.faint, 1) +
        line(
          `M${n1(sdToX(VARIABLE_DELTAS[0]))} ${varY}H${n1(sdToX(VARIABLE_DELTAS[VARIABLE_DELTAS.length - 1]))}`,
          COLOR.pink,
          1.4,
          'stroke-dasharray="3 2.5"'
        ) +
        dots(
          VARIABLE_DELTAS.map((d) => [sdToX(d), varY]),
          3.1,
          COLOR.pink
        ) +
        label(spX0, 141, 'Δ 0', { color: COLOR.dim, extra: `style="${MONO};font-size:8.6px"` }) +
        label((spX0 + spX1) / 2, 141, { en: 'Wide spread', ko: '큰 편차' }, {
          anchor: 'middle',
          color: COLOR.pink,
          extra: 'style="font-size:8.9px;font-weight:600"',
        }) +
        label(spX1, 141, '+4 SD', { anchor: 'end', color: COLOR.dim, extra: `style="${MONO};font-size:8.6px"` })
    )

    // Divider + Gene-position schematic (some genes show position-dependent effect)
    const gX0 = 268
    const gX1 = 446
    const gY = 219
    right +=
      line(`M${rx + 12} 149H${rx + rw - 12}`, COLOR.faint, 0.9) +
      label(rx + 12, 165, { en: 'Effect depends on variant position', ko: '유전자 내 변이 위치에 따른 영향 차이' }, {
        color: COLOR.ink,
        extra: 'style="font-size:10.4px;font-weight:600"',
      })

    if (genePosIn > 0) {
      let lolli =
        line(`M${gX0} ${gY}H${gX1}`, COLOR.dim, 1.4) +
        label(gX0 - 4, gY + 3, "5'", { anchor: 'end', color: COLOR.dim, extra: `style="${MONO};font-size:8.5px"` }) +
        label(gX1 + 4, gY + 3, "3'", { color: COLOR.dim, extra: `style="${MONO};font-size:8.5px"` }) +
        // 3 functional domain blocks along the gene
        rbox(gX0 + 8, gY - 5, 42, 10, 3, COLOR.faint, `fill-opacity="0.55" stroke="${COLOR.dim}" stroke-width="0.8"`) +
        rbox(gX0 + 62, gY - 5, 62, 10, 3, COLOR.pink, `fill-opacity="0.22" stroke="${COLOR.pink}" stroke-opacity="0.82" stroke-width="0.95"`) +
        rbox(gX0 + 134, gY - 5, 36, 10, 3, COLOR.faint, `fill-opacity="0.55" stroke="${COLOR.dim}" stroke-width="0.8"`)

      GENE_VARIANTS.forEach((v, idx) => {
        const vIn = phaseOut(time, VAR11 + 1.15 + idx * 0.08, VAR11 + 1.65 + idx * 0.08)
        if (vIn <= 0) return
        const vx = mix(gX0 + 6, gX1 - 6, v.pos)
        const stemH = v.delta * 7.2 * vIn
        const topY = gY - 6 - stemH
        const col = v.high ? COLOR.pink : COLOR.soft
        lolli +=
          line(`M${n1(vx)} ${gY - 6}V${n1(topY)}`, col, v.high ? 1.55 : 1.15) +
          `<circle cx="${n1(vx)}" cy="${n1(topY)}" r="${v.high ? '3.1' : '2.4'}" fill="${col}"/>`
      })

      lolli +=
        label(gX0 + 93, 177, { en: 'Large Δ', ko: '큰 차이' }, {
          anchor: 'middle',
          color: COLOR.pink,
          extra: 'style="font-size:9px;font-weight:600"',
        }) +
        label(gX0 + 29, 196, { en: 'Small Δ', ko: '작은 차이' }, {
          anchor: 'middle',
          color: COLOR.soft,
          extra: 'style="font-size:8.6px"',
        }) +
        label(rx + 12, 241, { en: 'Schematic: stem height = familial Δ', ko: '모식도: 막대 높이 = 부모 평균과의 차이' }, {
          color: COLOR.dim,
          extra: 'style="font-size:9.1px"',
        })

      right += fade(genePosIn, lolli)
    }

    // Bottom caveat strip (missing parent scores & cohort representativeness)
    const footer = fade(
      caveatIn,
      rbox(14, 260, 452, 26, 5, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(24, 276.5, {
          en: 'Caveat: incomplete family scores may miss genes; cohorts may differ from general population',
          ko: '한계: 가족 점수 누락으로 놓친 유전자 가능성, 참여 가족은 일반 인구와 다를 수 있음',
        }, { color: COLOR.soft, extra: 'style="font-size:9.3px"' })
    )

    return fade(
      shown,
      label(14, 22, { en: 'Genes uncovered by within-family distance', ko: '가족 내 비교로 새로 드러난 유전자' }, { color: COLOR.ink, role: 'head' }) +
        pill(358, 9, 108, 19, 'Kim et al. 2025') +
        label(14, 38, { en: 'Clearer link with damaging variants, 38 new genes, and locus-varying effects', ko: '손상 변이 관련성 강화, 유전자 38개 추가 발견, 변이 위치별 영향 차이' }, { role: 'meta' }) +
        left +
        right +
        footer
    )
  }

  return {
    seconds: END,
    defs: DEFS,
    draw(time, includeDefs = true) {
      return (includeDefs ? `<defs>${DEFS}</defs>` : '') + act1(time) + act2(time) + act3(time) + act4(time)
    },
    caption(time) {
      if (time < PARENTS) {
        return {
          en: 'Two autistic children share the exact same symptom score',
          ko: '증상 점수가 똑같은 두 자폐인 자녀',
        }
      }
      if (time < DISTANCE) {
        return {
          en: 'Yet their parents have very different baseline scores',
          ko: '하지만 두 가족의 부모 평균 점수는 크게 다름',
        }
      }
      if (time < COHORT) {
        return {
          en: 'Same score, different distance from each mid-parent mean',
          ko: '점수는 같아도 부모 평균과의 차이는 크게 다름',
        }
      }
      if (time < MANY) {
        return {
          en: 'In ~2,700 families, damaging variants widen parent distance',
          ko: '약 2,700가족 비교: 손상 변이 보유 시 부모와 차이 확대',
        }
      }
      if (time < ALIGN) {
        return {
          en: `${FAMILIES} simulated families judged by each child score alone`,
          ko: `모의 가족 ${FAMILIES}가구에서 자녀 점수만으로 나눈 결과`,
        }
      }
      if (time < RESULT) {
        return {
          en: 'Aligning all families to a shared mid-parent baseline',
          ko: '모든 가족의 부모 평균을 같은 기준선에 맞춘 모습',
        }
      }
      if (time < DISCOVERY) {
        return {
          en: `${risen.length} children newly exceed threshold relative to parents`,
          ko: `부모와 비교하자 기준을 새로 넘은 자녀 ${risen.length}명`,
        }
      }
      if (time < GENES38) {
        return {
          en: 'Within-family distance sharpens damaging variant signals',
          ko: '부모와의 차이 기준이 손상 변이 관련성을 더 뚜렷이 포착',
        }
      }
      if (time < VAR11) {
        return {
          en: '38 genes newly found, including 18 outside SFARI Gene',
          ko: '점수만으로 놓친 유전자 38개 발견, 18개는 SFARI 미등재',
        }
      }
      return {
        en: '11 genes show variable effects tied to variant position',
        ko: '가족별 영향 차가 큰 11개 유전자와 변이 위치 효과',
      }
    },
  }
}
