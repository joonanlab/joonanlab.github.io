/**
 * Multi-omics, after the NMF subtyping of Song et al. (2024), Nature Communications.
 *
 * Three synthetic protein layers of the same tumors are stacked and factorized together
 * with the Brunet updates (Kullback-Leibler NMF) at rank five. The membership rows show
 * the factor during the iterations; tumors are then sorted by their strongest component.
 */
import { COLOR, area, box, clamp, label, line, mix, normal, phase, range, shuffle, type Random, type Scene } from './core'

const TUMORS = 32
const RANK = 5
const PER_LAYER = 9
const LAYERS = ['Proteome', 'Phosphoproteome', 'Acetylproteome']
const STOPS = [0, 2, 5, 9, 15, 25, 45, 80, 120] // iterations that are drawn

const LEFT = 14
const COLUMN = 452 / TUMORS
const ROW = 5.9
const TOPS = [20, 94, 168]
const MEMBER = { top: 240, row: 7.6 }
const SHADES = ['#1a191b', '#33212a', '#5b2a3a', '#8d3349', '#c4435d', '#ff5a78', '#ffb3c0']

type Matrix = number[][]

/** Plain loops: this runs in the browser while other figures are moving. */
function factorize(data: Matrix, random: Random) {
  const W = data.map(() => range(RANK).map(() => 0.2 + random()))
  const H = range(RANK).map(() => range(TUMORS).map(() => 0.2 + random()))
  const R = data.map((row) => [...row])
  const kept: Matrix[] = []

  const share = (): Matrix => {
    const weight = range(RANK).map((k) => W.reduce((s, row) => s + row[k], 0))
    const total = range(TUMORS).map((j) => H.reduce((s, row, k) => s + row[j] * weight[k], 0))
    return H.map((row, k) => row.map((v, j) => (v * weight[k]) / total[j]))
  }
  /** R = data / (W H) */
  const ratio = () => {
    for (let i = 0; i < data.length; i++)
      for (let j = 0; j < TUMORS; j++) {
        let fit = 1e-9
        for (let k = 0; k < RANK; k++) fit += W[i][k] * H[k][j]
        R[i][j] = data[i][j] / fit
      }
  }

  for (let step = 0; step <= STOPS[STOPS.length - 1]; step++) {
    if (STOPS.includes(step)) kept.push(share())
    ratio()
    for (let k = 0; k < RANK; k++) {
      let total = 0
      for (let i = 0; i < data.length; i++) total += W[i][k]
      for (let j = 0; j < TUMORS; j++) {
        let s = 0
        for (let i = 0; i < data.length; i++) s += W[i][k] * R[i][j]
        H[k][j] *= s / total
      }
    }
    ratio()
    for (let k = 0; k < RANK; k++) {
      let total = 0
      for (let j = 0; j < TUMORS; j++) total += H[k][j]
      for (let i = 0; i < data.length; i++) {
        let s = 0
        for (let j = 0; j < TUMORS; j++) s += H[k][j] * R[i][j]
        W[i][k] *= s / total
      }
    }
  }
  return { W, kept }
}

const strongest = (v: number[]) => v.indexOf(Math.max(...v))

function simulate(random: Random) {
  const truth = shuffle(range(TUMORS).map((j) => j % RANK), random)
  const programs = LAYERS.flatMap(() => shuffle(range(PER_LAYER).map((i) => i % RANK), random))
  const data = programs.map((program) =>
    truth.map((subtype) => Math.max(0.02, (subtype === program ? 1 : 0.22) + 0.2 * normal(random)))
  )
  const { W, kept } = factorize(data, random)
  const member = kept[kept.length - 1]
  const subtype = range(TUMORS).map((j) => strongest(member.map((row) => row[j])))
  const sizes = range(RANK).map((k) => subtype.filter((s) => s === k).length)
  return { data, W, kept, member, subtype, sizes }
}

export function create(random: Random): Scene {
  let result = simulate(random)
  // Another start when the factorization stops at a solution that merges subtypes.
  while (Math.min(...result.sizes) < 4) result = simulate(random)
  const { data, W, kept, member, subtype, sizes } = result

  const order = range(TUMORS).sort((a, b) => subtype[a] - subtype[b] || member[subtype[b]][b] - member[subtype[a]][a])
  const column = range(TUMORS).map((j) => order.indexOf(j))
  // Rows move within their own layer.
  const row = LAYERS.flatMap((_, layer) => {
    const own = range(PER_LAYER).map((i) => layer * PER_LAYER + i)
    const sorted = [...own].sort((a, b) => strongest(W[a]) - strongest(W[b]) || a - b)
    return own.map((i) => sorted.indexOf(i))
  })
  const shade = data.map((line) => line.map((v) => clamp(Math.floor((v / 1.35) * SHADES.length), 0, SHADES.length - 1)))
  const edges = sizes.slice(0, -1).map((_, k) => sizes.slice(0, k + 1).reduce((a, b) => a + b, 0))

  const SORT = 5.2
  const names =
    LAYERS.map((name, i) => label(LEFT, TOPS[i] - 6, name)).join('') +
    label(LEFT, MEMBER.top - 6, { en: 'NMF membership', ko: 'NMF membership' })

  return {
    seconds: 9.4,
    draw(time) {
      const x = range(TUMORS).map((j) => {
        const late = (column[j] / TUMORS) * 0.7
        return LEFT + COLUMN * mix(j, column[j], phase(time, SORT + late, SORT + late + 1.1))
      })
      const settle = phase(time, SORT + 2, SORT + 3)

      const paths = SHADES.map(() => '')
      shade.forEach((line, i) => {
        const layer = Math.floor(i / PER_LAYER)
        const y = TOPS[layer] + ROW * mix(i % PER_LAYER, row[i], settle)
        line.forEach((s, j) => (paths[s] += box(x[j], y, COLUMN - 1, ROW - 0.8)))
      })
      let out = names + paths.map((d, s) => area(d, SHADES[s])).join('')

      const f = clamp((time - 1.4) / 3.4) * (kept.length - 1)
      const i = Math.min(kept.length - 2, Math.floor(f))
      const levels = range(9).map(() => '')
      const shown = phase(time, 1, 1.5)
      for (let k = 0; k < RANK; k++)
        for (let j = 0; j < TUMORS; j++) {
          const v = mix(kept[i][k][j], kept[i + 1][k][j], f - i)
          levels[Math.min(8, Math.floor(v * 9))] += box(x[j], MEMBER.top + k * MEMBER.row, COLUMN - 1, MEMBER.row - 0.8)
        }
      out += levels.map((d, l) => area(d, COLOR.ink, `opacity="${((0.06 + 0.117 * l) * shown).toFixed(2)}"`)).join('')

      const named = phase(time, SORT + 3, SORT + 3.6)
      if (named) {
        const blocks = [...TOPS.map((top) => [top, PER_LAYER * ROW]), [MEMBER.top, RANK * MEMBER.row]]
        const cuts = edges
          .flatMap((e) => blocks.map(([top, h]) => `M${(LEFT + e * COLUMN - 0.5).toFixed(1)} ${top}v${h.toFixed(1)}`))
          .join('')
        out += line(cuts, COLOR.bg, 3, `opacity="${named}"`)
        out += sizes
          .map((size, k) => {
            const start = k ? edges[k - 1] : 0
            return label(LEFT + (start + size / 2) * COLUMN, 294, `S${k + 1}`, { anchor: 'middle', color: COLOR.ink, extra: `opacity="${named}"` })
          })
          .join('')
      }
      return out
    },
    caption(time) {
      if (time < 1.4)
        return { en: `Three protein layers of ${TUMORS} tumors`, ko: `종양 ${TUMORS}개에서 측정한 단백질의 세 가지 층` }
      if (time < SORT) return { en: 'Joint factorization of the three layers (NMF)', ko: '세 층을 함께 분해하는 NMF' }
      return { en: 'Tumors sorted into five subtypes (S1–S5)', ko: '다섯 가지 subtype으로 나뉜 종양 (S1–S5)' }
    },
  }
}
