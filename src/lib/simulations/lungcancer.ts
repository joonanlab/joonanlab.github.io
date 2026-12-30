/**
 * Proteogenomic subtypes of non-small cell lung cancer, after Song et al. (2024), Nature Communications.
 *
 * 1. Three-layer proteogenomic matrix (229 Korean NSCLC patients, >10,000 proteins): tumors first
 *    stand in the two microscope histology types (adenocarcinoma and squamous cell carcinoma).
 *    Protein abundance (proteome) is stacked with phosphorylation (phosphoproteome) and acetylation
 *    (acetylproteome); about 80% of subtype-separating signals arise from phosphorylation.
 * 2. NMF rank-5 factorization: Brunet multiplicative updates factorize the combined 3-layer matrix
 *    into five shared proteomic programs. Columns and within-layer rows sort into five subtypes
 *    that cut across the two microscope types.
 * 3. Biological features of the five groups: metabolic and alveolar-like (mostly adenocarcinoma),
 *    proliferative (active cell division, ~3 in 4 with chromosome doubling), hypoxic (low-oxygen
 *    signaling, mixed histology, frequent lymph node spread), and immunogenic (immune-cell rich).
 * 4. Hypoxic overall survival: Kaplan-Meier curves from synthetic follow-up show shorter overall
 *    survival in the hypoxic group in the Korean cohort (noting the subtype appears in prior
 *    external cohorts without the survival gap).
 * 5. Immunogenic adjuvant therapy and synthesis: within the immunogenic group, patients receiving
 *    adjuvant chemotherapy (alone or with radiation) show longer recurrence-free survival than
 *    untreated patients, with no clear gap in the other groups; retrospective findings require
 *    prospective clinical validation before guiding treatment.
 */
import {
  COLOR, HALO, area, box, clamp, label, line, mean, mix, n1, normal, phaseInOut, phaseOut, range, shuffle,
  type Bilingual, type Random, type Scene,
} from './core'

const MONO = 'font-family:var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)'

const DEFS =
  `<linearGradient id="lungcancer-phospho-grad" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0.96"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0.58"/>` +
  `</linearGradient>` +
  `<linearGradient id="lungcancer-gap-grad" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0.18"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0.04"/>` +
  `</linearGradient>`

const TUMORS = 229
const SHOWN = 50
const RANK = 5
const STOPS = [0, 2, 4, 7, 11, 17, 26, 40, 60]

/** Five proteogenomic subtypes in paper order, with approximate squamous fraction. */
const GROUPS: Array<{ name: Bilingual; short: Bilingual; squamous: number }> = [
  { name: { en: 'Metabolic', ko: '대사형' }, short: { en: 'Metab.', ko: '대사' }, squamous: 0.10 },
  { name: { en: 'Alveolar-like', ko: '폐포 유사형' }, short: { en: 'Alveol.', ko: '폐포' }, squamous: 0.12 },
  { name: { en: 'Proliferative', ko: '증식형' }, short: { en: 'Prolif.', ko: '증식' }, squamous: 0.66 },
  { name: { en: 'Hypoxic', ko: '저산소형' }, short: { en: 'Hypox.', ko: '저산소' }, squamous: 0.44 },
  { name: { en: 'Immunogenic', ko: '면역형' }, short: { en: 'Immun.', ko: '면역' }, squamous: 0.30 },
]

/** Three proteogenomic layers from top to bottom. Phosphorylation carries the most rows. */
const LAYERS: Array<{ name: Bilingual; rows: number }> = [
  { name: { en: 'Protein amount', ko: '단백질 양' }, rows: RANK },
  { name: { en: 'Phosphorylation', ko: '인산화' }, rows: 3 * RANK },
  { name: { en: 'Acetylation', ko: '아세틸화' }, rows: RANK },
]

const SIGNALS = LAYERS.flatMap(({ rows }, layer) =>
  range(rows).map((i) => ({ layer, i, program: Math.floor((i * RANK) / rows) }))
)

const METABOLIC = 0
const ALVEOLAR = 1
const PROLIFERATIVE = 2
const HYPOXIC = 3
const IMMUNOGENIC = 4

const LOOKS: Bilingual[] = [
  { en: 'Adenocarcinoma', ko: '선암' },
  { en: 'Squamous cell carcinoma', ko: '편평상피암' },
]
const LOOKS_SHORT: Bilingual[] = [
  { en: 'Adeno', ko: '선암' },
  { en: 'Squamous', ko: '편평상피암' },
]
const LOOK_COLOR = [COLOR.dim, COLOR.ink]

/** Layout coordinates on the 480x300 editorial canvas. */
const MAP = { left: 112, wide: 258, narrow: 156, gap: 3.5 }
const LOOK = { top: 46, h: 7 }
const SIGNAL = { top: 58, row: 5.0, gap: 5.0 }
const MEMBER = { top: 204, row: 13.6 }
const TOPS = LAYERS.map(
  (_, l) => SIGNAL.top + l * SIGNAL.gap + SIGNAL.row * LAYERS.slice(0, l).reduce((n, { rows }) => n + rows, 0)
)

const RIGHT_SIDE = { x: 382, w: 84 }
const RIGHT_PANEL = { x: 280, w: 186, top: 36, h: 238 }
const YEARS = 10
const LEVELS = 9

/** Timeline in seconds (39.6s = ~1.6x of original 24.8s). */
const T_TAGS = 2.8
const T_PHOSPHO = 6.0
const T_FACTORIZE = 9.2
const T_SORT = 13.6
const T_NAMES = 16.0
const T_BIOLOGY = 17.6
const T_PROLIF = 19.6
const T_HYPOX_BIO = 21.4
const T_IMMUN_BIO = 23.1
const T_SURVIVAL = 24.8
const T_CHEMO = 30.8
const T_SUMMARY = 36.0
const END = 39.6

type Matrix = number[][]
type Point = [number, number]
interface Patient { time: number; event: boolean }

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

/** Brunet NMF updates for data = W H. Returns W and tumor memberships at iteration stops. */
function factorize(data: Matrix, random: Random) {
  const n = data[0].length
  const W = data.map(() => range(RANK).map(() => 0.3 + random()))
  const H = range(RANK).map(() => range(n).map(() => 0.3 + random()))
  const kept: Matrix[] = []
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

/** Kaplan-Meier estimator: fraction event-free after each event before YEARS. */
function kaplanMeier(patients: Patient[]): Point[] {
  const curve: Point[] = [[0, 1]]
  const sorted = [...patients].sort((a, b) => a.time - b.time)
  sorted.forEach((p, i) => {
    if (p.event && p.time < YEARS) {
      curve.push([p.time, curve[curve.length - 1][1] * (1 - 1 / (sorted.length - i))])
    }
  })
  return curve
}

const survivalAt = (curve: Point[], time: number) => curve.filter(([t]) => t <= time).pop()![1]

function simulateMatrix(random: Random) {
  const tumors = shuffle(range(TUMORS).map((i) => i % RANK), random).map((state) => ({
    squamous: random() < GROUPS[state].squamous,
    signals: SIGNALS.map(({ program }) =>
      Math.max(0.04, (program === state ? 0.84 : 0.22) + 0.15 * normal(random))
    ),
  }))

  const { W, kept } = factorize(SIGNALS.map((_, i) => tumors.map((t) => t.signals[i])), random)
  const share = W.map((row) => row.map((v, k) => v / mean(W.map((other) => other[k]))))
  const named = range(RANK).map((k) =>
    strongest(
      range(RANK).map((program) =>
        mean(share.filter((_, i) => SIGNALS[i].program === program).map((row) => row[k]))
      )
    )
  )
  const member = kept.map((stop) =>
    stop.map((shares) => range(RANK).map((g) => (named.includes(g) ? shares[named.indexOf(g)] : 0)))
  )
  const group = member[member.length - 1].map(strongest)
  const signalGroup = share.map((row) => named[strongest(row)])

  const size = (g: number, look?: boolean) =>
    range(SHOWN).filter((i) => group[i] === g && (look === undefined || tumors[i].squamous === look)).length

  const clear =
    new Set(named).size === RANK &&
    range(RANK).every((g) => size(g) >= 7 && size(g) <= 13) &&
    size(HYPOXIC, true) >= 3 &&
    size(HYPOXIC, false) >= 3 &&
    [METABOLIC, ALVEOLAR].every((g) => size(g, true) <= 2)

  return { tumors, member, group, signalGroup, clear }
}

function simulateCurves(group: number[], random: Random) {
  for (let attempt = 0; attempt < 200; attempt++) {
    const osPatients = group.map((g) => {
      const follow = 5.5 + 8.5 * random()
      const death = -Math.log(1 - random()) / (g === HYPOXIC ? 0.125 : 0.036)
      return { isHypoxic: g === HYPOXIC, p: { time: Math.min(follow, death), event: death < follow } }
    })
    const osCurves = [false, true].map((isHypoxic) =>
      kaplanMeier(osPatients.filter((x) => x.isHypoxic === isHypoxic).map((x) => x.p))
    )
    const immunCount = group.filter((g) => g === IMMUNOGENIC).length
    const rfsPatients = range(immunCount).map((idx) => {
      const hasChemo = idx % 2 === 0
      const follow = 5.5 + 8.5 * random()
      const relapse = -Math.log(1 - random()) / (hasChemo ? 0.044 : 0.13)
      return { hasChemo, p: { time: Math.min(follow, relapse), event: relapse < follow } }
    })
    const rfsCurves = [true, false].map((hasChemo) =>
      kaplanMeier(rfsPatients.filter((x) => x.hasChemo === hasChemo).map((x) => x.p))
    )
    const clear =
      survivalAt(osCurves[0], YEARS) > 0.56 &&
      survivalAt(osCurves[0], 5.5) < 0.85 &&
      survivalAt(osCurves[1], YEARS) > 0.24 &&
      survivalAt(osCurves[1], YEARS) < 0.42 &&
      [4, 7, YEARS].every((t) => survivalAt(osCurves[0], t) - survivalAt(osCurves[1], t) > 0.15) &&
      survivalAt(rfsCurves[0], YEARS) > 0.54 &&
      survivalAt(rfsCurves[0], 5.5) < 0.85 &&
      survivalAt(rfsCurves[1], YEARS) > 0.24 &&
      survivalAt(rfsCurves[1], YEARS) < 0.42 &&
      [4, 7, YEARS].every((t) => survivalAt(rfsCurves[0], t) - survivalAt(rfsCurves[1], t) > 0.15)
    if (clear || attempt === 199) return { osCurves, rfsCurves }
  }
  return { osCurves: [[[0, 1]], [[0, 1]]] as Point[][], rfsCurves: [[[0, 1]], [[0, 1]]] as Point[][] }
}

const places = (order: number[]) => order.map((_, i) => order.indexOf(i))

export function create(random: Random): Scene {
  let mat = simulateMatrix(random)
  for (let i = 0; i < 40 && !mat.clear; i++) mat = simulateMatrix(random)
  const { tumors, member, group, signalGroup } = mat
  const { osCurves, rfsCurves } = simulateCurves(group, random)
  const shown = range(SHOWN)
  const last = member[member.length - 1]

  const look = shown.map((i) => (tumors[i].squamous ? 1 : 0))
  const typed = places([...shown].sort((a, b) => look[a] - look[b] || a - b))
  const grouped = places(
    [...shown].sort((a, b) => group[a] - group[b] || look[a] - look[b] || last[b][group[b]] - last[a][group[a]])
  )
  const own = LAYERS.map((_, layer) => signalGroup.filter((_, s) => SIGNALS[s].layer === layer))
  const mixed = own.flatMap((groups) => shuffle(range(groups.length), random))
  const sorted = own.flatMap((groups) =>
    places(range(groups.length).sort((a, b) => groups[a] - groups[b] || a - b))
  )

  const groupSizes = range(RANK).map((g) => shown.filter((i) => group[i] === g).length)
  const groupCohortCounts = range(RANK).map((g) => tumors.filter((_, i) => group[i] === g).length)

  const level = (v: number) => clamp(Math.floor(v * LEVELS), 0, LEVELS - 1)
  const signals = SIGNALS.map((_, s) => shown.map((i) => level(tumors[i].signals[s] / 1.1)))
  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

  /** Column x positions, cell width, and active heatmap width at `time`. */
  function columns(time: number) {
    const width = mix(MAP.wide, MAP.narrow, phaseInOut(time, T_BIOLOGY - 0.7, T_BIOLOGY + 0.25))
    const cell = (width - (RANK - 1) * MAP.gap) / SHOWN
    const x = shown.map((i) => {
      const late = (grouped[i] / SHOWN) * 0.85
      const before = typed[i] * cell + (look[i] ? (RANK - 1) * MAP.gap : 0)
      return (
        MAP.left +
        mix(before, grouped[i] * cell + group[i] * MAP.gap, phaseInOut(time, T_SORT + late, T_SORT + late + 1.15))
      )
    })
    return { x, w: cell - Math.min(0.95, cell * 0.16), width, cell }
  }

  /** Which subtype(s) are currently spotlighted in the heatmap & left labels. */
  function activeGroups(time: number): Set<number> | null {
    if (time < T_BIOLOGY + 0.2) return null
    if (time < T_PROLIF) return new Set([METABOLIC, ALVEOLAR])
    if (time < T_HYPOX_BIO) return new Set([PROLIFERATIVE])
    if (time < T_IMMUN_BIO) return new Set([HYPOXIC])
    if (time < T_SURVIVAL) return new Set([IMMUNOGENIC])
    if (time < T_CHEMO) return new Set([HYPOXIC])
    if (time < T_SUMMARY) return new Set([IMMUNOGENIC])
    return new Set([HYPOXIC, IMMUNOGENIC])
  }

  /** Top editorial header shared across all 5 acts. */
  function header(time: number): string {
    const title: Bilingual =
      time < T_BIOLOGY
        ? { en: 'Proteogenomic lung cancer subtypes', ko: '단백유전체 기반 폐암 아형 분류' }
        : time < T_SURVIVAL
          ? { en: 'Five protein-defined subtypes', ko: '단백질로 나눈 다섯 폐암 그룹' }
          : time < T_CHEMO
            ? { en: 'Hypoxic group overall survival', ko: '저산소형 그룹의 생존 분석' }
            : time < T_SUMMARY
              ? { en: 'Immunogenic adjuvant therapy', ko: '면역형 그룹의 보조치료 반응' }
              : { en: 'Five proteogenomic NSCLC subtypes', ko: '단백유전체 기반 폐암 다섯 그룹' }
    return (
      label(14, 20, title, { color: COLOR.ink, role: 'head' }) +
      label(466, 20, { en: 'n = 229 Korean NSCLC', ko: '한국인 비소세포폐암 229명' }, {
        anchor: 'end',
        color: COLOR.soft,
        role: 'meta',
      }) +
      line('M14 28H466', COLOR.faint, 0.8, 'opacity="0.7"')
    )
  }

  /** Left 3-layer heatmap + histology ribbon + 5 NMF membership rows. */
  function heatmap(time: number): string {
    const { x, w, width, cell } = columns(time)
    const seen = shown.filter((i) => time >= 0.15 + (1.75 * typed[i]) / SHOWN)
    const swept = LAYERS.map((_, l) => (l === 0 ? SHOWN : (time - T_TAGS - 0.15 - (l - 1) * 1.15) * SHOWN))
    const settle = phaseInOut(time, T_SORT + 1.35, T_SORT + 2.45)
    const y = SIGNALS.map(({ layer }, s) => TOPS[layer] + SIGNAL.row * mix(mixed[s], sorted[s], settle))

    const f = clamp((time - T_FACTORIZE - 0.45) / (T_SORT - 0.8 - T_FACTORIZE)) * (member.length - 1)
    const k = Math.min(member.length - 2, Math.floor(f))
    const started = phaseOut(time, T_FACTORIZE, T_FACTORIZE + 0.5)

    const part = (which: number[]) => {
      const cells = range(LEVELS).map(() => '')
      const shares = range(LEVELS).map(() => '')
      for (const i of which) {
        for (let s = 0; s < SIGNALS.length; s++) {
          if (typed[i] < swept[SIGNALS[s].layer]) cells[signals[s][i]] += box(x[i], y[s], w, SIGNAL.row - 0.7)
        }
        if (started > 0) {
          for (let g = 0; g < RANK; g++) {
            shares[level(mix(member[k][i][g], member[k + 1][i][g], f - k))] += box(
              x[i],
              MEMBER.top + g * MEMBER.row,
              w,
              MEMBER.row - 1.4
            )
          }
        }
      }
      const paint = (paths: string[], color: string) =>
        paths
          .map((d, l) => area(d, color, `opacity="${(0.08 + (0.91 * l) / (LEVELS - 1)).toFixed(2)}"`))
          .join('')
      return paint(cells, COLOR.pink) + fade(started, paint(shares, COLOR.ink))
    }

    const looks = LOOK_COLOR.map((color, l) =>
      area(
        seen
          .filter((i) => look[i] === l)
          .map((i) => box(x[i], LOOK.top, w, LOOK.h))
          .join(''),
        color
      )
    ).join('')

    const sep = fade(started, line(`M${MAP.left} 198.5H${n1(MAP.left + width)}`, COLOR.faint, 0.9))

    // Left vertical pink emphasis bar beside Phosphorylation layer once ~80% highlight activates
    const phosphoAccent = fade(
      phaseOut(time, T_PHOSPHO, T_PHOSPHO + 0.5),
      rbox(MAP.left - 5, TOPS[1], 2.2, LAYERS[1].rows * SIGNAL.row - 0.7, 1, COLOR.pink)
    )

    // Group span ticks above the sorted columns (G1..G5)
    let groupSpans = ''
    const spanOp = phaseOut(time, T_NAMES, T_NAMES + 0.5)
    const active = activeGroups(time)
    if (spanOp > 0) {
      let colOffset = 0
      range(RANK).forEach((g) => {
        const count = groupSizes[g]
        const gx0 = MAP.left + colOffset * cell + g * MAP.gap
        const gx1 = gx0 + count * cell - Math.min(0.95, cell * 0.16)
        const isHi = active ? active.has(g) : false
        groupSpans +=
          line(`M${n1(gx0)} 42.5H${n1(gx1)}`, isHi ? COLOR.pink : COLOR.dim, isHi ? 1.8 : 1) +
          label((gx0 + gx1) / 2, 39.5, `G${g + 1}`, {
            anchor: 'middle',
            color: isHi ? COLOR.pink : COLOR.soft,
            extra: `style="${MONO};font-size:8.5px;font-weight:${isHi ? 700 : 500}"`,
          })
        colOffset += count
      })
    }

    // Dim non-spotlighted columns smoothly during Acts 3-5 (never dim completely so all 5 remain clear)
    const dimBase = active
      ? time >= T_SUMMARY
        ? 0.58
        : 0.42
      : 1
    const dimLevel = mix(1, dimBase, phaseOut(time, T_BIOLOGY + 0.15, T_BIOLOGY + 0.65))
    const body =
      !active || dimLevel >= 0.99
        ? part(seen)
        : fade(dimLevel, part(seen.filter((i) => !active.has(group[i])))) +
          part(seen.filter((i) => active.has(group[i])))

    return looks + sep + phosphoAccent + fade(spanOp, groupSpans) + body
  }

  /** Left-margin layer names, ~80% tag, and 5 subtype names. */
  function names(time: number): string {
    const rowY = (g: number) => MEMBER.top + (g + 0.5) * MEMBER.row + 3.2
    const byGroup = phaseOut(time, T_NAMES, T_NAMES + 0.55)
    const active = activeGroups(time)
    const phosphoTag = phaseOut(time, T_PHOSPHO, T_PHOSPHO + 0.5)

    const layerLabels = LAYERS.map(({ name, rows }, l) => {
      const shown = l ? phaseOut(time, T_TAGS + (l - 1) * 1.15, T_TAGS + (l - 1) * 1.15 + 0.4) : 1
      const midY = TOPS[l] + (rows * SIGNAL.row) / 2
      const isPhospho = l === 1
      return fade(
        shown,
        label(MAP.left - 9, midY + (isPhospho && phosphoTag > 0.1 ? -1.5 : 3.5), name, {
          anchor: 'end',
          color: isPhospho && phosphoTag > 0.2 ? COLOR.ink : COLOR.soft,
          role: 'meta',
          extra: isPhospho && phosphoTag > 0.2 ? 'style="font-weight:600"' : '',
        }) +
          (isPhospho
            ? fade(
                phosphoTag,
                label(MAP.left - 9, midY + 10.5, { en: '~80% signal', ko: '구별 신호 ~80%' }, {
                  anchor: 'end',
                  color: COLOR.pink,
                  extra: 'style="font-size:9px;font-weight:600"',
                })
              )
            : '')
      )
    }).join('')

    const preName = fade(
      phaseOut(time, T_FACTORIZE, T_FACTORIZE + 0.45) * (1 - phaseOut(time, T_NAMES - 0.35, T_NAMES)),
      label(MAP.left - 9, rowY(0), { en: 'NMF factor 1', ko: 'NMF 패턴 1' }, { anchor: 'end', role: 'meta' }) +
        label(MAP.left - 9, rowY(4), { en: 'NMF factor 5', ko: 'NMF 패턴 5' }, { anchor: 'end', role: 'meta' })
    )

    const groupLabels = fade(
      byGroup,
      GROUPS.map((g, k) => {
        const isHi = active ? active.has(k) : false
        const col = !active ? COLOR.ink : isHi ? COLOR.pink : COLOR.soft
        return label(MAP.left - 9, rowY(k), g.name, {
          anchor: 'end',
          color: col,
          extra: `style="font-size:11px;font-weight:${isHi ? 600 : 400}"`,
        })
      }).join('')
    )

    return layerLabels + preName + groupLabels
  }

  /** Histology headers (before sort) and compact bottom legend (histology + intensity + citation). */
  function legends(time: number): string {
    const preSort = 1 - phaseOut(time, T_SORT - 0.35, T_SORT + 0.1)
    const topHist = fade(
      preSort,
      label(MAP.left, LOOK.top - 5, LOOKS[0], { color: COLOR.soft, role: 'meta', extra: 'style="font-weight:600"' }) +
        label(MAP.left + MAP.wide, LOOK.top - 5, LOOKS[1], {
          anchor: 'end',
          color: COLOR.ink,
          role: 'meta',
          extra: 'style="font-weight:600"',
        })
    )

    // Compact bottom-left legend: Adeno / Squamous swatches + pink signal intensity scale
    const botHist = fade(
      phaseOut(time, 0.4, 0.9),
      rbox(14, 281, 7.5, 7.5, 1.8, LOOK_COLOR[0]) +
        label(25, 288.5, LOOKS_SHORT[0], { role: 'meta', color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
        rbox(64, 281, 7.5, 7.5, 1.8, LOOK_COLOR[1]) +
        label(75, 288.5, LOOKS_SHORT[1], { role: 'meta', color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
        label(176, 288.5, { en: 'Signal:', ko: '신호:' }, {
          anchor: 'end',
          color: COLOR.dim,
          extra: 'style="font-size:9.5px"',
        }) +
        range(5)
          .map((i) =>
            rbox(180 + i * 9, 281.5, 7.5, 6.5, 1.5, COLOR.pink, `fill-opacity="${(0.14 + i * 0.21).toFixed(2)}"`)
          )
          .join('') +
        label(228, 288.5, { en: 'High', ko: '높음' }, { color: COLOR.pink, extra: 'style="font-size:9.5px"' })
    )

    const citation = label(466, 289, 'Song et al. (2024), Nat. Commun.', {
      anchor: 'end',
      color: COLOR.dim,
      extra: 'style="font-size:9px"',
    })

    return topHist + botHist + citation
  }

  /** Act 1 right sidebar: cohort measurement scale (>10,000 proteins) & ~80% phosphorylation share. */
  function phosphoSidebar(time: number): string {
    const shown = phaseOut(time, 0.35, 0.9) * (1 - phaseInOut(time, T_FACTORIZE - 0.3, T_FACTORIZE + 0.25))
    if (shown <= 0) return ''
    const x = RIGHT_SIDE.x
    const w = RIGHT_SIDE.w
    const pIn = phaseOut(time, T_PHOSPHO - 0.2, T_PHOSPHO + 0.7)
    const barH = 104
    const phosphoH = barH * 0.8 * pIn
    const otherH = barH * 0.2 * pIn

    return fade(
      shown,
      rbox(x, 38, w, 54, 5, COLOR.faint, `fill-opacity="0.18" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(x + 8, 52, { en: 'Proteome', ko: '측정 규모' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
        label(x + 8, 70, '>10,000', { color: COLOR.ink, extra: `style="${MONO};font-size:13.5px;font-weight:700"` }) +
        label(x + 8, 83, { en: 'proteins', ko: '종 단백질' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
        fade(
          phaseOut(time, T_PHOSPHO - 0.4, T_PHOSPHO + 0.2),
          rbox(x, 100, w, 172, 5, COLOR.faint, `fill-opacity="0.18" stroke="${COLOR.faint}" stroke-width="0.9"`) +
            label(x + 8, 115, { en: 'Separating', ko: '그룹 구별' }, { color: COLOR.ink, extra: 'style="font-size:10px;font-weight:600"' }) +
            label(x + 8, 127, { en: 'signals', ko: '기여 신호' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
            rbox(x + 10, 138, 16, barH, 3, COLOR.faint, 'fill-opacity="0.45"') +
            (otherH > 0.5 ? rbox(x + 10, 138 + barH - otherH, 16, otherH, 2.5, COLOR.soft, 'fill-opacity="0.72"') : '') +
            (phosphoH > 0.5
              ? rbox(x + 10, 138 + barH - otherH - phosphoH, 16, phosphoH, 2.5, 'url(#lungcancer-phospho-grad)')
              : '') +
            fade(
              pIn,
              label(x + 33, 174, '~80%', { color: COLOR.pink, extra: `style="${MONO};font-size:13.5px;font-weight:700"` }) +
                label(x + 33, 187, { en: 'Phospho', ko: '인산화' }, { color: COLOR.ink, extra: 'style="font-size:9.8px;font-weight:600"' }) +
                label(x + 33, 228, '~20%', { color: COLOR.soft, extra: `style="${MONO};font-size:10px;font-weight:600"` }) +
                label(x + 33, 240, { en: 'Prot + Ac', ko: '단백, 아세틸' }, { color: COLOR.dim, extra: 'style="font-size:8.8px"' }) +
                label(x + w / 2, 262, { en: '3 layers', ko: '3층 통합' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9px"' })
            )
        )
    )
  }

  /** Act 2 right sidebar: NMF rank-5 matrix schematic, live iteration counter, and 5-group counts. */
  function nmfSidebar(time: number): string {
    const shown =
      phaseOut(time, T_FACTORIZE, T_FACTORIZE + 0.5) * (1 - phaseInOut(time, T_BIOLOGY - 0.8, T_BIOLOGY - 0.25))
    if (shown <= 0) return ''
    const x = RIGHT_SIDE.x
    const w = RIGHT_SIDE.w
    const progress = clamp((time - T_FACTORIZE - 0.45) / (T_SORT - 0.8 - T_FACTORIZE))
    const iter = Math.round(60 * progress)
    const done = phaseOut(time, T_SORT - 0.7, T_SORT - 0.2)
    const countsIn = phaseOut(time, T_SORT + 0.6, T_SORT + 1.4)
    const maxCount = Math.max(...groupCohortCounts)

    return fade(
      shown,
      rbox(x, 38, w, 114, 5, COLOR.faint, `fill-opacity="0.18" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(x + 8, 53, { en: 'NMF (k = 5)', ko: 'NMF (5개)' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
        // Mini matrix diagram X ≈ W × H
        rbox(x + 8, 63, 22, 32, 2.5, COLOR.pink, `fill-opacity="0.22" stroke="${COLOR.pink}" stroke-opacity="0.65" stroke-width="0.85"`) +
        label(x + 19, 82.5, 'X', { anchor: 'middle', color: COLOR.pink, extra: `style="${MONO};font-size:10px;font-weight:700"` }) +
        label(x + 36, 82, '≈', { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:11px"' }) +
        rbox(x + 43, 63, 12, 32, 2, COLOR.pink, 'fill-opacity="0.78"') +
        label(x + 49, 82.5, 'W', { anchor: 'middle', color: COLOR.bg, extra: `style="${MONO};font-size:8.5px;font-weight:700"` }) +
        rbox(x + 58, 63, 18, 12, 2, COLOR.ink, 'fill-opacity="0.82"') +
        label(x + 67, 72, 'H', { anchor: 'middle', color: COLOR.bg, extra: `style="${MONO};font-size:8.5px;font-weight:700"` }) +
        label(x + 8, 112, { en: `Iter ${iter}/60`, ko: `반복 ${iter}/60` }, { color: COLOR.soft, extra: `style="${MONO};font-size:9.5px"` }) +
        rbox(x + 8, 118, w - 16, 5.5, 2.5, COLOR.faint, 'fill-opacity="0.55"') +
        (progress > 0.01 ? rbox(x + 8, 118, (w - 16) * progress, 5.5, 2.5, COLOR.pink) : '') +
        fade(
          done,
          label(x + 8, 141, { en: '5 clusters', ko: '5그룹 수렴' }, { color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' })
        ) +
        rbox(x, 160, w, 112, 5, COLOR.faint, `fill-opacity="0.18" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(x + 8, 175, { en: 'Cohort split', ko: '그룹별 분포' }, { color: COLOR.ink, extra: 'style="font-size:9.8px;font-weight:600"' }) +
        fade(
          countsIn,
          range(RANK)
            .map((g) => {
              const ry = 186 + g * 16.5
              const bw = (groupCohortCounts[g] / maxCount) * 38 * countsIn
              return (
                label(x + 8, ry + 7.5, `G${g + 1}`, { color: COLOR.soft, extra: `style="${MONO};font-size:8.8px"` }) +
                rbox(x + 25, ry + 1, 38, 7, 2, COLOR.faint, 'fill-opacity="0.45"') +
                rbox(x + 25, ry + 1, bw, 7, 2, g === HYPOXIC || g === IMMUNOGENIC ? COLOR.pink : COLOR.soft) +
                label(x + w - 6, ry + 7.5, String(groupCohortCounts[g]), {
                  anchor: 'end',
                  color: COLOR.dim,
                  extra: `style="${MONO};font-size:8.5px"`,
                })
              )
            })
            .join('')
        )
    )
  }

  /** Act 3 right panel: structured biological profile cards for all 5 subtypes. */
  function biologyPanel(time: number): string {
    const shown =
      phaseInOut(time, T_BIOLOGY - 0.1, T_BIOLOGY + 0.5) * (1 - phaseInOut(time, T_SURVIVAL - 0.45, T_SURVIVAL + 0.1))
    if (shown <= 0) return ''
    const { x, w, top, h } = RIGHT_PANEL
    const active = activeGroups(time)

    const cards: Array<{
      g: number
      detail: Bilingual
      badge: (bx: number, by: number, hi: boolean) => string
    }> = [
      {
        g: METABOLIC,
        detail: { en: 'Mostly adenocarcinoma', ko: '대부분 선암으로 구성' },
        badge: (bx, by, hi) =>
          rbox(bx, by, 44, 6.5, 2.5, LOOK_COLOR[0]) +
          rbox(bx + 39, by, 5, 6.5, 2, LOOK_COLOR[1]) +
          label(bx - 5, by + 6, { en: 'Adeno', ko: '선암' }, { anchor: 'end', color: hi ? COLOR.pink : COLOR.dim, extra: 'style="font-size:8.5px"' }),
      },
      {
        g: ALVEOLAR,
        detail: { en: 'Mostly adenocarcinoma', ko: '대부분 선암으로 구성' },
        badge: (bx, by, hi) =>
          rbox(bx, by, 44, 6.5, 2.5, LOOK_COLOR[0]) +
          rbox(bx + 38, by, 6, 6.5, 2, LOOK_COLOR[1]) +
          label(bx - 5, by + 6, { en: 'Adeno', ko: '선암' }, { anchor: 'end', color: hi ? COLOR.pink : COLOR.dim, extra: 'style="font-size:8.5px"' }),
      },
      {
        g: PROLIFERATIVE,
        detail: { en: 'Dividing, ~3/4 chr. doubling', ko: '활발한 분열, 3/4 염색체 배가' },
        badge: (bx, by, hi) =>
          range(4)
            .map(
              (d) =>
                `<circle cx="${n1(bx + 6 + d * 10)}" cy="${n1(by + 3.2)}" r="3.1" fill="${d < 3 ? (hi ? COLOR.pink : COLOR.ink) : 'none'}" stroke="${d < 3 ? (hi ? COLOR.pink : COLOR.ink) : COLOR.dim}" stroke-width="1.1"/>`
            )
            .join('') +
          label(bx - 3, by + 6.2, '3/4', {
            anchor: 'end',
            color: hi ? COLOR.pink : COLOR.soft,
            extra: `style="${MONO};font-size:8.8px;font-weight:600"`,
          }),
      },
      {
        g: HYPOXIC,
        detail: { en: 'Low O₂, mixed, lymph spread', ko: '저산소, 혼합형, 림프절 전이' },
        badge: (bx, by, hi) =>
          rbox(bx, by, 24, 6.5, 2, LOOK_COLOR[0]) +
          rbox(bx + 25.5, by, 18.5, 6.5, 2, LOOK_COLOR[1]) +
          label(bx - 5, by + 6, { en: 'Mixed', ko: '혼합' }, { anchor: 'end', color: hi ? COLOR.pink : COLOR.dim, extra: 'style="font-size:8.5px"' }),
      },
      {
        g: IMMUNOGENIC,
        detail: { en: 'High immune cell infiltration', ko: '종양 내 면역세포 풍부' },
        badge: (bx, by, hi) =>
          [
            [6, 2],
            [15, 5],
            [24, 1.8],
            [33, 5.2],
            [40, 2.2],
          ]
            .map(
              ([dx, dy]) =>
                `<circle cx="${n1(bx + dx)}" cy="${n1(by + dy)}" r="2.4" fill="${hi ? COLOR.pink : COLOR.soft}"/>`
            )
            .join('') +
          label(bx - 4, by + 6, { en: 'Immune', ko: '면역' }, { anchor: 'end', color: hi ? COLOR.pink : COLOR.dim, extra: 'style="font-size:8.5px"' }),
      },
    ]

    const rows = cards
      .map(({ g, detail, badge }, idx) => {
        const ry = 60 + idx * 41
        const isHi = active ? active.has(g) : false
        const rowIn = phaseOut(time, T_BIOLOGY + 0.08 * idx, T_BIOLOGY + 0.45 + 0.08 * idx)
        return fade(
          rowIn,
          rbox(
            x + 8,
            ry,
            w - 16,
            36,
            4.5,
            isHi ? COLOR.pink : COLOR.faint,
            `fill-opacity="${isHi ? '0.13' : '0.18'}" stroke="${isHi ? COLOR.pink : COLOR.faint}" stroke-opacity="${isHi ? '0.80' : '0.90'}" stroke-width="${isHi ? 1.15 : 0.85}"`
          ) +
            label(x + 15, ry + 14.5, GROUPS[g].name, {
              color: isHi ? COLOR.pink : COLOR.ink,
              extra: 'style="font-size:10.8px;font-weight:600"',
            }) +
            badge(x + w - 56, ry + 7.5, isHi) +
            label(x + 15, ry + 28.5, detail, {
              color: isHi ? COLOR.ink : COLOR.soft,
              extra: 'style="font-size:9.3px"',
            })
        )
      })
      .join('')

    return fade(
      shown,
      rbox(x, top, w, h, 6, COLOR.faint, `fill-opacity="0.13" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(x + 10, top + 16, { en: 'Biological features of 5 groups', ko: '다섯 그룹의 생물학적 특징' }, {
          color: COLOR.ink,
          extra: 'style="font-size:10.8px;font-weight:600"',
        }) +
        rows
    )
  }

  /** Reusable Kaplan-Meier curve drawing helper with step path and shaded gap. */
  function kmPlot(
    bounds: { x0: number; x1: number; y0: number; y1: number },
    topCurve: Point[],
    botCurve: Point[],
    topColor: string,
    botColor: string,
    topLabel: Bilingual,
    botLabel: Bilingual,
    progress: number,
    labelOp: number,
    compact = false
  ): string {
    const until = YEARS * clamp(progress)
    const X = (t: number) => mix(bounds.x0, bounds.x1, t / YEARS)
    const Y = (s: number) => mix(bounds.y1, bounds.y0, s)

    const stepPath = (curve: Point[]) =>
      `M${n1(X(0))} ${n1(Y(1))}` +
      curve
        .filter(([t]) => t > 0 && t <= until)
        .map(([t, s]) => `H${n1(X(t))}V${n1(Y(s))}`)
        .join('') +
      `H${n1(X(until))}`

    // Shaded area between topCurve and botCurve up to `until`
    let shade = ''
    if (until > 0.2) {
      const sampleT = range(25).map((i) => (until * i) / 24)
      const upperPts = sampleT.map((t) => `${n1(X(t))} ${n1(Y(survivalAt(topCurve, t)))}`).join('L')
      const lowerPts = [...sampleT]
        .reverse()
        .map((t) => `${n1(X(t))} ${n1(Y(survivalAt(botCurve, t)))}`)
        .join('L')
      shade = `<path d="M${upperPts}L${lowerPts}Z" fill="url(#lungcancer-gap-grad)"/>`
    }

    const fontSz = compact ? 8.8 : 9.8
    const topMaxRight = Math.max(survivalAt(topCurve, 5.5), survivalAt(topCurve, 7.8), survivalAt(topCurve, YEARS))
    const botMinRight = Math.min(survivalAt(botCurve, 6.5), survivalAt(botCurve, YEARS))
    const topLblY = clamp(Y(topMaxRight) - 5.5, bounds.y0 + 9.5, bounds.y1 - 24)
    const botLblY = clamp(Y(botMinRight) + (compact ? 11.5 : 13), topLblY + 18, bounds.y1 - 3.5)

    return (
      rbox(bounds.x0, bounds.y0, bounds.x1 - bounds.x0, bounds.y1 - bounds.y0, 3, COLOR.faint, 'fill-opacity="0.14"') +
      line(`M${bounds.x0} ${n1(Y(0.5))}H${bounds.x1}`, COLOR.faint, 0.8, 'stroke-dasharray="2 3"') +
      line(`M${bounds.x0} ${bounds.y0}V${bounds.y1}H${bounds.x1}`, COLOR.dim, 0.9) +
      label(bounds.x0 - 4, bounds.y0 + 4, compact ? '1' : '100%', { anchor: 'end', color: COLOR.dim, extra: `style="${MONO};font-size:8.2px"` }) +
      label(bounds.x0 - 4, Y(0.5) + 3, compact ? '.5' : '50%', { anchor: 'end', color: COLOR.dim, extra: `style="${MONO};font-size:8.2px"` }) +
      label(bounds.x0 - 4, bounds.y1 + 2, compact ? '0' : '0%', { anchor: 'end', color: COLOR.dim, extra: `style="${MONO};font-size:8.2px"` }) +
      (!compact
        ? [0, 5, 10]
            .map(
              (yr) =>
                line(`M${n1(X(yr))} ${bounds.y1}V${bounds.y1 + 3}`, COLOR.dim, 0.9) +
                label(X(yr), bounds.y1 + 12, String(yr), { anchor: 'middle', color: COLOR.dim, extra: `style="${MONO};font-size:8.5px"` })
            )
            .join('') +
          label((bounds.x0 + bounds.x1) / 2, bounds.y1 + 24, { en: 'Years after surgery', ko: '수술 후 경과 연수' }, {
            anchor: 'middle',
            color: COLOR.soft,
            extra: 'style="font-size:9.3px"',
          })
        : '') +
      shade +
      (until > 0
        ? line(stepPath(topCurve), topColor, compact ? 1.8 : 2.1) +
          line(stepPath(botCurve), botColor, compact ? 1.9 : 2.2)
        : '') +
      fade(
        labelOp,
        label(bounds.x1 - 2, topLblY, topLabel, {
          anchor: 'end',
          color: topColor === COLOR.pink ? COLOR.pink : COLOR.ink,
          extra: `style="font-size:${fontSz}px;font-weight:600" ${HALO}`,
        }) +
          label(bounds.x1 - 2, botLblY, botLabel, {
            anchor: 'end',
            color: botColor === COLOR.pink ? COLOR.pink : COLOR.soft,
            extra: `style="font-size:${fontSz}px;font-weight:600" ${HALO}`,
          })
      )
    )
  }

  /** Act 4 right panel: Hypoxic group shorter overall survival + external-cohort caveat. */
  function hypoxicSurvivalPanel(time: number): string {
    const shown =
      phaseInOut(time, T_SURVIVAL - 0.1, T_SURVIVAL + 0.45) * (1 - phaseInOut(time, T_CHEMO - 0.45, T_CHEMO + 0.1))
    if (shown <= 0) return ''
    const { x, w, top, h } = RIGHT_PANEL
    const prog = (time - T_SURVIVAL - 0.35) / 2.2
    const lblOp = phaseOut(time, T_SURVIVAL + 2.3, T_SURVIVAL + 2.8)
    const noteOp = phaseOut(time, T_SURVIVAL + 3.0, T_SURVIVAL + 3.6)

    return fade(
      shown,
      rbox(x, top, w, h, 6, COLOR.faint, `fill-opacity="0.13" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(x + 10, top + 17, { en: 'Overall survival', ko: '생존율 비교 (한국인 환자)' }, {
          color: COLOR.ink,
          extra: 'style="font-size:11px;font-weight:600"',
        }) +
        label(x + 10, top + 31, { en: 'Hypoxic: mixed types, lymph spread', ko: '저산소형: 혼합형, 림프절 전이 많음' }, {
          color: COLOR.pink,
          extra: 'style="font-size:9.2px"',
        }) +
        kmPlot(
          { x0: x + 32, x1: x + w - 10, y0: top + 44, y1: top + 158 },
          osCurves[0],
          osCurves[1],
          COLOR.soft,
          COLOR.pink,
          { en: 'Other 4 groups', ko: '나머지 4개 그룹' },
          { en: 'Hypoxic group', ko: '저산소형 그룹' },
          prog,
          lblOp,
          false
        ) +
        fade(
          noteOp,
          rbox(x + 10, top + 194, w - 20, 35, 4, COLOR.faint, `fill-opacity="0.26" stroke="${COLOR.dim}" stroke-opacity="0.45" stroke-width="0.8"`) +
            label(x + 16, top + 208, { en: 'Same group in prior cohorts,', ko: '이전 타 연구에도 같은 그룹 존재,' }, {
              color: COLOR.soft,
              extra: 'style="font-size:9px"',
            }) +
            label(x + 16, top + 221, { en: 'but survival gap not seen there.', ko: '단 생존 기간 차이는 나타나지 않음.' }, {
              color: COLOR.soft,
              extra: 'style="font-size:9px"',
            })
        )
    )
  }

  /** Act 5A right panel: Immunogenic group adjuvant therapy recurrence-free survival. */
  function immunogenicChemoPanel(time: number): string {
    const shown =
      phaseInOut(time, T_CHEMO - 0.1, T_CHEMO + 0.45) * (1 - phaseInOut(time, T_SUMMARY - 0.45, T_SUMMARY + 0.1))
    if (shown <= 0) return ''
    const { x, w, top, h } = RIGHT_PANEL
    const prog = (time - T_CHEMO - 0.35) / 2.2
    const lblOp = phaseOut(time, T_CHEMO + 2.3, T_CHEMO + 2.8)
    const noteOp = phaseOut(time, T_CHEMO + 2.9, T_CHEMO + 3.5)

    return fade(
      shown,
      rbox(x, top, w, h, 6, COLOR.faint, `fill-opacity="0.13" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(x + 10, top + 17, { en: 'Recurrence-free survival', ko: '무재발 생존 비교 (면역형)' }, {
          color: COLOR.ink,
          extra: 'style="font-size:11px;font-weight:600"',
        }) +
        label(x + 10, top + 31, { en: 'Immunogenic: chemo alone or +rad', ko: '수술 후 항암(또는 방사선 병행) 치료' }, {
          color: COLOR.pink,
          extra: 'style="font-size:9.2px"',
        }) +
        kmPlot(
          { x0: x + 32, x1: x + w - 10, y0: top + 44, y1: top + 158 },
          rfsCurves[0],
          rfsCurves[1],
          COLOR.pink,
          COLOR.soft,
          { en: '+Chemo (±rad)', ko: '보조치료 군' },
          { en: 'Surgery alone', ko: '미치료 군' },
          prog,
          lblOp,
          false
        ) +
        fade(
          noteOp,
          rbox(x + 10, top + 194, w - 20, 35, 4, COLOR.faint, `fill-opacity="0.26" stroke="${COLOR.dim}" stroke-opacity="0.45" stroke-width="0.8"`) +
            label(x + 16, top + 208, { en: 'No clear gap in other 4 groups.', ko: '나머지 4개 그룹은 뚜렷한 차이 없음.' }, {
              color: COLOR.ink,
              extra: 'style="font-size:9px"',
            }) +
            label(x + 16, top + 221, { en: 'Retrospective; trials needed first.', ko: '후향적 분석, 전향적 임상 검증 필요.' }, {
              color: COLOR.soft,
              extra: 'style="font-size:9px"',
            })
        )
    )
  }

  /** Act 5B & Infinity still frame: dual clinical synthesis (Hypoxic OS + Immunogenic RFS + caveat). */
  function clinicalSummaryPanel(time: number): string {
    const shown = phaseInOut(time, T_SUMMARY - 0.1, T_SUMMARY + 0.5)
    if (shown <= 0) return ''
    const { x, w } = RIGHT_PANEL
    const prog = phaseOut(time, T_SUMMARY + 0.1, T_SUMMARY + 1.1)
    const lblOp = phaseOut(time, T_SUMMARY + 0.55, T_SUMMARY + 1.2)
    const cavOp = phaseOut(time, T_SUMMARY + 1.0, T_SUMMARY + 1.6)

    const topCard =
      rbox(x, 36, w, 102, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(x + 10, 50, { en: 'Hypoxic: shorter survival', ko: '저산소형: 짧은 생존 기간' }, {
        color: COLOR.pink,
        extra: 'style="font-size:10px;font-weight:600"',
      }) +
      kmPlot(
        { x0: x + 22, x1: x + w - 10, y0: 57, y1: 118 },
        osCurves[0],
        osCurves[1],
        COLOR.soft,
        COLOR.pink,
        { en: 'Other 4', ko: '나머지 4개' },
        { en: 'Hypoxic', ko: '저산소형' },
        prog,
        lblOp,
        true
      ) +
      label(x + 10, 131, { en: 'Korean cohort; not seen externally', ko: '한국인 코호트 결과, 타 코호트는 미관찰' }, {
        color: COLOR.soft,
        extra: 'style="font-size:8.6px"',
      })

    const botCard =
      rbox(x, 144, w, 102, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(x + 10, 158, { en: 'Immunogenic: chemo benefit', ko: '면역형: 보조치료 무재발 연장' }, {
        color: COLOR.pink,
        extra: 'style="font-size:10px;font-weight:600"',
      }) +
      kmPlot(
        { x0: x + 22, x1: x + w - 10, y0: 165, y1: 226 },
        rfsCurves[0],
        rfsCurves[1],
        COLOR.pink,
        COLOR.soft,
        { en: '+Chemo (±rad)', ko: '보조치료 군' },
        { en: 'No chemo', ko: '미치료 군' },
        prog,
        lblOp,
        true
      ) +
      label(x + 10, 239, { en: 'Other 4 groups: no clear benefit', ko: '나머지 4개 그룹은 뚜렷한 차이 없음' }, {
        color: COLOR.soft,
        extra: 'style="font-size:8.6px"',
      })

    const caveat = fade(
      cavOp,
      rbox(x, 252, w, 22, 4.5, COLOR.faint, `fill-opacity="0.24" stroke="${COLOR.dim}" stroke-opacity="0.45" stroke-width="0.8"`) +
        label(x + w / 2, 266.2, { en: 'Retrospective; prospective trials needed', ko: '후향적 분석, 전향적 임상 검증 필요' }, {
          anchor: 'middle',
          color: COLOR.ink,
          extra: 'style="font-size:8.9px;font-weight:500"',
        })
    )

    return fade(shown, topCard + botCard + caveat)
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') +
      header(time) +
      legends(time) +
      names(time) +
      heatmap(time) +
      phosphoSidebar(time) +
      nmfSidebar(time) +
      biologyPanel(time) +
      hypoxicSurvivalPanel(time) +
      immunogenicChemoPanel(time) +
      clinicalSummaryPanel(time),
    caption(time) {
      if (time < T_TAGS) return { en: '229 Korean lung tumors split by microscope appearance', ko: '현미경 모양으로 두 종류로 나눈 한국인 폐암 229명' }
      if (time < T_PHOSPHO) return { en: 'Adding phosphorylation and acetylation protein tags', ko: '단백질 화학 표시인 인산화와 아세틸화 층을 함께 측정' }
      if (time < T_FACTORIZE) return { en: 'Roughly 80% of separating signals are phosphorylation', ko: '그룹을 구별하는 신호의 약 80%는 인산화에서 나옴' }
      if (time < T_SORT) return { en: 'NMF combines all three layers into five shared patterns', ko: '세 층의 단백체 자료를 합쳐 다섯 패턴을 찾는 NMF' }
      if (time < T_BIOLOGY) return { en: 'Five protein subtypes that cut across microscope types', ko: '현미경 분류와 그대로 겹치지 않는 다섯 단백질 그룹' }
      if (time < T_PROLIF) return { en: 'Metabolic and alveolar-like are mostly adenocarcinoma', ko: '대사형과 폐포 유사형은 대부분 선암으로 구성됨' }
      if (time < T_HYPOX_BIO) return { en: 'Proliferative group: ~3 in 4 show chromosome doubling', ko: '증식형은 4개 중 3개꼴로 염색체 배가 흔적이 나타남' }
      if (time < T_SURVIVAL) return { en: 'Hypoxic has lymph spread; immunogenic is immune-rich', ko: '저산소형은 림프절 전이, 면역형은 면역세포가 풍부함' }
      if (time < T_CHEMO) return { en: 'Hypoxic group: shorter survival in Korean patients', ko: '저산소형은 한국인 환자에서 다른 그룹보다 생존이 짧음' }
      if (time < T_SUMMARY) return { en: 'Immunogenic group: longer relapse-free time after chemo', ko: '면역형은 수술 후 보조 항암치료 시 무재발 기간 연장' }
      return { en: 'Retrospective findings; prospective trials needed first', ko: '후향적 분석 결과로 치료 적용 전 전향적 검증이 필요' }
    },
  }
}
