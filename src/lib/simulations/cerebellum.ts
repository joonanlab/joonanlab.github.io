/**
 * Gene expression in the mouse cerebellum after auditory fear conditioning, after Ji et al.
 * (2026), Communications Biology (10.1038/s42003-026-10034-0).
 *
 * 1. Experimental paradigm (Fig. 1a): male mice in three conditions — home cage, after learning
 *    (Day 1 in Chamber A: 30 s tone ending with a 2 s foot stimulus, repeated 5 times), and after
 *    recall (Day 2 in a different Chamber B: tone alone, 24 h later).
 * 2. Spatial transcriptomics of coronal cerebellar sections (Fig. 2a, Supplementary Data 2a):
 *    thousands of measuring spots (one mouse per condition). Immediate-early genes Fos, Junb, and
 *    Egr1 rise specifically in the deep cerebellar nuclei (DCN, cerebellar output) after both
 *    learning and recall, whereas Npas4 rises clearly in the DCN only after learning.
 * 3. Independent cohort replication by in situ hybridization (Fig. 3c, 3e): DCN Fos checked in
 *    more mice (n = 8/group on Day 1, n = 5/group on Day 2), highest for paired tone + stimulus
 *    (1.95x) and next-day tone recall in a new chamber (1.59x).
 * 4. Single-nucleus RNA-seq of the DCN (Fig. 4b, 5c): changed genes across six cell types, led by
 *    Oligodendrocyte (2,106 genes; myelin-related genes more active after recall than learning),
 *    followed by inhibitory neurons (Inh-DCN, 944 genes), where changes concentrate in Inh-Kit
 *    (445 learning, 330 recall) over Inh-Zfhx4 (30, 25) and Inh-Piezo2 (0, 0).
 * 5. Grm5 (mGluR5) in Inh-Kit cells and tissue validation (Fig. 5d, 5f): high-Grm5 share rises
 *    from 45% to 85% in Inh-Kit, verified in brain tissue (~1.2x only in Kit+ inhibitory neurons),
 *    with explicit study limits (expression mapping, not causal proof; male mice; scRNA lacked
 *    single-stimulus controls and Fos).
 */
import {
  COLOR, HALO, clamp, dots, label, line, mean, mix, n1, normal, phase, phaseInOut, phaseOut, placeMotif, range,
  shuffle, type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_MOUSE_SIDE } from './motifs/common'
import { MOTIF_CEREBELLUM_DORSAL, MOTIF_FEAR_CHAMBER } from './motifs/brain'

const DEFS =
  MOTIF_FEAR_CHAMBER +
  MOTIF_MOUSE_SIDE +
  MOTIF_CEREBELLUM_DORSAL +
  `<linearGradient id="cerebellum-rail-fade" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `<stop offset="12%" stop-color="${COLOR.faint}" stop-opacity="0.85"/>` +
  `<stop offset="88%" stop-color="${COLOR.faint}" stop-opacity="0.85"/>` +
  `<stop offset="100%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `</linearGradient>`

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
const COL_X = [85, 240, 395]

/** Mean count per spot in the home cage and log2 fold change in the DCN after learning and recall. */
const GENES = [
  { name: 'Fos', base: 0.12, change: [0, 3.35, 2.91] },
  { name: 'Npas4', base: 0.05, change: [0, 3.88, 0.01] },
]

/** Fos in the DCN by in situ hybridization, relative to home cage: mean and SEM. */
const DAY1_CONTROLS = {
  title: { en: 'Day of learning', ko: '학습한 날' },
  cohort: { en: 'n = 8 / group', ko: '군당 8마리' },
  mice: 8,
  groups: [[1, 0.1], [1.43, 0.2], [1.28, 0.09], [1.95, 0.16]],
  tone: [0, 0, 1, 1],
  stim: [0, 1, 0, 1],
}
const DAY2_CONTROLS = {
  title: { en: 'Next day recall', ko: '다음 날 회상' },
  cohort: { en: 'n = 5 / group', ko: '군당 5마리' },
  mice: 5,
  groups: [[1, 0.07], [1.02, 0.14], [1.07, 0.1], [1.59, 0.16]],
  tone: [0, 0, 0, 1],
  rooms: [
    { en: 'Home', ko: '대조' },
    { en: 'A', ko: '방 A' },
    { en: 'B', ko: '방 B' },
    { en: 'B', ko: '방 B' },
  ] as Bilingual[],
}

/** Cell types of the DCN: map blob, dot count, and changed gene count. */
const TYPES = [
  { name: 'Oligodendrocyte', blobs: [[204, 174, 27, 39, 0.32]], n: 185, genes: 2106 },
  { name: 'Inh-DCN', blobs: [], n: 0, genes: 944 },
  { name: 'Astrocyte', blobs: [[60, 96, 23, 23, -0.2]], n: 80, genes: 728 },
  { name: 'Exc-DCN', blobs: [[138, 86, 19, 14, -0.45]], n: 44, genes: 50 },
  { name: 'Microglia', blobs: [[208, 88, 9, 10, 0]], n: 16, genes: 4 },
  { name: 'OPC', blobs: [[142, 230, 11, 8, 0]], n: 20, genes: 5 },
]
const TYPE_LABELS: Point[] = [[202, 232], [96, 128], [60, 64], [138, 62], [208, 70], [142, 250]]

/** Subtypes of inhibitory neurons: expanded map position and changed genes (learning, recall). */
const SUBTYPES = [
  { name: 'Inh-Zfhx4', at: [76, 158], size: [32, 52], turn: -0.22, n: 96, genes: [30, 25] },
  { name: 'Inh-Kit', at: [196, 134], size: [24, 44], turn: 0.1, n: 90, genes: [445, 330] },
  { name: 'Inh-Piezo2', at: [152, 214], size: [9, 20], turn: 0.1, n: 18, genes: [0, 0] },
]

/** Share of Inh-Kit cells with high Grm5 expression. */
const GRM5_SHARE = [0.45, 0.85, 0.85]
const KIT_CELLS = 64
const VERIFIED = [
  {
    name: { en: 'Inhibitory neurons with Kit', ko: 'Kit이 있는 inhibitory neuron' },
    result: { en: '~1.2x more Grm5 in tissue', ko: '조직 재측정: Grm5 약 1.2배' },
    groups: [[1, 0.045], [1.22, 0.028], [1.21, 0.07]],
    pink: true,
  },
  {
    name: { en: 'Inhibitory neurons without Kit', ko: 'Kit이 없는 inhibitory neuron' },
    result: { en: 'No clear change in tissue', ko: '조직 재측정: 뚜렷한 차이 없음' },
    groups: [[1, 0.05], [1.15, 0.07], [1.13, 0.075]],
    pink: false,
  },
]

/** Timeline in seconds (49.6s = ~1.44x of original 34.4s, 5 substantive scientific acts). */
const LEARN = 0.5
const RECALL = 4.2
const TAKE = 7.4
const SECTION = 8.4
const FOS = 11.4
const NPAS4 = 15.6
const CHECK = 19.6
const NUCLEI = 27.6
const OLIGO = 32.0
const INHIBITORY = 35.6
const GRM = 40.4
const CONFIRM = 43.2
const SCOPE = 46.6
const END = 49.6

const ROW_Y = [90, 144, 198]
const SPACING = 3.9
const SECTION_TOP = 57
const SECTION_SCALE = 0.84
/** Directions of the fissures of the cortex, seen from the middle of the section. */
const FISSURES = [-0.12, 0.24, 0.6, 0.93, 1.27]

/** Region of a point of the section; the middle is x = 0 and its top is y = 0. */
function region(x: number, y: number): Region | null {
  const side = Math.abs(x)
  if ((side / 55) ** 2 + ((y - 94) / 29) ** 2 < 1) return 'medulla'
  if (y > 84) return null
  if (side > 3 && ((side - 25) / 21) ** 2 + ((y - 57.5 - (side - 25) * 0.24) / 6.4) ** 2 < 1) return 'dcn'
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

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

function poisson(rate: number, random: Random): number {
  const limit = Math.exp(-rate)
  let count = 0
  for (let p = random(); p > limit; p *= random()) count++
  return count
}

/** `n` simulated mice with exact mean and SEM. */
function mice(n: number, [average, error]: number[], random: Random): number[] {
  const raw = range(n).map(() => clamp(normal(random), -1.6, 1.6))
  const m = mean(raw)
  const sd = Math.sqrt(raw.reduce((s, v) => s + (v - m) ** 2, 0) / (n - 1))
  return raw.map((v) => average + ((v - m) / sd) * error * Math.sqrt(n))
}

/** Points spread evenly in a rotated ellipse. */
function blob(n: number, [x, y, w, h, turn]: number[], random: Random): Point[] {
  return range(n).map((i) => {
    const r = Math.sqrt((i + 0.5) / n)
    const a = i * 2.39996 + 0.5 * normal(random)
    const [u, v] = [w * r * Math.cos(a), h * r * Math.sin(a)]
    return [x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn)]
  })
}

/** Sound wave of a tone that has played up to `part` of its length. */
function toneWave(x: number, y: number, w: number, part: number, color: string = COLOR.soft): string {
  if (part <= 0) return ''
  const steps = Math.max(2, Math.round(24 * clamp(part)))
  const points = range(steps + 1).map((i) => `${n1(x + (w * i) / 24)} ${n1(y - 5.5 * Math.sin((i / 24) * 6 * Math.PI))}`)
  return line(`M${points.join('L')}`, color, 1.35, 'stroke-linejoin="round"')
}

/** Brief 2 s foot stimulus pulse marker at the end of a tone. */
const stimPulse = (x: number, y: number) => rbox(x - 1.5, y - 11.5, 3.2, 23, 1.4, COLOR.pink)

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
  const measure = () =>
    GENES.map(({ base, change }) =>
      change.map((c) => spots.map(({ where }) => poisson(base * (where === 'dcn' ? 2 ** c : 1), random)))
    )
  const average = (all: number[][][]) => all.map((gene) => gene.map((c) => mean(inside.map((i) => c[i]))))

  let counts = measure()
  const close = () =>
    average(counts).every((gene, k) =>
      gene.every((v, g) => {
        const expected = GENES[k].base * 2 ** GENES[k].change[g]
        return Math.abs(v - expected) < 0.03 + 0.1 * expected
      })
    )
  for (let i = 0; i < 200 && !close(); i++) counts = measure()

  const day1Mice = DAY1_CONTROLS.groups.map((g) => mice(DAY1_CONTROLS.mice, g, random))
  const day2Mice = DAY2_CONTROLS.groups.map((g) => mice(DAY2_CONTROLS.mice, g, random))
  const verified = VERIFIED.map((panel) => panel.groups.map((g) => mice(4, g, random)))
  const cells = TYPES.map(({ blobs, n }) => blobs.flatMap((b) => blob(n, b, random)))
  const inhibitory = SUBTYPES.map(({ at, size, turn, n }) => blob(n, [...at, ...size, turn], random))
  const kit = GRM5_SHARE.map((share) => {
    const order = shuffle(range(KIT_CELLS), random)
    return blob(KIT_CELLS, [0, 0, 48, 17, 0], random).map((p, i) => ({ p, high: order[i] < share * KIT_CELLS }))
  })

  /** Act 1: Auditory fear conditioning (Day 1, Chamber A) and recall (Day 2, Chamber B). */
  function protocol(time: number): string {
    const names: Bilingual[] = [
      { en: 'Home cage', ko: '대조군' },
      { en: 'Learning', ko: '학습 뒤' },
      { en: 'Recall', ko: '회상 뒤' },
    ]
    const day1Progress = mix(0, 5, clamp((time - LEARN) / (RECALL - LEARN - 0.6)))
    const day2Progress = mix(0, 3, clamp((time - RECALL - 0.25) / 2.0))
    const day2Highlight = phaseOut(time, RECALL - 0.2, RECALL + 0.4)
    const takeDay1 = phaseOut(time, RECALL - 0.7, RECALL - 0.15)
    const takeDay2 = phaseOut(time, RECALL + 1.85, RECALL + 2.35)

    // Day 1 Chamber A card (x=14..284) and Day 2 Chamber B card (x=296..466)
    let out =
      label(14, 21, { en: 'Auditory fear conditioning and recall', ko: '청각 공포 조건화와 기억 회상 실험' }, { color: COLOR.ink, role: 'head' }) +
      label(466, 21, { en: '3 conditions (male mice)', ko: '수컷 마우스 세 조건' }, { anchor: 'end', color: COLOR.soft, role: 'meta' }) +
      rbox(14, 32, 270, 200, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.95"`) +
      label(24, 50, { en: 'Day 1: Chamber A', ko: '첫째 날: 학습 방 A' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
      label(274, 50, { en: 'Tone + stimulus x5', ko: '소리+자극 5회' }, { anchor: 'end', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' }) +
      // Subtle chamber-A grid-floor texture along card bottom to distinguish context A from B
      line('M24 226H274', COLOR.faint, 1, 'stroke-dasharray="4 4"') +
      rbox(
        296,
        32,
        170,
        200,
        6,
        COLOR.faint,
        `fill-opacity="${mix(0.08, 0.16, day2Highlight).toFixed(2)}" stroke="${day2Highlight > 0.3 ? COLOR.dim : COLOR.faint}" stroke-width="0.95" stroke-dasharray="4 3"`
      ) +
      label(306, 50, { en: 'Day 2: Chamber B', ko: '다음 날: 다른 방 B' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
      label(456, 50, { en: 'Tone only', ko: '소리만 제시' }, { anchor: 'end', color: COLOR.soft, role: 'meta' })

    // Horizontal row dividers inside cards
    ;[117, 171].forEach((dy) => {
      out +=
        line(`M24 ${dy}H274`, COLOR.faint, 0.7, 'opacity="0.55"') +
        line(`M306 ${dy}H456`, COLOR.faint, 0.7, 'opacity="0.55"')
    })

    // Three condition timelines
    ROW_Y.forEach((y, g) => {
      const nameColor = g === 0 ? COLOR.soft : g === 1 ? COLOR.ink : COLOR.pink
      out += label(24, y + 4, names[g], { color: nameColor, extra: g > 0 ? 'style="font-size:11.5px;font-weight:600"' : 'style="font-size:11.5px"' })

      if (g === 0) {
        out +=
          line(`M96 ${y}H272`, COLOR.dim, 1, 'stroke-dasharray="2 4" opacity="0.65"') +
          line(`M306 ${y}H424`, COLOR.dim, 1, 'stroke-dasharray="2 4" opacity="0.65"') +
          label(184, y - 10, { en: 'No tone, no stimulus', ko: '소리도 자극도 없음' }, { anchor: 'middle', color: COLOR.soft, role: 'meta' }) +
          fade(takeDay2, placeMotif('m-cerebellum-dorsal', 442, y, 0.135))
        return
      }

      // Day 1 rail
      const railEnd = g === 1 ? 244 : 274
      out += line(`M96 ${y}H${railEnd}`, COLOR.faint, 1.2)
      for (const i of range(5)) {
        const x = 102 + i * 28
        const part = clamp((day1Progress - i) / 0.65)
        if (part > 0) {
          out +=
            rbox(x - 1, y - 2, 20, 4, 1, COLOR.bg) +
            toneWave(x, y, 16, part, COLOR.soft) +
            (part >= 0.98 ? stimPulse(x + 17.5, y) : '')
        }
      }

      if (g === 1) {
        out += fade(
          takeDay1,
          placeMotif('m-cerebellum-dorsal', 262, y, 0.135) +
            label(381, y + 4, { en: 'Collected on Day 1', ko: '첫째 날 학습 직후 채취' }, { anchor: 'middle', color: COLOR.dim, role: 'meta' })
        )
      } else {
        // Day 2 recall rail + 3 tone-only presentations in different chamber B
        out += fade(
          day2Highlight,
          line(`M280 ${y}H304`, COLOR.dim, 1, 'stroke-dasharray="2 2"') +
            label(290, y - 8, '24 h', { anchor: 'middle', color: COLOR.soft, extra: `style="font-size:9px;font-weight:500" ${HALO}` }) +
            line(`M306 ${y}H424`, COLOR.faint, 1.2)
        )
        for (const i of range(3)) {
          const x = 312 + i * 34
          const part = clamp((day2Progress - i) / 0.7)
          if (part > 0) {
            out += rbox(x - 1, y - 2, 22, 4, 1, COLOR.bg) + toneWave(x, y, 20, part, COLOR.pink)
          }
        }
        out += fade(takeDay2, placeMotif('m-cerebellum-dorsal', 442, y, 0.135))
      }
    })

    // Bottom legend card (x=14..466, y=242..288)
    out +=
      rbox(14, 242, 452, 46, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      placeMotif('m-fear-chamber', 40, 263, 0.145, { opacity: 0.88 }) +
      placeMotif('m-mouse-side', 40, 272, 0.022) +
      toneWave(66, 265, 17, 1, COLOR.soft) +
      label(89, 269, { en: 'Tone (30 s)', ko: '소리 30초' }, { role: 'meta', color: COLOR.ink }) +
      stimPulse(164, 265) +
      label(174, 269, { en: 'Foot stimulus (last 2 s)', ko: '발 전기 자극 (마지막 2초)' }, { role: 'meta', color: COLOR.ink }) +
      placeMotif('m-cerebellum-dorsal', 344, 265, 0.125) +
      label(364, 269, { en: 'Cerebellum studied', ko: '소뇌 유전자 측정' }, { role: 'meta', color: COLOR.ink })

    return out
  }

  /** Coronal cerebellar section of condition `g` at top center `(x, y)` with scale `scale`. */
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
    const r = 1.55 * scale
    return (
      [...groups]
        .map(([where, points]) => {
          const shade = mix(where === 'dcn' ? 0.3 : 0.16, SHADE[where], plain)
          return dots(points, r, COLOR.ink, `opacity="${shade.toFixed(2)}"`)
        })
        .join('') +
      lit.map((points, k) => fade(glow * [0.52, 0.8, 1][k], dots(points, r, COLOR.pink))).join('')
    )
  }

  /** Outline around the bilateral DCN, scaled to match `section`. */
  const dcnOutline = (x: number, y: number, s: number) => {
    const at = (u: number, v: number) => `${n1(x + u * s)} ${n1(y + v * s)}`
    return line(
      `M${at(0, 47)}C${at(14, 43)} ${at(40, 51)} ${at(52, 63)}S${at(54, 75)} ${at(36, 72)}S${at(16, 65)} ${at(0, 62)}` +
        `S${at(-16, 65)} ${at(-36, 72)}S${at(-54, 75)} ${at(-52, 63)}S${at(-14, 43)} ${at(0, 47)}`,
      COLOR.ink,
      1.05
    )
  }

  /** Act 2: Spatial transcriptomics across coronal cerebellar sections (Fos/Junb/Egr1 & Npas4). */
  function sections(time: number): string {
    const move = phase(time, TAKE + 0.5, SECTION)
    const plain = 1 - phase(time, FOS - 0.5, FOS)
    const gene = time < NPAS4 ? 0 : 1
    const start = gene ? NPAS4 : FOS
    const glow = phase(time, start + 0.15, start + 0.75) * (gene ? 1 : 1 - phase(time, NPAS4 - 0.4, NPAS4))
    const shown = phase(time, SECTION, SECTION + 0.4)
    const fosIn = phase(time, FOS, FOS + 0.45)
    const npasIn = phase(time, NPAS4, NPAS4 + 0.45)

    let out =
      fade(
        shown,
        label(14, 21, { en: 'Spatial gene map of the cerebellum', ko: '소뇌 단면의 공간 유전자 발현 지도' }, { color: COLOR.ink, role: 'head' }) +
          fade(
            1 - fosIn,
            label(466, 21, { en: 'Coronal sections', ko: '소뇌 관상 단면' }, { anchor: 'end', color: COLOR.soft, role: 'meta' })
          ) +
          fade(
            fosIn * (1 - npasIn),
            label(466, 21, { en: 'Fos (Junb, Egr1 same pattern)', ko: 'Fos (Junb, Egr1도 DCN 증가)' }, { anchor: 'end', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' })
          ) +
          fade(
            npasIn,
            label(466, 21, { en: 'Npas4 (learning-specific)', ko: 'Npas4 (학습 뒤에만 증가)' }, { anchor: 'end', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' })
          )
      )

    COL_X.forEach((cx, g) => {
      const cardX = cx - 71
      const scale = mix(0.76, SECTION_SCALE, move)
      out += fade(
        shown,
        rbox(cardX, 34, 142, 216, 6, COLOR.faint, `fill-opacity="0.11" stroke="${COLOR.faint}" stroke-width="0.9"`) +
          label(cx, 50, CONDITIONS[g], { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' })
      )
      out += fade(move, section(g, cx, SECTION_TOP + 34 * (1 - move), scale, gene, glow, plain))
      out += fade(phase(time, SECTION + 0.7, SECTION + 1.1), dcnOutline(cx, SECTION_TOP, SECTION_SCALE))

      // Subtle divider between section image and quantitative DCN bar tracks
      out += fade(fosIn, line(`M${cardX + 10} 174H${cardX + 132}`, COLOR.faint, 0.85))

      GENES.forEach(({ name, change }, k) => {
        const at = k ? NPAS4 : FOS
        const y = 191 + 29 * k
        const grow = phaseOut(time, at + 0.45, at + 1.35)
        const trackX = cardX + 43
        const trackW = 54
        const fold = 2 ** change[g]
        const w = (fold / 15.5) * trackW * grow
        const isActive = gene === k
        const isElevated = g > 0 && (k === 0 || g === 1)
        const ratioText = `${fold.toFixed(1)}x`

        out += fade(
          phase(time, at, at + 0.4),
          label(cardX + 38, y + 7.5, name, {
            anchor: 'end',
            color: isActive ? COLOR.ink : COLOR.soft,
            extra: 'font-style="italic" style="font-size:10.5px"',
          }) +
            rbox(trackX, y, trackW, 8.5, 2.5, COLOR.faint, 'fill-opacity="0.35"') +
            (w > 0.5 ? rbox(trackX, y, Math.max(3, w), 8.5, 2.5, isElevated ? COLOR.pink : COLOR.soft) : '') +
            fade(
              grow,
              label(cardX + 133, y + 7.5, ratioText, {
                anchor: 'end',
                color: isElevated ? COLOR.pink : COLOR.soft,
                role: 'meta',
                extra: isElevated ? 'style="font-weight:600"' : '',
              })
            )
        )
      })
    })

    // Anatomy labels during initial spatial reveal
    const names = phase(time, SECTION + 0.3, SECTION + 0.7) * plain
    out += fade(
      names,
      label(240, 79, { en: 'Cortex', ko: '소뇌 피질' }, { anchor: 'middle', color: COLOR.ink, extra: `style="font-size:11px;font-weight:600" ${HALO}` }) +
        label(240, 149, { en: 'Medulla', ko: '연수' }, { anchor: 'middle', color: COLOR.soft, extra: `style="font-size:10.5px" ${HALO}` })
    )
    out += fade(
      phase(time, SECTION + 0.75, SECTION + 1.15) * plain,
      line('M216 112L216 184', COLOR.ink, 1.05) +
        `<circle cx="216" cy="112" r="2.1" fill="${COLOR.ink}"/>` +
        label(240, 198, { en: 'Deep cerebellar nuclei', ko: '심부소뇌핵 (DCN)' }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
        label(240, 213, { en: 'DCN: signals leave here', ko: '소뇌 신호 출력 부위' }, { anchor: 'middle', color: COLOR.pink, role: 'meta' })
    )

    // Summary line below cards
    out += fade(
      fosIn,
      label(
        240,
        267,
        gene === 0
          ? { en: 'Fos, Junb, and Egr1 rise only in the DCN after learning and recall', ko: 'Fos, Junb, Egr1은 학습 뒤와 회상 뒤 모두 DCN에서만 증가' }
          : { en: 'Npas4 rises clearly in the DCN only after learning (bars: DCN mean vs home)', ko: 'Npas4는 학습 뒤에만 DCN에서 증가 (막대: 대조군 대비 DCN 평균)' },
        { anchor: 'middle', color: COLOR.soft, role: 'meta' }
      )
    )

    return (
      out +
      fade(
        shown,
        label(14, 287, { en: 'One dot = one measuring spot', ko: '점 하나가 측정 지점 하나' }, { role: 'meta' }) +
          label(466, 287, { en: 'One mouse per condition', ko: '조건마다 마우스 한 마리' }, { anchor: 'end', role: 'meta' })
      )
    )
  }

  /** Rounded bar with SEM whisker and individual mouse dots. */
  function mouseBar(
    x: number,
    floor: number,
    unit: number,
    w: number,
    values: number[],
    sem: number,
    grow: number,
    color: string,
    showVal = false
  ): string {
    const avg = mean(values)
    const h = Math.max(1, avg * unit * grow)
    const topY = floor - h
    const showDetails = phase(grow, 0.72, 1)
    const dotsPos: Point[] = values.map((v, i) => [x + ((i % 4) - 1.5) * w * 0.21, floor - v * unit])
    const highest = Math.max(avg + sem, ...values)

    return (
      rbox(x - w / 2, topY, w, h, 2.5, color, `fill-opacity="${color === COLOR.pink ? '0.72' : '0.52'}"`) +
      fade(
        showDetails,
        line(`M${n1(x)} ${n1(floor - (avg + sem) * unit)}V${n1(floor - (avg - sem) * unit)}`, COLOR.ink, 1, 'opacity="0.72"') +
          line(`M${n1(x - 3.5)} ${n1(floor - (avg + sem) * unit)}h7`, COLOR.ink, 1, 'opacity="0.72"') +
          dots(dotsPos, 1.75, COLOR.ink) +
          (showVal
            ? label(x, floor - highest * unit - 6.5, `${avg.toFixed(2)}x`, {
                anchor: 'middle',
                color: color === COLOR.pink ? COLOR.pink : COLOR.soft,
                role: 'meta',
                extra: `${color === COLOR.pink ? 'style="font-weight:600" ' : ''}${HALO}`,
              })
            : '')
      )
    )
  }

  /** Act 3: Replication of DCN Fos in larger mouse cohorts with stimulus/tone/chamber controls. */
  function comparison(time: number): string {
    const floor = 193
    const unit = 43
    const p1In = phaseOut(time, CHECK + 0.15, CHECK + 0.65)
    const p2In = phaseOut(time, CHECK + 2.5, CHECK + 3.0)

    const panelGrid = (left: number, xs: number[]) =>
      line(`M${left + 50} ${floor}H${xs[3] + 18}`, COLOR.dim, 1) +
      line(`M${left + 50} ${floor - unit}H${xs[3] + 18}`, COLOR.dim, 0.9, 'stroke-dasharray="2 3"') +
      line(`M${left + 50} ${floor - unit * 2}H${xs[3] + 18}`, COLOR.faint, 0.7, 'opacity="0.5"') +
      label(left + 46, floor - unit + 3.5, '1x', { anchor: 'end', color: COLOR.dim, role: 'meta' }) +
      label(left + 46, floor - unit * 2 + 3.5, '2x', { anchor: 'end', color: COLOR.dim, role: 'meta' })

    const dotRow = (y: number, left: number, name: Bilingual, xs: number[], on: number[]) =>
      label(left + 46, y + 3.5, name, { anchor: 'end', color: COLOR.soft, role: 'meta' }) +
      xs
        .map(
          (x, i) =>
            `<circle cx="${x}" cy="${y}" r="4.1" fill="${on[i] ? COLOR.ink : 'none'}" stroke="${on[i] ? COLOR.ink : COLOR.dim}" stroke-width="1.1"/>`
        )
        .join('')

    // Left card: Day of learning (n = 8)
    const lLeft = 14
    const lXs = range(4).map((i) => lLeft + 74 + 38 * i)
    const leftCard = fade(
      p1In,
      rbox(lLeft, 34, 220, 232, 6, COLOR.faint, `fill-opacity="0.12" stroke="${COLOR.faint}" stroke-width="0.95"`) +
        label(lLeft + 12, 52, DAY1_CONTROLS.title, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
        label(lLeft + 208, 52, DAY1_CONTROLS.cohort, { anchor: 'end', color: COLOR.soft, role: 'meta' }) +
        panelGrid(lLeft, lXs) +
        lXs
          .map((x, i) =>
            mouseBar(
              x,
              floor,
              unit,
              21,
              day1Mice[i],
              DAY1_CONTROLS.groups[i][1],
              phaseOut(time, CHECK + 0.5 + 0.22 * i, CHECK + 1.2 + 0.22 * i),
              i === 3 ? COLOR.pink : COLOR.dim,
              i === 3
            )
          )
          .join('') +
        dotRow(211, lLeft, { en: 'Tone', ko: '소리' }, lXs, DAY1_CONTROLS.tone) +
        dotRow(232, lLeft, { en: 'Stimulus', ko: '자극' }, lXs, DAY1_CONTROLS.stim) +
        fade(
          phaseOut(time, CHECK + 1.7, CHECK + 2.2),
          label(lLeft + 110, 255, { en: 'Highest for paired tone + stimulus', ko: '소리와 자극을 짝지을 때 최고' }, { anchor: 'middle', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' })
        )
    )

    // Right card: Next day recall (n = 5)
    const rLeft = 246
    const rXs = range(4).map((i) => rLeft + 74 + 38 * i)
    const rightCard = fade(
      p2In,
      rbox(rLeft, 34, 220, 232, 6, COLOR.faint, `fill-opacity="0.12" stroke="${COLOR.faint}" stroke-width="0.95"`) +
        label(rLeft + 12, 52, DAY2_CONTROLS.title, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
        label(rLeft + 208, 52, DAY2_CONTROLS.cohort, { anchor: 'end', color: COLOR.soft, role: 'meta' }) +
        panelGrid(rLeft, rXs) +
        rXs
          .map((x, i) =>
            mouseBar(
              x,
              floor,
              unit,
              21,
              day2Mice[i],
              DAY2_CONTROLS.groups[i][1],
              phaseOut(time, CHECK + 2.85 + 0.22 * i, CHECK + 3.55 + 0.22 * i),
              i === 3 ? COLOR.pink : COLOR.dim,
              i === 3
            )
          )
          .join('') +
        dotRow(211, rLeft, { en: 'Tone', ko: '소리' }, rXs, DAY2_CONTROLS.tone) +
        label(rLeft + 46, 235.5, { en: 'Chamber', ko: '방' }, { anchor: 'end', color: COLOR.soft, role: 'meta' }) +
        rXs
          .map((x, i) =>
            rbox(x - 14, 224.5, 28, 15, 3.5, COLOR.faint, `fill-opacity="${i === 3 ? '0.45' : '0.28'}"`) +
            label(x, 235.5, DAY2_CONTROLS.rooms[i], {
              anchor: 'middle',
              color: i === 3 ? COLOR.ink : COLOR.soft,
              extra: 'style="font-size:9.5px;font-weight:500"',
            })
          )
          .join('') +
        fade(
          phaseOut(time, CHECK + 4.1, CHECK + 4.6),
          label(rLeft + 110, 255, { en: 'Higher with tone than chamber alone', ko: '방만 넣을 때보다 소리 회상 시 증가' }, { anchor: 'middle', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' })
        )
    )

    return (
      label(14, 21, { en: 'DCN Fos checked in larger mouse cohorts', ko: '더 많은 마우스에서 다시 확인한 DCN의 Fos' }, { color: COLOR.ink, role: 'head' }) +
      label(466, 21, { en: 'In situ hybridization', ko: '제자리 혼성화 검증' }, { anchor: 'end', color: COLOR.soft, role: 'meta' }) +
      leftCard +
      rightCard +
      label(14, 287, { en: 'One dot = one mouse', ko: '점 하나가 마우스 한 마리' }, { role: 'meta' }) +
      label(466, 287, { en: 'Dashed line: home cage (1x), mean +/- SEM', ko: '점선: 대조군 평균 (1x), 평균과 표준오차' }, { anchor: 'end', role: 'meta' })
    )
  }

  /** Act 4: Single-cell atlas of DCN -> Oligodendrocyte myelin spotlight -> Inh-Kit subtype zoom. */
  function nuclei(time: number): string {
    const appear = phase(time, NUCLEI, NUCLEI + 0.65)
    const oligoFocus = phaseInOut(time, OLIGO, OLIGO + 0.65) * (1 - phaseInOut(time, INHIBITORY - 0.3, INHIBITORY + 0.25))
    const apart = phaseInOut(time, INHIBITORY, INHIBITORY + 1.15)
    const rest = 1 - phaseInOut(time, INHIBITORY - 0.25, INHIBITORY + 0.35)
    const barGrow = phaseOut(time, NUCLEI + 0.9, NUCLEI + 2.1)
    const kitOn = phaseOut(time, INHIBITORY + 1.35, INHIBITORY + 2.0)

    const baseShade = [0.82, 0.82, 0.8, 0.48, 0.48, 0.48]
    const smallInh = (s: number, [x, y]: Point): Point => {
      const [cx, cy] = [[84, 166], [108, 148], [98, 208]][s]
      const { at } = SUBTYPES[s]
      return [mix(cx + (x - at[0]) * 0.34, x, apart), mix(cy + (y - at[1]) * 0.3, y, apart)]
    }

    // Left panel: DCN single-cell cluster map card (x=14..266, y=34..268)
    let mapMarkup = rbox(14, 34, 252, 234, 6, COLOR.faint, `fill-opacity="0.11" stroke="${COLOR.faint}" stroke-width="0.95"`)

    if (rest > 0) {
      cells.forEach((points, t) => {
        if (!points.length) return
        const isOligo = t === 0
        const op = isOligo ? baseShade[t] * rest : mix(baseShade[t], 0.22, oligoFocus) * rest
        mapMarkup += dots(points, 1.65, COLOR.ink, `opacity="${op.toFixed(2)}"`)
        if (isOligo && oligoFocus > 0) {
          mapMarkup += fade(oligoFocus * rest, dots(points, 1.72, COLOR.pink))
        }
      })
    }

    inhibitory.forEach((points, s) => {
      const moved = points.map((p) => smallInh(s, p))
      const dimOp = mix(0.82, 0.22, oligoFocus)
      const finalOp = s === 1 ? dimOp : mix(dimOp, 0.38, kitOn)
      mapMarkup += dots(moved, 1.65, COLOR.ink, `opacity="${finalOp.toFixed(2)}"`)
      if (s === 1) mapMarkup += fade(kitOn, dots(moved, 1.75, COLOR.pink))
    })

    // Cluster labels (all cell types vs inhibitory subtypes)
    mapMarkup += fade(
      rest,
      TYPES.map(({ name }, t) => {
        const isOligo = t === 0
        const col = isOligo && oligoFocus > 0.35 ? COLOR.pink : COLOR.ink
        const op = isOligo ? 1 : mix(1, 0.35, oligoFocus)
        return fade(
          op,
          label(TYPE_LABELS[t][0], TYPE_LABELS[t][1], name, {
            anchor: 'middle',
            color: col,
            extra: `style="font-size:10.5px;font-weight:${isOligo && oligoFocus > 0.35 ? '600' : '500'}" ${HALO}`,
          })
        )
      }).join('')
    )
    mapMarkup += fade(
      phaseOut(time, INHIBITORY + 0.85, INHIBITORY + 1.3),
      SUBTYPES.map(({ name }, s) =>
        label([76, 196, 152][s], [94, 78, 246][s], name, {
          anchor: 'middle',
          color: s === 1 ? COLOR.pink : COLOR.ink,
          extra: `style="font-size:11px;font-weight:${s === 1 ? '700' : '500'}" ${HALO}`,
        })
      ).join('')
    )

    // Right panel card (x=276..466, y=34..268)
    const rx = 276
    const rw = 190
    const inL = rx + 12
    const inR = rx + rw - 12
    const trackW = inR - inL
    let rightCard = rbox(rx, 34, rw, 234, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.95"`)

    // Stage 4A right content: 6 cell-type changed gene counts
    const stage4aOp = rest * (1 - oligoFocus) * phase(time, NUCLEI + 0.45, NUCLEI + 0.9)
    rightCard += fade(
      stage4aOp,
      label(inL, 53, { en: 'Changed genes per cell type', ko: '세포별 변화 유전자 수' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
        TYPES.map(({ name, genes }, t) => {
          const y = 76 + 31 * t
          const w = Math.max(2, (genes / 2106) * trackW * barGrow)
          return (
            label(inL, y, name, { color: t < 2 ? COLOR.ink : COLOR.soft, extra: `style="font-size:10.5px;font-weight:${t < 2 ? '600' : '400'}"` }) +
            label(inR, y, genes.toLocaleString('en-US'), { anchor: 'end', color: t === 0 ? COLOR.pink : COLOR.soft, role: 'meta', extra: t === 0 ? 'style="font-weight:600"' : '' }) +
            rbox(inL, y + 6, trackW, 7.5, 2.5, COLOR.faint, 'fill-opacity="0.35"') +
            rbox(inL, y + 6, w, 7.5, 2.5, t === 0 ? COLOR.pink : t < 3 ? COLOR.ink : COLOR.soft)
          )
        }).join('')
    )

    // Stage 4B right content: Oligodendrocyte myelin spotlight (Recall > Learning)
    const myelinGrow = phaseOut(time, OLIGO + 0.55, OLIGO + 1.55)
    const recallGlow = phaseOut(time, OLIGO + 1.1, OLIGO + 1.9)
    rightCard += fade(
      oligoFocus,
      label(inL, 53, 'Oligodendrocyte', { color: COLOR.pink, extra: 'style="font-size:12px;font-weight:700"' }) +
        label(inR, 53, { en: '2,106 genes', ko: '2,106개 (최다)' }, { anchor: 'end', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' }) +
        label(inL, 69, { en: 'Cells that make myelin insulation', ko: '신경섬유를 감싸는 수초 생성 세포' }, { color: COLOR.soft, role: 'meta' }) +
        // Clean vector myelinated axon schematic
        rbox(inL, 82, trackW, 64, 5, COLOR.bg, `fill-opacity="0.48" stroke="${COLOR.faint}" stroke-width="0.85"`) +
        line(`M${inL + 10} 112H${inR - 10}`, COLOR.soft, 2.2) +
        [0, 1, 2]
          .map((seg) => {
            const sx = inL + 18 + seg * 46
            return (
              rbox(
                sx,
                102.5,
                38,
                19,
                5,
                COLOR.pink,
                `fill-opacity="${mix(0.18, 0.42, recallGlow).toFixed(2)}" stroke="${COLOR.pink}" stroke-opacity="${mix(0.55, 0.95, recallGlow).toFixed(2)}" stroke-width="1.1"`
              ) + line(`M${sx + 6} 107.5H${sx + 32}M${sx + 6} 116.5H${sx + 32}`, COLOR.ink, 0.8, 'opacity="0.32"')
            )
          })
          .join('') +
        label(inL + 10, 138, { en: 'Nerve fiber', ko: '신경섬유' }, { color: COLOR.dim, role: 'meta' }) +
        label(inR - 10, 138, { en: 'Myelin sheath', ko: '수초' }, { anchor: 'end', color: COLOR.pink, role: 'meta' }) +
        // Myelin-related gene activity: Learning vs Recall
        label(inL, 168, { en: 'Myelin-related gene activity', ko: '수초 관련 유전자 활동' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
        label(inL, 188, { en: 'After learning', ko: '학습 뒤' }, { color: COLOR.soft, role: 'meta' }) +
        label(inR, 188, { en: 'Lower', ko: '낮음' }, { anchor: 'end', color: COLOR.soft, role: 'meta' }) +
        rbox(inL, 194, trackW, 8.5, 2.5, COLOR.faint, 'fill-opacity="0.35"') +
        rbox(inL, 194, Math.max(2, trackW * 0.46 * myelinGrow), 8.5, 2.5, COLOR.soft) +
        label(inL, 222, { en: 'After recall', ko: '회상 뒤' }, { color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' }) +
        label(inR, 222, { en: 'Higher', ko: '더 활발' }, { anchor: 'end', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' }) +
        rbox(inL, 228, trackW, 8.5, 2.5, COLOR.faint, 'fill-opacity="0.35"') +
        rbox(inL, 228, Math.max(2, trackW * 0.88 * recallGlow), 8.5, 2.5, COLOR.pink) +
        label(inL, 256, { en: 'Higher after recall than learning', ko: '학습 뒤보다 회상 뒤에 더 활발' }, { color: COLOR.soft, role: 'meta' })
    )

    // Stage 4C right content: Inhibitory neuron subtypes (Inh-Kit vs Inh-Zfhx4)
    const inhPanelOp = phaseOut(time, INHIBITORY + 0.9, INHIBITORY + 1.4)
    rightCard += fade(
      inhPanelOp,
      label(inL, 53, { en: 'Inhibitory neurons (Inh-DCN)', ko: '억제 신경세포 (Inh-DCN)' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
        label(inL, 69, { en: 'Cells that quiet other nerve cells', ko: '다른 신경세포의 활동을 억제' }, { color: COLOR.soft, role: 'meta' }) +
        range(2)
          .map((c) => {
            const topY = 94 + 76 * c
            const grow = phaseOut(time, INHIBITORY + 1.4 + 0.45 * c, INHIBITORY + 2.3 + 0.45 * c)
            return (
              label(inL, topY, CONDITIONS[c + 1], { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
              [1, 0]
                .map((s, k) => {
                  const rowY = topY + 18 + 27 * k
                  const val = SUBTYPES[s].genes[c]
                  const w = Math.max(2, (val / 445) * trackW * grow)
                  const isKit = s === 1
                  return (
                    label(inL, rowY, SUBTYPES[s].name, { color: isKit ? COLOR.pink : COLOR.soft, extra: `style="font-size:10.5px;font-weight:${isKit ? '600' : '400'}"` }) +
                    label(inR, rowY, String(val), { anchor: 'end', color: isKit ? COLOR.pink : COLOR.soft, role: 'meta', extra: isKit ? 'style="font-weight:600"' : '' }) +
                    rbox(inL, rowY + 5, trackW, 7.5, 2.5, COLOR.faint, 'fill-opacity="0.35"') +
                    rbox(inL, rowY + 5, w, 7.5, 2.5, isKit ? COLOR.pink : COLOR.soft)
                  )
                })
                .join('')
            )
          })
          .join('') +
        line(`M${inL} 240H${inR}`, COLOR.faint, 0.8) +
        label(inL, 256, { en: 'Inh-Piezo2: 0 changed genes', ko: 'Inh-Piezo2: 변화 유전자 0개' }, { color: COLOR.dim, role: 'meta' })
    )

    const headTag =
      fade(1 - oligoFocus - inhPanelOp, label(466, 21, { en: '6 major cell types', ko: '주요 세포 6종' }, { anchor: 'end', color: COLOR.soft, role: 'meta' })) +
      fade(oligoFocus, label(466, 21, { en: 'Oligodendrocyte focus', ko: 'Oligodendrocyte 집중' }, { anchor: 'end', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' })) +
      fade(inhPanelOp, label(466, 21, { en: 'Inh-Kit concentrates changes', ko: 'Inh-Kit에 변화 집중' }, { anchor: 'end', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' }))

    return fade(
      appear,
      label(14, 21, { en: 'Cells of the DCN, measured one by one', ko: 'DCN 세포를 하나씩 측정한 단일세포 지도' }, { color: COLOR.ink, role: 'head' }) +
        headTag +
        mapMarkup +
        rightCard +
        label(14, 287, { en: 'One dot = one cell', ko: '점 하나가 세포 하나' }, { role: 'meta' }) +
        label(466, 287, { en: 'Single-cell profile of DCN', ko: 'DCN 단일세포 전사체 분석' }, { anchor: 'end', color: COLOR.dim, role: 'meta' })
    )
  }

  /** Act 5: Grm5 (mGluR5) in Inh-Kit cells, brain tissue validation, and study scope/limits. */
  function grm5(time: number): string {
    const lit = phaseOut(time, GRM + 0.6, GRM + 1.5)
    const confirmOp = phaseOut(time, CONFIRM - 0.3, CONFIRM + 0.35)
    const scopeOp = phaseOut(time, SCOPE, SCOPE + 0.7)
    const floor = 238
    const unit = 44

    // Top 3 Inh-Kit single-cell cluster cards (y=32..106)
    const topCards = COL_X.map((cx, g) => {
      const cardX = cx - 71
      const pct = Math.round(GRM5_SHARE[g] * 100)
      const place = ({ p }: { p: Point }): Point => [cx + p[0], 77 + p[1]]
      return (
        rbox(cardX, 32, 142, 74, 6, COLOR.faint, `fill-opacity="0.12" stroke="${g > 0 && lit > 0.5 ? COLOR.pink : COLOR.faint}" stroke-opacity="${g > 0 && lit > 0.5 ? '0.45' : '0.95'}" stroke-width="0.95"`) +
        label(cardX + 10, 48, CONDITIONS[g], { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
        fade(
          lit,
          label(cardX + 132, 48, `${pct}%`, {
            anchor: 'end',
            color: g > 0 ? COLOR.pink : COLOR.soft,
            role: 'meta',
            extra: g > 0 ? 'style="font-weight:600"' : '',
          })
        ) +
        dots(kit[g].map(place), 1.95, COLOR.ink, `opacity="${mix(0.62, 0.28, lit).toFixed(2)}"`) +
        fade(lit, dots(kit[g].filter((c) => c.high).map(place), 2.05, COLOR.pink))
      )
    }).join('')

    // Middle-lower brain tissue verification cards (y=130..260)
    const tissueCards = fade(
      confirmOp,
      VERIFIED.map((panel, p) => {
        const cardX = p ? 246 : 14
        const middle = cardX + 110
        const xs = [-60, 0, 60].map((d) => middle + d)
        return (
          rbox(cardX, 130, 220, 130, 6, COLOR.faint, `fill-opacity="0.12" stroke="${COLOR.faint}" stroke-width="0.95"`) +
          label(middle, 145, panel.name, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
          label(middle, 159, panel.result, { anchor: 'middle', color: panel.pink ? COLOR.pink : COLOR.soft, role: 'meta', extra: panel.pink ? 'style="font-weight:600"' : '' }) +
          line(`M${cardX + 22} ${floor}H${cardX + 198}`, COLOR.dim, 1) +
          line(`M${cardX + 22} ${floor - unit}H${cardX + 198}`, COLOR.dim, 0.9, 'stroke-dasharray="2 3"') +
          label(cardX + 19, floor - unit + 3.5, '1x', { anchor: 'end', color: COLOR.dim, role: 'meta' }) +
          xs
            .map((x, i) =>
              mouseBar(
                x,
                floor,
                unit,
                25,
                verified[p][i],
                panel.groups[i][1],
                phaseOut(time, CONFIRM + 0.25 + 0.22 * i, CONFIRM + 1.05 + 0.22 * i),
                i > 0 && panel.pink ? COLOR.pink : COLOR.dim,
                i > 0 && panel.pink
              ) + label(x, floor + 14, SHORT[i], { anchor: 'middle', color: COLOR.soft, role: 'meta' })
            )
            .join('')
        )
      }).join('')
    )

    // Bottom scope & limits strip (y=268..292)
    const scopeStrip = fade(
      scopeOp,
      rbox(14, 268, 452, 24, 5, COLOR.faint, `fill-opacity="0.18" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        rbox(20, 272, 48, 16, 4, COLOR.dim, 'fill-opacity="0.28"') +
        label(44, 283.2, { en: 'Limits', ko: '연구 한계' }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
        label(
          76,
          283.5,
          {
            en: 'Maps gene changes, not causal proof; male mice; scRNA lacked Fos',
            ko: '인과 미증명, 수컷 마우스 분석, 단일세포에서 Fos와 단독 자극 대조군 없음',
          },
          { color: COLOR.soft, role: 'meta' }
        )
    )

    return (
      label(14, 21, { en: 'Grm5 (mGluR5) rises in Inh-Kit cells', ko: 'Inh-Kit 세포에서 늘어난 Grm5 (mGluR5)' }, { color: COLOR.ink, role: 'head' }) +
      label(466, 21, { en: 'Pink: high Grm5', ko: '분홍: Grm5 높음' }, { anchor: 'end', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' }) +
      topCards +
      label(14, 121, { en: 'One dot = one cell', ko: '점 하나가 세포 하나' }, { role: 'meta' }) +
      label(
        466,
        121,
        { en: 'Grm5 encodes mGluR5 (synaptic connection signaling)', ko: 'Grm5는 신경세포 연결 세기 조절 단백질 mGluR5 암호화' },
        { anchor: 'end', color: COLOR.soft, role: 'meta' }
      ) +
      tissueCards +
      scopeStrip
    )
  }

  function draw(time: number, includeDefs = true): string {
    let out = includeDefs ? `<defs>${DEFS}</defs>` : ''
    if (time < TAKE + 0.7) out += fade(1 - phaseInOut(time, TAKE + 0.1, TAKE + 0.65), protocol(time))
    if (time >= TAKE + 0.3 && time < CHECK + 0.3)
      out += fade(1 - phaseInOut(time, CHECK - 0.4, CHECK + 0.2), sections(time))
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
      if (time < RECALL) return { en: 'Day 1: mice learn a 30 s tone paired with a 2 s stimulus', ko: '첫째 날: 30초 소리와 마지막 2초 자극의 짝을 5회 학습' }
      if (time < SECTION) return { en: 'Day 2: tone alone in a new chamber triggers fear recall', ko: '다음 날: 다른 방에서 소리만 들려주어 학습한 기억 회상' }
      if (time < FOS) return { en: 'Spatial spots map gene activity across the cerebellum', ko: '세 조건의 소뇌 단면을 수천 개 지점으로 나누어 측정' }
      if (time < NPAS4) return { en: 'Fos, Junb, Egr1 rise in DCN after both learning and recall', ko: 'Fos, Junb, Egr1은 학습 뒤와 회상 뒤 모두 DCN에서 증가' }
      if (time < CHECK) return { en: 'Npas4 increases in the DCN only after fear learning', ko: 'Npas4는 학습 뒤에만 DCN에서 뚜렷하게 증가' }
      if (time < NUCLEI) return { en: 'Checked in more mice: paired tone and recall raise DCN Fos', ko: '더 많은 마우스 검증: 짝 학습과 회상 때 DCN Fos 최고' }
      if (time < OLIGO) return { en: 'Single-cell map of DCN: gene changes vary by cell type', ko: 'DCN 세포 하나씩 측정: 세포 종류마다 유전자 변화 차이' }
      if (time < INHIBITORY) return { en: 'Oligodendrocytes change most; myelin genes peak at recall', ko: 'Oligodendrocyte 변화 최다, 수초 유전자는 회상 뒤 더 활발' }
      if (time < GRM) return { en: 'Among inhibitory neurons, changes center on Inh-Kit cells', ko: 'Inhibitory neuron 중 변화는 Inh-Kit 세포에 집중' }
      if (time < CONFIRM) return { en: 'Grm5 (mGluR5) rises in Inh-Kit after learning and recall', ko: 'Inh-Kit에서 가장 크게 늘어난 Grm5 (mGluR5 암호화)' }
      if (time < SCOPE) return { en: 'Brain tissue confirms ~1.2x more Grm5 only with Kit', ko: '뇌 조직 재측정: Kit이 있는 억제 신경세포만 Grm5 약 1.2배' }
      return { en: 'Maps where genes change; causal proof still needs testing', ko: '유전자 변화 위치 규명, 기억 형성 인과는 후속 검증 필요' }
    },
  }
}
