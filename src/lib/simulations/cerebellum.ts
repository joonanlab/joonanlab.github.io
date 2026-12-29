/**
 * Gene expression in the mouse cerebellum after auditory fear conditioning, after Ji et al.
 * (2026), Communications Biology.
 *
 * Mice in three conditions, as in Fig. 1a: home cage, after conditioning (a tone that ends
 * together with a short stimulus, five times) and after tone retrieval (the tone alone, 24 hours
 * later, in another chamber). A coronal section of each condition is covered with measuring
 * spots. The counts of Fos and Npas4 per spot are Poisson draws, and only the deep cerebellar
 * nuclei (DCN) differ between the conditions, by the log2 fold changes of the paper (Fig. 2a,
 * Supplementary Data 2a). The bars under the sections are means of the simulated spots.
 *
 * The bars of the in situ hybridization (Fig. 3c, 3e, 5f) are simulated mice, scaled so that each
 * group has the mean and the standard error of the paper. The numbers of changed genes per cell
 * type follow Fig. 4b and 5c. Grm5 per Inh-Kit cell is drawn as either present or almost absent,
 * as in the violin plot of Fig. 5d. The outline of the section and the map of cells are sketches.
 */
import {
  COLOR, HALO, area, box, clamp, dots, label, line, mean, mix, n1, normal, phase, phaseInOut, phaseOut, placeMotif, range,
  shuffle, type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_MOUSE_SIDE } from './motifs/common'
import { MOTIF_CEREBELLUM_DORSAL, MOTIF_FEAR_CHAMBER } from './motifs/brain'

const DEFS = MOTIF_FEAR_CHAMBER + MOTIF_MOUSE_SIDE + MOTIF_CEREBELLUM_DORSAL

type Point = [number, number]
type Region = 'molecular' | 'granular' | 'white' | 'dcn' | 'medulla'

const CONDITIONS: Bilingual[] = [
  { en: 'Home cage', ko: '대조군' },
  { en: 'After learning', ko: '학습 뒤' },
  { en: 'After recall', ko: '회상 뒤' },
]
const SHORT: Bilingual[] = [
  { en: 'Home', ko: '대조군' },
  { en: 'Learning', ko: '학습 뒤' },
  { en: 'Recall', ko: '회상 뒤' },
]
const COLUMN = [82, 240, 398]

/** Mean count per spot in the home cage and log2 fold change in the DCN after learning and recall. */
const GENES = [
  { name: 'Fos', base: 0.12, change: [0, 3.35, 2.91] },
  { name: 'Npas4', base: 0.05, change: [0, 3.88, 0.01] },
]

/** Fos in the DCN by in situ hybridization, relative to the home cage: mean and standard error. */
const TONE: Bilingual = { en: 'Tone', ko: '소리' }
const STIMULUS: Bilingual = { en: 'Stimulus', ko: '자극' }
const SAME_ROOM: Bilingual = { en: 'Same room', ko: '학습한 방' }
const CONTROLS = [
  {
    title: { en: 'Day of learning', ko: '학습한 날' },
    mice: 8,
    groups: [[1, 0.1], [1.43, 0.2], [1.28, 0.09], [1.95, 0.16]],
    rows: [{ name: TONE, on: [0, 0, 1, 1] }, { name: STIMULUS, on: [0, 1, 0, 1] }],
  },
  {
    title: { en: 'Next day', ko: '다음 날' },
    mice: 5,
    groups: [[1, 0.07], [1.02, 0.14], [1.07, 0.1], [1.59, 0.16]],
    rows: [{ name: TONE, on: [0, 0, 0, 1] }, { name: SAME_ROOM, on: [0, 1, 0, 0] }],
  },
]

/** Cell types of the DCN: place on the map, number of dots and number of changed genes. */
const TYPES = [
  { name: 'Oligodendrocyte', blobs: [[226, 176, 30, 44, 0.35]], n: 190, genes: 2106 },
  { name: 'Inh-DCN', blobs: [], n: 0, genes: 944 },
  { name: 'Astrocyte', blobs: [[66, 88, 27, 28, -0.2]], n: 84, genes: 728 },
  { name: 'Exc-DCN', blobs: [[146, 74, 22, 17, -0.5]], n: 44, genes: 50 },
  { name: 'Microglia', blobs: [[214, 76, 9, 11, 0]], n: 16, genes: 4 },
  { name: 'OPC', blobs: [[150, 238, 12, 9, 0]], n: 20, genes: 5 },
]
const NAMES: Point[] = [[222, 239], [106, 128], [64, 52], [150, 50], [218, 58], [150, 260]]

/** Subtypes of the inhibitory neurons: place on the wide map and number of changed genes (learning, recall). */
const SUBTYPES = [
  { name: 'Inh-Zfhx4', at: [84, 152], size: [38, 62], turn: -0.25, n: 100, genes: [30, 25] },
  { name: 'Inh-Kit', at: [214, 124], size: [26, 50], turn: 0.1, n: 92, genes: [445, 330] },
  { name: 'Inh-Piezo2', at: [170, 218], size: [9, 24], turn: 0.1, n: 18, genes: [0, 0] },
]

/** Share of Inh-Kit cells with much Grm5. */
const GRM5 = [0.45, 0.85, 0.85]
const KIT_CELLS = 64
const VERIFIED = [
  { name: { en: 'Inhibitory neurons with Kit', ko: 'Kit이 있는 inhibitory neuron' }, result: { en: 'More Grm5', ko: '늘어난 Grm5' }, groups: [[1, 0.045], [1.22, 0.028], [1.21, 0.07]], pink: true },
  { name: { en: 'Inhibitory neurons without Kit', ko: 'Kit이 없는 inhibitory neuron' }, result: { en: 'No clear change', ko: '뚜렷한 차이 없음' }, groups: [[1, 0.05], [1.15, 0.07], [1.13, 0.075]], pink: false },
]

/** Start times in seconds. */
const LEARN = 0.5
const RECALL = 3.6
const TAKE = 5.6
const SECTION = 6.8
const FOS = 9
const NPAS4 = 12.2
const CHECK = 15.8
const NUCLEI = 21.2
const INHIBITORY = 25.2
const GRM = 29.4
const CONFIRM = 31.6
const END = 34.4

const ROW = [64, 134, 204]
const DAY = { one: 122, two: 356, block: 17, step: 34 }
const TAKEN = [446, 312, 446]

const SPACING = 3.9
const SECTION_TOP = 44
/** Directions of the fissures of the cortex, seen from the middle of the section. */
const FISSURES = [-0.12, 0.24, 0.6, 0.93, 1.27]

/** Region of a point of the section; the middle of the section is x = 0 and its top is y = 0. */
function region(x: number, y: number): Region | null {
  const side = Math.abs(x)
  if ((side / 55) ** 2 + ((y - 94) / 29) ** 2 < 1) return 'medulla'
  if (y > 84) return null
  if (side > 3 && ((side - 25) / 21) ** 2 + ((y - 57.5 - (side - 25) * 0.24) / 6.4) ** 2 < 1) return 'dcn'
  // Fissures cut into the cortex, so its outline and its layers follow the folds.
  const angle = Math.atan2(56 - y, side)
  const reach = 1 - Math.hypot(side / 74, (y - 56) / (y < 56 ? 56 : 27))
  const folds = FISSURES.reduce((sum, f) => sum + Math.exp(-(((angle - f) / 0.06) ** 2)), 0)
  if (reach < 0.2 * folds) return null
  const depth = reach - 0.3 * folds
  if (depth < 0.13) return 'molecular'
  if (depth < 0.28) return 'granular'
  return 'white'
}

const SHADE: Record<Region, number> = { molecular: 0.34, granular: 0.62, white: 0.2, dcn: 0.95, medulla: 0.13 }

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

function poisson(rate: number, random: Random): number {
  const limit = Math.exp(-rate)
  let count = 0
  for (let p = random(); p > limit; p *= random()) count++
  return count
}

/** `n` simulated mice with exactly this mean and standard error. */
function mice(n: number, [average, error]: number[], random: Random): number[] {
  const raw = range(n).map(() => clamp(normal(random), -1.6, 1.6))
  const m = mean(raw)
  const sd = Math.sqrt(raw.reduce((s, v) => s + (v - m) ** 2, 0) / (n - 1))
  return raw.map((v) => average + ((v - m) / sd) * error * Math.sqrt(n))
}

/** Points spread evenly in a turned ellipse. */
function blob(n: number, [x, y, w, h, turn]: number[], random: Random): Point[] {
  return range(n).map((i) => {
    const r = Math.sqrt((i + 0.5) / n)
    const a = i * 2.39996 + 0.5 * normal(random)
    const [u, v] = [w * r * Math.cos(a), h * r * Math.sin(a)]
    return [x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn)]
  })
}

/** Sound wave of a tone that has played up to `part` of its length. */
function tone(x: number, y: number, w: number, part: number): string {
  if (part <= 0) return ''
  const points = range(Math.round(24 * clamp(part)) + 1).map((i) => `${n1(x + (w * i) / 24)} ${n1(y - 6 * Math.sin((i / 24) * 6 * Math.PI))}`)
  return line(`M${points.join('L')}`, COLOR.soft, 1.4, 'stroke-linejoin="round"')
}
const stimulus = (x: number, y: number) => area(box(x - 1.6, y - 13, 3.2, 26), COLOR.ink)

export function create(random: Random): Scene {
  const spots = range(37).flatMap((row) =>
    range(40).flatMap((col) => {
      const x = (col - 19.5 + (row % 2 ? 0.25 : -0.25)) * SPACING
      const y = 2 + row * SPACING * 0.866
      const where = region(x, y)
      return where ? [{ x, y, where }] : []
    })
  )
  const inside = spots.map((s, i) => (s.where === 'dcn' ? i : -1)).filter((i) => i >= 0)
  const measure = () => GENES.map(({ base, change }) => change.map((c) => spots.map(({ where }) => poisson(base * (where === 'dcn' ? 2 ** c : 1), random))))
  const average = (all: number[][][]) => all.map((gene) => gene.map((c) => mean(inside.map((i) => c[i]))))
  // The DCN has few spots, so the counts are drawn again until each mean is close to the one expected.
  let counts = measure()
  const close = () => average(counts).every((gene, k) => gene.every((v, g) => {
    const expected = GENES[k].base * 2 ** GENES[k].change[g]
    return Math.abs(v - expected) < 0.03 + 0.1 * expected
  }))
  for (let i = 0; i < 200 && !close(); i++) counts = measure()
  const amount = average(counts)
  const most = Math.max(...amount.flat())

  const controls = CONTROLS.map((panel) => panel.groups.map((g) => mice(panel.mice, g, random)))
  const verified = VERIFIED.map((panel) => panel.groups.map((g) => mice(4, g, random)))
  const cells = TYPES.map(({ blobs, n }) => blobs.flatMap((b) => blob(n, b, random)))
  const inhibitory = SUBTYPES.map(({ at, size, turn, n }) => blob(n, [...at, ...size, turn], random))
  const kit = GRM5.map((share) => {
    const order = shuffle(range(KIT_CELLS), random)
    return blob(KIT_CELLS, [0, 0, 46, 27, 0], random).map((p, i) => ({ p, high: order[i] < share * KIT_CELLS }))
  })

  /** Order of tones and stimuli in each condition. */
  function protocol(time: number): string {
    const names = [
      { en: 'Home cage', ko: '대조군' },
      { en: 'Learning', ko: '학습' },
      { en: 'Recall', ko: '회상' },
    ]
    const now = mix(0, 5, clamp((time - LEARN) / (RECALL - LEARN - 0.5)))
    const next = mix(0, 3, clamp((time - RECALL) / 1.5))
    const rows = ROW.map((y, g) => {
      const lineEnd = g === 1 ? TAKEN[1] : TAKEN[g]
      let out =
        label(12, y + 4, names[g], { color: COLOR.ink }) +
        line(`M110 ${y}H${lineEnd - 13}`, COLOR.faint, 1.2)
      if (!g) return out + label(228, y - 10, { en: 'No tone, no stimulus', ko: '소리도 자극도 없음' }, { anchor: 'middle' })
      for (const i of range(5)) {
        const x = DAY.one + i * DAY.step
        const part = clamp((now - i) / 0.6)
        out += part > 0 ? line(`M${x} ${y}h${DAY.block + 3}`, COLOR.bg, 3) + tone(x, y, DAY.block, part) + (part >= 1 ? stimulus(x + DAY.block, y) : '') : ''
      }
      if (g === 2)
        for (const i of range(3)) {
          const x = DAY.two + i * 25
          const part = clamp((next - i) / 0.7)
          out += part > 0 ? line(`M${x} ${y}h${DAY.block + 1}`, COLOR.bg, 3) + tone(x, y, DAY.block, part) : ''
        }
      return out
    })
    const taken = phaseOut(time, TAKE - 0.6, TAKE - 0.2)
    return (
      ROW.map((y, g) =>
        fade(
          g === 1 ? phaseOut(time, RECALL - 0.6, RECALL - 0.2) : taken,
          placeMotif('m-cerebellum-dorsal', TAKEN[g], y, 0.145)
        )
      ).join('') +
      label(202, 24, { en: 'Day 1', ko: '첫째 날' }, { anchor: 'middle', color: COLOR.ink, role: 'head' }) +
      label(390, 24, { en: 'Day 2', ko: '다음 날' }, { anchor: 'middle', color: COLOR.ink, role: 'head' }) +
      line('M334 34V226', COLOR.dim, 1, 'stroke-dasharray="2 4"') +
      rows.join('') +
      placeMotif('m-fear-chamber', 34, 263, 0.17, { opacity: 0.85 }) +
      placeMotif('m-mouse-side', 34, 273, 0.025) +
      tone(68, 262, DAY.block, 1) +
      label(93, 266, { en: 'Tone (30 s)', ko: '소리 30초' }, { role: 'meta' }) +
      stimulus(186, 262) +
      label(196, 266, { en: 'Foot stimulus (2 s)', ko: '발에 주는 전기 자극 2초' }, { role: 'meta' }) +
      placeMotif('m-cerebellum-dorsal', 356, 262, 0.135) +
      label(378, 266, { en: 'Brain studied', ko: '뇌 관찰' }, { role: 'meta' })
    )
  }

  /** The section of condition `g`: position of its top centre, scale, and gene shown. */
  function section(g: number, x: number, y: number, scale: number, gene: number, glow: number, plain: number): string {
    const groups = new Map<Region, Point[]>()
    const lit: Point[][] = [[], [], []]
    spots.forEach((s, i) => {
      const p: Point = [x + s.x * scale, y + s.y * scale]
      const c = Math.min(3, counts[gene][g][i])
      if (c && glow > 0) lit[c - 1].push(p)
      const own = groups.get(s.where)
      if (own) own.push(p)
      else groups.set(s.where, [p])
    })
    const r = 1.6 * scale
    return (
      [...groups].map(([where, points]) => {
        const shade = mix(where === 'dcn' ? 0.3 : 0.16, SHADE[where], plain)
        return dots(points, r, COLOR.ink, `opacity="${shade.toFixed(2)}"`)
      }).join('') + lit.map((points, k) => fade(glow * [0.5, 0.78, 1][k], dots(points, r, COLOR.pink))).join('')
    )
  }

  /** One line around the DCN of both sides. */
  const outline = (x: number, y: number) => {
    const at = (u: number, v: number) => `${n1(x + u)} ${n1(y + v)}`
    return line(
      `M${at(0, 47)}C${at(14, 43)} ${at(40, 51)} ${at(52, 63)}S${at(54, 75)} ${at(36, 72)}S${at(16, 65)} ${at(0, 62)}` +
        `S${at(-16, 65)} ${at(-36, 72)}S${at(-54, 75)} ${at(-52, 63)}S${at(-14, 43)} ${at(0, 47)}`,
      COLOR.ink
    )
  }

  function sections(time: number): string {
    const move = phase(time, TAKE + 0.5, SECTION)
    const plain = 1 - phase(time, FOS - 0.5, FOS)
    const gene = time < NPAS4 ? 0 : 1
    const start = gene ? NPAS4 : FOS
    const glow = phase(time, start + 0.1, start + 0.7) * (gene ? 1 : 1 - phase(time, NPAS4 - 0.4, NPAS4))
    const shown = phase(time, SECTION, SECTION + 0.4)
    let out = ''
    COLUMN.forEach((x, g) => {
      const scale = mix(0.9, 1, move)
      out += fade(move, section(g, x, SECTION_TOP + 55 * (1 - scale), scale, gene, glow, plain))
      out += fade(shown, label(x, 24, CONDITIONS[g], { anchor: 'middle', color: COLOR.ink, role: 'head' }))
      out += fade(phase(time, SECTION + 0.9, SECTION + 1.3), outline(x, SECTION_TOP))
      GENES.forEach(({ name }, k) => {
        const at = k ? NPAS4 : FOS
        const y = 194 + 24 * k
        const w = (amount[k][g] / most) * 86 * phase(time, at + 0.6, at + 1.5)
        const on = gene === k
        out += fade(
          phase(time, at, at + 0.4),
          label(x - 24, y + 9, name, { anchor: 'end', color: on ? COLOR.ink : COLOR.soft, extra: 'font-style="italic"' }) +
            line(`M${x - 18} ${y - 2}v14`, COLOR.dim, 1) +
            area(box(x - 17, y, Math.max(0.5, w), 10), g && (k === 0 || g === 1) ? COLOR.pink : COLOR.soft)
        )
      })
    })
    const names = phase(time, SECTION + 0.4, SECTION + 0.8) * plain
    out += fade(
      names,
      label(240, 66, { en: 'Cortex', ko: '소뇌 피질' }, { anchor: 'middle', color: COLOR.ink, extra: HALO }) +
        label(240, 146, { en: 'Medulla', ko: '연수' }, { anchor: 'middle', extra: HALO })
    )
    out += fade(
      phase(time, SECTION + 0.9, SECTION + 1.3) * plain,
      line('M206 116L196 186', COLOR.ink, 1) +
        label(240, 198, { en: 'Deep cerebellar nuclei (DCN)', ko: '심부소뇌핵(DCN)' }, { anchor: 'middle', color: COLOR.ink })
    )
    out += fade(
      phase(time, FOS, FOS + 0.4),
      label(240, 260, { en: 'Bars: mean amount in the DCN', ko: '막대는 DCN에서 측정한 평균' }, { anchor: 'middle' })
    )
    return (
      out +
      fade(
        shown,
        label(10, 286, { en: 'One dot is one measuring spot', ko: '점 하나가 측정 지점 하나' }, { role: 'meta' }) +
          label(470, 286, { en: 'One mouse per condition', ko: '조건마다 마우스 한 마리' }, { anchor: 'end', role: 'meta' })
      )
    )
  }

  /** A bar with one dot per mouse. */
  function bar(x: number, floor: number, unit: number, w: number, values: number[], grow: number, color: string): string {
    const h = mean(values) * unit * grow
    return (
      area(box(x - w / 2, floor - h, w, h), color, `opacity="${color === COLOR.pink ? 0.75 : 0.6}"`) +
      fade(phase(grow, 0.8, 1), dots(values.map((v, i) => [x + ((i % 4) - 1.5) * w * 0.22, floor - v * unit]), 1.9, COLOR.ink))
    )
  }

  /** Fos after learning and recall, beside mice that had only a part of the experience. */
  function comparison(time: number): string {
    const [floor, unit] = [204, 50]
    return (
      label(240, 22, { en: 'Fos in the DCN, checked in more mice', ko: '더 많은 마우스에서 확인한 DCN의 Fos' }, { anchor: 'middle', color: COLOR.ink, role: 'head' }) +
      CONTROLS.map((panel, p) => {
        const left = p ? 254 : 14
        const xs = range(4).map((i) => left + 82 + 38 * i)
        const start = CHECK + 0.6 + 1.7 * p
        return fade(
          phase(time, start - 0.4, start),
          label(xs[0] + 57, 46, panel.title, { anchor: 'middle' }) +
            line(`M${xs[0] - 20} ${floor}H${xs[3] + 20}`, COLOR.dim, 1) +
            line(`M${xs[0] - 20} ${floor - unit}H${xs[3] + 20}`, COLOR.dim, 1, 'stroke-dasharray="2 4"') +
            xs.map((x, i) => bar(x, floor, unit, 22, controls[p][i], phase(time, start + 0.2 * i, start + 0.2 * i + 0.7), i === 3 ? COLOR.pink : COLOR.dim)).join('') +
            panel.rows.map(({ name, on }, r) => {
              const y = 224 + 22 * r
              return (
                label(xs[0] - 22, y + 4, name, { anchor: 'end' }) +
                xs.map((x, i) => `<circle cx="${x}" cy="${y}" r="4.4" fill="${on[i] ? COLOR.ink : 'none'}" stroke="${on[i] ? COLOR.ink : COLOR.dim}" stroke-width="1.1"/>`).join('')
              )
            }).join('')
        )
      }).join('') +
      label(10, 286, { en: 'One small dot is one mouse', ko: '작은 점 하나가 마우스 한 마리' }, { role: 'meta' }) +
      label(470, 286, { en: 'Dashed line: home cage', ko: '점선: 대조군 평균' }, { anchor: 'end', role: 'meta' })
    )
  }

  /** Cells of the DCN; the inhibitory neurons then spread out into their subtypes. */
  function nuclei(time: number): string {
    const appear = phase(time, NUCLEI, NUCLEI + 0.7)
    const apart = phase(time, INHIBITORY, INHIBITORY + 1.1)
    const rest = 1 - phase(time, INHIBITORY - 0.2, INHIBITORY + 0.4)
    const count = phase(time, NUCLEI + 1.2, NUCLEI + 2.2)
    const shade = [0.8, 0.8, 0.8, 0.45, 0.45, 0.45]
    const small = (s: number, [x, y]: Point): Point => {
      const [cx, cy] = [[92, 168], [118, 146], [104, 218]][s]
      const { at } = SUBTYPES[s]
      return [mix(cx + (x - at[0]) * 0.34, x, apart), mix(cy + (y - at[1]) * 0.3, y, apart)]
    }
    let out = cells.map((points, t) => dots(points, 1.7, COLOR.ink, `opacity="${(shade[t] * rest).toFixed(2)}"`)).join('')
    if (rest <= 0) out = ''
    const kitOn = phase(time, INHIBITORY + 1.6, INHIBITORY + 2.2)
    inhibitory.forEach((points, s) => {
      const moved = points.map((p) => small(s, p))
      out += dots(moved, 1.7, COLOR.ink, `opacity="${s === 1 ? 0.8 : n1(mix(0.8, 0.4, kitOn))}"`)
      if (s === 1) out += fade(kitOn, dots(moved, 1.75, COLOR.pink))
    })
    out += fade(rest, TYPES.map(({ name }, t) => label(NAMES[t][0], NAMES[t][1], name, { anchor: 'middle', color: COLOR.ink, extra: HALO })).join(''))
    out += fade(
      phase(time, INHIBITORY + 0.9, INHIBITORY + 1.3),
      SUBTYPES.map(({ name }, s) =>
        label([84, 214, 170][s], [82, 66, 258][s], name, { anchor: 'middle', color: s === 1 ? COLOR.pink : COLOR.ink, extra: HALO })
      ).join('')
    )
    const left = 290
    out += fade(
      rest * phase(time, NUCLEI + 0.8, NUCLEI + 1.2),
      label(left, 40, { en: 'Genes with changed activity', ko: '활동이 달라진 유전자 수' }, { color: COLOR.ink }) +
        TYPES.map(({ name, genes }, t) => {
          const y = 58 + 34 * t
          return label(left, y + 9, name) + area(box(left, y + 15, Math.max(1, (genes / 2106) * 176 * count), 8), t < 3 ? COLOR.ink : COLOR.soft)
        }).join('')
    )
    out += fade(
      phase(time, INHIBITORY + 1.2, INHIBITORY + 1.6),
      label(left, 40, { en: 'Genes with changed activity', ko: '활동이 달라진 유전자 수' }, { color: COLOR.ink }) +
        range(2).map((c) => {
          const y = 74 + 92 * c
          return (
            label(left, y, CONDITIONS[c + 1]) +
            [1, 0].map((s, k) => {
              const w = (SUBTYPES[s].genes[c] / 445) * 176 * phase(time, INHIBITORY + 1.6 + 0.4 * c, INHIBITORY + 2.5 + 0.4 * c)
              const top = y + 10 + 30 * k
              return label(left, top + 9, SUBTYPES[s].name, { color: s === 1 ? COLOR.pink : COLOR.soft }) + area(box(left, top + 14, Math.max(1, w), 8), s === 1 ? COLOR.pink : COLOR.soft)
            }).join('')
          )
        }).join('')
    )
    return fade(
      appear,
      label(10, 24, { en: 'Cells of the DCN', ko: 'DCN의 세포' }, { color: COLOR.ink, role: 'head' }) + out + label(10, 286, { en: 'One dot is one cell', ko: '점 하나가 세포 하나' }, { role: 'meta' })
    )
  }

  /** Grm5 in Inh-Kit cells, and the check by in situ hybridization with and without Kit. */
  function grm5(time: number): string {
    const top = 78
    const lit = phase(time, GRM + 0.7, GRM + 1.5)
    const [floor, unit] = [264, 52]
    return (
      COLUMN.map((x, g) => {
        const place = ({ p }: { p: Point }): Point => [x + p[0], top + p[1]]
        return (
          label(x, 40, CONDITIONS[g], { anchor: 'middle', color: COLOR.ink }) +
          dots(kit[g].map(place), 2.3, COLOR.ink, `opacity="${mix(0.6, 0.3, lit).toFixed(2)}"`) +
          fade(lit, dots(kit[g].filter((c) => c.high).map(place), 2.35, COLOR.pink))
        )
      }).join('') +
      label(10, 18, { en: 'Inh-Kit cells: one dot is one cell', ko: 'Inh-Kit 세포: 점 하나가 세포 하나' }) +
      label(470, 18, { en: 'Pink: high Grm5', ko: '분홍: Grm5가 많은 세포' }, { anchor: 'end', color: COLOR.pink }) +
      fade(
        phase(time, CONFIRM - 0.4, CONFIRM),
        line('M10 122H470', COLOR.faint, 1) +
          label(240, 140, { en: 'Grm5 measured again in tissue', ko: '조직에서 다시 측정한 Grm5' }, { anchor: 'middle', color: COLOR.ink }) +
          VERIFIED.map((panel, p) => {
            const middle = p ? 360 : 120
            const xs = [-62, 0, 62].map((d) => middle + d)
            return (
              label(middle, 160, panel.name, { anchor: 'middle', color: COLOR.ink }) +
              label(middle, 177, panel.result, { anchor: 'middle', color: panel.pink ? COLOR.pink : COLOR.soft }) +
              line(`M${middle - 96} ${floor}H${middle + 96}`, COLOR.dim, 1) +
              line(`M${middle - 96} ${floor - unit}H${middle + 96}`, COLOR.dim, 1, 'stroke-dasharray="2 4"') +
              xs.map((x, i) =>
                bar(x, floor, unit, 26, verified[p][i], phase(time, CONFIRM + 0.2 * i, CONFIRM + 0.2 * i + 0.8), i && panel.pink ? COLOR.pink : COLOR.dim) +
                label(x, floor + 16, SHORT[i], { anchor: 'middle' })
              ).join('')
            )
          }).join('')
      )
    )
  }

  function draw(time: number, includeDefs = true): string {
    let out = includeDefs ? `<defs>${DEFS}</defs>` : ''
    if (time < TAKE + 0.7) out += fade(1 - phaseInOut(time, TAKE + 0.2, TAKE + 0.65), protocol(time))
    if (time < CHECK + 0.3) out += fade(1 - phaseInOut(time, CHECK - 0.4, CHECK + 0.2), sections(time))
    if (time >= CHECK - 0.25 && time < NUCLEI + 0.3)
      out += fade(phaseInOut(time, CHECK - 0.2, CHECK + 0.35) * (1 - phaseInOut(time, NUCLEI - 0.4, NUCLEI + 0.2)), comparison(time))
    if (time >= NUCLEI - 0.25 && time < GRM + 0.3)
      out += fade(phaseInOut(time, NUCLEI - 0.2, NUCLEI + 0.45) * (1 - phaseInOut(time, GRM - 0.4, GRM + 0.2)), nuclei(time))
    if (time >= GRM - 0.25) out += fade(phaseInOut(time, GRM - 0.2, GRM + 0.35), grm5(time))
    return out
  }

  return {
    seconds: END,
    defs: DEFS,
    draw,
    caption(time) {
      if (time < RECALL) return { en: 'Mice learn a tone paired with a brief stimulus', ko: '소리와 짧은 자극의 짝을 배우는 마우스' }
      if (time < SECTION) return { en: 'The next day, only the tone is played', ko: '다음 날 소리만 들려주는 회상 시험' }
      if (time < FOS) return { en: 'Three sections of the cerebellum, one per condition', ko: '세 조건의 소뇌 단면' }
      if (time < NPAS4) return { en: 'More Fos in the DCN after learning and after recall', ko: '학습 뒤와 회상 뒤 모두 DCN에서 늘어난 Fos' }
      if (time < CHECK) return { en: 'More Npas4 in the DCN only after learning', ko: '학습 뒤에만 DCN에서 늘어난 Npas4' }
      if (time < NUCLEI) return { en: 'Fos rose most when the pair was learned or recalled', ko: '짝을 배웠을 때와 그 소리를 다시 들었을 때 가장 많은 Fos' }
      if (time < INHIBITORY) return { en: 'Changed genes in each cell type of the DCN', ko: 'DCN의 세포 종류마다 다른 유전자 변화' }
      if (time < GRM) return { en: 'Among inhibitory neurons, changes mostly in Inh-Kit', ko: 'Inhibitory neuron 가운데 Inh-Kit에 몰린 변화' }
      return { en: 'More Grm5 in Inh-Kit cells after learning and recall', ko: '학습 뒤와 회상 뒤 Inh-Kit 세포에서 늘어난 Grm5' }
    },
  }
}
