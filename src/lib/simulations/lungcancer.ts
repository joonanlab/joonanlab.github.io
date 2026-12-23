/**
 * Lung cancer subtypes from protein signals, after Song et al. (2024), Nature Communications.
 *
 * Synthetic tumors have a look under the microscope (adenocarcinoma or squamous) and twenty
 * protein signals. As in the paper, the signals alone are factorized (NMF, rank five) and a
 * tumor belongs to its strongest component; its place in the picture follows its membership
 * during the iterations. A component is named after the signals that weigh most in it. The
 * survival curves are Kaplan-Meier estimates from synthetic follow-up times, in which the
 * hypoxic group has a higher rate of death, as the paper found in its Korean patients.
 */
import {
  COLOR, HALO, area, box, clamp, dots, label, line, mean, mix, n1, normal, phase, range, shuffle, type Bilingual, type Random, type Scene,
} from './core'

const TUMORS = 200
const SHOWN = 75
const RANK = 5
const PER_PROGRAM = 4
const SIGNALS = RANK * PER_PROGRAM
const STOPS = [0, 2, 4, 7, 11, 17, 26, 40, 60] // iterations that are drawn

/** Groups in the order of the paper, with the share of squamous tumors and the place in the picture. */
const GROUPS: Array<{ name: Bilingual; squamous: number; at: [number, number] }> = [
  { name: { en: 'Metabolic', ko: '대사형' }, squamous: 0.1, at: [46, 126] },
  { name: { en: 'Alveolar-like', ko: '폐포 유사형' }, squamous: 0.12, at: [74, 226] },
  { name: { en: 'Proliferative', ko: '증식형' }, squamous: 0.66, at: [204, 126] },
  { name: { en: 'Hypoxic', ko: '저산소형' }, squamous: 0.42, at: [125, 66] },
  { name: { en: 'Immunogenic', ko: '면역형' }, squamous: 0.3, at: [176, 226] },
]
const ALVEOLAR = 1
const HYPOXIC = 3
const LOOKS: Bilingual[] = [
  { en: 'Adenocarcinoma', ko: '선암' },
  { en: 'Squamous cell carcinoma', ko: '편평상피암' },
]

const PILE = { left: 18, columns: 15, step: 14.6, row: 22, top: [74, 204] }
const DOT = 3.9
const APART = 9.6
/** The groups form in the middle of the picture and then make room for the curves. */
const MIDDLE = 115
const DETAIL = { icon: 274, left: 298, right: 464, base: [104, 180, 256], h: 48 }
const PLOT = { left: 292, right: 462, top: 66, bottom: 226 }
const YEARS = 10

/** Start times in seconds. */
const CLOSER = [2.8, 4.9, 7.6]
const MIX = 10.6
const SORT = 11.8
const NAMES = 16.4
const SURVIVAL = 18.8
const END = 23.2

type Matrix = number[][]
type Point = [number, number]
interface Patient { time: number; died: boolean }

/** Brunet updates for data = W H. Returns W and the memberships of the tumors at the stops. */
function factorize(data: Matrix, random: Random) {
  const n = data[0].length
  const W = data.map(() => range(RANK).map(() => 0.3 + random()))
  const H = range(RANK).map(() => range(n).map(() => 0.3 + random()))
  const kept: Matrix[] = []
  /** data / (W H), in plain loops because this runs in the browser. */
  const ratio = () =>
    data.map((row, i) => {
      const fit = new Array<number>(n).fill(1e-9)
      for (let k = 0; k < RANK; k++) for (let j = 0; j < n; j++) fit[j] += W[i][k] * H[k][j]
      return row.map((v, j) => v / fit[j])
    })
  for (let step = 0; step <= STOPS[STOPS.length - 1]; step++) {
    if (STOPS.includes(step)) {
      const weight = range(RANK).map((k) => W.reduce((s, row) => s + row[k], 0))
      kept.push(
        range(n).map((j) => {
          const own = H.map((h, k) => h[j] * weight[k])
          const total = own.reduce((a, b) => a + b, 0)
          return own.map((v) => v / total)
        })
      )
    }
    let R = ratio()
    H.forEach((h, k) => {
      const total = W.reduce((s, row) => s + row[k], 0)
      const gain = new Array<number>(n).fill(0)
      R.forEach((row, i) => {
        for (let j = 0; j < n; j++) gain[j] += W[i][k] * row[j]
      })
      for (let j = 0; j < n; j++) h[j] *= gain[j] / total
    })
    R = ratio()
    H.forEach((h, k) => {
      const total = h.reduce((a, b) => a + b, 0)
      W.forEach((row, i) => {
        let gain = 0
        for (let j = 0; j < n; j++) gain += R[i][j] * h[j]
        row[k] *= gain / total
      })
    })
  }
  return { W, kept }
}

const strongest = (v: number[]) => v.indexOf(Math.max(...v))

/** Kaplan-Meier estimate: the share alive after each death. */
function survival(patients: Patient[]): Point[] {
  const curve: Point[] = [[0, 1]]
  const sorted = [...patients].sort((a, b) => a.time - b.time)
  sorted.forEach((p, i) => {
    if (p.died && p.time < YEARS) curve.push([p.time, curve[curve.length - 1][1] * (1 - 1 / (sorted.length - i))])
  })
  return curve
}
const alive = (curve: Point[], time: number) => curve.filter(([t]) => t <= time).pop()![1]

function simulate(random: Random) {
  const tumors = shuffle(range(TUMORS).map((i) => i % RANK), random).map((state) => {
    const follow = 5 + 9 * random()
    const death = -Math.log(1 - random()) / (state === HYPOXIC ? 0.12 : 0.042)
    return {
      squamous: random() < GROUPS[state].squamous,
      signals: range(SIGNALS).map((i) => Math.max(0.04, (Math.floor(i / PER_PROGRAM) === state ? 0.82 : 0.24) + 0.13 * normal(random))),
      patient: { time: Math.min(follow, death), died: death < follow },
    }
  })
  const { W, kept } = factorize(range(SIGNALS).map((i) => tumors.map((t) => t.signals[i])), random)
  // The signals that weigh most in a component give its name.
  const weight = (k: number, program: number) =>
    mean(range(PER_PROGRAM).map((i) => W[program * PER_PROGRAM + i][k])) / mean(W.map((row) => row[k]))
  const named = range(RANK).map((k) => strongest(range(RANK).map((program) => weight(k, program))))
  const member = kept.map((stop) => stop.map((shares) => range(RANK).map((g) => (named.includes(g) ? shares[named.indexOf(g)] : 0))))
  const group = member[member.length - 1].map(strongest)
  const curves = [false, true].map((own) => survival(tumors.filter((_, i) => (group[i] === HYPOXIC) === own).map((t) => t.patient)))

  const size = (g: number, look?: boolean) => range(SHOWN).filter((i) => group[i] === g && (look === undefined || tumors[i].squamous === look)).length
  const clear =
    new Set(named).size === RANK &&
    range(RANK).every((g) => size(g) >= 10 && size(g) <= 20) &&
    size(HYPOXIC, true) >= 4 &&
    size(HYPOXIC, false) >= 4 &&
    size(ALVEOLAR, false) >= 1 &&
    [3, 6, YEARS].every((t) => alive(curves[0], t) - alive(curves[1], t) > 0.1) &&
    alive(curves[1], YEARS) > 0.15 // room for its label above the axis
  return { tumors, member, group, curves, clear }
}

/** Moves dots apart until none overlap. */
function spread(points: Point[]) {
  let moved = true
  for (let step = 0; step < 60 && moved; step++) {
    moved = false
    for (let i = 0; i < points.length; i++)
      for (let j = 0; j < i; j++) {
        const dx = points[i][0] - points[j][0]
        const dy = points[i][1] - points[j][1]
        if (dx * dx + dy * dy >= APART * APART - 0.1) continue
        const d = Math.sqrt(dx * dx + dy * dy) || 0.01
        moved = true
        const push = (APART - d) / (2 * d)
        points[i][0] += dx * push
        points[i][1] += dy * push
        points[j][0] -= dx * push
        points[j][1] -= dy * push
      }
  }
}

export function create(random: Random): Scene {
  let sim = simulate(random)
  // Another set of tumors when the factorization merges groups or chance hides the difference.
  for (let i = 0; i < 100 && !sim.clear; i++) sim = simulate(random)
  const { tumors, member, group, curves } = sim
  const shown = range(SHOWN)

  const taken = [0, 0]
  const piles = shown.map((i): Point => {
    const look = tumors[i].squamous ? 1 : 0
    const place = taken[look]++
    return [PILE.left + (place % PILE.columns) * PILE.step, PILE.top[look] + Math.floor(place / PILE.columns) * PILE.row]
  })
  let before: Point[] = []
  let offset = shown.map((): Point => [6 * normal(random), 6 * normal(random)])
  const stops = member.map((shares) => {
    const targets = shown.map((i): Point => {
      const pull = shares[i].map((v) => v ** 2.4)
      const total = pull.reduce((a, b) => a + b, 0)
      return [0, 1].map((axis) => GROUPS.reduce((s, g, k) => s + (g.at[axis] * pull[k]) / total, 0)) as Point
    })
    if (before.length) offset = before
    const points = targets.map(([x, y], i): Point => [x + 0.8 * offset[i][0], y + 0.8 * offset[i][1]])
    spread(points)
    before = points.map(([x, y], i): Point => [x - targets[i][0], y - targets[i][1]])
    return points
  })

  // Two tumors that look the same, and a third that looks different but has the signals of the first.
  const last = member[member.length - 1]
  const clearest = (g: number, squamous: boolean) =>
    shown.filter((i) => group[i] === g && tumors[i].squamous === squamous).sort((a, b) => last[b][g] - last[a][g])[0] ?? 0
  const chosen = [clearest(HYPOXIC, false), clearest(ALVEOLAR, false), clearest(HYPOXIC, true)]
  // A and C end in the same group: the upper one has its letter above, the lower one below.
  const height = chosen.map((i) => stops[stops.length - 1][i][1])
  const above = [height[0] <= height[2], true, height[2] < height[0]]

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`
  const square = (x: number, y: number, r: number) => box(x - r, y - r, 2 * r, 2 * r)
  const shapes = (which: number[], at: Point[], color: string) =>
    dots(which.filter((i) => !tumors[i].squamous).map((i) => at[i]), DOT, color) +
    area(which.filter((i) => tumors[i].squamous).map((i) => square(at[i][0], at[i][1], DOT - 0.4)).join(''), color)

  function places(time: number): Point[] {
    const f = clamp((time - SORT) / (NAMES - 0.4 - SORT)) * (stops.length - 1)
    const k = Math.min(stops.length - 2, Math.floor(f))
    const joined = phase(time, MIX, SORT)
    const middle = MIDDLE * (1 - phase(time, SURVIVAL - 0.8, SURVIVAL))
    return shown.map((i) => {
      const x = mix(stops[k][i][0], stops[k + 1][i][0], f - k) + middle
      const y = mix(stops[k][i][1], stops[k + 1][i][1], f - k)
      return [mix(piles[i][0], x, joined), mix(piles[i][1], y, joined)]
    })
  }

  function tumorDots(time: number): string {
    const at = places(time)
    const seen = shown.filter((i) => time >= 0.2 + (1.5 * i) / SHOWN)
    const pink = phase(time, SURVIVAL - 0.6, SURVIVAL)
    const own = shown.filter((i) => group[i] === HYPOXIC)
    // The three chosen tumors stand out until the groups have formed.
    const others = 1 - 0.5 * phase(time, CLOSER[0], CLOSER[0] + 0.4) * (1 - phase(time, NAMES - 0.6, NAMES - 0.1))
    const bright = chosen.filter((_, n) => time >= CLOSER[n])
    let out =
      others < 1
        ? fade(others, shapes(seen.filter((i) => !bright.includes(i)), at, COLOR.ink)) + shapes(bright, at, COLOR.ink)
        : shapes(seen, at, COLOR.ink) + fade(pink, shapes(own, at, COLOR.pink))
    chosen.forEach((i, n) => {
      const ring = phase(time, CLOSER[n], CLOSER[n] + 0.4) * (1 - phase(time, NAMES - 0.6, NAMES - 0.1))
      if (ring <= 0) return
      const [x, y] = at[i]
      out += fade(
        ring,
        label(x, above[n] ? y - 11 : y + 20, 'ABC'[n], { anchor: 'middle', color: COLOR.pink, extra: HALO }) +
          `<circle cx="${n1(x)}" cy="${n1(y)}" r="7.4" fill="none" stroke="${COLOR.pink}" stroke-width="1.6"/>`
      )
    })
    return out
  }

  /** The protein signals of the three chosen tumors. */
  function closer(time: number): string {
    const width = (DETAIL.right - DETAIL.left) / SIGNALS
    let out = label(DETAIL.left, 34, { en: 'Protein signals', ko: '단백질 신호' }, { extra: `opacity="${phase(time, CLOSER[0], CLOSER[0] + 0.4).toFixed(2)}"` })
    chosen.forEach((i, n) => {
      const base = DETAIL.base[n]
      const bars = tumors[i].signals
        .map((v, k) => box(DETAIL.left + k * width, base, width - 2, -DETAIL.h * Math.min(1.15, v) * phase(time, CLOSER[n] + 0.3 + 0.03 * k, CLOSER[n] + 0.9 + 0.03 * k)))
        .join('')
      out += fade(
        phase(time, CLOSER[n], CLOSER[n] + 0.4),
        (tumors[i].squamous ? area(square(DETAIL.icon, base - 11, 9), COLOR.ink) : dots([[DETAIL.icon, base - 11]], 10, COLOR.ink)) +
          label(DETAIL.icon, base - 28, 'ABC'[n], { anchor: 'middle', color: COLOR.pink }) +
          line(`M${DETAIL.left} ${base + 1.5}H${DETAIL.right - 2}`, COLOR.dim) +
          area(bars, COLOR.ink)
      )
    })
    return out
  }

  function curvesPlot(time: number): string {
    const X = (t: number) => mix(PLOT.left, PLOT.right, t / YEARS)
    const Y = (s: number) => mix(PLOT.bottom, PLOT.top, s)
    const until = YEARS * clamp((time - SURVIVAL - 0.5) / 2.4)
    const step = (curve: Point[]) =>
      `M${X(0)} ${Y(1)}` + curve.filter(([t]) => t > 0 && t <= until).map(([t, s]) => `H${n1(X(t))}V${n1(Y(s))}`).join('') + `H${n1(X(until))}`
    const named = phase(time, SURVIVAL + 2.8, SURVIVAL + 3.3)
    return (
      label(PLOT.left, PLOT.top - 16, { en: 'Patients alive', ko: '생존한 환자의 비율' }) +
      line(`M${PLOT.left} ${PLOT.top}V${PLOT.bottom}H${PLOT.right}`, COLOR.dim) +
      label(PLOT.right, PLOT.bottom + 18, { en: 'Time after surgery →', ko: '수술 후 시간 →' }, { anchor: 'end' }) +
      (until > 0 ? line(step(curves[0]), COLOR.soft, 2) + line(step(curves[1]), COLOR.pink, 2.2) : '') +
      fade(
        named,
        label(PLOT.right, Y(alive(curves[0], 0.45 * YEARS)) - 8, { en: 'Other groups', ko: '나머지 그룹' }, { anchor: 'end', color: COLOR.ink }) +
          label(PLOT.right, Y(alive(curves[1], YEARS)) + 18, { en: 'Hypoxic group', ko: '저산소형 그룹' }, { anchor: 'end', color: COLOR.pink, extra: HALO })
      )
    )
  }

  function draw(time: number): string {
    const sorted = 1 - phase(time, MIX - 0.2, MIX + 0.3)
    const middle = MIDDLE * (1 - phase(time, SURVIVAL - 0.8, SURVIVAL))
    let out = fade(sorted, LOOKS.map((name, look) => label(PILE.left - DOT, PILE.top[look] - 30, name, { color: COLOR.ink })).join('') + closer(time))
    out += tumorDots(time)
    out += fade(
      phase(time, NAMES, NAMES + 0.6),
      GROUPS.map((g, k) => {
        const own = k === HYPOXIC && time >= SURVIVAL - 0.4
        const dotsOf = shown.filter((i) => group[i] === k).map((i) => stops[stops.length - 1][i])
        const x = mean(dotsOf.map((p) => p[0]))
        const top = Math.min(...dotsOf.map((p) => p[1]))
        return label(x + middle, top - 10, g.name, { anchor: 'middle', color: own ? COLOR.pink : COLOR.ink, extra: HALO })
      }).join('')
    )
    out += fade(
      phase(time, SORT, SORT + 0.5),
      dots([[22, 285]], DOT, COLOR.ink) + label(31, 290, LOOKS[0]) + area(square(170, 285, DOT - 0.4), COLOR.ink) + label(179, 290, LOOKS[1])
    )
    return out + fade(phase(time, SURVIVAL, SURVIVAL + 0.5), curvesPlot(time))
  }

  return {
    seconds: END,
    draw,
    caption(time) {
      if (time < CLOSER[1]) return { en: 'Lung tumors sorted by how they look under a microscope', ko: '현미경으로 본 모양에 따라 나눈 폐 종양' }
      if (time < CLOSER[2]) return { en: 'A and B: the same look, different protein signals', ko: '모양은 같지만 단백질 신호가 다른 A와 B' }
      if (time < MIX) return { en: 'A and C: a different look, similar protein signals', ko: '모양은 다르지만 단백질 신호가 비슷한 A와 C' }
      if (time < SURVIVAL - 0.4) return { en: 'Five groups of tumors with similar protein signals', ko: '단백질 신호가 비슷한 종양끼리 모인 다섯 그룹' }
      return { en: 'The hypoxic group: both tumor types, shorter survival', ko: '두 종류의 종양이 섞여 있고 생존 기간이 짧은 저산소형 그룹' }
    },
  }
}
