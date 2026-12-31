/**
 * Ranking candidate cancer drugs from multi-source evidence, after IDAP (Ryu et al. 2026).
 *
 * The large knowledge graph behind the links of Act 2 and the pile of abstracts behind Act 3 are drawn by a
 * C++ program (public/sims/idap.wasm). They are synthetic background. This file draws everything else.
 *
 * Follows the Methods and 50-patient evaluation of the paper:
 * 1. Input: one patient’s cancer type and altered tumor genes (dozens to hundreds of variants,
 *    only a minority linked to established treatments).
 * 2. OncoKB: expert-curated variant-drug records (high quality, sparse for rare variants).
 * 3. Knowledge graph: heterogeneous network linking genes, drugs, and diseases. Rule-based
 *    scoring (not a neural network) awards top scores to drugs acting on an altered gene that
 *    are already approved for another disease, with a bonus per additional altered gene.
 * 4. PubMed & ClinicalTrials.gov: co-mention counts of each gene and drug in cancer abstracts,
 *    plus verification of registered clinical trials for that cancer type.
 * 5. Scale normalization & weighted integration: incompatible raw scales are converted to
 *    within-patient percentiles and combined as
 *    0.50 graph + 0.40 PubMed + 0.10 OncoKB + 0.30 curated OncoKB bonus
 *    + 0.20 per additional supporting source + 0.05 registered trial bonus, then ranked.
 * 6. 50-patient validation across 5 cancers (breast, colon, glioblastoma, lung, pancreas):
 *    26/50 had no OncoKB drug (IDAP median 87 candidates); 24/50 top-1 drugs had 2+ sources;
 *    CIViC benchmark (n = 41) matched 28/41 in list and 13/41 in top 10; weight perturbation
 *    changed the top-1 candidate in 33/50 patients. Aids expert review only, not efficacy proof.
 *
 * Genes 1-4 and drugs A-H are synthetic single-patient examples; validation counts are published.
 */
import {
  COLOR, clamp, label, line, mix, n1, phase, phaseInOut, phaseOut, placeMotif, range, shuffle,
  type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_PERSON_BUST } from './motifs/common'

type Spot = [number, number]

interface Drug {
  /** Altered genes that the drug acts on. */
  targets: number[]
  /** Approved for this cancer, or for another disease. */
  here: boolean
  elsewhere: boolean
  /** Raw scores of the sources. Zero means that the source does not know the drug. */
  oncokb: number
  graph: number
  pubmed: number
  trial: boolean
}

interface Page {
  drug: number
  gene: number
  at: Spot
  start: number
  lines: number[]
  flip: boolean
}

const MONO = 'font-family:var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)'

const DEFS =
  MOTIF_PERSON_BUST +
  `<linearGradient id="idap-rail-fade" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `<stop offset="12%" stop-color="${COLOR.faint}" stop-opacity="0.85"/>` +
  `<stop offset="88%" stop-color="${COLOR.faint}" stop-opacity="0.85"/>` +
  `<stop offset="100%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `</linearGradient>` +
  `<linearGradient id="idap-card-tint" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0%" stop-color="${COLOR.faint}" stop-opacity="0.22"/>` +
  `<stop offset="100%" stop-color="${COLOR.faint}" stop-opacity="0.10"/>` +
  `</linearGradient>`

const GENES = 4
const DRUGS = 8
const WEIGHT = { graph: 0.5, pubmed: 0.4, oncokb: 0.1, overlap: 0.2, curated: 0.3, trial: 0.05 }

/** Left query column: disease and altered gene nodes (Acts 1-3). */
const NODE_X = 102
const OTHER_Y = 64
const GENE_Y = [102, 138, 174, 210]
const CANCER_Y = 252
const NOTE_Y = 290

/** Candidate table geometry: narrow (Acts 1-3), wide (Act 4), compact left panel (Act 5). */
const rowY = (i: number) => 60 + 26 * i
const compactY = (i: number) => 65 + 22 * i
const DRUG_X = [232, 44]
const COLUMNS = { oncokb: [282, 114], graph: [334, 220], pubmed: [388, 326], trial: [444, 432] }
const CELL = 80
const CHIP = 9
const STACK_WIDE = { left: 64, right: 422, h: 14 }
const STACK_COMPACT = { left: 57, right: 162, h: 10.5 }

/** Middle evidence module zone between query nodes and table (Acts 1-3). */
const CARD = { x: 122, w: 80 }
const PAGE = { w: 38, h: 53, x: [121, 164], y: [58, 121, 184] }

/** Timeline in seconds (~47.6s = 1.49x of original 32s). */
const ONCOKB = 3.4
const GRAPH = 8.2
const BEST = 11.8
const PUBMED = 15.6
const TRIALS = 21.4
const PERCENT = 25.0
const SUM = 28.6
const SORT = 32.4
const COHORT = 35.4
const CIVIC = 39.8
const SENS = 43.4
const END = 47.6

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

function rank(values: number[], zeros: boolean): number[] {
  return values.map((v) => {
    if (v === 0 && !zeros) return 0
    const below = values.filter((o) => o < v).length
    const tied = values.filter((o) => o === v).length
    return (below + (tied + 1) / 2) / values.length
  })
}

function simulate(random: Random) {
  const int = (lo: number, hi: number) => lo + Math.floor(random() * (hi - lo + 1))
  const some = (n: number) => shuffle(range(GENES), random).slice(0, n)
  /** Rule-based score of the graph module by drug approval and target category. */
  const drug = (n: number, here: boolean, elsewhere: boolean, oncokb: number, pubmed: number, trial: boolean): Drug => {
    const base = elsewhere && n && !here ? 20 + 2 * (n - 1) : here ? (n ? 8 : 5) : n ? 10 + (n - 1) : 0
    return { targets: some(n), here, elsewhere, oncokb, graph: base, pubmed, trial }
  }
  const chance = (p: number) => random() < p
  const curated = drug(1, true, false, [6, 8, 10][int(0, 2)], int(24, 34), true)
  const graph = [
    drug(2, false, true, 0, int(2, 5), chance(0.7)),
    drug(1, false, true, 0, int(12, 20), true),
    drug(1, false, true, 0, 0, chance(0.4)),
    drug(1, false, false, 0, 0, chance(0.4)),
    drug(0, true, false, 0, int(38, 62), true),
  ]
  const abstracts = [
    drug(0, false, false, 0, int(6, 10), chance(0.6)),
    drug(0, false, false, 0, 1, chance(0.4)),
  ]
  const drugs = [curated, ...shuffle(graph, random), ...shuffle(abstracts, random)]

  const score = (zeros: boolean) => {
    const g = rank(drugs.map((d) => d.graph), zeros)
    const p = rank(drugs.map((d) => d.pubmed), zeros)
    const o = rank(drugs.map((d) => d.oncokb), zeros)
    const parts = drugs.map((d, i) => {
      const sources = [d.graph, d.pubmed, d.oncokb].filter((v) => v > 0).length
      return {
        graph: WEIGHT.graph * g[i],
        pubmed: WEIGHT.pubmed * p[i],
        oncokb: WEIGHT.oncokb * o[i] + (d.oncokb > 0 ? WEIGHT.curated : 0),
        overlap: WEIGHT.overlap * Math.max(0, sources - 1),
        trial: d.trial ? WEIGHT.trial : 0,
      }
    })
    const total = parts.map((q) => q.graph + q.pubmed + q.oncokb + q.overlap + q.trial)
    const order = range(DRUGS).sort((a, b) => total[b] - total[a])
    return { percent: { graph: g, pubmed: p, oncokb: o }, parts, total, order }
  }
  const result = score(false)
  const gaps = result.order.slice(1).map((d, i) => result.total[result.order[i]] - result.total[d])
  const clear = score(true).order.every((d, i) => d === result.order[i]) && gaps.every((gap) => gap > 0.015)
  return { drugs, ...result, clear }
}

export function create(random: Random): Scene {
  let sim = simulate(random)
  for (let i = 0; i < 100 && !sim.clear; i++) sim = simulate(random)
  const { drugs, percent, parts, total, order } = sim
  const place = drugs.map((_, i) => order.indexOf(i))
  const maxTotal = Math.max(...total)
  const unitWide = (STACK_WIDE.right - STACK_WIDE.left) / maxTotal
  const unitCompact = (STACK_COMPACT.right - STACK_COMPACT.left) / maxTotal

  // Somatic driver variant positions and background passenger ticks along each gene track
  const marks = range(GENES).map(() => 160 + 235 * random())
  const bgTicks = range(GENES).map(() => range(9).map(() => 112 + 332 * random()))

  // Two waves of six PubMed abstracts covering every drug with PubMed mentions
  const known = range(DRUGS).filter((i) => drugs[i].pubmed > 0)
  const often = [...known].sort((a, b) => drugs[b].pubmed - drugs[a].pubmed)
  const mentions = shuffle([...known, ...often.slice(0, 3), ...often.slice(0, 2), often[0]], random)
  const pages: Page[] = mentions.map((drug, k) => ({
    drug,
    gene: k % GENES,
    at: [PAGE.x[k % 2], PAGE.y[Math.floor(k / 2) % 3]],
    start: PUBMED + 0.45 + (k < 6 ? 0 : 2.35) + 0.14 * (k % 6),
    lines: range(6).map(() => 0.55 + 0.45 * random()),
    flip: random() < 0.5,
  }))
  const arrival = (p: Page) => p.start + 1.85

  /** When each drug enters the candidate table: with the first source that retrieves it. */
  const enters = drugs.map((d, i) => {
    if (d.oncokb > 0) return ONCOKB + 2.5
    if (d.graph > 0) return GRAPH + 0.5 + 0.32 * i
    return Math.min(...pages.filter((p) => p.drug === i).map(arrival)) - 0.3
  })

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

  const during = (time: number, from: number, to: number) =>
    phase(time, from, from + 0.42) * (1 - phase(time, to - 0.42, to))

  const chip = (x: number, y: number, i: number, r = CHIP, color: string = COLOR.ink, accent = false) =>
    `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" fill="${accent ? COLOR.pink : COLOR.bg}" fill-opacity="${accent ? '0.16' : '1'}" stroke="${accent ? COLOR.pink : color}" stroke-width="${accent ? '1.35' : '1.15'}"/>` +
    label(x, y + r * 0.41, 'ABCDEFGH'[i], {
      anchor: 'middle',
      color: accent ? COLOR.pink : color,
      extra: `style="font-size:${n1(r * 1.18)}px;font-weight:600"`,
    })

  /** Smooth cubic spline from a to b, revealed up to `part` in [0, 1]. */
  const link = (a: Spot, b: Spot, part: number, color: string, width = 1.2, extra = '') => {
    if (part <= 0) return ''
    const middle = (a[0] + b[0]) / 2
    // A growing link is solid; its own dashes appear once it is complete (one element takes one dash pattern)
    const dash = part < 1 ? `pathLength="1" stroke-dasharray="${part.toFixed(3)} 2"` : extra
    return line(
      `M${n1(a[0])} ${n1(a[1])}C${n1(middle)} ${n1(a[1])} ${n1(middle)} ${n1(b[1])} ${n1(b[0])} ${n1(b[1])}`,
      color,
      width,
      dash
    )
  }

  /** Act 1A: One patient’s tumor profile, cancer type and altered genes collapsing into query nodes. */
  function nodes(time: number): string {
    const left = 1 - phaseInOut(time, PERCENT - 0.25, PERCENT + 0.4)
    if (left <= 0) return ''
    const shrink = phaseInOut(time, ONCOKB - 0.85, ONCOKB - 0.05)
    const introOnly = 1 - phase(time, ONCOKB - 0.9, ONCOKB - 0.4)

    let out =
      placeMotif('m-person-bust', 21, 18, 0.068, { color: COLOR.pink }) +
      label(34, 22, { en: 'One patient’s tumor', ko: '환자 한 명의 종양' }, { color: COLOR.ink, role: 'head' }) +
      fade(
        introOnly,
        label(14, 40, {
          en: 'Dozens to hundreds of variants; few linked to known drugs',
          ko: '수십~수백 개 변이 중 확립된 치료 근거가 있는 변이는 일부',
        }, { role: 'meta', color: COLOR.soft }) +
          `<rect x="14" y="47" width="452" height="1" fill="url(#idap-rail-fade)"/>`
      )

    // Cancer type node at bottom left
    out +=
      label(14, CANCER_Y + 4, { en: 'Cancer type', ko: '암 종류' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:500"' }) +
      `<circle cx="${NODE_X}" cy="${CANCER_Y}" r="8" fill="${COLOR.ink}" fill-opacity="0.10"/>` +
      `<circle cx="${NODE_X}" cy="${CANCER_Y}" r="4.8" fill="${COLOR.ink}"/>`

    // Intro legend pill at bottom right during sequencing scan
    out += fade(
      phase(time, 1.0, 1.45) * introOnly,
      rbox(14, 274, 452, 20, 4, COLOR.faint, 'fill-opacity="0.14"') +
        rbox(22, 279, 5, 10, 1.5, COLOR.pink) +
        label(34, 287.5, { en: 'Altered gene variant', ko: '종양 변이 유전자' }, { role: 'meta', color: COLOR.ink }) +
        line('M178 280V288', COLOR.soft, 1.2, 'opacity="0.55"') +
        label(186, 287.5, { en: 'Other detected variants', ko: '기타 검출 변이' }, { role: 'meta', color: COLOR.soft }) +
        label(458, 287.5, { en: 'Input to IDAP', ko: 'IDAP 입력 자료' }, { anchor: 'end', role: 'meta', color: COLOR.pink })
    )

    GENE_Y.forEach((y, g) => {
      const seen = phaseOut(time, 0.15 + 0.22 * g, 0.65 + 0.22 * g)
      const from = mix(NODE_X - 4, NODE_X, shrink)
      const to = mix(460, NODE_X, shrink)
      const mark = mix(marks[g], NODE_X, shrink)
      const hit = phaseOut(time, 1.15 + 0.2 * g, 1.55 + 0.2 * g)

      let strip = ''
      if (shrink < 1) {
        const w = Math.max(0, to - from)
        strip += rbox(from, y - 4.5, w, 9, 3, COLOR.faint, `fill-opacity="${(0.55 * (1 - shrink)).toFixed(2)}"`)
        // Subtle background variant ticks along each gene
        bgTicks[g].forEach((tx, idx) => {
          const tickIn = phaseOut(time, 0.4 + 0.08 * idx + 0.12 * g, 0.8 + 0.08 * idx + 0.12 * g)
          const px = mix(tx, NODE_X, shrink)
          if (px > from + 4 && px < to - 4) {
            strip += line(`M${n1(px)} ${n1(y - 3.5)}V${n1(y + 3.5)}`, COLOR.soft, 1, `opacity="${(0.38 * tickIn * (1 - shrink)).toFixed(2)}"`)
          }
        })
        // Highlighted somatic variant pin
        strip += fade(
          hit * (1 - shrink),
          rbox(mark - 2.6, y - 7.5, 5.2, 15, 2, COLOR.pink) +
            `<circle cx="${n1(mark)}" cy="${n1(y - 9.5)}" r="2" fill="${COLOR.pink}"/>`
        )
      }

      out += fade(
        seen,
        label(14, y + 4, { en: `Gene ${g + 1}`, ko: `유전자 ${g + 1}` }, { color: COLOR.soft, extra: 'style="font-size:11.5px"' }) +
          strip +
          fade(
            shrink,
            `<circle cx="${NODE_X}" cy="${y}" r="8" fill="${COLOR.pink}" fill-opacity="0.14"/>` +
              `<circle cx="${NODE_X}" cy="${y}" r="4.8" fill="${COLOR.pink}"/>`
          )
      )
    })
    return fade(left, out)
  }

  /** Act 1B: OncoKB curated expert database: high quality, sparse for rare variants. */
  function curatedList(time: number): string {
    const shown = during(time, ONCOKB, GRAPH)
    if (shown <= 0) return ''
    const hit = drugs[0].targets[0]
    let out =
      rbox(CARD.x, 58, CARD.w, 18, 4, COLOR.faint, `fill-opacity="0.28" stroke="${COLOR.dim}" stroke-opacity="0.45" stroke-width="0.9"`) +
      label(CARD.x + CARD.w / 2, 70.5, 'OncoKB', { anchor: 'middle', color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
      rbox(CARD.x, 82, CARD.w, 148, 6, 'url(#idap-card-tint)', `stroke="${COLOR.dim}" stroke-opacity="0.55" stroke-width="0.95"`)

    GENE_Y.forEach((y, g) => {
      const start = ONCOKB + 0.35 + 0.35 * g
      const isHit = g === hit
      out += link([NODE_X + 8, y], [CARD.x, y], phaseOut(time, start, start + 0.45), isHit ? COLOR.ink : COLOR.dim, isHit ? 1.5 : 1)
      out += fade(
        phaseOut(time, start + 0.45, start + 0.85),
        isHit
          ? rbox(CARD.x + 9, y - 10, CARD.w - 18, 20, 4, COLOR.pink, `fill-opacity="0.16" stroke="${COLOR.pink}" stroke-opacity="0.65" stroke-width="0.9"`) +
              label(CARD.x + CARD.w / 2, y + 3.8, { en: 'Drug A', ko: '약 A' }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' })
          : label(CARD.x + CARD.w / 2, y + 3.8, { en: 'No record', ko: '기록 없음' }, { anchor: 'middle', color: COLOR.dim, role: 'meta' })
      )
      if (g) out += line(`M${CARD.x + 8} ${y - 18}h${CARD.w - 16}`, COLOR.faint, 0.85)
    })

    out += link(
      [CARD.x + CARD.w, GENE_Y[hit]],
      [DRUG_X[0] - CHIP - 2, rowY(0)],
      phaseOut(time, ONCOKB + 2.0, ONCOKB + 2.55),
      COLOR.ink,
      1.5
    )

    out += fade(
      phaseOut(time, ONCOKB + 1.8, ONCOKB + 2.3),
      label(14, NOTE_Y, {
        en: 'High expert quality, sparse records for rare variants',
        ko: '전문가 기록은 정밀하나 희귀 변이 정보는 적음',
      }, { role: 'meta', color: COLOR.soft })
    )
    return fade(shown, out)
  }

  /** Act 2: Knowledge graph: heterogeneous links & rule-based repurposing priority. */
  function graphLinks(time: number): string {
    const shown = during(time, GRAPH, PUBMED)
    if (shown <= 0) return ''
    const best = phaseInOut(time, BEST, BEST + 0.65)
    let quiet = ''
    let loud = ''

    drugs.forEach((d, i) => {
      if (!d.graph) return
      const start = GRAPH + 0.4 + 0.32 * i
      const end: Spot = [DRUG_X[0] - CHIP - 2, rowY(i)]
      const grow = phaseOut(time, start, start + 0.8)
      const top = d.graph >= 20
      const drawEdge = (y: number, color: string, dashed = false, width = 1.2) =>
        link([NODE_X + 8, y], end, grow, color, width, dashed ? 'stroke-dasharray="3.2 2.4"' : '')
      const edges = (highlight: boolean) =>
        d.targets.map((g) => drawEdge(GENE_Y[g], highlight ? COLOR.pink : COLOR.ink, false, highlight ? 1.85 : 1.2)).join('') +
        (d.here ? drawEdge(CANCER_Y, highlight ? COLOR.pink : COLOR.soft, true, highlight ? 1.5 : 1.0) : '') +
        (d.elsewhere ? drawEdge(OTHER_Y, highlight ? COLOR.pink : COLOR.soft, true, highlight ? 1.7 : 1.05) : '')

      if (top) loud += fade(1 - best, edges(false)) + fade(best, edges(true))
      else quiet += edges(false)
    })

    const legend =
      line(`M14 ${NOTE_Y - 3.5}h16`, COLOR.ink, 1.5) +
      label(36, NOTE_Y, { en: 'Acts on altered gene', ko: '변이 유전자에 작용' }, { role: 'meta', color: COLOR.soft }) +
      line(`M174 ${NOTE_Y - 3.5}h16`, COLOR.soft, 1.3, 'stroke-dasharray="3 2.4"') +
      label(196, NOTE_Y, { en: 'Approved for disease', ko: '해당 질환에 허가' }, { role: 'meta', color: COLOR.soft })

    const rulePill =
      rbox(14, 274, 452, 20, 4, COLOR.pink, `fill-opacity="0.12" stroke="${COLOR.pink}" stroke-opacity="0.48" stroke-width="0.9"`) +
      label(24, 287.5, {
        en: 'Rule-based top score: altered gene target + approved for another disease',
        ko: '규칙 기반 최고점: 변이 유전자 작용 + 다른 질환 허가 약 (추가 유전자 가점)',
      }, { role: 'meta', color: COLOR.ink })

    return fade(
      shown,
      label(14, OTHER_Y + 4, { en: 'Other disease', ko: '다른 질환' }, { color: COLOR.soft, extra: 'style="font-size:11.5px"' }) +
        `<circle cx="${NODE_X}" cy="${OTHER_Y}" r="7.5" fill="${COLOR.soft}" fill-opacity="0.14"/>` +
        `<circle cx="${NODE_X}" cy="${OTHER_Y}" r="4.5" fill="${COLOR.soft}"/>` +
        fade(1 - 0.78 * best, quiet) +
        loud +
        fade(1 - best, legend) +
        fade(best, rulePill)
    )
  }

  /** Act 3A: PubMed abstracts naming both an altered gene and a candidate drug. */
  function abstracts(time: number): string {
    const shown = during(time, PUBMED, TRIALS)
    if (shown <= 0) return ''
    let out = ''
    let flying = ''
    const ask = phaseOut(time, PUBMED, PUBMED + 0.48)
    ;[...GENE_Y, CANCER_Y].forEach((y) => {
      out += link([NODE_X + 8, y], [PAGE.x[0] - 4, 152], ask, COLOR.faint, 1)
    })

    for (const p of pages) {
      const here = phase(time, p.start, p.start + 0.28) * (1 - phase(time, p.start + 1.85, p.start + 2.15))
      const [x, y] = p.at
      const found = phaseOut(time, p.start + 0.45, p.start + 0.75)
      const spot: Spot = [x + (p.flip ? 11 : 28), y + 38]

      if (here > 0) {
        const textLines = p.lines
          .map((w, l) => (l === 1 || l > 3 ? '' : line(`M${x + 5} ${y + 9 + l * 6.5}h${n1(29 * w)}`, COLOR.dim, 1.4)))
          .join('')
        out += fade(
          here,
          rbox(x, y, PAGE.w, PAGE.h, 3, COLOR.bg, `stroke="${COLOR.dim}" stroke-opacity="0.7" stroke-width="0.95"`) +
            rbox(x + 4, y + 4, 18, 2.5, 1, COLOR.soft, 'fill-opacity="0.45"') +
            textLines +
            line(`M${x + 5} ${y + 15.5}h29`, COLOR.dim, 1.4) +
            line(`M${x + (p.flip ? 24 : 5)} ${y + 38}h10`, COLOR.dim, 1.4) +
            fade(found, rbox(x + (p.gene % 2 ? 7 : 15), y + 13.5, 14, 4, 1.5, COLOR.pink))
        )
      }

      const go = phaseInOut(time, p.start + 1.05, p.start + 1.85)
      const gone = phaseOut(time, p.start + 1.78, p.start + 2.0)
      const to: Spot = [COLUMNS.pubmed[0], rowY(p.drug)]
      if (found > 0 && gone < 1) {
        if (go < 0.08) {
          flying += fade(found * (1 - go / 0.08), chip(spot[0], spot[1], p.drug, 7.2))
        } else {
          // Exact de Casteljau subdivision of quadratic Bezier P0 -> P1 -> P2 at parameter go
          const p1x = (spot[0] + to[0]) / 2
          const p1y = (spot[1] + to[1]) / 2 - 28
          const q0x = mix(spot[0], p1x, go)
          const q0y = mix(spot[1], p1y, go)
          const q1x = mix(p1x, to[0], go)
          const q1y = mix(p1y, to[1], go)
          const fx = mix(q0x, q1x, go)
          const fy = mix(q0y, q1y, go)
          flying += fade(
            (1 - gone) * 0.92,
            line(`M${n1(spot[0])} ${n1(spot[1])}Q${n1(q0x)} ${n1(q0y)} ${n1(fx)} ${n1(fy)}`, COLOR.pink, 1.15, 'opacity="0.45"') +
              `<circle cx="${n1(fx)}" cy="${n1(fy)}" r="4.4" fill="${COLOR.bg}" stroke="${COLOR.pink}" stroke-width="1.5"/>`
          )
        }
      }
    }

    const note =
      rbox(14, NOTE_Y - 7.5, 12, 4.5, 1.5, COLOR.pink) +
      label(31, NOTE_Y, { en: 'Gene', ko: '유전자' }, { role: 'meta', color: COLOR.soft }) +
      `<circle cx="80" cy="${NOTE_Y - 3.5}" r="5.2" fill="${COLOR.bg}" stroke="${COLOR.ink}" stroke-width="1.15"/>` +
      label(90, NOTE_Y, { en: 'Drug in abstract', ko: '초록의 약' }, { role: 'meta', color: COLOR.soft }) +
      label(466, NOTE_Y, {
        en: 'Co-mention is not proof of efficacy',
        ko: '동시 언급이 효능 입증은 아님',
      }, { anchor: 'end', role: 'meta', color: COLOR.soft })

    return fade(shown, out + fade(ask, note)) + fade(shown, flying)
  }

  /** Act 3B: ClinicalTrials.gov registry verification per drug and cancer type. */
  const checked = (i: number) => TRIALS + 0.55 + 0.19 * i
  function registry(time: number): string {
    const shown = during(time, TRIALS, PERCENT)
    if (shown <= 0) return ''
    const midY = 154
    let out = link([NODE_X + 8, CANCER_Y], [CARD.x, midY], phaseOut(time, TRIALS + 0.1, TRIALS + 0.55), COLOR.ink, 1.4)
    drugs.forEach((d, i) => {
      out += link(
        [CARD.x + CARD.w, midY],
        [DRUG_X[0] - CHIP - 2, rowY(i)],
        phaseOut(time, checked(i) - 0.3, checked(i)),
        d.trial ? COLOR.ink : COLOR.dim,
        d.trial ? 1.25 : 0.9
      )
    })

    // ClinicalTrials.gov card with clean vector checklist motif
    out +=
      rbox(CARD.x, midY - 38, CARD.w, 76, 6, 'url(#idap-card-tint)', `stroke="${COLOR.soft}" stroke-opacity="0.65" stroke-width="1"`) +
      rbox(CARD.x + CARD.w / 2 - 9, midY - 29, 18, 18, 4, COLOR.ink, 'fill-opacity="0.10"') +
      line(`M${CARD.x + CARD.w / 2 - 4} ${midY - 20}l3 3l5.5 -6`, COLOR.pink, 1.6) +
      label(CARD.x + CARD.w / 2, midY + 4, { en: 'ClinicalTrials', ko: '등록 임상시험' }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
      label(CARD.x + CARD.w / 2, midY + 18, { en: 'This cancer', ko: '해당 암종 조회' }, { anchor: 'middle', color: COLOR.soft, role: 'meta' }) +
      fade(
        phaseOut(time, TRIALS + 0.5, TRIALS + 0.9),
        label(14, NOTE_Y, {
          en: 'Checks registered clinical trials matching each candidate and cancer type',
          ko: '후보 약마다 해당 암종의 등록 임상시험 여부 확인',
        }, { role: 'meta', color: COLOR.soft })
      )

    return fade(shown, out)
  }

  /** Acts 1B-5: Candidate table -> percentiles -> weighted stacked bars -> sorted ranks -> compact left panel. */
  function table(time: number): string {
    const wide = phaseInOut(time, PERCENT, PERCENT + 0.9)
    const toBars = phaseOut(time, PERCENT + 1.15, PERCENT + 2.15)
    const summed = phaseInOut(time, SUM - 0.15, SUM + 0.35)
    const compact = phaseInOut(time, COHORT, COHORT + 0.85)
    const ranked = phaseOut(time, SORT + 1.1, SORT + 1.65)

    const at = (pair: number[]) => mix(pair[0], pair[1], wide)
    const x = mix(at(DRUG_X), 44, compact)
    const chipR = mix(CHIP, 7.6, compact)
    const stackLeft = mix(STACK_WIDE.left, STACK_COMPACT.left, compact)
    const stackH = mix(STACK_WIDE.h, STACK_COMPACT.h, compact)
    const unit = mix(unitWide, unitCompact, compact)

    const y = drugs.map((_, i) => {
      const sortStart = SORT + 0.07 * place[i]
      const sortedY = mix(rowY(i), rowY(place[i]), phaseInOut(time, sortStart, sortStart + 1.0))
      return mix(sortedY, compactY(place[i]), compact)
    })

    let out = ''

    // Left panel card frame in Act 5
    out += fade(
      compact,
      label(14, 22, { en: 'Ranked candidates', ko: '후보 약 순위' }, { color: COLOR.ink, role: 'head' }) +
        label(14, 37, { en: '1 tumor example (drugs A-H)', ko: '환자 1명 예시 (후보 A-H)' }, { role: 'meta', color: COLOR.soft }) +
        rbox(14, 48, 186, 218, 6, 'url(#idap-card-tint)', `stroke="${COLOR.faint}" stroke-width="0.95"`)
    )

    // Table column headers (Acts 1B-4A, fading out when stacked bars begin)
    const heads: Array<[number, Bilingual, number]> = [
      [at(DRUG_X), { en: 'Drugs', ko: '후보 약' }, ONCOKB + 2.0],
      [at(COLUMNS.oncokb), { en: 'OncoKB', ko: 'OncoKB' }, ONCOKB + 0.15],
      [at(COLUMNS.graph), { en: 'Graph', ko: '그래프' }, GRAPH + 0.15],
      [at(COLUMNS.pubmed), { en: 'PubMed', ko: 'PubMed' }, PUBMED + 0.15],
      [at(COLUMNS.trial), { en: 'Trials', ko: '임상시험' }, TRIALS + 0.15],
    ]
    out += fade(
      1 - summed,
      heads
        .map(([hx, text, from]) =>
          fade(
            phaseOut(time, from, from + 0.4),
            label(hx, 26, text, { anchor: 'middle', color: COLOR.ink, role: 'meta', extra: 'style="font-size:11px;font-weight:600"' })
          )
        )
        .join('') +
        fade(phaseOut(time, ONCOKB + 0.2, ONCOKB + 0.6), line(`M${n1(mix(216, 14, wide))} 38H466`, COLOR.faint, 0.9))
    )

    // Percentile 0% / 100% scale ticks under the 3 numeric columns during Act 4A
    const pctTicks = toBars * (1 - summed)
    if (pctTicks > 0) {
      let ticksMarkup = ''
      ;[COLUMNS.oncokb[1], COLUMNS.graph[1], COLUMNS.pubmed[1]].forEach((cx) => {
        const lx = cx - CELL / 2
        const rx = cx + CELL / 2
        ticksMarkup +=
          label(lx, 47, '0%', { color: COLOR.dim, extra: `style="${MONO};font-size:8.5px"` }) +
          label(rx, 47, '100%', { anchor: 'end', color: COLOR.dim, extra: `style="${MONO};font-size:8.5px"` })
      })
      out += fade(
        pctTicks,
        ticksMarkup +
          label(14, NOTE_Y, {
            en: 'Within-patient percentiles align scores from incompatible scales',
            ko: '서로 다른 단위의 점수를 환자 안에서의 백분위로 통일',
          }, { role: 'meta', color: COLOR.soft })
      )
    }

    // Full-width weighted sum header & legend (Act 4B-4C, fading out as compact mode engages)
    const wideSumUI = summed * (1 - compact)
    if (wideSumUI > 0) {
      const sw = (kx: number, color: string, text: Bilingual, from: number, open = false) =>
        fade(
          phaseOut(time, from, from + 0.4),
          rbox(kx, 30.5, 8.5, 8.5, 2, open ? COLOR.bg : color, open ? `stroke="${color}" stroke-width="1.2"` : '') +
            label(kx + 12.5, 38.2, text, { role: 'meta', color: COLOR.soft })
        )
      out += fade(
        wideSumUI,
        label(14, 21, { en: 'Weighted composite score', ko: '가중 통합 점수' }, { color: COLOR.ink, role: 'head' }) +
          label(466, 21, {
            en: '0.50G + 0.40P + 0.10O + bonuses',
            ko: '0.50G + 0.40P + 0.10O + 가점',
          }, { anchor: 'end', color: COLOR.soft, extra: `style="${MONO};font-size:9.5px"` }) +
          sw(14, COLOR.dim, { en: 'OncoKB', ko: 'OncoKB' }, SUM + 0.15) +
          sw(88, COLOR.ink, { en: 'Graph', ko: '그래프' }, SUM + 0.65) +
          sw(158, COLOR.soft, { en: 'PubMed', ko: 'PubMed' }, SUM + 1.15) +
          sw(238, COLOR.pink, { en: '2+ sources (+0.20)', ko: '2곳 이상 (+0.20)' }, SUM + 1.85) +
          sw(378, COLOR.ink, { en: 'Trial (+0.05)', ko: '임상 (+0.05)' }, SUM + 2.45, true) +
          line('M14 45H466', COLOR.faint, 0.85)
      )
    }

    // Drug rows A-H
    drugs.forEach((d, i) => {
      const cy = y[i]
      const seen = phaseOut(time, enters[i], enters[i] + 0.38)
      if (seen <= 0) return

      const arrived = pages.filter((p) => p.drug === i)
      const counted = Math.round((d.pubmed * arrived.filter((p) => time >= arrival(p)).length) / Math.max(1, arrived.length))
      const isTop1 = place[i] === 0 && ranked > 0.35

      let row = ''
      // Subtle top-1 highlight band after sorting
      if (place[i] === 0 && ranked > 0) {
        const bx = mix(10, 18, compact)
        const bw = mix(460, 178, compact)
        const bh = mix(22, 18, compact)
        row += fade(ranked, rbox(bx, cy - bh / 2, bw, bh, 4, COLOR.pink, 'fill-opacity="0.08"'))
      }

      row += chip(x, cy, i, chipR, COLOR.ink, isTop1)

      // Raw values (Acts 1B-3B, fading as percentile bars appear)
      const rawFade = 1 - toBars
      if (rawFade > 0) {
        const cells: Array<[number, number, number[]]> = [
          [d.oncokb, ONCOKB + 2.6, COLUMNS.oncokb],
          [d.graph, GRAPH + 1.2 + 0.32 * i, COLUMNS.graph],
          [d.pubmed ? counted : 0, d.pubmed ? Math.min(...arrived.map(arrival)) : TRIALS - 0.8, COLUMNS.pubmed],
        ]
        cells.forEach(([value, from, column]) => {
          const isBestGraph = column === COLUMNS.graph && value >= 20 && time >= BEST && time < PUBMED
          row += fade(
            phaseOut(time, from, from + 0.3) * rawFade,
            label(at(column), cy + 4, value ? String(value) : '–', {
              anchor: 'middle',
              color: isBestGraph ? COLOR.pink : value ? COLOR.ink : COLOR.dim,
              extra: `style="${MONO};font-size:11px;font-weight:${value ? 600 : 400}"`,
            })
          )
        })
      }

      // Trial checkmark / dash (Acts 3B-4A)
      const tx = at(COLUMNS.trial)
      row += fade(
        phaseOut(time, checked(i), checked(i) + 0.3) * (1 - summed),
        d.trial
          ? line(`M${n1(tx - 5)} ${n1(cy)}l3.8 3.8l6.8 -7.6`, COLOR.ink, 1.7)
          : label(tx, cy + 4, '–', { anchor: 'middle', color: COLOR.dim })
      )

      // Percentile bars morphing smoothly into stacked weighted composite bars
      if (toBars > 0) {
        let left = stackLeft
        const bars: Array<[number, number[], number, string, number]> = [
          [percent.oncokb[i], COLUMNS.oncokb, parts[i].oncokb, COLOR.dim, 0],
          [percent.graph[i], COLUMNS.graph, parts[i].graph, COLOR.ink, 0.5],
          [percent.pubmed[i], COLUMNS.pubmed, parts[i].pubmed, COLOR.soft, 1.0],
        ]
        const trackOp = 0.45 * toBars * (1 - summed)
        for (const [share, column, part, color, wait] of bars) {
          const go = phaseInOut(time, SUM + wait, SUM + wait + 0.85)
          const startX = column[1] - CELL / 2
          const bh = mix(9.5, stackH, go)
          if (trackOp > 0) row += rbox(startX, cy - 4.75, CELL, 9.5, 2.2, COLOR.faint, `fill-opacity="${trackOp.toFixed(2)}"`)
          if (share > 0) {
            const bx = mix(startX, left, go)
            const bw = mix(CELL * share * toBars, part * unit, go)
            if (bw > 0.3) row += rbox(bx, cy - bh / 2, bw, bh, 1.8, color)
          }
          left += part * unit
        }

        const more = phaseOut(time, SUM + 1.85, SUM + 2.45)
        const last = phaseOut(time, SUM + 2.45, SUM + 2.95)
        if (more > 0 && parts[i].overlap > 0) {
          row += rbox(left, cy - stackH / 2, parts[i].overlap * unit * more, stackH, 1.8, COLOR.pink)
        }
        left += parts[i].overlap * unit
        if (last > 0 && d.trial) {
          const tw = Math.max(2, parts[i].trial * unit * last - 1.2 * last)
          row += rbox(
            left + 0.6,
            cy - stackH / 2 + 0.6,
            tw,
            stackH - 1.2,
            1.6,
            COLOR.bg,
            `stroke="${COLOR.ink}" stroke-width="1.1"`
          )
        }

        // Numeric composite score readout at right end of each bar
        const scoreIn = phaseOut(time, SUM + 2.75, SUM + 3.25)
        row += fade(
          scoreIn,
          label(mix(464, 194, compact), cy + 3.5, total[i].toFixed(2), {
            anchor: 'end',
            color: isTop1 ? COLOR.pink : COLOR.soft,
            extra: `style="${MONO};font-size:${n1(mix(10.5, 9.2, compact))}px;font-weight:${isTop1 ? 700 : 500}"`,
          })
        )
      }

      out += fade(seen, row)
    })

    // Rank numbers 1-8 (appearing after sort, sliding cleanly into compact left panel)
    out += fade(
      ranked,
      range(DRUGS)
        .map((k) =>
          label(mix(18, 25, compact), mix(rowY(k), compactY(k), compact) + 3.8, String(k + 1), {
            anchor: 'middle',
            color: k === 0 ? COLOR.pink : COLOR.soft,
            extra: `style="${MONO};font-size:${n1(mix(11, 9.8, compact))}px;font-weight:${k === 0 ? 700 : 500}"`,
          })
        )
        .join('')
    )

    // Full-width ranked footer note (Act 4C only, before Act 5 takes over the footer)
    out += fade(
      ranked * (1 - compact),
      label(14, NOTE_Y, {
        en: 'Ranking guides expert review; a high rank does not prove drug efficacy',
        ko: '전문가 우선 검토용 순위이며 순위가 높아도 효능 입증은 아님',
      }, { role: 'meta', color: COLOR.ink })
    )

    // Compact 2-row micro-legend at bottom of Left Panel in Act 5
    const miniSw = (kx: number, ky: number, color: string, text: Bilingual, open = false) =>
      rbox(kx, ky - 6.8, 7, 7, 1.5, open ? COLOR.bg : color, open ? `stroke="${color}" stroke-width="1.1"` : '') +
      label(kx + 10, ky, text, { color: COLOR.soft, extra: 'style="font-size:9px"' })

    out += fade(
      compact,
      line('M22 232H192', COLOR.faint, 0.85) +
        miniSw(22, 245, COLOR.dim, { en: 'OncoKB', ko: 'OncoKB' }) +
        miniSw(80, 245, COLOR.ink, { en: 'Graph', ko: '그래프' }) +
        miniSw(134, 245, COLOR.soft, { en: 'PubMed', ko: 'PubMed' }) +
        miniSw(22, 258, COLOR.pink, { en: '2+ sources', ko: '2곳 이상' }) +
        miniSw(106, 258, COLOR.ink, { en: 'Trial', ko: '임상시험' }, true)
    )

    return out
  }

  /** Act 5: 50-patient multi-cancer validation, CIViC benchmark, weight sensitivity, and clinical limits. */
  function validation(time: number): string {
    const shown = phaseOut(time, COHORT + 0.35, COHORT + 0.95)
    if (shown <= 0) return ''

    const waffleIn = phaseOut(time, COHORT + 0.65, COHORT + 1.85)
    const consensusIn = phaseOut(time, COHORT + 2.25, COHORT + 2.95)
    const civicIn = phaseOut(time, CIVIC, CIVIC + 0.75)
    const civicBar = phaseInOut(time, CIVIC + 0.35, CIVIC + 1.35)
    const sensIn = phaseOut(time, SENS, SENS + 0.75)
    const sensBar = phaseInOut(time, SENS + 0.35, SENS + 1.35)
    const footerIn = phaseOut(time, SENS + 1.0, SENS + 1.65)

    const rx = 210
    const rw = 256
    const inL = rx + 10
    const inR = rx + rw - 10
    const barW = inR - inL // 236

    let out =
      label(rx, 22, { en: '50-patient validation', ko: '환자 50명 검증 결과' }, { color: COLOR.ink, role: 'head' }) +
      label(rx + rw, 22, { en: '5 cancer types', ko: '5개 암종' }, { anchor: 'end', role: 'meta', color: COLOR.pink }) +
      label(rx, 37, {
        en: 'Breast, colon, GBM, lung, pancreas',
        ko: '유방암, 대장암, 교모세포종, 폐암, 췌장암',
      }, { role: 'meta', color: COLOR.soft })

    // Card 1: 50-patient coverage (26/50 OncoKB-empty -> IDAP median 87) + multi-source top-1 (24/50)
    let dotsMarkup = ''
    for (let idx = 0; idx < 50; idx++) {
      const col = idx % 10
      const row = Math.floor(idx / 10)
      const cx = inL + 4 + col * 8.4
      const cy = 68 + row * 7.8
      const dOp = phaseOut(time, COHORT + 0.55 + idx * 0.022, COHORT + 0.9 + idx * 0.022)
      const noOnco = idx < 26
      dotsMarkup += `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="2.6" fill="${noOnco ? COLOR.pink : COLOR.soft}" fill-opacity="${((noOnco ? 0.95 : 0.35) * dOp).toFixed(2)}"/>`
    }

    const consW = 66
    const consFill = consW * (24 / 50) * consensusIn

    out +=
      rbox(rx, 48, rw, 84, 6, 'url(#idap-card-tint)', `stroke="${COLOR.faint}" stroke-width="0.95"`) +
      label(inL, 59, { en: '50 tumors', ko: '종양 50예' }, { color: COLOR.soft, extra: 'style="font-size:9px"' }) +
      dotsMarkup +
      fade(
        waffleIn,
        label(315, 67, '26/50', { color: COLOR.pink, extra: `style="${MONO};font-size:13px;font-weight:700"` }) +
          label(362, 67, { en: 'no OncoKB hit', ko: 'OncoKB 0건' }, { color: COLOR.ink, extra: 'style="font-size:10px;font-weight:500"' }) +
          label(315, 82, {
            en: `IDAP median: <tspan fill="${COLOR.ink}" font-weight="700">87 drugs</tspan>`,
            ko: `IDAP 중앙값: <tspan fill="${COLOR.ink}" font-weight="700">후보 87개</tspan>`,
          }, { role: 'meta', color: COLOR.soft }) +
          label(315, 96, { en: 'Fills rare-variant gap', ko: '희귀 변이 공백 보완' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' })
      ) +
      line(`M${inL} 106H${inR}`, COLOR.faint, 0.85) +
      fade(
        consensusIn,
        label(inL, 122, { en: 'Top-1 with 2+ sources', ko: '1위 중 2곳 이상 근거' }, { role: 'meta', color: COLOR.soft }) +
          rbox(342, 115, consW, 7, 2.2, COLOR.faint, 'fill-opacity="0.45"') +
          (consFill > 0.3 ? rbox(342, 115, consFill, 7, 2.2, COLOR.pink) : '') +
          label(inR, 122, '24/50', { anchor: 'end', color: COLOR.pink, extra: `style="${MONO};font-size:10px;font-weight:700"` })
      )

    // Card 2: CIViC external expert benchmark (n = 41: 28 in list, 13 in top 10)
    const civicListW = barW * (28 / 41) * civicBar
    const civicTop10W = barW * (13 / 41) * civicBar

    out += fade(
      civicIn,
      rbox(rx, 139, rw, 59, 6, 'url(#idap-card-tint)', `stroke="${COLOR.faint}" stroke-width="0.95"`) +
        label(inL, 154, { en: 'CIViC benchmark', ko: 'CIViC 전문가 DB 대조' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
        label(inR, 154, { en: '41 evaluable', ko: '비교 가능 41명' }, { anchor: 'end', color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
        rbox(inL, 162, barW, 11, 3, COLOR.faint, 'fill-opacity="0.45"') +
        (civicListW > 0.3 ? rbox(inL, 162, civicListW, 11, 3, COLOR.soft, 'fill-opacity="0.72"') : '') +
        (civicTop10W > 0.3 ? rbox(inL, 162, civicTop10W, 11, 3, COLOR.pink) : '') +
        (civicTop10W > 4 ? line(`M${n1(inL + civicTop10W)} 162V173`, COLOR.bg, 1.4) : '') +
        `<circle cx="${inL + 3.5}" cy="185.5" r="2.8" fill="${COLOR.pink}"/>` +
        label(inL + 10, 189, { en: 'Top 10: 13/41 (32%)', ko: '10위 내 13/41 (32%)' }, { color: COLOR.ink, extra: 'style="font-size:9.5px;font-weight:500"' }) +
        `<circle cx="344" cy="185.5" r="2.8" fill="${COLOR.soft}"/>` +
        label(351, 189, { en: 'In list: 28/41 (68%)', ko: '목록 포함 28/41 (68%)' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' })
    )

    // Card 3: Weight sensitivity (n = 50: 33/50 top-1 shifts on reweighting)
    const shiftW = barW * (33 / 50) * sensBar
    const keepW = Math.max(0, barW - shiftW - 2)

    out += fade(
      sensIn,
      rbox(rx, 205, rw, 61, 6, 'url(#idap-card-tint)', `stroke="${COLOR.faint}" stroke-width="0.95"`) +
        label(inL, 220, { en: 'Weight sensitivity', ko: '가중치 민감도' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
        label(inR, 220, { en: 'Weights varied', ko: '점수 비중 변경' }, { anchor: 'end', color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
        rbox(inL, 228, barW, 11, 3, COLOR.faint, 'fill-opacity="0.45"') +
        (shiftW > 0.3 ? rbox(inL, 228, shiftW, 11, 3, COLOR.pink) : '') +
        (sensBar > 0.1 && keepW > 2 ? rbox(inL + shiftW + 2, 228, keepW, 11, 2.5, COLOR.soft, 'fill-opacity="0.30"') : '') +
        `<circle cx="${inL + 3.5}" cy="252.5" r="2.8" fill="${COLOR.pink}"/>` +
        label(inL + 10, 256, { en: 'Top-1 changed: 33/50 (66%)', ko: '1위 변동: 33/50명 (66%)' }, { color: COLOR.ink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
        label(inR, 256, { en: '17 stable', ko: '17명 유지' }, { anchor: 'end', color: COLOR.soft, extra: 'style="font-size:9.5px"' })
    )

    // Bottom clinical interpretation boundary (persists cleanly on final Infinity frame)
    out += fade(
      footerIn,
      `<rect x="14" y="274" width="452" height="1" fill="url(#idap-rail-fade)"/>` +
        label(14, 290, {
          en: 'Aids expert review; does not decide treatment or prove efficacy',
          ko: '전문가 검토용 순위이며 치료 결정이나 효능 입증 아님',
        }, { role: 'meta', color: COLOR.ink }) +
        label(466, 290, 'Ryu et al. 2026', { anchor: 'end', role: 'meta', color: COLOR.soft })
    )

    return fade(shown, out)
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) => {
      const t = clamp(time, 0, END)
      return (
        (includeDefs ? `<defs>${DEFS}</defs>` : '') +
        nodes(t) +
        curatedList(t) +
        graphLinks(t) +
        registry(t) +
        table(t) +
        abstracts(t) +
        validation(t)
      )
    },
    caption(time) {
      if (time < ONCOKB) return { en: 'One patient’s cancer type and altered tumor genes', ko: '환자 한 명의 암 종류와 종양 변이 유전자 입력' }
      if (time < GRAPH) return { en: 'OncoKB: expert variant-drug links, sparse for rare variants', ko: 'OncoKB: 전문가 기록은 정밀하나 희귀 변이는 드묾' }
      if (time < BEST) return { en: 'Knowledge graph links altered genes, drugs, and diseases', ko: '지식 그래프: 변이 유전자와 질환에 연결된 약 탐색' }
      if (time < PUBMED) return { en: 'Top graph score: altered gene target + other-disease drug', ko: '변이 유전자 표적과 타 질환 허가 약에 최고 점수 부여' }
      if (time < TRIALS) return { en: 'PubMed: counting gene and drug co-mentions in abstracts', ko: 'PubMed: 초록에 유전자와 약이 함께 나온 횟수 집계' }
      if (time < PERCENT) return { en: 'ClinicalTrials.gov: checking registered cancer trials', ko: 'ClinicalTrials.gov: 해당 암 등록 임상시험 확인' }
      if (time < SUM) return { en: 'Different score scales converted to patient percentiles', ko: '단위가 다른 점수를 환자 내 백분위(0~100%)로 변환' }
      if (time < SORT) return { en: 'Weighted sum with OncoKB, multi-source, and trial bonuses', ko: '가중 합산에 OncoKB, 중복 근거, 임상시험 가점 부여' }
      if (time < COHORT) return { en: 'Candidates ranked per patient for expert prioritization', ko: '전문가가 먼저 검토할 환자별 후보 약 순위 완성' }
      if (time < CIVIC) return { en: '50 patients: 26 had no OncoKB drug; IDAP median 87', ko: '50명 중 OncoKB 0건 26명, IDAP 중앙값 87개' }
      if (time < SENS) return { en: 'CIViC benchmark (n = 41): 28 in list, 13 in top 10', ko: 'CIViC 대조(41명): 목록 포함 28명, 10위 내 13명' }
      return { en: 'Top drug shifts in 33/50 on reweighting; aids review only', ko: '비중 변경 시 33/50명 1위 변동, 전문가 검토 참고용' }
    },
  }
}
