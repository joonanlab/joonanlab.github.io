/**
 * USP15 dosage in human brain organoids, after Park et al. (2026), Molecules and Cells.
 *
 * One stem cell line is edited so that neither, one or both copies of USP15 carry the variant
 * (WT, Het, Hom). The three lines grow into organoids. On day 107 single cells are read, first
 * sorted by type and then placed by pseudotime on the path from progenitors to corticothalamic
 * projection neurons (CThPN). Last come the synaptic puncta along dendrites on day 100.
 *
 * Kept to the paper: organoid area (Fig. 1B), share of progenitors and of cycling progenitors
 * (Fig. 2F), the shape of the pseudotime density of lineage 3 (Fig. 3F; Het later and Hom
 * earlier than WT) and puncta per length of dendrite (Fig. 1G). SYN1 puncta did not differ
 * significantly, so all three rows have the same number. The immunoblot shows less USP15 in Het
 * and none in Hom (Supplementary Fig. 2B); half is an assumed value for Het. Single cells,
 * their places and the puncta are simulated.
 */
import {
  COLOR, area, arrow, box, dots, label, line, mix, n1, normal, phase, phaseInOut, phaseOut, placeMotif, range, shuffle,
  type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_ORGANOID_3D, MOTIF_SYNAPSE_ACTIVE } from './motifs/organoid'

const DEFS = MOTIF_ORGANOID_3D + MOTIF_SYNAPSE_ACTIVE

interface Line {
  name: Bilingual
  /** Copies of USP15 with the variant. */
  altered: number
  protein: number
  /** Cross-sectional area of an organoid on day 100, in mm². */
  size: number
  /** Out of 100 cells. Cycling cells are among the progenitors. */
  progenitors: number
  cycling: number
  /** Cells in pseudotime bins two units wide, in percent. */
  density: number[]
  /** Puncta along 200 µm of dendrite; `paired` have SYN1 and PSD95 in one place. */
  psd95: number
  paired: number
}

const LINES: Line[] = [
  {
    name: { en: 'None altered (WT)', ko: '변이 없음 (WT)' }, altered: 0, protein: 8, size: 5.9, progenitors: 47, cycling: 8,
    density: [7.5, 6, 6.2, 16.6, 8.3, 4.3, 5.5, 6.7, 10.4, 9.4, 12.1, 7], psd95: 34, paired: 5,
  },
  {
    name: { en: 'One altered (Het)', ko: '한 벌에 변이 (Het)' }, altered: 1, protein: 4, size: 5, progenitors: 29, cycling: 2,
    density: [2.8, 0.9, 5.1, 7.3, 2.6, 3.3, 3.5, 4.6, 10.2, 13.3, 29.8, 16.6], psd95: 20, paired: 3,
  },
  {
    name: { en: 'Both altered (Hom)', ko: '두 벌에 변이 (Hom)' }, altered: 2, protein: 0, size: 6.9, progenitors: 57, cycling: 2,
    density: [3.1, 0.4, 18.7, 28.1, 7.5, 6.2, 3.9, 5.8, 8.9, 8.3, 6.4, 2.6], psd95: 23, paired: 3,
  },
]
const CELLS = 100
const PROTEIN = 8
const SYN1 = 52
/** Cells of each row that are shown on the path. */
const ON_PATH = 60
/** Pseudotime at which intermediate progenitors give way to young neurons. */
const NEURON = 13.5
const DAYS = 107

const ROW = { top: 32, pitch: 82 }
/** Organoids grow in the middle and move aside when their cells are read. */
const DISH = { grow: 302, x: 174, y: 40, r: 30 }
const GRID = { x: 238, y: 18, step: 11.6, rows: 5 }
const PATH = { x: 134, unit: 14, bin: 7, up: 5.7, low: 60, high: 38 }
const DENDRITE = { x: 134, w: 336, y: 66 }
const LEGEND = 292

/** Start times in seconds. */
const EDIT = 0.9
const LOSE = 2.1
const GROW = 3.6
const GROWN = 8.4
const ASIDE = 8.6
const READ = 9.4
const ALIGN = 14
const MEDIAN = 16
const SYNAPSE = 19.6
const PAIR = 23
const END = 26

type Point = [number, number]

const dishX = (time: number) => mix(DISH.grow, DISH.x, phase(time, ASIDE, READ))

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

/** PSD95 alone, and SYN1 with PSD95 in one place. */
const ring = (x: number, y: number, color: string, r = 2.7) =>
  `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" fill="${COLOR.bg}" stroke="${color}" stroke-width="1.3"/>`
const both = (x: number, y: number, color: string, scale = 1) => ring(x, y, color, 5 * scale) + dots([[x, y]], 2.6 * scale, color)

export function create(random: Random): Scene {
  const rows = LINES.map((group, g) => {
    const top = ROW.top + ROW.pitch * g
    const radius = DISH.r * Math.sqrt(group.size / LINES[0].size)

    // Places in the organoid, from the middle outwards. Progenitors surround three rosettes.
    const turn = 2 * Math.PI * random()
    const places = range(CELLS).map((i): Point => {
      const [r, a] = [Math.sqrt((i + 0.5) / CELLS), turn + 2.39996 * i]
      return [r * Math.cos(a), r * Math.sin(a)]
    })
    const rosettes = range(3).map((i): Point => [0.52 * Math.cos(turn + 2.0944 * i), 0.52 * Math.sin(turn + 2.0944 * i)])
    const depth = places.map(([x, y]) => Math.min(...rosettes.map((c) => Math.hypot(x - c[0], y - c[1]))))
    const inner = range(CELLS).sort((a, b) => depth[a] - depth[b])
    const early = shuffle(inner.slice(0, group.progenitors), random)
    const late = shuffle(inner.slice(group.progenitors), random)

    // Pseudotime at evenly spaced ranks of the density, so that each run has the same shape.
    const total = group.density.reduce((a, b) => a + b, 0)
    const pseudotime = range(ON_PATH).map((i) => {
      let left = ((i + 0.2 + 0.6 * random()) / ON_PATH) * total
      let bin = 0
      while (left > group.density[bin]) left -= group.density[bin++]
      return 2 * (bin + left / group.density[bin])
    })
    const height = new Map<number, number>()
    const spots = pseudotime.map((t): Point => {
      const bin = Math.floor((t * PATH.unit) / PATH.bin)
      const level = height.get(bin) ?? 0
      height.set(bin, level + 1)
      return [PATH.x + PATH.bin * (bin + 0.5), -PATH.up * (level + 0.5)]
    })
    const young = pseudotime.filter((t) => t < NEURON).length

    // Cells in the order of the grid: cycling progenitors, other progenitors, neurons.
    const cells = [...early, ...late].map((place, i) => {
      const neuron = i >= group.progenitors
      const k = neuron ? i - group.progenitors + young : i
      const spot = (neuron ? k < ON_PATH : k < young) ? spots[k] : null
      // Neurons in excess of the 43 seen in Hom arise after day 60, when the lines start to differ.
      const rank = i - group.progenitors
      return {
        place: places[place],
        born: place / CELLS,
        neuron,
        turns: neuron ? (rank < 43 ? mix(0.3, 0.58, random()) : mix(0.6, 0.95, random())) : Infinity,
        cycling: i < group.cycling,
        grid: [GRID.x + GRID.step * Math.floor(i / GRID.rows), top + GRID.y + GRID.step * (i % GRID.rows)] as Point,
        spot,
        wait: random(),
      }
    })

    // Puncta. PSD95 lies on the dendrite. Most SYN1 lies away from PSD95 and a few in the same place.
    const gap = DENDRITE.w / group.psd95
    const post = range(group.psd95).map((i) => DENDRITE.x + gap * (i + 0.3 + 0.4 * random()))
    const pairs = range(group.paired).map((i) => post[Math.floor(((i + 0.25 + 0.5 * random()) / group.paired) * group.psd95)])
    const free = SYN1 - group.paired
    const pre = range(free).map((i): Point => [
      DENDRITE.x + (DENDRITE.w / free) * (i + 0.5) + 0.8 * Math.max(-1.5, Math.min(1.5, normal(random))),
      -(i % 2 ? 14 : 9.5) - 1.5 * random(),
    ])

    return { ...group, top, radius, cells, median: (pseudotime[ON_PATH / 2 - 1] + pseudotime[ON_PATH / 2]) / 2, post, pairs, pre }
  })
  type Row = (typeof rows)[number]
  const medianX = (row: Row) => PATH.x + PATH.unit * row.median

  /** The two copies of USP15 and the protein made from them. */
  function gene(row: Row, time: number): string {
    const y = row.top
    const edit = phase(time, EDIT, EDIT + 0.7)
    const copies = [0, 1].map((copy) => {
      const altered = copy >= 2 - row.altered
      const top = y + 24 + 10 * copy
      return (
        area(box(8, top, 50, 6), COLOR.soft, `opacity="${n1(altered ? 1 - 0.6 * edit : 1)}"`) +
        (altered ? fade(edit, area(box(8, top - 1.5 - 14 * (1 - edit), 7, 9), COLOR.pink)) : '')
      )
    })
    const protein = range(PROTEIN).map((i) => {
      const left = i < row.protein ? 1 : 1 - phase(time, LOSE + 0.1 * (PROTEIN - i), LOSE + 0.1 * (PROTEIN - i) + 0.4)
      return left > 0 ? `<circle cx="${n1(11 + 6.3 * i)}" cy="${y + 54}" r="${n1(2.4 * left)}" fill="${COLOR.ink}"/>` : ''
    })
    return (
      fade(edit, label(8, y + 14, row.name, { color: COLOR.ink, role: 'head' })) +
      copies.join('') +
      protein.join('') +
      label(66, y + 36, { en: 'gene', ko: '유전자' }, { role: 'meta' }) +
      label(66, y + 58, { en: 'protein', ko: '단백질' }, { role: 'meta' })
    )
  }

  /** Cells of one row, from the stem cells to their place on the path. */
  function cells(row: Row, time: number): string {
    const grown = phaseInOut(time, GROW, GROWN)
    const lift = phaseInOut(time, SYNAPSE - 0.6, SYNAPSE + 0.2)
    const base = row.top + mix(PATH.low, PATH.high, lift)
    const [x0, y0] = [dishX(time), row.top + DISH.y]
    const count = mix(0.1, 1.02, grown)
    const groups: Record<string, Point[]> = {}
    let rings = ''
    let lone = ''
    row.cells.forEach((cell) => {
      const out = phaseInOut(time, READ + 1.4 * cell.wait, READ + 1.4 * cell.wait + 1)
      const along = phaseInOut(time, ALIGN + 0.7 * cell.wait, ALIGN + 0.7 * cell.wait + 1.1)
      const born = phase(count, cell.born, cell.born + 0.07)
      if (born <= 0) return
      // A new cell starts next to an older one and moves outwards.
      const reach = row.radius * mix(0.75, 1, born)
      const start: Point = [x0 + cell.place[0] * reach, y0 + cell.place[1] * reach]
      let x = mix(start[0], cell.grid[0], out)
      let y = mix(start[1], cell.grid[1], out)
      if (cell.spot) {
        x = mix(x, cell.spot[0], along)
        y = mix(y, base + cell.spot[1], along)
      }
      const color = grown < 0.12 ? COLOR.soft : grown < cell.turns ? COLOR.pink : COLOR.ink
      const r = out <= 0 ? mix(2.2, 2.4, grown) * mix(0.4, 1, born) : mix(mix(2.4, 3.9, out), 2.5, along)
      if (cell.spot) {
        const key = `${color} ${n1(r)}`
        ;(groups[key] ??= []).push([x, y])
      } else lone += fade(1 - along, dots([[x, y]], r, color))
      if (cell.cycling) rings += fade(out * (1 - along), `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r + 0.6)}" fill="none" stroke="${COLOR.ink}" stroke-width="1.5"/>`)
    })
    const dish = phaseOut(time, GROW, GROW + 1) * (1 - phaseOut(time, ALIGN - 0.4, ALIGN + 0.2))
    const rad = row.radius * Math.sqrt(Math.min(1, count))
    const outline =
      placeMotif('m-organoid-3d', x0, y0, (rad * 2.25) / 790, { opacity: 0.28 }) +
      `<circle cx="${n1(x0)}" cy="${y0}" r="${n1(rad + 4.5)}" fill="none" stroke="${COLOR.dim}" stroke-width="0.9" stroke-dasharray="2.5 2.5" stroke-opacity="0.7"/>`
    const packed = Object.entries(groups).map(([key, points]) => {
      const [color, r] = key.split(' ')
      return dots(points, Number(r), color)
    })
    return fade(dish, outline) + fade(1 - 0.5 * lift, packed.join('')) + lone + rings
  }

  /** The line under the cells, the median, and how far it lies from the median of WT. */
  function path(row: Row, time: number): string {
    const lift = phaseInOut(time, SYNAPSE - 0.6, SYNAPSE + 0.2)
    const base = row.top + mix(PATH.low, PATH.high, lift)
    const [own, normalX] = [medianX(row), medianX(rows[0])]
    const shown = phaseOut(time, MEDIAN, MEDIAN + 0.5)
    const moved = phaseInOut(time, MEDIAN + 0.7, MEDIAN + 1.7)
    const x = mix(normalX, own, moved)
    return (
      fade(phaseOut(time, ALIGN, ALIGN + 0.6), line(`M${PATH.x} ${n1(base + 1)}H${DENDRITE.x + DENDRITE.w}`, COLOR.dim, 1)) +
      fade(
        shown,
        (row === rows[0] ? '' : line(`M${n1(normalX)} ${n1(base - 34)}V${n1(base + 6)}`, COLOR.soft, 1.2, 'stroke-dasharray="2 3"')) +
          line(`M${n1(x)} ${n1(base - 34)}V${n1(base + 6)}`, COLOR.bg, 5) +
          line(`M${n1(x)} ${n1(base - 34)}V${n1(base + 6)}`, COLOR.ink, 2)
      ) +
      (row === rows[0] ? '' : fade(phaseOut(time, MEDIAN + 1.5, MEDIAN + 1.9) * (1 - lift), line(arrow([normalX, base + 11], [own, base + 11], 5), COLOR.ink, 1.4)))
    )
  }

  /** A dendrite with dendritic spine protrusions and synaptic puncta. */
  function dendrite(row: Row, time: number): string {
    const shown = phaseOut(time, SYNAPSE, SYNAPSE + 0.5)
    if (shown <= 0) return ''
    const y = row.top + DENDRITE.y
    const front = DENDRITE.x + (DENDRITE.w + 10) * phaseInOut(time, SYNAPSE + 0.3, SYNAPSE + 2.8)
    const lit = phaseOut(time, PAIR, PAIR + 0.7)
    const pulse = Math.sin(Math.PI * phase(time, PAIR, PAIR + 1.2))
    const visPost = row.post.filter((x) => x < front)
    const spines = visPost.map((x) => `M${n1(x)} ${n1(y - 2)}v-4.5`).join('')
    return fade(
      shown,
      line(`M${DENDRITE.x} ${y}H${DENDRITE.x + DENDRITE.w}`, COLOR.faint, 6.5) +
        line(spines, COLOR.dim, 1.4) +
        visPost.filter((x) => !row.pairs.includes(x)).map((x) => ring(x, y - 5.5, COLOR.soft)).join('') +
        dots(row.pre.filter(([x]) => x < front).map(([x, up]): Point => [x, y + up - 2]), 1.7, COLOR.ink) +
        row.pairs
          .filter((x) => x < front)
          .map((x) => both(x, y - 5.5, COLOR.ink) + fade(lit, both(x, y - 5.5, COLOR.pink, 1 + 0.35 * pulse)))
          .join('')
    )
  }

  const between = (time: number, from: number, to: number) => phaseOut(time, from, from + 0.4) * (1 - phaseOut(time, to - 0.4, to))

  /** Titles above and keys below the rows. */
  function words(time: number): string {
    const day = Math.round(DAYS * phaseInOut(time, GROW, GROWN))
    const middle = { anchor: 'middle' } as const
    const cell = { en: 'One dot is one cell', ko: '점 하나가 세포 하나' }
    return (
      label(8, 18, 'USP15', { color: COLOR.ink, role: 'head' }) +
      fade(1 - phase(time, GROW - 0.4, GROW), label(DISH.grow, 18, { en: 'Stem cells', ko: '줄기세포' }, { ...middle, role: 'head' })) +
      fade(between(time, GROW, ALIGN), label(dishX(time), 18, { en: `Day ${day}`, ko: `배양 ${day}일째` }, { ...middle, color: COLOR.ink, role: 'head' })) +
      fade(between(time, GROW, ALIGN), label(470, 18, cell, { anchor: 'end', role: 'meta' })) +
      fade(
        between(time, READ, ALIGN),
        dots([[138, LEGEND - 4]], 3.9, COLOR.pink) +
          label(147, LEGEND, { en: 'Progenitor', ko: '전구세포' }, { role: 'meta' }) +
          dots([[234, LEGEND - 4]], 3.9, COLOR.pink) +
          `<circle cx="234" cy="${LEGEND - 4}" r="4.5" fill="none" stroke="${COLOR.ink}" stroke-width="1.5"/>` +
          label(244, LEGEND, { en: 'Dividing progenitor', ko: '분열하는 전구세포' }, { role: 'meta' }) +
          dots([[388, LEGEND - 4]], 3.9, COLOR.ink) +
          label(397, LEGEND, { en: 'Neuron', ko: '신경세포' }, { role: 'meta' })
      ) +
      fade(
        phaseOut(time, ALIGN, ALIGN + 0.5),
        label(PATH.x, 18, { en: 'Progenitor', ko: '전구세포' }, { color: COLOR.pink, role: 'head' }) +
          line(arrow([212, 14], [352, 14], 6), COLOR.soft, 1.2) +
          label(470, 18, { en: 'Neuron (CThPN)', ko: '신경세포 (CThPN)' }, { anchor: 'end', color: COLOR.ink, role: 'head' })
      ) +
      fade(between(time, ALIGN, SYNAPSE), label(8, LEGEND, cell, { role: 'meta' })) +
      fade(
        between(time, MEDIAN, SYNAPSE),
        line(`M184 ${LEGEND - 10}v12`, COLOR.ink, 2) +
          label(192, LEGEND, { en: 'Middle cell', ko: '한가운데 세포' }, { role: 'meta' }) +
          line(`M310 ${LEGEND - 10}v12`, COLOR.soft, 1.2, 'stroke-dasharray="2 3"') +
          label(318, LEGEND, { en: 'Middle cell of WT', ko: 'WT의 한가운데 세포' }, { role: 'meta' })
      ) +
      fade(
        phaseOut(time, SYNAPSE, SYNAPSE + 0.5),
        label(8, LEGEND, { en: 'Synapse proteins', ko: '시냅스 단백질' }, { role: 'meta' }) +
          dots([[138, LEGEND - 4]], 2.4, COLOR.ink) +
          label(146, LEGEND, 'SYN1', { role: 'meta' }) +
          ring(209, LEGEND - 4, COLOR.soft) +
          label(219, LEGEND, 'PSD95', { role: 'meta' })
      ) +
      fade(
        phaseOut(time, PAIR, PAIR + 0.5),
        placeMotif('m-synapse-active', 302, LEGEND - 5, 0.125, { color: COLOR.pink }) +
          label(316, LEGEND, { en: 'Both in one place', ko: '두 단백질이 만난 곳' }, { color: COLOR.pink, role: 'meta' })
      )
    )
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') + words(time) + rows.map((row) => gene(row, time) + cells(row, time) + path(row, time) + dendrite(row, time)).join(''),
    caption(time) {
      if (time < GROW) return { en: 'One stem cell line, edited only in USP15', ko: '같은 줄기세포에서 USP15만 바꾼 세 세포주' }
      if (time < READ) return { en: 'Brain organoids grown from the three lines', ko: '세 세포주에서 자란 뇌 오가노이드' }
      if (time < ALIGN) return { en: 'Fewer progenitors in Het, fewer dividing ones in Het and Hom', ko: 'Het에서 줄어든 전구세포, Het와 Hom에서 줄어든 분열하는 전구세포' }
      if (time < SYNAPSE) return { en: 'On the path to neurons: Het further along, Hom less far', ko: '신경세포로 가는 경로에서 WT보다 뒤쪽인 Het와 앞쪽인 Hom' }
      return { en: 'Fewer places where synapse proteins meet, in both Het and Hom', ko: '시냅스 단백질이 서로 만난 곳이 줄어든 Het와 Hom' }
    },
  }
}
