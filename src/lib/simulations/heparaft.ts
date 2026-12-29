/**
 * Two retrievals from one set of reference drugs, after Hepa-RAFT (Choi and An, 2026).
 *
 * Synthetic drugs have a hidden mechanism that sets their true response and a chemical
 * description that shows it only in part. A linear model is fitted to the measured responses of
 * the reference drugs and then predicts the change in gene activity for every drug, the new one
 * included. As in the paper there are 165 reference drugs, 118 of them (71.5%) linked to liver
 * injury, and the two heads search them separately:
 * 1. Expression correction (Section 2.4): Pearson correlation between predicted changes picks 7
 *    drugs, and their errors (measured minus predicted), weighted by similarity, are added to
 *    the prediction of the new drug.
 * 2. Liver injury (Section 2.5): the mean of four similarities (Tanimoto of the structures,
 *    Pearson of the raw predicted profiles, cosine of the properties, Jaccard of the targets)
 *    picks 10 drugs, and the score is the similarity-weighted share of those linked to injury.
 * The measured response and the label of the new drug are never used.
 *
 * In the round plot the new drug is in the middle and the others are placed by similarity rank.
 */
import {
  COLOR, area, arrow, box, clamp, label, line, mean, mix, n1, normal, phase, phaseInOut, phaseOut, placeMotif, range,
  shuffle, type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_HEPATOCYTE, MOTIF_LIVER, MOTIF_SMALL_MOL } from './motifs/cells'

const DEFS = MOTIF_LIVER + MOTIF_SMALL_MOL + MOTIF_HEPATOCYTE

type Point = [number, number]

const DRUGS = 165
const LINKED = 118
const GENES = 26
const MECHANISMS = 9
const HIDDEN = 5
const FOR_CORRECTION = 7
const FOR_VOTE = 10
/** Candidates for the new drug; the first whose picture is easy to read is used. */
const TRIALS = 24

const DISC = { x: 120, y: 160, r: 101, dot: 2.9 }
const PANEL = { left: 256, right: 466 }
const GENE = (PANEL.right - PANEL.left + 2) / GENES
const TOP = { base: 62, high: 29 }
const FIRST = { base: 204, high: 34 }
const ROW = { top: 137, step: 22.5, high: 10.5 }
const EVIDENCE = { top: 151, step: 15.5, left: 384, h: 7 }
const VOTE = { y: 251, h: 11 }

/** Start times in seconds. */
const NEW = 3.8
const SEARCH = 8.2
const ERRORS = 12.4
const FIX = 15.2
const SECOND = 17.8
const VOTING = 21.8
const END = 25

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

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
/** Shared bits over all bits set: Tanimoto of two bit strings, which is also the Jaccard index. */
const overlap = (a: number[], b: number[]) =>
  a.filter((v, i) => v && b[i]).length / Math.max(1, a.filter((v, i) => v || b[i]).length)
const cosine = (a: number[], b: number[]) =>
  a.reduce((s, v, i) => s + v * b[i], 0) / Math.sqrt(a.reduce((s, v) => s + v * v, 0) * b.reduce((s, v) => s + v * v, 0))

function simulate(random: Random) {
  const vector = (n: number, sd = 1) => range(n).map(() => sd * normal(random))
  const total = DRUGS + TRIALS
  const mechanism = range(total).map(() => Math.floor(random() * MECHANISMS))
  const centre = range(MECHANISMS).map(() => vector(HIDDEN, 1.1))
  const hidden = mechanism.map((m) => centre[m].map((v) => v + 0.35 * normal(random)))
  // The true response has a part that a straight line cannot follow.
  const straight = range(GENES).map(() => vector(HIDDEN, 0.5))
  const bent = range(GENES).map(() => vector(HIDDEN, 1.1))
  const truth = hidden.map((h) =>
    range(GENES).map((g) => {
      const a = h.reduce((s, v, k) => s + v * straight[g][k], 0)
      const b = Math.sin(1.6 * h.reduce((s, v, k) => s + v * bent[g][k], 0))
      return a + 1.8 * b + 0.15 * normal(random)
    })
  )

  // Fit the model to the reference drugs.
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

  // The other evidence follows the mechanism only loosely.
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

  // The drugs with the highest liability carry the label.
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
      const sum = list.reduce((v, i) => v + s[i], 0)
      return list.map((i) => s[i] / sum)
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
      before > 0.35 && before < 0.8 && after > before + 0.08 && score > 0.6 && score < 0.88 && both < 6 &&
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

  // Places in the round plot, from the middle outwards.
  const places = range(DRUGS).map((i): Point => {
    const r = DISC.r * Math.sqrt((i + 3.2) / (DRUGS + 3))
    const angle = i * 2.39996 + 0.5
    return [DISC.x + r * Math.cos(angle), DISC.y + r * Math.sin(angle)]
  })
  const turn = ([x, y]: Point) => Math.atan2(y - DISC.y, x - DISC.x)
  /** Gives every drug a place in its rank band; within a band the drugs keep their order around the middle. */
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

  const example = range(DRUGS).filter((i) => linked[i]).reduce((a, b) => (mixed[b][0] - Math.abs(mixed[b][1] - 100) > mixed[a][0] - Math.abs(mixed[a][1] - 100) ? b : a))

  const largest = (rows: number[][]) => Math.max(...rows.flat().map(Math.abs))
  const topScale = 1 / largest([predicted[q], corrected])
  // In the small rows the few longest bars are cut off, so that the others can be read.
  const inRows = helpers.flatMap((i) => [...truth[i], ...predicted[i]].map(Math.abs)).sort((a, b) => a - b)
  const rowScale = 1 / inRows[Math.floor(0.93 * inRows.length)]
  const cut = (v: number[]) => v.map((x) => clamp(x, -1, 1))
  const exampleScale = 1 / largest([truth[example]])

  /** One bar for each gene, up or down from the base line. */
  const bars = (values: number[], base: number, high: number, w: number) =>
    values
      .map((v, g) => {
        const h = high * v
        return box(PANEL.left + g * GENE + (GENE - 2 - w) / 2, h > 0 ? base - h : base, w, Math.max(0.3, Math.abs(h)))
      })
      .join('')
  const WIDE = GENE - 2
  const THIN = 3
  const scaled = (v: number[], k: number) => v.map((x) => x * k)
  const rule = (y: number) => line(`M${PANEL.left} ${n1(y)}H${PANEL.right}`, COLOR.faint)

  function disc(time: number): string {
    const inside = phaseOut(time, NEW + 2.6, NEW + 3.2)
    const first = phaseInOut(time, SEARCH + 0.5, SEARCH + 2)
    const second = phaseInOut(time, SECOND + 1.3, SECOND + 2.9)
    const at = range(DRUGS).map((i): Point => {
      const a: Point = [mix(mixed[i][0], near[i][0], first), mix(mixed[i][1], near[i][1], first)]
      return [mix(a[0], alike[i][0], second), mix(a[1], alike[i][1], second)]
    })
    const found = phaseOut(time, SEARCH + 2.1, SEARCH + 2.7) * (1 - phaseOut(time, SECOND + 0.6, SECOND + 1.1))
    const chosen = phaseOut(time, SECOND + 3, SECOND + 3.6)
    const known = phaseOut(time, VOTING, VOTING + 0.6)
    const circles = (list: number[], r: number, color: string) =>
      list.map((i) => `<circle cx="${n1(at[i][0])}" cy="${n1(at[i][1])}" r="${n1(r)}" fill="${color}"/>`).join('')
    const links = (list: number[], share: number[]) =>
      list
        .map((i, k) => line(`M${DISC.x} ${DISC.y}L${n1(at[i][0])} ${n1(at[i][1])}`, COLOR.soft, 0.6 + 9 * (share[k] - 0.5 / list.length)))
        .join('')

    const rings = fade(
      first,
      [34, 68, 101]
        .map((r) => `<circle cx="${DISC.x}" cy="${DISC.y}" r="${r}" fill="none" stroke="${COLOR.faint}" stroke-width="0.7" stroke-dasharray="2 3"/>`)
        .join('')
    )
    let out = rings + circles(range(DRUGS), DISC.dot, COLOR.dim)
    out += fade(found, links(helpers, helperShare) + circles(helpers, 4.2, COLOR.ink))
    out += fade(chosen, links(voters, voterShare) + circles(voters, 4.2, COLOR.ink))
    out += fade(known, circles(voters.filter((i) => linked[i]), 4.2, COLOR.pink))
    if (inside > 0)
      out += `<circle cx="${DISC.x}" cy="${DISC.y}" r="${n1(6.4 * inside)}" fill="${COLOR.bg}" stroke="${COLOR.ink}" stroke-width="2.2"/>`

    // The drug whose record is shown at the start.
    const record = phaseOut(time, 0.8, 1.3) * (1 - phaseOut(time, NEW - 0.5, NEW))
    out += fade(
      record,
      line(`M${n1(at[example][0] + 6)} ${n1(at[example][1])}L${PANEL.left - 8} 92`, COLOR.soft) + circles([example], 4.6, COLOR.ink)
    )
    return (
      out +
      label(12, 20, { en: '165 reference drugs, one dot each', ko: '기준 약물 165개, 점 하나가 약물 하나' }, { role: 'meta' }) +
      fade(first, label(12, 284, { en: 'Middle: new drug (closer: more alike)', ko: '가운데는 새 약물 (가까울수록 비슷)' }, { role: 'meta' }))
    )
  }

  /** What is on record for one reference drug. */
  function record(time: number): string {
    const shown = phaseOut(time, 1, 1.5) * (1 - phaseOut(time, NEW - 0.5, NEW))
    if (shown <= 0) return ''
    const grow = phaseOut(time, 1.2, 2)
    const inj = phaseOut(time, 2.1, 2.6)
    return fade(
      shown,
      label(PANEL.left, 20, { en: 'Record of one reference drug', ko: '기준 약물 하나의 기록' }, { color: COLOR.ink, role: 'head' }) +
        label(PANEL.left, 48, { en: 'Measured in liver cells', ko: '간세포에서 측정한 반응' }, { role: 'meta' }) +
        rule(94) +
        area(bars(scaled(truth[example], exampleScale * grow), 94, 34, WIDE), COLOR.ink) +
        label(PANEL.left, 150, { en: 'One bar: one gene', ko: '막대 하나가 유전자 하나' }, { role: 'meta' }) +
        label(PANEL.left, 167, { en: 'Up: more active, down: less', ko: '위는 활동 증가, 아래는 감소' }, { role: 'meta' }) +
        fade(
          inj,
          `<circle cx="${PANEL.left + 5}" cy="199" r="4.2" fill="${COLOR.pink}"/>` +
            label(PANEL.left + 15, 203, { en: 'Linked to liver injury', ko: '간 손상과 관련 있음' }, { color: COLOR.ink }) +
            placeMotif('m-liver', 436, 198, 0.23, { opacity: 0.88 }) +
            `<circle cx="428" cy="196" r="4.5" fill="${COLOR.pink}" fill-opacity="0.72"/>`
        )
    )
  }

  /** The structure goes in, the virtual liver cell answers. */
  function newDrug(time: number): string {
    const shown = phaseOut(time, NEW, NEW + 0.5) * (1 - phaseOut(time, SEARCH - 0.5, SEARCH))
    if (shown <= 0) return ''
    const cell = phaseOut(time, NEW + 0.9, NEW + 1.4)
    const my = 72
    const pulse = phaseOut(time, NEW + 1.5, NEW + 2.1)
    const liver =
      `<circle cx="424" cy="${my}" r="40" fill="${COLOR.pink}" fill-opacity="${(0.1 * pulse).toFixed(2)}" stroke="${COLOR.soft}" stroke-width="1.2" stroke-dasharray="3.5 3.5"/>` +
      placeMotif('m-hepatocyte', 424, my, 0.198, { color: COLOR.pink })
    const mid = { anchor: 'middle' as const }
    return fade(
      shown,
      label(PANEL.left, 20, { en: 'New drug', ko: '새 약물' }, { color: COLOR.ink, role: 'head' }) +
        placeMotif('m-small-mol', 298, my, 0.112) +
        label(298, 122, { en: 'Structure', ko: '화학 구조' }, { ...mid, role: 'meta' }) +
        fade(
          cell,
          line(arrow([344, my], [378, my], 6), COLOR.soft, 1.4) +
            liver +
            label(424, 122, { en: 'Virtual liver cell', ko: '가상 간세포' }, { ...mid, role: 'meta' })
        ) +
        fade(
          phaseOut(time, NEW + 2.4, NEW + 2.9),
          label(PANEL.left, 258, { en: 'AI trained on responses measured', ko: '간세포에서 측정한 반응으로' }, { role: 'meta' }) +
            label(PANEL.left, 275, { en: 'in liver cells', ko: '학습한 AI의 예측' }, { role: 'meta' })
        )
    )
  }

  /** The prediction for the new drug: grey before the correction, white after it. */
  function answer(time: number): string {
    const grow = phaseOut(time, NEW + 2, NEW + 2.9)
    if (grow <= 0) return ''
    const up = phaseInOut(time, SEARCH - 0.3, SEARCH + 0.5)
    const base = mix(FIRST.base, TOP.base, up)
    const high = mix(FIRST.high, TOP.high, up)
    const fix = phaseInOut(time, FIX + 1, FIX + 1.9)
    const now = predicted[q].map((v, g) => mix(v, corrected[g], fix))
    const title = (y: number, text: Bilingual) => label(PANEL.left, y, text, { color: COLOR.ink, role: 'head' })
    return (
      rule(base) +
      area(bars(scaled(predicted[q], topScale * grow), base, high, WIDE), COLOR.dim) +
      fade(phase(time, FIX + 0.9, FIX + 1.1), area(bars(scaled(now, topScale), base, high, THIN), COLOR.ink)) +
      fade(grow * (1 - phase(time, SEARCH - 0.5, SEARCH - 0.1)), title(FIRST.base - FIRST.high - 10, { en: 'Predicted response', ko: '예측한 반응' })) +
      fade(phase(time, SEARCH, SEARCH + 0.5) * (1 - phase(time, FIX + 0.7, FIX + 1)), title(20, { en: 'New drug: predicted response', ko: '새 약물의 예측 반응' })) +
      fade(phase(time, FIX + 1, FIX + 1.4), title(20, { en: 'New drug: corrected response', ko: '새 약물의 보정한 반응' })) +
      fade(phaseOut(time, SECOND + 0.3, SECOND + 0.8), label(PANEL.left, 106, { en: 'Wide: before, narrow: after', ko: '넓은 막대 보정 전, 좁은 막대 보정 후' }, { role: 'meta' }))
    )
  }

  /** The seven drugs: prediction, measurement, and the difference that goes to the new drug. */
  function errors(time: number): string {
    const shown = phase(time, SEARCH + 2.3, SEARCH + 2.8) * (1 - phase(time, SECOND - 0.1, SECOND + 0.4))
    if (shown <= 0) return ''
    const measured = phase(time, ERRORS, ERRORS + 0.6)
    const apart = phase(time, ERRORS + 1.4, ERRORS + 2.2)
    const fly = phase(time, FIX, FIX + 1)
    const flying = fly > 0 && fly < 1
    let out = ''
    helpers.forEach((i, k) => {
      const base = ROW.top + k * ROW.step
      const grow = phase(time, SEARCH + 2.3 + 0.1 * k, SEARCH + 2.8 + 0.1 * k)
      const p = scaled(predicted[i], rowScale)
      const m = scaled(truth[i], rowScale)
      out += rule(base)
      out += fade(1 - apart, area(bars(cut(scaled(p, grow)), base, ROW.high, WIDE), COLOR.dim))
      // The white bar shrinks from the measured value to the error alone.
      const white = area(bars(cut(m.map((v, g) => v - apart * p[g])), base, ROW.high, THIN), COLOR.ink)
      out += fade(measured * (1 - 0.65 * fly), white)
      if (flying)
        out += fade(
          (1 - fly) * 0.9,
          area(bars(cut(m.map((v, g) => v - p[g])), mix(base, TOP.base, fly), ROW.high, THIN), COLOR.ink)
        )
    })
    const title = (from: number, to: number, text: Bilingual) => fade(phase(time, from, from + 0.4) * (1 - phase(time, to - 0.3, to)), label(PANEL.left, 114, text))
    out += title(SEARCH + 2.3, ERRORS, { en: 'Seven most similar predictions', ko: '예측 반응이 가장 비슷한 약물 7개' })
    out += title(ERRORS, ERRORS + 1.5, { en: 'Wide: predicted, narrow: measured', ko: '넓은 막대는 예측값, 좁은 막대는 측정값' })
    out += title(ERRORS + 1.5, FIX + 0.3, { en: 'Error: measured minus predicted', ko: '예측 오차 (측정값 - 예측값)' })
    out += title(FIX + 1, END, { en: 'Weighted mean, added above', ko: '위쪽 예측에 더한 오차의 가중평균' })
    return fade(shown, out)
  }

  /** The second retrieval and the vote. */
  function injury(time: number): string {
    const shown = phase(time, SECOND + 0.3, SECOND + 0.8)
    if (shown <= 0) return ''
    const names: Bilingual[] = [
      { en: 'Chemical structure', ko: '화학 구조' },
      { en: 'Predicted response', ko: '예측 반응' },
      { en: 'Uptake, clearance', ko: '몸속 흡수와 배출' },
      { en: 'Target proteins', ko: '표적 단백질' },
    ]
    const width = PANEL.right - EVIDENCE.left
    const bar = (y: number, v: number, color: string) =>
      area(box(EVIDENCE.left, y - EVIDENCE.h - 0.5, width, EVIDENCE.h), COLOR.faint, 'fill-opacity="0.6"') +
      (v > 0 ? area(box(EVIDENCE.left, y - EVIDENCE.h - 0.5, width * v, EVIDENCE.h), color) : '')
    let out = label(PANEL.left, 133, { en: 'Similarity to the closest drug', ko: '가장 비슷한 약물과의 유사도' }, { color: COLOR.ink })
    channels.forEach((v, c) => {
      const y = EVIDENCE.top + c * EVIDENCE.step
      out += label(PANEL.left, y, names[c]) + bar(y, v * phase(time, SECOND + 0.6 + 0.15 * c, SECOND + 1.1 + 0.15 * c), COLOR.soft)
    })
    const y = EVIDENCE.top + 4 * EVIDENCE.step
    out += label(PANEL.left, y, { en: 'Mean', ko: '평균' }, { color: COLOR.ink }) + bar(y, mean(channels) * phase(time, SECOND + 1.3, SECOND + 1.8), COLOR.ink)

    // Ten votes side by side, as wide as their weights: those linked to injury first.
    const votes = phase(time, VOTING, VOTING + 0.5)
    if (votes > 0) {
      const full = PANEL.right - PANEL.left
      const inOrder = [...range(FOR_VOTE)].sort((a, b) => Number(linked[voters[b]]) - Number(linked[voters[a]]))
      let x = PANEL.left
      let yes = ''
      let no = ''
      inOrder.forEach((k, n) => {
        const grown = phase(time, VOTING + 0.5 + 0.12 * n, VOTING + 0.8 + 0.12 * n)
        const w = full * voterShare[k]
        if (grown > 0) {
          const d = box(x, VOTE.y, Math.max(0.2, (w - 1.4) * grown), VOTE.h)
          if (linked[voters[k]]) yes += d
          else no += d
        }
        x += w
      })
      const text = score.toFixed(2)
      out += fade(
        votes,
        label(PANEL.left, 243, { en: 'Weighted votes of ten drugs', ko: '약물 10개의 가중 투표' }, { color: COLOR.ink }) +
          area(box(PANEL.left, VOTE.y, full, VOTE.h), COLOR.faint, 'fill-opacity="0.45"') +
          area(yes, COLOR.pink) + area(no, COLOR.ink) +
          fade(
            phase(time, VOTING + 1.9, VOTING + 2.4),
            label(PANEL.left, 281, { en: `Liver injury score ${text}`, ko: `간 손상 점수 ${text}` }, { color: COLOR.pink, extra: 'font-weight="700"' })
          )
      )
    }
    return fade(shown, out)
  }

  /** Meaning of the two colours, under the round plot. */
  function key(time: number): string {
    return fade(
      phase(time, VOTING, VOTING + 0.6),
      `<circle cx="16" cy="38" r="4.2" fill="${COLOR.pink}"/>` + label(25, 42, { en: 'Linked to injury', ko: '간 손상과 관련 있음' }) +
        `<circle cx="150" cy="38" r="4.2" fill="${COLOR.ink}"/>` + label(159, 42, { en: 'Not linked', ko: '관련 없음' })
    )
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') + disc(time) + record(time) + newDrug(time) + errors(time) + answer(time) + injury(time) + key(time),
    caption(time) {
      if (time < NEW) return { en: 'Drugs with measured responses and known liver effects', ko: '반응을 측정했고 간 손상 여부도 아는 기준 약물' }
      if (time < SEARCH) return { en: 'Response to a new drug, predicted from its structure', ko: '화학 구조로 예측한 새 약물의 간세포 반응' }
      if (time < ERRORS) return { en: 'First search: drugs with the most similar predicted response', ko: '첫 번째 검색: 예측 반응이 가장 비슷한 약물 7개' }
      if (time < SECOND) return { en: 'Errors of the seven drugs, used to correct the new prediction', ko: '약물 7개의 예측 오차로 보정한 새 약물의 예측' }
      if (time < VOTING) return { en: 'Second search: ten drugs most alike on four kinds of evidence', ko: '두 번째 검색: 네 가지 근거로 찾은 비슷한 약물 10개' }
      return { en: 'Liver injury score from the known effects of the ten drugs', ko: '약물 10개의 간 손상 여부로 계산한 새 약물의 점수' }
    },
  }
}
