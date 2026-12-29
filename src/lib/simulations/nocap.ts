/**
 * Perturbation-based gene prioritization, after NOCAP-AI (Koh et al., 2026).
 *
 * Synthetic genes have features and a response row. A sigmoid model is fitted by gradient
 * descent to the few measured rows and then predicts a row for every other gene. K-means
 * groups the predicted rows, and a logistic regression trained on the known autism genes
 * scores the rest. The marked autism genes are never among the measured rows. The two
 * groups that hold most of them carry the names of clusters C9 and C10 of the paper.
 */
import {
  COLOR, HALO, area, box, clamp, label, line, mean, mix, n1, normal, phase, phaseInOut, phaseOut, placeMotif, range,
  shuffle, type Bilingual, type Random, type Scene,
} from './core'
import { dot, fit, sigmoid, type Row } from './logistic'
import { MOTIF_AI_VIRTUAL_CELL, MOTIF_ORGANOID_3D } from './motifs/organoid'

const DEFS = MOTIF_ORGANOID_3D + MOTIF_AI_VIRTUAL_CELL

const GENES = 44
const COLUMNS = 32
const GROUPS = 5
const FEATURES = 8
const MEASURED = 10
const KNOWN_PER_GROUP = [4, 3, 1, 1, 0]
const CANDIDATES = 6

const TABLE = { left: 200, top: 32, row: 4.6, column: 8, gap: 5 }
const TABLE_WIDTH = COLUMNS * TABLE.column
const BALL = { x: 92, y: 104, r: 50, cells: 72 }
const STRIP = { x: 26, w: 132, h: 9, measured: 207, predicted: 243 }
const LEVELS = 9

/** Start times in seconds. */
const LEARN = 5.8
const PREDICT = 9.8
const GROUP = 14.6
const AUTISM = 17.4
const END = 21.4
const FLIGHT = 0.8

const distance = (a: Row, b: Row) => a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0)

function kmeans(rows: Row[], random: Random): number[] {
  const centres = [rows[Math.floor(random() * rows.length)]]
  while (centres.length < GROUPS) {
    const far = rows.map((r) => Math.min(...centres.map((c) => distance(r, c))))
    centres.push(rows[far.indexOf(Math.max(...far))])
  }
  let group: number[] = []
  for (let step = 0; step < 12; step++) {
    group = rows.map((r) => {
      const d = centres.map((c) => distance(r, c))
      return d.indexOf(Math.min(...d))
    })
    centres.forEach((_, g) => {
      const own = rows.filter((_, i) => group[i] === g)
      if (own.length) centres[g] = own[0].map((_, j) => own.reduce((s, r) => s + r[j], 0) / own.length)
    })
  }
  return group
}

const STOPS = [0, 1, 2, 4, 6, 9, 13, 18, 25, 35, 50, 75, 110, 160]

function simulate(random: Random) {
  const truth = shuffle(range(GENES).map((i) => i % GROUPS), random)
  const centres = range(GROUPS).map(() => range(FEATURES).map(() => 1.15 * normal(random)))
  const features = truth.map((g) => [1, ...centres[g].map((v) => v + 0.32 * normal(random))])
  const effect = range(COLUMNS).map(() => [-1.6, ...range(FEATURES).map(() => 0.85 * normal(random))])
  const response = features.map((x) => effect.map((w) => clamp(sigmoid(dot(w, x)) + 0.05 * normal(random))))

  // Two measured genes in every group; the order of the table is random.
  const seen = range(GROUPS).map(() => 0)
  const measured = shuffle(
    range(GENES).filter((i) => seen[truth[i]]++ < MEASURED / GROUPS),
    random
  )
  const x = measured.map((i) => features[i])
  const models = effect.map((_, j) =>
    fit(x, measured.map((i) => response[i][j]), range(FEATURES + 1).map(() => 0.9 * normal(random)), STOPS, 0.5, 0.004)
  )
  const learning = STOPS.map((_, s) => models.map((kept) => sigmoid(dot(kept[s], features[measured[0]]))))
  const predicted = features.map((f) => models.map((kept) => sigmoid(dot(kept[STOPS.length - 1], f))))

  const taken = range(GROUPS).map(() => 0)
  const known = shuffle(range(GENES), random).filter((i) => !measured.includes(i) && taken[truth[i]]++ < KNOWN_PER_GROUP[truth[i]])
  const group = kmeans(predicted, random)
  const inputs = predicted.map((r) => [1, ...r.map((v) => v - 0.4)])
  const weights = fit(inputs, range(GENES).map((i) => (known.includes(i) ? 1 : 0)), range(COLUMNS + 1).map(() => 0), [250], 0.5, 0.01)[0]
  const score = inputs.map((v) => sigmoid(dot(weights, v)))
  const candidates = range(GENES)
    .filter((i) => !known.includes(i) && !measured.includes(i))
    .sort((a, b) => score[b] - score[a])
    .slice(0, CANDIDATES)

  const members = range(GROUPS).map((g) => range(GENES).filter((i) => group[i] === g))
  const count = (list: number[]) => list.filter((i) => known.includes(i)).length
  members.sort((a, b) => count(b) - count(a) || b.length - a.length)
  members.forEach((list) => list.sort((a, b) => score[b] - score[a]))
  const clear = members.every((m) => m.length > 3) && count(members[0]) + count(members[1]) >= 7 && count(members[1]) >= 3
  return { response, predicted, measured, learning, known, candidates, members, clear }
}

export function create(random: Random): Scene {
  let sim = simulate(random)
  for (let i = 0; i < 40 && !sim.clear; i++) sim = simulate(random)
  const { response, predicted, measured, learning, known, candidates, members } = sim

  const isMeasured = range(GENES).map((i) => measured.includes(i))
  const isKnown = range(GENES).map((i) => known.includes(i))
  const level = (v: number) => Math.round(clamp(v) * (LEVELS - 1))
  const rows = range(GENES).map((i) => (isMeasured[i] ? response[i] : predicted[i]).map(level))

  // Where each row stands before and after sorting.
  const before = range(GENES).map((i) => TABLE.top + ((GROUPS - 1) * TABLE.gap) / 2 + i * TABLE.row)
  const after = range(GENES).map(() => 0)
  const spans: Array<[number, number]> = []
  let y = TABLE.top
  for (const list of members) {
    spans.push([y, y + list.length * TABLE.row])
    for (const i of list) {
      after[i] = y
      y += TABLE.row
    }
    y += TABLE.gap
  }

  // When each row leaves the cell on the left: three measured genes slowly, then the rest.
  const leaves = range(GENES).map(() => 0)
  measured.forEach((i, k) => (leaves[i] = k < 3 ? 0.7 + 1.25 * k : 3.9 + 0.13 * (k - 3)))
  const unmeasured = shuffle(range(GENES).filter((i) => !isMeasured[i]), random)
  unmeasured.forEach((i, k) => (leaves[i] = PREDICT + 0.4 + 0.1 * k))
  const inOrder = [...measured, ...unmeasured]

  const cells = range(BALL.cells).map((k) => {
    const radius = BALL.r * Math.sqrt((k + 0.5) / BALL.cells)
    const angle = k * 2.39996 + 0.12 * normal(random)
    return { x: BALL.x + radius * Math.cos(angle), y: BALL.y + radius * Math.sin(angle), radius, column: Math.floor(random() * COLUMNS) }
  })

  const paint = (fills: string[], color: string) =>
    fills.map((d, l) => area(d, color, `fill-opacity="${mix(0.07, 1, l / (LEVELS - 1)).toFixed(2)}"`)).join('')
  const strip = (row: number[], x: number, top: number, w: number, h: number, fills: string[]) => {
    const c = w / COLUMNS
    row.forEach((l, j) => (fills[l] += box(x + j * c, top, c * 0.88, h)))
  }
  const blank = () => range(LEVELS).map(() => '')

  /** The gene shown in the cell at this time, and how far its response has spread. */
  function current(time: number): { row: number[]; spread: number; gene: number } | null {
    if (time < LEARN) {
      let k = -1
      measured.forEach((i, n) => {
        if (time >= leaves[i] - 0.6) k = n
      })
      return k < 0 ? null : { row: rows[measured[k]], spread: clamp((time - leaves[measured[k]] + 0.6) / 0.6), gene: k }
    }
    if (time < PREDICT) return { row: learned(time), spread: phase(time, LEARN + 0.3, LEARN + 0.9), gene: 0 }
    const k = Math.floor((time - PREDICT - 0.1) / 0.1)
    if (k < 0) return { row: learned(time), spread: 1, gene: 0 }
    return { row: rows[unmeasured[Math.min(unmeasured.length - 1, k)]], spread: 1, gene: -1 }
  }
  function learned(time: number): number[] {
    const f = phase(time, LEARN + 0.9, PREDICT - 0.7) * (STOPS.length - 1)
    const s = Math.min(STOPS.length - 2, Math.floor(f))
    return learning[s].map((v, j) => level(mix(v, learning[s + 1][j], f - s)))
  }

  function ball(time: number): string {
    const shown = 1 - phaseInOut(time, AUTISM - 0.7, AUTISM)
    if (shown <= 0) return ''
    const virtual = phaseInOut(time, LEARN - 0.3, LEARN + 0.5)
    const now = current(time)
    let out = ''
    if (virtual < 1) {
      out += placeMotif('m-organoid-3d', BALL.x, BALL.y, 0.145, { opacity: 0.34 * (1 - virtual) })
      for (const c of cells) {
        const reached = now ? clamp((now.spread * 1.3 * BALL.r - c.radius) / 12 + (now.spread >= 1 ? 1 : 0)) : 0
        const light = now ? mix(0.18, 0.18 + 0.82 * (now.row[c.column] / (LEVELS - 1)), reached) : 0.18
        out += `<circle cx="${n1(c.x)}" cy="${n1(c.y)}" r="4.1" fill="${COLOR.ink}" fill-opacity="${(light * (1 - virtual)).toFixed(2)}"/>`
      }
    }
    if (virtual > 0) {
      const pulse = now ? mean(now.row) / (LEVELS - 1) : 0.4
      out +=
        `<circle cx="${n1(BALL.x + 20)}" cy="${n1(BALL.y)}" r="${n1(28 + 10 * pulse)}" fill="${COLOR.pink}" fill-opacity="${(0.12 * virtual * (0.5 + pulse)).toFixed(2)}"/>` +
        placeMotif('m-ai-virtual-cell', BALL.x, BALL.y, 0.78, { color: COLOR.pink, opacity: 0.94 * virtual })
    }
    const mid = { anchor: 'middle' as const, extra: HALO }
    out += label(BALL.x, 180, virtual < 0.5 ? { en: 'Brain organoid', ko: '뇌 오가노이드' } : { en: 'AI virtual cell', ko: 'AI 가상세포' }, {
      ...mid, color: COLOR.ink, role: 'head',
    })
    if (now) {
      const letter = 'ABC'[now.gene]
      const text =
        now.gene < 0 ? { en: 'Unmeasured genes', ko: '측정하지 않은 유전자' }
        : letter ? { en: `Gene ${letter} altered`, ko: `유전자 ${letter} 변경` }
        : { en: 'Other genes altered', ko: '다른 유전자 변경' }
      out += label(BALL.x, 38, text, mid)
    }
    return `<g opacity="${shown.toFixed(2)}">${out}</g>`
  }

  function lesson(time: number): string {
    const shown = phaseOut(time, LEARN + 0.3, LEARN + 0.8) * (1 - phaseOut(time, PREDICT - 0.1, PREDICT + 0.3))
    if (shown <= 0) return ''
    const fills = blank()
    strip(rows[measured[0]], STRIP.x, STRIP.measured, STRIP.w, STRIP.h, fills)
    strip(learned(time), STRIP.x, STRIP.predicted, STRIP.w, STRIP.h, fills)
    const frame = (top: number) =>
      `<rect x="${STRIP.x - 1}" y="${top - 1}" width="${STRIP.w + 2}" height="${STRIP.h + 2}" rx="1.5" fill="none" stroke="${COLOR.faint}" stroke-width="0.8"/>`
    return (
      `<g opacity="${shown.toFixed(2)}">` +
      frame(STRIP.measured) + frame(STRIP.predicted) +
      paint(fills, COLOR.ink) +
      label(STRIP.x, STRIP.measured - 5, { en: 'Measured response', ko: '측정한 반응' }, { role: 'meta' }) +
      label(STRIP.x, STRIP.predicted - 5, { en: 'AI prediction', ko: 'AI의 예측' }, { role: 'meta' }) +
      '</g>'
    )
  }

  function table(time: number): string {
    const focus = phaseInOut(time, AUTISM + 0.9, AUTISM + 1.7)
    const near = blank()
    const far = blank()
    const marked = blank()
    let slots = ''
    let ticks = ''
    for (const i of inOrder) {
      const place = members.findIndex((list) => list.includes(i))
      const start = GROUP + 0.3 + 0.012 * (after[i] - TABLE.top) / TABLE.row
      const top = mix(before[i], after[i], phaseInOut(time, start, start + 1.5))
      const s = phaseOut(time, leaves[i], leaves[i] + FLIGHT)
      if (s < 1) slots += box(TABLE.left, before[i] + 0.4, TABLE_WIDTH - 1, TABLE.row - 0.8)
      if (time < leaves[i]) continue
      const w = mix(60, TABLE_WIDTH, s)
      const fills = isKnown[i] && time >= AUTISM + 0.08 * known.indexOf(i) ? marked : place < 2 ? near : far
      strip(rows[i], mix(BALL.x - 30, TABLE.left, s), mix(BALL.y, top, s), w, TABLE.row * 0.86, fills)
      if (isMeasured[i] && s === 1) ticks += `M${n1(TABLE.left + TABLE_WIDTH + 5)} ${n1(top + TABLE.row / 2)}h.01`
    }
    const quiet = (1 - 0.62 * focus).toFixed(2)
    return (
      area(slots, COLOR.faint, 'fill-opacity="0.45"') +
      `<g opacity="${quiet}">${paint(far, COLOR.ink)}</g>` +
      paint(near, COLOR.ink) +
      paint(marked, COLOR.pink) +
      line(ticks, COLOR.soft, 3)
    )
  }

  function notes(time: number): string {
    let out = label(TABLE.left, 20, { en: 'Change in gene activity (bright: large)', ko: '유전자 활동의 변화 (밝을수록 큼)' }, { role: 'meta' })
    out += label(TABLE.left, 284, { en: 'Each row: cells with one gene altered', ko: '가로 한 줄: 유전자 하나를 바꾼 세포' }, { role: 'meta' })
    const measuring = phaseOut(time, 1.4, 1.9)
    if (measuring > 0) {
      const text = time < LEARN ? { en: 'Measured gene', ko: '측정한 유전자' } : { en: 'Gene used in training', ko: '학습에 쓴 유전자' }
      out += `<g opacity="${measuring.toFixed(2)}">${line('M20 280h.01', COLOR.soft, 4)}${label(30, 284, text, { role: 'meta' })}</g>`
    }

    const dotX = TABLE.left - 7
    known.forEach((i, k) => {
      const s = phaseOut(time, AUTISM + 0.08 * k, AUTISM + 0.08 * k + 0.4)
      if (s > 0) out += `<circle cx="${dotX}" cy="${n1(after[i] + TABLE.row / 2)}" r="${n1(2.3 * s)}" fill="${COLOR.pink}"/>`
    })
    candidates.forEach((i, k) => {
      const s = phaseOut(time, AUTISM + 2.1 + 0.12 * k, AUTISM + 2.5 + 0.12 * k)
      if (s > 0)
        out += `<circle cx="${dotX}" cy="${n1(after[i] + TABLE.row / 2)}" r="${n1(2 * s)}" fill="${COLOR.bg}" stroke="${COLOR.ink}" stroke-width="1.1"/>`
    })
    const first = phaseOut(time, AUTISM, AUTISM + 0.5)
    const groups = phaseInOut(time, AUTISM + 0.9, AUTISM + 1.6)
    const next = phaseOut(time, AUTISM + 2, AUTISM + 2.6)
    const x = TABLE.left - 17
    if (groups > 0) {
      const marks = spans.slice(0, 2).map(([a, b]) => `M${x + 4} ${n1(a)}h-4V${n1(b - 0.6)}h4`).join('')
      const name = (span: [number, number], first: Bilingual, second: Bilingual) => {
        const middle = (span[0] + span[1]) / 2
        const style = { anchor: 'end' as const, color: COLOR.ink }
        return label(x - 8, middle - 3, first, style) + label(x - 8, middle + 13, second, style)
      }
      out +=
        `<g opacity="${groups.toFixed(2)}">${line(marks, COLOR.soft, 1.1)}` +
        name(spans[0], { en: 'Synaptic', ko: '시냅스' }, { en: 'signaling (C9)', ko: '신호전달 (C9)' }) +
        name(spans[1], { en: 'Ubiquitin control in', ko: '초기 전구세포의' }, { en: 'early progenitors (C10)', ko: '유비퀴틴 조절 (C10)' }) +
        '</g>'
    }
    if (first > 0)
      out +=
        `<g opacity="${first.toFixed(2)}"><circle cx="20" cy="206" r="3.4" fill="${COLOR.pink}"/>` +
        label(30, 210, { en: 'Known autism gene,', ko: '학습에 쓰지 않은' }) +
        label(30, 226, { en: 'not used in training', ko: '자폐 유전자' }) +
        '</g>'
    if (next > 0)
      out += `<g opacity="${next.toFixed(2)}"><circle cx="20" cy="249" r="3" fill="none" stroke="${COLOR.ink}" stroke-width="1.3"/>${label(30, 253, { en: 'New candidate gene', ko: '새로운 후보 유전자' })}</g>`
    return out
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') + table(time) + ball(time) + lesson(time) + notes(time),
    caption(time) {
      if (time < LEARN)
        return { en: 'Organoids with one neurodevelopmental gene altered at a time', ko: '자폐 등 신경발달 관련 유전자를 하나씩 바꾼 뇌 오가노이드의 반응' }
      if (time < PREDICT) return { en: 'An AI model learning the measured responses', ko: '측정한 반응을 학습하는 AI 모델' }
      if (time < GROUP) return { en: 'Predicted responses for the genes that were not measured', ko: '측정하지 않은 유전자까지 예측한 반응' }
      if (time < AUTISM) return { en: 'Genes sorted into groups with similar responses', ko: '반응이 비슷한 유전자끼리 모은 그룹' }
      return {
        en: 'Two groups rich in autism genes unseen in training',
        ko: '학습에 쓰지 않은 자폐 유전자가 많이 모인 두 그룹과 새로운 후보',
      }
    },
  }
}
