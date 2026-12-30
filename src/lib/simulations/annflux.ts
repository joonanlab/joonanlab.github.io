/**
 * Learning how perturbed cells move, after AnnFlux (Choi et al., 2026, bioRxiv).
 *
 * 1. Destructive single-cell snapshots: measuring single-cell gene activity destroys each cell,
 *    leaving only before and after populations on a map of cell states.
 * 2. Learning drift fields (Gene A, then Gene B): for each perturbation, AnnFlux fits a
 *    position-dependent drift field v(x) across rounds of gradient descent and moves control
 *    cells by Euler-Maruyama steps of dx = v(x) ds + sigma dW, reducing fitting error each round.
 * 3. Held-out timepoint reconstruction: in lung cancer cells followed over 7 days with Day 1
 *    left out of training, the learned continuous drift field reconstructs Day 1 cell states.
 * 4. Unseen gene pair (A + B) via prior knowledge: using biological knowledge of genes and drugs,
 *    AnnFlux predicts a non-additive drift field for A + B (diverging from the naive additive sum)
 *    that matches measured A + B cells.
 * 5. Distribution spread vs other AI models & honest scope: on unseen gene pairs, AnnFlux's
 *    predicted cell spread lies closer to measurements than endpoint-only AI models, while
 *    remaining dataset-specific, not best on every test, and a guide for experiments to confirm.
 */
import {
  COLOR, HALO, arrow, clamp, label, line, mean, mix, n1, normal, phase, phaseInOut, phaseOut, range,
  type Bilingual, type Random, type Scene,
} from './core'

type Point = [number, number]
/** For x and y: constant drift and its linear variation across the cell-state map. */
type Field = [number[], number[]]

const MONO = 'font-family:var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)'

const MAP = { x: 14, y: 30, w: 312, h: 238 }
const PANEL = { x: 334, y: 30, w: 132, h: 238 }

const DEFS =
  `<clipPath id="annflux-map-clip"><rect x="${MAP.x + 1}" y="${MAP.y + 1}" width="${MAP.w - 2}" height="${MAP.h - 2}" rx="5"/></clipPath>` +
  `<clipPath id="annflux-comp-top"><rect x="24" y="58" width="234" height="84" rx="4"/></clipPath>` +
  `<clipPath id="annflux-comp-bot"><rect x="24" y="172" width="234" height="84" rx="4"/></clipPath>` +
  `<linearGradient id="annflux-rule-fade" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `<stop offset="15%" stop-color="${COLOR.faint}" stop-opacity="0.9"/>` +
  `<stop offset="85%" stop-color="${COLOR.faint}" stop-opacity="0.9"/>` +
  `<stop offset="100%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `</linearGradient>`

const CELLS = 36
const STEPS = 44
const SPREAD = 10.5
const SIGMA = 10.5

/** Key state coordinates inside the left cell-state map (x in [14, 326], y in [30, 268]). */
const CONTROL: Point = [76, 200]
const TARGET_A: Point = [114, 96]
const TARGET_B: Point = [258, 204]
const TARGET_AB: Point = [184, 150]
const SUM: Point = [TARGET_A[0] + TARGET_B[0] - CONTROL[0], TARGET_A[1] + TARGET_B[1] - CONTROL[1]]

/** Lung cancer 7-day trajectory coordinates inside the same map frame. */
const LC_D0: Point = [64, 204]
const LC_D7: Point = [272, 88]

/** Timeline in seconds (total 41.0s). */
const SNAP_A = 1.6
const SNAP_B = 3.0
const SNAP_GAP = 4.4

const ACT2_A = 6.8
const ROUND = 1.12
const MOVE = 0.84
const ACT2_B = ACT2_A + 4 * ROUND + 0.32 // 11.6
const ACT3 = ACT2_B + 4 * ROUND + 0.32 // 16.4

const LC_FLOW = ACT3 + 2.4 // 18.8
const LC_REVEAL = ACT3 + 5.2 // 21.6
const ACT4 = 24.4

const PAIR_FLOW = ACT4 + 1.8 // 26.2
const PAIR_COMPARE = ACT4 + 5.0 // 29.4
const ACT5 = 33.2
const SCOPE = 37.2
const END = 41.0

/** Gradient descent checkpoints shown in Act 2. */
const KEPT = [0, 6, 18, 60]
const RATE = 0.085

const features = ([x, y]: Point) => [1, (x - (MAP.x + MAP.w / 2)) / 100, (y - (MAP.y + MAP.h / 2)) / 100]

const flow = (field: Field, p: Point): Point => {
  const f = features(p)
  return [
    f[0] * field[0][0] + f[1] * field[0][1] + f[2] * field[0][2],
    f[0] * field[1][0] + f[1] * field[1][1] + f[2] * field[1][2],
  ]
}

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

const fade = (opacity: number, markup: string) =>
  opacity <= 0.01 || !markup ? '' : opacity >= 0.99 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

/** Crisp individual cell circles with background halo so overlapping clouds stay distinct on dark and white. */
function cellDots(points: Point[], r: number, fill: string, opacity = 0.85, strokeW = 0.65): string {
  const op = opacity < 0.99 ? ` fill-opacity="${opacity.toFixed(2)}"` : ''
  return points
    .map(
      ([x, y]) =>
        `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" fill="${fill}"${op} stroke="${COLOR.bg}" stroke-width="${strokeW}"/>`
    )
    .join('')
}

/** 1.7-SD covariance ellipse fitted to a 2D cell cloud, showing population spread directly. */
function spreadEllipse(points: Point[], stroke: string, extra = ''): string {
  const cx = mean(points.map((p) => p[0]))
  const cy = mean(points.map((p) => p[1]))
  let sxx = 0
  let syy = 0
  let sxy = 0
  for (const [x, y] of points) {
    const dx = x - cx
    const dy = y - cy
    sxx += dx * dx
    syy += dy * dy
    sxy += dx * dy
  }
  const inv = 1 / Math.max(1, points.length - 1)
  sxx *= inv
  syy *= inv
  sxy *= inv
  const trace = sxx + syy
  const det = Math.sqrt(Math.max(0, (sxx - syy) * (sxx - syy) + 4 * sxy * sxy))
  const l1 = Math.max(25, (trace + det) / 2)
  const l2 = Math.max(25, (trace - det) / 2)
  const angle = (0.5 * Math.atan2(2 * sxy, sxx - syy) * 180) / Math.PI
  const rx = 1.65 * Math.sqrt(l1)
  const ry = 1.65 * Math.sqrt(l2)
  return `<ellipse cx="${n1(cx)}" cy="${n1(cy)}" rx="${n1(rx)}" ry="${n1(ry)}" transform="rotate(${n1(angle)} ${n1(cx)} ${n1(cy)})" fill="none" stroke="${stroke}" ${extra}/>`
}

export function create(random: Random): Scene {
  /** Bounded normal draw so single outliers never collide with frame edges or labels. */
  const near = (): number => {
    const v = normal(random)
    return Math.abs(v) < 1.95 ? v : near()
  }
  const cloud = (at: Point, sx: number, sy = sx, rot = 0): Point[] => {
    const c = Math.cos(rot)
    const s = Math.sin(rot)
    return range(CELLS).map((): Point => {
      const u = sx * near()
      const v = sy * near()
      return [at[0] + u * c - v * s, at[1] + u * s + v * c]
    })
  }
  const nudge = ([x, y]: Point, amp = 7): Point => [x + amp * (random() - 0.5), y + amp * (random() - 0.5)]
  const wide = Math.hypot(SPREAD, SIGMA)

  // Perturbation map populations (Acts 1, 2, 4, 5)
  const control = cloud(CONTROL, SPREAD * 0.95)
  const locA = nudge(TARGET_A, 6)
  const locB = nudge(TARGET_B, 6)
  const locAB = nudge(TARGET_AB, 5)
  const measuredA = cloud(locA, wide * 0.92, wide * 0.78, -0.35)
  const measuredB = cloud(locB, wide * 0.95, wide * 0.78, 0.28)
  const measuredAB = cloud(locAB, wide * 1.08, wide * 0.76, -0.45)

  // 3 control cells highlighted as destroyed upon sequencing in Act 1
  const sampledIdx = [4, 15, 27]

  /** Least-squares gradient descent on paired displacements, recording real RMSE per step. */
  function learn(target: Point[]): { kept: Field[]; losses: number[] } {
    const pairs = range(160).map(() => {
      const a = control[Math.floor(random() * CELLS)]
      const b = target[Math.floor(random() * CELLS)]
      const s = random()
      return {
        f: features([mix(a[0], b[0], s), mix(a[1], b[1], s)]),
        move: [b[0] - a[0], b[1] - a[1]],
      }
    })
    const field: Field = [[0, 0, 0], [0, 0, 0]]
    const kept: Field[] = []
    const losses: number[] = []
    const maxStep = KEPT[KEPT.length - 1]
    for (let step = 0; step <= maxStep; step++) {
      let sq = 0
      for (const { f, move } of pairs) {
        const ex = f[0] * field[0][0] + f[1] * field[0][1] + f[2] * field[0][2] - move[0]
        const ey = f[0] * field[1][0] + f[1] * field[1][1] + f[2] * field[1][2] - move[1]
        sq += ex * ex + ey * ey
      }
      losses.push(Math.sqrt(sq / pairs.length))
      if (KEPT.includes(step)) kept.push(field.map((w) => [...w]) as Field)
      field.forEach((w, k) => {
        const slope = [0, 0, 0]
        for (const { f, move } of pairs) {
          const miss = f[0] * w[0] + f[1] * w[1] + f[2] * w[2] - move[k]
          slope[0] += (miss * f[0]) / pairs.length
          slope[1] += (miss * f[1]) / pairs.length
          slope[2] += (miss * f[2]) / pairs.length
        }
        w[0] -= RATE * slope[0]
        w[1] -= RATE * slope[1]
        w[2] -= RATE * slope[2]
      })
    }
    return { kept, losses }
  }

  function carry(startCloud: Point[], field: Field, sigma = SIGMA): Point[][] {
    const ds = 1 / STEPS
    return startCloud.map((start) => {
      const path = [start]
      for (let i = 0; i < STEPS; i++) {
        const v = flow(field, path[i])
        path.push([
          path[i][0] + v[0] * ds + sigma * Math.sqrt(ds) * near(),
          path[i][1] + v[1] * ds + sigma * Math.sqrt(ds) * near(),
        ])
      }
      return path
    })
  }

  const runFrom = (startCloud: Point[], field: Field, sigma = SIGMA) => {
    const paths = carry(startCloud, field, sigma)
    const middle = range(STEPS + 1).map((i): Point => [mean(paths.map((p) => p[i][0])), mean(paths.map((p) => p[i][1]))])
    return { field, paths, middle }
  }

  const fitA = learn(measuredA)
  const fitB = learn(measuredB)
  const roundsA = fitA.kept.map((f) => runFrom(control, f))
  const roundsB = fitB.kept.map((f) => runFrom(control, f))

  // Unseen pair A + B: curved non-additive drift field aligned to measuredAB
  const pairSeed = runFrom(control, [
    [locAB[0] - CONTROL[0], -14, 12],
    [locAB[1] - CONTROL[1], 14, -14],
  ])
  const pairOffset: Point = [locAB[0] - pairSeed.middle[STEPS][0], locAB[1] - pairSeed.middle[STEPS][1]]
  const together = runFrom(
    control,
    pairSeed.field.map((w, k) => [w[0] + pairOffset[k], w[1], w[2]]) as Field,
    SIGMA * 0.95
  )

  // Act 3: Lung cancer 7-day time-course trajectory (Day 0 -> held-out Day 1 -> Day 7)
  const lcDay0 = cloud(LC_D0, 9.5)
  const lcFieldRaw: Field = [
    [LC_D7[0] - LC_D0[0] + 8, -16, -22],
    [LC_D7[1] - LC_D0[1] - 10, -24, 14],
  ]
  const lcProbe = runFrom(lcDay0, lcFieldRaw, 8.5)
  const lcShift: Point = [LC_D7[0] - lcProbe.middle[STEPS][0], LC_D7[1] - lcProbe.middle[STEPS][1]]
  const lcRun = runFrom(
    lcDay0,
    lcFieldRaw.map((w, k) => [w[0] + lcShift[k], w[1], w[2]]) as Field,
    8.5
  )
  // Day 1 sits at s = 0.44 along the rapid early response of the 7-day trajectory
  const DAY1_S = 0.44
  const day1Idx = Math.round(DAY1_S * STEPS)
  const lcDay1Pred = lcRun.paths.map((p) => p[day1Idx])
  const lcDay1Center: Point = [mean(lcDay1Pred.map((p) => p[0])), mean(lcDay1Pred.map((p) => p[1]))]
  const lcDay1Measured = cloud([lcDay1Center[0] + 2.2, lcDay1Center[1] - 1.8], 11.8, 9.2, -0.52)
  const lcDay7Measured = cloud(LC_D7, 13.0, 10.5, -0.4)

  // Act 5: Comparison clouds on unseen pair (AnnFlux final cloud vs endpoint-only baseline)
  const abPredEnd = together.paths.map((p) => p[STEPS])
  const abTrueCenter: Point = [mean(measuredAB.map((p) => p[0])), mean(measuredAB.map((p) => p[1]))]
  // Other AI models: tighter collapsed variance + slight shift toward naive additive direction
  const otherAIPred = cloud([abTrueCenter[0] + 19, abTrueCenter[1] - 7], 6.0, 4.9, 0.22)

  // Map drift-field arrow grid (9 x 5) cleanly between top subtitle (y=46) and bottom labels (y>=238)
  const grid = range(9).flatMap((i) => range(5).map((j): Point => [MAP.x + 22 + i * 33.5, MAP.y + 36 + j * 41]))

  const at = (path: Point[], s: number): Point => {
    const f = clamp(s) * STEPS
    const i = Math.min(STEPS - 1, Math.floor(f))
    return [mix(path[i][0], path[i + 1][0], f - i), mix(path[i][1], path[i + 1][1], f - i)]
  }

  /** Smoothly interpolated vector field inside the map clip region. */
  function fieldArrows(fieldNow: Field, fieldPrev: Field | null, turn: number, accentCenter?: Point): string {
    let dimD = ''
    let hiD = ''
    for (const p of grid) {
      const v = flow(fieldNow, p)
      const u = fieldPrev ? flow(fieldPrev, p) : [0, 0]
      const w: Point = [mix(u[0], v[0], turn), mix(u[1], v[1], turn)]
      const speed = Math.hypot(w[0], w[1])
      const size = clamp(speed / 195) * 18.5
      if (size < 1.8) {
        dimD += `M${n1(p[0])} ${n1(p[1])}h.01`
        continue
      }
      const tip: Point = [p[0] + (w[0] / speed) * size, p[1] + (w[1] / speed) * size]
      const seg = arrow(p, tip, Math.min(3.8, size * 0.44))
      const nearCenter = accentCenter && Math.hypot(p[0] - accentCenter[0], p[1] - accentCenter[1]) < 62
      if (nearCenter) hiD += seg
      else dimD += seg
    }
    return (
      `<g clip-path="url(#annflux-map-clip)">` +
      line(dimD, COLOR.ink, 0.9, 'opacity="0.24"') +
      line(hiD, COLOR.pink, 1.05, 'opacity="0.46"') +
      `</g>`
    )
  }

  /** Faint manifold gridlines and corner tick marks inside the map card. */
  function mapFrame(subtitle?: Bilingual): string {
    let gridLines = ''
    for (let i = 1; i <= 3; i++) {
      const gx = MAP.x + (MAP.w / 4) * i
      gridLines += `M${n1(gx)} ${MAP.y + 8}V${MAP.y + MAP.h - 8}`
    }
    for (let j = 1; j <= 2; j++) {
      const gy = MAP.y + (MAP.h / 3) * j
      gridLines += `M${MAP.x + 8} ${n1(gy)}H${MAP.x + MAP.w - 8}`
    }
    return (
      rbox(MAP.x, MAP.y, MAP.w, MAP.h, 6, COLOR.faint, `fill-opacity="0.10" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      line(gridLines, COLOR.faint, 0.6, 'opacity="0.34" stroke-dasharray="2 4"') +
      (subtitle
        ? label(MAP.x + 10, MAP.y + 16, subtitle, { color: COLOR.dim, extra: 'style="font-size:9.5px"' })
        : '')
    )
  }

  /** Sample stochastic cell trails + bold mean trajectory curve with arrowhead. */
  function trajectoryLayer(paths: Point[][], middle: Point[], s: number, sampleCount = 6): string {
    if (s <= 0.01) return ''
    const idx = Math.floor(clamp(s) * STEPS)
    let sampleD = ''
    for (let k = 0; k < sampleCount; k++) {
      const path = paths[(k * 5 + 2) % paths.length]
      const seg = path.slice(0, idx + 1).concat([at(path, s)])
      sampleD += 'M' + seg.map((p) => `${n1(p[0])} ${n1(p[1])}`).join('L')
    }
    const seen = middle.slice(0, idx + 1).concat([at(middle, s)])
    const meanD = 'M' + seen.map((p) => `${n1(p[0])} ${n1(p[1])}`).join('L')
    const tip = seen[seen.length - 1]
    const prev = seen[Math.max(0, seen.length - 2)]
    const headD = Math.hypot(tip[0] - prev[0], tip[1] - prev[1]) > 0.8 ? arrow(prev, tip, 4.6) : ''
    return (
      `<g clip-path="url(#annflux-map-clip)">` +
      line(sampleD, COLOR.pink, 0.85, 'opacity="0.26" stroke-linejoin="round"') +
      line(meanD, COLOR.pink, 2.0, 'opacity="0.90" stroke-linejoin="round"') +
      line(headD, COLOR.pink, 1.8, 'opacity="0.95"') +
      `</g>`
    )
  }

  /** Act 1 & Act 2 & Act 4 share the perturbation state map (fading cleanly around Act 3 and Act 5). */
  function perturbationActs(time: number): string {
    const inAct12 = 1 - phaseInOut(time, ACT3 - 0.35, ACT3 + 0.25)
    const inAct4 = phaseInOut(time, ACT4 - 0.1, ACT4 + 0.45) * (1 - phaseInOut(time, ACT5 - 0.35, ACT5 + 0.25))
    const shown = Math.max(inAct12, inAct4)
    if (shown <= 0.01) return ''

    const isAct4 = time >= ACT4 - 0.2
    const quietSingle = isAct4 ? 0.36 : 1

    // Current active run (Act 2 Gene A, Act 2 Gene B, or Act 4 Pair A+B)
    let active:
      | {
          field: Field
          before: Field | null
          turn: number
          s: number
          paths: Point[][]
          middle: Point[]
          targetCenter: Point
          roundIdx: number
          losses: number[]
          isB: boolean
        }
      | null = null

    if (time >= ACT2_A && time < ACT3 + 0.25) {
      const isB = time >= ACT2_B
      const rounds = isB ? roundsB : roundsA
      const start = isB ? ACT2_B : ACT2_A
      const k = Math.min(rounds.length - 1, Math.max(0, Math.floor((time - start) / ROUND)))
      const begin = start + k * ROUND
      active = {
        ...rounds[k],
        before: k > 0 ? rounds[k - 1].field : null,
        turn: phaseInOut(time, begin, begin + 0.26),
        s: clamp((time - begin - 0.14) / MOVE),
        targetCenter: isB ? locB : locA,
        roundIdx: k,
        losses: isB ? fitB.losses : fitA.losses,
        isB,
      }
    } else if (isAct4) {
      active = {
        ...together,
        before: null,
        turn: phaseInOut(time, PAIR_FLOW - 0.4, PAIR_FLOW + 0.4),
        s: clamp((time - PAIR_FLOW) / 2.6),
        targetCenter: locAB,
        roundIdx: 3,
        losses: [],
        isB: false,
      }
    }

    let out =
      label(14, 20, { en: 'Map of cell states', ko: '세포 상태 지도' }, { color: COLOR.ink, role: 'head' }) +
      label(466, 20, { en: 'One dot = one cell', ko: '점 하나가 세포 하나' }, { anchor: 'end', color: COLOR.soft, role: 'meta' })

    out += mapFrame({ en: 'Closer = more alike', ko: '가까울수록 비슷한 상태' })

    // Drift field arrows in Acts 2 and 4
    if (active) {
      const centerPos = at(active.middle, active.s)
      out += fieldArrows(active.field, active.before, active.turn, centerPos)
    }

    // Act 1: Dashed broken paths showing the missing continuous trajectory between snapshots
    const gapShown = phaseOut(time, SNAP_GAP, SNAP_GAP + 0.7) * (1 - phaseInOut(time, ACT2_A - 0.2, ACT2_A + 0.35))
    if (gapShown > 0.01) {
      const qA = `M${n1(CONTROL[0] + 4)} ${n1(CONTROL[1] - 18)}Q${n1(74)} ${n1(140)} ${n1(locA[0] - 8)} ${n1(locA[1] + 20)}`
      const qB = `M${n1(CONTROL[0] + 20)} ${n1(CONTROL[1] + 2)}Q${n1(168)} ${n1(224)} ${n1(locB[0] - 24)} ${n1(locB[1] + 4)}`
      out += fade(
        gapShown,
        line(qA, COLOR.soft, 1.2, 'stroke-dasharray="3 4" opacity="0.65"') +
          line(qB, COLOR.soft, 1.2, 'stroke-dasharray="3 4" opacity="0.65"') +
          `<circle cx="80" cy="144" r="8" fill="${COLOR.bg}" stroke="${COLOR.soft}" stroke-width="1"/>` +
          label(80, 148, '?', { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:11px;font-weight:700"' }) +
          `<circle cx="168" cy="212" r="8" fill="${COLOR.bg}" stroke="${COLOR.soft}" stroke-width="1"/>` +
          label(168, 216, '?', { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:11px;font-weight:700"' })
      )
    }

    // Act 4: Dashed additive parallelogram from Before -> A, B -> Simple sum
    const sumIn = phaseOut(time, ACT4 + 0.5, ACT4 + 1.3)
    if (isAct4 && sumIn > 0.01) {
      const paraD =
        `M${n1(CONTROL[0])} ${n1(CONTROL[1])}L${n1(locA[0])} ${n1(locA[1])}L${n1(SUM[0])} ${n1(SUM[1])}` +
        `M${n1(CONTROL[0])} ${n1(CONTROL[1])}L${n1(locB[0])} ${n1(locB[1])}L${n1(SUM[0])} ${n1(SUM[1])}`
      out += fade(
        sumIn * 0.55,
        line(paraD, COLOR.soft, 0.95, 'stroke-dasharray="3 4"')
      )
      out += fade(
        sumIn,
        `<circle cx="${n1(SUM[0])}" cy="${n1(SUM[1])}" r="5.5" fill="${COLOR.bg}" stroke="${COLOR.soft}" stroke-width="1.5"/>` +
          `<path d="M${n1(SUM[0] - 2.6)} ${n1(SUM[1] - 2.6)}L${n1(SUM[0] + 2.6)} ${n1(SUM[1] + 2.6)}M${n1(SUM[0] + 2.6)} ${n1(SUM[1] - 2.6)}L${n1(SUM[0] - 2.6)} ${n1(SUM[1] + 2.6)}" stroke="${COLOR.soft}" stroke-width="1.1"/>` +
          label(SUM[0] - 4, SUM[1] - 13, { en: 'Simple sum', ko: '단순 합 위치' }, { anchor: 'middle', color: COLOR.soft, role: 'meta', extra: HALO })
      )
    }

    // Control cells (Before)
    const ctrlIn = phaseOut(time, 0.15, 0.75)
    out += fade(ctrlIn, cellDots(control, 2.5, COLOR.dim, 0.88))

    // Act 1 destructive measurement ping on 3 sampled cells
    const destroyPulse = phase(time, 0.75, 1.35) * (1 - phase(time, 2.1, 2.8))
    if (destroyPulse > 0.01 && time < 3.2) {
      let pings = ''
      for (const idx of sampledIdx) {
        const [cx, cy] = control[idx]
        const rad = mix(3, 9.5, phase(time, 0.8, 2.2))
        pings +=
          `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="${n1(rad)}" fill="none" stroke="${COLOR.pink}" stroke-width="1" stroke-dasharray="2 2"/>` +
          `<path d="M${n1(cx - 3)} ${n1(cy - 3)}L${n1(cx + 3)} ${n1(cy + 3)}M${n1(cx + 3)} ${n1(cy - 3)}L${n1(cx - 3)} ${n1(cy + 3)}" stroke="${COLOR.pink}" stroke-width="1.1"/>`
      }
      out += fade(destroyPulse, pings)
    }

    // Measured Gene A and Gene B clouds + subtle spread ellipses
    const aIn = phaseOut(time, SNAP_A, SNAP_A + 0.7) * quietSingle
    const bIn = phaseOut(time, SNAP_B, SNAP_B + 0.7) * quietSingle
    out += fade(
      aIn,
      spreadEllipse(measuredA, COLOR.ink, 'stroke-width="0.9" stroke-dasharray="3 3" opacity="0.34"') +
        cellDots(measuredA, 2.5, COLOR.ink, 0.78)
    )
    out += fade(
      bIn,
      spreadEllipse(measuredB, COLOR.ink, 'stroke-width="0.9" stroke-dasharray="3 3" opacity="0.34"') +
        cellDots(measuredB, 2.5, COLOR.ink, 0.78)
    )

    // Act 4: Measured A + B cloud revealed after AnnFlux completes trajectory
    const abMeasIn = isAct4 ? phaseOut(time, PAIR_COMPARE, PAIR_COMPARE + 0.8) : 0
    if (abMeasIn > 0.01) {
      out += fade(
        abMeasIn,
        spreadEllipse(measuredAB, COLOR.ink, 'stroke-width="1.05" stroke-dasharray="3 3" opacity="0.52"') +
          cellDots(measuredAB, 2.5, COLOR.ink, 0.82)
      )
      // Comparison dashed line highlighting non-additive gap between A+B and simple sum
      out += fade(
        phaseOut(time, PAIR_COMPARE + 0.6, PAIR_COMPARE + 1.3),
        line(`M${n1(locAB[0] + 22)} ${n1(locAB[1] - 12)}L${n1(SUM[0] - 8)} ${n1(SUM[1] + 5)}`, COLOR.pink, 1, 'stroke-dasharray="2 3" opacity="0.72"') +
          label(250, 146, { en: 'Non-additive', ko: '비선형 상호작용' }, { anchor: 'middle', color: COLOR.pink, role: 'meta', extra: HALO })
      )
    }

    // Active AnnFlux trajectory & moving predicted cells
    if (active) {
      const movingPts = active.paths.map((path) => at(path, active.s))
      out += trajectoryLayer(active.paths, active.middle, active.s, 6)
      if (active.s > 0.75) {
        const ellOp = phaseOut(active.s, 0.75, 1.0) * 0.62
        out += fade(ellOp, spreadEllipse(movingPts, COLOR.pink, 'stroke-width="1.15"'))
      }
      out += cellDots(movingPts, 2.55, COLOR.pink, 0.88)
    }

    // Map cluster labels (positioned cleanly with HALO)
    out += fade(ctrlIn, label(CONTROL[0], CONTROL[1] + 35, { en: 'Before', ko: '변경 전' }, { anchor: 'middle', color: COLOR.soft, role: 'meta', extra: HALO }))
    out += fade(
      phaseOut(time, SNAP_A, SNAP_A + 0.7),
      label(locA[0], locA[1] - 28, { en: 'Gene A', ko: '유전자 A' }, { anchor: 'middle', color: isAct4 ? COLOR.soft : COLOR.ink, role: 'label', extra: `${HALO} style="font-weight:600"` })
    )
    out += fade(
      phaseOut(time, SNAP_B, SNAP_B + 0.7),
      label(locB[0], locB[1] + 36, { en: 'Gene B', ko: '유전자 B' }, { anchor: 'middle', color: isAct4 ? COLOR.soft : COLOR.ink, role: 'label', extra: `${HALO} style="font-weight:600"` })
    )
    if (isAct4) {
      out += fade(
        phaseOut(time, PAIR_FLOW + 0.5, PAIR_FLOW + 1.2),
        label(locAB[0], locAB[1] + 36, { en: 'A + B (unseen)', ko: 'A+B (미학습)' }, { anchor: 'middle', color: COLOR.ink, role: 'label', extra: `${HALO} style="font-weight:600"` })
      )
    }

    // Right Editorial Panel (contextual per Act 1 / Act 2 / Act 4)
    out += rbox(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`)
    const px = PANEL.x + 11
    const pr = PANEL.x + PANEL.w - 11
    const pm = PANEL.x + PANEL.w / 2

    // Right Panel: Act 1 (Destructive measurement challenge)
    const p1 = 1 - phaseInOut(time, ACT2_A - 0.25, ACT2_A + 0.25)
    if (p1 > 0.01 && !isAct4) {
      const s1 = phaseOut(time, 0.3, 1.0)
      const s2 = phaseOut(time, SNAP_A, SNAP_A + 0.8)
      const s3 = phaseOut(time, SNAP_GAP, SNAP_GAP + 0.8)
      out += fade(
        p1,
        label(px, 50, { en: 'Two hurdles', ko: '두 가지 한계' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
          line(`M${px} 58H${pr}`, COLOR.faint, 0.8) +
          // Mini destructive measurement diagram
          fade(
            s1,
            `<circle cx="${px + 10}" cy="78" r="5" fill="${COLOR.dim}" stroke="${COLOR.ink}" stroke-width="0.9"/>` +
              line(arrow([px + 20, 78], [px + 42, 78], 3.5), COLOR.soft, 1) +
              `<circle cx="${px + 54}" cy="78" r="6" fill="none" stroke="${COLOR.pink}" stroke-width="1" stroke-dasharray="2 2"/>` +
              `<path d="M${px + 51} 75L${px + 57} 81M${px + 57} 75L${px + 51} 81" stroke="${COLOR.pink}" stroke-width="1.2"/>` +
              label(px + 66, 81.5, { en: 'Destroyed', ko: '세포 파괴' }, { color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
              label(px, 102, { en: '1. Single-cell assay', ko: '1. 측정 시 세포 파괴' }, { color: COLOR.ink, extra: 'style="font-size:10px;font-weight:600"' }) +
              label(px, 115, { en: 'destroys each cell', ko: '같은 세포를 계속' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
              label(px, 127, { en: 'at measurement.', ko: '추적할 수 없음' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' })
          ) +
          fade(
            s2,
            line(`M${px} 141H${pr}`, COLOR.faint, 0.8) +
              label(px, 158, { en: '2. Too many pairs', ko: '2. 방대한 조합 수' }, { color: COLOR.ink, extra: 'style="font-size:10px;font-weight:600"' }) +
              label(px, 171, { en: 'Genes, drugs, and', ko: '유전자, 약물 조합을' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
              label(px, 183, { en: 'pairs cannot all', ko: '모두 실험하기는' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
              label(px, 195, { en: 'be tested directly.', ko: '현실적으로 어려움' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' })
          ) +
          fade(
            s3,
            rbox(px, 212, pr - px, 42, 4, COLOR.pink, `fill-opacity="0.10" stroke="${COLOR.pink}" stroke-opacity="0.4" stroke-width="0.85"`) +
              label(pm, 229, { en: 'Missing piece:', ko: '해결할 과제' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
              label(pm, 243, { en: 'How cells move', ko: '중간 이동 경로 학습' }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:10px;font-weight:600"' })
          )
      )
    }

    // Right Panel: Act 2 (Drift field fitting + real gradient-descent loss curve)
    const p2 = phaseInOut(time, ACT2_A - 0.1, ACT2_A + 0.35) * (1 - phaseInOut(time, ACT3 - 0.35, ACT3 + 0.2))
    if (p2 > 0.01 && active && !isAct4) {
      const losses = active.losses
      const maxLoss = losses[0] || 1
      const stepNow = KEPT[active.roundIdx]
      const cx0 = px + 4
      const cx1 = pr - 4
      const cy0 = 166
      const cy1 = 216
      const pts: string[] = []
      const maxIdx = Math.min(losses.length - 1, stepNow)
      for (let i = 0; i <= maxIdx; i++) {
        const lx = mix(cx0, cx1, i / (losses.length - 1))
        const ly = mix(cy1, cy0, clamp(losses[i] / maxLoss))
        pts.push(`${n1(lx)} ${n1(ly)}`)
      }
      const lastX = mix(cx0, cx1, maxIdx / (losses.length - 1))
      const lastY = mix(cy1, cy0, clamp((losses[maxIdx] ?? maxLoss) / maxLoss))
      const roundText: Bilingual = {
        en: `Round ${active.roundIdx + 1} / 4`,
        ko: `학습 ${active.roundIdx + 1} / 4단계`,
      }
      out += fade(
        p2,
        label(px, 50, { en: 'AnnFlux training', ko: 'AnnFlux 학습' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
          rbox(px, 60, pr - px, 22, 4, COLOR.pink, `fill-opacity="0.14" stroke="${COLOR.pink}" stroke-opacity="0.55" stroke-width="0.9"`) +
          label(pm, 74.5, active.isB ? { en: 'Perturbation: Gene B', ko: '대상: 유전자 B' } : { en: 'Perturbation: Gene A', ko: '대상: 유전자 A' }, {
            anchor: 'middle',
            color: COLOR.pink,
            extra: 'style="font-size:10px;font-weight:600"',
          }) +
          label(px, 100, { en: 'Stochastic flow', ko: '확률 이동 방정식' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
          rbox(px, 106, pr - px, 22, 4, COLOR.faint, 'fill-opacity="0.35"') +
          label(pm, 120.5, 'dx = v(x)ds + σdW', {
            anchor: 'middle',
            color: COLOR.ink,
            extra: `style="${MONO};font-size:9.5px;font-weight:600"`,
          }) +
          label(px, 146, { en: 'Fitting error', ko: '예측 오차 감소' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
          label(pr, 146, roundText, { anchor: 'end', color: COLOR.pink, extra: 'style="font-size:9px;font-weight:600"' }) +
          rbox(px, 154, pr - px, 70, 4, COLOR.bg, `fill-opacity="0.65" stroke="${COLOR.faint}" stroke-width="0.8"`) +
          line(`M${cx0} ${cy1}H${cx1}M${cx0} ${cy0}V${cy1}`, COLOR.dim, 0.75, 'opacity="0.6"') +
          (pts.length > 1 ? line('M' + pts.join('L'), COLOR.pink, 1.6, 'stroke-linejoin="round"') : '') +
          `<circle cx="${n1(lastX)}" cy="${n1(lastY)}" r="2.8" fill="${COLOR.pink}" stroke="${COLOR.ink}" stroke-width="0.8"/>` +
          label(px, 241, { en: 'Learns speed and', ko: '지도 위 방향과' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
          label(px, 254, { en: 'direction per gene', ko: '속도를 함께 학습' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' })
      )
    }

    // Right Panel: Act 4 (Prior knowledge conditioning -> Unseen A + B)
    if (isAct4) {
      const kIn = phaseOut(time, ACT4 + 0.3, ACT4 + 1.0)
      const cmpIn = phaseOut(time, PAIR_COMPARE + 0.3, PAIR_COMPARE + 1.0)
      out += fade(
        inAct4,
        label(px, 50, { en: 'Unseen gene pair', ko: '미학습 유전자 조합' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
          line(`M${px} 58H${pr}`, COLOR.faint, 0.8) +
          fade(
            kIn,
            label(px, 74, { en: 'Prior knowledge', ko: '기존 유전자 지식' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
              rbox(px, 81, 48, 20, 4, COLOR.faint, `fill-opacity="0.35" stroke="${COLOR.dim}" stroke-width="0.8"`) +
              label(px + 24, 94.5, { en: 'Gene A', ko: '유전자 A' }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
              label(pm, 95, '+', { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:11px;font-weight:600"' }) +
              rbox(pr - 48, 81, 48, 20, 4, COLOR.faint, `fill-opacity="0.35" stroke="${COLOR.dim}" stroke-width="0.8"`) +
              label(pr - 24, 94.5, { en: 'Gene B', ko: '유전자 B' }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
              line(arrow([pm, 104], [pm, 122], 3.5), COLOR.pink, 1.1) +
              rbox(px, 125, pr - px, 28, 4, COLOR.pink, `fill-opacity="0.14" stroke="${COLOR.pink}" stroke-opacity="0.55" stroke-width="0.9"`) +
              label(pm, 138, 'AnnFlux', { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:10px;font-weight:700"' }) +
              label(pm, 149, { en: 'Drift field v(x|A+B)', ko: '조합 이동장 생성' }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:9px"' }) +
              label(px, 172, { en: 'Never seen in', ko: '학습 자료에 없던' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
              label(px, 185, { en: 'training data.', ko: '새 조합을 예측' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' })
          ) +
          fade(
            cmpIn,
            rbox(px, 202, pr - px, 54, 4, COLOR.faint, `fill-opacity="0.28" stroke="${COLOR.pink}" stroke-opacity="0.45" stroke-width="0.85"`) +
              label(px + 8, 219, { en: 'Matches real A+B', ko: '실제 분포와 일치' }, { color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
              label(px + 8, 233, { en: 'Captures spread,', ko: '단순 합이 아닌' }, { color: COLOR.ink, extra: 'style="font-size:9.2px"' }) +
              label(px + 8, 246, { en: 'not naive sum.', ko: '퍼짐까지 예측' }, { color: COLOR.ink, extra: 'style="font-size:9.2px"' })
          )
      )
    }

    // Bottom legend
    const predLeg = phaseOut(time, ACT2_A, ACT2_A + 0.6)
    out +=
      `<circle cx="20" cy="285" r="2.7" fill="${COLOR.dim}"/>` +
      label(28, 289, { en: 'Before', ko: '변경 전' }, { role: 'meta' }) +
      `<circle cx="88" cy="285" r="2.7" fill="${COLOR.ink}"/>` +
      label(96, 289, { en: 'Measured', ko: '측정 세포' }, { role: 'meta' }) +
      fade(
        predLeg,
        `<circle cx="174" cy="285" r="2.7" fill="${COLOR.pink}"/>` +
          label(182, 289, { en: 'AnnFlux prediction', ko: 'AnnFlux 예측' }, { role: 'meta' }) +
          line(arrow([296, 285], [314, 285], 3.5), COLOR.soft, 1.1) +
          label(321, 289, { en: 'Drift field', ko: '학습한 이동장' }, { role: 'meta' })
      )

    return fade(shown, out)
  }

  /** Act 3 (16.4 - 24.4s): 7-day lung cancer trajectory, reconstructing held-out Day 1. */
  function lungCancerAct(time: number): string {
    const shown = phaseInOut(time, ACT3 - 0.1, ACT3 + 0.45) * (1 - phaseInOut(time, ACT4 - 0.35, ACT4 + 0.25))
    if (shown <= 0.01) return ''

    const flowS = clamp((time - LC_FLOW) / 2.6)
    const dayNow = mix(0, 7, flowS)
    const passedDay1 = flowS >= DAY1_S
    const day1SnapIn = phaseOut(flowS, DAY1_S - 0.03, DAY1_S + 0.08)
    const revealIn = phaseOut(time, LC_REVEAL, LC_REVEAL + 0.85)
    const fieldTurn = phaseInOut(time, LC_FLOW - 0.5, LC_FLOW + 0.3)

    let out =
      label(14, 20, { en: 'Lung cancer cells over 7 days', ko: '폐암 세포 7일 추적 검증' }, { color: COLOR.ink, role: 'head' }) +
      label(466, 20, { en: 'One dot = one cell', ko: '점 하나가 세포 하나' }, { anchor: 'end', color: COLOR.soft, role: 'meta' })

    out += mapFrame({ en: 'Day 1 held out of training', ko: '1일째 자료를 학습에서 제외' })

    // Drift field along 7-day trajectory
    if (fieldTurn > 0.01) {
      out += fieldArrows(lcRun.field, null, fieldTurn, at(lcRun.middle, flowS))
    }

    // Observed Day 0 and Day 7 clouds
    const d0In = phaseOut(time, ACT3 + 0.25, ACT3 + 0.85)
    const d7In = phaseOut(time, ACT3 + 0.75, ACT3 + 1.35)
    out += fade(d0In, cellDots(lcDay0, 2.5, COLOR.dim, 0.88))
    out += fade(
      d7In,
      spreadEllipse(lcDay7Measured, COLOR.ink, 'stroke-width="0.9" stroke-dasharray="3 3" opacity="0.35"') +
        cellDots(lcDay7Measured, 2.5, COLOR.ink, 0.78)
    )

    // Held-out Day 1 placeholder ring before reveal
    const holdRingIn = phaseOut(time, ACT3 + 1.1, ACT3 + 1.7)
    out += fade(
      holdRingIn * (1 - 0.55 * revealIn),
      `<circle cx="${n1(lcDay1Center[0])}" cy="${n1(lcDay1Center[1])}" r="24" fill="${COLOR.pink}" fill-opacity="0.05" stroke="${COLOR.pink}" stroke-width="1.15" stroke-dasharray="4 3"/>`
    )
    out += fade(
      holdRingIn * (1 - day1SnapIn),
      label(lcDay1Center[0], lcDay1Center[1] + 4, '?', { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:14px;font-weight:700"' })
    )

    // AnnFlux trajectory & moving cells across 7 days
    if (flowS > 0.01) {
      out += trajectoryLayer(lcRun.paths, lcRun.middle, flowS, 6)
      // Freeze a translucent pink snapshot at Day 1 once the wave passes Day 1
      if (passedDay1) {
        out += fade(
          day1SnapIn,
          spreadEllipse(lcDay1Pred, COLOR.pink, 'stroke-width="1.2" opacity="0.72"') +
            cellDots(lcDay1Pred, 2.45, COLOR.pink, 0.82)
        )
      }
      // Active wave continuing toward Day 7
      const wavePts = lcRun.paths.map((p) => at(p, flowS))
      const waveOp = flowS > 0.96 ? 0.55 : 0.88
      out += cellDots(wavePts, 2.4, COLOR.pink, waveOp)
    }

    // Held-out measured Day 1 cells revealed directly on top of AnnFlux's Day 1 prediction
    if (revealIn > 0.01) {
      out += fade(
        revealIn,
        spreadEllipse(lcDay1Measured, COLOR.ink, 'stroke-width="1.1" stroke-dasharray="3 3" opacity="0.65"') +
          cellDots(lcDay1Measured, 2.5, COLOR.ink, 0.82)
      )
    }

    // Cluster labels inside the lung cancer map
    out += fade(d0In, label(LC_D0[0], LC_D0[1] + 38, { en: 'Day 0', ko: '0일째' }, { anchor: 'middle', color: COLOR.soft, role: 'meta', extra: HALO }))
    out += fade(d7In, label(LC_D7[0], LC_D7[1] - 26, { en: 'Day 7', ko: '7일째' }, { anchor: 'middle', color: COLOR.ink, role: 'label', extra: `${HALO} style="font-weight:600"` }))
    out += fade(
      holdRingIn,
      line(`M${n1(lcDay1Center[0] + 10)} ${n1(lcDay1Center[1] + 24)}L${n1(lcDay1Center[0] + 22)} ${n1(lcDay1Center[1] + 42)}`, COLOR.pink, 0.9, 'opacity="0.7"') +
        label(lcDay1Center[0] + 24, lcDay1Center[1] + 55, { en: 'Day 1 (held out)', ko: '1일째 (학습 제외)' }, {
          anchor: 'middle',
          color: COLOR.pink,
          role: 'label',
          extra: `${HALO} style="font-weight:600"`,
        })
    )

    // Right Panel: 7-day timeline & Day 1 reconstruction status
    out += rbox(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`)
    const px = PANEL.x + 11
    const pr = PANEL.x + PANEL.w - 11
    const pm = PANEL.x + PANEL.w / 2
    const tx = px + 10

    const nodeY = [84, 126, 168]
    const progY = mix(nodeY[0], nodeY[2], flowS)
    out +=
      label(px, 50, { en: '7-day time course', ko: '7일 시간축 검증' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
      line(`M${px} 58H${pr}`, COLOR.faint, 0.8) +
      // Vertical timeline track
      line(`M${tx} ${nodeY[0]}V${nodeY[2]}`, COLOR.faint, 2.2) +
      (flowS > 0.01 ? line(`M${tx} ${nodeY[0]}V${n1(progY)}`, COLOR.pink, 2.2) : '') +
      // Day 0 node
      `<circle cx="${tx}" cy="${nodeY[0]}" r="4.5" fill="${COLOR.dim}" stroke="${COLOR.ink}" stroke-width="1"/>` +
      label(tx + 12, nodeY[0] - 1, { en: 'Day 0', ko: '0일째' }, { color: COLOR.ink, extra: 'style="font-size:10px;font-weight:600"' }) +
      label(tx + 12, nodeY[0] + 11, { en: 'Observed', ko: '학습에 포함' }, { color: COLOR.soft, extra: 'style="font-size:9px"' }) +
      // Day 1 held-out node
      `<circle cx="${tx}" cy="${nodeY[1]}" r="5" fill="${passedDay1 ? COLOR.pink : COLOR.bg}" stroke="${COLOR.pink}" stroke-width="1.3" ${passedDay1 ? '' : 'stroke-dasharray="2 2"'}/>` +
      label(tx + 12, nodeY[1] - 1, { en: 'Day 1', ko: '1일째' }, { color: COLOR.pink, extra: 'style="font-size:10.5px;font-weight:700"' }) +
      label(tx + 12, nodeY[1] + 11, revealIn > 0.3 ? { en: 'Matched closely', ko: '실제와 가깝게 복원' } : { en: 'Left out', ko: '학습에서 제외' }, {
        color: revealIn > 0.3 ? COLOR.ink : COLOR.pink,
        extra: 'style="font-size:9px"',
      }) +
      // Day 7 node
      `<circle cx="${tx}" cy="${nodeY[2]}" r="4.5" fill="${COLOR.ink}"/>` +
      label(tx + 12, nodeY[2] - 1, { en: 'Day 7', ko: '7일째' }, { color: COLOR.ink, extra: 'style="font-size:10px;font-weight:600"' }) +
      label(tx + 12, nodeY[2] + 11, { en: 'Observed', ko: '학습에 포함' }, { color: COLOR.soft, extra: 'style="font-size:9px"' }) +
      // Live day readout pill
      rbox(px, 192, pr - px, 22, 4, COLOR.faint, 'fill-opacity="0.32"') +
      label(pm, 206.5, {
        en: flowS > 0.01 ? `Flow: Day ${dayNow.toFixed(1)}` : 'Ready to flow',
        ko: flowS > 0.01 ? `예측 시점: ${dayNow.toFixed(1)}일째` : '이동장 예측 준비',
      }, { anchor: 'middle', color: flowS > 0.01 ? COLOR.pink : COLOR.soft, extra: 'style="font-size:9.8px;font-weight:600"' }) +
      fade(
        revealIn,
        rbox(px, 222, pr - px, 36, 4, COLOR.pink, `fill-opacity="0.12" stroke="${COLOR.pink}" stroke-opacity="0.5" stroke-width="0.85"`) +
          label(pm, 237, { en: 'Day 1 reconstructed', ko: '1일째 상태 복원' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
          label(pm, 250, { en: 'Close to held-out data', ko: '실제 측정값과 근접' }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:9px"' })
      )

    // Bottom legend
    out +=
      `<circle cx="20" cy="285" r="2.7" fill="${COLOR.dim}"/>` +
      label(28, 289, { en: 'Day 0', ko: '0일째' }, { role: 'meta' }) +
      `<circle cx="84" cy="285" r="2.7" fill="${COLOR.ink}"/>` +
      label(92, 289, { en: 'Measured', ko: '측정 세포' }, { role: 'meta' }) +
      `<circle cx="168" cy="285" r="2.7" fill="${COLOR.pink}"/>` +
      label(176, 289, { en: 'AnnFlux trajectory', ko: 'AnnFlux 복원 경로' }, { role: 'meta' })

    return fade(shown, out)
  }

  /** Act 5 (33.2 - 41.0s & Infinity): Spread accuracy vs other AI models + balanced editorial scope. */
  function synthesisAct(time: number): string {
    const shown = phaseInOut(time, ACT5 - 0.1, ACT5 + 0.45)
    if (shown <= 0.01) return ''

    const topIn = phaseOut(time, ACT5 + 0.25, ACT5 + 1.0)
    const botIn = phaseOut(time, ACT5 + 1.15, ACT5 + 1.95)
    const rightIn = phaseOut(time, ACT5 + 1.8, ACT5 + 2.5)
    const limitIn = phaseOut(time, SCOPE - 0.4, SCOPE + 0.5)

    // Transform helper mapping perturbation map space around abTrueCenter into each sub-panel
    const mapToBox = (pts: Point[], cx: number, cy: number, scale = 0.88): Point[] =>
      pts.map(([x, y]) => [cx + (x - abTrueCenter[0]) * scale, cy + (y - abTrueCenter[1]) * scale])

    const topMeas = mapToBox(measuredAB, 148, 100, 0.86)
    const topPred = mapToBox(abPredEnd, 148, 100, 0.86)
    const botMeas = mapToBox(measuredAB, 148, 214, 0.86)
    const botOther = mapToBox(otherAIPred, 148, 214, 0.86)

    // Subtle directional flow arrows inside top AnnFlux comparison box
    let miniFlow = ''
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 2; j++) {
        const ax = 44 + i * 38
        const ay = 84 + j * 32
        miniFlow += arrow([ax, ay], [ax + 15, ay - 7], 3.2)
      }
    }

    const leftX = 14
    const leftW = 254
    const rightX = 278
    const rightW = 188
    const rx = rightX + 12
    const rr = rightX + rightW - 12

    let out =
      label(14, 20, { en: 'Unseen gene pairs: cell spread', ko: '미학습 조합의 세포 분포 비교' }, { color: COLOR.ink, role: 'head' }) +
      label(466, 20, { en: 'One dot = one cell', ko: '점 하나가 세포 하나' }, { anchor: 'end', color: COLOR.soft, role: 'meta' })

    // Left outer container
    out += rbox(leftX, 30, leftW, 238, 6, COLOR.faint, `fill-opacity="0.10" stroke="${COLOR.faint}" stroke-width="0.9"`)

    // Top sub-card: AnnFlux (closer spread match)
    out += fade(
      topIn,
      rbox(22, 38, 238, 106, 5, COLOR.bg, `fill-opacity="0.6" stroke="${COLOR.pink}" stroke-opacity="0.45" stroke-width="0.9"`) +
        label(32, 53, 'AnnFlux', { color: COLOR.pink, extra: 'style="font-size:11px;font-weight:700"' }) +
        rbox(164, 42, 88, 15, 7.5, COLOR.pink, `fill-opacity="0.14" stroke="${COLOR.pink}" stroke-opacity="0.55" stroke-width="0.8"`) +
        label(208, 52.5, { en: 'Closer spread', ko: '분포 일치 높음' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9px;font-weight:600"' }) +
        `<g clip-path="url(#annflux-comp-top)">` +
        line(miniFlow, COLOR.pink, 0.85, 'opacity="0.22"') +
        spreadEllipse(topMeas, COLOR.ink, 'stroke-width="1" stroke-dasharray="3 3" opacity="0.55"') +
        spreadEllipse(topPred, COLOR.pink, 'stroke-width="1.25" opacity="0.82"') +
        cellDots(topMeas, 2.25, COLOR.ink, 0.72, 0.55) +
        cellDots(topPred, 2.25, COLOR.pink, 0.84, 0.55) +
        `</g>` +
        label(32, 136, { en: 'Drift + noise preserves cell spread', ko: '이동장과 변동성으로 퍼짐을 재현' }, { color: COLOR.soft, extra: 'style="font-size:9px"' })
    )

    // Bottom sub-card: Other AI models (wider spread gap)
    out += fade(
      botIn,
      rbox(22, 152, 238, 106, 5, COLOR.bg, `fill-opacity="0.6" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(32, 167, { en: 'Other AI models', ko: '비교 AI 모델' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
        rbox(164, 156, 88, 15, 7.5, COLOR.faint, `fill-opacity="0.35" stroke="${COLOR.dim}" stroke-width="0.8"`) +
        label(208, 166.5, { en: 'Larger spread gap', ko: '분포 차이 큼' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9px;font-weight:500"' }) +
        `<g clip-path="url(#annflux-comp-bot)">` +
        spreadEllipse(botMeas, COLOR.ink, 'stroke-width="1" stroke-dasharray="3 3" opacity="0.55"') +
        spreadEllipse(botOther, COLOR.soft, 'stroke-width="1.25" opacity="0.88"') +
        cellDots(botMeas, 2.25, COLOR.ink, 0.72, 0.55) +
        botOther
          .map(
            ([x, y]) =>
              `<circle cx="${n1(x)}" cy="${n1(y)}" r="2.2" fill="${COLOR.bg}" stroke="${COLOR.soft}" stroke-width="1.15"/>`
          )
          .join('') +
        // Gap indicator between measured spread centroid and other-AI shifted blob
        line(`M148 214L164 208`, COLOR.pink, 1.15, 'stroke-dasharray="2 2" opacity="0.85"') +
        `</g>` +
        label(32, 250, { en: 'Endpoint focus misses true spread', ko: '끝 상태 중심 예측은 퍼짐 차이 발생' }, { color: COLOR.dim, extra: 'style="font-size:9px"' })
    )

    // Right Editorial Summary & Honest Scope Card
    const bullet = (y: number, color: string, text: Bilingual, bold = false) =>
      `<circle cx="${rx + 3.5}" cy="${y - 3.2}" r="2.2" fill="${color}"/>` +
      label(rx + 11, y, text, {
        color: bold ? COLOR.ink : COLOR.soft,
        extra: `style="font-size:10px;font-weight:${bold ? 600 : 400}"`,
      })

    out += fade(
      rightIn,
      rbox(rightX, 30, rightW, 238, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(rx, 50, { en: 'Key findings', ko: '핵심 결과' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
        bullet(70, COLOR.pink, { en: 'Learns cell movement fields', ko: '세포 이동 방향과 속도 학습' }, true) +
        bullet(89, COLOR.pink, { en: 'Reconstructs held-out Day 1', ko: '제외한 1일째 폐암 세포 복원' }, true) +
        bullet(108, COLOR.pink, { en: 'Closer spread on unseen pairs', ko: '미학습 조합 분포 예측 우수' }, true) +
        `<rect x="${rx}" y="122" width="${rr - rx}" height="1" fill="url(#annflux-rule-fade)"/>` +
        fade(
          limitIn,
          label(rx, 142, { en: 'Scope and next steps', ko: '한계와 활용' }, { color: COLOR.soft, extra: 'style="font-size:11px;font-weight:600"' }) +
            bullet(161, COLOR.soft, { en: 'Not best on every benchmark', ko: '모든 평가에서 1위는 아님' }) +
            bullet(179, COLOR.soft, { en: 'Trained separately per dataset', ko: '자료마다 별도 학습 필요' }) +
            bullet(197, COLOR.soft, { en: 'Helps choose first experiments', ko: '우선할 실험 선택에 활용' }) +
            bullet(215, COLOR.ink, { en: 'Experiments must confirm', ko: '실제 검증은 실험으로 확인' }, true) +
            rbox(rx, 232, rr - rx, 24, 4, COLOR.faint, 'fill-opacity="0.32"') +
            label((rx + rr) / 2, 247.5, 'Choi et al., 2026 (bioRxiv)', {
              anchor: 'middle',
              color: COLOR.dim,
              extra: 'style="font-size:9.5px"',
            })
        )
    )

    // Bottom legend
    out +=
      `<circle cx="20" cy="285" r="2.7" fill="${COLOR.ink}"/>` +
      label(28, 289, { en: 'Measured', ko: '측정 세포' }, { role: 'meta' }) +
      `<circle cx="106" cy="285" r="2.7" fill="${COLOR.pink}"/>` +
      label(114, 289, 'AnnFlux', { role: 'meta' }) +
      `<circle cx="182" cy="285" r="2.5" fill="${COLOR.bg}" stroke="${COLOR.soft}" stroke-width="1.35"/>` +
      label(190, 289, { en: 'Other AI', ko: '비교 AI' }, { role: 'meta' }) +
      line('M264 285h16', COLOR.ink, 1, 'stroke-dasharray="3 3" opacity="0.65"') +
      label(286, 289, { en: 'Cell spread contour', ko: '세포 분포 윤곽' }, { role: 'meta' })

    return fade(shown, out)
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') +
      perturbationActs(time) +
      lungCancerAct(time) +
      synthesisAct(time),
    caption(time) {
      if (time < SNAP_B + 0.2) {
        return {
          en: 'Single-cell measurement destroys cells, leaving snapshots',
          ko: '측정 시 세포가 파괴되어 변화 전후 단면만 남음',
        }
      }
      if (time < ACT2_A) {
        return {
          en: 'Before and after states are known, not the path between',
          ko: '변경 전후 상태는 알지만 중간 이동 경로는 알 수 없음',
        }
      }
      if (time < ACT2_B) {
        return {
          en: 'AnnFlux learns the drift field for Gene A over rounds',
          ko: '유전자 A 변경 시 세포의 이동 방향과 속도를 학습',
        }
      }
      if (time < ACT3) {
        return {
          en: 'It fits a separate drift field for Gene B on the same map',
          ko: '같은 지도에서 유전자 B의 이동장도 따로 학습함',
        }
      }
      if (time < LC_FLOW + 0.6) {
        return {
          en: 'Lung cancer cells over 7 days with Day 1 held out',
          ko: '7일간 추적한 폐암 세포에서 1일째 측정값을 제외함',
        }
      }
      if (time < ACT4) {
        return {
          en: 'AnnFlux reconstructs held-out Day 1 cell states closely',
          ko: '학습에 없던 1일째 폐암 세포 상태를 실제와 가깝게 복원',
        }
      }
      if (time < PAIR_COMPARE) {
        return {
          en: 'Prior gene knowledge predicts unseen pair A + B dynamics',
          ko: '알려진 유전자 정보로 학습에 없던 A+B 조합 이동을 예측',
        }
      }
      if (time < ACT5) {
        return {
          en: 'Predicted A + B cells match measurement, not simple sum',
          ko: '단순 합 위치가 아닌 실제 A+B 측정 분포와 가깝게 일치',
        }
      }
      if (time < SCOPE) {
        return {
          en: 'On unseen pairs, predicted spread is closer than other AI',
          ko: '미학습 조합의 세포 분포를 비교 AI보다 실제와 가깝게 예측',
        }
      }
      return {
        en: 'Helps prioritize experiments, which still confirm results',
        ko: '우선할 실험 선택을 돕지만 최종 확인은 실험이 필요함',
      }
    },
  }
}
