/**
 * Functional convergence of five autism-linked regulators, after Fazel Darbandi, An et al. (2024),
 * Cell Reports (doi:10.1016/j.celrep.2024.114329).
 *
 * 1. Developing cortex & functional convergence: five regulators with different shapes and roles
 *    (ARID1B, BCL11A, FOXP1, TBR1, TCF7L2) are co-expressed in developing human cortex (week 23)
 *    and mouse embryos. All five converge just before gene starts at ~12,000 shared cortical sites
 *    (measured in bulk tissue; single-cell co-occupancy is not directly resolved).
 * 2. Shared gene program & specificity: genes near these shared points form an active network in
 *    neural progenitors and neurons. While 96 of 102 autism-linked genes (94%) carry such a site,
 *    about 66% of other genes do too, so this binding pattern alone cannot distinguish autism genes.
 * 3. Recurring DNA motifs: sequences at shared sites are enriched for short motifs of partner
 *    regulators such as ZNF143 and YY1, suggesting cooperation within a larger protein complex.
 *    The sequence logo shows a simplified ZNF143 pattern aligned across sampled shared sites.
 * 4. Direct regulatory test at BCL11A: four of the five regulators bind a DNA control region
 *    regulating BCL11A. In mice without TBR1 this region weakens sharply, and blocking it in mouse
 *    neurons lowers BCL11A activity to about a tenth (~10%).
 * 5. Convergent cell-fate shift in vitro: lowering either ARID1B or TBR1 in cultured mouse cortical
 *    cells produces a similar shift by day 8 (~3x fewer neurons, ~4.5x more glia). Whether these
 *    dish changes occur in autistic people or contribute to autism remains open.
 */
import {
  COLOR, HALO, area, arrow, box, clamp, dots, label, line, mean, mix, n1, normal, phase, phaseInOut, phaseOut,
  placeMotif, range, shuffle, type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_PYRAMIDAL_MINI } from './motifs/common'
import {
  MOTIF_ASTROCYTE, MOTIF_BRAIN_FETAL, MOTIF_CULTURE_DISH, MOTIF_NEURON_IMMATURE, MOTIF_NEURON_MATURE,
  MOTIF_RADIAL_GLIA,
} from './motifs/brain'

const MONO = 'font-family:var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)'

const DEFS =
  MOTIF_BRAIN_FETAL +
  MOTIF_RADIAL_GLIA +
  MOTIF_NEURON_IMMATURE +
  MOTIF_NEURON_MATURE +
  MOTIF_CULTURE_DISH +
  MOTIF_PYRAMIDAL_MINI +
  MOTIF_ASTROCYTE +
  `<linearGradient id="regulators-dna-fade" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.dim}" stop-opacity="0"/>` +
  `<stop offset="10%" stop-color="${COLOR.dim}" stop-opacity="0.9"/>` +
  `<stop offset="90%" stop-color="${COLOR.dim}" stop-opacity="0.9"/>` +
  `<stop offset="100%" stop-color="${COLOR.dim}" stop-opacity="0"/>` +
  `</linearGradient>` +
  `<radialGradient id="regulators-glow" cx="50%" cy="50%" r="50%">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0.34"/>` +
  `<stop offset="68%" stop-color="${COLOR.pink}" stop-opacity="0.10"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0"/>` +
  `</radialGradient>`

const NAMES = ['ARID1B', 'BCL11A', 'FOXP1', 'TBR1', 'TCF7L2']
const ALL = NAMES.length
/** Indices of the two regulators perturbed in the day-8 dish assay (ARID1B, TBR1). */
const LOWERED = [0, 3]
/** Four regulators shown binding the BCL11A control region (including TBR1). */
const BCL11A_BINDERS = [0, 1, 2, 3]

/** Candidate genomic loci along the DNA axis in Act 1B; only the middle locus is open. */
const PLACES = [64, 152, 240, 328, 416]
const SHARED = 2
const STAY = { open: 0.97, closed: 0.22 }

const MOTIF = 'ACTACAATTCCC'
const LETTERS = 'ACGT'
const SITES = 60
const ROWS = 5
const COLUMNS = 28
/** First column of the aligned motif so the sequence logo sits directly underneath. */
const START = 5

const GENES = 7
const CELLS = { neurons: 15, glia: 3 }
const CHANGE = { neurons: 1 / 3, glia: 4.5 }

const TOP = 22
const NAME_Y = 44
const MIDDLE = 240
/** Shared-point geometry: prominent in Act 1B, then compact in Acts 2–3 to open space below. */
const VIEW = { y: [148, 76], radius: [17, 10], size: [7.8, 5.1], dna: [178, 96] }
const DISH = { x: [85, 240, 395], cardX: [14, 169, 324], cardW: 142, y: 152, rx: 50, ry: 17 }

/** Timeline in seconds (42.5s = ~1.47x of original 28.9s across five substantive scientific acts). */
const OUT = 3.2
const FALL = 4.4
const EACH = 0.56
const CONVERGE = 8.1
const ACT2 = 11.2
const SPEC = 14.5
const ACT3 = 20.0
const LOGO_AT = 23.6
const ACT4 = 27.6
const NO_TBR1 = 30.2
const BLOCKED = 32.3
const ACT5 = 34.8
const LOWER_ARID = 35.8
const LOWER_TBR1 = 38.2
const SAME = 40.4
const END = 42.5

type Spot = [number, number]
interface Cell { x: number; y: number; neuron: boolean }

const regulatorX = (r: number) => 64 + 88 * r

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

/** One geometric silhouette per regulator: circle, square, triangle, diamond, hexagon. */
function shape(r: number, x: number, y: number, s: number): string {
  if (r === 0) return `M${n1(x - s)} ${n1(y)}a${n1(s)} ${n1(s)} 0 1 0 ${n1(2 * s)} 0a${n1(s)} ${n1(s)} 0 1 0 ${n1(-2 * s)} 0z`
  if (r === 1) return box(x - 0.86 * s, y - 0.86 * s, 1.72 * s, 1.72 * s)
  const corners = [
    [[0, -1.06], [1.06, 0.86], [-1.06, 0.86]],
    [[0, -1.14], [1.08, 0], [0, 1.14], [-1.08, 0]],
    [[-0.55, -0.94], [0.55, -0.94], [1.08, 0], [0.55, 0.94], [-0.55, 0.94], [-1.08, 0]],
  ][r - 2]
  return `M${corners.map(([a, b]) => `${n1(x + a * s)} ${n1(y + b * s)}`).join('L')}z`
}

/** Draw a regulator glyph with crisp editorial weight and optional reduced/hollow state. */
function drawGlyph(
  r: number,
  x: number,
  y: number,
  s: number,
  color: string,
  { fillOp = 0.88, strokeColor = color, strokeW = 1.15, left = 1 }: {
    fillOp?: number
    strokeColor?: string
    strokeW?: number
    left?: number
  } = {}
): string {
  if (left < 0.99) {
    const inner = left > 0.05 ? area(shape(r, x, y, s * mix(0.36, 1, left)), color, `fill-opacity="${(fillOp * left).toFixed(2)}"`) : ''
    return line(shape(r, x, y, s), COLOR.soft, 1.15, 'stroke-dasharray="2.4 2"') + inner
  }
  return area(
    shape(r, x, y, s),
    color,
    `fill-opacity="${fillOp.toFixed(2)}" stroke="${strokeColor}" stroke-width="${strokeW}" stroke-linejoin="round"`
  )
}

/** Synthetic occupancy at five genomic loci: all five converge at the open shared site. */
function attach(random: Random): number[][] {
  for (;;) {
    const kept = PLACES.map((_, p) => range(ALL).filter(() => random() < (p === SHARED ? STAY.open : STAY.closed)))
    const rest = kept.filter((_, p) => p !== SHARED)
    if (kept[SHARED].length === ALL && rest.every((k) => k.length <= 2) && rest.flat().length >= 3) return kept
  }
}

/** Synthetic correlated gene activity across developing cells for the shared target network. */
function network(random: Random) {
  const cells = range(80).map(() => normal(random))
  const activity = range(GENES).map(() => cells.map((c) => c + 1.0 * normal(random)))
  const correlation = (a: number[], b: number[]) => {
    const [ma, mb] = [mean(a), mean(b)]
    const cov = (u: number[], mu: number, v: number[], mv: number) => mean(u.map((x, i) => (x - mu) * (v[i] - mv)))
    return cov(a, ma, b, mb) / Math.sqrt(cov(a, ma, a, ma) * cov(b, mb, b, mb))
  }
  const pairs = range(GENES).flatMap((a) =>
    range(GENES)
      .filter((b) => b > a && b - a <= 3)
      .map((b) => ({ a, b, r: correlation(activity[a], activity[b]) }))
  )
  return pairs.sort((p, q) => q.r - p.r).slice(0, 10)
}

/** Synthetic DNA sequences at shared sites, motif scan positions, and Shannon logo bits. */
function sequences(random: Random) {
  const letter = () => LETTERS[Math.floor(4 * random())]
  const long = COLUMNS + 14
  for (;;) {
    const sites = range(SITES).map(() => {
      const text = range(long).map(letter)
      if (random() < 0.82) {
        const at = START + 2 + Math.floor(11 * random())
        ;[...MOTIF].forEach((m, k) => (text[at + k] = random() < 0.94 ? m : letter()))
      }
      const score = (at: number) => [...MOTIF].filter((m, k) => text[at + k] === m).length
      const best = range(long - MOTIF.length + 1).reduce((a, b) => (score(b) > score(a) ? b : a))
      return { text, at: score(best) >= 10 ? best : -1 }
    })
    const shown = sites.slice(0, ROWS)
    const without = shown.filter((s) => s.at < 0).length
    if (without !== 1 || shown.some((s) => s.at >= 0 && (s.at < START || s.at > START + 12))) continue
    if (new Set(shown.map((s) => s.at)).size < ROWS) continue
    const found = sites.filter((s) => s.at >= 0)
    const logo = range(MOTIF.length).map((k) => {
      const share = [...LETTERS].map((l) => found.filter((s) => s.text[s.at + k] === l).length / found.length)
      const bits = 2 + share.reduce((sum, p) => sum + (p > 0 ? p * Math.log2(p) : 0), 0)
      return { letter: LETTERS[share.indexOf(Math.max(...share))], bits }
    })
    return { shown, logo }
  }
}

/** Synthetic day-8 neuron and glia counts around the published 1/3x and 4.5x changes. */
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

/** Spread cell coordinates evenly within the culture dish ellipse via farthest-point sampling. */
function places(n: number, taken: Spot[], random: Random): Spot[] {
  const all = [...taken]
  const gap = (a: Spot) => Math.min(99, ...all.map((b) => Math.hypot(a[0] - b[0], 1.35 * (a[1] - b[1]))))
  for (let k = 0; k < n; k++) {
    const tries = range(60).map((): Spot => {
      const r = Math.sqrt(random())
      const a = 2 * Math.PI * random()
      return [(DISH.rx - 10) * r * Math.cos(a), (DISH.ry - 7) * r * Math.sin(a)]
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
    places(n, taken.map((c): Spot => [c.x, c.y]), random).map(([x, y]) => ({ x, y, neuron }))
  const [first, ...treated] = dishes(random)
  const neurons = grow(first.neurons, true, [])
  const glia = grow(first.glia, false, neurons)
  const changes = treated.map((dish) => {
    const order = shuffle(neurons, random)
    const stay = order.slice(0, dish.neurons)
    return { stay, lost: order.slice(dish.neurons), added: grow(dish.glia - glia.length, false, [...stay, ...glia]) }
  })

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`
  const between = (time: number, from: number, to: number) =>
    phase(time, from, from + 0.45) * (1 - phase(time, to - 0.45, to))
  const compact = (time: number) => phaseInOut(time, ACT2 - 0.1, ACT2 + 0.7)
  const view = (time: number, [from, to]: number[]) => mix(from, to, compact(time))
  const grown = (time: number) => mix(0.84, 1.18, phaseInOut(time, 0, 2.5))

  /** Relative abundance of regulator `r` in the top header bar across Acts 4 and 5. */
  function amount(time: number, r: number): number {
    if (r === 3 && time >= NO_TBR1 && time < ACT5) {
      const down = phaseOut(time, NO_TBR1, NO_TBR1 + 0.5)
      const back = phaseOut(time, BLOCKED - 0.1, BLOCKED + 0.45)
      return 1 - down * (1 - back)
    }
    if (r === 0 && time >= LOWER_ARID) {
      return 1 - phaseOut(time, LOWER_ARID, LOWER_ARID + 0.55)
    }
    if (r === 3 && time >= LOWER_TBR1) {
      return 1 - phaseOut(time, LOWER_TBR1, LOWER_TBR1 + 0.55)
    }
    return 1
  }

  /** Act 1A (0–3.9s): Growing fetal brain (weeks 10 -> 23) alongside the 5-regulator index card. */
  function cortexIntro(time: number): string {
    const shownOp = 1 - phaseInOut(time, OUT, OUT + 0.65)
    if (shownOp <= 0) return ''
    const week = Math.round(mix(10, 23, phaseInOut(time, 0, 2.5)))
    const cardIn = phaseOut(time, 0.25, 0.75)

    let rows = ''
    NAMES.forEach((name, r) => {
      const ry = 109 + 22 * r
      const appeared = phaseOut(time, 0.45 + 0.34 * r, 0.85 + 0.34 * r)
      rows += fade(
        appeared,
        drawGlyph(r, 316, ry - 3.5, 5.4, COLOR.pink, { fillOp: 0.85, strokeW: 0.9 }) +
          label(330, ry, name, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
          label(454, ry, { en: 'Cortex', ko: '피질 발현' }, { anchor: 'end', color: COLOR.soft, extra: 'style="font-size:9.5px"' })
      )
    })

    return fade(
      shownOp,
      label(14, 24, { en: 'Developing human cortex', ko: '발달 중인 사람 대뇌 피질' }, { color: COLOR.ink, role: 'head' }) +
        label(14, 40, { en: 'Outer layer of the brain, weeks 10 to 23', ko: '뇌의 바깥층 대뇌 피질, 임신 10주에서 23주' }, { role: 'meta' }) +
        rbox(384, 11, 82, 20, 10, COLOR.pink, `fill-opacity="0.14" stroke="${COLOR.pink}" stroke-opacity="0.6" stroke-width="0.9"`) +
        label(425, 24.5, { en: `Week ${week}`, ko: `임신 ${week}주` }, { anchor: 'middle', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' }) +
        placeMotif('m-brain-fetal', 150, 162, grown(time) * 0.40) +
        label(150, 256, { en: 'Cortex (outer layer)', ko: '대뇌 피질 (바깥층)' }, { anchor: 'middle', color: COLOR.soft, role: 'meta' }) +
        fade(
          cardIn,
          rbox(296, 58, 170, 206, 6, COLOR.faint, `fill-opacity="0.15" stroke="${COLOR.faint}" stroke-width="0.95"`) +
            label(308, 78, { en: 'Five autism regulators', ko: '자폐 관련 조절 단백질 5종' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
            line('M308 87H454', COLOR.faint, 0.85) +
            rows +
            line('M308 214H454', COLOR.faint, 0.85) +
            label(308, 232, { en: 'Different shapes and jobs', ko: '모양과 하는 일이 서로 다름' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
            label(308, 248, { en: 'Same pattern in mouse embryos', ko: '생쥐 배아에서도 같은 양상' }, { color: COLOR.dim, extra: 'style="font-size:9.5px"' })
        ) +
        label(14, 286, {
          en: 'Schematic fetal brain; all five regulators appear in developing cortex',
          ko: '태아 뇌 모식도, 발달하는 대뇌 피질에 다섯 조절 단백질이 함께 나타남',
        }, { role: 'meta', color: COLOR.dim })
    )
  }

  /** Persistent 5-regulator header bus: glides out of the cortex into a clean top row for Acts 1B–5. */
  function regulatorsBar(time: number): string {
    const inside: Spot[] = [
      [-42, -10],
      [-23, -29],
      [2, -35],
      [27, -27],
      [44, -8],
    ].map(([dx, dy]): Spot => [150 + dx * grown(time), 162 + dy * grown(time)])

    const tRow = phaseInOut(time, OUT + 0.1, OUT + 0.9)
    const inAct4 = phase(time, ACT4, ACT4 + 0.45) * (1 - phase(time, ACT5 - 0.35, ACT5 + 0.1))
    const dividerOp = phase(time, ACT4, ACT4 + 0.45)

    const items = NAMES.map((name, r) => {
      const appeared = phaseOut(time, 0.45 + 0.34 * r, 0.85 + 0.34 * r)
      const [x, y] = [mix(inside[r][0], regulatorX(r), tRow), mix(inside[r][1], TOP, tRow)]
      const left = amount(time, r)
      const inactiveInAct4 = inAct4 > 0 && !BCL11A_BINDERS.includes(r) ? 1 - 0.62 * inAct4 : 1
      const glyphColor = left < 0.99 ? COLOR.pink : tRow < 0.5 ? COLOR.pink : COLOR.ink
      const dropOp = clamp(1 - left)
      const downArrow =
        dropOp > 0.02
          ? line(`M${n1(x + 17)} ${TOP - 7}v14m-4 -4l4 4l4 -4`, COLOR.pink, 1.7, `opacity="${dropOp.toFixed(2)}"`)
          : ''

      return fade(
        appeared * inactiveInAct4,
        drawGlyph(r, x, y, mix(8.6, 9.4, tRow), glyphColor, { fillOp: 0.9, left }) +
          downArrow +
          fade(
            tRow,
            label(x, NAME_Y, name, {
              anchor: 'middle',
              color: left < 0.99 ? COLOR.pink : COLOR.ink,
              extra: 'style="font-size:11px;font-weight:600;letter-spacing:0.01em"',
            })
          )
      )
    }).join('')

    return items + fade(dividerOp * 0.6, line('M14 52H466', COLOR.faint, 0.85))
  }

  /** Five pentagon offsets for regulator copies assembled at the shared promoter point. */
  function corner(time: number, r: number): Spot {
    const a = -Math.PI / 2 + (2 * Math.PI * ((r + 3) % ALL)) / ALL
    const radius = view(time, VIEW.radius)
    return [MIDDLE + radius * Math.cos(a), view(time, VIEW.y) + radius * Math.sin(a)]
  }

  /** Act 1B–3 anchor: DNA strand, converging regulators, ~12,000 shared sites card. */
  function sharedPoint(time: number): string {
    const shown = phaseOut(time, OUT + 0.45, OUT + 1.0) * (1 - phaseInOut(time, ACT4 - 0.5, ACT4 + 0.05))
    if (shown <= 0) return ''

    const y = view(time, VIEW.dna)
    const cy = view(time, VIEW.y)
    const radius = view(time, VIEW.radius)
    const size = view(time, VIEW.size)
    const isPink = time >= CONVERGE
    const conv = phaseOut(time, CONVERGE, CONVERGE + 0.65)
    const flanking = 1 - phaseOut(time, ACT2 - 0.25, ACT2 + 0.25)
    const cardOp = between(time, CONVERGE + 0.15, ACT2 + 0.1)
    const preLegendOp = between(time, OUT + 0.55, CONVERGE + 0.15)
    const compactBadgeOp = phaseOut(time, ACT2 + 0.25, ACT2 + 0.7) * (1 - phaseInOut(time, ACT4 - 0.5, ACT4))

    // Curved pink funnels from top 5-regulator bar down to the shared cluster
    const funnelEnd = cy - radius - size - 3
    const funnels = range(ALL)
      .map((r) => {
        const x = regulatorX(r)
        const bend = mix(50, funnelEnd, 0.58)
        return line(
          `M${x} 50C${x} ${n1(bend)} ${MIDDLE + (r - 2) * 10} ${n1(bend - 4)} ${MIDDLE + (r - 2) * 4.5} ${n1(funnelEnd)}`,
          COLOR.pink,
          1.35,
          `opacity="${(0.68 * conv).toFixed(2)}"`
        )
      })
      .join('')

    // DNA line with subtle faded ends + gene boxes + TSS bent arrow at shared site
    const geneBox = (gx: number, color: string, fillOp = 0.85) =>
      rbox(gx + 14, y - 4.5, 34, 9, 2.5, color, `fill-opacity="${fillOp.toFixed(2)}"`)
    const tssArrow =
      line(`M${MIDDLE + 14} ${n1(y - 4.5)}V${n1(y - 13)}H${MIDDLE + 24}`, isPink ? COLOR.pink : COLOR.soft, 1.25) +
      line(`M${MIDDLE + 21.5} ${n1(y - 15.5)}L${MIDDLE + 24.5} ${n1(y - 13)}L${MIDDLE + 21.5} ${n1(y - 10.5)}`, isPink ? COLOR.pink : COLOR.soft, 1.25)

    let out =
      funnels +
      `<rect x="14" y="${n1(y - 0.9)}" width="452" height="1.8" fill="url(#regulators-dna-fade)"/>` +
      fade(flanking, PLACES.map((px, p) => (p === SHARED ? '' : geneBox(px, COLOR.faint, 0.95))).join('')) +
      geneBox(MIDDLE, isPink ? COLOR.pink : COLOR.soft, isPink ? 0.92 : 0.72) +
      tssArrow

    // Radial convergence glow around the shared promoter cluster
    const reach = radius + size + 13
    out += `<circle cx="${MIDDLE}" cy="${n1(cy)}" r="${n1(reach)}" fill="url(#regulators-glow)" opacity="${conv.toFixed(2)}"/>`

    // Regulators descending cleanly from below the header labels onto loci
    kept.forEach((list, p) =>
      list.forEach((r, level) => {
        const start = FALL + EACH * r + 0.04 * p
        const t = phaseOut(time, start, start + 0.8)
        if (t <= 0) return
        const [ex, ey] = p === SHARED ? corner(time, r) : [PLACES[p], y - 9 - size * (1.2 + 2.2 * level)]
        const [x, yy] = [mix(regulatorX(r), ex, t), mix(52, ey, t * t)]
        const enter = phase(t, 0, 0.16)
        if (p !== SHARED) {
          out += fade(enter * flanking * 0.75, drawGlyph(r, x, yy, size * 0.88, COLOR.dim, { fillOp: 0.75, strokeW: 0.85 }))
          return
        }
        out += fade(
          enter,
          drawGlyph(r, x, yy, size, isPink ? COLOR.pink : COLOR.ink, {
            fillOp: 0.92,
            strokeColor: isPink ? COLOR.pink : COLOR.ink,
            strokeW: 1,
          })
        )
      })
    )

    // Pre-convergence DNA legend
    out += fade(
      preLegendOp,
      label(14, 206, { en: 'DNA strand (boxes: genes, arrow: gene start)', ko: 'DNA 가닥 (상자: 유전자, 화살표: 유전자 시작점)' }, { role: 'meta', color: COLOR.soft })
    )

    // Act 1B convergence summary card (~12,000 sites, human 23w & mouse, bulk tissue caveat)
    out += fade(
      cardOp,
      rbox(44, 202, 392, 64, 6, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.pink}" stroke-opacity="0.45" stroke-width="0.95"`) +
        label(60, 226, { en: '~12,000 shared points', ko: '약 12,000곳 공통 지점' }, { color: COLOR.pink, extra: 'style="font-size:13px;font-weight:700"' }) +
        label(60, 245, { en: 'Functional convergence before genes', ko: '유전자 시작점 앞의 기능적 수렴' }, { color: COLOR.ink, extra: 'style="font-size:10.5px"' }) +
        line('M272 214V254', COLOR.faint, 0.95) +
        label(286, 226, { en: 'Human cortex (week 23)', ko: '사람 대뇌 피질 (임신 23주)' }, { color: COLOR.soft, extra: 'style="font-size:10.5px;font-weight:500"' }) +
        label(286, 245, { en: 'Same pattern in mouse embryos', ko: '생쥐 배아에서도 같은 패턴' }, { color: COLOR.soft, extra: 'style="font-size:10px"' }) +
        label(MIDDLE, 286, {
          en: 'Bulk tissue: co-binding inside one single cell is not yet known',
          ko: '혼합 조직 측정: 단일 세포 내 동시 결합 여부는 아직 알 수 없음',
        }, { anchor: 'middle', role: 'meta', color: COLOR.dim })
    )

    // Compact badge cleanly above the DNA line next to shared gene in Acts 2–3
    out += fade(
      compactBadgeOp,
      label(296, 87, { en: '~12,000 shared sites', ko: '약 12,000곳 공통 지점' }, { color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' })
    )

    return fade(shown, out)
  }

  /** Act 2 (11.2–20.0s): Active gene network + neurogenesis (left) & 96/102 vs 66% specificity (right). */
  function programAndSpecificity(time: number): string {
    const shown = phaseOut(time, ACT2 + 0.35, ACT2 + 0.85) * (1 - phaseInOut(time, ACT3 - 0.45, ACT3 + 0.05))
    if (shown <= 0) return ''

    const netIn = phaseOut(time, ACT2 + 0.5, ACT2 + 1.3)
    const linkIn = phaseOut(time, ACT2 + 1.0, ACT2 + 1.7)
    const specIn = phaseOut(time, SPEC, SPEC + 0.55)
    const bar1 = phaseOut(time, SPEC + 0.4, SPEC + 1.15)
    const bar2 = phaseOut(time, SPEC + 1.15, SPEC + 1.9)
    const caveatIn = phaseOut(time, SPEC + 2.1, SPEC + 2.65)

    // Left panel: shared gene co-activity network + progenitor-to-neuron differentiation
    const node = (g: number): Spot => [42 + 32.5 * g, g % 2 ? 166 : 148]
    let leftCard =
      rbox(14, 110, 252, 158, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(26, 128, { en: 'Active network & neurogenesis', ko: '공통 유전자 활성과 신경 분화' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
      fade(linkIn, line(links.map(({ a, b }) => `M${n1(node(a)[0])} ${n1(node(a)[1])}L${n1(node(b)[0])} ${n1(node(b)[1])}`).join(''), COLOR.pink, 1.2, 'opacity="0.72"')) +
      fade(netIn, dots(range(GENES).map(node), 4.2, COLOR.pink)) +
      line('M26 181H254', COLOR.faint, 0.85)

    const stages: Array<[string, number]> = [
      ['m-radial-glia', 0.12],
      ['m-neuron-immature', 0.085],
      ['m-neuron-immature', 0.098],
      ['m-neuron-mature', 0.118],
    ]
    stages.forEach(([id, sc], k) => {
      const at = ACT2 + 1.2 + 0.35 * k
      const s = phaseOut(time, at, at + 0.45)
      const sx = 46 + 62 * k
      const sy = 216
      leftCard += fade(s, placeMotif(id, sx, sy, sc, { color: COLOR.pink }))
      if (k) leftCard += fade(s, line(arrow([sx - 40, sy], [sx - 22, sy], 4.2), COLOR.soft, 1.15))
    })

    leftCard +=
      fade(phaseOut(time, ACT2 + 1.2, ACT2 + 1.6), label(26, 258, { en: 'Progenitor', ko: '신경 전구세포' }, { color: COLOR.ink, role: 'meta' })) +
      fade(phaseOut(time, ACT2 + 1.8, ACT2 + 2.2), label(140, 258, { en: 'Differentiation', ko: '세포 분화' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9.5px"' })) +
      fade(phaseOut(time, ACT2 + 2.3, ACT2 + 2.7), label(254, 258, { en: 'Neuron', ko: '신경세포' }, { anchor: 'end', color: COLOR.ink, role: 'meta' }))

    // Right panel: 96/102 autism genes vs ~66% of other genes (non-exclusivity check)
    const rx = 278
    const rw = 188
    const innerL = rx + 12
    const innerR = rx + rw - 12
    const trackW = innerR - innerL
    const rightCard = fade(
      specIn,
      rbox(rx, 110, rw, 158, 6, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.95"`) +
        label(innerL, 128, { en: 'Specific to autism genes?', ko: '자폐 유전자만의 특징일까?' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
        label(innerL, 142, { en: 'Share carrying a 5-factor site', ko: '다섯 단백질 공통 지점 보유 비율' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
        // Bar 1: Autism genes (96 / 102 = 94.1%)
        label(innerL, 161, { en: 'Autism genes', ko: '자폐 관련 유전자' }, { color: COLOR.pink, extra: 'style="font-size:10px;font-weight:600"' }) +
        label(innerR, 161, '96 / 102 (94%)', { anchor: 'end', color: COLOR.pink, extra: 'style="font-size:10px;font-weight:600"' }) +
        rbox(innerL, 166, trackW, 8.5, 2.5, COLOR.faint, 'fill-opacity="0.48"') +
        (bar1 > 0.01 ? rbox(innerL, 166, trackW * (96 / 102) * bar1, 8.5, 2.5, COLOR.pink) : '') +
        // Bar 2: Other genes (~66%)
        label(innerL, 194, { en: 'Other genes', ko: '다른 유전자' }, { color: COLOR.ink, extra: 'style="font-size:10px"' }) +
        label(innerR, 194, { en: '~66%', ko: '약 66%' }, { anchor: 'end', color: COLOR.soft, extra: 'style="font-size:10px;font-weight:600"' }) +
        rbox(innerL, 199, trackW, 8.5, 2.5, COLOR.faint, 'fill-opacity="0.48"') +
        (bar2 > 0.01 ? rbox(innerL, 199, trackW * 0.66 * bar2, 8.5, 2.5, COLOR.soft) : '') +
        line(`M${innerL} 221H${innerR}`, COLOR.faint, 0.85) +
        fade(
          caveatIn,
          label(innerL, 238, { en: 'Common in active brain genes:', ko: '발달 뇌 활성 유전자에 넓게 분포' }, { color: COLOR.ink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
            label(innerL, 253, { en: 'binding alone cannot pick autism', ko: '이 특징만으로 자폐 유전자 구분 불가' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' })
        )
    )

    // Subtle connector tick from DNA shared gene down to Act 2 spread
    const connector = line('M240 100V107', COLOR.pink, 1.15, 'opacity="0.65"')

    return fade(
      shown,
      connector +
        leftCard +
        rightCard +
        label(14, 286, {
          en: 'Genes next to shared points are highly active in progenitors and neurons',
          ko: '공통 지점 옆의 유전자는 신경 전구세포와 신경세포에서 활발히 작동함',
        }, { role: 'meta', color: COLOR.dim })
    )
  }

  /** Act 3 (20.0–27.6s): Motif discovery across shared sites, ZNF143 logo, and YY1 partner context. */
  function motifSection(time: number): string {
    const vis = phaseOut(time, ACT3, ACT3 + 0.5) * (1 - phaseInOut(time, ACT4 - 0.5, ACT4 + 0.05))
    if (vis <= 0) return ''

    const pitch = 14.5
    const seqX0 = 48
    const found = phaseOut(time, ACT3 + 1.0, ACT3 + 1.6)
    const aligned = phaseInOut(time, ACT3 + 1.8, ACT3 + 2.9)
    const rise = phaseOut(time, LOGO_AT, LOGO_AT + 0.75)
    const partnerIn = phaseOut(time, LOGO_AT + 0.65, LOGO_AT + 1.25)

    // Zoom rays from compact shared promoter into alignment panel
    let out =
      line('M233 100L18 112M247 100L462 112', COLOR.dim, 0.9, 'stroke-dasharray="2.5 2.5" opacity="0.65"') +
      rbox(14, 112, 452, 94, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.95"`) +
      label(24, 126, { en: 'DNA letters at sampled shared sites', ko: '공통 지점 DNA 염기 서열 예시' }, { color: COLOR.soft, extra: 'style="font-size:9.5px;font-weight:500"' }) +
      fade(
        1 - aligned,
        label(456, 126, { en: 'Scanning shared sites...', ko: '공통 모티프 탐색 중' }, { anchor: 'end', color: COLOR.dim, extra: 'style="font-size:9.5px"' })
      ) +
      fade(
        aligned,
        label(456, 126, { en: 'Aligned on 12-bp motif', ko: '12염기 모티프 정렬 완료' }, { anchor: 'end', color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' })
      )

    // Highlight box framing the aligned motif columns
    const boxX = seqX0 + START * pitch - pitch * 0.55
    const boxW = MOTIF.length * pitch + pitch * 0.1
    out += fade(
      aligned,
      rbox(boxX, 132, boxW, 69, 4, COLOR.pink, `fill-opacity="0.10" stroke="${COLOR.pink}" stroke-opacity="0.52" stroke-width="0.9"`)
    )

    const write = (list: Array<[number, string]>, y: number, color: string, bold = false) =>
      list.length
        ? `<text class="sim-label" x="${list.map(([x]) => n1(x)).join(' ')}" y="${n1(y)}" text-anchor="middle" fill="${color}" style="${MONO};font-size:10.8px${bold ? ';font-weight:700' : ''}">${list.map(([, l]) => l).join('')}</text>`
        : ''

    shown.forEach(({ text, at }, row) => {
      const ry = 144 + 13.5 * row
      const shift = at < 0 ? 0 : (at - START) * aligned
      const plain: Array<[number, string]> = []
      const marked: Array<[number, string]> = []
      text.forEach((l, k) => {
        const x = seqX0 + pitch * (k - shift)
        if (x < 40 || x > 454) return
        if (at >= 0 && k >= at && k < at + MOTIF.length && found > 0) marked.push([x, l])
        else plain.push([x, l])
      })
      out +=
        label(24, ry, `#${row + 1}`, { color: COLOR.dim, extra: `style="${MONO};font-size:9px"` }) +
        write(plain, ry, found > 0 ? COLOR.dim : COLOR.soft) +
        write(marked, ry, COLOR.pink, true)
    })

    // Bottom left: Information-content sequence logo aligned directly under the motif columns
    const logoBaseline = 266
    const axisX = boxX - 8
    out += fade(
      rise,
      rbox(14, 214, 296, 62, 6, COLOR.faint, `fill-opacity="0.15" stroke="${COLOR.faint}" stroke-width="0.95"`) +
        label(24, 232, { en: 'ZNF143', ko: 'ZNF143' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:700"' }) +
        label(24, 246, { en: 'motif logo', ko: '모티프 로고' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
        label(24, 266, { en: 'info (bits)', ko: '정보량(bit)' }, { color: COLOR.dim, extra: 'style="font-size:9px"' }) +
        line(`M${n1(axisX)} 230V${logoBaseline}H${n1(boxX + boxW)}`, COLOR.dim, 0.8, 'opacity="0.55"') +
        label(axisX - 4, 234, '2', { anchor: 'end', color: COLOR.dim, extra: 'style="font-size:8.5px"' }) +
        label(axisX - 4, 266, '0', { anchor: 'end', color: COLOR.dim, extra: 'style="font-size:8.5px"' }) +
        logo
          .map(({ letter, bits }, k) => {
            const scaleY = (bits / 2) * rise * 3.85
            const lx = seqX0 + pitch * (START + k)
            return `<text class="sim-label" transform="translate(${n1(lx)} ${logoBaseline}) scale(1.22 ${scaleY.toFixed(2)})" text-anchor="middle" font-weight="700" fill="${COLOR.pink}" style="${MONO};font-size:11px">${letter}</text>`
          })
          .join('')
    )

    // Bottom right: Partner motifs (ZNF143 & YY1) -> larger complex
    out += fade(
      partnerIn,
      rbox(320, 214, 146, 62, 6, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.95"`) +
        label(330, 230, { en: 'Partner motifs', ko: '함께 풍부한 모티프' }, { color: COLOR.ink, extra: 'style="font-size:10px;font-weight:600"' }) +
        rbox(330, 237, 58, 16, 8, COLOR.pink, `fill-opacity="0.16" stroke="${COLOR.pink}" stroke-opacity="0.6" stroke-width="0.85"`) +
        label(359, 248.2, 'ZNF143', { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
        rbox(394, 237, 46, 16, 8, COLOR.ink, `fill-opacity="0.12" stroke="${COLOR.soft}" stroke-opacity="0.55" stroke-width="0.85"`) +
        label(417, 248.2, 'YY1', { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
        label(330, 267, { en: 'Larger partner complex', ko: '더 큰 단백질 복합체 협업' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' })
    )

    out += label(14, 290, {
      en: 'Simplified ZNF143 motif; enrichment suggests cooperation with partner proteins',
      ko: 'ZNF143 대표 모티프 예시, 다른 조절 단백질과 함께 일할 가능성 시사',
    }, { role: 'meta', color: COLOR.dim })

    return fade(vis, out)
  }

  /** Act 4 (27.6–34.8s): Direct experimental test at a BCL11A control region (4/5 bind -> no TBR1 -> blocked 1/10). */
  function bcl11aTest(time: number): string {
    const shown = phaseOut(time, ACT4, ACT4 + 0.55) * (1 - phaseInOut(time, ACT5 - 0.5, ACT5 + 0.05))
    if (shown <= 0) return ''

    const bindIn = phaseOut(time, ACT4 + 0.3, ACT4 + 1.15)
    const ko = phaseInOut(time, NO_TBR1, NO_TBR1 + 0.65)
    const blk = phaseInOut(time, BLOCKED, BLOCKED + 0.65)
    const actLevel = mix(mix(1, 0.42, ko), 0.1, blk)

    const dnaY = 198
    const ctrlX = 44
    const ctrlW = 80
    const ctrlMid = ctrlX + ctrlW / 2
    const geneX = 192
    const geneW = 62
    const geneMid = geneX + geneW / 2

    // Regulatory loop arc cleanly above the bound regulators into the BCL11A promoter
    const arcPath = `M${ctrlMid} ${dnaY - 35}C${ctrlMid} 102 ${geneX - 10} 102 ${geneX - 4} ${dnaY - 14}`
    const arcColor = blk > 0.4 ? COLOR.dim : ko > 0.4 ? COLOR.soft : COLOR.pink
    const arcW = mix(mix(2.2, 1.3, ko), 1.0, blk)
    const arcDash = blk > 0.35 ? 'stroke-dasharray="3 3"' : ko > 0.35 ? 'stroke-dasharray="5 2.5"' : ''

    // Stage badge inside left mechanism card
    const stagePill = (text: Bilingual, color: string, op: number) =>
      fade(
        op,
        rbox(196, 68, 70, 17, 8.5, color, `fill-opacity="0.14" stroke="${color}" stroke-opacity="0.6" stroke-width="0.85"`) +
          label(231, 79.8, text, { anchor: 'middle', color, extra: 'style="font-size:9.5px;font-weight:600"' })
      )

    // 4 regulators binding the BCL11A control region; TBR1 detaches during ko, all blocked off during blk
    const binderX = [56, 74, 92, 110]
    const binders = BCL11A_BINDERS.map((r, i) => {
      const start = ACT4 + 0.25 + 0.16 * i
      const t = phaseOut(time, start, start + 0.6)
      if (t <= 0) return ''
      const bx = binderX[i]
      const isTbr1 = r === 3
      const koOnly = ko * (1 - blk)
      const lift = isTbr1 ? -19 * koOnly - 8 * blk : -8 * blk
      const by = mix(96, dnaY - 21, t) + lift
      const op = isTbr1 ? 1 - 0.68 * koOnly - 0.58 * blk : 1 - 0.58 * blk
      return fade(
        op,
        drawGlyph(r, bx, by, 6.0, blk > 0.5 ? COLOR.dim : COLOR.pink, {
          fillOp: isTbr1 && koOnly > 0.4 ? 0.2 : 0.9,
          left: isTbr1 ? 1 - koOnly : 1,
        })
      )
    }).join('')

    // Crisp blocking clamp placed over the control region during Blocked phase
    const clampMark = fade(
      blk,
      rbox(ctrlX - 3, dnaY - 12, ctrlW + 6, 24, 5, COLOR.bg, `fill-opacity="0.82" stroke="${COLOR.ink}" stroke-width="1.4"`) +
        line(`M${ctrlMid - 7} ${dnaY - 5}L${ctrlMid + 7} ${dnaY + 5}M${ctrlMid + 7} ${dnaY - 5}L${ctrlMid - 7} ${dnaY + 5}`, COLOR.pink, 1.9)
    )

    // Dynamic status line at bottom of mechanism card
    const mechNote =
      fade(1 - ko, label(26, 252, { en: '4 of 5 regulators bind this control site', ko: '다섯 중 네 조절 단백질이 이 영역에 결합' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' })) +
      fade(ko * (1 - blk), label(26, 252, { en: 'Without TBR1, region activity weakens', ko: 'TBR1 결손 시 조절 영역의 힘이 약화' }, { color: COLOR.ink, extra: 'style="font-size:9.5px"' })) +
      fade(blk, label(26, 252, { en: 'Blocking site cuts BCL11A to ~1/10', ko: '이 영역을 막자 BCL11A 활성 1/10로 감소' }, { color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' }))

    // Left mechanism card
    const leftCard =
      rbox(14, 62, 264, 204, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.95"`) +
      label(26, 80, { en: 'BCL11A control region', ko: 'BCL11A 조절 영역 검증' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
      stagePill({ en: '4 of 5 bind', ko: '4개 결합' }, COLOR.pink, 1 - ko) +
      stagePill({ en: 'No TBR1', ko: 'TBR1 결손' }, COLOR.soft, ko * (1 - blk)) +
      stagePill({ en: 'Blocked', ko: '영역 차단' }, COLOR.ink, blk) +
      // Regulatory arc + arrowhead (clear of BCL11A bent TSS arrow)
      fade(
        bindIn,
        line(arcPath, arcColor, arcW, `${arcDash} opacity="${mix(0.38, 0.9, actLevel).toFixed(2)}"`) +
          line(`M${geneX - 7.5} ${dnaY - 19}L${geneX - 4} ${dnaY - 13.5}L${geneX - 0.5} ${dnaY - 18.5}`, arcColor, 1.35, `opacity="${mix(0.38, 0.9, actLevel).toFixed(2)}"`)
      ) +
      // Enhancer activity halo behind control region
      `<circle cx="${ctrlMid}" cy="${dnaY}" r="26" fill="url(#regulators-glow)" opacity="${(bindIn * mix(0.05, 0.95, actLevel)).toFixed(2)}"/>` +
      // DNA strand inside mechanism card
      line(`M26 ${dnaY}H266`, COLOR.dim, 1.4, 'opacity="0.7"') +
      rbox(ctrlX, dnaY - 8, ctrlW, 16, 4, blk > 0.5 ? COLOR.faint : COLOR.pink, `fill-opacity="${(mix(0.14, 0.34, actLevel)).toFixed(2)}" stroke="${blk > 0.5 ? COLOR.dim : COLOR.pink}" stroke-opacity="${(mix(0.35, 0.85, actLevel)).toFixed(2)}" stroke-width="1.1"`) +
      rbox(geneX, dnaY - 8, geneW, 16, 4, COLOR.pink, `fill-opacity="${(mix(0.10, 0.88, actLevel)).toFixed(2)}" stroke="${COLOR.pink}" stroke-opacity="${(mix(0.35, 0.95, actLevel)).toFixed(2)}" stroke-width="1"`) +
      label(geneMid, dnaY + 3.5, 'BCL11A', {
        anchor: 'middle',
        color: actLevel > 0.45 ? COLOR.bg : COLOR.ink,
        extra: 'style="font-size:10px;font-weight:700"',
      }) +
      // Bent TSS arrow at BCL11A
      line(`M${geneX + 4} ${dnaY - 9}V${dnaY - 18}H${geneX + 16}`, arcColor, 1.25) +
      line(`M${geneX + 13.5} ${dnaY - 20.5}L${geneX + 16.5} ${dnaY - 18}L${geneX + 13.5} ${dnaY - 15.5}`, arcColor, 1.25) +
      binders +
      clampMark +
      label(ctrlMid, dnaY + 24, { en: 'Control region', ko: 'DNA 조절 영역' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
      label(geneMid, dnaY + 24, { en: 'BCL11A gene', ko: 'BCL11A 유전자' }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:9.5px"' }) +
      line('M26 236H266', COLOR.faint, 0.85) +
      mechNote

    // Right quantitative readout card
    const rx = 290
    const rw = 176
    const innerL = rx + 12
    const innerR = rx + rw - 12
    const trackW = innerR - innerL
    const baseBar = phaseOut(time, ACT4 + 0.55, ACT4 + 1.15)
    const blockedDrop = mix(1, 0.1, phaseInOut(time, BLOCKED + 0.25, BLOCKED + 1.15))

    const rightCard =
      rbox(rx, 62, rw, 204, 6, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.95"`) +
      label(innerL, 80, { en: 'Mouse readout', ko: '생쥐 실험 결과' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
      line(`M${innerL} 90H${innerR}`, COLOR.faint, 0.85) +
      // Row 1: Normal intact neurons
      label(innerL, 108, { en: 'Normal neurons', ko: '정상 신경세포' }, { color: COLOR.ink, extra: 'style="font-size:10px;font-weight:500"' }) +
      label(innerR, 108, '100%', { anchor: 'end', color: COLOR.pink, extra: 'style="font-size:10px;font-weight:600"' }) +
      rbox(innerL, 114, trackW, 8.5, 2.5, COLOR.faint, 'fill-opacity="0.48"') +
      (baseBar > 0.01 ? rbox(innerL, 114, trackW * baseBar, 8.5, 2.5, COLOR.pink) : '') +
      // Row 2: Without TBR1 (qualitative chromatin weakening — honest, no invented percentage)
      fade(
        ko,
        label(innerL, 146, { en: 'Without TBR1 (mouse)', ko: 'TBR1 없는 생쥐' }, { color: COLOR.ink, extra: 'style="font-size:10px;font-weight:500"' }) +
          rbox(innerL, 153, trackW, 22, 4, COLOR.faint, `fill-opacity="0.22" stroke="${COLOR.soft}" stroke-opacity="0.55" stroke-width="0.85" stroke-dasharray="3 2"`) +
          label(rx + rw / 2, 167.2, { en: 'Control region much weaker', ko: '조절 영역 활성 크게 약화' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9.5px;font-weight:500"' })
      ) +
      // Row 3: Control region blocked -> BCL11A drops to ~1/10 (10%)
      fade(
        blk,
        line(`M${innerL} 188H${innerR}`, COLOR.faint, 0.85) +
          label(innerL, 206, { en: 'Site blocked', ko: '조절 영역 차단' }, { color: COLOR.pink, extra: 'style="font-size:10px;font-weight:600"' }) +
          label(innerR, 206, { en: '~1/10 (10%)', ko: '약 1/10 (10%)' }, { anchor: 'end', color: COLOR.pink, extra: 'style="font-size:10px;font-weight:700"' }) +
          rbox(innerL, 213, trackW, 8.5, 2.5, COLOR.faint, 'fill-opacity="0.48"') +
          rbox(innerL, 213, Math.max(4, trackW * blockedDrop), 8.5, 2.5, COLOR.pink) +
          label(innerL, 238, { en: 'BCL11A drops ~10-fold', ko: 'BCL11A 활성 약 10배 감소' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
          label(innerL, 252, { en: 'Tested in mouse neurons', ko: '생쥐 신경세포에서 확인' }, { color: COLOR.dim, extra: 'style="font-size:9px"' })
      )

    return fade(
      shown,
      leftCard +
        rightCard +
        label(14, 286, {
          en: 'Functional test: shared site controls BCL11A expression in mouse neurons',
          ko: '기능 검증: 공통 결합 영역이 생쥐 신경세포의 BCL11A 발현을 직접 조절함',
        }, { role: 'meta', color: COLOR.dim })
    )
  }

  /** Draw a single neuron (mini pyramidal cell) or glial cell (astrocyte with pink soma) inside a culture dish. */
  function drawCell(c: Cell, cx: number, cy: number, scaleOp: number): string {
    if (scaleOp <= 0) return ''
    const [x, y] = [cx + c.x, cy + c.y]
    if (c.neuron) return placeMotif('m-pyramidal-mini', x, y, 0.08, { color: COLOR.ink, opacity: scaleOp })
    return (
      placeMotif('m-astrocyte', x, y, 0.038, { color: COLOR.pink, opacity: scaleOp }) +
      `<circle cx="${n1(x)}" cy="${n1(y)}" r="2.1" fill="${COLOR.pink}" opacity="${scaleOp.toFixed(2)}"/>`
    )
  }

  /** Act 5 (34.8–42.5s and Infinity): Day-8 dish assay with quantitative neuron/glia shift bars. */
  function dishTest(time: number): string {
    const shown = phaseOut(time, ACT5, ACT5 + 0.55)
    if (shown <= 0) return ''

    const sameOp = phaseOut(time, SAME, SAME + 0.55)

    // Header & legend row (y = 70)
    const legend =
      label(14, 71, { en: 'Mouse brain cells in a dish (day 8)', ko: '배양 접시의 생쥐 뇌세포 (8일)' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
      placeMotif('m-pyramidal-mini', 318, 67, 0.084, { color: COLOR.ink }) +
      label(330, 71, { en: 'Neuron', ko: '신경세포' }, { color: COLOR.ink, role: 'meta' }) +
      placeMotif('m-astrocyte', 404, 67, 0.038, { color: COLOR.pink }) +
      `<circle cx="404" cy="67" r="2.2" fill="${COLOR.pink}"/>` +
      label(416, 71, { en: 'Glia', ko: '교세포' }, { color: COLOR.pink, role: 'meta' })

    const titles: Bilingual[] = [
      { en: 'Not changed', ko: '그대로 둔 세포' },
      { en: 'Less ARID1B', ko: 'ARID1B 감소' },
      { en: 'Less TBR1', ko: 'TBR1 감소' },
    ]
    const starts = [ACT5, LOWER_ARID, LOWER_TBR1]

    const cards = range(3)
      .map((d) => {
        const cx = DISH.x[d]
        const cardX = DISH.cardX[d]
        const w = DISH.cardW
        const start = starts[d]
        const enter = phaseOut(time, start, start + 0.5)
        if (enter <= 0) return ''

        const shift = d ? phaseInOut(time, start + 0.65, start + 1.85) : 0
        const { stay, lost, added } = d ? changes[d - 1] : { stay: neurons, lost: [], added: [] }
        const drawList = (list: Cell[], op: number) => list.map((c) => drawCell(c, cx, DISH.y + 3, op)).join('')

        const borderColor = d && sameOp > 0.2 ? COLOR.pink : COLOR.faint
        const borderOp = d ? mix(0.95, 0.85, sameOp) : 0.95
        const borderW = d && sameOp > 0.2 ? mix(0.95, 1.35, sameOp) : 0.95

        // Mini regulator badge inside treated card headers to link visually to the top bar
        const badge = d
          ? drawGlyph(LOWERED[d - 1], cardX + 18, 97, 4.6, COLOR.pink, { fillOp: 0.22, left: 0.25 })
          : ''

        // Quantitative relative-abundance micro-bars (Control 1.0x vs Day-8 ~1/3x neurons, ~4.5x glia)
        const trackX = cardX + 10
        const trackW = w - 20
        const neuronW = trackW * mix(0.78, 0.78 * CHANGE.neurons, shift)
        const gliaW = trackW * mix(0.21, 0.21 * CHANGE.glia, shift)
        const neuronVal = d && shift > 0.5 ? '~1/3×' : '1.0×'
        const gliaVal = d && shift > 0.5 ? '~4.5×' : '1.0×'

        return fade(
          enter,
          rbox(cardX, 82, w, 180, 6, COLOR.faint, `fill-opacity="0.14" stroke="${borderColor}" stroke-opacity="${borderOp.toFixed(2)}" stroke-width="${borderW.toFixed(2)}"`) +
            badge +
            label(d ? cx + 6 : cx, 101, titles[d], {
              anchor: 'middle',
              color: COLOR.ink,
              extra: 'style="font-size:11px;font-weight:600"',
            }) +
            placeMotif('m-culture-dish', cx, DISH.y, 0.34, { opacity: 0.84 }) +
            drawList([...stay, ...glia], 1) +
            drawList(lost, 1 - phaseOut(time, start + 0.65, start + 1.35)) +
            drawList(added, phaseOut(time, start + 1.05, start + 1.85)) +
            line(`M${trackX} 196H${trackX + trackW}`, COLOR.faint, 0.85) +
            // Neuron bar
            label(trackX, 213, { en: 'Neurons', ko: '신경세포' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
            label(trackX + trackW, 213, neuronVal, {
              anchor: 'end',
              color: d && shift > 0.5 ? COLOR.soft : COLOR.ink,
              extra: 'style="font-size:9.5px;font-weight:600"',
            }) +
            rbox(trackX, 218, trackW, 6.5, 2, COLOR.faint, 'fill-opacity="0.45"') +
            rbox(trackX, 218, neuronW, 6.5, 2, d && shift > 0.5 ? COLOR.soft : COLOR.ink) +
            // Glia bar
            label(trackX, 239, { en: 'Glia', ko: '교세포' }, { color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:500"' }) +
            label(trackX + trackW, 239, gliaVal, {
              anchor: 'end',
              color: COLOR.pink,
              extra: 'style="font-size:9.5px;font-weight:600"',
            }) +
            rbox(trackX, 244, trackW, 6.5, 2, COLOR.faint, 'fill-opacity="0.45"') +
            rbox(trackX, 244, gliaW, 6.5, 2, COLOR.pink, `fill-opacity="${(d ? mix(0.6, 0.96, shift) : 0.6).toFixed(2)}"`)
        )
      })
      .join('')

    // Convergent bracket under the two perturbed dishes + honest in-vitro caveat
    const convergentFooter = fade(
      sameOp,
      line('M240 263V269H395V263', COLOR.pink, 1.25) +
        label(14, 287, {
          en: 'Same shift: ~3× fewer neurons, ~4.5× more glia',
          ko: '같은 변화: 신경세포 약 1/3, 교세포 약 4.5배',
        }, { color: COLOR.pink, extra: `style="font-size:9.8px;font-weight:600" ${HALO}` }) +
        label(466, 287, {
          en: 'Dish assay; autism role open',
          ko: '배양 결과, 자폐 인과 미확인',
        }, { anchor: 'end', color: COLOR.dim, extra: 'style="font-size:9.5px"' })
    )

    const preFooter = fade(
      1 - sameOp,
      label(14, 287, {
        en: 'Relative cell counts measured on day 8 in mouse cortical cultures',
        ko: '생쥐 대뇌 피질 세포 배양 8일 차의 신경세포와 교세포 변화 비교',
      }, { role: 'meta', color: COLOR.dim })
    )

    return fade(shown, legend + cards + preFooter + convergentFooter)
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') +
      cortexIntro(time) +
      sharedPoint(time) +
      programAndSpecificity(time) +
      motifSection(time) +
      bcl11aTest(time) +
      dishTest(time) +
      regulatorsBar(time),
    caption(time) {
      if (time < OUT + 0.6) return { en: 'Five autism-linked regulators in the developing cortex', ko: '발달하는 대뇌 피질에 함께 나타나는 조절 단백질 다섯 가지' }
      if (time < CONVERGE) return { en: 'Different proteins gather at one open point before a gene', ko: '서로 다른 다섯 단백질이 유전자 앞 한 지점으로 모임' }
      if (time < ACT2) return { en: 'Functional convergence at ~12,000 shared cortical sites', ko: '대뇌 피질 약 12,000곳에서 나타나는 기능적 수렴' }
      if (time < SPEC) return { en: 'Shared target genes activate as progenitors form neurons', ko: '전구세포가 신경세포로 분화할 때 공통 표적 유전자 활성' }
      if (time < ACT3) return { en: '96 of 102 autism genes share this, as do ~66% of others', ko: '자폐 유전자 102개 중 96개, 다른 유전자도 약 66% 보유' }
      if (time < LOGO_AT) return { en: 'Shared DNA sites carry recurring short sequence motifs', ko: '공통 지점 DNA에서 반복 발견되는 짧은 모티프 배열' }
      if (time < ACT4) return { en: 'ZNF143 and YY1 motifs point to a larger protein complex', ko: 'ZNF143과 YY1 모티프, 더 큰 단백질 복합체 협업 시사' }
      if (time < NO_TBR1) return { en: 'Experimental test: four of five bind a BCL11A control site', ko: '실험 검증: BCL11A 조절 영역에 다섯 중 네 단백질 결합' }
      if (time < BLOCKED) return { en: 'Without TBR1 in mice, this control region weakens sharply', ko: 'TBR1 없는 생쥐에서 이 조절 영역의 힘이 크게 약화' }
      if (time < ACT5) return { en: 'Blocking this site drops BCL11A activity to about a tenth', ko: '신경세포에서 이 영역을 막자 BCL11A 활성이 10분의 1로 감소' }
      if (time < LOWER_TBR1) return { en: 'Dish test (day 8): lowering ARID1B cuts neurons, adds glia', ko: '배양 8일 실험: ARID1B 감소 시 신경세포 감소, 교세포 증가' }
      if (time < SAME) return { en: 'Lowering TBR1 drives the same neuron-to-glia shift', ko: 'TBR1 감소 실험에서도 같은 방향의 신경세포, 교세포 변화' }
      return { en: 'Either loss shifts fate alike; in vivo autism role open', ko: '둘 중 하나만 줄여도 같은 변화, 자폐 인과는 추가 확인 필요' }
    },
  }
}
