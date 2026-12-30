/**
 * Perturbation-based autism gene prioritization, after NOCAP-AI (Koh et al., 2026).
 *
 * 1. Brain organoid perturbation atlas: ~3.6 million organoid cells from 40 published studies,
 *    including single-gene perturbations of autism and neurodevelopmental genes.
 * 2. AI virtual cell training: a sigmoid perturbation model fitted by gradient descent to the
 *    measured gene responses, tracking convergence from noisy initialization to measured profiles.
 * 3. Genome-wide unseen perturbation prediction: predicting cell responses to altering each of
 *    19,424 genes, most without experimental perturbation data.
 * 4. Clustering & unseen autism enrichment: K-means groups similar predicted responses; known
 *    autism genes held out from training gather in C9 (synaptic signaling) and C10 (early
 *    progenitors and ubiquitin protein control).
 * 5. Independent autism family validation: in ~90,000 people from autism-affected families, new
 *    and damaging DNA changes in C9 and C10 are more common in autistic children than in
 *    siblings without autism.
 * 6. Prioritization & scope: 343 candidate genes resembling known autism genes form a priority
 *    list for next experiments; experimental validation is still needed and the list cannot be
 *    used for diagnosis or treatment.
 */
import {
  COLOR, area, box, clamp, label, line, mean, mix, n1, normal, phase, phaseInOut, phaseOut, placeMotif, range,
  shuffle, type Bilingual, type Random, type Scene,
} from './core'
import { dot, fit, sigmoid, type Row } from './logistic'
import { MOTIF_RADIAL_GLIA } from './motifs/brain'
import { MOTIF_PERSON_BUST } from './motifs/common'
import { MOTIF_AI_VIRTUAL_CELL, MOTIF_ORGANOID_3D, MOTIF_SYNAPSE_ACTIVE } from './motifs/organoid'

const MONO = 'font-family:var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)'

const DEFS =
  MOTIF_ORGANOID_3D +
  MOTIF_AI_VIRTUAL_CELL +
  MOTIF_SYNAPSE_ACTIVE +
  MOTIF_RADIAL_GLIA +
  MOTIF_PERSON_BUST +
  `<radialGradient id="nocap-halo-pink" cx="50%" cy="50%" r="50%">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0.26"/>` +
  `<stop offset="65%" stop-color="${COLOR.pink}" stop-opacity="0.08"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0"/>` +
  `</radialGradient>` +
  `<linearGradient id="nocap-rail" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `<stop offset="15%" stop-color="${COLOR.faint}" stop-opacity="0.9"/>` +
  `<stop offset="85%" stop-color="${COLOR.faint}" stop-opacity="0.9"/>` +
  `<stop offset="100%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `</linearGradient>`

const GENES = 44
const COLUMNS = 32
const GROUPS = 5
const FEATURES = 8
const MEASURED = 10
const KNOWN_PER_GROUP = [4, 3, 1, 1, 0]
const CANDIDATES = 6
const TOTAL_PREDICTED = 19424
const LEVELS = 9

/** Editorial layout geometry on 480x300 viewBox. */
const LEFT = { x: 14, w: 188, right: 202 }
const MATRIX = { left: 234, top: 48, row: 4.4, col: 7.0, gap: 5 }
const MATRIX_W = COLUMNS * MATRIX.col
const MATRIX_H = GENES * MATRIX.row + (GROUPS - 1) * MATRIX.gap
const ORGANOID = { x: 108, y: 132, r: 42, cells: 64 }
const VCELL = { x: 108, y: 109 }
const STRIP = { x: 24, w: 168, h: 9, measured: 215, predicted: 245 }

/** Timeline in seconds (34.0s total = ~1.59x original 21.4s with 6 substantive scientific acts). */
const LEARN = 6.2
const PREDICT = 11.4
const GROUP = 16.4
const AUTISM = 18.8
const VALIDATE = 23.2
const CANDIDATE = 28.6
const END = 34.0
const FLIGHT = 0.72

const STOPS = [0, 1, 2, 4, 6, 9, 13, 18, 25, 35, 50, 75, 110, 160]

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

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

function simulate(random: Random) {
  const truth = shuffle(range(GENES).map((i) => i % GROUPS), random)
  const centres = range(GROUPS).map(() => range(FEATURES).map(() => 1.15 * normal(random)))
  const features = truth.map((g) => [1, ...centres[g].map((v) => v + 0.32 * normal(random))])
  const effect = range(COLUMNS).map(() => [-1.6, ...range(FEATURES).map(() => 0.85 * normal(random))])
  const response = features.map((x) => effect.map((w) => clamp(sigmoid(dot(w, x)) + 0.05 * normal(random))))

  // Two measured genes in every group; initial table order is random.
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
  const known = shuffle(range(GENES), random).filter(
    (i) => !measured.includes(i) && taken[truth[i]]++ < KNOWN_PER_GROUP[truth[i]]
  )
  const group = kmeans(predicted, random)
  const inputs = predicted.map((r) => [1, ...r.map((v) => v - 0.4)])
  const weights = fit(
    inputs,
    range(GENES).map((i) => (known.includes(i) ? 1 : 0)),
    range(COLUMNS + 1).map(() => 0),
    [250],
    0.5,
    0.01
  )[0]
  const score = inputs.map((v) => sigmoid(dot(weights, v)))
  const candidates = range(GENES)
    .filter((i) => !known.includes(i) && !measured.includes(i))
    .sort((a, b) => score[b] - score[a])
    .slice(0, CANDIDATES)

  const members = range(GROUPS).map((g) => range(GENES).filter((i) => group[i] === g))
  const count = (list: number[]) => list.filter((i) => known.includes(i)).length
  members.sort((a, b) => count(b) - count(a) || b.length - a.length)
  members.forEach((list) => list.sort((a, b) => score[b] - score[a]))
  const topTwo = new Set([...members[0], ...members[1]])
  const candInTopTwo = candidates.filter((i) => topTwo.has(i)).length
  const clear =
    members.every((m) => m.length >= 5) &&
    count(members[0]) + count(members[1]) >= 7 &&
    count(members[1]) >= 3 &&
    candInTopTwo >= 5
  return { response, predicted, measured, learning, known, candidates, members, clear }
}

export function create(random: Random): Scene {
  let sim = simulate(random)
  for (let i = 0; i < 60 && !sim.clear; i++) sim = simulate(random)
  const { response, predicted, measured, learning, known, candidates, members } = sim

  const isMeasured = range(GENES).map((i) => measured.includes(i))
  const isKnown = range(GENES).map((i) => known.includes(i))
  const isCandidate = range(GENES).map((i) => candidates.includes(i))
  const level = (v: number) => Math.round(clamp(v) * (LEVELS - 1))
  const rows = range(GENES).map((i) => (isMeasured[i] ? response[i] : predicted[i]).map(level))

  // Row vertical positions before and after K-means clustering.
  const before = range(GENES).map((i) => MATRIX.top + ((GROUPS - 1) * MATRIX.gap) / 2 + i * MATRIX.row)
  const after = range(GENES).map(() => 0)
  const spans: Array<[number, number]> = []
  let cursorY = MATRIX.top
  for (const list of members) {
    spans.push([cursorY, cursorY + list.length * MATRIX.row])
    for (const i of list) {
      after[i] = cursorY
      cursorY += MATRIX.row
    }
    cursorY += MATRIX.gap
  }

  // Launch schedule: first 3 measured genes slowly, remaining 7 rapidly; then 34 predicted genes.
  const leaves = range(GENES).map(() => 0)
  measured.forEach((i, k) => (leaves[i] = k < 3 ? 0.85 + 1.35 * k : 4.55 + 0.14 * (k - 3)))
  const unmeasured = shuffle(range(GENES).filter((i) => !isMeasured[i]), random)
  unmeasured.forEach((i, k) => (leaves[i] = PREDICT + 0.35 + 0.105 * k))
  const inOrder = [...measured, ...unmeasured]

  // Single organoid cells arranged on a phyllotaxis disk.
  const cells = range(ORGANOID.cells).map((k) => {
    const radius = ORGANOID.r * Math.sqrt((k + 0.5) / ORGANOID.cells)
    const angle = k * 2.39996 + 0.12 * normal(random)
    return {
      x: ORGANOID.x + radius * Math.cos(angle),
      y: ORGANOID.y + radius * Math.sin(angle),
      radius,
      column: Math.floor(random() * COLUMNS),
    }
  })

  const blank = () => range(LEVELS).map(() => '')
  const paint = (fills: string[], color: string) =>
    fills.map((d, l) => area(d, color, `fill-opacity="${mix(0.08, 0.96, l / (LEVELS - 1)).toFixed(2)}"`)).join('')
  const strip = (row: number[], x: number, top: number, w: number, h: number, fills: string[]) => {
    const c = w / COLUMNS
    row.forEach((l, j) => (fills[l] += box(x + j * c, top, c * 0.87, h)))
  }

  function learnedFloat(time: number): number[] {
    const f = phase(time, LEARN + 0.8, PREDICT - 0.65) * (STOPS.length - 1)
    const s = Math.min(STOPS.length - 2, Math.floor(f))
    return learning[s].map((v, j) => mix(v, learning[s + 1][j], f - s))
  }

  function learned(time: number): number[] {
    return learnedFloat(time).map(level)
  }

  function fitMatchPct(time: number): number {
    const pred = learnedFloat(time)
    const truth = response[measured[0]]
    const mae = mean(pred.map((v, j) => Math.abs(v - truth[j])))
    return Math.round(clamp(1 - mae * 1.45, 0.15, 0.99) * 100)
  }

  /** Active perturbation state shown in the organoid or AI virtual cell. */
  function current(time: number): { row: number[]; spread: number; gene: number } | null {
    if (time < LEARN) {
      let k = -1
      measured.forEach((i, n) => {
        if (time >= leaves[i] - 0.62) k = n
      })
      return k < 0 ? null : { row: rows[measured[k]], spread: clamp((time - leaves[measured[k]] + 0.62) / 0.62), gene: k }
    }
    if (time < PREDICT) return { row: learned(time), spread: phase(time, LEARN + 0.3, LEARN + 0.9), gene: 0 }
    const k = Math.floor((time - PREDICT - 0.25) / 0.105)
    if (k < 0) return { row: learned(time), spread: 1, gene: 0 }
    return { row: rows[unmeasured[Math.min(unmeasured.length - 1, k)]], spread: 1, gene: -1 }
  }

  /** Right panel: 44x32 gene-activity response matrix, training ticks, brackets, and markers. */
  function matrix(time: number): string {
    const focus = phaseInOut(time, AUTISM + 0.6, AUTISM + 1.4)
    const candHighlight = phaseOut(time, CANDIDATE + 0.2, CANDIDATE + 0.9)
    const near = blank()
    const far = blank()
    const marked = blank()
    let slots = ''
    let ticks = ''
    let candFrames = ''

    const originX = time < PREDICT ? ORGANOID.x : VCELL.x
    const originY = time < PREDICT ? ORGANOID.y : VCELL.y

    for (const i of inOrder) {
      const clusterIdx = members.findIndex((list) => list.includes(i))
      const sortStart = GROUP + 0.2 + 0.011 * ((after[i] - MATRIX.top) / MATRIX.row)
      const top = mix(before[i], after[i], phaseInOut(time, sortStart, sortStart + 1.45))
      const s = phaseOut(time, leaves[i], leaves[i] + FLIGHT)
      if (s < 1) slots += box(MATRIX.left, before[i] + 0.45, MATRIX_W - 0.8, MATRIX.row - 0.9)
      if (time < leaves[i]) continue
      const w = mix(54, MATRIX_W, s)
      const knownOrder = known.indexOf(i)
      const litKnown = isKnown[i] && time >= AUTISM + 0.08 * knownOrder
      const fills = litKnown ? marked : clusterIdx < 2 ? near : far
      strip(rows[i], mix(originX - 27, MATRIX.left, s), mix(originY, top, s), w, MATRIX.row * 0.84, fills)
      if (isMeasured[i] && s === 1) {
        ticks += `M${n1(MATRIX.left + MATRIX_W + 4.5)} ${n1(top + MATRIX.row / 2)}h.01`
      }
      if (isCandidate[i] && candHighlight > 0 && s === 1) {
        const cOrder = candidates.indexOf(i)
        const cIn = phaseOut(time, CANDIDATE + 0.12 * cOrder, CANDIDATE + 0.45 + 0.12 * cOrder)
        if (cIn > 0) {
          candFrames += rbox(
            MATRIX.left - 1,
            top - 0.05,
            MATRIX_W + 2,
            MATRIX.row - 0.5,
            1,
            'none',
            `stroke="${COLOR.ink}" stroke-width="0.7" stroke-opacity="${(0.46 * cIn).toFixed(2)}"`
          )
        }
      }
    }

    // Matrix frame card + header + visual 5-step intensity scale (valid on dark & light ground).
    const cardFrame = rbox(
      MATRIX.left - 4,
      MATRIX.top - 4,
      MATRIX_W + 14,
      MATRIX_H + 8,
      6,
      COLOR.faint,
      `fill-opacity="0.10" stroke="${COLOR.faint}" stroke-width="0.9"`
    )

    const scaleX = 401
    const scaleSwatches = range(5)
      .map((s) =>
        rbox(scaleX + s * 6.5, 30.5, 5.2, 5.2, 1, COLOR.ink, `fill-opacity="${mix(0.10, 0.94, s / 4).toFixed(2)}"`)
      )
      .join('')
    const header =
      label(
        MATRIX.left - 4,
        23,
        time < PREDICT
          ? { en: 'Gene activity changes', ko: '유전자 활동 변화 행렬' }
          : time < GROUP
            ? { en: 'Measured & predicted responses', ko: '측정 및 예측 반응 행렬' }
            : { en: 'Clustered perturbation responses', ko: '유사 반응별 유전자 그룹' },
        { color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }
      ) +
      label(scaleX - 4, 36, { en: 'Small', ko: '작음' }, { anchor: 'end', color: COLOR.dim, extra: 'style="font-size:9px"' }) +
      scaleSwatches +
      label(scaleX + 35, 36, { en: 'Large', ko: '큼' }, { color: COLOR.dim, extra: 'style="font-size:9px"' })

    // Cluster divider tags & C9/C10 brackets on the left gutter of the matrix.
    const bracketsIn = phaseInOut(time, AUTISM + 0.5, AUTISM + 1.2)
    let gutter = ''
    const dotX = MATRIX.left - 9
    known.forEach((i, k) => {
      const s = phaseOut(time, AUTISM + 0.08 * k, AUTISM + 0.08 * k + 0.36)
      if (s > 0) {
        gutter += `<circle cx="${dotX}" cy="${n1(after[i] + MATRIX.row / 2)}" r="${n1(2.2 * s)}" fill="${COLOR.pink}"/>`
      }
    })
    candidates.forEach((i, k) => {
      const s = phaseOut(time, CANDIDATE + 0.12 * k, CANDIDATE + 0.45 + 0.12 * k)
      if (s > 0) {
        gutter += `<circle cx="${dotX}" cy="${n1(after[i] + MATRIX.row / 2)}" r="${n1(2.0 * s)}" fill="${COLOR.bg}" stroke="${COLOR.ink}" stroke-width="1.15"/>`
      }
    })

    if (bracketsIn > 0) {
      const bx = MATRIX.left - 18
      const bracketPaths = spans
        .slice(0, 2)
        .map(([a, b]) => `M${bx + 4} ${n1(a + 0.5)}h-4V${n1(b - 1.1)}h4`)
        .join('')
      gutter += fade(bracketsIn, line(bracketPaths, COLOR.pink, 1.25))
    }

    // Subtle training-tick legend & bottom caption under matrix.
    const footRight =
      label(MATRIX.left - 4, 282, { en: 'Each row: one altered gene', ko: '가로 한 줄: 유전자 하나 변경' }, { role: 'meta', color: COLOR.dim }) +
      fade(
        phaseOut(time, 1.4, 2.0),
        line(`M${MATRIX.left + MATRIX_W + 4.5} 278.5h.01`, COLOR.soft, 3.2) +
          label(
            MATRIX.left + MATRIX_W - 2,
            282,
            time < LEARN ? { en: 'Measured', ko: '측정' } : { en: 'Training', ko: '학습' },
            { anchor: 'end', role: 'meta', color: COLOR.soft }
          )
      )

    const quiet = (1 - 0.64 * focus).toFixed(2)
    return (
      cardFrame +
      header +
      area(slots, COLOR.faint, 'fill-opacity="0.38"') +
      `<g opacity="${quiet}">${paint(far, COLOR.ink)}</g>` +
      paint(near, COLOR.ink) +
      paint(marked, COLOR.pink) +
      candFrames +
      line(ticks, COLOR.soft, 2.6) +
      gutter +
      footRight
    )
  }

  /** Act 1 (0–6.2s): Brain organoid perturbation atlas (40 studies, ~3.6M cells, one dot = one cell). */
  function actOrganoid(time: number): string {
    const shown = phaseOut(time, 0, 0.4) * (1 - phaseInOut(time, LEARN - 0.35, LEARN + 0.3))
    if (shown <= 0) return ''
    const now = current(time)

    let dotsMarkup = ''
    for (const c of cells) {
      const reached = now ? clamp((now.spread * 1.32 * ORGANOID.r - c.radius) / 11 + (now.spread >= 1 ? 1 : 0)) : 0
      const light = now ? mix(0.20, 0.20 + 0.80 * (now.row[c.column] / (LEVELS - 1)), reached) : 0.20
      dotsMarkup += `<circle cx="${n1(c.x)}" cy="${n1(c.y)}" r="3.4" fill="${COLOR.ink}" fill-opacity="${light.toFixed(2)}"/>`
    }

    const doneCount = measured.filter((i) => time >= leaves[i]).length
    const letter = now && now.gene >= 0 ? 'ABC'[now.gene] : undefined
    const badgeText: Bilingual =
      !now
        ? { en: 'Human brain organoid', ko: '인간 뇌 오가노이드' }
        : letter
          ? { en: `Gene ${letter} altered`, ko: `유전자 ${letter} 변경` }
          : { en: 'Neurodevelopmental genes', ko: '신경발달 유전자 변경' }

    // 10 measured perturbation progress pips
    const pipW = 11.5
    const pipGap = 3.2
    const pipsStart = LEFT.x + 10
    const pips = range(MEASURED)
      .map((k) => {
        const active = k < doneCount
        return rbox(
          pipsStart + k * (pipW + pipGap),
          246,
          pipW,
          6.5,
          2,
          active ? COLOR.pink : COLOR.faint,
          `fill-opacity="${active ? '0.88' : '0.45'}"`
        )
      })
      .join('')

    return fade(
      shown,
      label(LEFT.x, 23, { en: 'Brain organoid atlas', ko: '뇌 오가노이드 자료' }, { color: COLOR.ink, role: 'head' }) +
        label(LEFT.x, 38, { en: '40 studies, ~3.6M organoid cells', ko: '연구 40편, 세포 약 360만 개' }, { role: 'meta', color: COLOR.soft }) +
        // Main organoid stage card
        rbox(LEFT.x, 44, LEFT.w, 174, 6, COLOR.faint, `fill-opacity="0.12" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        // Perturbation status pill
        rbox(LEFT.x + 26, 53, LEFT.w - 52, 17, 8.5, now ? COLOR.pink : COLOR.faint, `fill-opacity="${now ? '0.16' : '0.32'}" stroke="${now ? COLOR.pink : COLOR.dim}" stroke-opacity="0.55" stroke-width="0.85"`) +
        label(ORGANOID.x, 65, badgeText, { anchor: 'middle', color: now ? COLOR.ink : COLOR.soft, extra: 'style="font-size:9.8px;font-weight:500"' }) +
        placeMotif('m-organoid-3d', ORGANOID.x, ORGANOID.y, 0.125, { opacity: 0.28 }) +
        dotsMarkup +
        // Mandatory dot-to-cell legend
        `<circle cx="${LEFT.x + 42}" cy="202.5" r="3" fill="${COLOR.ink}" fill-opacity="0.72"/>` +
        label(LEFT.x + 50, 206, { en: 'One dot = one cell', ko: '점 하나가 세포 하나' }, { role: 'meta', color: COLOR.soft }) +
        // Measured perturbation tracker card
        rbox(LEFT.x, 224, LEFT.w, 42, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(LEFT.x + 10, 239, { en: 'Measured perturbations', ko: '측정한 유전자 변경' }, { role: 'meta', color: COLOR.soft }) +
        label(LEFT.right - 10, 239, `${doneCount} / ${MEASURED}`, { anchor: 'end', role: 'meta', color: COLOR.pink, extra: 'style="font-weight:600"' }) +
        pips +
        label(LEFT.x, 282, { en: 'Single-gene edits in organoids', ko: '오가노이드에서 유전자 하나씩 변경' }, { role: 'meta', color: COLOR.dim })
    )
  }

  /** Act 2 & 3 (6.2–16.4s): AI virtual cell training & 19,424-gene unseen perturbation prediction. */
  function actVirtualCell(time: number): string {
    const shown = phaseInOut(time, LEARN - 0.1, LEARN + 0.45) * (1 - phaseInOut(time, GROUP - 0.1, GROUP + 0.45))
    if (shown <= 0) return ''
    const isPred = phaseInOut(time, PREDICT - 0.2, PREDICT + 0.35)
    const now = current(time)
    const pulse = now ? mean(now.row) / (LEVELS - 1) : 0.45

    // Top AI virtual cell card (persists seamlessly across Act 2 and Act 3)
    const topCard =
      label(LEFT.x, 23, { en: 'AI virtual cell', ko: 'AI 가상세포' }, { color: COLOR.ink, role: 'head' }) +
      fade(
        1 - isPred,
        label(LEFT.x, 38, { en: 'Learning measured responses', ko: '측정한 유전자 반응 학습' }, { role: 'meta', color: COLOR.soft })
      ) +
      fade(
        isPred,
        label(LEFT.x, 38, { en: 'Predicting 19,424 gene edits', ko: '유전자 19,424개 변경 반응 예측' }, { role: 'meta', color: COLOR.pink })
      ) +
      rbox(LEFT.x, 44, LEFT.w, 128, 6, COLOR.faint, `fill-opacity="0.12" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      `<circle cx="${n1(VCELL.x + 12)}" cy="${n1(VCELL.y)}" r="${n1(44 + 8 * pulse)}" fill="url(#nocap-halo-pink)"/>` +
      placeMotif('m-ai-virtual-cell', VCELL.x, VCELL.y, 0.72, { color: COLOR.pink, opacity: 0.94 }) +
      fade(
        1 - isPred,
        label(VCELL.x, 162, { en: 'Fitting response weights', ko: '측정 자료로 모델 가중치 학습' }, { anchor: 'middle', role: 'meta', color: COLOR.soft })
      ) +
      fade(
        isPred,
        label(VCELL.x, 162, { en: 'Predicting unmeasured genes', ko: '실험 자료 없는 유전자 반응 예측' }, { anchor: 'middle', role: 'meta', color: COLOR.pink })
      )

    // Act 2 bottom card: live gradient-descent learning comparison + real computed match %
    const learnCardOp = phaseOut(time, LEARN + 0.35, LEARN + 0.85) * (1 - phaseOut(time, PREDICT - 0.25, PREDICT + 0.15))
    let learnCard = ''
    if (learnCardOp > 0) {
      const fills = blank()
      strip(rows[measured[0]], STRIP.x, STRIP.measured, STRIP.w, STRIP.h, fills)
      strip(learned(time), STRIP.x, STRIP.predicted, STRIP.w, STRIP.h, fills)
      const pct = fitMatchPct(time)
      learnCard = fade(
        learnCardOp,
        rbox(LEFT.x, 178, LEFT.w, 88, 6, COLOR.faint, `fill-opacity="0.15" stroke="${COLOR.faint}" stroke-width="0.9"`) +
          label(STRIP.x, 194, { en: 'Model training', ko: '모델 학습 수렴' }, { role: 'meta', color: COLOR.ink, extra: 'style="font-weight:600"' }) +
          label(STRIP.x + STRIP.w, 194, { en: `Match ${pct}%`, ko: `일치도 ${pct}%` }, { anchor: 'end', role: 'meta', color: COLOR.pink, extra: 'style="font-weight:600"' }) +
          label(STRIP.x, STRIP.measured - 4, { en: 'Measured response', ko: '측정한 반응' }, { role: 'meta', color: COLOR.soft }) +
          rbox(STRIP.x - 1, STRIP.measured - 1, STRIP.w + 2, STRIP.h + 2, 1.5, 'none', `stroke="${COLOR.faint}" stroke-width="0.85"`) +
          label(STRIP.x, STRIP.predicted - 4, { en: 'AI predicted response', ko: 'AI 예측 반응' }, { role: 'meta', color: COLOR.soft }) +
          rbox(STRIP.x - 1, STRIP.predicted - 1, STRIP.w + 2, STRIP.h + 2, 1.5, 'none', `stroke="${COLOR.pink}" stroke-opacity="0.55" stroke-width="0.85"`) +
          paint(fills, COLOR.ink)
      )
    }

    // Act 3 bottom card: genome-wide prediction progress (0 -> 19,424 genes)
    const predCardOp = phaseOut(time, PREDICT + 0.1, PREDICT + 0.5)
    let predCard = ''
    if (predCardOp > 0) {
      const prog = phaseOut(time, PREDICT + 0.35, GROUP - 0.55)
      const count = Math.round(TOTAL_PREDICTED * prog).toLocaleString('en-US')
      predCard = fade(
        predCardOp,
        rbox(LEFT.x, 178, LEFT.w, 88, 6, COLOR.faint, `fill-opacity="0.15" stroke="${COLOR.faint}" stroke-width="0.9"`) +
          label(STRIP.x, 196, { en: 'Predicted gene perturbations', ko: '반응을 예측한 유전자' }, { role: 'meta', color: COLOR.soft }) +
          label(STRIP.x, 221, count, { color: COLOR.pink, extra: `style="${MONO};font-size:17px;font-weight:700"` }) +
          label(STRIP.x + STRIP.w, 221, { en: 'of 19,424 genes', ko: '/ 19,424개' }, { anchor: 'end', role: 'meta', color: COLOR.dim }) +
          rbox(STRIP.x, 231, STRIP.w, 7, 3.5, COLOR.faint, 'fill-opacity="0.45"') +
          (prog > 0.01 ? rbox(STRIP.x, 231, Math.max(6, STRIP.w * prog), 7, 3.5, COLOR.pink) : '') +
          label(STRIP.x, 255, { en: 'Most had no experimental data', ko: '대부분 실험 자료가 없던 유전자' }, { role: 'meta', color: COLOR.dim })
      )
    }

    const footer = label(
      LEFT.x,
      282,
      time < PREDICT
        ? { en: 'Trained on measured organoid genes', ko: '측정한 오가노이드 유전자로 학습' }
        : { en: 'Predicting unseen gene responses', ko: '실험 없는 유전자 반응까지 예측' },
      { role: 'meta', color: COLOR.dim }
    )

    return fade(shown, topCard + learnCard + predCard + footer)
  }

  /** Act 4a (16.4–18.8s): Grouping predicted responses by similarity (K-means transition). */
  function actGrouping(time: number): string {
    const shown = phaseOut(time, GROUP + 0.15, GROUP + 0.6) * (1 - phaseInOut(time, AUTISM - 0.1, AUTISM + 0.35))
    if (shown <= 0) return ''
    const sortProg = phaseInOut(time, GROUP + 0.25, AUTISM - 0.35)

    const bars = members
      .map((list, idx) => {
        const y = 96 + idx * 28
        const w = (list.length / 13) * 116 * sortProg
        return (
          label(LEFT.x + 12, y + 11, { en: `Group ${idx + 1}`, ko: `그룹 ${idx + 1}` }, { role: 'meta', color: COLOR.soft }) +
          rbox(LEFT.x + 64, y + 3, 112, 9, 3, COLOR.faint, 'fill-opacity="0.35"') +
          (w > 1 ? rbox(LEFT.x + 64, y + 3, Math.min(112, w), 9, 3, COLOR.soft, 'fill-opacity="0.72"') : '')
        )
      })
      .join('')

    return fade(
      shown,
      label(LEFT.x, 23, { en: 'Grouping similar responses', ko: '비슷한 반응끼리 분류' }, { color: COLOR.ink, role: 'head' }) +
        label(LEFT.x, 38, { en: 'Clustering 19,424 gene profiles', ko: '19,424개 예측 반응을 묶어 정렬' }, { role: 'meta', color: COLOR.soft }) +
        rbox(LEFT.x, 44, LEFT.w, 222, 6, COLOR.faint, `fill-opacity="0.12" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(LEFT.x + 12, 68, { en: 'Predicted response clusters', ko: '예측 반응 유사도 기반 그룹' }, { role: 'meta', color: COLOR.ink, extra: 'style="font-weight:600"' }) +
        line(`M${LEFT.x + 12} 79H${LEFT.right - 12}`, COLOR.faint, 0.85) +
        bars +
        label(LEFT.x + 12, 248, { en: 'Next: test where unseen', ko: '다음: 학습에 안 쓴 자폐 유전자가' }, { role: 'meta', color: COLOR.dim }) +
        label(LEFT.x + 12, 261, { en: 'autism genes land', ko: '어디에 모이는지 확인' }, { role: 'meta', color: COLOR.dim })
    )
  }

  /** Curved leader line connecting a left-stage card right edge to a matrix cluster bracket. */
  function leader(fromY: number, span: [number, number]): string {
    const toY = (span[0] + span[1]) / 2
    const x0 = LEFT.right + 1
    const x1 = MATRIX.left - 19
    const xm = (x0 + x1) / 2
    return line(`M${x0} ${n1(fromY)}C${n1(xm)} ${n1(fromY)} ${n1(xm)} ${n1(toY)} ${x1} ${n1(toY)}`, COLOR.pink, 1, 'opacity="0.65"')
  }

  /** Act 4b (18.8–23.2s): Unseen known autism genes gather in C9 (synapses) and C10 (progenitors/ubiquitin). */
  function actClustersDetail(time: number): string {
    const shown = phaseOut(time, AUTISM + 0.15, AUTISM + 0.65) * (1 - phaseInOut(time, VALIDATE - 0.15, VALIDATE + 0.4))
    if (shown <= 0) return ''
    const c9In = phaseOut(time, AUTISM + 0.55, AUTISM + 1.1)
    const c10In = phaseOut(time, AUTISM + 1.1, AUTISM + 1.7)

    // Mini ubiquitin-tagged protein vector for C10 card
    const ubIcon =
      rbox(44, 198, 9, 13, 2.5, COLOR.faint, `stroke="${COLOR.soft}" stroke-width="0.9"`) +
      line('M48.5 198V192', COLOR.pink, 1.1) +
      `<circle cx="48.5" cy="187" r="5.5" fill="${COLOR.pink}" fill-opacity="0.22" stroke="${COLOR.pink}" stroke-width="0.95"/>` +
      label(48.5, 189.8, 'Ub', { anchor: 'middle', color: COLOR.ink, extra: `style="${MONO};font-size:6.8px;font-weight:700"` })

    return fade(
      shown,
      label(LEFT.x, 23, { en: 'Unseen autism clusters', ko: '자폐 유전자가 모인 두 그룹' }, { color: COLOR.ink, role: 'head' }) +
        label(LEFT.x, 38, { en: 'Known genes not in training', ko: '학습에 안 쓴 알려진 자폐 유전자' }, { role: 'meta', color: COLOR.soft }) +
        // C9 detailed card
        fade(
          c9In,
          rbox(LEFT.x, 44, LEFT.w, 84, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.pink}" stroke-opacity="0.48" stroke-width="0.95"`) +
            rbox(LEFT.x + 10, 53, 26, 15, 7.5, COLOR.pink, 'fill-opacity="0.20"') +
            label(LEFT.x + 23, 64, 'C9', { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:10px;font-weight:700"' }) +
            label(LEFT.x + 42, 64.5, { en: 'Synaptic signaling', ko: '시냅스 신호전달' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
            placeMotif('m-synapse-active', LEFT.x + 23, 100, 0.25, { color: COLOR.pink }) +
            label(LEFT.x + 46, 93, { en: 'Works at synapses where', ko: '신경세포가 시냅스에서' }, { role: 'meta', color: COLOR.soft }) +
            label(LEFT.x + 46, 108, { en: 'nerve cells pass signals', ko: '신호를 주고받는 기능' }, { role: 'meta', color: COLOR.soft }) +
            leader(86, spans[0])
        ) +
        // C10 detailed card
        fade(
          c10In,
          rbox(LEFT.x, 136, LEFT.w, 88, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.pink}" stroke-opacity="0.48" stroke-width="0.95"`) +
            rbox(LEFT.x + 10, 145, 30, 15, 7.5, COLOR.pink, 'fill-opacity="0.20"') +
            label(LEFT.x + 25, 156, 'C10', { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:10px;font-weight:700"' }) +
            label(LEFT.x + 46, 156.5, { en: 'Early progenitors', ko: '초기 전구세포' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
            placeMotif('m-radial-glia', LEFT.x + 17, 195, 0.102, { color: COLOR.pink }) +
            ubIcon +
            label(LEFT.x + 46, 185, { en: 'Active in progenitor cells;', ko: '신경세포 생성 전구세포 활성,' }, { role: 'meta', color: COLOR.soft }) +
            label(LEFT.x + 46, 200, { en: 'ubiquitin protein control', ko: '유비퀴틴으로 단백질 조절' }, { role: 'meta', color: COLOR.soft }) +
            leader(180, spans[1])
        ) +
        // Legend pill
        rbox(LEFT.x, 232, LEFT.w, 34, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        `<circle cx="${LEFT.x + 14}" cy="249" r="3.2" fill="${COLOR.pink}"/>` +
        label(LEFT.x + 24, 253, { en: 'Known autism gene (unseen)', ko: '학습에 안 쓴 자폐 유전자' }, { role: 'meta', color: COLOR.ink }) +
        label(LEFT.x, 282, { en: 'Holdout test on known autism genes', ko: '학습 제외 자폐 유전자의 그룹 집중도' }, { role: 'meta', color: COLOR.dim })
    )
  }

  /** Act 5 & 6 (23.2–34.0s & Infinity): ~90,000-person family validation + 343 candidates & scope. */
  function actValidationAndCandidates(time: number): string {
    const shown = phaseOut(time, VALIDATE + 0.1, VALIDATE + 0.6)
    if (shown <= 0) return ''
    const candPhase = phaseInOut(time, CANDIDATE, CANDIDATE + 0.65)
    const barCase = phaseOut(time, VALIDATE + 0.9, VALIDATE + 1.9)
    const barSib = phaseOut(time, VALIDATE + 1.35, VALIDATE + 2.25)

    // Header transitions from Validation (Act 5) to 343 Candidates (Act 6 / Infinity)
    const header =
      fade(
        1 - candPhase,
        label(LEFT.x, 23, { en: 'Autism family validation', ko: '자폐인 가족 코호트 검증' }, { color: COLOR.ink, role: 'head' }) +
          label(LEFT.x, 38, { en: '~90,000 people in families', ko: '자폐인이 있는 가족 약 9만 명' }, { role: 'meta', color: COLOR.soft })
      ) +
      fade(
        candPhase,
        label(LEFT.x, 23, { en: '343 autism candidate genes', ko: '자폐 후보 유전자 343개' }, { color: COLOR.ink, role: 'head' }) +
          label(LEFT.x, 38, { en: 'From 19,424 predicted profiles', ko: '19,424개 예측 반응에서 선별' }, { role: 'meta', color: COLOR.soft })
      )

    // Block A (y=44..102): Compact C9 & C10 cluster summary with curved leaders to matrix brackets
    const blockA =
      rbox(LEFT.x, 44, LEFT.w, 58, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      rbox(LEFT.x + 8, 52, 24, 15, 7.5, COLOR.pink, 'fill-opacity="0.20"') +
      label(LEFT.x + 20, 63, 'C9', { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:700"' }) +
      label(LEFT.x + 38, 63.5, { en: 'Synaptic signaling', ko: '시냅스 신호전달' }, { role: 'meta', color: COLOR.ink, extra: 'style="font-weight:600"' }) +
      line(`M${LEFT.x + 8} 73H${LEFT.right - 8}`, COLOR.faint, 0.8, 'opacity="0.75"') +
      rbox(LEFT.x + 8, 79, 28, 15, 7.5, COLOR.pink, 'fill-opacity="0.20"') +
      label(LEFT.x + 22, 90, 'C10', { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:700"' }) +
      label(LEFT.x + 42, 90.5, { en: 'Progenitors, ubiquitin', ko: '초기 전구세포, 유비퀴틴' }, { role: 'meta', color: COLOR.ink, extra: 'style="font-weight:600"' }) +
      leader(59.5, spans[0]) +
      leader(86.5, spans[1])

    // Act 5 Spacious Validation Card (y=108..266), crossfades cleanly into compact Block B in Act 6
    const valFullOp = 1 - candPhase
    let valFull = ''
    if (valFullOp > 0) {
      const trackX = LEFT.x + 10
      const trackW = LEFT.w - 20
      const icons =
        placeMotif('m-person-bust', LEFT.x + 20, 130, 0.062, { color: COLOR.dim }) +
        placeMotif('m-person-bust', LEFT.x + 33, 130, 0.062, { color: COLOR.dim }) +
        placeMotif('m-person-bust', LEFT.x + 47, 132, 0.054, { color: COLOR.pink }) +
        placeMotif('m-person-bust', LEFT.x + 59, 132, 0.054, { color: COLOR.soft })

      valFull = fade(
        valFullOp,
        rbox(LEFT.x, 108, LEFT.w, 158, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
          icons +
          label(LEFT.right - 10, 128, { en: '~90,000 people', ko: '가족 약 9만 명' }, { anchor: 'end', color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
          label(LEFT.right - 10, 141, { en: 'in autism families', ko: '유전체 자료 검증' }, { anchor: 'end', role: 'meta', color: COLOR.dim }) +
          line(`M${trackX} 150H${LEFT.right - 10}`, COLOR.faint, 0.85) +
          label(trackX, 165, { en: 'New damaging DNA changes', ko: 'C9, C10 손상 새 유전변이' }, { role: 'meta', color: COLOR.soft }) +
          label(trackX, 177, { en: 'in C9 & C10 genes', ko: '보유 빈도 비교' }, { role: 'meta', color: COLOR.dim }) +
          // Autistic children bar
          label(trackX, 196, { en: 'Autistic children', ko: '자폐인' }, { role: 'meta', color: COLOR.pink, extra: 'style="font-weight:600"' }) +
          label(LEFT.right - 10, 196, { en: 'Higher', ko: '더 많음' }, { anchor: 'end', role: 'meta', color: COLOR.pink }) +
          rbox(trackX, 202, trackW, 9, 3, COLOR.faint, 'fill-opacity="0.40"') +
          (barCase > 0.01 ? rbox(trackX, 202, trackW * 0.80 * barCase, 9, 3, COLOR.pink) : '') +
          // Siblings without autism bar
          label(trackX, 226, { en: 'Siblings without autism', ko: '비자폐 형제자매' }, { role: 'meta', color: COLOR.soft }) +
          label(LEFT.right - 10, 226, { en: 'Lower', ko: '더 적음' }, { anchor: 'end', role: 'meta', color: COLOR.dim }) +
          rbox(trackX, 232, trackW, 9, 3, COLOR.faint, 'fill-opacity="0.40"') +
          (barSib > 0.01 ? rbox(trackX, 232, trackW * 0.44 * barSib, 9, 3, COLOR.soft, 'fill-opacity="0.78"') : '') +
          label(trackX, 256, { en: 'Confirmed in human family data', ko: '독립적인 가족 유전체 근거 확인' }, { role: 'meta', color: COLOR.dim })
      )
    }

    // Act 6 & Infinity: Compact Validation Card (Block B, y=108..182) + 343 Candidates & Scope Card (Block C, y=188..266)
    let actSixBlocks = ''
    if (candPhase > 0) {
      const ix = LEFT.x + 10
      const ir = LEFT.right - 10
      const bTrackX = LEFT.x + 56
      const bTrackW = 82
      const blockB =
        rbox(LEFT.x, 108, LEFT.w, 74, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(ix, 123, { en: '~90,000 family data', ko: '가족 약 9만 명 검증' }, { role: 'meta', color: COLOR.ink, extra: 'style="font-weight:600"' }) +
        placeMotif('m-person-bust', ir - 17, 119, 0.048, { color: COLOR.pink }) +
        placeMotif('m-person-bust', ir - 6, 119, 0.048, { color: COLOR.soft }) +
        label(ix, 136, { en: 'New damaging C9/C10 changes', ko: 'C9, C10 손상 새 유전변이' }, { color: COLOR.dim, extra: 'style="font-size:9.3px"' }) +
        // Compact autistic children bar
        label(ix, 152, { en: 'Autistic', ko: '자폐인' }, { color: COLOR.pink, extra: 'style="font-size:10px;font-weight:600"' }) +
        rbox(bTrackX, 144.5, bTrackW, 7.5, 2.5, COLOR.faint, 'fill-opacity="0.38"') +
        rbox(bTrackX, 144.5, bTrackW * 0.80, 7.5, 2.5, COLOR.pink) +
        label(ir, 152, { en: 'More', ko: '많음' }, { anchor: 'end', color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
        // Compact siblings bar
        label(ix, 170, { en: 'Siblings', ko: '형제자매' }, { color: COLOR.soft, extra: 'style="font-size:10px"' }) +
        rbox(bTrackX, 162.5, bTrackW, 7.5, 2.5, COLOR.faint, 'fill-opacity="0.38"') +
        rbox(bTrackX, 162.5, bTrackW * 0.44, 7.5, 2.5, COLOR.soft, 'fill-opacity="0.78"') +
        label(ir, 170, { en: 'Less', ko: '적음' }, { anchor: 'end', color: COLOR.dim, extra: 'style="font-size:9.5px"' })

      const blockC =
        rbox(LEFT.x, 188, LEFT.w, 78, 6, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.pink}" stroke-opacity="0.45" stroke-width="0.95"`) +
        `<circle cx="${ix + 4}" cy="202.5" r="3" fill="${COLOR.pink}"/>` +
        label(ix + 13, 206, { en: 'Known autism gene (unseen)', ko: '학습에 안 쓴 자폐 유전자' }, { role: 'meta', color: COLOR.soft }) +
        `<circle cx="${ix + 4}" cy="220.5" r="3" fill="${COLOR.bg}" stroke="${COLOR.ink}" stroke-width="1.35"/>` +
        label(ix + 13, 224, { en: '343 new candidate genes', ko: '새 후보 유전자 343개' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
        line(`M${ix} 233H${ir}`, COLOR.faint, 0.85) +
        label(ix, 246, { en: 'Priority list for next tests', ko: '다음 실험 대상을 고르는 목록' }, { role: 'meta', color: COLOR.soft }) +
        label(ix, 259, { en: 'Not for diagnosis or treatment', ko: '진단이나 치료에 쓸 수 없음' }, { color: COLOR.dim, extra: 'style="font-size:9.5px"' })

      actSixBlocks = fade(candPhase, blockB + blockC)
    }

    const footer = label(
      LEFT.x,
      282,
      time < CANDIDATE
        ? { en: 'New damaging C9/C10 variants', ko: 'C9, C10 유전자의 새로운 유해 변이' }
        : { en: 'Each candidate needs lab testing', ko: '후보별 실험 검증 필요' },
      { role: 'meta', color: COLOR.dim }
    )

    return fade(shown, header + blockA + valFull + actSixBlocks + footer)
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') +
      matrix(time) +
      actOrganoid(time) +
      actVirtualCell(time) +
      actGrouping(time) +
      actClustersDetail(time) +
      actValidationAndCandidates(time),
    caption(time) {
      if (time < LEARN) {
        return {
          en: 'Altering neurodevelopmental genes in 3.6M organoid cells',
          ko: '뇌 오가노이드 360만 세포에서 유전자별 변경 반응 측정',
        }
      }
      if (time < PREDICT) {
        return {
          en: 'An AI virtual cell learns from the measured gene responses',
          ko: '측정한 유전자 활동 변화를 학습하는 AI 가상세포',
        }
      }
      if (time < GROUP) {
        return {
          en: 'AI predicts responses for 19,424 genes, mostly unmeasured',
          ko: '실험 자료가 없던 유전자 포함 19,424개의 반응 예측',
        }
      }
      if (time < AUTISM) {
        return {
          en: 'Grouping the 19,424 genes by similar predicted responses',
          ko: '예측한 반응이 비슷한 유전자끼리 묶어 그룹 분류',
        }
      }
      if (time < VALIDATE) {
        return {
          en: 'Unseen autism genes gather in C9 and C10 response groups',
          ko: '학습에 안 쓴 자폐 유전자가 C9과 C10 두 그룹에 집중',
        }
      }
      if (time < CANDIDATE) {
        return {
          en: 'Family data (~90,000): more C9 and C10 changes in autism',
          ko: '가족 약 9만 명 자료에서 C9, C10 손상 변이가 자폐인에 더 많음',
        }
      }
      return {
        en: '343 candidates to test next; not for diagnosis or treatment',
        ko: '다음 실험 후보 343개 선별, 진단이나 치료에는 사용 불가',
      }
    },
  }
}
