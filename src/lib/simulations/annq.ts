/**
 * Annotation uncertainty as a measure of change, after AnnQ (Lee, Byeon et al., 2026).
 *
 * 1. Reference cell-state map & probability profiles (Fezf2 cortex): a softmax classifier fitted
 *    by gradient descent to three developing-cortex neuron types (SCPN, CThPN, CPN) assigns each
 *    cell probabilities across all types. Standard pipelines keep only the best label ("SCPN")
 *    and discard the remaining distribution.
 * 2. Four AnnQ uncertainty features: without Fezf2, SCPN neurons drift toward CThPN/CPN without
 *    forming a new cluster or sharply altering type shares, yet their four probability features
 *    (top probability, top-to-second gap, second/top ratio, normalized entropy) shift clearly.
 * 3. Out-of-reference score & Fezf2 dosage (20% vs 42%): squared Mahalanobis distance from normal
 *    SCPN probability profiles (covariance shrunk by 0.1 toward its diagonal) orders the cells;
 *    42% of cells lacking Fezf2 have no clear type vs 20% missing only one copy (G1 in the paper).
 * 4. Breast cancer against a normal atlas (luminal cell): with no cancer cells in the atlas,
 *    patient cancer cells are named luminal cell; high-AnnQ cells lose normal luminal features
 *    while activating cell movement and stress genes.
 * 5. Synthesis & scope caveat: side-by-side summary of both studies and the atlas-dependence note.
 */
import {
  COLOR, HALO, clamp, dots, label, line, mean, mix, n1, normal, phase, phaseInOut, phaseOut, range,
  type Bilingual, type Random, type Scene,
} from './core'

type Point = [number, number]
interface Cell { at: Point; p: number[]; feat: number[]; score: number }
interface CancerCell { at: Point; score: number; flagged: boolean }

const MONO = 'font-family:var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)'

const DEFS =
  `<clipPath id="annq-map-clip"><rect x="14" y="42" width="234" height="222" rx="6"/></clipPath>` +
  `<clipPath id="annq-breast-clip"><rect x="14" y="48" width="214" height="158" rx="6"/></clipPath>` +
  `<clipPath id="annq-mini-left"><rect x="24" y="88" width="200" height="66" rx="4"/></clipPath>` +
  `<clipPath id="annq-mini-right"><rect x="256" y="88" width="200" height="66" rx="4"/></clipPath>` +
  `<radialGradient id="annq-pink-glow" cx="50%" cy="50%" r="50%">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0.34"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0"/>` +
  `</radialGradient>`

/** Neuron types of the Fezf2 case study, named verbatim as in the paper. */
const TYPES = ['SCPN', 'CThPN', 'CPN']
const CENTERS: Point[] = [[74, 178], [178, 96], [186, 212]]
const NAMES: Point[] = [[74, 226], [178, 60], [186, 253]]
const SPREAD = 11.5
const ATLAS = 42
const CELLS = 50
const DRIFT = [0.18, 0.56]
const SHRINK = 0.1
const NORMAL_BELOW = 0.9

/** Cells without a clear type in the paper: 20% after 1-copy loss, 42% without Fezf2. The normal row is illustrative. */
const TARGET_ABOVE = [5, 10, 21]

/** Left map & right panel geometry (Acts 1-3). */
const MAP = { x: 14, y: 42, w: 234, h: 222 }
const RP = { x: 260, w: 206, right: 466 }
const SCORE_PLOT = { left: 268, right: 458, cut: 342, base: [108, 170, 232], r: 2.05, height: 26 }

/** Timeline in seconds (34.4s total, ~1.6x of original 21.4s). */
const FIRST = 2.2
const SECOND = 5.2
const NAMED = 8.4
const COHORT = 11.2
const SCORE = 15.2
const FLAG = 18.6
const CANCER = 22.8
const PROGRAMS = 26.2
const SUMMARY = 30.2
const END = 34.4

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

const softmax = (w: number[][], [x, y]: Point) => {
  const f = [1, (x - 140) / 55, (y - 160) / 55]
  const logits = w.map((v) => v.reduce((s, k, i) => s + k * f[i], 0))
  const m = Math.max(...logits)
  const up = logits.map((z) => Math.exp(z - m))
  const sum = up.reduce((a, b) => a + b, 0)
  return { f, p: up.map((v) => v / sum) }
}

/** Four AnnQ features: highest probability, gap to second, second/first ratio, normalized entropy. */
function features(p: number[]): number[] {
  const [first, second] = [...p].sort((a, b) => b - a)
  const entropy = -p.reduce((s, v) => s + (v > 0 ? v * Math.log(v) : 0), 0) / Math.log(p.length)
  return [first, first - second, second / first, entropy]
}

/** Solves m x = v by Gaussian elimination with partial pivoting. */
function solve(m: number[][], v: number[]): number[] {
  const a = m.map((row, i) => [...row, v[i]])
  const n = v.length
  for (let i = 0; i < n; i++) {
    const best = range(n).slice(i).reduce((b, k) => (Math.abs(a[k][i]) > Math.abs(a[b][i]) ? k : b), i)
    ;[a[i], a[best]] = [a[best], a[i]]
    for (let k = 0; k < n; k++) {
      if (k === i) continue
      const by = a[k][i] / a[i][i]
      for (let j = i; j <= n; j++) a[k][j] -= by * a[i][j]
    }
  }
  return a.map((row, i) => row[n] / row[i])
}

/** Computes the 3 linear softmax decision-boundary rays radiating from the equal-probability triple point. */
function decisionRays(w: number[][]): string {
  const d01 = [w[0][0] - w[1][0], w[0][1] - w[1][1], w[0][2] - w[1][2]]
  const d02 = [w[0][0] - w[2][0], w[0][1] - w[2][1], w[0][2] - w[2][2]]
  const det = d01[1] * d02[2] - d01[2] * d02[1]
  if (Math.abs(det) < 1e-6) return ''
  const u0 = (-d01[0] * d02[2] + d01[2] * d02[0]) / det
  const v0 = (-d01[1] * d02[0] + d01[0] * d02[1]) / det
  const tx = 140 + 55 * u0
  const ty = 160 + 55 * v0

  const pairs: Array<[number, number, number]> = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 2, 0],
  ]
  return pairs
    .map(([a, b, c]) => {
      const du = w[a][1] - w[b][1]
      const dv = w[a][2] - w[b][2]
      let rx = -dv
      let ry = du
      const len = Math.hypot(rx, ry) || 1
      rx /= len
      ry /= len
      const check = (w[a][1] - w[c][1]) * rx + (w[a][2] - w[c][2]) * ry
      if (check < 0) {
        rx = -rx
        ry = -ry
      }
      return `M${n1(tx)} ${n1(ty)}L${n1(tx + rx * 260)} ${n1(ty + ry * 260)}`
    })
    .join('')
}

function quantile(values: number[], q: number): number {
  const s = [...values].sort((a, b) => a - b)
  const idx = clamp(q, 0, 1) * (s.length - 1)
  const lo = Math.floor(idx)
  const hi = Math.ceil(idx)
  return mix(s[lo], s[hi], idx - lo)
}

function simulate(random: Random) {
  const near = (): number => {
    const v = normal(random)
    return Math.abs(v) < 2.2 ? v : near()
  }
  const around = ([x, y]: Point, s = SPREAD): Point => [x + s * near(), y + s * near()]

  const atlas = CENTERS.map((center) => range(ATLAS).map(() => around(center)))
  const weights = TYPES.map(() => [0, 0, 0])
  for (let step = 0; step < 260; step++) {
    const slope = weights.map((w) => w.map((v) => 0.004 * v))
    atlas.forEach((cells, type) =>
      cells.forEach((at) => {
        const { f, p } = softmax(weights, at)
        p.forEach((v, t) => f.forEach((x, i) => (slope[t][i] += ((v - (t === type ? 1 : 0)) * x) / (ATLAS * TYPES.length))))
      })
    )
    weights.forEach((w, t) => w.forEach((_, i) => (w[i] -= 0.9 * slope[t][i])))
  }
  const rays = decisionRays(weights)

  // Normal reference SCPN cohort
  const normals: Cell[] = []
  while (normals.length < CELLS) {
    const at = around(CENTERS[0])
    const { p } = softmax(weights, at)
    if (p[0] === Math.max(...p)) normals.push({ at, p, feat: features(p), score: 0 })
  }

  // Fit AnnQ Mahalanobis model on normal SCPN probability features
  const center = range(4).map((i) => mean(normals.map((c) => c.feat[i])))
  const covariance = range(4).map((i) =>
    range(4).map((j) => {
      const value = mean(normals.map((c) => (c.feat[i] - center[i]) * (c.feat[j] - center[j])))
      return i === j ? value + 1e-9 : (1 - SHRINK) * value
    })
  )
  const scoreOf = (feat: number[]) => {
    const off = feat.map((v, i) => v - center[i])
    return solve(covariance, off).reduce((s, v, i) => s + v * off[i], 0)
  }
  for (const c of normals) c.score = scoreOf(c.feat)
  const limit = normals.map((c) => c.score).sort((a, b) => a - b)[Math.ceil(NORMAL_BELOW * CELLS) - 1]

  // Sample drifting SCPN cohorts calibrated to the exact paper rates (20% for 1-copy loss, 42% for no Fezf2)
  const sampleCohort = (targetHigh: number, driftProb: number): Cell[] => {
    const low: Cell[] = []
    const high: Cell[] = []
    const needLow = CELLS - targetHigh
    let tries = 0
    while ((low.length < needLow || high.length < targetHigh) && tries < 6000) {
      tries++
      let at = around(CENTERS[0])
      if (random() < driftProb) {
        const goal = CENTERS[random() < 0.5 ? 1 : 2]
        const by = mix(DRIFT[0], DRIFT[1], random())
        at = [at[0] + by * (goal[0] - CENTERS[0][0]), at[1] + by * (goal[1] - CENTERS[0][1])]
      }
      const { p } = softmax(weights, at)
      if (p[0] !== Math.max(...p)) continue
      const feat = features(p)
      const score = scoreOf(feat)
      const cell: Cell = { at, p, feat, score }
      if (score > limit) {
        if (high.length < targetHigh) high.push(cell)
      } else if (low.length < needLow) {
        low.push(cell)
      }
    }
    return [...low, ...high]
  }

  const het = sampleCohort(TARGET_ABOVE[1], 0.34)
  const ko = sampleCohort(TARGET_ABOVE[2], 0.68)

  // Breast cancer case study synthetic data (normal breast atlas + patient cancer cells named luminal cell)
  const breastCenters: Point[] = [[84, 134], [176, 98], [180, 164]]
  const breastAtlas = [
    range(34).map(() => around(breastCenters[0], 11.5)),
    range(20).map(() => around(breastCenters[1], 9.5)),
    range(20).map(() => around(breastCenters[2], 9.5)),
  ]
  const cancerCells: CancerCell[] = range(36).map((i) => {
    const flagged = i >= 18
    const base = around(breastCenters[0], 9.5)
    let at: Point = base
    if (flagged) {
      const target = breastCenters[random() < 0.55 ? 1 : 2]
      const pull = mix(0.24, 0.50, random())
      at = [base[0] + pull * (target[0] - breastCenters[0][0]), base[1] + pull * (target[1] - breastCenters[0][1])]
    }
    const dist = Math.hypot(at[0] - breastCenters[0][0], at[1] - breastCenters[0][1])
    const score = flagged ? clamp(0.56 + (dist / 64) * 0.42, 0.55, 0.97) : clamp(0.08 + (dist / 48) * 0.40, 0.06, 0.46)
    return { at, score, flagged }
  })

  return { atlas, rays, normals, het, ko, limit, breastAtlas, breastCenters, cancerCells }
}

export function create(random: Random): Scene {
  const { atlas, rays, normals, het, ko, limit, breastAtlas, breastCenters, cancerCells } = simulate(random)
  const groups = [normals, het, ko]
  const above = (c: Cell) => c.score > limit

  // Representative normal SCPN cell and drifted Fezf2-null cell (both still named SCPN)
  const closest = (cells: Cell[], p: number) =>
    cells.reduce((a, b) => (Math.abs(b.p[0] - p) < Math.abs(a.p[0] - p) ? b : a))
  const example = [closest(normals, 0.96), closest(ko, 0.53)]

  // Precompute 4-feature summary (median + IQR) for Act 2: Normal SCPN vs drifted Fezf2-null cells
  const koDrifted = ko.filter(above)
  const featSummary = range(4).map((idx) => ({
    normMed: quantile(normals.map((c) => c.feat[idx]), 0.5),
    normLo: quantile(normals.map((c) => c.feat[idx]), 0.25),
    normHi: quantile(normals.map((c) => c.feat[idx]), 0.75),
    koMed: quantile(koDrifted.map((c) => c.feat[idx]), 0.5),
    koLo: quantile(koDrifted.map((c) => c.feat[idx]), 0.25),
    koHi: quantile(koDrifted.map((c) => c.feat[idx]), 0.75),
  }))

  // Dot-pile landing coordinates for the 3 stacked AnnQ score distributions (log scale around limit)
  const scaleX = (score: number) => {
    const v = Math.log10(Math.max(score, 1e-6) / limit)
    return v < 0
      ? mix(SCORE_PLOT.cut, SCORE_PLOT.left + 3, clamp(-v / 1.5))
      : mix(SCORE_PLOT.cut, SCORE_PLOT.right - 3, clamp(v / 3.6))
  }
  const places = groups.map((cells, g) => {
    const step = 2 * SCORE_PLOT.r + 0.7
    const used = new Map<number, number>()
    const slots = cells.map((c) => {
      const side = above(c) ? 1 : -1
      const column = side * (Math.max(0, Math.round(Math.abs(scaleX(c.score) - SCORE_PLOT.cut) / step - 0.5)) + 0.5)
      const height = used.get(column) ?? 0
      used.set(column, height + 1)
      return [column, height]
    })
    const maxH = Math.max(1, ...used.values())
    const rise = Math.min(step, SCORE_PLOT.height / maxH)
    return slots.map(([column, height]): Point => [
      clamp(SCORE_PLOT.cut + column * step, SCORE_PLOT.left + 3, SCORE_PLOT.right - 3),
      SCORE_PLOT.base[g] - 3.5 - height * rise,
    ])
  })
  const leaves = groups.map((cells, g) => cells.map(() => SCORE + 0.25 + 0.35 * g + 0.9 * random()))

  const groupColors = [COLOR.dim, COLOR.soft, COLOR.ink]
  const pctLabels = ['', '20%', '42%']

  /** Acts 1-3 left panel: developing cortex cell-state map with softmax boundaries. */
  function cortexMap(time: number): string {
    const shown = phase(time, 0, 0.35) * (1 - phaseInOut(time, CANCER - 0.4, CANCER + 0.2))
    if (shown <= 0) return ''

    const boundaryIn = phaseOut(time, 0.4, 1.4)
    const cohortIn = phaseOut(time, COHORT, COHORT + 0.65)
    const hetIn = phaseOut(time, SCORE - 0.2, SCORE + 0.4)
    const flagged = phaseOut(time, FLAG, FLAG + 0.6)
    const single = 1 - phaseInOut(time, COHORT - 0.35, COHORT + 0.15)

    let inner = ''
    // Subtle reference density halos around each cluster center
    CENTERS.forEach(([cx, cy]) => {
      inner += `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="23" fill="${COLOR.faint}" fill-opacity="0.14" stroke="${COLOR.faint}" stroke-opacity="0.55" stroke-width="0.8"/>`
    })
    // Softmax decision boundaries clipped to map frame
    inner += fade(boundaryIn * 0.85, line(rays, COLOR.faint, 1, 'stroke-dasharray="3 3"'))
    // Reference atlas cells
    inner += atlas.map((cells) => dots(cells, 2.1, COLOR.dim, 'opacity="0.46"')).join('')

    // Full SCPN cohorts (Act 2 shows Normal + Fezf2-null; Act 3 adds 1-copy loss as well)
    if (cohortIn > 0) {
      ;[0, 1, 2].forEach((g) => {
        const gOp = g === 1 ? hetIn : cohortIn
        if (gOp <= 0) return
        const low = groups[g].filter((c) => !above(c)).map((c) => c.at)
        const high = groups[g].filter(above).map((c) => c.at)
        inner += fade(
          gOp,
          dots(low, 2.25, groupColors[g]) +
            (flagged < 1 ? dots(high, 2.25, groupColors[g]) : '') +
            fade(flagged, dots(high, 2.25, COLOR.pink))
        )
      })
    }

    // Two example cells with weighted probability affinity links (Act 1)
    if (single > 0) {
      const starts = [FIRST, SECOND]
      const tints = [COLOR.soft, COLOR.pink]
      example.forEach((cell, g) => {
        const near = phaseOut(time, starts[g], starts[g] + 0.45)
        if (near <= 0) return
        const reach = phaseOut(time, starts[g] + 0.35, starts[g] + 1.2)
        const quiet = g === 0 ? 1 - phase(time, SECOND - 0.3, SECOND + 0.15) : 1 - phase(time, NAMED - 0.25, NAMED + 0.2)
        const links = cell.p
          .map((p, t) =>
            line(
              `M${n1(cell.at[0])} ${n1(cell.at[1])}L${n1(mix(cell.at[0], CENTERS[t][0], reach))} ${n1(mix(cell.at[1], CENTERS[t][1], reach))}`,
              g === 1 ? COLOR.pink : COLOR.ink,
              0.7 + 3.6 * p,
              `opacity="${(0.18 + 0.58 * p).toFixed(2)}"`
            )
          )
          .join('')
        inner += fade(
          single * near,
          fade(quiet, reach > 0 ? links : '') +
            (g === 1 ? `<circle cx="${n1(cell.at[0])}" cy="${n1(cell.at[1])}" r="11" fill="url(#annq-pink-glow)"/>` : '') +
            `<circle cx="${n1(cell.at[0])}" cy="${n1(cell.at[1])}" r="4.8" fill="${tints[g]}" stroke="${COLOR.bg}" stroke-width="1.5"/>`
        )
      })
    }

    // Verbatim neuron-type labels
    TYPES.forEach((t, i) => {
      inner += label(NAMES[i][0], NAMES[i][1], t, {
        anchor: 'middle',
        color: COLOR.ink,
        extra: `${HALO} style="font-size:11.5px;font-weight:600"`,
      })
    })

    // Subtle "No new cluster" note on map during Act 2
    const noCluster = phaseOut(time, COHORT + 0.5, COHORT + 1.0) * (1 - phaseOut(time, SCORE - 0.3, SCORE + 0.2))
    inner += fade(
      noCluster,
      rbox(24, 52, 108, 17, 8.5, COLOR.bg, `fill-opacity="0.88" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(78, 63.5, { en: 'No new cluster', ko: '새로운 무리 없음' }, {
          anchor: 'middle',
          color: COLOR.soft,
          extra: 'style="font-size:9.5px;font-weight:500"',
        })
    )

    // Bottom legends under the map card
    const legAct1 = 1 - phaseInOut(time, COHORT - 0.25, COHORT + 0.25)
    const legAct2 = phaseInOut(time, COHORT - 0.1, COHORT + 0.4)
    const footer =
      fade(
        legAct1,
        `<circle cx="19" cy="276" r="2.6" fill="${COLOR.dim}"/>` +
          label(26, 279.5, { en: 'Reference atlas (known types)', ko: '종류가 알려진 정상 기준 지도' }, { role: 'meta', color: COLOR.soft }) +
          label(14, 293, { en: 'Dashed lines: classifier boundaries', ko: '점선: 분류기 경계선' }, { role: 'meta', color: COLOR.dim })
      ) +
      fade(
        legAct2,
        `<circle cx="19" cy="276" r="2.9" fill="${COLOR.dim}"/>` +
          label(25, 279.5, { en: 'Normal', ko: '정상' }, { role: 'meta', color: COLOR.soft }) +
          fade(
            hetIn,
            `<circle cx="76" cy="276" r="2.9" fill="${COLOR.soft}"/>` +
              label(82, 279.5, { en: '1 copy', ko: '1개 결손' }, { role: 'meta', color: COLOR.soft })
          ) +
          `<circle cx="136" cy="276" r="2.9" fill="${COLOR.ink}"/>` +
          label(142, 279.5, { en: 'No Fezf2', ko: 'Fezf2 없음' }, { role: 'meta', color: COLOR.ink }) +
          fade(
            flagged,
            `<circle cx="19" cy="292" r="2.8" fill="${COLOR.pink}"/>` +
              label(26, 295, { en: 'High AnnQ score (no clear type)', ko: '높은 AnnQ 점수 (종류 불분명)' }, { role: 'meta', color: COLOR.pink })
          ) +
          fade(
            1 - flagged,
            label(14, 295, { en: 'Only cells named SCPN are highlighted', ko: 'SCPN으로 분류된 세포만 표시' }, { role: 'meta', color: COLOR.dim })
          )
      )

    return fade(
      shown,
      label(14, 21, { en: 'Developing mouse brain (Fezf2)', ko: '발달기 생쥐 뇌 (Fezf2 결손)' }, { color: COLOR.ink, role: 'head' }) +
        label(14, 35, { en: 'One dot = one cell (closer: more alike)', ko: '점 하나가 세포 하나 (가까울수록 비슷)' }, { role: 'meta', color: COLOR.soft }) +
        rbox(MAP.x, MAP.y, MAP.w, MAP.h, 6, COLOR.faint, `fill-opacity="0.12" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        `<g clip-path="url(#annq-map-clip)">${inner}</g>` +
        footer
    )
  }

  /** Act 1 right panel: probability bars + entropy/gap + identical SCPN label assignment. */
  function probabilityCards(time: number): string {
    const shown = phaseOut(time, FIRST - 0.3, FIRST + 0.25) * (1 - phaseInOut(time, COHORT - 0.45, COHORT + 0.1))
    if (shown <= 0) return ''
    const named = phaseOut(time, NAMED, NAMED + 0.5)

    const titles: Bilingual[] = [
      { en: 'Normal cell', ko: '정상 세포' },
      { en: 'Cell lacking Fezf2', ko: 'Fezf2 없는 세포' },
    ]
    const starts = [FIRST, SECOND]
    const tints = [COLOR.soft, COLOR.pink]
    const cardY = [44, 158]

    let out =
      label(RP.x, 21, { en: 'Probability of each type', ko: '분류기가 계산한 종류별 확률' }, { color: COLOR.ink, role: 'head' }) +
      label(RP.x, 35, { en: 'Same top name, different certainty', ko: '붙는 이름은 같지만 확률 분포는 다름' }, { role: 'meta', color: COLOR.soft })

    example.forEach((cell, g) => {
      const cardIn = phaseOut(time, starts[g], starts[g] + 0.4)
      if (cardIn <= 0) return
      const grow = phaseOut(time, starts[g] + 0.45, starts[g] + 1.25)
      const top = cardY[g]
      const pct = cell.p.map((p) => Math.round(100 * p))
      pct[0] = 100 - pct[1] - pct[2]
      const gap = cell.feat[1]
      const ent = cell.feat[3]

      const barX = RP.x + 54
      const barW = 104
      const rows = cell.p
        .map((p, t) => {
          const y = top + 28 + t * 17
          const fillW = Math.max(1.5, barW * p * grow)
          return (
            label(RP.x + 10, y + 7.5, TYPES[t], { color: COLOR.ink, extra: 'style="font-size:10.5px"' }) +
            rbox(barX, y, barW, 8, 2.5, COLOR.faint, 'fill-opacity="0.45"') +
            (grow > 0 ? rbox(barX, y, fillW, 8, 2.5, tints[g]) : '') +
            fade(
              grow,
              label(RP.right - 10, y + 7.5, `${pct[t]}%`, {
                anchor: 'end',
                color: t === 0 ? COLOR.ink : COLOR.soft,
                role: 'meta',
                extra: `style="${MONO};font-size:10px"`,
              })
            )
          )
        })
        .join('')

      out += fade(
        cardIn,
        rbox(RP.x, top, RP.w, 106, 6, COLOR.faint, `fill-opacity="0.14" stroke="${g === 1 ? COLOR.pink : COLOR.faint}" stroke-opacity="${g === 1 ? '0.45' : '0.9'}" stroke-width="0.9"`) +
          `<circle cx="${RP.x + 14}" cy="${top + 14}" r="3.6" fill="${tints[g]}"/>` +
          label(RP.x + 23, top + 17.5, titles[g], { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
          fade(
            grow,
            label(RP.right - 10, top + 17.5, `H ${ent.toFixed(2)}`, {
              anchor: 'end',
              color: g === 1 ? COLOR.pink : COLOR.soft,
              role: 'meta',
              extra: `style="${MONO};font-size:10px;font-weight:600"`,
            })
          ) +
          fade(1 - 0.65 * named, rows) +
          fade(
            grow * (1 - named),
            label(RP.x + 10, top + 95, { en: `Top-2nd gap: ${gap.toFixed(2)}`, ko: `1, 2위 확률 차: ${gap.toFixed(2)}` }, {
              color: g === 1 ? COLOR.pink : COLOR.soft,
              role: 'meta',
            })
          ) +
          fade(
            named,
            rbox(RP.x + 10, top + 82, 118, 18, 9, COLOR.faint, `fill-opacity="0.38" stroke="${COLOR.ink}" stroke-opacity="0.55" stroke-width="0.85"`) +
              label(RP.x + 69, top + 94.5, { en: 'Label kept: SCPN', ko: '남긴 이름: SCPN' }, {
                anchor: 'middle',
                color: COLOR.ink,
                extra: 'style="font-size:10px;font-weight:600"',
              })
          )
      )
    })

    out += fade(
      named,
      label(RP.x, 281, { en: 'Other probabilities are discarded', ko: '나머지 확률 정보는 버려짐' }, { color: COLOR.pink, role: 'meta' }) +
        label(RP.x, 294, { en: 'Uncertain cells are often dropped as noise', ko: '불분명한 세포는 나쁜 자료로 제외되기도 함' }, { color: COLOR.dim, role: 'meta' })
    )

    return fade(shown, out)
  }

  /** Act 2 right panel: AnnQ's 4 probability-profile features separating normal vs Fezf2-null cells. */
  function featurePanel(time: number): string {
    const shown = phaseInOut(time, COHORT - 0.1, COHORT + 0.5) * (1 - phaseInOut(time, SCORE - 0.4, SCORE + 0.2))
    if (shown <= 0) return ''

    const featLabels: Bilingual[] = [
      { en: 'Top probability (p1)', ko: '최대 확률 (p1)' },
      { en: 'Top to 2nd gap (p1 - p2)', ko: '1, 2위 확률 차' },
      { en: '2nd / top ratio (p2 / p1)', ko: '2위 / 1위 비율' },
      { en: 'Entropy across types (H)', ko: '확률 엔트로피 (H)' },
    ]
    const trackX = RP.x + 12
    const trackW = RP.w - 24

    let rows = ''
    featSummary.forEach((f, i) => {
      const rowIn = phaseOut(time, COHORT + 0.3 + 0.28 * i, COHORT + 0.9 + 0.28 * i)
      const baseY = 82 + i * 33
      const nx = trackX + f.normMed * trackW
      const kx = trackX + f.koMed * trackW
      const nLo = trackX + f.normLo * trackW
      const nHi = trackX + f.normHi * trackW
      const kLo = trackX + f.koLo * trackW
      const kHi = trackX + f.koHi * trackW
      const curKx = mix(nx, kx, rowIn)

      rows += fade(
        phaseOut(time, COHORT + 0.15 + 0.2 * i, COHORT + 0.5 + 0.2 * i),
        label(trackX, baseY, featLabels[i], { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:500"' }) +
          label(trackX + trackW, baseY, `${f.normMed.toFixed(2)} → ${f.koMed.toFixed(2)}`, {
            anchor: 'end',
            color: COLOR.pink,
            role: 'meta',
            extra: `style="${MONO};font-size:9.5px"`,
          }) +
          rbox(trackX, baseY + 6, trackW, 5, 2.5, COLOR.faint, 'fill-opacity="0.48"') +
          // IQR spans
          rbox(nLo, baseY + 6, Math.max(3, nHi - nLo), 5, 2, COLOR.soft, 'fill-opacity="0.42"') +
          rbox(kLo, baseY + 6, Math.max(3, kHi - kLo) * rowIn, 5, 2, COLOR.pink, 'fill-opacity="0.38"') +
          // Shift connector
          line(`M${n1(nx)} ${n1(baseY + 8.5)}H${n1(curKx)}`, COLOR.pink, 1.3, 'opacity="0.85"') +
          `<circle cx="${n1(nx)}" cy="${n1(baseY + 8.5)}" r="3" fill="${COLOR.soft}" stroke="${COLOR.bg}" stroke-width="0.9"/>` +
          `<circle cx="${n1(curKx)}" cy="${n1(baseY + 8.5)}" r="3.4" fill="${COLOR.pink}" stroke="${COLOR.bg}" stroke-width="0.9"/>`
      )
    })

    const noteIn = phaseOut(time, COHORT + 1.5, COHORT + 2.1)
    return fade(
      shown,
      label(RP.x, 21, { en: 'AnnQ tracks 4 probability cues', ko: 'AnnQ가 재는 4가지 확률 특징' }, { color: COLOR.ink, role: 'head' }) +
        label(RP.x, 35, { en: 'Distribution shape within SCPN cells', ko: 'SCPN 안에서도 분포 모양이 뚜렷이 다름' }, { role: 'meta', color: COLOR.soft }) +
        rbox(RP.x, 42, RP.w, 174, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        `<circle cx="${RP.x + 15}" cy="58" r="2.8" fill="${COLOR.soft}"/>` +
        label(RP.x + 22, 61.5, { en: 'Normal SCPN', ko: '정상 SCPN' }, { role: 'meta', color: COLOR.soft }) +
        `<circle cx="${RP.x + 102}" cy="58" r="3" fill="${COLOR.pink}"/>` +
        label(RP.x + 109, 61.5, { en: 'Drifted Fezf2', ko: '변화된 Fezf2' }, { role: 'meta', color: COLOR.pink }) +
        rows +
        label(trackX, 209, '0', { color: COLOR.dim, role: 'meta' }) +
        label(trackX + trackW, 209, '1', { anchor: 'end', color: COLOR.dim, role: 'meta' }) +
        fade(
          noteIn,
          rbox(RP.x, 224, RP.w, 40, 6, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.9"`) +
            label(RP.x + 10, 240, { en: 'Type share shifts only slightly', ko: '세포 종류 비율은 조금만 달라짐' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
            label(RP.x + 10, 255, { en: 'Next: combine into one AnnQ score', ko: '4가지 특징을 하나의 AnnQ 점수로 통합' }, { color: COLOR.soft, role: 'meta' })
        )
    )
  }

  /** Act 3 right panel: stacked AnnQ score distributions for Normal (+/+), 1-copy (+/−), and No Fezf2 (−/−). */
  function scoreDistributions(time: number): string {
    const shown = phaseInOut(time, SCORE - 0.15, SCORE + 0.45) * (1 - phaseInOut(time, CANCER - 0.4, CANCER + 0.2))
    if (shown <= 0) return ''

    const cutIn = phaseOut(time, FLAG - 1.0, FLAG - 0.4)
    const flagged = phaseOut(time, FLAG, FLAG + 0.6)
    const statsIn = phaseOut(time, FLAG + 0.45, FLAG + 1.05)

    const rowTitles: Bilingual[] = [
      { en: 'Normal (Fezf2 +/+)', ko: '정상 (Fezf2 +/+)' },
      { en: '1 copy lost (+/−)', ko: '한쪽만 없음 (+/−)' },
      { en: 'No Fezf2 (−/−)', ko: 'Fezf2 없음 (−/−)' },
    ]

    let out =
      label(RP.x, 21, { en: 'AnnQ out-of-reference score', ko: '정상 세포와 다른 정도 (AnnQ)' }, { color: COLOR.ink, role: 'head' }) +
      label(RP.x, 35, { en: 'Distance from normal SCPN profile', ko: '정상 SCPN 확률 분포와의 거리 점수' }, { role: 'meta', color: COLOR.soft }) +
      rbox(RP.x, 42, RP.w, 222, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`)

    // Vertical 90th-percentile normal threshold line segmented cleanly to each distribution band
    out += fade(
      cutIn,
      line(
        `M${SCORE_PLOT.cut} 76V110M${SCORE_PLOT.cut} 138V172M${SCORE_PLOT.cut} 200V234`,
        COLOR.soft,
        1.05,
        'stroke-dasharray="3 3"'
      ) +
        label(SCORE_PLOT.cut, 55, { en: 'No clear type', ko: '종류 불분명' }, {
          anchor: 'middle',
          color: COLOR.soft,
          extra: 'style="font-size:9.2px;font-weight:500"',
        })
    )

    groups.forEach((cells, g) => {
      const baseY = SCORE_PLOT.base[g]
      const headY = baseY - 38
      const rowOp = phaseOut(time, SCORE + 0.25 * g, SCORE + 0.65 + 0.25 * g)
      out += fade(
        rowOp,
        `<circle cx="${SCORE_PLOT.left + 4}" cy="${headY - 3.5}" r="2.7" fill="${groupColors[g]}"/>` +
          label(SCORE_PLOT.left + 11, headY, rowTitles[g], {
            color: g === 2 ? COLOR.ink : COLOR.soft,
            extra: `style="font-size:10.5px;font-weight:${g === 2 ? 600 : 500}"`,
          }) +
          line(`M${SCORE_PLOT.left} ${baseY}H${SCORE_PLOT.right}`, COLOR.dim, 0.9)
      )

      const low: Point[] = []
      const high: Point[] = []
      cells.forEach((c, i) => {
        const go = phaseInOut(time, leaves[g][i], leaves[g][i] + 0.95)
        if (go <= 0) return
        const at: Point = [mix(c.at[0], places[g][i][0], go), mix(c.at[1], places[g][i][1], go)]
        ;(above(c) ? high : low).push(at)
      })
      out +=
        dots(low, SCORE_PLOT.r, groupColors[g]) +
        (flagged < 1 ? dots(high, SCORE_PLOT.r, groupColors[g]) : '') +
        fade(flagged, dots(high, SCORE_PLOT.r, COLOR.pink))

      // Quantitative % above cutoff
      out += fade(
        statsIn,
        label(SCORE_PLOT.right, headY, pctLabels[g], {
          anchor: 'end',
          color: g === 2 ? COLOR.pink : g === 1 ? COLOR.ink : COLOR.dim,
          extra: `style="${MONO};font-size:${g === 2 ? 12 : 10.5}px;font-weight:${g === 2 ? 700 : 600}"`,
        })
      )
    })

    out +=
      label(SCORE_PLOT.left, 252, { en: 'Similar to normal', ko: '정상과 비슷' }, { role: 'meta', color: COLOR.dim }) +
      label(SCORE_PLOT.right, 252, { en: 'Out-of-reference', ko: '정상 범위 밖' }, { anchor: 'end', role: 'meta', color: COLOR.pink }) +
      fade(
        statsIn,
        label(RP.x, 281, { en: 'Unclear cells: 42% vs 20% (1 copy)', ko: '불분명 세포: 완전 결손 42%, 1개 결손 20%' }, { color: COLOR.ink, role: 'meta' }) +
          label(RP.x, 294, { en: 'Dot positions are simulated', ko: '점의 위치는 모의 값' }, { color: COLOR.dim, role: 'meta' })
      )

    return fade(shown, out)
  }

  /** Act 4: Breast cancer cells mapped onto a normal breast atlas (luminal cell) + gene-activity shifts. */
  function breastCancer(time: number): string {
    const shown = phaseInOut(time, CANCER - 0.1, CANCER + 0.55) * (1 - phaseInOut(time, SUMMARY - 0.45, SUMMARY + 0.2))
    if (shown <= 0) return ''

    const cellsIn = phaseOut(time, CANCER + 0.55, CANCER + 1.35)
    const labelIn = phaseOut(time, CANCER + 1.35, CANCER + 1.95)
    const flagIn = phaseOut(time, CANCER + 2.15, CANCER + 2.85)
    const progIn = phaseOut(time, PROGRAMS, PROGRAMS + 0.6)
    const bar1 = phaseOut(time, PROGRAMS + 0.45, PROGRAMS + 1.25)
    const bar2 = phaseOut(time, PROGRAMS + 1.15, PROGRAMS + 1.95)
    const bar3 = phaseOut(time, PROGRAMS + 1.75, PROGRAMS + 2.55)

    // Left panel: Normal breast atlas (no cancer cells) + patient cancer cells
    let mapInner = ''
    breastCenters.forEach(([cx, cy], idx) => {
      mapInner += `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="${idx === 0 ? 22 : 16}" fill="${COLOR.faint}" fill-opacity="0.14" stroke="${COLOR.faint}" stroke-opacity="0.55" stroke-width="0.8"/>`
    })
    mapInner += breastAtlas.map((pts) => dots(pts, 2.0, COLOR.dim, 'opacity="0.48"')).join('')

    // Patient cancer cells landing around luminal cell
    const clearPts = cancerCells.filter((c) => !c.flagged).map((c) => c.at)
    const flagPts = cancerCells.filter((c) => c.flagged).map((c) => c.at)
    mapInner += fade(
      cellsIn,
      dots(clearPts, 2.4, COLOR.soft) +
        (flagIn < 1 ? dots(flagPts, 2.4, COLOR.ink) : '') +
        fade(flagIn, dots(flagPts, 2.5, COLOR.pink))
    )

    // Dashed ring indicating all cancer cells get forced into luminal cell label
    mapInner += fade(
      labelIn,
      `<ellipse cx="104" cy="131" rx="48" ry="31" fill="none" stroke="${COLOR.soft}" stroke-opacity="0.55" stroke-width="0.9" stroke-dasharray="3 3"/>`
    )
    mapInner +=
      label(84, 180, 'luminal cell', {
        anchor: 'middle',
        color: COLOR.ink,
        extra: `${HALO} style="font-size:11px;font-weight:600"`,
      }) +
      label(178, 192, { en: 'Other normal', ko: '다른 정상 세포' }, {
        anchor: 'middle',
        color: COLOR.dim,
        extra: `${HALO} style="font-size:9.2px"`,
      })

    // 1D AnnQ score strip at bottom of left card
    const stripL = 24
    const stripR = 216
    const stripCut = 116
    const stripY = 236
    const stripDots = cancerCells
      .map((c, i) => {
        const cx = mix(stripL + 4, stripR - 4, c.score)
        const cy = stripY + ((i % 3) - 1) * 4.2
        return `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="2.1" fill="${c.flagged ? COLOR.pink : COLOR.soft}" opacity="${(c.flagged ? 0.95 : 0.78).toFixed(2)}"/>`
      })
      .join('')

    const leftCard =
      rbox(14, 48, 214, 218, 6, COLOR.faint, `fill-opacity="0.12" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      `<g clip-path="url(#annq-breast-clip)">${mapInner}</g>` +
      label(22, 62, { en: 'One dot = one cell', ko: '점 하나가 세포 하나' }, { role: 'meta', color: COLOR.soft }) +
      rbox(134, 52, 88, 15, 7.5, COLOR.bg, `fill-opacity="0.88" stroke="${COLOR.faint}" stroke-width="0.85"`) +
      label(178, 62.5, { en: 'No cancer in atlas', ko: '지도에 암세포 없음' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:8.8px"' }) +
      line('M22 206H220', COLOR.faint, 0.85) +
      fade(
        flagIn,
        label(22, 220, { en: 'AnnQ score within luminal cell', ko: 'luminal cell 내 AnnQ 점수' }, { color: COLOR.ink, extra: 'style="font-size:10px;font-weight:600"' }) +
          line(`M${stripL} ${stripY}H${stripR}`, COLOR.dim, 0.85, 'opacity="0.55"') +
          line(`M${stripCut} ${stripY - 10}V${stripY + 10}`, COLOR.soft, 1, 'stroke-dasharray="2.5 2.5"') +
          stripDots +
          label(stripL, 257, { en: 'Clear match', ko: '정상 유사' }, { role: 'meta', color: COLOR.dim }) +
          label(stripR, 257, { en: 'Hard to name', ko: '종류 불분명' }, { anchor: 'end', role: 'meta', color: COLOR.pink })
      )

    // Right panel: biological shifts in flagged luminal cells (qualitative relative activity bars)
    const rx = 242
    const rw = 224
    const bx = rx + 12
    const bw = rw - 24
    const pairedBars = (y: number, clearVal: number, flagVal: number, grown: number) =>
      rbox(bx, y, bw, 7, 2.5, COLOR.faint, 'fill-opacity="0.42"') +
      rbox(bx, y, Math.max(2, bw * clearVal * grown), 7, 2.5, COLOR.soft) +
      rbox(bx, y + 11, bw, 7, 2.5, COLOR.faint, 'fill-opacity="0.42"') +
      rbox(bx, y + 11, Math.max(2, bw * flagVal * grown), 7, 2.5, COLOR.pink)

    const rightCard = fade(
      progIn,
      rbox(rx, 48, rw, 218, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(bx, 66, { en: 'Shifts in hard-to-name cells', ko: '불분명 세포에서 달라진 유전자 활성' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
        `<circle cx="${bx + 3}" cy="79" r="2.7" fill="${COLOR.soft}"/>` +
        label(bx + 10, 82.5, { en: 'Clear match', ko: '정상 유사' }, { role: 'meta', color: COLOR.soft }) +
        `<circle cx="${bx + 92}" cy="79" r="2.7" fill="${COLOR.pink}"/>` +
        label(bx + 99, 82.5, { en: 'High AnnQ score', ko: '높은 AnnQ 점수' }, { role: 'meta', color: COLOR.pink }) +
        line(`M${bx} 90H${bx + bw}`, COLOR.faint, 0.85) +
        // 1. Normal luminal cell identity lost
        fade(
          bar1,
          label(bx, 106, { en: 'Normal luminal cell features', ko: '정상 luminal cell 특징' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
            label(bx + bw, 106, { en: '↓ Lost', ko: '↓ 일부 소실' }, { anchor: 'end', color: COLOR.pink, extra: 'style="font-size:9.8px;font-weight:600"' }) +
            pairedBars(113, 0.82, 0.34, bar1)
        ) +
        line(`M${bx} 142H${bx + bw}`, COLOR.faint, 0.85) +
        // 2. Cell movement genes active
        fade(
          bar2,
          label(bx, 158, { en: 'Cell movement genes', ko: '세포 이동 관련 유전자' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
            label(bx + bw, 158, { en: '↑ Active', ko: '↑ 활성 증가' }, { anchor: 'end', color: COLOR.pink, extra: 'style="font-size:9.8px;font-weight:600"' }) +
            pairedBars(165, 0.25, 0.78, bar2)
        ) +
        // 3. Stress genes active
        fade(
          bar3,
          label(bx, 204, { en: 'Stress response genes', ko: '스트레스 관련 유전자' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
            label(bx + bw, 204, { en: '↑ Active', ko: '↑ 활성 증가' }, { anchor: 'end', color: COLOR.pink, extra: 'style="font-size:9.8px;font-weight:600"' }) +
            pairedBars(211, 0.28, 0.84, bar3)
        ) +
        label(bx, 257, { en: 'Lower activity', ko: '낮은 활성' }, { role: 'meta', color: COLOR.dim }) +
        label(bx + bw, 257, { en: 'Higher activity', ko: '높은 활성' }, { anchor: 'end', role: 'meta', color: COLOR.dim })
    )

    return fade(
      shown,
      label(14, 21, { en: 'Breast cancer against a normal atlas', ko: '정상 유방 세포 지도에서 본 유방암 세포' }, { color: COLOR.ink, role: 'head' }) +
        label(14, 36, { en: 'No cancer cells in atlas; patient cells get named luminal cell', ko: '지도에 암세포가 없어 환자 암세포에도 luminal cell 이름이 붙음' }, { role: 'meta', color: COLOR.soft }) +
        leftCard +
        rightCard +
        label(14, 285, { en: 'Breast cancer cells from one patient compared with a normal breast atlas', ko: '유방암 환자 1명의 암세포를 정상 유방 세포 지도와 비교한 결과' }, { role: 'meta', color: COLOR.dim })
    )
  }

  /** Act 5 & static still (Infinity): two-case synthesis plate + atlas-dependence caveat. */
  function summaryPlate(time: number): string {
    const shown = phaseInOut(time, SUMMARY - 0.1, SUMMARY + 0.55)
    if (shown <= 0) return ''

    const barsIn = phaseOut(time, SUMMARY + 0.4, SUMMARY + 1.15)
    const rightIn = phaseOut(time, SUMMARY + 0.75, SUMMARY + 1.45)
    const caveatIn = phaseOut(time, SUMMARY + 1.3, SUMMARY + 2.0)

    // Mini Fezf2 map inside left card (x: 24..224, y: 88..154)
    const mapL = (p: Point): Point => [
      mix(34, 212, clamp((p[0] - 32) / 196)),
      mix(106, 138, clamp((p[1] - 64) / 184)),
    ]
    const miniLeftDots =
      atlas.map((pts) => dots(pts.slice(0, 22).map(mapL), 1.45, COLOR.dim, 'opacity="0.48"')).join('') +
      dots(ko.filter((c) => !above(c)).map((c) => mapL(c.at)), 1.65, COLOR.soft) +
      dots(ko.filter(above).map((c) => mapL(c.at)), 1.75, COLOR.pink) +
      label(mapL(CENTERS[0])[0], 150, 'SCPN', { anchor: 'middle', color: COLOR.ink, extra: `${HALO} style="font-size:9px;font-weight:600"` }) +
      label(mapL(CENTERS[1])[0], 98, 'CThPN', { anchor: 'middle', color: COLOR.ink, extra: `${HALO} style="font-size:9px;font-weight:600"` }) +
      label(mapL(CENTERS[2])[0], 150, 'CPN', { anchor: 'middle', color: COLOR.ink, extra: `${HALO} style="font-size:9px;font-weight:600"` })

    // Left card quantitative bars (20% vs 42%)
    const lbx = 96
    const lbw = 92
    const leftCard =
      rbox(14, 46, 220, 180, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(24, 63, { en: 'Developing mouse brain (Fezf2)', ko: '발달기 생쥐 뇌 (Fezf2 결손)' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
      label(24, 77, { en: 'SCPN drifts toward CThPN, CPN', ko: 'SCPN이 CThPN, CPN 쪽으로 이동' }, { role: 'meta', color: COLOR.soft }) +
      rbox(24, 88, 200, 66, 4, COLOR.bg, `stroke="${COLOR.faint}" stroke-opacity="0.7" stroke-width="0.8"`) +
      `<g clip-path="url(#annq-mini-left)">${miniLeftDots}</g>` +
      label(24, 168, { en: 'Share of unclear cells', ko: '종류가 불분명한 세포 비율' }, { role: 'meta', color: COLOR.soft }) +
      // 1-copy loss: 20%
      label(24, 184, { en: '1 copy lost', ko: '1개 결손' }, { color: COLOR.soft, extra: 'style="font-size:10px"' }) +
      rbox(lbx, 177, lbw, 7.5, 2.5, COLOR.faint, 'fill-opacity="0.45"') +
      rbox(lbx, 177, Math.max(2, lbw * (20 / 50) * barsIn), 7.5, 2.5, COLOR.soft) +
      fade(barsIn, label(224, 184, '20%', { anchor: 'end', color: COLOR.ink, extra: `style="${MONO};font-size:10.5px;font-weight:600"` })) +
      // No Fezf2: 42%
      label(24, 202, { en: 'No Fezf2', ko: '완전 결손' }, { color: COLOR.ink, extra: 'style="font-size:10px;font-weight:600"' }) +
      rbox(lbx, 195, lbw, 7.5, 2.5, COLOR.faint, 'fill-opacity="0.45"') +
      rbox(lbx, 195, Math.max(2, lbw * (42 / 50) * barsIn), 7.5, 2.5, COLOR.pink) +
      fade(barsIn, label(224, 202, '42%', { anchor: 'end', color: COLOR.pink, extra: `style="${MONO};font-size:11px;font-weight:700"` })) +
      label(24, 219, { en: 'No new cluster on the cell map', ko: '지도에 새 무리 없이 변화 포착' }, { role: 'meta', color: COLOR.dim })

    // Mini breast cancer map inside right card (x: 256..456, y: 88..154)
    const mapR = (p: Point): Point => [
      mix(266, 444, clamp((p[0] - 42) / 172)),
      mix(106, 138, clamp((p[1] - 72) / 120)),
    ]
    const miniRightDots =
      breastAtlas.map((pts) => dots(pts.map(mapR), 1.45, COLOR.dim, 'opacity="0.48"')).join('') +
      dots(cancerCells.filter((c) => !c.flagged).map((c) => mapR(c.at)), 1.65, COLOR.soft) +
      dots(cancerCells.filter((c) => c.flagged).map((c) => mapR(c.at)), 1.75, COLOR.pink) +
      label(mapR(breastCenters[0])[0] + 6, 150, 'luminal cell', { anchor: 'middle', color: COLOR.ink, extra: `${HALO} style="font-size:9px;font-weight:600"` }) +
      label(414, 98, { en: 'Normal atlas', ko: '정상 지도' }, { anchor: 'middle', color: COLOR.dim, extra: `${HALO} style="font-size:8.8px"` })

    const rightCard = fade(
      rightIn,
      rbox(246, 46, 220, 180, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(256, 63, { en: 'Breast cancer (normal atlas)', ko: '유방암 세포 (정상 유방 지도)' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
        label(256, 77, { en: 'No cancer type; named luminal cell', ko: '암세포 유형 없어 luminal cell로 분류' }, { role: 'meta', color: COLOR.soft }) +
        rbox(256, 88, 200, 66, 4, COLOR.bg, `stroke="${COLOR.faint}" stroke-opacity="0.7" stroke-width="0.8"`) +
        `<g clip-path="url(#annq-mini-right)">${miniRightDots}</g>` +
        label(256, 168, { en: 'In high-score luminal cells', ko: '점수 높은 luminal cell의 변화' }, { role: 'meta', color: COLOR.soft }) +
        // Directional summary rows
        label(256, 184, '↓', { color: COLOR.soft, extra: 'style="font-size:11px;font-weight:700"' }) +
        label(267, 184, { en: 'Normal luminal cell features', ko: '정상 luminal cell 특징 감소' }, { color: COLOR.soft, extra: 'style="font-size:10px"' }) +
        label(256, 201, '↑', { color: COLOR.pink, extra: 'style="font-size:11px;font-weight:700"' }) +
        label(267, 201, { en: 'Cell movement genes', ko: '세포 이동 유전자 활성 증가' }, { color: COLOR.ink, extra: 'style="font-size:10px;font-weight:500"' }) +
        label(256, 218, '↑', { color: COLOR.pink, extra: 'style="font-size:11px;font-weight:700"' }) +
        label(267, 218, { en: 'Stress response genes', ko: '스트레스 유전자 활성 증가' }, { color: COLOR.ink, extra: 'style="font-size:10px;font-weight:500"' })
    )

    // Bottom atlas-dependence & interpretation caveat bar
    const caveat = fade(
      caveatIn,
      rbox(14, 234, 452, 42, 6, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(24, 251, { en: 'Atlas scope: scores depend on the cells in the reference atlas.', ko: '유의점: 점수는 기준 세포 지도에 어떤 세포가 있는지에 따라 달라짐.' }, { color: COLOR.ink, extra: 'style="font-size:10.2px;font-weight:600"' }) +
        label(24, 267, { en: 'A high score signals departure from normal; finding why takes further study.', ko: '높은 점수는 정상 세포와 다르다는 신호이며 구체적 원인은 추가 연구 필요.' }, { color: COLOR.soft, extra: 'style="font-size:9.8px"' })
    )

    // Footer legend with explicit cell-dot explanation
    const footer =
      label(14, 292, { en: 'One dot = one cell', ko: '점 하나가 세포 하나' }, { role: 'meta', color: COLOR.dim }) +
      `<circle cx="246" cy="288.5" r="2.4" fill="${COLOR.dim}"/>` +
      label(253, 292, { en: 'Reference atlas', ko: '정상 기준 지도' }, { role: 'meta', color: COLOR.dim }) +
      `<circle cx="352" cy="288.5" r="2.6" fill="${COLOR.pink}"/>` +
      label(359, 292, { en: 'High AnnQ score', ko: '높은 AnnQ 점수' }, { role: 'meta', color: COLOR.pink })

    return fade(
      shown,
      label(14, 21, { en: 'AnnQ: clues in cells that are hard to name', ko: 'AnnQ: 이름 붙이기 어려운 세포에 담긴 단서' }, { color: COLOR.ink, role: 'head' }) +
        label(14, 36, { en: 'Uses full type probabilities to score departure from normal', ko: '모든 종류의 확률 분포를 남겨 정상과의 차이를 점수화' }, { role: 'meta', color: COLOR.soft }) +
        leftCard +
        rightCard +
        caveat +
        footer
    )
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') +
      cortexMap(time) +
      probabilityCards(time) +
      featurePanel(time) +
      scoreDistributions(time) +
      breastCancer(time) +
      summaryPlate(time),
    caption(time) {
      if (time < FIRST) return { en: 'A reference atlas of neurons with known types', ko: '종류가 이미 알려진 뇌 신경세포 지도' }
      if (time < SECOND) return { en: 'A normal cell clearly matches SCPN with low entropy', ko: '정상 세포는 SCPN 확률이 뚜렷하고 불확실성이 낮음' }
      if (time < NAMED) return { en: 'A cell lacking Fezf2 splits probability across types', ko: 'Fezf2 없는 세포는 여러 종류의 확률이 비슷해짐' }
      if (time < COHORT) return { en: 'Standard labels call both SCPN and discard other probs', ko: '기존 분류는 둘 다 SCPN으로 부르고 나머지 확률은 버림' }
      if (time < SCORE) return { en: 'No new cluster forms, yet AnnQ tracks 4 probability cues', ko: '새 무리는 없지만 AnnQ가 확률 분포의 4가지 특징을 포착' }
      if (time < FLAG) return { en: 'AnnQ scores how far each cell departs from normal SCPN', ko: 'AnnQ로 각 세포가 정상 SCPN과 얼마나 다른지 점수화' }
      if (time < CANCER) return { en: 'Unclear types: 42% without Fezf2 vs 20% with one copy', ko: '불분명 세포: Fezf2 없음 42%, 한쪽만 없음 20%' }
      if (time < PROGRAMS) return { en: 'Breast cancer cells named luminal cell in a normal atlas', ko: '정상 유방 지도에 암세포가 없어 모두 luminal cell로 분류' }
      if (time < SUMMARY) return { en: 'Hard-to-name cells lose luminal cues, activate stress', ko: '불분명 세포는 정상 특징을 잃고 이동과 스트레스 유전자 활성' }
      return { en: 'AnnQ flags changed cells; atlas design shapes the score', ko: 'AnnQ는 정상과의 차이를 포착하며 원인은 추가 연구 필요' }
    },
  }
}
