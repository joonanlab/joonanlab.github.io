/**
 * USP15 dosage in human brain organoids, after Park et al. (2026), Molecules and Cells.
 *
 * 1. Molecular mechanism & isogenic CRISPR editing: USP15 removes ubiquitin tags that mark
 *    proteins for breakdown. An autism-associated variant shifts the translation start site.
 *    Editing only USP15 in one human stem cell line yields WT (0 altered, full protein),
 *    Het (1 altered, reduced protein), and Hom (2 altered, no protein).
 * 2. Brain organoid growth & rosette architecture: the three lines grow into cortical brain
 *    organoids over 107 days with neural rosettes. Day 100 cross-sectional area (Fig. 1B) is
 *    5.9 mm² (WT), 5.0 mm² (Het), and 6.9 mm² (Hom). On day 107, 62,897 single cells are
 *    profiled by scRNA-seq (6 pooled organoids per genotype from one round of growth).
 * 3. Single-cell composition (Fig. 2F): progenitors drop in Het (29% vs 47% in WT) but remain
 *    high in Hom (57%). Dividing progenitors drop to 2% in both Het and Hom (vs 8% in WT).
 * 4. RNA pseudotime to corticothalamic projection neurons (CThPN, lineage 3, Fig. 3F): Het
 *    cells advance further toward neurons than WT, whereas Hom cells stall earlier than WT
 *    and show abnormal HOX gene family activation (Hom is not simply a stronger Het).
 * 5. Day 100 synaptic puncta (Fig. 1G), RNA-synapse paradox, and autism gene overlap: SYN1
 *    puncta stay similar (~52 / 200 µm), while PSD95 (34 / 20 / 23) and paired SYN1+PSD95
 *    sites (5 / 3 / 3) drop in both Het and Hom. Yet Het deep-layer projection neurons raise
 *    synapse-gene RNA (enriched for known autism genes) without forming more synapses.
 */
import {
  COLOR, HALO, arrow, clamp, dots, easeOutBack, label, line, mix, n1, normal, phase, phaseInOut, phaseOut,
  placeMotif, range, shuffle, type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_ORGANOID_3D, MOTIF_ORGANOID_ROSETTE, MOTIF_SYNAPSE_ACTIVE } from './motifs/organoid'

const MONO = 'font-family:var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)'

const DEFS =
  MOTIF_ORGANOID_3D +
  MOTIF_ORGANOID_ROSETTE +
  MOTIF_SYNAPSE_ACTIVE +
  `<linearGradient id="usp15-rail-fade" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `<stop offset="12%" stop-color="${COLOR.faint}" stop-opacity="0.85"/>` +
  `<stop offset="88%" stop-color="${COLOR.faint}" stop-opacity="0.85"/>` +
  `<stop offset="100%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `</linearGradient>` +
  `<linearGradient id="usp15-kde-ink" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0%" stop-color="${COLOR.ink}" stop-opacity="0.22"/>` +
  `<stop offset="100%" stop-color="${COLOR.ink}" stop-opacity="0.02"/>` +
  `</linearGradient>` +
  `<linearGradient id="usp15-kde-pink" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0.26"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0.02"/>` +
  `</linearGradient>` +
  `<radialGradient id="usp15-syn-glow" cx="50%" cy="50%" r="50%">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0.42"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0"/>` +
  `</radialGradient>`

interface Line {
  code: string
  allele: Bilingual
  proteinLabel: Bilingual
  /** Copies of USP15 with the start-site variant. */
  altered: number
  /** Simulated protein pips out of 8 (WT full, Het reduced, Hom none; Supp. Fig. 2B). */
  protein: number
  /** Cross-sectional area of an organoid on day 100, in mm² (Fig. 1B). */
  size: number
  /** Out of 100 cells (Fig. 2F). Cycling cells are among the progenitors. */
  progenitors: number
  cycling: number
  /** Cells in pseudotime bins two units wide, in percent (lineage 3, Fig. 3F). */
  density: number[]
  /** Puncta along 200 µm of dendrite (Fig. 1G); `paired` have SYN1 and PSD95 together. */
  psd95: number
  paired: number
}

const LINES: Line[] = [
  {
    code: 'WT',
    allele: { en: 'None altered', ko: '변이 없음' },
    proteinLabel: { en: 'Full', ko: '정상' },
    altered: 0,
    protein: 8,
    size: 5.9,
    progenitors: 47,
    cycling: 8,
    density: [7.5, 6, 6.2, 16.6, 8.3, 4.3, 5.5, 6.7, 10.4, 9.4, 12.1, 7],
    psd95: 34,
    paired: 5,
  },
  {
    code: 'Het',
    allele: { en: 'One altered', ko: '한 벌 변이' },
    proteinLabel: { en: 'Reduced', ko: '감소' },
    altered: 1,
    protein: 4,
    size: 5.0,
    progenitors: 29,
    cycling: 2,
    density: [2.8, 0.9, 5.1, 7.3, 2.6, 3.3, 3.5, 4.6, 10.2, 13.3, 29.8, 16.6],
    psd95: 20,
    paired: 3,
  },
  {
    code: 'Hom',
    allele: { en: 'Both altered', ko: '두 벌 변이' },
    proteinLabel: { en: 'None', ko: '없음' },
    altered: 2,
    protein: 0,
    size: 6.9,
    progenitors: 57,
    cycling: 2,
    density: [3.1, 0.4, 18.7, 28.1, 7.5, 6.2, 3.9, 5.8, 8.9, 8.3, 6.4, 2.6],
    psd95: 23,
    paired: 3,
  },
]

const CELLS = 100
const PROTEIN = 8
const SYN1 = 52
/** Cells of each row shown on the pseudotime trajectory. */
const ON_PATH = 60
/** Pseudotime threshold where progenitors transition toward young neurons. */
const NEURON = 13.5
const DAYS = 107

/** Shared lane geometry for Acts 2–4 (three horizontal lanes for WT, Het, Hom). */
const LANE = { x: 14, w: 452, top: 46, pitch: 78, h: 72, divX: 114 }
const DISH = { growX: 196, asideX: 152, cy: 36, r: 25.5 }
const GRID = { x: 196, y: 17, stepX: 8.7, stepY: 9.4, rows: 5 }
const PATH = { x: 128, w: 324, baseY: 57, binW: 7.2, up: 4.8 }
const SYN = { top: 36, pitch: 52, h: 48, trackX: 104, trackW: 280, shaftOffY: 36 }

/** Timeline in seconds (~41.0s = 1.58x of original 26.0s). */
const T_EDIT = 3.4
const T_LOSE = 4.9
const T_GROW = 8.2
const T_GROWN = 13.0
const T_SORT = 15.8
const T_STAT = 17.8
const T_PATH = 22.8
const T_MEDIAN = 25.0
const T_HOX = 27.5
const T_SYN = 30.8
const T_PAIR = 33.4
const T_PARADOX = 35.4
const T_AUTISM = 36.8
const T_CAVEAT = 38.2
const END = 41.0

type Point = [number, number]

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

/** Smooth closed KDE silhouette path from 12 density bins. */
function densityPath(bins: number[], x0: number, w: number, baseY: number, maxH: number): { fill: string; stroke: string } {
  const peak = 30 // Fixed scale across WT/Het/Hom so peak heights are directly comparable
  const step = w / bins.length
  const pts: Point[] = [
    [x0, baseY],
    ...bins.map((v, i): Point => [x0 + step * (i + 0.5), baseY - (v / peak) * maxH]),
    [x0 + w, baseY],
  ]
  let stroke = `M${n1(pts[0][0])} ${n1(pts[0][1])}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[Math.min(pts.length - 1, i + 2)]
    const c1x = p1[0] + (p2[0] - p0[0]) / 6
    const c1y = Math.min(baseY, p1[1] + (p2[1] - p0[1]) / 6)
    const c2x = p2[0] - (p3[0] - p1[0]) / 6
    const c2y = Math.min(baseY, p2[1] - (p3[1] - p1[1]) / 6)
    stroke += `C${n1(c1x)} ${n1(c1y)},${n1(c2x)} ${n1(c2y)},${n1(p2[0])} ${n1(p2[1])}`
  }
  const fill = `${stroke}L${n1(x0 + w)} ${n1(baseY)}L${n1(x0)} ${n1(baseY)}Z`
  return { fill, stroke }
}

/** PSD95 postsynaptic ring and co-localized SYN1 + PSD95 active synapse. */
const ring = (x: number, y: number, color: string, r = 2.3) =>
  `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" fill="${COLOR.bg}" stroke="${color}" stroke-width="1.2"/>`

const pairedSynapse = (x: number, y: number, color: string, scale = 1, glowOp = 0) =>
  (glowOp > 0.01 ? `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(8.2 * scale)}" fill="url(#usp15-syn-glow)" opacity="${glowOp.toFixed(2)}"/>` : '') +
  ring(x, y, color, 4.1 * scale) +
  dots([[x, y]], 2.1 * scale, color)

export function create(random: Random): Scene {
  const rows = LINES.map((group, g) => {
    const laneTop = LANE.top + LANE.pitch * g
    const synTop = SYN.top + SYN.pitch * g
    const radius = DISH.r * Math.sqrt(group.size / LINES[0].size)

    // Cells packed inside the organoid around three neural rosettes.
    const turn = 2 * Math.PI * random()
    const places = range(CELLS).map((i): Point => {
      const r = Math.sqrt((i + 0.5) / CELLS)
      const a = turn + 2.39996 * i
      return [r * Math.cos(a), r * Math.sin(a)]
    })
    const rosettes = range(3).map((i): Point => [
      0.48 * Math.cos(turn + 2.0944 * i),
      0.48 * Math.sin(turn + 2.0944 * i),
    ])
    const depth = places.map(([x, y]) => Math.min(...rosettes.map((c) => Math.hypot(x - c[0], y - c[1]))))
    const inner = range(CELLS).sort((a, b) => depth[a] - depth[b])
    const early = shuffle(inner.slice(0, group.progenitors), random)
    const late = shuffle(inner.slice(group.progenitors), random)

    // Pseudotime sampled at stratified quantiles of the published Fig. 3F density.
    const total = group.density.reduce((a, b) => a + b, 0)
    const pseudotime = range(ON_PATH).map((i) => {
      let left = ((i + 0.2 + 0.6 * random()) / ON_PATH) * total
      let bin = 0
      while (bin < group.density.length - 1 && left > group.density[bin]) {
        left -= group.density[bin]
        bin++
      }
      return 2 * (bin + left / group.density[bin])
    })

    const unitX = PATH.w / 24
    const height = new Map<number, number>()
    const spots = pseudotime.map((t): Point => {
      const bin = clamp(Math.floor((t * unitX) / PATH.binW), 0, Math.floor(PATH.w / PATH.binW) - 1)
      const level = height.get(bin) ?? 0
      height.set(bin, level + 1)
      return [PATH.x + PATH.binW * (bin + 0.5), -PATH.up * (level + 0.5)]
    })
    const young = pseudotime.filter((t) => t < NEURON).length

    const cells = [...early, ...late].map((placeIdx, i) => {
      const neuron = i >= group.progenitors
      const k = neuron ? i - group.progenitors + young : i
      const spot = (neuron ? k < ON_PATH : k < young) ? spots[k] : null
      const rank = i - group.progenitors
      return {
        place: places[placeIdx],
        born: placeIdx / CELLS,
        neuron,
        turns: neuron ? (rank < 43 ? mix(0.28, 0.56, random()) : mix(0.58, 0.94, random())) : Infinity,
        cycling: i < group.cycling,
        grid: [GRID.x + GRID.stepX * Math.floor(i / GRID.rows), laneTop + GRID.y + GRID.stepY * (i % GRID.rows)] as Point,
        spot,
        wait: random(),
      }
    })

    // Synaptic puncta along a 200 µm dendrite (Fig. 1G).
    const gap = SYN.trackW / group.psd95
    const post = range(group.psd95).map((i) => SYN.trackX + gap * (i + 0.28 + 0.44 * random()))
    const pairs = range(group.paired).map(
      (i) => post[Math.floor(((i + 0.25 + 0.5 * random()) / group.paired) * group.psd95)]
    )
    const free = SYN1 - group.paired
    const pre = range(free).map((i): Point => [
      SYN.trackX + (SYN.trackW / free) * (i + 0.5) + 0.7 * clamp(normal(random), -1.4, 1.4),
      -(i % 2 ? 17.5 : 12.2) - 1.4 * random(),
    ])

    const median = (pseudotime[ON_PATH / 2 - 1] + pseudotime[ON_PATH / 2]) / 2
    const kde = densityPath(group.density, PATH.x, PATH.w, laneTop + PATH.baseY, 41)

    return { ...group, g, laneTop, synTop, radius, rosettes, cells, median, kde, post, pairs, pre }
  })

  type Row = (typeof rows)[number]
  const unitX = PATH.w / 24
  const medianX = (row: Row) => PATH.x + unitX * row.median

  // ---------------------------------------------------------------------------
  // ACT 1: Molecular mechanism (USP15 deubiquitination) & isogenic CRISPR editing
  // ---------------------------------------------------------------------------
  function act1(time: number): string {
    const shown = phaseOut(time, 0, 0.35) * (1 - phaseInOut(time, T_GROW - 0.5, T_GROW + 0.1))
    if (shown <= 0) return ''

    const mechIn = phaseOut(time, 0.15, 0.75)
    const dock = phaseInOut(time, 0.75, 1.65)
    const detach = phaseInOut(time, 1.65, 2.65)
    const outcomeIn = phaseOut(time, 2.0, 2.8)
    const edit = phaseInOut(time, T_EDIT, T_EDIT + 0.95)
    const gridIn = phaseOut(time, 0.35, 0.9)

    let out =
      label(14, 21, 'USP15', { color: COLOR.ink, role: 'head' }) +
      label(64, 21, { en: 'Ubiquitin tag removal & isogenic editing', ko: '유비퀴틴 표시 제거와 유전자 편집' }, { role: 'meta', color: COLOR.soft }) +
      `<rect x="14" y="29" width="452" height="1" rx="0.5" fill="url(#usp15-rail-fade)"/>`

    // Top mechanism panel: protein + Ub chain + USP15 enzyme detaching a Ub tag
    const cardY = 36
    const cardH = 68
    out += fade(
      mechIn,
      rbox(14, cardY, 452, cardH, 6, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        // Target protein capsule
        rbox(24, cardY + 18, 74, 26, 6, COLOR.faint, `fill-opacity="0.55" stroke="${COLOR.soft}" stroke-width="1"`) +
        label(61, cardY + 34.5, { en: 'Protein', ko: '표적 단백질' }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
        // Linkers between protein and Ub chain
        line(`M98 ${cardY + 31}H110`, COLOR.pink, 1.4, 'opacity="0.85"') +
        line(`M126 ${cardY + 31}H134`, COLOR.pink, 1.4, 'opacity="0.85"') +
        fade(1 - detach, line(`M150 ${cardY + 31}H158`, COLOR.pink, 1.4, 'opacity="0.85"')) +
        // Static Ub tags #1 & #2
        [110, 134].map((ux) =>
          rbox(ux, cardY + 23.5, 16, 15, 4, COLOR.pink, 'fill-opacity="0.9"') +
          label(ux + 8, cardY + 34, 'Ub', { anchor: 'middle', color: COLOR.bg, extra: `style="${MONO};font-size:8px;font-weight:700"` })
        ).join('') +
        // Terminal Ub tag #3 detached smoothly by USP15
        (() => {
          const ux = mix(158, 196, detach)
          const uy = mix(cardY + 23.5, cardY + 9, detach)
          return (
            rbox(ux, uy, 16, 15, 4, COLOR.pink, `fill-opacity="${mix(0.95, 0.72, detach).toFixed(2)}"`) +
            label(ux + 8, uy + 10.5, 'Ub', { anchor: 'middle', color: COLOR.bg, extra: `style="${MONO};font-size:8px;font-weight:700"` })
          )
        })() +
        // USP15 enzyme docking onto the terminal Ub linker and cleaving it
        (() => {
          const ex = mix(222, 166, dock) + mix(0, 15, detach)
          const ey = mix(cardY + 46, cardY + 41, dock) + mix(0, 3, detach)
          const enzymeArc = `M${n1(ex - 9)} ${n1(ey - 5)}A10 10 0 1 0 ${n1(ex + 9)} ${n1(ey - 5)}L${n1(ex)} ${n1(ey - 1)}Z`
          return (
            `<path d="${enzymeArc}" fill="${COLOR.ink}" fill-opacity="0.92"/>` +
            label(ex, ey + 14.5, 'USP15', { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:9.5px;font-weight:700"' })
          )
        })() +
        label(61, cardY + 12, { en: 'Ubiquitin tag (Ub)', ko: '유비퀴틴 표시 (Ub)' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:500"' }) +
        // Cleavage arrow to outcomes
        fade(
          outcomeIn,
          line(arrow([224, cardY + 34], [258, cardY + 34], 5), COLOR.soft, 1.2) +
            // Outcome 1: USP15 active -> protein kept
            rbox(266, cardY + 10, 190, 21, 5, COLOR.faint, `fill-opacity="0.34" stroke="${COLOR.dim}" stroke-width="0.8"`) +
            `<circle cx="277" cy="${cardY + 20.5}" r="3" fill="${COLOR.ink}"/>` +
            label(286, cardY + 24, { en: 'USP15 removes Ub: protein kept', ko: 'USP15 작동: 표시 제거, 단백질 유지' }, { color: COLOR.ink, extra: 'style="font-size:9.3px;font-weight:500"' }) +
            // Outcome 2: USP15 lost -> tag remains (breakdown)
            rbox(266, cardY + 37, 190, 21, 5, COLOR.pink, `fill-opacity="0.10" stroke="${COLOR.pink}" stroke-opacity="0.48" stroke-width="0.8"`) +
            `<circle cx="277" cy="${cardY + 47.5}" r="3" fill="${COLOR.pink}"/>` +
            label(286, cardY + 51, { en: 'Less USP15: marked for breakdown', ko: 'USP15 부족: 표시 남아 분해 표적화' }, { color: COLOR.pink, extra: 'style="font-size:9.3px;font-weight:500"' })
        )
    )

    // Bottom section: Isogenic editing of WT, Het, Hom from one stem cell line
    out += fade(
      gridIn,
      label(14, 121, { en: 'One human stem cell line, edited only in USP15', ko: '한 사람 줄기세포에서 USP15만 편집한 세 세포주' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
        label(142, 136, { en: '2 gene copies (start site)', ko: '유전자 두 벌 (개시 자리)' }, { role: 'meta', color: COLOR.dim }) +
        label(294, 136, { en: 'USP15 protein', ko: 'USP15 단백질' }, { role: 'meta', color: COLOR.dim }) +
        label(458, 136, { en: 'Level', ko: '단백질 양' }, { anchor: 'end', role: 'meta', color: COLOR.dim })
    )

    rows.forEach((row, idx) => {
      const ry = 142 + idx * 47
      const isAlt = row.altered > 0
      const accent = isAlt ? COLOR.pink : COLOR.ink
      const loseEnd = T_LOSE + 1.25
      const levelFade = phaseOut(time, T_LOSE + 0.4, loseEnd)

      // 2 gene copies with translation start-site arrow and variant block
      const copies = [0, 1].map((copy) => {
        const altered = copy >= 2 - row.altered
        const cy = ry + 13 + copy * 15
        const dimOp = altered ? mix(1, 0.36, edit) : 1
        // Start-site bent arrow
        const startArrow = `M144 ${cy + 1}V${cy - 4.5}H153M150.5 ${cy - 6.5}L153 ${cy - 4.5}L150.5 ${cy - 2.5}`
        return (
          rbox(142, cy, 124, 6, 2.5, COLOR.soft, `fill-opacity="${dimOp.toFixed(2)}"`) +
          line(startArrow, altered && edit > 0.5 ? COLOR.dim : COLOR.ink, 1, `opacity="${dimOp.toFixed(2)}"`) +
          (altered
            ? fade(
                edit,
                rbox(142, cy - 1.5 - 10 * (1 - edit), 15, 9, 2.5, COLOR.pink) +
                  label(149.5, cy + 5.5 - 10 * (1 - edit), '×', { anchor: 'middle', color: COLOR.bg, extra: 'style="font-size:8.5px;font-weight:700"' })
              )
            : '')
        )
      })

      // 8 protein pips + subtle immunoblot-style gauge
      const pips = range(PROTEIN).map((i) => {
        const delay = 0.1 * (PROTEIN - 1 - i)
        const left = i < row.protein ? 1 : 1 - phaseInOut(time, T_LOSE + delay, T_LOSE + delay + 0.45)
        const cx = 299 + i * 11.2
        const cy = ry + 22
        return (
          `<circle cx="${n1(cx)}" cy="${cy}" r="3.4" fill="${COLOR.faint}" fill-opacity="0.45"/>` +
          (left > 0.02
            ? `<circle cx="${n1(cx)}" cy="${cy}" r="${n1(3.4 * left)}" fill="${COLOR.ink}" opacity="${left.toFixed(2)}"/>`
            : '')
        )
      })

      out += fade(
        gridIn,
        rbox(14, ry, 452, 41, 6, COLOR.faint, `fill-opacity="0.12" stroke="${isAlt && edit > 0.4 ? COLOR.pink : COLOR.faint}" stroke-opacity="${isAlt && edit > 0.4 ? '0.35' : '0.8'}" stroke-width="0.9"`) +
          label(24, ry + 18, row.code, { color: edit > 0.25 ? accent : COLOR.ink, extra: 'style="font-size:12.5px;font-weight:700"' }) +
          fade(edit, label(24, ry + 32, row.allele, { role: 'meta', color: COLOR.soft })) +
          copies.join('') +
          pips.join('') +
          fade(
            isAlt ? levelFade : gridIn,
            label(458, ry + 25, row.proteinLabel, { anchor: 'end', color: isAlt ? COLOR.pink : COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' })
          )
      )
    })

    out += fade(
      phaseOut(time, T_EDIT + 0.2, T_EDIT + 0.9),
      label(14, 294, {
        en: 'Autism-linked variant shifts the start site (found in 1 copy in patient)',
        ko: '자폐 연구에서 찾은 변이는 단백질 개시 자리를 바꿈 (환자에서는 한 벌 변이)',
      }, { role: 'meta', color: COLOR.soft })
    )

    return fade(shown, out)
  }

  // ---------------------------------------------------------------------------
  // ACTS 2–4: Persistent 3-lane scaffold (Organoids -> Cell Matrix -> Pseudotime)
  // ---------------------------------------------------------------------------
  function laneScaffold(time: number): string {
    const shown = phaseInOut(time, T_GROW - 0.1, T_GROW + 0.45) * (1 - phaseInOut(time, T_SYN - 0.45, T_SYN + 0.1))
    if (shown <= 0) return ''

    let out = ''
    rows.forEach((row) => {
      const top = row.laneTop
      const isAlt = row.altered > 0
      const copies = [0, 1].map((copy) => {
        const altered = copy >= 2 - row.altered
        const cy = top + 30 + copy * 8.5
        return (
          rbox(22, cy, 44, 4.5, 2, COLOR.soft, `fill-opacity="${altered ? '0.35' : '0.9'}"`) +
          (altered ? rbox(22, cy - 0.5, 7, 5.5, 1.5, COLOR.pink) : '')
        )
      })
      const pips = range(PROTEIN).map((i) => {
        const filled = i < row.protein
        return `<circle cx="${n1(24 + i * 5.6)}" cy="${top + 54}" r="1.8" fill="${filled ? COLOR.ink : COLOR.faint}" opacity="${filled ? '0.95' : '0.65'}"/>`
      })

      out +=
        rbox(LANE.x, top, LANE.w, LANE.h, 6, COLOR.faint, `fill-opacity="0.10" stroke="${COLOR.faint}" stroke-width="0.85"`) +
        line(`M${LANE.divX} ${top + 8}V${top + LANE.h - 8}`, COLOR.faint, 0.85, 'opacity="0.75"') +
        label(21, top + 19, row.code, { color: isAlt ? COLOR.pink : COLOR.ink, extra: 'style="font-size:12px;font-weight:700"' }) +
        label(108, top + 18.5, row.allele, { anchor: 'end', role: 'meta', color: COLOR.soft, extra: 'style="font-size:9px"' }) +
        copies.join('') +
        label(72, top + 39, { en: 'gene', ko: '유전자' }, { color: COLOR.dim, extra: 'style="font-size:8.8px"' }) +
        pips.join('') +
        label(72, top + 57, 'USP15', { color: COLOR.dim, extra: 'style="font-size:8.8px"' })
    })

    return fade(shown, out)
  }

  /** Animated single cells, organoid silhouettes, and rosette lumens across Acts 2–4. */
  function cellsAndOrganoids(time: number): string {
    const shown = phaseInOut(time, T_GROW - 0.05, T_GROW + 0.45) * (1 - phaseInOut(time, T_SYN - 0.45, T_SYN + 0.1))
    if (shown <= 0) return ''

    const grown = phaseInOut(time, T_GROW + 0.15, T_GROWN)
    const aside = phaseInOut(time, T_SORT - 0.25, T_SORT + 0.75)
    const pathOut = phaseInOut(time, T_PATH - 0.15, T_PATH + 0.45)
    const dishX = mix(DISH.growX, DISH.asideX, aside)
    const dishScale = mix(1, 0.76, aside)
    const count = mix(0.1, 1.03, grown)

    let out = ''
    rows.forEach((row) => {
      const top = row.laneTop
      const y0 = top + DISH.cy
      const base = top + PATH.baseY
      const rad = row.radius * Math.sqrt(Math.min(1, count)) * dishScale

      // Organoid 3D + rosette cytoarchitecture backdrop (fades out when pseudotime starts)
      const orgVis = phaseOut(time, T_GROW, T_GROW + 0.7) * mix(1, 0.42, aside) * (1 - pathOut)
      if (orgVis > 0.01) {
        const lumenRings = row.rosettes
          .map(([rx, ry]) => {
            const lx = dishX + rx * rad * 0.88
            const ly = y0 + ry * rad * 0.88
            return `<circle cx="${n1(lx)}" cy="${n1(ly)}" r="${n1(2.5 * dishScale)}" fill="${COLOR.bg}" stroke="${COLOR.pink}" stroke-opacity="0.65" stroke-width="0.9"/>`
          })
          .join('')
        out += fade(
          orgVis,
          placeMotif('m-organoid-3d', dishX, y0, (rad * 2.2) / 790, { opacity: 0.24 }) +
            placeMotif('m-organoid-rosette', dishX, y0, (rad * 1.95) / 380, { color: COLOR.pink, opacity: 0.26 * grown }) +
            `<circle cx="${n1(dishX)}" cy="${n1(y0)}" r="${n1(rad + 3.5)}" fill="none" stroke="${COLOR.dim}" stroke-width="0.9" stroke-dasharray="2.5 2.5" stroke-opacity="0.72"/>` +
            fade(grown, lumenRings)
        )
      }

      // 100 individual cells flowing: Organoid -> 20x5 Cell Matrix -> CThPN Pseudotime
      const groups: Record<string, Point[]> = {}
      let rings = ''
      let lone = ''

      row.cells.forEach((cell) => {
        const born = phase(count, cell.born, cell.born + 0.07)
        if (born <= 0) return
        const sortT = phaseInOut(time, T_SORT + 1.1 * cell.wait, T_SORT + 1.1 * cell.wait + 0.85)
        const alignT = phaseInOut(time, T_PATH + 0.65 * cell.wait, T_PATH + 0.65 * cell.wait + 0.95)

        const reach = row.radius * dishScale * mix(0.75, 1, born)
        const startX = dishX + cell.place[0] * reach
        const startY = y0 + cell.place[1] * reach
        let x = mix(startX, cell.grid[0], sortT)
        let y = mix(startY, cell.grid[1], sortT)
        if (cell.spot) {
          x = mix(x, cell.spot[0], alignT)
          y = mix(y, base + cell.spot[1], alignT)
        }

        const color = grown < 0.12 ? COLOR.soft : grown < cell.turns ? COLOR.pink : COLOR.ink
        const r =
          sortT <= 0
            ? mix(1.9, 2.1, grown) * mix(0.45, 1, born)
            : mix(mix(2.1, 2.85, sortT), 2.15, alignT)

        if (cell.spot) {
          const key = `${color} ${n1(r)}`
          ;(groups[key] ??= []).push([x, y])
        } else {
          lone += fade(1 - alignT, dots([[x, y]], r, color))
        }

        if (cell.cycling) {
          rings += fade(
            sortT * (1 - alignT),
            `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r + 0.75)}" fill="none" stroke="${COLOR.ink}" stroke-width="1.35"/>`
          )
        }
      })

      const packed = Object.entries(groups).map(([key, points]) => {
        const [color, r] = key.split(' ')
        return dots(points, Number(r), color)
      })
      out += packed.join('') + lone + rings
    })

    return fade(shown, out)
  }

  /** Act 2 right-side quantitative panel: Day 100 area bars & Day 107 scRNA-seq profiling. */
  function act2Metrics(time: number): string {
    const shown = phaseOut(time, T_GROW + 0.2, T_GROW + 0.75) * (1 - phaseInOut(time, T_SORT - 0.45, T_SORT + 0.1))
    if (shown <= 0) return ''

    const day = Math.round(DAYS * phaseInOut(time, T_GROW + 0.15, T_GROWN))
    const barGrow = phaseInOut(time, T_GROW + 0.9, T_GROWN - 0.2)
    const seqIn = phaseOut(time, T_GROWN - 0.3, T_GROWN + 0.6)
    const progW = 104 * phaseInOut(time, T_GROW + 0.15, T_GROWN)

    let out =
      label(14, 21, { en: 'Brain organoids', ko: '뇌 오가노이드 배양' }, { color: COLOR.ink, role: 'head' }) +
      rbox(144, 15, 104, 5, 2.5, COLOR.faint, 'fill-opacity="0.55"') +
      (progW > 0.5 ? rbox(144, 15, progW, 5, 2.5, COLOR.pink) : '') +
      label(256, 21, { en: `Day ${day} / 107`, ko: `${day}일 / 107일` }, { color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
      label(466, 21, { en: 'One dot = one cell', ko: '점 하나가 세포 하나' }, { anchor: 'end', role: 'meta', color: COLOR.soft }) +
      `<rect x="14" y="29" width="452" height="1" rx="0.5" fill="url(#usp15-rail-fade)"/>`

    rows.forEach((row) => {
      const top = row.laneTop
      const isAlt = row.altered > 0
      const accent = isAlt ? COLOR.pink : COLOR.ink
      const maxArea = 8.0
      const fillW = (row.size / maxArea) * 102 * barGrow
      const note: Bilingual =
        row.g === 0
          ? { en: 'Reference size', ko: '기준 크기' }
          : row.g === 1
            ? { en: 'Smaller than WT', ko: 'WT보다 작음' }
            : { en: 'Larger than WT', ko: 'WT보다 큼' }

      out +=
        label(276, top + 20, { en: 'Area (Day 100)', ko: '단면적 (100일)' }, { role: 'meta', color: COLOR.soft }) +
        label(456, top + 20, `${row.size.toFixed(1)} mm²`, { anchor: 'end', color: accent, extra: 'style="font-size:11px;font-weight:600"' }) +
        rbox(276, top + 26, 102, 7.5, 3, COLOR.faint, 'fill-opacity="0.45"') +
        (fillW > 0.5 ? rbox(276, top + 26, fillW, 7.5, 3, accent) : '') +
        fade(barGrow, label(456, top + 33, note, { anchor: 'end', color: isAlt ? COLOR.pink : COLOR.soft, extra: 'style="font-size:9px"' })) +
        fade(
          seqIn,
          rbox(276, top + 43, 180, 19, 4, COLOR.faint, `fill-opacity="0.26" stroke="${COLOR.dim}" stroke-opacity="0.45" stroke-width="0.8"`) +
            `<circle cx="286" cy="${top + 52.5}" r="2.2" fill="${COLOR.ink}"/>` +
            label(294, top + 56, { en: 'Day 107 scRNA-seq (6 pooled)', ko: '107일 단일세포 RNA (6개 통합)' }, { color: COLOR.soft, extra: 'style="font-size:9.3px"' })
        )
    })

    out +=
      fade(
        1 - seqIn,
        label(14, 293, {
          en: 'Progenitors (pink) ring neural rosettes; neurons (light) form outer layer',
          ko: '전구세포(분홍)가 신경 로제트를 둘러싸고 신경세포(밝은 색)가 바깥층 형성',
        }, { role: 'meta', color: COLOR.dim })
      ) +
      fade(
        seqIn,
        label(14, 293, {
          en: 'Day 107 scRNA-seq profiled 62,897 single cells across WT, Het, and Hom',
          ko: '배양 107일째 세 세포주에서 총 62,897개 세포의 RNA를 하나씩 해독',
        }, { role: 'meta', color: COLOR.ink })
      )

    return fade(shown, out)
  }

  /** Act 3 overlay: Single-cell composition header, quantitative readouts, and legend. */
  function act3Metrics(time: number): string {
    const shown = phaseInOut(time, T_SORT, T_SORT + 0.55) * (1 - phaseInOut(time, T_PATH - 0.45, T_PATH + 0.1))
    if (shown <= 0) return ''

    const statIn = phaseOut(time, T_STAT, T_STAT + 0.7)
    const divIn = phaseOut(time, T_STAT + 1.4, T_STAT + 2.1)

    let out =
      label(14, 21, { en: 'Day 107 cell types (62,897 cells)', ko: '107일째 세포 구성 (62,897개)' }, { color: COLOR.ink, role: 'head' }) +
      label(466, 21, { en: 'One dot = one cell', ko: '점 하나가 세포 하나' }, { anchor: 'end', role: 'meta', color: COLOR.soft }) +
      `<rect x="14" y="29" width="452" height="1" rx="0.5" fill="url(#usp15-rail-fade)"/>`

    rows.forEach((row) => {
      const top = row.laneTop
      const progHighlight = row.g === 1 // Het drops sharply to 29%
      const divHighlight = row.g > 0 // Both Het & Hom drop to 2%

      out += fade(
        statIn,
        rbox(376, top + 9, 82, 24, 4, progHighlight ? COLOR.pink : COLOR.faint, `fill-opacity="${progHighlight ? '0.16' : '0.22'}" stroke="${progHighlight ? COLOR.pink : COLOR.faint}" stroke-opacity="${progHighlight ? '0.6' : '0.8'}" stroke-width="0.8"`) +
          label(382, top + 24, { en: 'Prog.', ko: '전구' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
          label(452, top + 24.5, `${row.progenitors}%`, { anchor: 'end', color: progHighlight ? COLOR.pink : COLOR.ink, extra: 'style="font-size:11.5px;font-weight:700"' })
      )

      out += fade(
        divIn,
        rbox(376, top + 39, 82, 24, 4, divHighlight ? COLOR.pink : COLOR.faint, `fill-opacity="${divHighlight ? '0.16' : '0.22'}" stroke="${divHighlight ? COLOR.pink : COLOR.faint}" stroke-opacity="${divHighlight ? '0.6' : '0.8'}" stroke-width="0.8"`) +
          label(382, top + 54, { en: 'Dividing', ko: '분열' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
          label(452, top + 54.5, `${row.cycling}%`, { anchor: 'end', color: divHighlight ? COLOR.pink : COLOR.ink, extra: 'style="font-size:11.5px;font-weight:700"' })
      )
    })

    // Bottom legend
    const ly = 292
    out +=
      dots([[20, ly - 3.5]], 3.2, COLOR.pink) +
      label(28, ly, { en: 'Progenitor', ko: '전구세포' }, { role: 'meta', color: COLOR.soft }) +
      dots([[116, ly - 3.5]], 3.2, COLOR.pink) +
      `<circle cx="116" cy="${ly - 3.5}" r="4.0" fill="none" stroke="${COLOR.ink}" stroke-width="1.35"/>` +
      label(125, ly, { en: 'Dividing progenitor', ko: '분열하는 전구세포' }, { role: 'meta', color: COLOR.soft }) +
      dots([[262, ly - 3.5]], 3.2, COLOR.ink) +
      label(270, ly, { en: 'Neuron', ko: '신경세포' }, { role: 'meta', color: COLOR.soft }) +
      label(466, ly, { en: '100 dots = 100%', ko: '100점 = 100%' }, { anchor: 'end', role: 'meta', color: COLOR.dim })

    return fade(shown, out)
  }

  /** Act 4 overlay: Pseudotime density silhouettes, medians, shift arrows, and Hom HOX activation. */
  function act4Path(time: number): string {
    const shown = phaseInOut(time, T_PATH, T_PATH + 0.55) * (1 - phaseInOut(time, T_SYN - 0.45, T_SYN + 0.1))
    if (shown <= 0) return ''

    const kdeIn = phaseOut(time, T_PATH + 0.35, T_PATH + 1.2)
    const medShow = phaseOut(time, T_MEDIAN, T_MEDIAN + 0.5)
    const medMove = phaseInOut(time, T_MEDIAN + 0.55, T_MEDIAN + 1.5)
    const arrowShow = phaseOut(time, T_MEDIAN + 1.35, T_MEDIAN + 1.85)
    const hoxIn = phaseOut(time, T_HOX, T_HOX + 0.75)
    const wtMedX = medianX(rows[0])

    let out =
      label(14, 21, { en: 'RNA order', ko: 'RNA 순서' }, { color: COLOR.ink, role: 'head' }) +
      label(128, 21, { en: 'Progenitor', ko: '전구세포' }, { color: COLOR.pink, role: 'head' }) +
      line(arrow([204, 17], [344, 17], 5.5), COLOR.soft, 1.2) +
      label(466, 21, { en: 'Neuron (CThPN)', ko: '신경세포 (CThPN)' }, { anchor: 'end', color: COLOR.ink, role: 'head' }) +
      `<rect x="14" y="29" width="452" height="1" rx="0.5" fill="url(#usp15-rail-fade)"/>`

    rows.forEach((row) => {
      const top = row.laneTop
      const base = top + PATH.baseY
      const ownX = medianX(row)
      const curX = mix(wtMedX, ownX, medMove)
      const isHet = row.g === 1
      const isHom = row.g === 2

      // Baseline + smooth KDE density silhouette behind stacked dots
      out +=
        line(`M${PATH.x} ${n1(base + 1)}H${PATH.x + PATH.w}`, COLOR.dim, 1, 'opacity="0.75"') +
        fade(
          kdeIn,
          `<path d="${row.kde.fill}" fill="url(#${isHet ? 'usp15-kde-pink' : 'usp15-kde-ink'})"/>` +
            `<path d="${row.kde.stroke}" fill="none" stroke="${isHet ? COLOR.pink : COLOR.soft}" stroke-width="1.1" stroke-opacity="0.62"/>`
        )

      // WT dashed reference median & row's own moving median bar
      out += fade(
        medShow,
        (row.g > 0 ? line(`M${n1(wtMedX)} ${n1(top + 11)}V${n1(base + 4)}`, COLOR.soft, 1.15, 'stroke-dasharray="2.5 2.5"') : '') +
          line(`M${n1(curX)} ${n1(top + 11)}V${n1(base + 4)}`, COLOR.bg, 4.4) +
          line(`M${n1(curX)} ${n1(top + 11)}V${n1(base + 4)}`, isHet ? COLOR.pink : COLOR.ink, 2)
      )

      // Directional shift arrow and concise biological interpretation
      if (isHet) {
        out += fade(
          arrowShow,
          line(arrow([wtMedX + 2, base + 8.5], [ownX - 2, base + 8.5], 4.5), COLOR.pink, 1.35) +
            label(wtMedX - 6, top + 20, { en: 'Further toward CThPN', ko: '신경세포 쪽으로 앞당겨짐' }, { anchor: 'end', color: COLOR.pink, extra: `style="font-size:9.8px;font-weight:600" ${HALO}` })
        )
      } else if (isHom) {
        out += fade(
          arrowShow,
          line(arrow([wtMedX - 2, base + 8.5], [ownX + 2, base + 8.5], 4.5), COLOR.ink, 1.35) +
            label(132, top + 19, { en: 'Less far along', ko: '초기 단계 정체' }, { color: COLOR.ink, extra: `style="font-size:9.8px;font-weight:600" ${HALO}` })
        )
      }

      // Abnormal HOX family activation callout in Hom's open right space
      if (isHom) {
        const bx = 324
        const by = top + 7
        const bw = 134
        const bh = 36
        const hoxBars = [0.62, 0.88, 1.0, 0.76, 0.84].map((h, bi) => {
          const barH = 12 * h * hoxIn
          return rbox(bx + 102 + bi * 5.2, by + 24 - barH, 3.4, barH, 1.1, COLOR.pink)
        })
        out += fade(
          hoxIn,
          rbox(bx, by, bw, bh, 5, COLOR.bg, `fill-opacity="0.92" stroke="${COLOR.pink}" stroke-opacity="0.68" stroke-width="0.95"`) +
            label(bx + 8, by + 15, { en: 'HOX genes active', ko: 'HOX 유전자 활성' }, { color: COLOR.pink, extra: 'style="font-size:9.4px;font-weight:700"' }) +
            label(bx + 8, by + 28, { en: 'Abnormal in Hom', ko: 'Hom 특이적 변화' }, { color: COLOR.soft, extra: 'style="font-size:8.8px"' }) +
            hoxBars.join('')
        )
      }
    })

    // Bottom legend
    const ly = 292
    out +=
      label(14, ly, { en: 'One dot = one cell', ko: '점 하나가 세포 하나' }, { role: 'meta', color: COLOR.soft }) +
      fade(
        medShow,
        line(`M154 ${ly - 9}v11`, COLOR.ink, 2) +
          label(162, ly, { en: 'Middle cell', ko: '한가운데 세포' }, { role: 'meta', color: COLOR.soft }) +
          line(`M260 ${ly - 9}v11`, COLOR.soft, 1.15, 'stroke-dasharray="2.5 2.5"') +
          label(268, ly, { en: 'WT middle cell', ko: 'WT 한가운데 세포' }, { role: 'meta', color: COLOR.soft })
      ) +
      label(466, ly, { en: 'Lineage 3', ko: '분화 경로 3' }, { anchor: 'end', role: 'meta', color: COLOR.dim })

    return fade(shown, out)
  }

  // ---------------------------------------------------------------------------
  // ACT 5 (& Infinity still): Day 100 Synapses + Het RNA Paradox + Autism Genes
  // ---------------------------------------------------------------------------
  function act5(time: number): string {
    const shown = phaseInOut(time, T_SYN, T_SYN + 0.55)
    if (shown <= 0) return ''

    const sweep = phaseInOut(time, T_SYN + 0.25, T_SYN + 2.55)
    const front = SYN.trackX + (SYN.trackW + 12) * sweep
    const pairLit = phaseOut(time, T_PAIR, T_PAIR + 0.65)
    const pairPulse = Math.sin(Math.PI * phase(time, T_PAIR, T_PAIR + 1.15))
    const countIn = phaseOut(time, T_SYN + 1.6, T_SYN + 2.4)
    const paradoxIn = phaseOut(time, T_PARADOX, T_PARADOX + 0.7)
    const autismIn = phaseOut(time, T_AUTISM, T_AUTISM + 0.7)
    const caveatIn = phaseOut(time, T_CAVEAT, T_CAVEAT + 0.7)

    let out =
      label(14, 21, { en: 'Day 100 synapses & Het neuron RNA', ko: '배양 100일 시냅스와 Het 신경세포 RNA' }, { color: COLOR.ink, role: 'head' }) +
      label(466, 21, { en: 'Puncta per 200 µm', ko: '가지돌기 200 µm당' }, { anchor: 'end', role: 'meta', color: COLOR.soft }) +
      `<rect x="14" y="29" width="452" height="1" rx="0.5" fill="url(#usp15-rail-fade)"/>`

    // Top 3 dendrite rows (WT, Het, Hom)
    rows.forEach((row) => {
      const top = row.synTop
      const shaftY = top + SYN.shaftOffY
      const isAlt = row.altered > 0
      const accent = isAlt ? COLOR.pink : COLOR.ink
      const visPost = row.post.filter((x) => x < front)
      const spines = visPost.map((x) => `M${n1(x)} ${n1(shaftY - 1.5)}v-5.5`).join('')

      out +=
        rbox(14, top, 452, SYN.h, 6, COLOR.faint, `fill-opacity="0.11" stroke="${COLOR.faint}" stroke-width="0.85"`) +
        label(22, top + 20, row.code, { color: accent, extra: 'style="font-size:12.5px;font-weight:700"' }) +
        label(22, top + 35, row.allele, { role: 'meta', color: COLOR.soft, extra: 'style="font-size:9.3px"' }) +
        line(`M96 ${top + 8}V${top + SYN.h - 8}`, COLOR.faint, 0.85, 'opacity="0.7"') +
        // Dendrite shaft with subtle top highlight
        rbox(SYN.trackX, shaftY - 2.5, SYN.trackW, 5.5, 2.75, COLOR.faint, 'fill-opacity="0.85"') +
        line(`M${SYN.trackX + 2} ${n1(shaftY - 2.2)}H${SYN.trackX + SYN.trackW - 2}`, COLOR.dim, 0.8, 'opacity="0.6"') +
        // Spines
        line(spines, COLOR.dim, 1.35) +
        // Unpaired PSD95 rings on spines
        visPost
          .filter((x) => !row.pairs.includes(x))
          .map((x) => ring(x, shaftY - 8, COLOR.soft, 2.2))
          .join('') +
        // Presynaptic SYN1 puncta hovering across the cleft
        dots(
          row.pre.filter(([x]) => x < front).map(([x, up]): Point => [x, shaftY + up]),
          1.55,
          COLOR.ink
        ) +
        // Co-localized SYN1 + PSD95 paired synapses
        row.pairs
          .filter((x) => x < front)
          .map((x) => {
            const pop = 1 + 0.28 * pairPulse
            return (
              pairedSynapse(x, shaftY - 8, COLOR.ink, 0.92, 0) +
              fade(pairLit, pairedSynapse(x, shaftY - 8, COLOR.pink, pop, 0.9))
            )
          })
          .join('') +
        // Right-side quantitative readouts
        line(`M392 ${top + 8}V${top + SYN.h - 8}`, COLOR.faint, 0.85, 'opacity="0.7"') +
        fade(
          countIn,
          label(400, top + 19, 'PSD95', { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
            label(458, top + 19.5, String(row.psd95), { anchor: 'end', color: accent, extra: 'style="font-size:11px;font-weight:700"' }) +
            label(400, top + 36, { en: 'Paired', ko: '만남' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
            label(458, top + 36.5, String(row.paired), { anchor: 'end', color: accent, extra: 'style="font-size:11px;font-weight:700"' })
        )
    })

    // Mid-strip synapse legend
    const legY = 205
    out +=
      dots([[20, legY - 3.5]], 2.1, COLOR.ink) +
      label(28, legY, { en: 'SYN1 (sending, ~52 similar)', ko: 'SYN1 (신호 전달, 비슷함)' }, { role: 'meta', color: COLOR.soft }) +
      ring(204, legY - 3.5, COLOR.soft, 2.5) +
      label(213, legY, { en: 'PSD95 (receiving)', ko: 'PSD95 (신호 수용)' }, { role: 'meta', color: COLOR.soft }) +
      fade(
        pairLit,
        placeMotif('m-synapse-active', 332, legY - 4, 0.105, { color: COLOR.pink }) +
          label(344, legY, { en: 'Both met (synapse)', ko: '두 단백질 만남 (시냅스)' }, { role: 'meta', color: COLOR.pink })
      )

    // Bottom 3-column editorial insight strip (y = 216..292, height 76px)
    const cy = 216
    const ch = 76

    // Card 1: Het deep-layer projection neuron RNA vs Synapse paradox
    const bar1W = 48 * easeOutBack(paradoxIn, 0.4)
    const bar2W = 21 * paradoxIn
    out += fade(
      paradoxIn,
      rbox(14, cy, 184, ch, 6, COLOR.faint, `fill-opacity="0.15" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(23, cy + 16, { en: 'Het deep-layer neurons', ko: 'Het deep-layer neuron' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:700"' }) +
        // Row A: Synapse gene RNA UP
        label(23, cy + 35, { en: 'Synapse RNA', ko: '시냅스 RNA' }, { color: COLOR.soft, extra: 'style="font-size:9.3px"' }) +
        rbox(88, cy + 28, 54, 7, 2.5, COLOR.faint, 'fill-opacity="0.5"') +
        (bar1W > 0.5 ? rbox(88, cy + 28, clamp(bar1W, 0, 54), 7, 2.5, COLOR.ink) : '') +
        label(190, cy + 35, { en: '↑ Up', ko: '↑ 증가' }, { anchor: 'end', color: COLOR.ink, extra: 'style="font-size:9.3px;font-weight:700"' }) +
        // Row B: Paired synapses DOWN
        label(23, cy + 52, { en: 'Synapses', ko: '실제 시냅스' }, { color: COLOR.soft, extra: 'style="font-size:9.3px"' }) +
        rbox(88, cy + 45, 54, 7, 2.5, COLOR.faint, 'fill-opacity="0.5"') +
        (bar2W > 0.5 ? rbox(88, cy + 45, bar2W, 7, 2.5, COLOR.pink) : '') +
        label(190, cy + 52, { en: '↓ Fewer', ko: '↓ 감소' }, { anchor: 'end', color: COLOR.pink, extra: 'style="font-size:9.3px;font-weight:700"' }) +
        label(23, cy + 68, { en: 'More RNA does not add synapses', ko: 'RNA 증가가 시냅스 증가로 안 이어짐' }, { color: COLOR.soft, extra: 'style="font-size:8.8px"' })
    )

    // Card 2: Known autism gene enrichment
    const expW = 22 * autismIn
    const obsW = 54 * easeOutBack(autismIn, 0.45)
    out += fade(
      autismIn,
      rbox(204, cy, 134, ch, 6, COLOR.pink, `fill-opacity="0.08" stroke="${COLOR.pink}" stroke-opacity="0.45" stroke-width="0.9"`) +
        label(213, cy + 16, { en: 'Autism gene overlap', ko: '자폐 유전자 중복' }, { color: COLOR.pink, extra: 'style="font-size:10.5px;font-weight:700"' }) +
        label(213, cy + 35, { en: 'Chance', ko: '기대치' }, { color: COLOR.soft, extra: 'style="font-size:9.2px"' }) +
        rbox(262, cy + 28, 66, 7, 2.5, COLOR.faint, 'fill-opacity="0.45"') +
        (expW > 0.5 ? rbox(262, cy + 28, expW, 7, 2.5, COLOR.dim) : '') +
        label(213, cy + 52, { en: 'Het RNA', ko: 'Het 증가' }, { color: COLOR.ink, extra: 'style="font-size:9.2px;font-weight:600"' }) +
        rbox(262, cy + 45, 66, 7, 2.5, COLOR.faint, 'fill-opacity="0.45"') +
        (obsW > 0.5 ? rbox(262, cy + 45, clamp(obsW, 0, 66), 7, 2.5, COLOR.pink) : '') +
        label(213, cy + 68, { en: 'More known autism genes', ko: '알려진 자폐 유전자 다수 포함' }, { color: COLOR.soft, extra: 'style="font-size:8.8px"' })
    )

    // Card 3: Experimental scope & caveat
    out += fade(
      caveatIn,
      rbox(344, cy, 122, ch, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.dim}" stroke-opacity="0.55" stroke-width="0.85" stroke-dasharray="3 2"`) +
        label(353, cy + 16, { en: 'Model scope', ko: '해석상 한계' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:700"' }) +
        label(353, cy + 34, { en: 'Lab organoids only', ko: '실험실 오가노이드 결과' }, { color: COLOR.soft, extra: 'style="font-size:9.2px"' }) +
        label(353, cy + 49, { en: '6 pooled, 1 batch', ko: '종류별 6개, 1회 배양' }, { color: COLOR.soft, extra: 'style="font-size:9.2px"' }) +
        label(353, cy + 66, { en: 'Not causal proof', ko: '사람 자폐 인과 증명 아님' }, { color: COLOR.soft, extra: 'style="font-size:8.8px"' })
    )

    return fade(shown, out)
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') +
      act1(time) +
      laneScaffold(time) +
      act2Metrics(time) +
      act3Metrics(time) +
      act4Path(time) +
      cellsAndOrganoids(time) +
      act5(time),
    caption(time) {
      if (time < T_EDIT) {
        return {
          en: 'USP15 removes ubiquitin tags marking proteins for breakdown',
          ko: 'USP15는 분해 표시인 유비퀴틴을 떼어 내는 효소',
        }
      }
      if (time < T_GROW) {
        return {
          en: 'Editing USP15 in one stem cell line reduces or removes it',
          ko: '한 줄기세포에서 USP15만 편집해 Het 감소, Hom 소실',
        }
      }
      if (time < T_GROWN) {
        return {
          en: 'Organoids grow for 107 days; Het stays smaller, Hom larger',
          ko: '107일간 자란 오가노이드, Het는 작고 Hom은 커짐',
        }
      }
      if (time < T_SORT) {
        return {
          en: 'On day 107, single-cell RNA is read from 62,897 cells',
          ko: '배양 107일째 세포 62,897개의 RNA를 하나씩 해독',
        }
      }
      if (time < T_STAT + 1.4) {
        return {
          en: 'Progenitors drop in Het (29% vs 47%) but stay high in Hom',
          ko: '전구세포는 Het에서 29%로 줄지만 Hom에서는 유지',
        }
      }
      if (time < T_PATH) {
        return {
          en: 'Dividing progenitors fall to 2% in both Het and Hom (WT 8%)',
          ko: '분열하는 전구세포는 Het와 Hom 모두 2%로 감소 (WT 8%)',
        }
      }
      if (time < T_HOX) {
        return {
          en: 'Toward CThPN neurons: Het moves ahead, Hom lags behind WT',
          ko: 'CThPN 경로에서 Het는 앞서고 Hom은 WT보다 뒤처짐',
        }
      }
      if (time < T_SYN) {
        return {
          en: 'Hom is not a stronger Het; HOX genes activate abnormally',
          ko: 'Hom은 Het의 심화가 아니며 HOX 유전자가 비정상 활성',
        }
      }
      if (time < T_PARADOX) {
        return {
          en: 'SYN1 stays similar, but PSD95 and paired synapses drop',
          ko: 'SYN1은 비슷하나 PSD95와 두 단백질 만남은 모두 감소',
        }
      }
      if (time < T_CAVEAT) {
        return {
          en: 'Het deep-layer neurons raise synapse RNA yet form fewer',
          ko: 'Het deep-layer neuron: 시냅스 RNA 증가, 시냅스 감소',
        }
      }
      return {
        en: 'Enriched for autism genes; organoid clue, not human proof',
        ko: '알려진 자폐 유전자 다수 포함, 오가노이드 수준 단서',
      }
    },
  }
}
