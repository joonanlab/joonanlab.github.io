/**
 * A two-layer fingerprint of clinical reports, after Ryu et al. (2026), ICML FM4LS Workshop.
 *
 * 1. Clinical text extraction & 18-domain profiling: starting from 309 de-identified Korean
 *    clinical reports (248 autistic), a Korean language model weighs informative sentences,
 *    a local LLM classifies each kept sentence into 18 domains across five repeated votes
 *    (keeping domains with >= 3/5 agreement), and each report becomes an 18-domain share
 *    profile (broadly consistent with 15 expert-sorted reports).
 * 2. Compositional map & variance decomposition: 248 autistic reports are transformed by ILR
 *    and projected by PCA, with a 4-Gaussian mixture fitted by EM (stable across 50 random
 *    starts). Borders are blurred (~1 in 5 reports have a negative silhouette, lying closer
 *    to another mode), and mode membership explains only ~25% of differences (~75% lies
 *    within modes).
 * 3. Two-layer phenotype fingerprint: without assigning fixed subtype labels, Layer 1 records
 *    soft probabilities across the four modes and Layer 2 records within-mode z-scores across
 *    the 18 domains (comparing two M1 reports with nearly identical Layer 1 probabilities but
 *    distinct Layer 2 profiles, one standing out sharply on insistence on sameness).
 * 4. Report-type confound check & scope: one mode (M4) consists almost entirely of
 *    psychological assessment reports; removing report-type effects destabilizes the four
 *    modes while individual Layer-2 differences persist. Language-model reliability is lower
 *    in emotion and behavior-problem domains. Research summary only, not for diagnosis.
 */
import {
  COLOR, HALO, clamp, dots, label, line, mean, mix, n1, normal, phase, phaseInOut, phaseOut, range,
  type Bilingual, type Random, type Scene,
} from './core'

type Point = [number, number]

const MONO = 'font-family:var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)'

const DEFS =
  `<linearGradient id="reportprofile-scan-grad" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0"/>` +
  `<stop offset="22%" stop-color="${COLOR.pink}" stop-opacity="0.16"/>` +
  `<stop offset="78%" stop-color="${COLOR.pink}" stop-opacity="0.16"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0"/>` +
  `</linearGradient>` +
  `<linearGradient id="reportprofile-rule-fade" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `<stop offset="15%" stop-color="${COLOR.faint}" stop-opacity="0.9"/>` +
  `<stop offset="85%" stop-color="${COLOR.faint}" stop-opacity="0.9"/>` +
  `<stop offset="100%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `</linearGradient>`

/** 18 clinical domains (Table 4 order): 7 core autism, 9 other clinical, 2 report format. */
const DOMAINS = 18
const [PLAY, SAMENESS, SENSORY] = [2, 4, 6]
const BASE = [1, 0.8, 0.7, 0.6, 0.5, 0.7, 0.5, 0, 0.1, 0, -0.2, 0.3, 0.7, -0.1, 0.1, 0, 0, 0.3]

/** Three principal directions of report variation in log-composition space. */
const DIRECTIONS = [
  [-1, -1, -0.8, -0.8, -0.6, -0.8, -0.5, 0, 0, 0, 1.8, 1.6, 1.2, 0.3, 0.3, 0, 0.8, 0],
  [-0.3, -0.3, 0, -0.4, -0.4, -0.3, 0, 1.8, 1.7, 0.6, -0.5, -0.3, -0.4, 0, -0.5, 0, 0, 0],
  [0, 0, 0.5, 0, -0.6, 0, 0, 0, 0, -0.7, 0, 0, 0, 1.4, 1.3, -1.2, 0, -0.7],
]

/** Four density modes summing to 248 autistic clinical reports. */
const MODES = [
  { n: 70, at: [-0.92, -0.45, 0.25], sd: [0.30, 0.30, 0.28], psychRate: 0.16 },
  { n: 23, at: [-0.40, -0.58, -0.48], sd: [0.22, 0.20, 0.22], psychRate: 0.15 },
  { n: 97, at: [-0.15, 0.56, 0.0], sd: [0.48, 0.58, 0.40], psychRate: 0.20 },
  { n: 58, at: [1.26, -0.35, 0.0], sd: [0.52, 0.42, 0.36], psychRate: 0.96 },
]
const NOISE = 0.24
const TAIL = 7
const USUAL = 2 // +/-2 SD usual band within a mode

/** Illustrative report sentences matching the paper's de-identified clinical note pipeline. */
const SENTENCES: Array<{ text: Bilingual; weight: number; votes?: number; domain?: number; name?: Bilingual }> = [
  { text: { en: 'Came with a caregiver', ko: '보호자와 함께 방문함' }, weight: 0.14 },
  {
    text: { en: 'Always wants the same route', ko: '늘 같은 길로 가려고 함' },
    weight: 0.94,
    votes: 4,
    domain: SAMENESS,
    name: { en: 'Insistence on sameness', ko: '같은 것 고집' },
  },
  { text: { en: 'The visit took an hour', ko: '검사는 한 시간쯤 걸림' }, weight: 0.08 },
  {
    text: { en: 'Covers ears at loud sounds', ko: '큰 소리에 귀를 막음' },
    weight: 0.80,
    votes: 5,
    domain: SENSORY,
    name: { en: 'Sensory processing', ko: '감각 처리' },
  },
  {
    text: { en: 'Likes to play alone', ko: '혼자 하는 놀이를 좋아함' },
    weight: 0.70,
    votes: 3,
    domain: PLAY,
    name: { en: 'Relationships and play', ko: '관계와 놀이' },
  },
  { text: { en: 'Next visit arranged', ko: '다음 방문 날짜를 정함' }, weight: 0.11 },
]
const KEPT = SENTENCES.filter((s) => s.votes)

const ROW = { top: 66, step: 20, text: 18, bar: 206, barWidth: 36, votes: 256, tally: 304, name: 332 }
const SHARE = { left: 19.5, step: 25, width: 16, base: 270, height: 50 }
const MAP = { cardX: 10, cardY: 28, cardW: 244, cardH: 238, left: 24, right: 240, top: 48, bottom: 252, centred: 108 }
const PANEL = { left: 268, right: 470 }
const LAYER1 = { top: 44, step: 17.5, trackX: 290, trackW: 118, colA: 439, colB: 470 }
const LAYER2 = { title: 129, base: [176, 236], unit: 8.4, step: 10.8, width: 7.0 }

/** Timeline in seconds (42.0s = ~1.53x of original 27.4s). */
const VOTE = 3.4
const PROFILE = 7.4
const REPORTS = 11.2
const DENSE = 14.4
const BORDER = 17.6
const VARIANCE = 19.4
const LAYER1_AT = 22.0
const LAYER2_AT = 25.6
const COMPARE = 29.2
const CONFOUND = 32.8
const RESIDUAL = 35.4
const SYNTH = 38.0
const END = 42.0

function dot(a: number[], b: number[]): number {
  let sum = 0
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i]
  return sum
}

const unit = (v: number[]) => {
  const size = Math.sqrt(dot(v, v))
  return v.map((x) => x / size)
}

const directions = DIRECTIONS.map((d) => {
  const centre = mean(d)
  return unit(d.map((v) => v - centre)).map((v) => v * 3)
})

/** Rounded rectangle helper using rx only (never ry). */
function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

/** Closed smooth polygon path approximating a rotated ellipse (uniform stroke, no ry attr). */
function ellipsePath(cx: number, cy: number, rx: number, ry: number, angleRad: number, steps = 36): string {
  const cos = Math.cos(angleRad)
  const sin = Math.sin(angleRad)
  let d = ''
  for (let i = 0; i < steps; i++) {
    const th = (i / steps) * Math.PI * 2
    const lx = rx * Math.cos(th)
    const ly = ry * Math.sin(th)
    const px = cx + lx * cos - ly * sin
    const py = cy + lx * sin + ly * cos
    d += `${i === 0 ? 'M' : 'L'}${n1(px)} ${n1(py)}`
  }
  return d + 'Z'
}

/** Isometric log-ratio coordinates on a Helmert basis: 18 shares become 17 free coordinates. */
function ilr(shares: number[]): number[] {
  const logs = shares.map(Math.log)
  return range(DOMAINS - 1).map((k) => Math.sqrt((k + 1) / (k + 2)) * (mean(logs.slice(0, k + 1)) - logs[k + 1]))
}

/** First three principal components by power iteration. */
function principal(rows: number[][]): number[][] {
  const centre = rows[0].map((_, j) => mean(rows.map((r) => r[j])))
  const x = rows.map((r) => r.map((v, j) => v - centre[j]))
  const cov = centre.map(() => centre.map(() => 0))
  for (const r of x)
    for (let i = 0; i < r.length; i++) for (let j = 0; j < r.length; j++) cov[i][j] += (r[i] * r[j]) / x.length
  const axes = range(3).map((k) => {
    let v = unit(centre.map((_, i) => 1 + ((i * (k + 3)) % 5)))
    for (let step = 0; step < 30; step++) v = unit(cov.map((row) => dot(row, v)))
    const size = dot(v, cov.map((row) => dot(row, v)))
    cov.forEach((row, i) => row.forEach((_, j) => (row[j] -= size * v[i] * v[j])))
    return v
  })
  return x.map((r) => axes.map((axis) => dot(r, axis)))
}

interface Gaussian {
  weight: number
  centre: number[]
  cov: number[][]
}

function density({ weight, centre, cov: [[a, b, c], [, d, e], [, , f]] }: Gaussian) {
  const inverse = [
    [d * f - e * e, c * e - b * f, b * e - c * d],
    [c * e - b * f, a * f - c * c, b * c - a * e],
    [b * e - c * d, b * c - a * e, a * d - b * b],
  ]
  const det = a * inverse[0][0] + b * inverse[0][1] + c * inverse[0][2]
  return (p: number[]) => {
    const off = p.map((v, i) => v - centre[i])
    return (weight / Math.sqrt(det)) * Math.exp(-dot(off, inverse.map((row) => dot(row, off))) / det / 2)
  }
}

/** EM for a 4-Gaussian mixture initialized from the simulated mode groups. */
function mixture(points: number[][], start: number[]) {
  let chance: number[][] = points.map((_, i) => MODES.map((_, m) => (start[i] === m ? 1 : 0)))
  let modes: Gaussian[] = []
  for (let step = 0; step < 12; step++) {
    modes = MODES.map((_, m) => {
      const total = chance.reduce((s, c) => s + c[m], 0)
      const centre = [0, 0, 0]
      const cov = [
        [1e-3, 0, 0],
        [0, 1e-3, 0],
        [0, 0, 1e-3],
      ]
      points.forEach((p, n) => p.forEach((v, i) => (centre[i] += (chance[n][m] * v) / total)))
      points.forEach((p, n) => {
        for (let i = 0; i < 3; i++)
          for (let j = 0; j < 3; j++) cov[i][j] += (chance[n][m] * (p[i] - centre[i]) * (p[j] - centre[j])) / total
      })
      return { weight: total / points.length, centre, cov }
    })
    const at = modes.map(density)
    chance = points.map((p) => {
      const each = at.map((f) => f(p))
      const sum = each.reduce((a, b) => a + b, 0)
      return each.map((v) => v / sum)
    })
  }
  return { modes, chance }
}

function simulate(random: Random) {
  const reports = MODES.flatMap((mode, m) =>
    range(mode.n).map((i) => {
      const along = mode.at.map((v, k) => v + mode.sd[k] * normal(random))
      const logs = BASE.map(
        (v, d) => v + along.reduce((s, a, k) => s + a * directions[k][d], 0) + NOISE * normal(random)
      )
      if (m === 0 && i < TAIL) logs[SAMENESS] += 1.02
      else if (random() < 0.28) logs[Math.floor(random() * DOMAINS)] += 0.88
      const sum = logs.reduce((s, v) => s + Math.exp(v), 0)
      return { group: m, shares: logs.map((v) => Math.exp(v) / sum) }
    })
  )
  const points = principal(reports.map((r) => ilr(r.shares)))
  const { modes, chance } = mixture(
    points,
    reports.map((r) => r.group)
  )
  const named = chance.map((c) => c.indexOf(Math.max(...c)))

  // Negative silhouette: closer on average to reports of another mode than to its own
  const strays = points.map((p, i) => {
    const sum = MODES.map(() => 0)
    const count = MODES.map(() => 0)
    points.forEach((q, j) => {
      if (i === j) return
      sum[named[j]] += Math.sqrt((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2)
      count[named[j]]++
    })
    const far = sum.map((s, m) => (count[m] ? s / count[m] : Infinity))
    return far.some((v, m) => m !== named[i] && v < far[named[i]])
  })

  const members = range(points.length).filter((i) => named[i] === 0)
  const spread = range(DOMAINS).map((d) => {
    const v = members.map((i) => reports[i].shares[d])
    const centre = mean(v)
    return { centre, sd: Math.sqrt(mean(v.map((x) => (x - centre) ** 2))) }
  })
  const scores = (i: number) => reports[i].shares.map((v, d) => (v - spread[d].centre) / spread[d].sd)
  const largest = (z: number[], skip = -1) => Math.max(...z.map((v, d) => (d === skip ? 0 : Math.abs(v))))

  const calm = members.filter((i) => !strays[i] && chance[i][0] > 0.62 && chance[i][0] < 0.92)
  const first = calm.find((i) => {
    const z = scores(i)
    return z[SAMENESS] > 2.55 && z[SAMENESS] < 3.65 && largest(z, SAMENESS) < 1.9
  })
  const second = calm
    .filter(
      (i) =>
        first !== undefined &&
        Math.abs(chance[i][0] - chance[first][0]) < 0.14 &&
        Math.hypot(points[i][0] - points[first][0], points[i][1] - points[first][1]) > 0.8
    )
    .find((i) => largest(scores(i)) < 1.75)

  const share = mean(strays.map(Number))
  const clear = first !== undefined && second !== undefined && share > 0.15 && share < 0.25
  const pair = [first ?? 0, second ?? 1]

  // Assign psychological assessment report status (M4 is almost exclusively psych assessment reports)
  const isPsych = named.map((m) => random() < MODES[m].psychRate)
  // Guarantee M4 stays representative of the paper's "almost entirely psychological assessment reports" (>= 90%)
  const m4Idx = range(named.length).filter((i) => named[i] === 3)
  const m4Psych = m4Idx.filter((i) => isPsych[i]).length
  if (m4Idx.length > 0 && m4Psych / m4Idx.length < 0.92) {
    const need = Math.ceil(m4Idx.length * 0.94) - m4Psych
    m4Idx
      .filter((i) => !isPsych[i])
      .slice(0, need)
      .forEach((i) => {
        isPsych[i] = true
      })
  }
  const psychPct = MODES.map((_, m) => {
    const idx = range(named.length).filter((i) => named[i] === m)
    return idx.length ? Math.round((idx.filter((i) => isPsych[i]).length / idx.length) * 100) : 0
  })

  return { reports, points, modes, chance, named, strays, pair, scores: pair.map(scores), isPsych, psychPct, clear }
}

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

export function create(random: Random): Scene {
  let sim = simulate(random)
  for (let i = 0; i < 600 && !sim.clear; i++) sim = simulate(random)
  const { reports, points, modes, chance, strays, pair, scores, isPsych, psychPct } = sim
  const shares = reports[pair[0]].shares

  // Orient map so M4 sits on the left and M3 at the bottom, matching the paper layout
  const turn = [modes[3].centre[0] < modes[0].centre[0] ? 1 : -1, modes[2].centre[1] < modes[0].centre[1] ? -1 : 1]
  const flat = points.map((p): Point => [turn[0] * p[0], turn[1] * p[1]])
  const [xs, ys] = [0, 1].map((k) => flat.map((p) => p[k]))
  const low = [Math.min(...xs), Math.min(...ys)]
  const high = [Math.max(...xs), Math.max(...ys)]
  const scale = Math.min((MAP.right - MAP.left) / (high[0] - low[0]), (MAP.bottom - MAP.top) / (high[1] - low[1]))
  const place = ([x, y]: number[]): Point => [
    (MAP.left + MAP.right) / 2 + scale * (x - (low[0] + high[0]) / 2),
    (MAP.top + MAP.bottom) / 2 + scale * (y - (low[1] + high[1]) / 2),
  ]
  const spots = flat.map(place)
  const centres = modes.map((m) => place([turn[0] * m.centre[0], turn[1] * m.centre[1]]))
  const enters = spots.map(() => REPORTS + 0.7 + 1.5 * random())

  // Precompute mode contour geometry (both filled shells and dashed outer rings)
  const modeContours = modes.map((m, k) => {
    const [a, b, d] = [m.cov[0][0], turn[0] * turn[1] * m.cov[0][1], m.cov[1][1]]
    const middle = (a + d) / 2
    const gap = Math.hypot((a - d) / 2, b)
    const angleRad = Math.atan2(2 * b, a - d) / 2
    const rxBase = scale * Math.sqrt(Math.max(1e-4, middle + gap))
    const ryBase = scale * Math.sqrt(Math.max(1e-4, middle - gap))
    const shells = [0.52, 0.96, 1.38].map((r) =>
      ellipsePath(centres[k][0], centres[k][1], r * rxBase, r * ryBase, angleRad)
    )
    const outer = ellipsePath(centres[k][0], centres[k][1], 1.42 * rxBase, 1.42 * ryBase, angleRad)
    return { shells, outer, rxBase, ryBase }
  })

  // Place mode labels cleanly away from A, B, other labels, and card edges
  const [spotA, spotB] = pair.map((i) => spots[i])
  const labelCandidates: Point[][] = [
    [[26, -24], [32, -8], [28, 18], [0, -30], [-26, -22]],
    [[-30, -24], [-26, -28], [0, -26], [-30, 8], [24, -20]],
    [[0, 34], [24, 30], [-24, 30], [0, -34]],
    [[0, -28], [-22, -24], [22, -24], [0, 30]],
  ]
  const modeLabelPos: Point[] = []
  centres.forEach(([cx, cy], m) => {
    const best = labelCandidates[m]
      .map(([dx, dy]): Point => [
        clamp(cx + dx, MAP.cardX + 18, MAP.cardX + MAP.cardW - 18),
        clamp(cy + dy, MAP.cardY + 24, MAP.cardY + MAP.cardH - 12),
      ])
      .sort((p1, p2) => {
        const score = (p: Point) => {
          const dA = Math.hypot(p[0] - spotA[0], p[1] - 4 - spotA[1])
          const dB = Math.hypot(p[0] - spotB[0], p[1] - 4 - spotB[1])
          const dOthers = modeLabelPos.length
            ? Math.min(...modeLabelPos.map((o) => Math.hypot(p[0] - o[0], p[1] - o[1])))
            : 100
          return Math.min(dA, dB, dOthers)
        }
        return score(p2) - score(p1)
      })[0]
    modeLabelPos.push(best)
  })

  // Non-overlapping A / B micro-badges next to dots A and B
  const badgeFor = (p: Point, avoid: Point[]): Point => {
    const offsets: Point[] = [[10, -6], [-10, -6], [10, 11], [-10, 11], [0, -11], [0, 14]]
    return offsets
      .map(([dx, dy]): Point => [
        clamp(p[0] + dx, MAP.cardX + 10, MAP.cardX + MAP.cardW - 10),
        clamp(p[1] + dy, MAP.cardY + 20, MAP.cardY + MAP.cardH - 8),
      ])
      .sort((c1, c2) => {
        const dist = (c: Point) => Math.min(...avoid.map((o) => Math.hypot(c[0] - o[0], c[1] - o[1])))
        return dist(c2) - dist(c1)
      })[0]
  }
  const badgeA = badgeFor(spotA, [spotB, ...modeLabelPos])
  const badgeB = badgeFor(spotB, [spotA, badgeA, ...modeLabelPos])

  const columnX = (d: number) => SHARE.left + SHARE.step * d
  const topShare = Math.max(...shares)

  /** Minimal clinical document icon used in Act 1 header. */
  function docIcon(x: number, y: number, color: string): string {
    return (
      `<path d="M${x} ${y}h8l3.5 3.5v10.5a1.5 1.5 0 0 1-1.5 1.5h-10a1.5 1.5 0 0 1-1.5-1.5v-12.5a1.5 1.5 0 0 1 1.5-1.5z" fill="${color}" fill-opacity="0.14" stroke="${color}" stroke-width="1"/>` +
      line(`M${x + 2} ${y + 6.5}h6.5M${x + 2} ${y + 9.5}h6.5M${x + 2} ${y + 12.5}h4.2`, color, 0.9, 'opacity="0.85"')
    )
  }

  /** Act 1: Clinical report weighting, 5-vote local LLM domain classification, and 18-domain profile. */
  function report(time: number): string {
    const outFade = 1 - phase(time, REPORTS, REPORTS + 0.55)
    if (outFade <= 0) return ''
    const kept = phaseOut(time, 2.0, 2.9)
    const scanT = phase(time, 0.35, 2.15)
    const scanOp = Math.sin(Math.PI * scanT) * 0.9
    const scanY = mix(ROW.top - 12, ROW.top + 5 * ROW.step - 6, scanT)

    let out =
      docIcon(12, 8.5, COLOR.pink) +
      label(28, 20, { en: 'Clinical report (illustrative)', ko: '임상 보고서 (예시 문장)' }, { color: COLOR.ink, role: 'head' }) +
      label(468, 20, { en: '309 reports → 248 autism', ko: '309건 중 자폐 248건' }, { anchor: 'end', color: COLOR.pink, role: 'meta' }) +
      rbox(10, 28, 460, 156, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(ROW.text, 44, { en: 'Observed sentence', ko: '임상 관찰 문장' }, { color: COLOR.dim, role: 'meta' }) +
      fade(phaseOut(time, 0.6, 1.0), label(ROW.bar, 44, { en: 'Weight', ko: '중요도' }, { color: COLOR.dim, role: 'meta' })) +
      fade(phaseOut(time, VOTE, VOTE + 0.45), label(ROW.votes - 3, 44, { en: '5 LLM votes', ko: 'LLM 5회' }, { color: COLOR.dim, role: 'meta' })) +
      fade(phaseOut(time, VOTE + 0.8, VOTE + 1.25), label(ROW.name, 44, { en: 'Domain (3/5+)', ko: '영역 (3/5 이상)' }, { color: COLOR.dim, role: 'meta' })) +
      `<rect x="14" y="50" width="452" height="1" fill="url(#reportprofile-rule-fade)"/>`

    if (scanOp > 0.02) {
      out += `<rect x="12" y="${n1(scanY)}" width="456" height="16" rx="3" fill="url(#reportprofile-scan-grad)" opacity="${scanOp.toFixed(2)}"/>`
    }

    SENTENCES.forEach((s, i) => {
      const y = ROW.top + i * ROW.step
      const grow = phaseOut(time, 0.75 + 0.14 * i, 1.55 + 0.14 * i)
      const isKept = Boolean(s.votes)
      const isSameness = s.domain === SAMENESS
      const accent = isSameness ? COLOR.pink : COLOR.ink
      const rowBarW = ROW.barWidth * s.weight * grow
      const row =
        (isKept ? fade(kept, rbox(12.5, y - 9.5, 2.2, 11.5, 1.1, accent)) : '') +
        label(ROW.text, y, s.text, { color: COLOR.ink, extra: 'style="font-size:11px"' }) +
        rbox(ROW.bar, y - 7.5, ROW.barWidth, 6.5, 2, COLOR.faint, 'fill-opacity="0.45"') +
        (rowBarW > 0.3 ? rbox(ROW.bar, y - 7.5, rowBarW, 6.5, 2, isKept ? accent : COLOR.soft) : '')

      out += isKept ? row : fade(1 - 0.70 * kept, row)
      if (!s.votes || !s.name) return

      const start = VOTE + 0.3 + 0.75 * KEPT.indexOf(s)
      range(5).forEach((v) => {
        const shown = phaseOut(time, start + 0.13 * v, start + 0.13 * v + 0.2)
        const agrees = v !== 1 && v !== 3 ? true : s.votes === 5 || (v === 3 && s.votes === 4)
        out += fade(
          shown,
          `<circle cx="${n1(ROW.votes + 9.2 * v)}" cy="${n1(y - 4)}" r="3.1" fill="${agrees ? accent : COLOR.bg}" stroke="${agrees ? accent : COLOR.dim}" stroke-width="1.15"/>`
        )
      })
      out += fade(
        phaseOut(time, start + 0.65, start + 1.0),
        label(ROW.tally, y - 0.5, `${s.votes}/5`, { color: COLOR.soft, extra: `style="${MONO};font-size:9.5px"` })
      )
      out += fade(
        phaseOut(time, start + 0.85, start + 1.25),
        rbox(
          ROW.name - 4,
          y - 10.5,
          136,
          14.5,
          3.5,
          isSameness ? COLOR.pink : COLOR.faint,
          `fill-opacity="${isSameness ? '0.14' : '0.28'}" stroke="${isSameness ? COLOR.pink : COLOR.dim}" stroke-opacity="${isSameness ? '0.55' : '0.35'}" stroke-width="0.8"`
        ) +
          label(ROW.name + 2, y - 0.2, s.name, {
            color: isSameness ? COLOR.pink : COLOR.ink,
            extra: 'style="font-size:10px;font-weight:500"',
          })
      )
    })

    // 3-step pipeline bar under the report card before the 18-domain profile tray unfolds at PROFILE
    const pipeOp = phaseOut(time, 0.25, 0.7) * (1 - phaseOut(time, PROFILE - 0.15, PROFILE + 0.3))
    if (pipeOp > 0) {
      const step = time < VOTE ? 0 : 1
      const pill = (cx: number, w: number, text: Bilingual, sub: Bilingual, active: boolean) =>
        rbox(
          cx - w / 2,
          208,
          w,
          44,
          6,
          active ? COLOR.pink : COLOR.faint,
          `fill-opacity="${active ? '0.12' : '0.14'}" stroke="${active ? COLOR.pink : COLOR.faint}" stroke-opacity="${active ? '0.68' : '0.95'}" stroke-width="0.9"`
        ) +
        label(cx, 226, text, {
          anchor: 'middle',
          color: active ? COLOR.ink : COLOR.soft,
          extra: 'style="font-size:10.5px;font-weight:600"',
        }) +
        label(cx, 241, sub, {
          anchor: 'middle',
          color: active ? COLOR.pink : COLOR.dim,
          extra: 'style="font-size:9.3px"',
        })
      out += fade(
        pipeOp,
        pill(82, 136, { en: '1. Korean LM', ko: '1. 한국어 언어모델' }, { en: 'Weigh key sentences', ko: '핵심 문장 중요도 산출' }, step === 0) +
          line('M154 230H168M165 227.5L168 230L165 232.5', COLOR.dim, 1) +
          pill(240, 136, { en: '2. Local LLM (5×)', ko: '2. 자체 LLM 5회 판정' }, { en: 'Keep ≥ 3/5 consensus', ko: '3회 이상 일치 영역 채택' }, step === 1) +
          line('M312 230H326M323 227.5L326 230L323 232.5', COLOR.dim, 1) +
          pill(398, 136, { en: '3. 18-domain profile', ko: '3. 18개 영역 비율' }, { en: 'Report composition', ko: '보고서별 특성 구성' }, false) +
          label(240, 272, {
            en: 'De-identified Korean clinical notes from one hospital (n = 309)',
            ko: '단일 병원 비식별 한국어 임상 보고서 309건 분석',
          }, { anchor: 'middle', color: COLOR.dim, role: 'meta' })
      )
    }

    return fade(outFade, out)
  }

  /** Act 1 bottom: 18-domain compositional share profile that condenses into a single map dot. */
  function profile(time: number): string {
    const away = phaseInOut(time, REPORTS, REPORTS + 0.85)
    if (time < PROFILE || away >= 1) return ''
    const showMeta = phaseOut(time, PROFILE + 0.25, PROFILE + 0.75) * (1 - phaseOut(time, REPORTS, REPORTS + 0.3))

    let bars = line(`M${SHARE.left - 3} ${SHARE.base}H${SHARE.left + 17 * SHARE.step + SHARE.width + 3}`, COLOR.dim, 0.9)
    shares.forEach((v, d) => {
      const grow = phaseOut(time, PROFILE + 0.85 + 0.045 * d, PROFILE + 1.6 + 0.045 * d)
      const h = (SHARE.height * v * grow) / topShare
      if (h > 0.4) {
        const isSam = d === SAMENESS
        const isHighlight = d === PLAY || d === SENSORY
        bars += rbox(
          columnX(d),
          SHARE.base - h,
          SHARE.width,
          h,
          2,
          isSam ? COLOR.pink : isHighlight ? COLOR.ink : COLOR.soft,
          `fill-opacity="${isSam ? '0.92' : isHighlight ? '0.78' : '0.52'}"`
        )
      }
    })

    const goal: Point = [spotA[0] + MAP.centred, spotA[1]]
    const size = mix(1, 0.02, away)
    const from: Point = [240, SHARE.base - 25]
    let out =
      fade(
        showMeta,
        rbox(10, 192, 460, 102, 6, COLOR.faint, `fill-opacity="0.10" stroke="${COLOR.faint}" stroke-width="0.85"`) +
          label(18, 206, { en: '18-domain report composition', ko: '보고서 18개 영역 비율 구성' }, { color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
          label(462, 206, { en: 'Broadly matched 15 expert-sorted reports', ko: '전문가 분류 15건과 대체로 일치' }, { anchor: 'end', color: COLOR.dim, role: 'meta' })
      ) +
      `<g transform="translate(${n1(mix(from[0], goal[0], away))} ${n1(mix(from[1], goal[1], away))}) scale(${size.toFixed(3)}) translate(${-from[0]} ${-from[1]})">${bars}</g>`

    // Domain category brackets beneath the 18 bars (7 core, 9 other clinical, 2 format)
    const bracket = (d0: number, d1: number, text: Bilingual) => {
      const x0 = columnX(d0)
      const x1 = columnX(d1) + SHARE.width
      const mid = (x0 + x1) / 2
      return (
        line(`M${n1(x0)} 274v3H${n1(x1)}v-3`, COLOR.dim, 0.8, 'opacity="0.7"') +
        label(mid, 288, text, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9.5px"' })
      )
    }
    out += fade(
      showMeta * phaseOut(time, PROFILE + 1.2, PROFILE + 1.7),
      bracket(0, 6, { en: 'Core autism (7)', ko: '자폐 핵심 (7)' }) +
        bracket(7, 15, { en: 'Other clinical (9)', ko: '기타 임상 (9)' }) +
        bracket(16, 17, { en: 'Format (2)', ko: '형식 (2)' })
    )

    // Animated transfer dots flying from the 3 classified sentences into their matching bars
    KEPT.forEach((s, i) => {
      const go = phaseInOut(time, PROFILE + 0.08 + 0.14 * i, PROFILE + 1.05 + 0.14 * i)
      if (go <= 0 || go >= 1 || s.domain === undefined) return
      const sy = ROW.top + SENTENCES.indexOf(s) * ROW.step - 4
      const sx = ROW.name + 34
      const tx = columnX(s.domain) + SHARE.width / 2
      const ty = SHARE.base - 6
      const inv = 1 - go
      const ctrlX = (sx + tx) / 2
      const ctrlY = Math.min(sy, ty) + 28
      const px = inv * inv * sx + 2 * inv * go * ctrlX + go * go * tx
      const py = inv * inv * sy + 2 * inv * go * ctrlY + go * go * ty
      out += dots([[px, py]], 3.2, s.domain === SAMENESS ? COLOR.pink : COLOR.ink)
    })

    return out
  }

  /** Act 2-5 Left Panel: 248-report compositional map, 4 density modes, border rings, and confound check. */
  function map(time: number): string {
    if (time < REPORTS) return ''
    const dense = phaseOut(time, DENSE, DENSE + 1.0)
    const marked = phaseOut(time, BORDER, BORDER + 0.75)
    const linked = phaseOut(time, LAYER1_AT + 0.4, LAYER1_AT + 1.2)
    const compare = phaseOut(time, COMPARE, COMPARE + 0.55)
    const confoundIn = phaseInOut(time, CONFOUND, CONFOUND + 0.55) * (1 - phaseInOut(time, SYNTH, SYNTH + 0.55))
    const residualIn = phaseInOut(time, RESIDUAL, RESIDUAL + 0.6) * (1 - phaseInOut(time, SYNTH, SYNTH + 0.55))

    const shift = MAP.centred * (1 - phaseInOut(time, VARIANCE - 0.35, VARIANCE + 0.45))

    const fullPts: Point[] = []
    const strayPts: Point[] = []
    const psychPts: Point[] = []
    const nonPsychPts: Point[] = []

    spots.forEach((p, i) => {
      if (i === pair[0] || time < enters[i]) return
      if (strays[i]) strayPts.push(p)
      else fullPts.push(p)
      if (isPsych[i]) psychPts.push(p)
      else nonPsychPts.push(p)
    })

    // Density contours soften dramatically when report-type effect is removed (Act 4 residual step)
    const contourOp = dense * mix(1, 0.14, residualIn)
    const contoursMarkup = modeContours
      .map((mc, k) => {
        const isM4Highlight = k === 3 && confoundIn > 0.05 && residualIn < 0.8
        const shellMarkup = mc.shells
          .map(
            (d) =>
              `<path d="${d}" fill="${isM4Highlight ? COLOR.pink : COLOR.ink}" fill-opacity="${isM4Highlight ? (0.09 * confoundIn + 0.07 * (1 - confoundIn)).toFixed(3) : '0.075'}"/>`
          )
          .join('')
        const ringStroke = isM4Highlight ? COLOR.pink : COLOR.soft
        const ringOp = isM4Highlight ? mix(0.28, 0.78, confoundIn * (1 - residualIn)) : 0.25
        const ringDash = residualIn > 0.1 ? 'stroke-dasharray="2 4"' : 'stroke-dasharray="3 3"'
        return shellMarkup + `<path d="${mc.outer}" fill="none" stroke="${ringStroke}" stroke-opacity="${ringOp.toFixed(2)}" stroke-width="${isM4Highlight ? '1.3' : '0.8'}" ${ringDash}/>`
      })
      .join('')

    // Standard points vs confound-highlighted psychological assessment points
    const rings = strayPts
      .map(([x, y]) => `<circle cx="${n1(x)}" cy="${n1(y)}" r="2.2" fill="${COLOR.bg}" stroke="${COLOR.ink}" stroke-width="1.05"/>`)
      .join('')

    const normalDots =
      dots(fullPts, 2.2, COLOR.soft, 'opacity="0.82"') +
      (marked < 1 ? dots(strayPts, 2.2, COLOR.soft, `opacity="${(0.82 * (1 - marked)).toFixed(2)}"`) : '') +
      fade(marked, rings)

    const confoundDots =
      dots(nonPsychPts, 2.0, COLOR.dim, 'opacity="0.45"') +
      dots(psychPts, 2.4, COLOR.pink, 'opacity="0.88"')

    const showNormalDots = 1 - confoundIn * (1 - residualIn)
    const showConfoundDots = confoundIn * (1 - residualIn)

    let out =
      label(
        MAP.cardX,
        20,
        time < DENSE
          ? { en: '248 autistic reports', ko: '자폐 보고서 248건' }
          : confoundIn > 0.3 && residualIn < 0.5
            ? { en: 'Report-type distribution', ko: '보고서 종류별 분포' }
            : residualIn >= 0.5
              ? { en: 'Report type removed', ko: '보고서 종류 영향 제거' }
              : { en: '248 reports (4 modes)', ko: '자폐 보고서 248건 (4개 모드)' },
        { color: COLOR.ink, role: 'head' }
      ) +
      rbox(MAP.cardX, MAP.cardY, MAP.cardW, MAP.cardH, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      // Subtle compositional PCA coordinate guides in bottom-left corner
      line(`M${MAP.cardX + 10} ${MAP.cardY + MAP.cardH - 12}h16M${MAP.cardX + 10} ${MAP.cardY + MAP.cardH - 12}v-16`, COLOR.dim, 0.8, 'opacity="0.55"') +
      label(MAP.cardX + 29, MAP.cardY + MAP.cardH - 9.5, 'PC1', { color: COLOR.dim, extra: 'style="font-size:8.5px"' }) +
      label(MAP.cardX + 10, MAP.cardY + MAP.cardH - 31, 'PC2', { color: COLOR.dim, extra: 'style="font-size:8.5px"' }) +
      fade(contourOp, contoursMarkup) +
      fade(showNormalDots, normalDots) +
      fade(showConfoundDots, confoundDots)

    // Soft-membership rays from Report A to mode centers during Layer 1 reveal
    if (linked > 0) {
      const rayFade = 1 - phaseOut(time, LAYER2_AT - 0.3, LAYER2_AT + 0.15)
      if (rayFade > 0) {
        out += fade(
          rayFade,
          centres
            .map((c, m) => {
              const p = chance[pair[0]][m]
              return p < 0.008
                ? ''
                : line(
                    `M${n1(spotA[0])} ${n1(spotA[1])}L${n1(mix(spotA[0], c[0], linked))} ${n1(mix(spotA[1], c[1], linked))}`,
                    COLOR.pink,
                    0.8 + 3.6 * p,
                    'opacity="0.72"'
                  )
            })
            .join('')
        )
      }
    }

    // Highlighted focal reports A (pink) and B (ink)
    const pinDot = (p: Point, color: string, halo = false) =>
      (halo ? `<circle cx="${n1(p[0])}" cy="${n1(p[1])}" r="8" fill="${color}" fill-opacity="0.16"/>` : '') +
      `<circle cx="${n1(p[0])}" cy="${n1(p[1])}" r="4.6" fill="${color}" stroke="${COLOR.bg}" stroke-width="1.4"/>`

    const showA = phaseOut(time, REPORTS + 0.6, REPORTS + 0.9) * (1 - showConfoundDots)
    const showB = compare * (1 - showConfoundDots)
    out +=
      fade(showB, pinDot(spotB, COLOR.ink)) +
      fade(showA, pinDot(spotA, COLOR.pink, time >= LAYER1_AT)) +
      fade(
        phaseOut(time, LAYER1_AT + 0.2, LAYER1_AT + 0.6) * (1 - showConfoundDots),
        label(badgeA[0], badgeA[1], 'A', {
          anchor: 'middle',
          color: COLOR.pink,
          extra: `style="font-size:10px;font-weight:700" ${HALO}`,
        })
      ) +
      fade(
        compare * (1 - showConfoundDots),
        label(badgeB[0], badgeB[1], 'B', {
          anchor: 'middle',
          color: COLOR.ink,
          extra: `style="font-size:10px;font-weight:700" ${HALO}`,
        })
      )

    // Mode labels M1..M4
    const modeLabelOp = phaseOut(time, DENSE + 0.55, DENSE + 1.05) * mix(1, 0.32, residualIn)
    out += fade(
      modeLabelOp,
      modeLabelPos
        .map(([lx, ly], m) => {
          const m4Hi = m === 3 && showConfoundDots > 0.2
          return label(lx, ly, `M${m + 1}`, {
            anchor: 'middle',
            color: m4Hi ? COLOR.pink : COLOR.ink,
            extra: `style="font-size:11px;font-weight:600" ${HALO}`,
          })
        })
        .join('')
    )

    // Top-right badge inside map card
    const mapBadge =
      time < DENSE
        ? { en: 'ILR + PCA', ko: 'ILR + PCA' }
        : time < VARIANCE
          ? { en: '50 starts: stable', ko: '50회 시작: 안정' }
          : showConfoundDots > 0.3
            ? { en: 'M4: psych. reports', ko: 'M4: 심리평가 집중' }
            : residualIn > 0.3
              ? { en: 'Modes dissolve', ko: '모드 경계 약화' }
              : { en: '25% modes, 75% within', ko: '모드 25%, 내부 75%' }

    out += fade(
      phaseOut(time, REPORTS + 0.5, REPORTS + 0.9),
      label(MAP.cardX + MAP.cardW - 8, MAP.cardY + 13, mapBadge, {
        anchor: 'end',
        color: showConfoundDots > 0.3 ? COLOR.pink : COLOR.soft,
        extra: 'style="font-size:9.5px"',
      })
    )

    // Bottom legend directly under map card
    const showBorderLegend = marked * (1 - showConfoundDots) * (1 - residualIn)
    out += fade(
      showBorderLegend,
      `<circle cx="${MAP.cardX + 6}" cy="281" r="2.8" fill="${COLOR.bg}" stroke="${COLOR.ink}" stroke-width="1.15"/>` +
        label(MAP.cardX + 15, 284.5, { en: '~1 in 5 closer to another mode', ko: '약 5건 중 1건은 다른 모드에 가까움' }, { color: COLOR.soft, extra: 'style="font-size:9.8px"' })
    )
    out += fade(
      showConfoundDots,
      `<circle cx="${MAP.cardX + 6}" cy="281" r="2.8" fill="${COLOR.pink}"/>` +
        label(MAP.cardX + 15, 284.5, { en: 'Psychological assessment reports', ko: '심리평가 보고서 (M4에 집중)' }, { color: COLOR.pink, extra: 'style="font-size:9.8px"' })
    )
    out += fade(
      residualIn,
      `<circle cx="${MAP.cardX + 6}" cy="281" r="3.2" fill="${COLOR.pink}"/>` +
        label(MAP.cardX + 15, 284.5, { en: 'Individual differences stay intact', ko: '개인별 특성 차이는 그대로 유지' }, { color: COLOR.ink, extra: 'style="font-size:9.8px"' })
    )

    return shift > 0.1 ? `<g transform="translate(${n1(shift)} 0)">${out}</g>` : out
  }

  /** Act 2 Right Panel (19.4s - 22.0s): Variance decomposition (~25% modes vs ~75% within) motivating two layers. */
  function variancePanel(time: number): string {
    const shown = phaseOut(time, VARIANCE, VARIANCE + 0.5) * (1 - phaseInOut(time, LAYER1_AT - 0.15, LAYER1_AT + 0.3))
    if (shown <= 0) return ''
    const grow = phaseOut(time, VARIANCE + 0.3, VARIANCE + 1.1)
    const x = PANEL.left
    const w = PANEL.right - PANEL.left
    const barX = x + 12
    const barW = w - 24
    const w25 = barW * 0.25 * grow
    const w75 = (barW * 0.75 - 2) * grow

    return fade(
      shown,
      line(`M${PANEL.left - 7} 12V288`, COLOR.faint, 0.9) +
        label(x, 20, { en: 'Why not fixed subtypes?', ko: '유형 나누기의 한계' }, { color: COLOR.ink, role: 'head' }) +
        rbox(x, 28, w, 128, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(barX, 46, { en: 'Variance across 248 reports', ko: '보고서 248건 차이의 구성' }, { color: COLOR.soft, role: 'meta' }) +
        rbox(barX, 56, barW, 18, 4, COLOR.faint, 'fill-opacity="0.45"') +
        (w25 > 0.5 ? rbox(barX, 56, w25, 18, 3.5, COLOR.soft, 'fill-opacity="0.72"') : '') +
        (w75 > 0.5 ? rbox(barX + barW * 0.25 + 2, 56, w75, 18, 3.5, COLOR.pink, 'fill-opacity="0.88"') : '') +
        fade(
          phaseOut(time, VARIANCE + 0.55, VARIANCE + 1.0),
          label(barX, 98, '~25%', { color: COLOR.ink, extra: `style="${MONO};font-size:16px;font-weight:700"` }) +
            label(barX, 113, { en: 'Between modes', ko: '네 모드 간 차이' }, { color: COLOR.soft, extra: 'style="font-size:10px"' }) +
            label(barX + barW, 98, '~75%', { anchor: 'end', color: COLOR.pink, extra: `style="${MONO};font-size:16px;font-weight:700"` }) +
            label(barX + barW, 113, { en: 'Within each mode', ko: '같은 모드 안 차이' }, { anchor: 'end', color: COLOR.pink, extra: 'style="font-size:10px"' }) +
            line(`M${barX} 126H${barX + barW}`, COLOR.faint, 0.8) +
            label(barX, 143, { en: 'Most differences lie inside modes', ko: '차이의 대부분은 같은 모드 안' }, { color: COLOR.soft, role: 'meta' })
        ) +
        rbox(x, 166, w, 100, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(barX, 186, { en: '50 random starts', ko: '50회 무작위 시작' }, { color: COLOR.soft, role: 'meta' }) +
        label(barX + barW, 186, { en: '4 stable modes', ko: '4개 모드 재현' }, { anchor: 'end', color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
        label(barX, 208, { en: 'Blurred borders', ko: '경계 넘는 보고서' }, { color: COLOR.soft, role: 'meta' }) +
        label(barX + barW, 208, { en: '~1 in 5 (~20%)', ko: '약 5건 중 1건' }, { anchor: 'end', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' }) +
        line(`M${barX} 222H${barX + barW}`, COLOR.faint, 0.8) +
        label(barX, 240, { en: 'Next: two-layer fingerprint', ko: '대안: 두 층의 특성 지문' }, { color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
        label(barX, 255, { en: 'No hard subtype labels', ko: '고정된 유형 이름을 붙이지 않음' }, { color: COLOR.dim, extra: 'style="font-size:9.8px"' })
    )
  }

  /** Act 3 & Act 5 Right Panel: Two-layer phenotype fingerprint for Report A and Report B. */
  function fingerprint(time: number): string {
    const enter = phaseOut(time, LAYER1_AT, LAYER1_AT + 0.5)
    const hideForConfound = phaseInOut(time, CONFOUND - 0.1, CONFOUND + 0.45) * (1 - phaseInOut(time, SYNTH, SYNTH + 0.55))
    const panelOp = enter * (1 - hideForConfound)
    if (panelOp <= 0) return ''

    const layer2 = phaseOut(time, LAYER2_AT, LAYER2_AT + 0.5)
    const compare = phaseOut(time, COMPARE, COMPARE + 0.5)
    const synthIn = phaseOut(time, SYNTH + 0.25, SYNTH + 0.75)
    const grown = [phaseOut(time, LAYER1_AT + 0.55, LAYER1_AT + 1.45), phaseOut(time, COMPARE + 0.25, COMPARE + 1.05)]
    const tint = [COLOR.pink, COLOR.ink]

    let out =
      line(`M${PANEL.left - 7} 12V288`, COLOR.faint, 0.9) +
      label(PANEL.left, 20, { en: 'Layer 1: mode probability', ko: '첫째 층: 모드별 확률' }, { color: COLOR.ink, role: 'head' }) +
      label(LAYER1.colA, 35, 'A', { anchor: 'end', color: COLOR.pink, extra: 'style="font-size:9.8px;font-weight:700"' }) +
      fade(compare, label(LAYER1.colB, 35, 'B', { anchor: 'end', color: COLOR.ink, extra: 'style="font-size:9.8px;font-weight:700"' }))

    MODES.forEach((_, m) => {
      const y = LAYER1.top + m * LAYER1.step
      out +=
        label(PANEL.left, y + 9.5, `M${m + 1}`, { color: m === 0 ? COLOR.ink : COLOR.soft, role: 'meta' }) +
        rbox(LAYER1.trackX, y, LAYER1.trackW, 12, 2.5, COLOR.faint, 'fill-opacity="0.48"')
      pair.forEach((idx, k) => {
        const p = chance[idx][m]
        const w = LAYER1.trackW * p * grown[k]
        if (w > 0.4) {
          out += rbox(LAYER1.trackX + 0.5, y + 1 + 5.3 * k, Math.max(2, w - 0.5), 4.6, 1.8, tint[k])
        }
        const pct = `${Math.round(p * 100)}%`
        const colX = k === 0 ? LAYER1.colA : LAYER1.colB
        out += fade(
          grown[k],
          label(colX, y + 9.3, pct, {
            anchor: 'end',
            color: k === 0 ? (m === 0 ? COLOR.pink : COLOR.soft) : m === 0 ? COLOR.ink : COLOR.dim,
            extra: `style="${MONO};font-size:9.5px${m === 0 ? ';font-weight:600' : ''}"`,
          })
        )
      })
    })

    const strip = (k: number, open: number) => {
      if (open <= 0) return ''
      const base = LAYER2.base[k]
      const grow = k === 0 ? phaseOut(time, LAYER2_AT + 0.5, LAYER2_AT + 1.45) : phaseOut(time, COMPARE + 0.5, COMPARE + 1.45)
      const band = USUAL * LAYER2.unit
      const w = PANEL.right - PANEL.left

      let markup =
        label(PANEL.left + 1, base - band - 4, k === 0 ? 'A' : 'B', {
          color: tint[k],
          extra: 'style="font-size:9.8px;font-weight:700"',
        }) +
        rbox(PANEL.left, base - band, w, 2 * band, 3, COLOR.faint, 'fill-opacity="0.46"') +
        line(`M${PANEL.left} ${n1(base - band)}H${PANEL.right}M${PANEL.left} ${n1(base + band)}H${PANEL.right}`, COLOR.dim, 0.65, 'stroke-dasharray="2 3" opacity="0.45"')

      scores[k].forEach((z, d) => {
        const h = z * LAYER2.unit * grow
        if (Math.abs(h) < 0.25) return
        const usual = Math.abs(z) < USUAL
        markup += rbox(
          PANEL.left + 4 + d * LAYER2.step,
          h > 0 ? base - h : base,
          LAYER2.width,
          Math.abs(h),
          1.4,
          tint[k],
          usual ? 'fill-opacity="0.48"' : ''
        )
      })
      markup += line(`M${PANEL.left} ${base}H${PANEL.right}`, COLOR.soft, 0.85)

      if (k === 0) {
        const barRight = PANEL.left + 4 + SAMENESS * LAYER2.step + LAYER2.width
        const samTop = base - scores[0][SAMENESS] * LAYER2.unit
        const callY = Math.min(samTop + 4.5, base - band - 5.5)
        const zStr = `+${scores[0][SAMENESS].toFixed(1)} SD`
        markup += fade(
          phaseOut(time, LAYER2_AT + 1.25, LAYER2_AT + 1.75),
          line(`M${n1(barRight + 2)} ${n1(callY)}H${n1(barRight + 8)}`, COLOR.pink, 1) +
            label(barRight + 11, callY + 3.2, { en: `Sameness (${zStr})`, ko: `같은 것 고집 (${zStr})` }, { color: COLOR.pink, extra: 'style="font-size:9.8px;font-weight:600"' })
        )
      } else {
        markup += fade(
          phaseOut(time, COMPARE + 1.15, COMPARE + 1.65),
          label(PANEL.right, base - band - 4, { en: 'Within usual M1 range', ko: 'M1 보통 범위 안' }, { anchor: 'end', color: COLOR.soft, extra: 'style="font-size:9.5px"' })
        )
      }
      return fade(open, markup)
    }

    out += fade(
      layer2,
      line(`M${PANEL.left} 116H${PANEL.right}`, COLOR.faint, 0.85) +
        label(PANEL.left, LAYER2.title, { en: 'Layer 2: vs M1 average', ko: '둘째 층: M1 평균과 비교' }, { color: COLOR.ink, role: 'head' }) +
        label(PANEL.right, LAYER2.title, { en: '18 domains', ko: '18개 영역' }, { anchor: 'end', color: COLOR.dim, extra: 'style="font-size:9.5px"' }) +
        rbox(PANEL.left, 264, 12, 8, 2, COLOR.faint, 'fill-opacity="0.72"') +
        label(PANEL.left + 17, 271.5, { en: 'Usual M1 range (±2 SD)', ko: 'M1 보통 범위 (±2 SD)' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
        fade(
          synthIn,
          label(PANEL.left, 286, { en: 'Research summary only, not diagnostic', ko: '연구용 요약이며 진단이나 치료용 아님' }, { color: COLOR.dim, extra: 'style="font-size:9.5px"' })
        )
    )

    return fade(panelOp, out + strip(0, layer2) + strip(1, compare))
  }

  /** Act 4 Right Panel (32.8s - 38.0s): Report-type confound check & LLM reliability caveats. */
  function confoundPanel(time: number): string {
    const shown = phaseInOut(time, CONFOUND, CONFOUND + 0.5) * (1 - phaseInOut(time, SYNTH, SYNTH + 0.5))
    if (shown <= 0) return ''

    const x = PANEL.left
    const w = PANEL.right - PANEL.left
    const padL = x + 11
    const padR = x + w - 11
    const barX = x + 36
    const barW = w - 76
    const growBars = phaseOut(time, CONFOUND + 0.35, CONFOUND + 1.15)
    const residIn = phaseOut(time, RESIDUAL, RESIDUAL + 0.65)

    let bars = ''
    psychPct.forEach((pct, m) => {
      const y = 70 + m * 17
      const isM4 = m === 3
      const fw = (barW * pct * growBars) / 100
      bars +=
        label(padL, y + 8.5, `M${m + 1}`, { color: isM4 ? COLOR.pink : COLOR.soft, role: 'meta', extra: isM4 ? 'style="font-weight:700"' : '' }) +
        rbox(barX, y, barW, 10, 2.5, COLOR.faint, 'fill-opacity="0.48"') +
        (fw > 0.4 ? rbox(barX, y, fw, 10, 2.5, isM4 ? COLOR.pink : COLOR.soft, isM4 ? '' : 'fill-opacity="0.6"') : '') +
        label(padR, y + 8.5, `${pct}%`, {
          anchor: 'end',
          color: isM4 ? COLOR.pink : COLOR.soft,
          extra: `style="${MONO};font-size:9.5px${isM4 ? ';font-weight:700' : ''}"`,
        })
    })

    return fade(
      shown,
      line(`M${PANEL.left - 7} 12V288`, COLOR.faint, 0.9) +
        label(x, 20, { en: 'Report-type check', ko: '보고서 종류 영향 검증' }, { color: COLOR.ink, role: 'head' }) +
        rbox(x, 28, w, 114, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(padL, 45, { en: 'Psych. assessment share', ko: '모드별 심리평가 보고서 비율' }, { color: COLOR.soft, role: 'meta' }) +
        label(padL, 58, { en: 'Modes are not kinds of autism', ko: '네 모드는 자폐의 종류가 아님' }, { color: COLOR.pink, extra: 'style="font-size:9.5px"' }) +
        bars +
        fade(
          1 - residIn,
          rbox(x, 150, w, 116, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
            label(padL, 169, { en: 'Why report format matters', ko: '보고서 형식의 영향' }, { color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
            label(padL, 189, { en: 'M4 consists almost entirely of', ko: 'M4는 거의 모두 심리평가' }, { color: COLOR.soft, extra: 'style="font-size:9.8px"' }) +
            label(padL, 203, { en: 'psychological assessment notes.', ko: '보고서로 구성되어 있음.' }, { color: COLOR.soft, extra: 'style="font-size:9.8px"' }) +
            line(`M${padL} 217H${padR}`, COLOR.faint, 0.85) +
            label(padL, 234, { en: 'Next: test removing report type', ko: '다음: 보고서 종류 효과를 제거해' }, { color: COLOR.pink, extra: 'style="font-size:9.6px;font-weight:500"' }) +
            label(padL, 248, { en: 'to see which layer remains', ko: '어느 층이 남는지 확인' }, { color: COLOR.soft, extra: 'style="font-size:9.6px"' })
        ) +
        fade(
          residIn,
          rbox(x, 150, w, 116, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
            label(padL, 168, { en: 'After removing report type', ko: '보고서 종류 효과를 뺀 뒤' }, { color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
            rbox(padL, 178, 8, 8, 2, 'none', `stroke="${COLOR.dim}" stroke-width="1" stroke-dasharray="2 2"`) +
            label(padL + 14, 185.5, { en: '4 modes', ko: '네 모드' }, { color: COLOR.soft, extra: 'style="font-size:10px"' }) +
            label(padR, 185.5, { en: 'Inconsistent', ko: '일정치 않음' }, { anchor: 'end', color: COLOR.dim, extra: 'style="font-size:10px"' }) +
            rbox(padL, 199, 8, 8, 2, COLOR.pink) +
            label(padL + 14, 206.5, { en: 'Individual traits', ko: '개인별 특성' }, { color: COLOR.ink, extra: 'style="font-size:10px;font-weight:600"' }) +
            label(padR, 206.5, { en: 'Persist', ko: '그대로 남음' }, { anchor: 'end', color: COLOR.pink, extra: 'style="font-size:10px;font-weight:600"' }) +
            line(`M${padL} 219H${padR}`, COLOR.faint, 0.85) +
            label(padL, 235, { en: 'Lower LLM reliability in emotion', ko: '정서와 행동 문제 영역은' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
            label(padL, 249, { en: 'and behavior-problem domains', ko: 'LLM 분류 정확도가 더 낮음' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' })
        ) +
        label(x, 284, { en: 'Single-hospital data; needs replication', ko: '단일 병원 자료로 외부 검증 필요' }, { color: COLOR.dim, extra: 'style="font-size:9.5px"' })
    )
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') +
      report(time) +
      profile(time) +
      map(time) +
      variancePanel(time) +
      fingerprint(time) +
      confoundPanel(time),
    caption(time) {
      if (time < VOTE)
        return {
          en: 'Language model weighs key sentences in clinical reports',
          ko: '한국어 언어모델이 임상 보고서의 핵심 문장을 선별',
        }
      if (time < PROFILE)
        return {
          en: 'Local LLM assigns 18 domains by at least 3 of 5 votes',
          ko: '자체 LLM이 문장마다 5회 판정해 3회 이상 일치한 영역 부여',
        }
      if (time < REPORTS)
        return {
          en: 'Each report becomes a share profile across all 18 domains',
          ko: '보고서 한 건을 18개 임상 영역의 비율 분포로 변환',
        }
      if (time < DENSE)
        return {
          en: '248 autistic reports mapped closer when profiles match',
          ko: '자폐 보고서 248건을 영역 비율이 비슷할수록 가까이 배치',
        }
      if (time < BORDER)
        return {
          en: 'Four dense modes emerge stably across 50 random starts',
          ko: '보고서가 모인 네 모드는 50회 반복 시작에서도 안정적',
        }
      if (time < VARIANCE)
        return {
          en: 'Blurred borders: about 1 in 5 reports lie nearer another',
          ko: '흐릿한 경계: 5건 중 약 1건은 다른 모드에 더 가까움',
        }
      if (time < LAYER1_AT)
        return {
          en: 'Modes explain ~25% of variation; ~75% lies within modes',
          ko: '모드는 차이의 약 25%만 설명하고 약 75%는 모드 안 차이',
        }
      if (time < LAYER2_AT)
        return {
          en: 'Layer 1: soft probability of belonging to each mode',
          ko: '첫째 층: 유형 이름 대신 네 모드에 속할 확률을 기록',
        }
      if (time < COMPARE)
        return {
          en: 'Layer 2: domains standing out from the same-mode average',
          ko: '둘째 층: 같은 모드 평균보다 뚜렷하게 두드러진 영역 표시',
        }
      if (time < CONFOUND)
        return {
          en: 'Same mode probability, yet distinct second-layer profiles',
          ko: '같은 모드 확률이지만 둘째 층 특성이 전혀 다른 두 보고서',
        }
      if (time < RESIDUAL)
        return {
          en: 'One mode is mostly psych reports, reflecting report format',
          ko: '한 모드는 대부분 심리평가 보고서로 작성 형식이 반영됨',
        }
      if (time < SYNTH)
        return {
          en: 'Removing report type blurs modes; individual traits remain',
          ko: '보고서 종류 영향을 빼면 모드는 흔들려도 개인 차이는 남음',
        }
      return {
        en: 'Two-layer research fingerprint across 248 clinical reports',
        ko: '임상 보고서 248건에서 정리한 연구용 두 층 자폐 지문',
      }
    },
  }
}
