/**
 * Dual retrieval-augmented prediction of drug-induced liver injury, after Hepa-RAFT (Choi and An, 2026).
 *
 * 1. Clinical context & reference library: drug-induced liver injury (DILI) drives >50% of US acute
 *    liver failure cases and is the leading cause among 462 withdrawn medicines. Hepa-RAFT indexes
 *    165 reference drugs (118 DILI-linked, 71.5%) with measured 5,000-gene hepatocyte responses.
 * 2. Structure-to-expression prediction: a new candidate's chemical structure enters a virtual
 *    hepatocyte model trained on measured liver-cell responses to predict 5,000-gene activity.
 * 3. First retrieval & residual error correction (k = 7): Pearson correlation between predicted
 *    profiles selects 7 reference drugs; their similarity-weighted residual errors (measured minus
 *    predicted) are added to the new drug's prediction. On held-out drugs, top-20 gene correlation
 *    improves from r = 0.48 to r = 0.63.
 * 4. Second retrieval & multi-modal DILI vote (k = 10): averaging four similarity channels
 *    (chemical structure Tanimoto, predicted response Pearson, uptake/clearance cosine, target
 *    protein Jaccard) selects 10 neighbors whose similarity-weighted vote sets the liver injury score.
 * 5. External validation & clinical scope: on unseen drugs outside the 165 references, Hepa-RAFT
 *    reaches 71% (893 drugs) and 64% (1,077 drugs) pairwise ranking accuracy vs 60% and 61% for a
 *    structure-only AI trained on the same 165 drugs (50% random). Covers intrinsic hepatocyte
 *    injury only, not immune-mediated injury; experimental and clinical safety testing stay required.
 */
import {
  COLOR, HALO, area, arrow, box, clamp, label, line, mean, mix, n1, normal, phase, phaseInOut, phaseOut, placeMotif,
  range, shuffle, type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_HEPATOCYTE, MOTIF_LIVER, MOTIF_SMALL_MOL } from './motifs/cells'

const MONO = 'font-family:var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)'

const DEFS =
  MOTIF_LIVER +
  MOTIF_SMALL_MOL +
  MOTIF_HEPATOCYTE +
  `<radialGradient id="heparaft-disc-glow" cx="50%" cy="50%" r="50%">` +
  `<stop offset="0%" stop-color="${COLOR.faint}" stop-opacity="0.34"/>` +
  `<stop offset="72%" stop-color="${COLOR.faint}" stop-opacity="0.10"/>` +
  `<stop offset="100%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `</radialGradient>`

type Point = [number, number]

const DRUGS = 165
const LINKED = 118
const GENES = 26
const MECHANISMS = 9
const HIDDEN = 5
const FOR_CORRECTION = 7
const FOR_VOTE = 10
/** Candidates for the new drug; the first whose picture is easy to read is used. */
const TRIALS = 28

/** Spatial geometry on 480 x 300 viewBox. */
const DISC = { x: 120, y: 162, r: 95, dot: 2.65 }
const PANEL = { left: 248, right: 466, inL: 258, inR: 456 }
const GENE = (PANEL.inR - PANEL.inL + 2) / GENES
const TOP = { base: 68, high: 21 }
const FIRST = { base: 216, high: 28 }
const ROW = { top: 146, step: 20.5, high: 8.8 }
const EVIDENCE = { top: 140, step: 15, left: 374, right: 456, h: 6.5 }
const VOTE = { y: 239, h: 12 }

/** Timeline in seconds (40.5s total = 1.62x of original 25s). */
const NEW = 5.6
const SEARCH = 11.2
const ERRORS = 15.0
const FIX = 17.2
const ACC = 18.8
const SECOND = 23.0
const VOTING = 26.8
const BENCH = 31.6
const CAVEAT = 36.2
const END = 40.5

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

function pearson(a: number[], b: number[]): number {
  const ma = mean(a)
  const mb = mean(b)
  let [ab, aa, bb] = [0, 0, 0]
  a.forEach((v, i) => {
    ab += (v - ma) * (b[i] - mb)
    aa += (v - ma) ** 2
    bb += (b[i] - mb) ** 2
  })
  return ab / Math.sqrt(aa * bb)
}

/** Shared bits over all bits set: Tanimoto / Jaccard index. */
const overlap = (a: number[], b: number[]) =>
  a.filter((v, i) => v && b[i]).length / Math.max(1, a.filter((v, i) => v || b[i]).length)

const cosine = (a: number[], b: number[]) =>
  a.reduce((s, v, i) => s + v * b[i], 0) /
  Math.sqrt(a.reduce((s, v) => s + v * v, 0) * b.reduce((s, v) => s + v * v, 0))

function simulate(random: Random) {
  const vector = (n: number, sd = 1) => range(n).map(() => sd * normal(random))
  const total = DRUGS + TRIALS
  const mechanism = range(total).map(() => Math.floor(random() * MECHANISMS))
  const centre = range(MECHANISMS).map(() => vector(HIDDEN, 1.1))
  const hidden = mechanism.map((m) => centre[m].map((v) => v + 0.35 * normal(random)))
  // True hepatocyte response includes a non-linear component that a linear predictor misses.
  const straight = range(GENES).map(() => vector(HIDDEN, 0.5))
  const bent = range(GENES).map(() => vector(HIDDEN, 1.1))
  const truth = hidden.map((h) =>
    range(GENES).map((g) => {
      const a = h.reduce((s, v, k) => s + v * straight[g][k], 0)
      const b = Math.sin(1.6 * h.reduce((s, v, k) => s + v * bent[g][k], 0))
      return a + 1.8 * b + 0.15 * normal(random)
    })
  )

  // Fit the linear predictor to the 165 reference drugs.
  const input = hidden.map((h) => [1, ...h.map((v) => v + 0.15 * normal(random))])
  const known = input.slice(0, DRUGS)
  const inputs = range(HIDDEN + 1)
  const square = inputs.map((j) => inputs.map((k) => mean(known.map((x) => x[j] * x[k]))))
  const weights = range(GENES).map((g) => {
    const goal = inputs.map((k) => mean(known.map((x, i) => x[k] * truth[i][g])))
    let w = inputs.map(() => 0)
    for (let step = 0; step < 60; step++)
      w = w.map((v, j) => v - 0.3 * (square[j].reduce((s, a, k) => s + a * w[k], 0) - goal[j]))
    return w
  })
  const predicted = input.map((x) => weights.map((w) => x.reduce((s, v, k) => s + v * w[k], 0)))

  // Multi-modal evidence channels (structure, raw response, ADME properties, protein targets).
  const baseline = vector(GENES, 1)
  const raw = predicted.map((p) => p.map((v, g) => v + baseline[g]))
  const bits = (n: number, share: number, change: number) => {
    const typical = range(MECHANISMS).map(() => range(n).map(() => (random() < share ? 1 : 0)))
    return mechanism.map((m) => typical[m].map((v) => (random() < change ? (random() < share ? 1 : 0) : v)))
  }
  const structure = bits(40, 0.4, 0.5)
  const targets = bits(12, 0.3, 0.35)
  const typical = range(MECHANISMS).map(() => vector(8, 0.7))
  const property = mechanism.map((m) => typical[m].map((v) => 0.5 + v + 0.6 * normal(random)))

  // Known DILI labels: 118 of 165 reference drugs (71.5%) linked to liver injury.
  const lean = vector(MECHANISMS, 0.7)
  const liability = mechanism.map((m, i) => lean[m] + 0.5 * property[i][0] + 0.7 * normal(random))
  const order = range(DRUGS).sort((a, b) => liability[b] - liability[a])
  const linked = range(DRUGS).map(() => false)
  order.slice(0, LINKED).forEach((i) => (linked[i] = true))

  const attempt = (q: number) => {
    const byResponse = range(DRUGS).map((i) => pearson(predicted[q], predicted[i]))
    const channels = range(DRUGS).map((i) => [
      overlap(structure[q], structure[i]),
      Math.max(0, pearson(raw[q], raw[i])),
      Math.max(0, cosine(property[q], property[i])),
      overlap(targets[q], targets[i]),
    ])
    const byAll = channels.map(mean)
    const rank = (s: number[]) => range(DRUGS).sort((a, b) => s[b] - s[a])
    const ranks = [rank(byResponse), rank(byAll)]
    const share = (list: number[], s: number[]) => {
      const sum = list.reduce((v, i) => v + Math.max(0.01, s[i]), 0)
      return list.map((i) => Math.max(0.01, s[i]) / sum)
    }
    const helpers = ranks[0].slice(0, FOR_CORRECTION)
    const voters = ranks[1].slice(0, FOR_VOTE)
    const helperShare = share(helpers, byResponse)
    const voterShare = share(voters, byAll)
    const corrected = predicted[q].map(
      (v, g) => v + helpers.reduce((s, i, k) => s + helperShare[k] * (truth[i][g] - predicted[i][g]), 0)
    )
    const score = voters.reduce((s, i, k) => s + (linked[i] ? voterShare[k] : 0), 0)
    const before = pearson(predicted[q], truth[q])
    const after = pearson(corrected, truth[q])
    const both = voters.filter((i) => helpers.includes(i)).length
    const clear =
      before > 0.35 &&
      before < 0.72 &&
      after > before + 0.1 &&
      score > 0.62 &&
      score < 0.86 &&
      both < 6 &&
      voters.filter((i) => !linked[i]).length >= 2
    return { q, ranks, helpers, voters, helperShare, voterShare, corrected, score, channels: channels[voters[0]], clear }
  }
  let trial = attempt(DRUGS)
  for (let t = 1; t < TRIALS && !trial.clear; t++) trial = attempt(DRUGS + t)
  return { truth, predicted, linked, trial }
}

export function create(random: Random): Scene {
  let sim = simulate(random)
  for (let i = 0; i < 40 && !sim.trial.clear; i++) sim = simulate(random)
  const { truth, predicted, linked } = sim
  const { q, ranks, helpers, voters, helperShare, voterShare, corrected, score, channels } = sim.trial

  // Phyllotaxis slots in the 165-drug manifold, from center outwards.
  const places = range(DRUGS).map((i): Point => {
    const r = DISC.r * Math.sqrt((i + 3.4) / (DRUGS + 3.2))
    const angle = i * 2.39996 + 0.45
    return [DISC.x + r * Math.cos(angle), DISC.y + r * Math.sin(angle)]
  })
  const turn = ([x, y]: Point) => Math.atan2(y - DISC.y, x - DISC.x)

  /** Places every drug in its rank band while preserving angular continuity. */
  const arrange = (rank: number[], bands: number[], from: Point[]) => {
    const out = range(DRUGS).map((): Point => [0, 0])
    let start = 0
    for (const end of [...bands, DRUGS]) {
      const drugs = rank.slice(start, end).sort((a, b) => turn(from[a]) - turn(from[b]))
      const slots = places.slice(start, end).sort((a, b) => turn(a) - turn(b))
      drugs.forEach((d, i) => (out[d] = slots[i]))
      start = end
    }
    return out
  }
  const mixed = shuffle(places, random)
  const near = arrange(ranks[0], [FOR_CORRECTION, 22, 46, 76, 112], mixed)
  const alike = arrange(ranks[1], [FOR_VOTE, 26, 50, 80, 116], near)

  // Pick a clearly placed DILI-linked example drug near the right edge of the disc for Act 1.
  const example = range(DRUGS)
    .filter((i) => linked[i])
    .reduce((a, b) =>
      mixed[b][0] - Math.abs(mixed[b][1] - 150) > mixed[a][0] - Math.abs(mixed[a][1] - 150) ? b : a
    )

  const largest = (rows: number[][]) => Math.max(...rows.flat().map(Math.abs))
  const topScale = 1 / largest([predicted[q], corrected])
  const inRows = helpers.flatMap((i) => [...truth[i], ...predicted[i]].map(Math.abs)).sort((a, b) => a - b)
  const rowScale = 1 / inRows[Math.floor(0.93 * inRows.length)]
  const cut = (v: number[]) => v.map((x) => clamp(x, -1, 1))
  const exampleScale = 1 / largest([truth[example]])
  const scatterScale = 1 / largest([truth[q], predicted[q], corrected])

  /** One vertical bar per gene, up or down from baseline y. */
  const bars = (values: number[], base: number, high: number, w: number) =>
    values
      .map((v, g) => {
        const h = high * v
        return box(PANEL.inL + g * GENE + (GENE - 2 - w) / 2, h > 0 ? base - h : base, w, Math.max(0.3, Math.abs(h)))
      })
      .join('')

  const WIDE = GENE - 2
  const THIN = 2.8
  const scaled = (v: number[], k: number) => v.map((x) => x * k)
  const rule = (y: number) => line(`M${PANEL.inL} ${n1(y)}H${PANEL.inR}`, COLOR.faint, 0.85)

  /** Proportional 10-drug weighted vote strip (reused in Act 5 and Act 6 summary). */
  function voteBar(x0: number, y: number, w: number, h: number, growAt: (n: number) => number): string {
    const inOrder = [...range(FOR_VOTE)].sort((a, b) => Number(linked[voters[b]]) - Number(linked[voters[a]]))
    let x = x0
    let yes = ''
    let no = ''
    inOrder.forEach((k, n) => {
      const grown = growAt(n)
      const segW = w * voterShare[k]
      if (grown > 0) {
        const d = box(x, y, Math.max(0.4, (segW - 1.3) * grown), h)
        if (linked[voters[k]]) yes += d
        else no += d
      }
      x += segW
    })
    return (
      rbox(x0, y, w, h, 2.5, COLOR.faint, 'fill-opacity="0.42"') +
      area(yes, COLOR.pink) +
      area(no, COLOR.ink)
    )
  }

  /** Left manifold (Acts 1–5): 165 reference drugs, dual retrievals, and DILI neighbor reveal. */
  function disc(time: number): string {
    const shown = 1 - phaseInOut(time, BENCH - 0.4, BENCH + 0.15)
    if (shown <= 0) return ''

    const introLabels = phaseOut(time, 0.4, 1.0) * (1 - phaseOut(time, NEW - 0.4, NEW + 0.1))
    const inside = phaseOut(time, NEW + 2.6, NEW + 3.3)
    const pulse = phaseOut(time, NEW + 2.8, NEW + 4.0)
    const first = phaseInOut(time, SEARCH + 0.5, SEARCH + 2.0)
    const second = phaseInOut(time, SECOND + 1.1, SECOND + 2.6)

    const at = range(DRUGS).map((i): Point => {
      const a: Point = [mix(mixed[i][0], near[i][0], first), mix(mixed[i][1], near[i][1], first)]
      return [mix(a[0], alike[i][0], second), mix(a[1], alike[i][1], second)]
    })

    const found1 = phaseOut(time, SEARCH + 2.1, SEARCH + 2.7) * (1 - phaseOut(time, SECOND + 0.1, SECOND + 0.6))
    const chosen2 = phaseOut(time, SECOND + 2.7, SECOND + 3.3)
    const known = phaseOut(time, VOTING, VOTING + 0.6)

    const circles = (list: number[], r: number, color: string, op = 1) => {
      const opAttr = op < 1 ? ` fill-opacity="${op.toFixed(2)}"` : ''
      return list
        .map((i) => `<circle cx="${n1(at[i][0])}" cy="${n1(at[i][1])}" r="${n1(r)}" fill="${color}"${opAttr}/>`)
        .join('')
    }
    const links = (list: number[], share: number[], stroke: string) =>
      list
        .map((i, k) =>
          line(
            `M${DISC.x} ${DISC.y}L${n1(at[i][0])} ${n1(at[i][1])}`,
            stroke,
            0.7 + 8.5 * (share[k] - 0.45 / list.length)
          )
        )
        .join('')

    // Subtle manifold instrument dial
    let out =
      `<circle cx="${DISC.x}" cy="${DISC.y}" r="${DISC.r + 7}" fill="url(#heparaft-disc-glow)"/>` +
      `<circle cx="${DISC.x}" cy="${DISC.y}" r="${DISC.r + 5}" fill="none" stroke="${COLOR.faint}" stroke-width="0.75" opacity="0.55"/>` +
      line(`M${DISC.x - DISC.r - 3} ${DISC.y}H${DISC.x + DISC.r + 3}`, COLOR.faint, 0.6, 'opacity="0.24"') +
      line(`M${DISC.x} ${DISC.y - DISC.r - 3}V${DISC.y + DISC.r + 3}`, COLOR.faint, 0.6, 'opacity="0.24"')

    // Concentric similarity rings during retrievals
    out += fade(
      first,
      [31, 63, 95]
        .map(
          (r) =>
            `<circle cx="${DISC.x}" cy="${DISC.y}" r="${r}" fill="none" stroke="${COLOR.faint}" stroke-width="0.75" stroke-dasharray="2.5 3"/>`
        )
        .join('')
    )

    // 165 reference drugs: gently show 118 DILI-linked vs 47 non-linked in Act 1, then neutral during blind search
    const linkedList = range(DRUGS).filter((i) => linked[i])
    const safeList = range(DRUGS).filter((i) => !linked[i])
    out += circles(safeList, DISC.dot, COLOR.dim, 0.72)
    out += circles(linkedList, DISC.dot, COLOR.dim, 0.78)
    out += fade(introLabels * 0.55, circles(linkedList, DISC.dot, COLOR.pink, 0.85))

    // Retrieval 1: k = 7 expression helpers
    out += fade(
      found1,
      `<circle cx="${DISC.x}" cy="${DISC.y}" r="27" fill="${COLOR.ink}" fill-opacity="0.06" stroke="${COLOR.soft}" stroke-width="0.85" stroke-dasharray="3 2.5"/>` +
        links(helpers, helperShare, COLOR.soft) +
        circles(helpers, 4.0, COLOR.ink)
    )

    // Retrieval 2: k = 10 multi-modal voters
    out += fade(
      chosen2,
      `<circle cx="${DISC.x}" cy="${DISC.y}" r="31" fill="${COLOR.pink}" fill-opacity="0.05" stroke="${COLOR.soft}" stroke-width="0.85" stroke-dasharray="3 2.5"/>` +
        links(voters, voterShare, COLOR.soft) +
        circles(voters, 4.0, COLOR.ink)
    )
    out += fade(known, circles(voters.filter((i) => linked[i]), 4.2, COLOR.pink))

    // Center node for the new drug
    if (inside > 0) {
      if (pulse > 0 && pulse < 1) {
        out += `<circle cx="${DISC.x}" cy="${DISC.y}" r="${n1(6 + 22 * pulse)}" fill="none" stroke="${COLOR.pink}" stroke-width="1.2" opacity="${((1 - pulse) * 0.75).toFixed(2)}"/>`
      }
      out +=
        `<circle cx="${DISC.x}" cy="${DISC.y}" r="${n1(6.5 * inside)}" fill="${COLOR.bg}" stroke="${COLOR.ink}" stroke-width="2.1"/>` +
        `<circle cx="${DISC.x}" cy="${DISC.y}" r="${n1(2.2 * inside)}" fill="${COLOR.pink}"/>`
    }

    // Highlighted example drug callout in Act 1
    const rec = phaseOut(time, 0.8, 1.3) * (1 - phaseOut(time, NEW - 0.5, NEW))
    const ex = at[example]
    out += fade(
      rec,
      `<path d="M${n1(ex[0] + 6)} ${n1(ex[1])}C${n1(ex[0] + 34)} ${n1(ex[1])} ${n1(PANEL.left - 24)} 154 ${PANEL.left - 2} 154" fill="none" stroke="${COLOR.soft}" stroke-width="1.15"/>` +
        `<circle cx="${n1(ex[0])}" cy="${n1(ex[1])}" r="7.2" fill="none" stroke="${COLOR.pink}" stroke-width="1.1"/>` +
        circles([example], 4.2, COLOR.ink)
    )

    // Top manifold title & evolving stage subtitle / legend
    out += label(14, 22, { en: '165 reference drugs', ko: '기준 약물 165개' }, { color: COLOR.ink, role: 'head' })

    // Stage badge / legend at y=39
    const showIntroKey = introLabels
    const showSearch1Key = phaseOut(time, SEARCH + 0.4, SEARCH + 1.0) * (1 - phaseOut(time, SECOND, SECOND + 0.4))
    const showSearch2Key = phaseOut(time, SECOND + 0.2, SECOND + 0.7) * (1 - phaseOut(time, VOTING - 0.1, VOTING + 0.3))
    const showVoteKey = phaseOut(time, VOTING, VOTING + 0.5)

    out += fade(
      showIntroKey,
      `<circle cx="18" cy="36.5" r="3.4" fill="${COLOR.pink}" fill-opacity="0.72"/>` +
        label(26, 40, { en: '118 DILI-linked', ko: '간 손상 118개' }, { role: 'meta', color: COLOR.soft }) +
        `<circle cx="122" cy="36.5" r="3.4" fill="${COLOR.dim}"/>` +
        label(130, 40, { en: '47 not linked', ko: '관련 없음 47개' }, { role: 'meta', color: COLOR.dim })
    )
    out += fade(
      phaseOut(time, NEW + 0.1, NEW + 0.6) * (1 - phaseOut(time, SEARCH, SEARCH + 0.4)),
      label(14, 40, { en: 'New drug enters center', ko: '가운데에 새 약물 배치' }, { role: 'meta', color: COLOR.soft })
    )
    out += fade(
      showSearch1Key,
      rbox(14, 29, 154, 16, 8, COLOR.faint, `fill-opacity="0.32" stroke="${COLOR.dim}" stroke-width="0.75"`) +
        label(23, 40, { en: 'Search 1: k = 7 by expression', ko: '1차 검색: 예측 반응 유사 7개' }, { role: 'meta', color: COLOR.ink })
    )
    out += fade(
      showSearch2Key,
      rbox(14, 29, 154, 16, 8, COLOR.faint, `fill-opacity="0.32" stroke="${COLOR.pink}" stroke-opacity="0.55" stroke-width="0.8"`) +
        label(23, 40, { en: 'Search 2: k = 10 by 4 cues', ko: '2차 검색: 4가지 근거 유사 10개' }, { role: 'meta', color: COLOR.ink })
    )
    out += fade(
      showVoteKey,
      `<circle cx="18" cy="36.5" r="3.8" fill="${COLOR.pink}"/>` +
        label(26, 40, { en: 'Linked to injury', ko: '간 손상 관련' }, { role: 'meta', color: COLOR.ink }) +
        `<circle cx="122" cy="36.5" r="3.8" fill="${COLOR.ink}"/>` +
        label(130, 40, { en: 'Not linked', ko: '관련 없음' }, { role: 'meta', color: COLOR.soft })
    )

    // Bottom axis guide
    out += fade(
      phaseOut(time, NEW + 2.6, NEW + 3.2),
      label(14, 285, { en: 'Center: new drug (closer = more similar)', ko: '가운데: 새 약물 (가까울수록 유사)' }, { role: 'meta', color: COLOR.dim })
    )

    return fade(shown, out)
  }

  /** Act 1 right: Clinical context + measured record of one reference drug. */
  function record(time: number): string {
    const shown = phaseOut(time, 0.3, 0.85) * (1 - phaseOut(time, NEW - 0.5, NEW))
    if (shown <= 0) return ''
    const ctxIn = phaseOut(time, 0.4, 1.0)
    const cardIn = phaseOut(time, 1.0, 1.5)
    const grow = phaseOut(time, 1.2, 2.2)
    const inj = phaseOut(time, 2.3, 2.9)
    const cardW = PANEL.right - PANEL.left

    return fade(
      shown,
      label(PANEL.left, 22, { en: 'Why liver-cell responses matter', ko: '간세포 반응 기록이 필요한 이유' }, { color: COLOR.ink, role: 'head' }) +
        // Clinical impact strip from hepa-raft.json
        fade(
          ctxIn,
          rbox(PANEL.left, 31, cardW, 42, 6, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.9"`) +
            label(PANEL.inL, 48, '>50%', { color: COLOR.pink, extra: `style="${MONO};font-size:12.5px;font-weight:700"` }) +
            label(PANEL.inL, 63, { en: 'US acute liver failure', ko: '미국 급성 간부전 원인' }, { role: 'meta', color: COLOR.soft }) +
            line(`M362 39V65`, COLOR.faint, 0.9) +
            label(372, 48, '462', { color: COLOR.ink, extra: `style="${MONO};font-size:12.5px;font-weight:700"` }) +
            label(372, 63, { en: 'withdrawn (#1)', ko: '퇴출 약물 중 1위' }, { role: 'meta', color: COLOR.soft })
        ) +
        // One reference drug measured record card
        fade(
          cardIn,
          rbox(PANEL.left, 81, cardW, 200, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
            label(PANEL.inL, 99, { en: 'Record of one reference drug', ko: '기준 약물 하나의 기록' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
            label(PANEL.inL, 113, { en: 'Measured in liver cells (5,000 genes)', ko: '간세포에서 측정한 5,000개 유전자 반응' }, { role: 'meta', color: COLOR.soft }) +
            rule(158) +
            area(bars(scaled(truth[example], exampleScale * grow), 158, 30, WIDE), COLOR.ink) +
            label(PANEL.inL, 202, { en: 'One bar: one gene  (up: active, down: less)', ko: '막대 하나가 유전자 하나 (위: 증가, 아래: 감소)' }, { role: 'meta', color: COLOR.dim }) +
            line(`M${PANEL.inL} 214H${PANEL.inR}`, COLOR.faint, 0.85) +
            fade(
              inj,
              `<circle cx="${PANEL.inL + 5}" cy="233" r="4.2" fill="${COLOR.pink}"/>` +
                label(PANEL.inL + 15, 237, { en: 'Linked to liver injury', ko: '간 손상과 관련 있음' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:500"' }) +
                label(PANEL.inL, 255, { en: '118 of 165 linked (71.5%)', ko: '165개 중 118개 관련 (71.5%)' }, { role: 'meta', color: COLOR.soft }) +
                label(PANEL.inL, 270, { en: 'Lab profiling is costly per drug', ko: '모든 후보를 실험 측정하기엔 고비용' }, { role: 'meta', color: COLOR.dim }) +
                placeMotif('m-liver', 436, 247, 0.20, { opacity: 0.88 }) +
                `<circle cx="429" cy="245" r="4.2" fill="${COLOR.pink}" fill-opacity="0.78"/>`
            )
        )
    )
  }

  /** Act 2 right top: Chemical structure -> Virtual hepatocyte architecture. */
  function newDrug(time: number): string {
    const shown = phaseOut(time, NEW, NEW + 0.5) * (1 - phaseOut(time, SEARCH - 0.5, SEARCH))
    if (shown <= 0) return ''
    const cell = phaseOut(time, NEW + 0.9, NEW + 1.45)
    const pulse = phaseOut(time, NEW + 1.5, NEW + 2.1)
    const my = 79
    const cardW = PANEL.right - PANEL.left
    const mid = { anchor: 'middle' as const }

    const liverCell =
      `<circle cx="416" cy="${my}" r="32" fill="${COLOR.pink}" fill-opacity="${(0.11 * pulse).toFixed(2)}" stroke="${COLOR.soft}" stroke-width="1.1" stroke-dasharray="3 3"/>` +
      placeMotif('m-hepatocyte', 416, my, 0.162, { color: COLOR.pink })

    return fade(
      shown,
      label(PANEL.left, 22, { en: 'New candidate drug', ko: '새 후보 약물' }, { color: COLOR.ink, role: 'head' }) +
        rbox(PANEL.left, 31, cardW, 108, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        placeMotif('m-small-mol', 294, my, 0.095) +
        label(294, 126, { en: 'Chemical structure', ko: '화학 구조' }, { ...mid, role: 'meta', color: COLOR.soft }) +
        fade(
          cell,
          rbox(336, 52, 42, 16, 8, COLOR.faint, `fill-opacity="0.34" stroke="${COLOR.dim}" stroke-width="0.75"`) +
            label(357, 63, { en: 'AI', ko: '예측 AI' }, { ...mid, color: COLOR.ink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
            line(arrow([334, my], [377, my], 5.5), COLOR.soft, 1.35) +
            liverCell +
            label(416, 126, { en: 'Virtual hepatocyte', ko: '가상 간세포' }, { ...mid, role: 'meta', color: COLOR.soft })
        ) +
        // Card frame behind Act 2 predicted bars before they lift to top
        rbox(PANEL.left, 148, cardW, 132, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        fade(
          phaseOut(time, NEW + 2.4, NEW + 3.0),
          label(PANEL.inL, 260, { en: 'Predicts 5,000 liver genes from structure', ko: '화학 구조만으로 간세포 유전자 5,000개 예측' }, { role: 'meta', color: COLOR.soft }) +
            label(PANEL.inL, 273, { en: 'before costly laboratory assays', ko: '비용이 큰 세포 실험 전에 1차 스크리닝' }, { role: 'meta', color: COLOR.dim })
        )
    )
  }

  /** Persistent new-drug profile: grows in Act 2, rises to top card for Acts 3–5, morphs upon correction. */
  function answer(time: number): string {
    const grow = phaseOut(time, NEW + 2.0, NEW + 2.9)
    const gone = 1 - phaseInOut(time, BENCH - 0.4, BENCH + 0.15)
    if (grow <= 0 || gone <= 0) return ''

    const up = phaseInOut(time, SEARCH - 0.3, SEARCH + 0.5)
    const base = mix(FIRST.base, TOP.base, up)
    const high = mix(FIRST.high, TOP.high, up)
    const fix = phaseInOut(time, FIX + 0.7, FIX + 1.5)
    const now = predicted[q].map((v, g) => mix(v, corrected[g], fix))
    const cardW = PANEL.right - PANEL.left

    return fade(
      gone,
      // Top card container appears once bars rise to TOP
      fade(
        up,
        rbox(PANEL.left, 30, cardW, 74, 6, COLOR.faint, `fill-opacity="0.15" stroke="${COLOR.faint}" stroke-width="0.9"`)
      ) +
        rule(base) +
        area(bars(scaled(predicted[q], topScale * grow), base, high, WIDE), COLOR.dim) +
        fade(phase(time, FIX + 0.65, FIX + 0.85), area(bars(scaled(now, topScale), base, high, THIN), COLOR.ink)) +
        // Act 2 heading inside lower card
        fade(
          grow * (1 - phase(time, SEARCH - 0.5, SEARCH - 0.1)),
          label(PANEL.inL, 168, { en: 'Predicted hepatocyte response', ko: '예측된 간세포 반응' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' })
        ) +
        // Acts 3–5 heading above top card
        fade(
          phase(time, SEARCH, SEARCH + 0.5) * (1 - phase(time, FIX + 0.65, FIX + 0.95)),
          label(PANEL.left, 22, { en: 'New drug: initial prediction', ko: '새 약물: 1차 예측 반응' }, { color: COLOR.ink, role: 'head' })
        ) +
        fade(
          phase(time, FIX + 0.85, FIX + 1.25),
          label(PANEL.left, 22, { en: 'New drug: corrected response', ko: '새 약물: 보정된 예측 반응' }, { color: COLOR.ink, role: 'head' })
        ) +
        fade(
          phaseOut(time, FIX + 1.1, FIX + 1.6),
          label(PANEL.inL, 97, { en: 'Wide: before, narrow: after', ko: '넓은 막대: 보정 전, 좁은 막대: 보정 후' }, { role: 'meta', color: COLOR.dim })
        )
    )
  }

  /** Act 3 right bottom: The 7 nearest reference drugs, their residual errors, and upward correction transfer. */
  function errors(time: number): string {
    const shown = phase(time, SEARCH + 2.2, SEARCH + 2.7) * (1 - phase(time, ACC - 0.1, ACC + 0.4))
    if (shown <= 0) return ''

    const measured = phase(time, ERRORS, ERRORS + 0.6)
    const apart = phase(time, ERRORS + 1.2, ERRORS + 2.0)
    const fly = phaseInOut(time, FIX, FIX + 0.95)
    const flying = fly > 0 && fly < 1
    const cardW = PANEL.right - PANEL.left

    let out = rbox(PANEL.left, 112, cardW, 174, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`)

    helpers.forEach((i, k) => {
      const base = ROW.top + k * ROW.step
      const grow = phase(time, SEARCH + 2.2 + 0.08 * k, SEARCH + 2.7 + 0.08 * k)
      const p = scaled(predicted[i], rowScale)
      const m = scaled(truth[i], rowScale)
      out += rule(base)
      out += fade(1 - apart, area(bars(cut(scaled(p, grow)), base, ROW.high, WIDE), COLOR.dim))
      const white = area(bars(cut(m.map((v, g) => v - apart * p[g])), base, ROW.high, THIN), COLOR.ink)
      out += fade(measured * (1 - 0.65 * fly), white)
      if (flying) {
        out += fade(
          (1 - fly) * 0.92,
          area(bars(cut(m.map((v, g) => v - p[g])), mix(base, TOP.base, fly), ROW.high, THIN), COLOR.pink)
        )
      }
    })

    // Subtle upward transfer arrow when residual errors fly into the top prediction card
    out += fade(
      phase(time, FIX - 0.1, FIX + 0.25) * (1 - phase(time, FIX + 0.85, FIX + 1.1)),
      line(arrow([357, 114], [357, 99], 5), COLOR.pink, 1.5)
    )

    const title = (from: number, to: number, text: Bilingual, color: string = COLOR.ink) =>
      fade(
        phase(time, from, from + 0.35) * (1 - phase(time, to - 0.25, to)),
        label(PANEL.inL, 128, text, { color, extra: `style="font-size:11px;font-weight:600" ${HALO}` })
      )

    out += title(SEARCH + 2.2, ERRORS, { en: '7 drugs with closest predictions', ko: '예측 반응이 가장 비슷한 약물 7개' })
    out += title(ERRORS, ERRORS + 1.3, { en: 'Wide: predicted, narrow: measured', ko: '넓은 막대: 예측값, 좁은 막대: 측정값' })
    out += title(ERRORS + 1.3, FIX + 0.2, { en: 'Residual error (measured - predicted)', ko: '예측 오차 (측정값 - 예측값)' }, COLOR.pink)
    out += title(FIX + 0.05, ACC + 0.5, { en: 'Weighted mean error added above', ko: '오차의 가중 평균을 위쪽 예측에 반영' }, COLOR.pink)

    return fade(shown, out)
  }

  /** Act 4 right bottom: Held-out accuracy gain (r = 0.48 -> 0.63) + before/after scatter alignment. */
  function accuracy(time: number): string {
    const shown = phase(time, ACC + 0.1, ACC + 0.6) * (1 - phase(time, SECOND - 0.1, SECOND + 0.4))
    if (shown <= 0) return ''

    const cardW = PANEL.right - PANEL.left
    const barBefore = phaseOut(time, ACC + 0.45, ACC + 1.15)
    const barAfter = phaseOut(time, ACC + 1.0, ACC + 1.8)
    const scatterIn = phaseOut(time, ACC + 1.4, ACC + 2.2)

    const trackX = 304
    const trackW = 92
    const valX = 456

    // Two mini predicted-vs-measured scatter boxes using the simulation's own query gene profile
    const drawMiniScatter = (
      x0: number,
      y0: number,
      w: number,
      h: number,
      predVals: number[],
      dotColor: string,
      caption: Bilingual
    ) => {
      const pad = 6
      const px = (v: number) => mix(x0 + pad, x0 + w - pad, (clamp(v * scatterScale, -1, 1) + 1) / 2)
      const py = (v: number) => mix(y0 + h - pad, y0 + pad, (clamp(v * scatterScale, -1, 1) + 1) / 2)
      const pts = range(GENES)
        .map(
          (g) =>
            `<circle cx="${n1(px(truth[q][g]))}" cy="${n1(py(predVals[g]))}" r="1.8" fill="${dotColor}" fill-opacity="0.86"/>`
        )
        .join('')
      return (
        rbox(x0, y0, w, h, 4, COLOR.bg, `fill-opacity="0.45" stroke="${COLOR.faint}" stroke-width="0.85"`) +
        line(`M${n1(x0 + pad)} ${n1(y0 + h - pad)}L${n1(x0 + w - pad)} ${n1(y0 + pad)}`, COLOR.dim, 0.8, 'stroke-dasharray="2.5 2.5" opacity="0.65"') +
        pts +
        label(x0 + w / 2, y0 + h + 11.5, caption, { anchor: 'middle', role: 'meta', color: dotColor })
      )
    }

    return fade(
      shown,
      rbox(PANEL.left, 112, cardW, 174, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(PANEL.inL, 129, { en: 'Held-out validation (top 20 genes)', ko: '학습 제외 약물 검증 (상위 20개 유전자)' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
        label(PANEL.inL, 143, { en: 'Prediction vs measurement correlation', ko: '예측값과 측정값의 상관계수 (1.0 = 일치)' }, { role: 'meta', color: COLOR.soft }) +
        // Before bar (0.48)
        label(PANEL.inL, 165, { en: 'Before', ko: '보정 전' }, { role: 'meta', color: COLOR.soft }) +
        rbox(trackX, 157, trackW, 8.5, 2.5, COLOR.faint, 'fill-opacity="0.42"') +
        rbox(trackX, 157, trackW * 0.48 * barBefore, 8.5, 2.5, COLOR.soft) +
        label(valX, 165, 'r = 0.48', { anchor: 'end', role: 'meta', color: COLOR.soft, extra: `style="${MONO};font-size:10px"` }) +
        // After bar (0.63)
        label(PANEL.inL, 185, { en: 'After', ko: '보정 후' }, { role: 'meta', color: COLOR.ink, extra: 'style="font-weight:600"' }) +
        rbox(trackX, 177, trackW, 8.5, 2.5, COLOR.faint, 'fill-opacity="0.42"') +
        rbox(trackX, 177, trackW * 0.63 * barAfter, 8.5, 2.5, COLOR.pink) +
        label(valX, 185, 'r = 0.63', { anchor: 'end', role: 'meta', color: COLOR.pink, extra: `style="${MONO};font-size:10px;font-weight:700"` }) +
        line(`M${PANEL.inL} 197H${PANEL.inR}`, COLOR.faint, 0.8) +
        // Mini paired scatter plots showing tighter diagonal fit
        fade(
          scatterIn,
          drawMiniScatter(262, 206, 78, 60, predicted[q], COLOR.soft, { en: 'Before fix', ko: '보정 전' }) +
            line(arrow([346, 236], [368, 236], 5), COLOR.pink, 1.3) +
            drawMiniScatter(374, 206, 78, 60, corrected, COLOR.pink, { en: 'After fix', ko: '보정 후' })
        )
    )
  }

  /** Act 5 right bottom: 4-evidence fusion card + 10-drug weighted DILI vote card. */
  function injury(time: number): string {
    const shown = phase(time, SECOND + 0.2, SECOND + 0.7) * (1 - phaseInOut(time, BENCH - 0.4, BENCH + 0.15))
    if (shown <= 0) return ''

    const cardW = PANEL.right - PANEL.left
    const names: Bilingual[] = [
      { en: 'Chemical structure', ko: '화학 구조' },
      { en: 'Predicted response', ko: '예측 반응' },
      { en: 'Uptake, clearance', ko: '흡수와 배출 성질' },
      { en: 'Target proteins', ko: '표적 단백질' },
    ]
    const barW = EVIDENCE.right - EVIDENCE.left
    const bar = (y: number, v: number, color: string) =>
      rbox(EVIDENCE.left, y - EVIDENCE.h - 0.5, barW, EVIDENCE.h, 2, COLOR.faint, 'fill-opacity="0.48"') +
      (v > 0.01 ? rbox(EVIDENCE.left, y - EVIDENCE.h - 0.5, Math.max(2, barW * v), EVIDENCE.h, 2, color) : '')

    // Card 1: 4 similarity channels averaged
    let out =
      rbox(PANEL.left, 110, cardW, 102, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(PANEL.inL, 125, { en: 'Four-cue similarity (closest drug)', ko: '네 가지 근거 유사도 (최근접 약물)' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' })

    channels.forEach((v, c) => {
      const y = EVIDENCE.top + c * EVIDENCE.step
      const grow = phaseOut(time, SECOND + 0.45 + 0.14 * c, SECOND + 0.95 + 0.14 * c)
      out +=
        label(PANEL.inL, y, names[c], { role: 'meta', color: COLOR.soft }) +
        bar(y, v * grow, COLOR.soft)
    })

    const meanY = EVIDENCE.top + 4 * EVIDENCE.step + 3
    out +=
      line(`M${PANEL.inL} ${n1(meanY - 12)}H${PANEL.inR}`, COLOR.faint, 0.75) +
      label(PANEL.inL, meanY, { en: 'Mean (ranks 10 drugs)', ko: '네 근거 평균 (상위 10개)' }, { role: 'meta', color: COLOR.ink, extra: 'style="font-weight:600"' }) +
      bar(meanY, mean(channels) * phaseOut(time, SECOND + 1.15, SECOND + 1.65), COLOR.ink)

    // Card 2: Similarity-weighted vote of 10 retrieved drugs
    const votes = phaseOut(time, VOTING, VOTING + 0.5)
    if (votes > 0) {
      const full = PANEL.inR - PANEL.inL
      const scoreText = score.toFixed(2)
      out += fade(
        votes,
        rbox(PANEL.left, 218, cardW, 69, 6, COLOR.faint, `fill-opacity="0.15" stroke="${COLOR.faint}" stroke-width="0.9"`) +
          label(PANEL.inL, 233, { en: 'Weighted vote of 10 retrieved drugs', ko: '검색된 약물 10개의 가중 투표' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
          voteBar(PANEL.inL, VOTE.y, full, VOTE.h, (n) => phaseOut(time, VOTING + 0.45 + 0.11 * n, VOTING + 0.78 + 0.11 * n)) +
          fade(
            phaseOut(time, VOTING + 1.75, VOTING + 2.25),
            label(PANEL.inL, 274, { en: `Liver injury score ${scoreText}`, ko: `간 손상 점수 ${scoreText}` }, { color: COLOR.pink, extra: 'style="font-size:12.5px;font-weight:700"' }) +
              placeMotif('m-liver', 442, 269, 0.135, { opacity: 0.9 }) +
              `<circle cx="437" cy="268" r="3" fill="${COLOR.pink}"/>`
          )
      )
    }

    return fade(shown, out)
  }

  /** Act 6 (31.6s – 40.5s & Infinity): External benchmarks (893 & 1,077 drugs) + Dual-retrieval recap + Scope & Caveat. */
  function summary(time: number): string {
    const shown = phaseInOut(time, BENCH, BENCH + 0.6)
    if (shown <= 0) return ''

    const b1 = phaseOut(time, BENCH + 0.4, BENCH + 1.2)
    const b2 = phaseOut(time, BENCH + 1.0, BENCH + 1.8)
    const noteIn = phaseOut(time, BENCH + 1.8, BENCH + 2.5)
    const recapIn = phaseOut(time, BENCH + 0.5, BENCH + 1.2)
    const caveatIn = phaseOut(time, CAVEAT, CAVEAT + 0.65)
    const caveatEmph = phaseOut(time, CAVEAT + 0.3, CAVEAT + 0.9)

    // Left card geometry: external pairwise ranking accuracy on 0%–100% honest scale
    const lx = 14
    const lw = 234
    const inL = lx + 12
    const inR = lx + lw - 12
    const trackX = 108
    const trackW = 94
    const chanceX = trackX + trackW * 0.5

    const benchRow = (
      y: number,
      name: Bilingual,
      pct: number,
      color: string,
      grow: number,
      bold = false
    ) =>
      label(inL, y, name, {
        role: 'meta',
        color: bold ? COLOR.ink : COLOR.soft,
        extra: bold ? 'style="font-weight:600"' : '',
      }) +
      rbox(trackX, y - 7.5, trackW, 8, 2.2, COLOR.faint, 'fill-opacity="0.40"') +
      rbox(trackX, y - 7.5, Math.max(1.5, trackW * (pct / 100) * grow), 8, 2.2, color) +
      label(inR, y, `${pct}%`, {
        anchor: 'end',
        role: 'meta',
        color,
        extra: `style="${MONO};font-size:10px;font-weight:${bold ? 700 : 500}"`,
      })

    // Right column geometry
    const rx = 258
    const rw = 208
    const rInL = rx + 12
    const rInR = rx + rw - 12
    const scoreText = score.toFixed(2)

    return fade(
      shown,
      // Page header
      label(14, 22, { en: 'External validation and clinical scope', ko: '외부 약물 검증과 적용 범위' }, { color: COLOR.ink, role: 'head' }) +
        label(14, 38, { en: 'Pairwise ranking on unseen drugs outside the 165 references', ko: '기준 약물 165개와 겹치지 않는 외부 자료의 간 손상 순위 정확도' }, { role: 'meta', color: COLOR.soft }) +
        // Left card: External validation benchmarks
        rbox(lx, 49, lw, 229, 6, COLOR.faint, `fill-opacity="0.15" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        // Vertical 50% random baseline segments cleanly scoped to bar rows (never crossing text)
        line(`M${n1(chanceX)} 78V114`, COLOR.dim, 0.9, 'stroke-dasharray="2.5 2.5" opacity="0.72"') +
        line(`M${n1(chanceX)} 164V200`, COLOR.dim, 0.9, 'stroke-dasharray="2.5 2.5" opacity="0.72"') +
        label(chanceX, 68, { en: '50% chance', ko: '50% 추측' }, { anchor: 'middle', color: COLOR.dim, extra: 'style="font-size:9px"' }) +
        // Dataset 1: 893 drugs
        label(inL, 69, { en: 'Set 1 (893 drugs)', ko: '외부 자료 1 (893개)' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
        benchRow(90, { en: 'Hepa-RAFT', ko: 'Hepa-RAFT' }, 71, COLOR.pink, b1, true) +
        benchRow(109, { en: 'Structure only', ko: '화학 구조만' }, 60, COLOR.soft, b1, false) +
        label(inL, 126, { en: 'Both trained on same 165 drugs (+11 pts)', ko: '같은 165개 약물 학습 (구조 대비 +11%p)' }, { role: 'meta', color: COLOR.dim }) +
        line(`M${inL} 137H${inR}`, COLOR.faint, 0.8) +
        // Dataset 2: 1,077 drugs
        label(inL, 155, { en: 'Set 2 (1,077 drugs)', ko: '외부 자료 2 (1,077개)' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
        benchRow(176, { en: 'Hepa-RAFT', ko: 'Hepa-RAFT' }, 64, COLOR.pink, b2, true) +
        benchRow(195, { en: 'Structure only', ko: '화학 구조만' }, 61, COLOR.soft, b2, false) +
        label(inL, 213, { en: 'Dashed line: 50% random guessing', ko: '점선: 무작위 추측 기준 50%' }, { role: 'meta', color: COLOR.dim }) +
        line(`M${inL} 225H${inR}`, COLOR.faint, 0.8) +
        // Comparison caveat for larger-data models
        fade(
          noteIn,
          label(inL, 242, { en: 'Larger-data AIs: 68-74% / 79-82%', ko: '대규모 학습 AI: 68~74% / 79~82%' }, { role: 'meta', color: COLOR.soft }) +
            label(inL, 256, { en: 'Evaluated on different drug splits;', ko: '모델마다 시험 약물이 달라' }, { role: 'meta', color: COLOR.dim }) +
            label(inL, 269, { en: 'not directly comparable.', ko: '숫자를 직접 비교하긴 어려움' }, { role: 'meta', color: COLOR.dim })
        ) +
        // Right top card: Dual-retrieval summary with live vote result
        fade(
          recapIn,
          rbox(rx, 49, rw, 113, 6, COLOR.faint, `fill-opacity="0.15" stroke="${COLOR.faint}" stroke-width="0.9"`) +
            label(rInL, 67, { en: 'Dual-retrieval summary', ko: '이중 검색 요약' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
            // Step 1 row
            rbox(rInL, 76, rInR - rInL, 26, 4, COLOR.bg, `fill-opacity="0.45" stroke="${COLOR.faint}" stroke-width="0.8"`) +
            label(rInL + 7, 92, { en: '1. Error fix (k=7)', ko: '1차 보정 (7개)' }, { role: 'meta', color: COLOR.soft }) +
            label(rInR - 7, 92, 'r: 0.48 → 0.63', { anchor: 'end', role: 'meta', color: COLOR.ink, extra: `style="${MONO};font-size:9.8px;font-weight:600"` }) +
            // Step 2 row with mini vote bar
            rbox(rInL, 108, rInR - rInL, 45, 4, COLOR.bg, `fill-opacity="0.45" stroke="${COLOR.faint}" stroke-width="0.8"`) +
            label(rInL + 7, 123, { en: '2. 4-cue vote (k=10)', ko: '2차 투표 (10개)' }, { role: 'meta', color: COLOR.soft }) +
            label(rInR - 7, 123, { en: `Score ${scoreText}`, ko: `점수 ${scoreText}` }, { anchor: 'end', role: 'meta', color: COLOR.pink, extra: `style="${MONO};font-size:10px;font-weight:700"` }) +
            voteBar(rInL + 7, 132, rInR - rInL - 14, 11, () => 1)
        ) +
        // Right bottom card: Biological scope & clinical safety caveat
        fade(
          caveatIn,
          rbox(
            rx,
            172,
            rw,
            106,
            6,
            COLOR.faint,
            `fill-opacity="0.16" stroke="${caveatEmph > 0.3 ? COLOR.pink : COLOR.faint}" stroke-opacity="${mix(0.9, 0.55, caveatEmph).toFixed(2)}" stroke-width="0.95"`
          ) +
            label(rInL, 190, { en: 'Scope and safety limit', ko: '예측 범위와 안전 한계' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
            placeMotif('m-hepatocyte', 442, 211, 0.105, { color: COLOR.pink, opacity: 0.9 }) +
            `<circle cx="${rInL + 4}" cy="208" r="3.4" fill="${COLOR.pink}"/>` +
            label(rInL + 13, 211.5, { en: 'Hepatocyte-intrinsic injury', ko: '간세포 자체 손상 예측' }, { role: 'meta', color: COLOR.ink }) +
            `<circle cx="${rInL + 4}" cy="226" r="3.4" fill="none" stroke="${COLOR.dim}" stroke-width="1.2"/>` +
            line(`M${rInL + 1.5} 228.5L${rInL + 6.5} 223.5`, COLOR.dim, 1.1) +
            label(rInL + 13, 229.5, { en: 'Not immune-mediated', ko: '면역 반응 손상은 제외' }, { role: 'meta', color: COLOR.soft }) +
            line(`M${rInL} 241H${rInR}`, COLOR.faint, 0.8) +
            label(rInL, 256, { en: 'Low score can miss toxic drugs;', ko: '낮은 점수도 독성 가능성 있어' }, { role: 'meta', color: COLOR.soft }) +
            label(rInL, 269, { en: 'lab & clinical tests stay required.', ko: '실험과 임상 평가가 필수' }, { role: 'meta', color: COLOR.ink, extra: 'style="font-weight:500"' })
        ) +
        // Crisp bottom source strip
        label(14, 292, {
          en: 'Hepa-RAFT (Choi & An, 2026): 165 reference drugs, 5,000 hepatocyte genes',
          ko: 'Hepa-RAFT (Choi & An, 2026): 기준 약물 165개, 간세포 유전자 5,000개',
        }, { role: 'meta', color: COLOR.dim })
    )
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') +
      disc(time) +
      record(time) +
      newDrug(time) +
      errors(time) +
      accuracy(time) +
      answer(time) +
      injury(time) +
      summary(time),
    caption(time) {
      if (time < NEW)
        return {
          en: '165 reference drugs with measured liver gene responses',
          ko: '간세포 반응과 간 손상 여부가 알려진 기준 약물 165개',
        }
      if (time < SEARCH)
        return {
          en: 'New drug structure enters AI to predict 5,000 liver genes',
          ko: '새 약물의 화학 구조로 간세포 유전자 5,000개 반응 예측',
        }
      if (time < ERRORS)
        return {
          en: 'First search finds 7 drugs with similar predicted responses',
          ko: '첫 번째 검색: 예측 반응이 가장 비슷한 기준 약물 7개',
        }
      if (time < ACC)
        return {
          en: 'Residual errors of the 7 drugs correct the new prediction',
          ko: '약물 7개의 측정 오차를 가중 평균해 새 예측을 보정',
        }
      if (time < SECOND)
        return {
          en: 'Correction lifts top-gene correlation from 0.48 to 0.63',
          ko: '보정 후 상위 20개 유전자 상관계수가 0.48에서 0.63으로 상승',
        }
      if (time < VOTING)
        return {
          en: 'Second search averages four cues to find 10 closest drugs',
          ko: '두 번째 검색: 네 가지 근거를 평균해 비슷한 약물 10개 선별',
        }
      if (time < BENCH)
        return {
          en: 'Weighted vote of 10 drugs yields the liver injury score',
          ko: '약물 10개의 간 손상 여부 가중 투표로 간 손상 점수 산출',
        }
      if (time < CAVEAT)
        return {
          en: 'External tests: 71% (893) and 64% (1,077) vs structure AI',
          ko: '외부 검증: 893개 71%, 1,077개 64%로 구조 모델 상회',
        }
      return {
        en: 'Covers hepatocyte injury only; lab & clinical tests vital',
        ko: '간세포 자체 손상만 예측하며 실험과 임상 평가가 필수',
      }
    },
  }
}
