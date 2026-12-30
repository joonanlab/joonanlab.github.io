/**
 * Oligogenic two-variant convergence in autism, after Lee et al. (2026), Genome Biology
 * (doi:10.1186/s13059-026-04041-x).
 *
 * 1. Incomplete penetrance & single-variant blind spot: many carriers of autism-linked rare
 *    inherited variants are not autistic, and rare inherited variant counts per child look
 *    nearly equal between autistic children and children without autism.
 * 2. Oligogenic two-hit hypothesis: father and mother each carry one rare weak-effect variant
 *    in different genes of the same cytoskeleton pathway without being autistic. When a child
 *    inherits both (trans inheritance), the two weak effects combine within one pathway.
 * 3. Cohort-scale pair search: across ~17,000 autistic people and ~42,000 people without autism
 *    (European and East Asian ancestry, including Korean families), screening for rare-variant
 *    pairs enriched in autism and mostly inherited from different parents identified 162 pairs
 *    (156 European, 6 East Asian). In the European group, 6.0% of autistic people vs 0.8% of
 *    people without autism carried variants in both genes of at least one pair, with enrichment
 *    in cytoskeleton-related genes.
 * 4. Functional cell validation (Fig. 4) & scope: lowering one cytoskeleton pair in human eye
 *    cells reduced primary cilium formation from 34.6% (untreated) to 22.9% (Gene A) and 21.2%
 *    (Gene B), and sharply to 9.0% when both genes were lowered. Trait severity did not clearly
 *    differ overall, pairs show association rather than causal proof, and replication across
 *    larger diverse cohorts is needed.
 */
import {
  COLOR, clamp, label, line, mix, n1, normal, phaseInOut, phaseOut, placeMotif, range,
  shuffle, type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_PERSON_BUST } from './motifs/common'
import { MOTIF_CILIUM_CELL } from './motifs/cells'

const MONO = 'font-family:var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)'

const DEFS =
  MOTIF_PERSON_BUST +
  MOTIF_CILIUM_CELL +
  `<linearGradient id="genepairs-flow-fade" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `<stop offset="15%" stop-color="${COLOR.faint}" stop-opacity="0.85"/>` +
  `<stop offset="85%" stop-color="${COLOR.faint}" stop-opacity="0.85"/>` +
  `<stop offset="100%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `</linearGradient>`

/** Published primary-cilium percentages from human eye cell knockdown (Fig. 4). */
const ASSAY = [
  { key: 'ctrl', pct: 34.6, en: 'Untreated', ko: '대조군', accent: false },
  { key: 'a', pct: 22.9, en: 'Gene A↓', ko: 'A 억제', accent: false },
  { key: 'b', pct: 21.2, en: 'Gene B↓', ko: 'B 억제', accent: false },
  { key: 'both', pct: 9.0, en: 'Both↓', ko: '둘 다', accent: true },
] as const

const LEFT_FRAC = {
  first: ASSAY[1].pct / ASSAY[0].pct,
  second: ASSAY[2].pct / ASSAY[0].pct,
  both: ASSAY[3].pct / ASSAY[0].pct,
}

/** Published European ancestry carrier shares (%) of variants in both genes of >= 1 pair. */
const SHARES = [
  { pct: 6.0, en: 'Autistic', ko: '자폐인', accent: true },
  { pct: 0.8, en: 'No autism', ko: '비자폐', accent: false },
] as const

const TOTAL_PAIRS = 162
const EUR_PAIRS = 156
const MATRIX_COLS = 18

/** Timeline in seconds (30.0s, silent). */
const PENETRANCE = 0.25
const BURDEN_CMP = 2.5
const ACT1_END = 6.6

const ACT2_START = 6.8
const PARENT_HITS = 8.0
const CHILD_IN = 9.5
const PASS_START = 10.6
const PASS_END = 12.5
const CHILD_HIT = 12.5
const ACT2_END = 16.4

const ACT3_START = 16.6
const PAIRS_POP = 17.2
const SHARE_GROW = 19.3
const SEARCH_OUT = 21.4

const ACT4_START = 21.6
const CELL_TEST = 22.2
const BOTH_DROP = 24.0
const CAUTION_IN = 26.2
const END = 30.0

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

/** Evaluate cubic Bezier point at t in [0, 1]. */
function cubicPt(
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
  p3: [number, number],
  t: number
): [number, number] {
  const u = 1 - t
  const b0 = u * u * u
  const b1 = 3 * u * u * t
  const b2 = 3 * u * t * t
  const b3 = t * t * t
  return [
    b0 * p0[0] + b1 * p1[0] + b2 * p2[0] + b3 * p3[0],
    b0 * p0[1] + b1 * p1[1] + b2 * p2[1] + b3 * p3[1],
  ]
}

interface FilamentSet {
  filaments: string[]
  order: number[]
}

function makeFilaments(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  count: number,
  random: Random
): FilamentSet {
  const turn = 2 * Math.PI * random()
  const filaments = range(count).map((i) => {
    const angle = turn + (2 * Math.PI * (i + 0.45 * (random() - 0.5))) / count
    const bend = angle + 0.4 * (random() - 0.5)
    const reach = outerR * (0.86 + 0.1 * random())
    const midR = mix(innerR, reach, 0.52)
    const at = (r: number, a: number) => `${n1(cx + r * Math.cos(a))} ${n1(cy + r * Math.sin(a))}`
    return `M${at(innerR, angle)}Q${at(midR, bend)} ${at(reach, angle)}`
  })
  return { filaments, order: shuffle(range(count), random) }
}

export function create(random: Random): Scene {
  // Act 1: synthetic rare inherited variant distributions (nearly equal between groups)
  const makeSwarm = (meanX: number, centerY: number) =>
    range(34).map((i) => {
      const x = clamp(meanX + normal(random) * 26, 268, 442)
      const jitterY = (random() - 0.5) * 18
      return { x, y: centerY + jitterY, delay: (i / 34) * 1.15 }
    })
  const swarmAutistic = makeSwarm(356, 129)
  const swarmControl = makeSwarm(353, 181)

  // Act 2: cytoskeleton filaments inside Father, Mother, and Child cilium cells
  const parentCells = [
    makeFilaments(201, 86, 3.6, 14.2, 26, random),
    makeFilaments(433, 86, 3.6, 14.2, 26, random),
  ]
  const childCell = makeFilaments(368, 224, 4.6, 19.2, 34, random)

  // Act 3: 162-dot matrix reveal order (156 EUR + 6 EAS)
  const pairOrder = shuffle(range(EUR_PAIRS), random)
  const pairReveal = range(TOTAL_PAIRS).map((idx) => {
    if (idx < EUR_PAIRS) {
      return (pairOrder.indexOf(idx) / EUR_PAIRS) * 1.35
    }
    return 1.42 + ((idx - EUR_PAIRS) / (TOTAL_PAIRS - EUR_PAIRS)) * 0.35
  })

  // Act 4: 4 miniature cilium cells for the Fig. 4 knockdown assay
  const assayCols = [277, 328, 379, 430]
  const assayCells = assayCols.map((cx) => makeFilaments(cx, 101, 3.0, 11.4, 18, random))

  /** Reusable cilium cell with procedural radial cytoskeletal filaments. */
  function drawCiliumCell(
    cx: number,
    cy: number,
    bodyCy: number,
    scale: number,
    fset: FilamentSet,
    fraction: number,
    {
      accent = false,
      filamentStroke = 1.05,
      centrosomeR = 3.4,
    }: { accent?: boolean; filamentStroke?: number; centrosomeR?: number } = {}
  ): string {
    const kept = Math.max(1, Math.round(fset.filaments.length * fraction))
    const lostPath = fset.order.slice(kept).map((i) => fset.filaments[i]).join('')
    const keptPath = fset.order.slice(0, kept).map((i) => fset.filaments[i]).join('')
    return (
      placeMotif('m-cilium-cell', cx, cy, scale, { color: COLOR.dim, opacity: 0.30 }) +
      placeMotif('m-cilium-cell', cx, cy, scale, {
        color: accent ? COLOR.pink : COLOR.soft,
        opacity: mix(0.26, 0.82, fraction),
      }) +
      line(lostPath, COLOR.faint, filamentStroke * 0.6, 'opacity="0.72"') +
      line(keptPath, accent ? COLOR.pink : COLOR.ink, filamentStroke) +
      `<circle cx="${n1(cx)}" cy="${n1(bodyCy)}" r="${n1(centrosomeR)}" fill="${COLOR.dim}"/>`
    )
  }

  /** Reusable gene node circle with mono letter and smooth pink hit transition. */
  function drawGeneNode(cx: number, cy: number, r: number, letter: string, hit: number): string {
    const ring =
      hit > 0.05
        ? `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="${n1(r + 3.2 * hit)}" fill="${COLOR.pink}" fill-opacity="${(0.18 * hit).toFixed(2)}"/>`
        : ''
    const base =
      `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="${n1(r)}" fill="${COLOR.bg}" stroke="${COLOR.ink}" stroke-width="1.45"/>` +
      fade(
        1 - hit,
        label(cx, cy + 3.5, letter, {
          anchor: 'middle',
          color: COLOR.ink,
          extra: `style="${MONO};font-size:10px;font-weight:700"`,
        })
      )
    const active = fade(
      hit,
      `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="${n1(r + 0.5)}" fill="${COLOR.pink}"/>` +
        label(cx, cy + 3.5, letter, {
          anchor: 'middle',
          color: COLOR.bg,
          extra: `style="${MONO};font-size:10px;font-weight:700"`,
        })
    )
    return ring + base + active
  }

  /** Small exon-pin badge representing a rare variant locus. */
  function miniVariantPin(x: number, y: number, color: string): string {
    return (
      rbox(x - 8, y - 8, 16, 16, 3.5, COLOR.bg, `stroke="${color}" stroke-opacity="0.72" stroke-width="0.95"`) +
      line(`M${n1(x - 4.8)} ${n1(y + 2.8)}H${n1(x + 4.8)}`, color, 1.0, 'opacity="0.55"') +
      line(`M${n1(x + 0.8)} ${n1(y + 2.8)}V${n1(y - 2.6)}`, color, 1.3) +
      `<circle cx="${n1(x + 0.8)}" cy="${n1(y - 2.8)}" r="1.9" fill="${color}"/>`
    )
  }

  /** Act 1 (0.0s – 6.6s): Incomplete penetrance & equal single-variant counts. */
  function act1(time: number): string {
    const shown = phaseOut(time, 0.05, 0.45) * (1 - phaseInOut(time, ACT1_END - 0.45, ACT1_END + 0.15))
    if (shown <= 0) return ''

    const leftIn = phaseOut(time, PENETRANCE, PENETRANCE + 0.55)
    const carriersIn = phaseOut(time, PENETRANCE + 0.55, PENETRANCE + 1.25)
    const rightIn = phaseOut(time, BURDEN_CMP, BURDEN_CMP + 0.55)
    const equalIn = phaseOut(time, BURDEN_CMP + 1.4, BURDEN_CMP + 2.0)

    let out =
      label(14, 24, { en: 'Why single variants miss risk', ko: '단일 변이 분석의 한계' }, { color: COLOR.ink, role: 'head' }) +
      label(14, 40, {
        en: 'Rare inherited variants in ~59,000 people (EUR & EAS)',
        ko: '유럽계와 동아시아계 약 59,000명의 유전 변이 비교',
      }, { role: 'meta', color: COLOR.soft })

    // Left Card: Incomplete penetrance
    out += fade(
      leftIn,
      rbox(14, 52, 214, 202, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(26, 70, { en: 'Incomplete penetrance', ko: '불완전 침투도' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
        label(26, 84, { en: 'Same rare variant, different outcome', ko: '같은 희귀 변이, 서로 다른 결과' }, { role: 'meta', color: COLOR.soft }) +
        // Shared rare variant pill
        rbox(60, 96, 122, 22, 11, COLOR.pink, `fill-opacity="0.12" stroke="${COLOR.pink}" stroke-opacity="0.6" stroke-width="0.9"`) +
        line('M73 109.5H85', COLOR.pink, 1.1, 'opacity="0.6"') +
        line('M80 109.5V103.5', COLOR.pink, 1.3) +
        `<circle cx="80" cy="103" r="2.1" fill="${COLOR.pink}"/>` +
        label(92, 110.5, { en: 'Rare variant', ko: '희귀 유전 변이' }, { color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' }) +
        // Branch arrows to the two carriers
        fade(
          carriersIn,
          line('M102 119Q82 132 74 146', COLOR.dim, 1.1, 'stroke-dasharray="2.5 3"') +
            line('M140 119Q160 132 168 146', COLOR.dim, 1.1, 'stroke-dasharray="2.5 3"') +
            // Carrier 1: Autistic
            rbox(28, 149, 88, 92, 5, COLOR.pink, `fill-opacity="0.07" stroke="${COLOR.pink}" stroke-opacity="0.42" stroke-width="0.9"`) +
            placeMotif('m-person-bust', 72, 179, 0.135, { color: COLOR.pink }) +
            miniVariantPin(100, 163, COLOR.pink) +
            label(72, 217, { en: 'Autistic', ko: '자폐' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:11px;font-weight:600"' }) +
            label(72, 231, { en: 'Trait appears', ko: '특성 나타남' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
            // Carrier 2: Not autistic
            rbox(126, 149, 88, 92, 5, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.dim}" stroke-opacity="0.42" stroke-width="0.9"`) +
            placeMotif('m-person-bust', 170, 179, 0.135, { color: COLOR.soft }) +
            miniVariantPin(198, 163, COLOR.pink) +
            label(170, 217, { en: 'Not autistic', ko: '자폐 없음' }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
            label(170, 231, { en: 'Many carriers', ko: '많은 보유자' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9.5px"' })
        )
    )

    // Right Card: Single-variant counts look nearly equal
    let swarmMarkup = ''
    swarmAutistic.forEach((pt) => {
      const u = phaseOut(time, BURDEN_CMP + 0.25 + pt.delay, BURDEN_CMP + 0.75 + pt.delay)
      if (u <= 0) return
      swarmMarkup += `<circle cx="${n1(pt.x)}" cy="${n1(pt.y)}" r="2.1" fill="${COLOR.pink}" opacity="${(0.75 * u).toFixed(2)}"/>`
    })
    swarmControl.forEach((pt) => {
      const u = phaseOut(time, BURDEN_CMP + 0.45 + pt.delay, BURDEN_CMP + 0.95 + pt.delay)
      if (u <= 0) return
      swarmMarkup += `<circle cx="${n1(pt.x)}" cy="${n1(pt.y)}" r="2.1" fill="${COLOR.soft}" opacity="${(0.75 * u).toFixed(2)}"/>`
    })

    out += fade(
      rightIn,
      rbox(242, 52, 224, 202, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(254, 70, { en: 'One variant at a time', ko: '변이를 하나씩 비교할 때' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
        label(254, 84, { en: 'Rare inherited variants per child', ko: '자녀당 물려받은 희귀 변이 수' }, { role: 'meta', color: COLOR.soft }) +
        // Autistic row
        label(254, 111, { en: 'Autistic children', ko: '자폐인 자녀' }, { color: COLOR.pink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
        `<rect x="256" y="128.5" width="196" height="1" fill="url(#genepairs-flow-fade)"/>` +
        // Control row
        label(254, 163, { en: 'Children without autism', ko: '자폐가 없는 자녀' }, { color: COLOR.soft, extra: 'style="font-size:10.5px;font-weight:600"' }) +
        `<rect x="256" y="180.5" width="196" height="1" fill="url(#genepairs-flow-fade)"/>` +
        swarmMarkup +
        // Nearly aligned group means (cleanly separated from row labels)
        fade(
          equalIn,
          line('M356 117V141', COLOR.ink, 1.75) +
            line('M353 169V193', COLOR.ink, 1.75) +
            line('M354.5 194.5V200', COLOR.dim, 1.0, 'stroke-dasharray="2 2"') +
            rbox(316, 201, 78, 18, 9, COLOR.faint, `fill-opacity="0.38" stroke="${COLOR.dim}" stroke-opacity="0.5" stroke-width="0.85"`) +
            label(355, 213.2, { en: 'Nearly equal', ko: '거의 비슷함' }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
            label(254, 241, { en: 'Weak variants do not stand out alone', ko: '약한 변이는 하나씩 보면 두드러지지 않음' }, { role: 'meta', color: COLOR.soft })
        )
    )

    out += label(14, 278, {
      en: 'Question: what if two rare variants meet in one pathway?',
      ko: '질문: 약한 두 희귀 변이가 같은 경로에서 만나면 어떨까?',
    }, { role: 'meta', color: COLOR.dim })

    return fade(shown, out)
  }

  /** Act 2 (6.8s – 16.4s): Oligogenic two-hit pathway convergence (Father + Mother -> Child). */
  function act2(time: number): string {
    const shown = phaseInOut(time, ACT2_START, ACT2_START + 0.5) * (1 - phaseInOut(time, ACT2_END - 0.45, ACT2_END + 0.15))
    if (shown <= 0) return ''

    const dadHit = phaseOut(time, PARENT_HITS, PARENT_HITS + 0.85)
    const momHit = phaseOut(time, PARENT_HITS + 0.55, PARENT_HITS + 1.4)
    const parentStatus = phaseOut(time, PARENT_HITS + 0.9, PARENT_HITS + 1.45)
    const childSeen = phaseOut(time, CHILD_IN, CHILD_IN + 0.6)
    const passGuide = phaseOut(time, PASS_START - 0.45, PASS_START + 0.15)
    const passT = phaseInOut(time, PASS_START, PASS_END)
    const childHit = phaseOut(time, CHILD_HIT, CHILD_HIT + 0.9)
    const childVerdict = phaseOut(time, CHILD_HIT + 0.55, CHILD_HIT + 1.15)

    const moving = Number.isFinite(time) ? n1(-((24 * time) % 11)) : '0'

    let out =
      label(14, 22, { en: 'Two variants meeting in one pathway', ko: '같은 경로에서 만난 두 변이' }, { color: COLOR.ink, role: 'head' }) +
      label(466, 22, { en: 'Oligogenic hypothesis', ko: '복합 변이 가설' }, { anchor: 'end', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' })

    // Helper for a parent card (Father or Mother)
    const parentCard = (
      x: number,
      who: 0 | 1,
      title: Bilingual,
      hitA: number,
      hitB: number,
      fset: FilamentSet
    ) => {
      const y = 32
      const rowY = 85
      const flowW = 6.8
      const midFrac = mix(1, LEFT_FRAC.first, hitA)
      const endFrac = who === 0 ? midFrac : mix(1, LEFT_FRAC.second, hitB)
      const gxA = x + 68
      const gxB = x + 118
      const segs: Array<[number, number, number]> = [
        [x + 38, gxA, 1],
        [gxA, gxB, midFrac],
        [gxB, x + 163, endFrac],
      ]
      let card =
        rbox(x, y, 220, 90, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(x + 11, y + 16.5, title, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
        fade(
          1 - parentStatus,
          label(x + 209, y + 16.5, { en: 'Cytoskeleton pathway', ko: '세포골격 경로' }, { anchor: 'end', color: COLOR.dim, role: 'meta' })
        ) +
        fade(
          parentStatus,
          label(x + 209, y + 16.5, { en: '1 hit, not autistic', ko: '변이 1개, 자폐 없음' }, { anchor: 'end', color: COLOR.soft, role: 'meta' })
        )

      segs.forEach(([x0, x1, wFrac]) => {
        const d = `M${n1(x0)} ${rowY}H${n1(x1)}`
        card +=
          `<path d="${d}" fill="none" stroke="${COLOR.faint}" stroke-width="${n1(flowW + 2.6)}"/>` +
          `<path d="${d}" fill="none" stroke="${COLOR.soft}" stroke-width="${n1(flowW * wFrac)}" stroke-dasharray="7 4" stroke-dashoffset="${moving}"/>`
      })

      card +=
        drawGeneNode(gxA, rowY, 9.2, 'A', hitA) +
        drawGeneNode(gxB, rowY, 9.2, 'B', hitB) +
        drawCiliumCell(x + 187, rowY - 5.5, rowY + 1, 0.128, fset, endFrac, { filamentStroke: 0.92, centrosomeR: 2.9 }) +
        placeMotif('m-person-bust', x + 21, rowY, 0.112, { color: COLOR.soft }) +
        label(gxA, y + 82, { en: 'Gene A', ko: '유전자 A' }, { anchor: 'middle', color: hitA > 0.4 ? COLOR.pink : COLOR.dim, extra: 'style="font-size:9.5px"' }) +
        label(gxB, y + 82, { en: 'Gene B', ko: '유전자 B' }, { anchor: 'middle', color: hitB > 0.4 ? COLOR.pink : COLOR.dim, extra: 'style="font-size:9.5px"' }) +
        fade(
          parentStatus,
          label(x + 187, y + 82, { en: 'Mild drop', ko: '약한 영향' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9.5px"' })
        )
      return card
    }

    out += parentCard(14, 0, { en: 'Father', ko: '아버지' }, dadHit, 0, parentCells[0])
    out += parentCard(246, 1, { en: 'Mother', ko: '어머니' }, 0, momHit, parentCells[1])

    // Trans-inheritance convergence curves routed cleanly below the centered pill
    const pDad0: [number, number] = [82, 123]
    const pDad1: [number, number] = [82, 154]
    const pDad2: [number, number] = [156, 154]
    const pDad3: [number, number] = [196, 164]

    const pMom0: [number, number] = [364, 123]
    const pMom1: [number, number] = [364, 154]
    const pMom2: [number, number] = [296, 154]
    const pMom3: [number, number] = [256, 164]

    const dadCurve = `M${pDad0[0]} ${pDad0[1]}C${pDad1[0]} ${pDad1[1]} ${pDad2[0]} ${pDad2[1]} ${pDad3[0]} ${pDad3[1]}`
    const momCurve = `M${pMom0[0]} ${pMom0[1]}C${pMom1[0]} ${pMom1[1]} ${pMom2[0]} ${pMom2[1]} ${pMom3[0]} ${pMom3[1]}`

    out += fade(
      passGuide,
      line(dadCurve, COLOR.pink, 1.25, 'stroke-dasharray="3 3" opacity="0.72"') +
        line('M191.5 160.2L196.2 164.2L198.2 158.6', COLOR.pink, 1.25, 'opacity="0.8"') +
        line(momCurve, COLOR.pink, 1.25, 'stroke-dasharray="3 3" opacity="0.72"') +
        line('M253.8 158.6L255.8 164.2L260.5 160.2', COLOR.pink, 1.25, 'opacity="0.8"') +
        rbox(171, 129, 112, 18, 9, COLOR.bg, `stroke="${COLOR.dim}" stroke-opacity="0.52" stroke-width="0.85"`) +
        label(227, 141.2, { en: '1 from each parent', ko: '부모에게서 하나씩' }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:9.5px;font-weight:500"' })
    )

    // Child card
    if (childSeen > 0) {
      const cx = 44
      const cy = 166
      const rowY = 224
      const flowW = 7.8
      const midFrac = mix(1, LEFT_FRAC.first, childHit)
      const endFrac = mix(1, LEFT_FRAC.both, childHit)
      const gxA = 196
      const gxB = 256

      const segs: Array<[number, number, number]> = [
        [106, gxA, 1],
        [gxA, gxB, midFrac],
        [gxB, 326, endFrac],
      ]

      let childMarkup =
        rbox(
          cx,
          cy,
          392,
          108,
          6,
          childHit > 0.4 ? COLOR.pink : COLOR.faint,
          `fill-opacity="${mix(0.14, 0.05, childHit).toFixed(2)}" stroke="${childHit > 0.4 ? COLOR.pink : COLOR.faint}" stroke-opacity="${mix(0.9, 0.52, childHit).toFixed(2)}" stroke-width="0.95"`
        ) +
        label(cx + 14, cy + 18, { en: 'Child (inherits both)', ko: '자녀 (두 변이 모두 유전)' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
        fade(
          childVerdict,
          rbox(196, cy + 6, 134, 18, 9, COLOR.pink, `fill-opacity="0.14" stroke="${COLOR.pink}" stroke-opacity="0.6" stroke-width="0.85"`) +
            label(263, cy + 18.2, { en: 'Two hits, one pathway', ko: '같은 경로에 두 변이' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' })
        )

      segs.forEach(([x0, x1, wFrac]) => {
        const d = `M${n1(x0)} ${rowY}H${n1(x1)}`
        childMarkup +=
          `<path d="${d}" fill="none" stroke="${COLOR.faint}" stroke-width="${n1(flowW + 2.8)}"/>` +
          `<path d="${d}" fill="none" stroke="${COLOR.soft}" stroke-width="${n1(flowW * wFrac)}" stroke-dasharray="7 4" stroke-dashoffset="${moving}"/>`
      })

      childMarkup +=
        drawGeneNode(gxA, rowY, 10.2, 'A', childHit) +
        drawGeneNode(gxB, rowY, 10.2, 'B', childHit) +
        drawCiliumCell(368, rowY - 7.5, rowY, 0.166, childCell, endFrac, {
          accent: childHit > 0.5,
          filamentStroke: 1.08,
          centrosomeR: 3.7,
        }) +
        placeMotif('m-person-bust', 78, rowY, 0.142, { color: COLOR.soft }) +
        fade(childHit, placeMotif('m-person-bust', 78, rowY, 0.142, { color: COLOR.pink })) +
        label(gxA, cy + 98, { en: 'Gene A', ko: '유전자 A' }, { anchor: 'middle', color: childHit > 0.4 ? COLOR.pink : COLOR.dim, extra: 'style="font-size:9.5px"' }) +
        label(gxB, cy + 98, { en: 'Gene B', ko: '유전자 B' }, { anchor: 'middle', color: childHit > 0.4 ? COLOR.pink : COLOR.dim, extra: 'style="font-size:9.5px"' }) +
        fade(
          childVerdict,
          label(368, cy + 98, { en: 'Weakened frame', ko: '세포골격 약화' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' })
        )

      out += fade(childSeen, childMarkup)
    }

    // Traveling alleles gliding down from parents into child
    if (time > PASS_START && time < PASS_END + 0.35) {
      const tokenOp = 1 - phaseOut(time, PASS_END, PASS_END + 0.32)
      const [ax, ay] = cubicPt(pDad0, pDad1, pDad2, pDad3, passT)
      const [bx, by] = cubicPt(pMom0, pMom1, pMom2, pMom3, passT)
      out += fade(
        tokenOp,
        `<circle cx="${n1(ax)}" cy="${n1(ay)}" r="7.5" fill="${COLOR.pink}"/>` +
          label(ax, ay + 3.1, 'A', { anchor: 'middle', color: COLOR.bg, extra: `style="${MONO};font-size:9.5px;font-weight:700"` }) +
          `<circle cx="${n1(bx)}" cy="${n1(by)}" r="7.5" fill="${COLOR.pink}"/>` +
          label(bx, by + 3.1, 'B', { anchor: 'middle', color: COLOR.bg, extra: `style="${MONO};font-size:9.5px;font-weight:700"` })
      )
    }

    out += label(240, 291, {
      en: 'Hypothesis: weak effects add up when both genes share a pathway',
      ko: '가설: 두 유전자가 같은 경로에 속하면 약한 영향이 합쳐짐',
    }, { anchor: 'middle', color: COLOR.dim, role: 'meta' })

    return fade(shown, out)
  }

  /** Act 3 Left Column (16.6s -> Infinity): 162 pairs matrix (156 EUR + 6 EAS) & 6.0% vs 0.8% shares. */
  function act3Left(time: number): string {
    const shown = phaseInOut(time, ACT3_START, ACT3_START + 0.5)
    if (shown <= 0) return ''

    const legendIn = phaseOut(time, PAIRS_POP + 1.15, PAIRS_POP + 1.75)
    const shareCardIn = phaseOut(time, SHARE_GROW - 0.3, SHARE_GROW + 0.25)

    let dotsMarkup = ''
    for (let i = 0; i < TOTAL_PAIRS; i++) {
      const col = i % MATRIX_COLS
      const row = Math.floor(i / MATRIX_COLS)
      const dx = 27.5 + col * 11.0
      const dy = 78.5 + row * 6.4
      const u = phaseOut(time, PAIRS_POP + pairReveal[i], PAIRS_POP + pairReveal[i] + 0.25)
      if (u <= 0) continue
      const isEas = i >= EUR_PAIRS
      const r = (isEas ? 2.25 : 2.0) * (0.4 + 0.6 * u)
      dotsMarkup += `<circle cx="${n1(dx)}" cy="${n1(dy)}" r="${n1(r)}" fill="${isEas ? COLOR.ink : COLOR.pink}" opacity="${u.toFixed(2)}"/>`
    }

    // Highlight box around the 6 East Asian pairs at the end of row 8
    const easBox = fade(
      legendIn,
      rbox(154.5, 125.2, 65.5, 9.2, 4.6, COLOR.ink, `fill-opacity="0.10" stroke="${COLOR.ink}" stroke-opacity="0.55" stroke-width="0.8"`)
    )

    // Bottom-left carrier share bars (EUR: 6.0% vs 0.8%)
    const trackX = 88
    const trackW = 94
    const maxPct = 7.0
    const barsMarkup = SHARES.map((item, i) => {
      const y = 206 + i * 22
      const grown = phaseOut(time, SHARE_GROW + i * 0.3, SHARE_GROW + 0.95 + i * 0.3)
      const w = Math.max(2, (item.pct / maxPct) * trackW) * grown
      const col = item.accent ? COLOR.pink : COLOR.soft
      return (
        label(24, y + 0.5, { en: item.en, ko: item.ko }, {
          color: item.accent ? COLOR.pink : COLOR.soft,
          extra: item.accent ? 'style="font-size:11px;font-weight:600"' : 'style="font-size:11px"',
        }) +
        rbox(trackX, y - 7.5, trackW, 9, 2.5, COLOR.faint, 'fill-opacity="0.34"') +
        (w > 0.3 ? rbox(trackX, y - 7.5, w, 9, 2.5, col) : '') +
        fade(
          grown,
          label(218, y + 0.5, `${item.pct.toFixed(1)}%`, {
            anchor: 'end',
            color: item.accent ? COLOR.pink : COLOR.soft,
            role: 'meta',
            extra: item.accent ? 'style="font-weight:700"' : '',
          })
        )
      )
    }).join('')

    return fade(
      shown,
      label(14, 23, { en: '162 gene pairs found', ko: '유전자 쌍 162개 발견' }, { color: COLOR.ink, role: 'head' }) +
        label(14, 39, {
          en: '~17,000 autistic, ~42,000 controls',
          ko: '자폐인 약 17,000명, 비자폐 약 42,000명',
        }, { role: 'meta', color: COLOR.soft }) +
        // Top-left card: 162-dot exact matrix
        rbox(14, 49, 214, 110, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(24, 65, { en: 'Trans-inherited pairs (n = 162)', ko: '양쪽 부모 유래 유전자 쌍 (162개)' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
        easBox +
        dotsMarkup +
        fade(
          legendIn,
          `<circle cx="28" cy="146.5" r="2.8" fill="${COLOR.pink}"/>` +
            label(35, 150, { en: '156 European', ko: '유럽계 156' }, { color: COLOR.pink, extra: 'style="font-size:10px;font-weight:600"' }) +
            `<circle cx="148" cy="146.5" r="2.8" fill="${COLOR.ink}"/>` +
            label(155, 150, { en: '6 East Asian', ko: '동아시아계 6' }, { color: COLOR.ink, extra: 'style="font-size:10px;font-weight:600"' })
        ) +
        // Bottom-left card: EUR carrier share (6.0% vs 0.8%)
        fade(
          shareCardIn,
          rbox(14, 167, 214, 88, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
            label(24, 183, { en: 'Both variants in ≥1 pair (EUR)', ko: '한 쌍 이상 두 변이 보유 (유럽계)' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
            barsMarkup +
            label(24, 246, {
              en: 'Cytoskeleton genes enriched',
              ko: '세포골격 관련 유전자 다수 포함',
            }, { color: COLOR.dim, extra: 'style="font-size:9.5px"' })
        )
    )
  }

  /** Act 3 Right Column (16.6s – 21.4s): Pair-search filter steps before yielding to Act 4 cell assay. */
  function act3Search(time: number): string {
    const shown =
      phaseInOut(time, ACT3_START, ACT3_START + 0.5) *
      (1 - phaseInOut(time, SEARCH_OUT - 0.35, SEARCH_OUT + 0.25))
    if (shown <= 0) return ''

    const s1 = phaseOut(time, ACT3_START + 0.25, ACT3_START + 0.75)
    const s2 = phaseOut(time, ACT3_START + 1.05, ACT3_START + 1.55)
    const s3 = phaseOut(time, ACT3_START + 1.95, ACT3_START + 2.45)

    return fade(
      shown,
      label(242, 23, { en: 'Pair-search filters', ko: '유전자 쌍 선별 기준' }, { color: COLOR.ink, role: 'head' }) +
        label(242, 39, { en: 'Three steps for oligogenic pairs', ko: '복합 변이 후보를 가려낸 세 단계' }, { role: 'meta', color: COLOR.soft }) +
        // Step 1
        fade(
          s1,
          rbox(242, 49, 224, 58, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
            rbox(252, 58, 17, 17, 8.5, COLOR.pink, 'fill-opacity="0.18"') +
            label(260.5, 70, '1', { anchor: 'middle', color: COLOR.pink, extra: `style="${MONO};font-size:10px;font-weight:700"` }) +
            label(276, 70, { en: 'Co-occur above chance', ko: '우연보다 잦은 동시 보유' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
            label(252, 92, {
              en: 'More frequent in autism, not in controls',
              ko: '자폐인에게서만 유의하게 함께 나타남',
            }, { role: 'meta', color: COLOR.soft })
        ) +
        // Chevron 1->2
        fade(s2, line('M350 110L354 113.5L358 110', COLOR.dim, 1.15)) +
        // Step 2
        fade(
          s2,
          rbox(242, 116, 224, 58, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
            rbox(252, 125, 17, 17, 8.5, COLOR.pink, 'fill-opacity="0.18"') +
            label(260.5, 137, '2', { anchor: 'middle', color: COLOR.pink, extra: `style="${MONO};font-size:10px;font-weight:700"` }) +
            label(276, 137, { en: 'Different-parent origin', ko: '서로 다른 부모에게서 유전' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
            label(252, 159, {
              en: 'Kept pairs mostly split across parents',
              ko: '두 변이를 각 부모서 물려받은 쌍만 유지',
            }, { role: 'meta', color: COLOR.soft })
        ) +
        // Chevron 2->3
        fade(s3, line('M350 177L354 180.5L358 177', COLOR.dim, 1.15)) +
        // Step 3
        fade(
          s3,
          rbox(242, 183, 224, 72, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
            rbox(252, 192, 17, 17, 8.5, COLOR.ink, 'fill-opacity="0.16"') +
            label(260.5, 204, '3', { anchor: 'middle', color: COLOR.ink, extra: `style="${MONO};font-size:10px;font-weight:700"` }) +
            label(276, 204, { en: 'Ancestry & gene length', ko: '집단 규모와 방법의 한계' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
            label(252, 224, {
              en: 'EAS cohort smaller; long genes easier',
              ko: '동아시아계 표본 작고 긴 유전자가 유리',
            }, { role: 'meta', color: COLOR.soft }) +
            label(252, 241, {
              en: 'No cross-ancestry pair replication yet',
              ko: '다른 집단에서 같은 쌍 재현은 미확인',
            }, { role: 'meta', color: COLOR.dim })
        ) +
        label(14, 278, {
          en: 'Next: test one cytoskeleton pair in human eye cells',
          ko: '다음 단계: 세포골격 유전자 쌍 하나를 눈 세포로 검증',
        }, { role: 'meta', color: COLOR.dim })
    )
  }

  /** Act 4 Right Column (21.6s -> Infinity): Human eye cell cilium assay (Fig. 4) & Caution bar. */
  function act4Right(time: number): string {
    const shown = phaseInOut(time, ACT4_START, ACT4_START + 0.55)
    if (shown <= 0) return ''

    const baseY = 204
    const maxH = 66
    const maxPct = 40
    const bothPop = phaseOut(time, BOTH_DROP, BOTH_DROP + 0.75)
    const cautionOp = phaseOut(time, CAUTION_IN, CAUTION_IN + 0.65)

    // Subtle horizontal gridlines at 0%, 20%, 40%
    const grid = [0, 20, 40]
      .map((v) => {
        const gy = baseY - (v / maxPct) * maxH
        return line(`M254 ${n1(gy)}H454`, COLOR.faint, v === 0 ? 1.0 : 0.7, v === 0 ? 'opacity="0.8"' : 'opacity="0.45"')
      })
      .join('')

    // 4 assay columns (miniature cilium cell + vertical bar + percentage + condition label)
    let colsMarkup = ''
    ASSAY.forEach((cond, i) => {
      const cx = assayCols[i]
      const delay = i < 3 ? i * 0.42 : BOTH_DROP - CELL_TEST
      const u = phaseOut(time, CELL_TEST + delay, CELL_TEST + delay + 0.7)
      const frac = cond.pct / ASSAY[0].pct
      const liveFrac = mix(1, frac, u)
      const barH = (cond.pct / maxPct) * maxH * u
      const barTop = baseY - barH
      const barFill = cond.accent ? COLOR.pink : i === 0 ? COLOR.ink : COLOR.soft
      const barOp = cond.accent ? 1 : i === 0 ? 0.72 : 0.74

      if (cond.accent && bothPop > 0) {
        colsMarkup += fade(
          bothPop,
          rbox(cx - 22, 74, 44, 155, 5, COLOR.pink, `fill-opacity="0.06" stroke="${COLOR.pink}" stroke-opacity="0.42" stroke-width="0.9" stroke-dasharray="3 2.5"`)
        )
      }

      colsMarkup +=
        fade(
          phaseOut(time, ACT4_START + 0.15 + i * 0.12, ACT4_START + 0.5 + i * 0.12),
          drawCiliumCell(cx, 96, 101, 0.102, assayCells[i], liveFrac, {
            accent: cond.accent && u > 0.45,
            filamentStroke: 0.85,
            centrosomeR: 2.3,
          })
        ) +
        (barH > 0.4
          ? rbox(cx - 12, barTop, 24, barH, 3, barFill, `fill-opacity="${barOp.toFixed(2)}"`)
          : '') +
        fade(
          u,
          label(cx, barTop - 5, `${cond.pct.toFixed(1)}%`, {
            anchor: 'middle',
            color: cond.accent ? COLOR.pink : i === 0 ? COLOR.ink : COLOR.soft,
            role: 'meta',
            extra: cond.accent ? 'style="font-weight:700"' : '',
          })
        ) +
        label(cx, 220, { en: cond.en, ko: cond.ko }, {
          anchor: 'middle',
          color: cond.accent ? COLOR.pink : i === 0 ? COLOR.ink : COLOR.soft,
          extra: cond.accent ? 'style="font-size:9.5px;font-weight:700"' : 'style="font-size:9.5px"',
        })
    })

    // Subtle downward cue from single-gene knockdown level (~22%) to double knockdown (9.0%)
    const singleY = baseY - (22.0 / maxPct) * maxH
    const bothY = baseY - (9.0 / maxPct) * maxH
    const dropCue = fade(
      bothPop,
      line(`M394 ${n1(singleY)}H430V${n1(bothY - 19)}`, COLOR.pink, 1.0, 'stroke-dasharray="2.5 2.5" opacity="0.72"') +
        line(`M427.2 ${n1(bothY - 22.5)}L430 ${n1(bothY - 18.5)}L432.8 ${n1(bothY - 22.5)}`, COLOR.pink, 1.1, 'opacity="0.85"')
    )

    // Bottom full-width scientific scope / caution strip
    const cautionBar = fade(
      cautionOp,
      rbox(14, 263, 452, 27, 5, COLOR.faint, `fill-opacity="0.18" stroke="${COLOR.dim}" stroke-opacity="0.38" stroke-width="0.85"`) +
        rbox(21, 268.5, 48, 16, 8, COLOR.faint, `fill-opacity="0.45" stroke="${COLOR.dim}" stroke-opacity="0.45" stroke-width="0.8"`) +
        label(45, 279.6, { en: 'Scope', ko: '주의' }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
        label(77, 279.8, {
          en: 'Link, not causal proof; no overall severity gain; needs wider study',
          ko: '원인 증명이 아닌 연관, 자폐 특성 강도 차이 없음, 다양한 집단 검증 필요',
        }, { color: COLOR.soft, extra: 'style="font-size:10px"' })
    )

    return (
      fade(
        shown,
        label(242, 23, { en: 'Human eye cell test', ko: '인간 눈 세포 섬모 실험' }, { color: COLOR.ink, role: 'head' }) +
          label(242, 39, {
            en: 'One cytoskeleton pair lowered in a dish',
            ko: '세포골격 유전자 쌍 하나의 기능 검증',
          }, { role: 'meta', color: COLOR.soft }) +
          rbox(242, 49, 224, 206, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
          label(254, 65, { en: '% of cells forming a cilium', ko: '섬모가 형성된 세포 비율' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
          grid +
          colsMarkup +
          dropCue +
          fade(
            bothPop,
            label(254, 246, {
              en: 'Lowering both sharply cuts cilium rate',
              ko: '둘 다 낮추면 섬모 비율이 크게 줄어듦',
            }, { color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' })
          )
      ) + cautionBar
    )
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') +
      act1(time) +
      act2(time) +
      act3Left(time) +
      act3Search(time) +
      act4Right(time),
    caption(time) {
      if (time < BURDEN_CMP) return { en: 'Incomplete penetrance: carrying a variant without autism', ko: '불완전 침투도: 변이가 있어도 자폐가 나타나지 않을 수 있음' }
      if (time < ACT2_START) return { en: 'Rare inherited variant counts alone do not separate groups', ko: '변이를 하나씩 비교하면 자폐군과 대조군의 변이 수가 비슷함' }
      if (time < PASS_START) return { en: 'Each parent carries one weak variant in the same pathway', ko: '부모가 같은 세포골격 경로의 약한 변이를 하나씩 지닌 경우' }
      if (time < CHILD_HIT + 0.5) return { en: 'One variant from each parent converges in the same child', ko: '아버지와 어머니의 두 변이가 자녀의 같은 경로에서 만남' }
      if (time < ACT3_START) return { en: 'Oligogenic hypothesis: two weak hits add up in one pathway', ko: '복합 변이 가설: 약한 두 변이가 합쳐져 세포골격에 큰 영향' }
      if (time < SHARE_GROW) return { en: 'Screening 59,000 genomes for parent-split rare gene pairs', ko: '약 59,000명 자료에서 양쪽 부모 유래 유전자 쌍 탐색' }
      if (time < ACT4_START) return { en: '162 pairs found: 6.0% of autistic vs 0.8% without autism', ko: '162개 쌍 발견: 유럽계 자폐인 6.0%, 비자폐 0.8% 보유' }
      if (time < CAUTION_IN) return { en: 'Cell test: lowering both genes drops cilium rate to 9.0%', ko: '눈 세포 실험: 두 유전자 모두 낮추자 섬모 비율이 9.0%로 급감' }
      return { en: 'Link, not causal proof; larger diverse cohorts are needed', ko: '원인 증명이 아닌 연관이며 더 다양한 집단 검증이 필요함' }
    },
  }
}
