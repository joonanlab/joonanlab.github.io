/**
 * Lung cancer subtypes from three protein layers, after Song et al. (2024), Nature Communications.
 *
 * A heatmap of synthetic tumors (columns) and their protein signals (rows) in three layers:
 * protein amount (proteome), phosphorylation (phosphoproteome) and acetylation (acetylproteome).
 * Phosphorylation has the most rows because most of the features that told the subtypes apart
 * in the paper were phosphosites. The tumors first stand in the two types seen under the
 * microscope. As in the paper, the three layers are stacked into one matrix and factorized
 * (NMF, rank five), and a tumor belongs to its strongest component; the lower rows show the
 * memberships during the iterations. Columns, and rows within a layer, are then sorted by
 * component, and a component is named after the signals that weigh most in it. The survival
 * curves are Kaplan-Meier estimates from synthetic follow-up times, in which the hypoxic group has a
 * higher rate of death, as the paper found in its Korean patients.
 */
import {
  COLOR, HALO, area, box, clamp, label, line, mean, mix, n1, normal, phaseInOut, phaseOut, range, shuffle,
  type Bilingual, type Random, type Scene,
} from './core'

const TUMORS = 200
const SHOWN = 50
const RANK = 5
const STOPS = [0, 2, 4, 7, 11, 17, 26, 40, 60] // iterations that are drawn

/** Groups in the order of the paper, with the share of squamous tumors. */
const GROUPS: Array<{ name: Bilingual; squamous: number }> = [
  { name: { en: 'Metabolic', ko: '대사형' }, squamous: 0.1 },
  { name: { en: 'Alveolar-like', ko: '폐포 유사형' }, squamous: 0.12 },
  { name: { en: 'Proliferative', ko: '증식형' }, squamous: 0.66 },
  { name: { en: 'Hypoxic', ko: '저산소형' }, squamous: 0.42 },
  { name: { en: 'Immunogenic', ko: '면역형' }, squamous: 0.3 },
]
/** The layers from top to bottom. Every group has the same number of rows in a layer. */
const LAYERS: Array<{ name: Bilingual; rows: number }> = [
  { name: { en: 'Protein amount', ko: '단백질 양' }, rows: RANK },
  { name: { en: 'Phosphorylation', ko: '인산화' }, rows: 3 * RANK },
  { name: { en: 'Acetylation', ko: '아세틸화' }, rows: RANK },
]
/** Layer, place within the layer and group of every signal. */
const SIGNALS = LAYERS.flatMap(({ rows }, layer) => range(rows).map((i) => ({ layer, i, program: Math.floor((i * RANK) / rows) })))
const METABOLIC = 0
const ALVEOLAR = 1
const HYPOXIC = 3
const LOOKS: Bilingual[] = [
  { en: 'Adenocarcinoma', ko: '선암' },
  { en: 'Squamous cell carcinoma', ko: '편평상피암' },
]
const LOOK_COLOR = [COLOR.dim, COLOR.ink]

/** The heatmap is wide at first and then makes room for the curves. */
const MAP = { left: 115, wide: 351, narrow: 172, gap: 4 }
const LOOK = { top: 28, h: 8 }
const SIGNAL = { top: 44, row: 5.6, gap: 5 }
const MEMBER = { top: 204, row: 14.4 }
/** Top of each layer. */
const TOPS = LAYERS.map((_, l) => SIGNAL.top + l * SIGNAL.gap + SIGNAL.row * LAYERS.slice(0, l).reduce((n, { rows }) => n + rows, 0))
const PLOT = { left: 320, right: 466, top: 62, bottom: 226 }
const YEARS = 10
const LEVELS = 9

/** Start times in seconds. */
const READ = 2.4
const TAGS = 5
const FACTORIZE = 8.8
const SORT = 13
const NAMES = 16.4
const SURVIVAL = 20.2
const END = 24.8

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
      signals: SIGNALS.map(({ program }) => Math.max(0.04, (program === state ? 0.82 : 0.24) + 0.16 * normal(random))),
      patient: { time: Math.min(follow, death), died: death < follow },
    }
  })
  const { W, kept } = factorize(SIGNALS.map((_, i) => tumors.map((t) => t.signals[i])), random)
  // The signals that weigh most in a component give its name.
  const share = W.map((row) => row.map((v, k) => v / mean(W.map((other) => other[k]))))
  const named = range(RANK).map((k) =>
    strongest(range(RANK).map((program) => mean(share.filter((_, i) => SIGNALS[i].program === program).map((row) => row[k]))))
  )
  const member = kept.map((stop) => stop.map((shares) => range(RANK).map((g) => (named.includes(g) ? shares[named.indexOf(g)] : 0))))
  const group = member[member.length - 1].map(strongest)
  const signalGroup = share.map((row) => named[strongest(row)])
  const curves = [false, true].map((own) => survival(tumors.filter((_, i) => (group[i] === HYPOXIC) === own).map((t) => t.patient)))

  const size = (g: number, look?: boolean) => range(SHOWN).filter((i) => group[i] === g && (look === undefined || tumors[i].squamous === look)).length
  const clear =
    new Set(named).size === RANK &&
    range(RANK).every((g) => size(g) >= 7 && size(g) <= 14) &&
    size(HYPOXIC, true) >= 3 &&
    size(HYPOXIC, false) >= 3 &&
    [METABOLIC, ALVEOLAR].every((g) => size(g, true) <= 2) &&
    [3, 6, YEARS].every((t) => alive(curves[0], t) - alive(curves[1], t) > 0.1) &&
    alive(curves[1], YEARS) > 0.15 // room for its label above the axis
  return { tumors, member, group, signalGroup, curves, clear }
}

/** Place of every item when the items stand in the given order. */
const places = (order: number[]) => order.map((_, i) => order.indexOf(i))

export function create(random: Random): Scene {
  let sim = simulate(random)
  // Another set of tumors when the factorization merges groups or chance hides the difference.
  for (let i = 0; i < 100 && !sim.clear; i++) sim = simulate(random)
  const { tumors, member, group, signalGroup, curves } = sim
  const shown = range(SHOWN)
  const last = member[member.length - 1]

  // Columns: first by type, then by group (and by type within a group).
  const look = shown.map((i) => (tumors[i].squamous ? 1 : 0))
  const typed = places([...shown].sort((a, b) => look[a] - look[b] || a - b))
  const grouped = places([...shown].sort((a, b) => group[a] - group[b] || look[a] - look[b] || last[b][group[b]] - last[a][group[a]]))
  // Rows stay in their layer: first mixed, then by the component in which the signal weighs most.
  const own = LAYERS.map((_, layer) => signalGroup.filter((_, s) => SIGNALS[s].layer === layer))
  const mixed = own.flatMap((groups) => shuffle(range(groups.length), random))
  const sorted = own.flatMap((groups) => places(range(groups.length).sort((a, b) => groups[a] - groups[b] || a - b)))

  const level = (v: number) => clamp(Math.floor(v * LEVELS), 0, LEVELS - 1)
  const signals = SIGNALS.map((_, s) => shown.map((i) => level(tumors[i].signals[s] / 1.1)))
  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

  /** Left edges of the columns and their width. */
  function columns(time: number) {
    const width = mix(MAP.wide, MAP.narrow, phaseInOut(time, SURVIVAL - 1, SURVIVAL))
    const cell = (width - (RANK - 1) * MAP.gap) / SHOWN
    const x = shown.map((i) => {
      const late = (grouped[i] / SHOWN) * 0.9
      const before = typed[i] * cell + (look[i] ? (RANK - 1) * MAP.gap : 0)
      return MAP.left + mix(before, grouped[i] * cell + group[i] * MAP.gap, phaseInOut(time, SORT + late, SORT + late + 1.2))
    })
    return { x, w: cell - Math.min(1, cell * 0.16), width }
  }

  function heatmap(time: number): string {
    const { x, w, width } = columns(time)
    const seen = shown.filter((i) => time >= 0.2 + (1.6 * typed[i]) / SHOWN)
    // The two layers of chemical tags join the protein amounts one after the other.
    const swept = LAYERS.map((_, l) => (l === 0 ? SHOWN : (time - TAGS - 0.2 - (l - 1) * 1.1) * SHOWN))
    const settle = phaseInOut(time, SORT + 1.6, SORT + 2.8)
    const y = SIGNALS.map(({ layer }, s) => TOPS[layer] + SIGNAL.row * mix(mixed[s], sorted[s], settle))
    const f = clamp((time - FACTORIZE - 0.6) / (SORT - 1 - FACTORIZE)) * (member.length - 1)
    const k = Math.min(member.length - 2, Math.floor(f))
    const started = phaseOut(time, FACTORIZE, FACTORIZE + 0.5)

    const part = (which: number[]) => {
      const cells = range(LEVELS).map(() => '')
      const shares = range(LEVELS).map(() => '')
      for (const i of which) {
        for (let s = 0; s < SIGNALS.length; s++) if (typed[i] < swept[SIGNALS[s].layer]) cells[signals[s][i]] += box(x[i], y[s], w, SIGNAL.row - 0.8)
        if (started > 0)
          for (let g = 0; g < RANK; g++)
            shares[level(mix(member[k][i][g], member[k + 1][i][g], f - k))] += box(x[i], MEMBER.top + g * MEMBER.row, w, MEMBER.row - 1.4)
      }
      const paint = (paths: string[], color: string) =>
        paths.map((d, l) => area(d, color, `opacity="${(0.07 + (0.93 * l) / (LEVELS - 1)).toFixed(2)}"`)).join('')
      return paint(cells, COLOR.pink) + fade(started, paint(shares, COLOR.ink))
    }
    const looks = LOOK_COLOR.map((color, l) => area(seen.filter((i) => look[i] === l).map((i) => box(x[i], LOOK.top, w, LOOK.h)).join(''), color)).join('')
    const sep = fade(started, line(`M${MAP.left} 198H${n1(MAP.left + width)}`, COLOR.faint, 0.9))
    // At the end the hypoxic group stands out. The types keep their colors.
    const others = 1 - 0.5 * phaseOut(time, SURVIVAL - 0.6, SURVIVAL)
    if (others === 1) return looks + sep + part(seen)
    return looks + sep + fade(others, part(seen.filter((i) => group[i] !== HYPOXIC))) + part(seen.filter((i) => group[i] === HYPOXIC))
  }

  function names(time: number): string {
    const row = (g: number) => MEMBER.top + (g + 0.5) * MEMBER.row + 3.6
    const byGroup = phaseOut(time, NAMES, NAMES + 0.6)
    const focus = time >= SURVIVAL - 0.4
    return (
      LAYERS.map(({ name, rows }, l) =>
        fade(l ? phaseOut(time, TAGS + (l - 1) * 1.1, TAGS + (l - 1) * 1.1 + 0.4) : 1, label(MAP.left - 8, TOPS[l] + (rows * SIGNAL.row) / 2 + 4, name, { anchor: 'end', role: 'meta' }))
      ).join('') +
      fade(phaseOut(time, FACTORIZE, FACTORIZE + 0.5) * (1 - phaseOut(time, NAMES - 0.4, NAMES)), label(MAP.left - 8, row(0), { en: 'Five patterns', ko: '다섯 패턴' }, { anchor: 'end', role: 'meta' })) +
      fade(
        byGroup,
        GROUPS.map((g, k) =>
          label(MAP.left - 8, row(k), g.name, { anchor: 'end', color: !focus ? COLOR.ink : k === HYPOXIC ? COLOR.pink : COLOR.soft })
        ).join('')
      )
    )
  }

  /** The two types: above their columns at first, below the heatmap once the columns are mixed. */
  function types(time: number): string {
    const key = (at: number, l: number) => area(box(at, 285, 9, 9), LOOK_COLOR[l]) + label(at + 15, 294, LOOKS[l], { role: 'meta' })
    return (
      fade(
        1 - phaseOut(time, SORT - 0.4, SORT),
        label(MAP.left, LOOK.top - 9, LOOKS[0], { color: COLOR.ink, role: 'head' }) +
          label(MAP.left + MAP.wide, LOOK.top - 9, LOOKS[1], { anchor: 'end', color: COLOR.ink, role: 'head' })
      ) + fade(phaseOut(time, SORT, SORT + 0.5), key(MAP.left, 0) + key(MAP.left + 140, 1))
    )
  }

  function curvesPlot(time: number): string {
    const X = (t: number) => mix(PLOT.left, PLOT.right, t / YEARS)
    const Y = (s: number) => mix(PLOT.bottom, PLOT.top, s)
    const until = YEARS * clamp((time - SURVIVAL - 0.5) / 2.4)
    const step = (curve: Point[]) =>
      `M${X(0)} ${Y(1)}` + curve.filter(([t]) => t > 0 && t <= until).map(([t, s]) => `H${n1(X(t))}V${n1(Y(s))}`).join('') + `H${n1(X(until))}`
    const named = phaseOut(time, SURVIVAL + 2.8, SURVIVAL + 3.3)
    return (
      `<rect x="${PLOT.left}" y="${PLOT.top}" width="${PLOT.right - PLOT.left}" height="${PLOT.bottom - PLOT.top}" rx="3" fill="${COLOR.faint}" fill-opacity="0.14"/>` +
      line(`M${PLOT.left} ${n1(Y(0.5))}H${PLOT.right}`, COLOR.faint, 0.8, 'stroke-dasharray="2 4"') +
      label(PLOT.left, PLOT.top - 16, { en: 'Patients alive', ko: '생존한 환자의 비율' }, { color: COLOR.ink, role: 'head' }) +
      line(`M${PLOT.left} ${PLOT.top}V${PLOT.bottom}H${PLOT.right}`, COLOR.dim) +
      label(PLOT.right, PLOT.bottom + 18, { en: 'Time after surgery →', ko: '수술 후 시간 →' }, { anchor: 'end', role: 'meta' }) +
      (until > 0 ? line(step(curves[0]), COLOR.soft, 2) + line(step(curves[1]), COLOR.pink, 2.2) : '') +
      fade(
        named,
        label(PLOT.right, Y(alive(curves[0], 0.45 * YEARS)) - 8, { en: 'Other groups', ko: '나머지 그룹' }, { anchor: 'end', color: COLOR.ink }) +
          label(PLOT.right, Y(alive(curves[1], YEARS)) + 18, { en: 'Hypoxic group', ko: '저산소형 그룹' }, { anchor: 'end', color: COLOR.pink, extra: HALO })
      )
    )
  }

  return {
    seconds: END,
    draw: (time) => types(time) + names(time) + heatmap(time) + fade(phaseOut(time, SURVIVAL, SURVIVAL + 0.5), curvesPlot(time)),
    caption(time) {
      if (time < READ) return { en: 'Lung tumors in the two types seen under a microscope', ko: '현미경으로 본 모양에 따라 두 종류로 나눈 폐 종양' }
      if (time < TAGS) return { en: 'One column is one tumor; vivid pink is a strong signal', ko: '세로줄 하나는 종양 하나, 선명한 분홍은 강한 신호' }
      if (time < FACTORIZE) return { en: 'Plus two chemical tags: phosphorylation and acetylation', ko: '단백질에 붙은 화학 표시인 인산화와 아세틸화도 함께 측정' }
      if (time < SORT) return { en: 'NMF finds five patterns in the three layers together', ko: '세 층의 신호를 합쳐 다섯 가지 패턴을 찾는 NMF' }
      if (time < NAMES) return { en: 'Tumors sorted by their strongest pattern', ko: '가장 강한 패턴에 따라 다시 늘어놓은 종양' }
      if (time < SURVIVAL - 0.4) return { en: 'Five groups that do not simply follow the two types', ko: '현미경으로 나눈 두 종류와 그대로 겹치지 않는 다섯 그룹' }
      return { en: 'The hypoxic group: both tumor types, shorter survival', ko: '두 종류의 종양이 섞여 있고 생존 기간이 짧은 저산소형 그룹' }
    },
  }
}
