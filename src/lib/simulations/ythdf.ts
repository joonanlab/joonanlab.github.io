/**
 * YTHDF1/2/3, IRF1 mRNA decay, and IFN-gamma tumor immunity, after Jang et al. (2024),
 * Advanced Science (doi:10.1002/advs.202410806).
 *
 * 1. IFN-gamma signaling & IRF1 induction: an immune cell releases IFN-gamma to a gastric
 *    cancer cell, activating the IRF1 gene in the nucleus. IRF1 mRNA exits into the cytoplasm,
 *    where ribosomes translate IRF1 protein that switches on IFN-gamma response genes (TAP1,
 *    TAPBP). The displayed RNA letters are illustrative around the UGGAC m6A consensus motif
 *    found at YTHDF1 binding sites, not the literal IRF1 transcript sequence.
 * 2. Redundant m6A-mediated decay: YTHDF1 docks onto the m6A mark on IRF1 mRNA, triggering
 *    3'-to-5' degradation from the poly(A) tail and quieting TAP1 and TAPBP. YTHDF2 and YTHDF3
 *    bind the same m6A mark and perform the same decay function.
 * 3. Functional redundancy & half-life kinetics (MKN1 gastric cancer cells): three simulated
 *    cells start with equal IRF1 mRNA pools and are tracked over 2 hours using the published
 *    MKN1 half-lives (1.06 h with all three present, 1.37 h with YTHDF1 reduced, 2.35 h with
 *    all three reduced; linear remaining-share fit as in the paper; assumed 0.5 h protein
 *    half-life). Removing YTHDF1 alone yields a small gain because YTHDF2/3 compensate.
 * 4. Mouse tumor model & causal controls: using mouse colorectal cancer cells (as no suitable
 *    mouse gastric model was available), reducing Ythdf1 slows 23-day tumor growth and raises
 *    tumor-infiltrating T and NK cells (~7% to ~21%). Blocking IFN-gamma restores faster
 *    growth (proving IFN-gamma dependence), while modest slowing persists in immunodeficient
 *    mice (showing immunity is major but not the sole factor).
 * 5. Human gastric cancer cohort & synthesis: among 400 gastric cancer patients, ~64% show
 *    moderate or high YTHDF1 in the tumor core. Public patient records link higher tumor
 *    YTHDF1 with shorter survival (observational association, not proof of causation). The
 *    three readers are candidate targets; no patient treatment was tested in this study.
 */
import {
  COLOR, HALO, arrow, area, clamp, dots, easeOutBack, label, line, mean, mix, n1, normal,
  phase, phaseInOut, phaseOut, placeMotif, range, type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_MOUSE_SIDE, MOTIF_TCELL_ACT } from './motifs/common'
import { MOTIF_GASTRIC_CANCER, MOTIF_RIBOSOME } from './motifs/cells'

const MONO = 'font-family:var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)'

const DEFS =
  MOTIF_TCELL_ACT +
  MOTIF_GASTRIC_CANCER +
  MOTIF_RIBOSOME +
  MOTIF_MOUSE_SIDE +
  `<linearGradient id="ythdf-rail-fade" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `<stop offset="14%" stop-color="${COLOR.faint}" stop-opacity="0.85"/>` +
  `<stop offset="86%" stop-color="${COLOR.faint}" stop-opacity="0.85"/>` +
  `<stop offset="100%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `</linearGradient>` +
  `<linearGradient id="ythdf-cell-fill" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0%" stop-color="${COLOR.faint}" stop-opacity="0.28"/>` +
  `<stop offset="100%" stop-color="${COLOR.faint}" stop-opacity="0.08"/>` +
  `</linearGradient>` +
  `<radialGradient id="ythdf-pink-glow" cx="50%" cy="50%" r="50%">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0.42"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0"/>` +
  `</radialGradient>` +
  `<linearGradient id="ythdf-decay-pink" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0.22"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0.02"/>` +
  `</linearGradient>` +
  `<linearGradient id="ythdf-surv-ink" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0%" stop-color="${COLOR.ink}" stop-opacity="0.14"/>` +
  `<stop offset="100%" stop-color="${COLOR.ink}" stop-opacity="0.01"/>` +
  `</linearGradient>`

const LETTERS = 'AUGCCUUGGACUCCUGAAAAAAAA'
/** The A carrying the m6A methyl mark inside the UGGAC motif. */
const MARK = 9
const STEP = 18
const LEFT = 24
/** Vertical baselines of the three mRNAs shown letter by letter. */
const STRAND_Y = [94, 178, 260]
/** Baseline of the single mRNA above the IFN-gamma response genes. */
const ALONE = 114
const GENES = { y: 236, x: [152, 328], names: ['TAP1', 'TAPBP'] }

const MRNAS = 7
const HOURS = 2
const PLOT_MAX_H = 2.5
const PROTEIN_LOSS = Math.LN2 / 0.5
const CELLS = 600
const GROUPS: Array<{
  name: Bilingual
  short: Bilingual
  halfLife: number
  halfLabel: string
  present: number[]
}> = [
  {
    name: { en: 'All three present', ko: '셋 모두 있음' },
    short: { en: 'All 3', ko: '셋 모두' },
    halfLife: 1.06,
    halfLabel: '1.1 h',
    present: [1, 2, 3],
  },
  {
    name: { en: 'YTHDF1 reduced', ko: 'YTHDF1만 줄임' },
    short: { en: 'DF1↓', ko: 'DF1↓' },
    halfLife: 1.37,
    halfLabel: '1.4 h',
    present: [2, 3],
  },
  {
    name: { en: 'All three reduced', ko: '셋 모두 줄임' },
    short: { en: 'All 3↓', ko: '셋 줄임' },
    halfLife: 2.35,
    halfLabel: '2.4 h',
    present: [],
  },
]

const ROW = { left: 14, w: 270, top: 48, pitch: 68, h: 62 }
const SLOT = { left: 26, pitch: 35, length: 27 }
const POOL = { x: 162, step: 20 }
const DECAY_PLOT = { x0: 328, x1: 454, y0: 78, y1: 166 }

const MICE = 5
const DAYS = 23
const TUMORS: Array<{ name: Bilingual; short: Bilingual; growth: number; share: number }> = [
  {
    name: { en: 'Control (usual Ythdf1)', ko: '대조군 (Ythdf1 그대로)' },
    short: { en: 'Control', ko: '대조군' },
    growth: 0.19,
    share: 0.07,
  },
  {
    name: { en: 'Ythdf1 reduced', ko: 'Ythdf1 줄임' },
    short: { en: 'Ythdf1↓', ko: 'Ythdf1↓' },
    growth: 0.113,
    share: 0.21,
  },
]
const BLOCK_GROWTH = 0.172
const LENS = { r: 31, cy: 111, cx: [308, 412] }
const GROWTH_PLOT = { x0: 44, x1: 218, y0: 76, y1: 162 }

/** Schematic Kaplan-Meier step profiles for public gastric cancer records (relative time 0..1, survival 0..1). */
const SURV_LOW: Array<[number, number]> = [
  [0, 1], [0.14, 0.91], [0.28, 0.82], [0.44, 0.74], [0.62, 0.66], [0.80, 0.60], [1.0, 0.56],
]
const SURV_HIGH: Array<[number, number]> = [
  [0, 1], [0.11, 0.84], [0.24, 0.69], [0.39, 0.54], [0.56, 0.43], [0.76, 0.35], [1.0, 0.30],
]

/** Timeline in seconds (48.6 s = ~1.49x of original 32.6 s). */
const ZOOM = 4.4
const RIBOSOME = 5.4
const BIND = 9.8
const BREAK = 11.0
const OTHERS = 13.8
const COMPARE = 17.6
const ROW_START = [18.4, 21.4, 24.4]
const RUN = 2.9
const MOUSE = 28.4
const IFN_BLOCK = 34.4
const IMMUNODEF = 36.4
const HUMAN = 39.4
const SURV = 42.4
const SYNTH_R1 = 44.6
const SYNTH_R2 = 46.0
const END = 48.6

type Point = [number, number]

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

const lit = (on: number) => (on > 0.5 ? COLOR.ink : COLOR.soft)

const rbox = (x: number, y: number, w: number, h: number, rx: number, fill: string, extra = '') =>
  `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`

const circle = (x: number, y: number, r: number, fill: string, stroke = '', extra = '') =>
  `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" fill="${fill}" ${stroke ? `stroke="${stroke}" stroke-width="1.25"` : ''} ${extra}/>`

const ellipse = (x: number, y: number, rx: number, ry: number, fill: string, stroke: string, extra = '') =>
  `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(rx)}" ry="${n1(ry)}" fill="${fill}" stroke="${stroke}" stroke-width="1.35" ${extra}/>`

/** A smooth wavy path from x to x + length. */
function wave(x: number, y: number, length: number, height: number, turns: number): string {
  const n = Math.max(2, Math.ceil(turns * 8))
  return range(n + 1)
    .map((i) => `${i ? 'L' : 'M'}${n1(x + (length * i) / n)} ${n1(y + height * Math.sin((2 * Math.PI * turns * i) / n))}`)
    .join('')
}

/** A YTHDF reader protein with a rounded aromatic-cage pocket fitting over the m6A mark. */
function reader(x: number, y: number, name: string): string {
  const d =
    `M${n1(x - 7)} ${n1(y + 11)}v-5a7 7 0 0 1 14 0v5h20a15 15 0 0 0 15 -15v-5a15 15 0 0 0 -15 -15h-54a15 15 0 0 0 -15 15v5a15 15 0 0 0 15 15z`
  return (
    area(d, COLOR.pink, `stroke="${COLOR.bg}" stroke-width="1"`) +
    `<text x="${n1(x)}" y="${n1(y - 5.5)}" text-anchor="middle" font-size="13.5" font-weight="700" fill="${COLOR.bg}">${name}</text>`
  )
}

/** Compact YTHDF paralog token disc used inside MKN1 cell cards. */
const token = (x: number, y: number, number: number) =>
  circle(x, y, 7.6, COLOR.pink) +
  `<text x="${n1(x)}" y="${n1(y + 3.8)}" text-anchor="middle" font-size="11" font-weight="700" fill="${COLOR.bg}">${number}</text>`

/** A mouse silhouette with a dorsal subcutaneous tumor scaling smoothly with volume. */
function mouse(x: number, y: number, tumor: number, tumorColor: string): string {
  return (
    circle(x + 10, y - 8 - 0.34 * tumor, tumor, tumorColor, COLOR.bg) +
    placeMotif('m-mouse-side', x + 4, y + 2, -0.082, { scaleY: 0.082 })
  )
}

/** Right-aligned status badge pill. */
function badge(xRight: number, yTop: number, w: number, text: Bilingual, color: string, fillOp = 0.14): string {
  return (
    rbox(
      xRight - w,
      yTop,
      w,
      17,
      8.5,
      color,
      `fill-opacity="${fillOp.toFixed(2)}" stroke="${color}" stroke-opacity="0.65" stroke-width="0.9"`
    ) +
    label(xRight - w / 2, yTop + 11.8, text, {
      anchor: 'middle',
      color,
      extra: 'style="font-size:9.5px;font-weight:600"',
    })
  )
}

interface Mrna {
  life: number
  by: number
}

/** IRF1 protein accumulated in one cell by `hours`: synthesized from surviving mRNAs, decaying at PROTEIN_LOSS. */
function protein(mrnas: Mrna[], hours: number): number {
  return (
    mrnas.reduce((sum, { life }) => {
      const end = Math.min(life, hours)
      return end <= 0 ? sum : sum + Math.exp(-PROTEIN_LOSS * (hours - end)) - Math.exp(-PROTEIN_LOSS * hours)
    }, 0) / MRNAS
  )
}

/** Step-function SVG path for Kaplan-Meier survival curves. */
function stepPath(pts: Array<[number, number]>, x0: number, x1: number, y0: number, y1: number, frac: number): string {
  const f = clamp(frac)
  if (f <= 0) return ''
  const sx = (u: number) => mix(x0, x1, u)
  const sy = (v: number) => mix(y1, y0, v)
  let d = `M${n1(sx(pts[0][0]))} ${n1(sy(pts[0][1]))}`
  for (let i = 1; i < pts.length; i++) {
    const [uPrev] = pts[i - 1]
    const [uCur, vCur] = pts[i]
    if (f <= uPrev) break
    if (f >= uCur) {
      d += `H${n1(sx(uCur))}V${n1(sy(vCur))}`
    } else {
      d += `H${n1(sx(f))}`
      break
    }
  }
  return d
}

export function create(random: Random): Scene {
  const groups = GROUPS.map((group) => {
    const cells = range(CELLS).map(() =>
      range(MRNAS).map((): Mrna => ({
        life: 2 * group.halfLife * random(),
        by: group.present.length ? group.present[Math.floor(random() * group.present.length)] : 0,
      }))
    )
    const level = mean(cells.map((cell) => protein(cell, HOURS)))
    const left = (cell: Mrna[]) => cell.filter(({ life }) => life > HOURS).length
    const usual = Math.round(mean(cells.map(left)))
    const off = (cell: Mrna[]) =>
      Math.abs(protein(cell, HOURS) - level) +
      Math.abs(left(cell) - usual) +
      (cell.some(({ life }) => Math.abs(life - HOURS) < 0.2) ? 1 : 0) +
      group.present.filter((p) => !cell.some(({ by, life }) => by === p && life < HOURS)).length
    return { ...group, mrnas: cells.reduce((a, b) => (off(b) < off(a) ? b : a)) }
  })

  const baseProtein = Math.max(0.05, protein(groups[0].mrnas, HOURS))
  const finalProteinRatio = (g: number) => protein(groups[g].mrnas, HOURS) / baseProtein

  // Cells inside the tumor microenvironment lens
  const field = range(11)
    .flatMap((row) => range(11).map((k): Point => [(k - 5 + (row % 2) / 2) * 7.2, (row - 5) * 6.2]))
    .filter(([x, y]) => Math.hypot(x, y) < LENS.r - 4)
    .map(([x, y]): Point => [x + 1.1 * (random() - 0.5), y + 1.1 * (random() - 0.5)])

  const tumors = TUMORS.map((group) => {
    const mice = range(MICE).map(() => ({
      growth: group.growth + 0.008 * clamp(normal(random), -2, 2),
      immune: mean(field.map(() => (random() < group.share ? 1 : 0))),
    }))
    const order = field.map((_, i) => ({ i, key: random() })).sort((a, b) => a.key - b.key).map(({ i }) => i)
    return {
      ...group,
      volume: (day: number) => mean(mice.map(({ growth }) => Math.exp(growth * day))),
      immune: order.slice(0, Math.round(field.length * mean(mice.map((m) => m.immune)))),
    }
  })
  const largest = Math.max(...tumors.map((t) => t.volume(DAYS)))
  const blockVolume = (day: number) => Math.exp(BLOCK_GROWTH * day)

  const signal = range(14).map((i) => ({ start: 0.25 + 0.12 * i, lift: random() - 0.5 }))
  const crumbs = range(3).map(() => range(LETTERS.length).map((): Point => [random() - 0.5, random()]))

  /** Act 1a (0.0 – 4.4 s): IFN-gamma from immune cell activates IRF1 in a gastric cancer cell. */
  function arrival(time: number): string {
    const gone = phaseInOut(time, ZOOM, ZOOM + 0.6)
    if (gone >= 1) return ''
    const flying = signal.flatMap(({ start, lift }): Point[] => {
      const t = clamp((time - start) / 1.15)
      if (t <= 0 || t >= 1) return []
      return [[mix(92, 236, t), mix(58, 128, t) + 24 * lift * Math.sin(Math.PI * t)]]
    })
    const on = phaseOut(time, 1.35, 1.8)
    const run = phaseInOut(time, 1.65, 2.4)
    const geneOn = phase(time, 2.15, 2.5)
    return fade(
      1 - gone,
      placeMotif('m-tcell-act', 54, 52, 0.16, { color: on > 0.25 ? COLOR.pink : COLOR.soft }) +
        label(92, 42, { en: 'Immune cell', ko: '면역세포' }, { color: COLOR.ink, role: 'head' }) +
        label(92, 57, { en: 'Releases IFN-γ', ko: 'IFN-γ 신호 분비' }, { color: COLOR.soft, role: 'meta' }) +
        rbox(144, 66, 54, 18, 9, COLOR.bg, `stroke="${lit(on)}" stroke-width="1" stroke-opacity="0.7"`) +
        label(171, 78.5, 'IFN-γ', { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
        placeMotif('m-gastric-cancer', 432, 54, 0.165, { color: COLOR.pink }) +
        label(396, 46, { en: 'Gastric cancer cell', ko: '위암 세포' }, { anchor: 'end', color: COLOR.ink, role: 'head' }) +
        label(396, 61, { en: 'Cell interior below', ko: '세포 내부 확대' }, { anchor: 'end', color: COLOR.dim, role: 'meta' }) +
        line('M414 82L398 152M448 82L456 178', COLOR.faint, 1, 'stroke-dasharray="2.5 2.5"') +
        ellipse(240, 218, 224, 74, 'url(#ythdf-cell-fill)', COLOR.soft) +
        ellipse(240, 218, 219, 69, 'none', COLOR.faint, 'stroke-opacity="0.65"') +
        dots(flying, 2.5, COLOR.ink) +
        fade(on, circle(240, 138, 16, 'url(#ythdf-pink-glow)')) +
        line('M240 152V137M240 137l-7 -8M240 137l7 -8', lit(on), 3.2) +
        label(258, 135, 'IFNGR', { color: on > 0.4 ? COLOR.pink : COLOR.dim, extra: 'style="font-size:9.5px;font-weight:600"' }) +
        line('M236 156Q204 172 174 192', COLOR.dim, 1, 'stroke-dasharray="2.5 2.5" opacity="0.55"') +
        (run > 0 && run < 1 ? circle(mix(238, 168, run), mix(154, 196, run), 4.2, COLOR.pink) : '') +
        ellipse(130, 220, 72, 46, COLOR.bg, COLOR.dim) +
        ellipse(130, 220, 68, 42, 'none', COLOR.faint, 'stroke-dasharray="4 3"') +
        line(wave(78, 222, 104, 7, 2.5), lit(geneOn), 1.9) +
        line(wave(78, 222, 104, -7, 2.5), COLOR.dim, 1.7) +
        label(130, 204, { en: 'IRF1 gene', ko: 'IRF1 유전자' }, { anchor: 'middle', color: geneOn > 0.4 ? COLOR.ink : COLOR.soft, extra: 'style="font-weight:600"' }) +
        label(130, 258, { en: 'Nucleus', ko: '핵' }, { anchor: 'middle', role: 'meta', color: COLOR.dim }) +
        fade(
          phaseOut(time, 3.2, 3.65),
          label(342, 194, 'IRF1 mRNA', { anchor: 'middle', color: COLOR.ink, extra: 'style="font-weight:600"' }) +
            label(342, 240, { en: 'Cytoplasm', ko: '세포질' }, { anchor: 'middle', role: 'meta', color: COLOR.dim })
        )
    )
  }

  const first = (time: number) => mix(ALONE, STRAND_Y[0], phaseInOut(time, OTHERS - 0.85, OTHERS - 0.15))

  /** Act 1b & Act 2 (2.3 – 17.6 s): IRF1 mRNA translation, YTHDF1 m6A docking/decay, and YTHDF2/3 redundancy. */
  function letters(time: number): string {
    const over = 1 - phaseInOut(time, COMPARE - 0.5, COMPARE + 0.15)
    if (time < 2.3 || over <= 0) return ''
    const headerIn = phaseOut(time, ZOOM + 0.7, ZOOM + 1.2)
    const decayMode = phaseOut(time, BIND - 0.3, BIND + 0.2)
    const paralogMode = phaseOut(time, OTHERS - 0.2, OTHERS + 0.3)
    const responseOff = phaseInOut(time, BREAK + 0.9, BREAK + 1.5)

    let out = ''

    // Editorial header bar once zoomed into IRF1 mRNA
    out += fade(
      headerIn,
      fade(
        1 - decayMode,
        label(14, 23, { en: 'IRF1 mRNA translation', ko: 'IRF1 mRNA 번역과 면역 유전자 활성' }, { color: COLOR.ink, role: 'head' })
      ) +
        fade(
          decayMode * (1 - paralogMode),
          label(14, 23, { en: 'YTHDF1 triggers m6A-dependent decay', ko: 'YTHDF1의 m6A 인식과 mRNA 분해' }, { color: COLOR.ink, role: 'head' })
        ) +
        fade(
          paralogMode,
          label(14, 23, { en: 'Three redundant m6A readers', ko: '같은 m6A 분해 기능을 공유하는 세 단백질' }, { color: COLOR.ink, role: 'head' })
        ) +
        fade(
          phaseOut(time, RIBOSOME + 2.0, RIBOSOME + 2.5) * (1 - responseOff),
          badge(466, 10, 118, { en: 'IFN-γ response ON', ko: 'IFN-γ 반응 켜짐' }, COLOR.ink, 0.12)
        ) +
        fade(
          responseOff * (1 - paralogMode),
          badge(466, 10, 128, { en: 'IFN-γ response weak', ko: 'IFN-γ 반응 약화' }, COLOR.pink, 0.14)
        ) +
        fade(
          paralogMode,
          badge(466, 10, 124, { en: 'YTHDF1 / 2 / 3', ko: 'YTHDF1 / 2 / 3' }, COLOR.pink, 0.15)
        ) +
        rbox(14, 33, 452, 1, 0.5, 'url(#ythdf-rail-fade)')
    )

    STRAND_Y.forEach((level, s) => {
      const base = s ? level : first(time)
      const near = s ? 1 : phaseInOut(time, ZOOM, ZOOM + 0.95)
      const seen = s ? phaseOut(time, OTHERS - 0.25, OTHERS + 0.15) : 1
      if (seen <= 0) return
      const bind = s ? OTHERS + 0.35 : BIND
      const start = s ? OTHERS + 1.3 : BREAK
      const whole = STEP * LETTERS.length
      const leave = s ? 1 : phaseInOut(time, 3.0, 3.95)
      const x = mix(mix(82, 250, leave), LEFT, near)
      const y = mix(mix(238, 214, leave), base, near)
      const length = mix(184, whole, near) * (s ? 1 : mix(0.5, 1, leave)) * (s ? 1 : phase(time, 2.3, 3.1))
      const lost = LETTERS.length * clamp((time - start) / 1.7)
      const left = 1 - lost / LETTERS.length
      const at = (i: number) => x + ((i + 0.5) * length) / LETTERS.length
      const y0 = (i: number) => y + mix(5, 3, near) * Math.sin((2 * Math.PI * 4 * (i + 0.5)) / LETTERS.length)

      let part =
        left > 0.02
          ? line(wave(x, y, length * left, mix(5, 3, near), 4 * left), near >= 1 ? COLOR.soft : COLOR.ink, 2.3)
          : ''

      const text = LETTERS.split('')
        .map((letter, i) => {
          const fallen = clamp(lost - (LETTERS.length - 1 - i))
          const [dx, dy] = crumbs[s][i]
          const col = i === MARK && fallen < 1 ? COLOR.pink : fallen < 1 ? COLOR.ink : COLOR.dim
          return fade(
            1 - 0.72 * fallen,
            `<text x="${n1(at(i) + 9 * dx * fallen)}" y="${n1(y0(i) - 6 + (13 + 9 * dy) * fallen)}" text-anchor="middle" font-size="14.5" font-weight="600" style="${MONO}" fill="${col}">${letter}</text>`
          )
        })
        .join('')
      part += fade(phase(near, 0.58, 1), text)

      const tag = clamp(LETTERS.length - MARK - lost)
      const top = y0(MARK) - 29
      const rawCome = clamp((time - bind) / 0.72)
      const come = phaseOut(time, bind, bind + 0.72)
      const snap = rawCome > 0 ? easeOutBack(rawCome, 1.1) : 0

      // m6A mark stalk & dot (plus subtle glow right before YTHDF docks)
      const preGlow = !s ? phaseOut(time, BIND - 0.9, BIND - 0.2) * (1 - come) : 0
      part += fade(
        phase(near, 0.68, 1) * tag,
        fade(preGlow, circle(at(MARK), top + 5, 13, 'url(#ythdf-pink-glow)')) +
          line(`M${n1(at(MARK))} ${n1(top + 10)}V${n1(top + 5)}`, COLOR.pink, 2) +
          circle(at(MARK), top + 5, 4.4, COLOR.pink)
      )

      // Strand 1 annotations: IRF1 mRNA tag, m6A mark callout, and 3' poly(A) tail bracket
      if (!s) {
        part += fade(
          phaseOut(time, ZOOM + 0.95, ZOOM + 1.35) * (1 - paralogMode),
          label(LEFT, base - 58, 'IRF1 mRNA', { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' })
        )
        part += fade(
          phaseOut(time, ZOOM + 1.1, ZOOM + 1.5) * (1 - come),
          label(at(MARK) + 10, top + 7, { en: 'm6A mark', ko: 'm6A 표시' }, { color: COLOR.pink, extra: 'style="font-size:11px;font-weight:600"' })
        )
        const tailFade = phaseOut(time, ZOOM + 1.1, ZOOM + 1.5) * clamp(1 - lost / 5) * (1 - paralogMode)
        if (tailFade > 0) {
          const tx0 = at(16) - 6
          const tx1 = at(23) + 6
          part += fade(
            tailFade,
            line(`M${n1(tx0)} ${n1(base + 11)}v4H${n1(tx1)}v-4`, COLOR.dim, 1) +
              label((tx0 + tx1) / 2, base + 27, { en: 'poly(A) tail', ko: '꼬리 부위 (분해 시작)' }, { anchor: 'middle', color: COLOR.dim, role: 'meta' })
          )
        }
      }

      if (come > 0) {
        part += fade(come, reader(at(MARK) + 56 * (1 - snap), top - 1 - 15 * (1 - snap), `YTHDF${s + 1}`))
      }

      // Subtle decay note beside each YTHDF reader during Act 2b (in clean empty space right of capsule)
      if (paralogMode > 0) {
        part += fade(
          paralogMode * 0.88,
          label(at(MARK) + 60, top - 6, { en: `→ 3' tail decay (YTHDF${s + 1})`, ko: `→ 꼬리부터 분해 (YTHDF${s + 1})` }, { anchor: 'start', color: COLOR.soft, role: 'meta' })
        )
      }

      out += fade(seen, part)
    })

    return fade(over, out + ribosomes(time))
  }

  /** Ribosomes translating IRF1 mRNA and IRF1 proteins activating TAP1 / TAPBP genes (5.2 – 13.4 s). */
  function ribosomes(time: number): string {
    const shown = phaseOut(time, ZOOM + 0.8, ZOOM + 1.2) * (1 - phaseOut(time, OTHERS - 0.95, OTHERS - 0.4))
    if (shown <= 0) return ''
    const lost = phaseInOut(time, BREAK + 0.9, BREAK + 1.55)
    const y = first(time)
    const stop = LEFT + 15 * STEP

    let out =
      rbox(14, 198, 452, 82, 8, COLOR.faint, `fill-opacity="0.13" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      line(wave(30, GENES.y, 420, -5.5, 10), COLOR.dim, 1.5) +
      line(wave(30, GENES.y, 420, 5.5, 10), COLOR.dim, 1.5)

    range(2).forEach((r) => {
      const start = RIBOSOME + 0.8 * r
      const t = clamp((time - start) / 1.5)
      const x = mix(LEFT + 12, stop, t)
      const done = phaseOut(time, start + 1.5, start + 1.8)
      const land = phaseInOut(time, start + 1.6, start + 2.45)
      const chain: Point[] = range(Math.floor(8 * t)).map((k) => [x + 4.5 * Math.sin(1.7 * k), y + 18 + 3.2 * k])
      out += fade(
        clamp(t * 8) * (1 - done),
        dots(chain, 2.3, COLOR.ink) + placeMotif('m-ribosome', x, y + 1, 0.14, { opacity: 0.94 })
      )
      const gene = GENES.x[1 - r]
      const on = phaseOut(time, start + 2.35, start + 2.7) * (1 - lost)
      const px = mix(stop, gene, land)
      const py = mix(y + 34, GENES.y - 16, land)
      out += fade(
        done * (1 - lost),
        rbox(px - 18, py - 8.5, 36, 17, 8.5, COLOR.ink) +
          `<text x="${n1(px)}" y="${n1(py + 3.4)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${COLOR.bg}">IRF1</text>`
      )
      out += fade(
        on,
        line(wave(gene - 42, GENES.y, 84, -5.5, 2), COLOR.ink, 2.5) +
          line(wave(gene - 42, GENES.y, 84, 5.5, 2), COLOR.ink, 2.5) +
          line(`M${n1(gene + 24)} ${n1(GENES.y - 10)}v-11h14m-4 -3l4 3l-4 3`, COLOR.pink, 1.4)
      )
      out += label(gene, GENES.y + 24, GENES.names[1 - r], {
        anchor: 'middle',
        color: lit(on),
        role: 'head',
      })
      if (r) {
        out += fade(
          land * (1 - lost),
          label(GENES.x[0] - 26, GENES.y - 12, { en: 'IRF1 protein', ko: 'IRF1 단백질' }, { anchor: 'end', color: COLOR.ink, role: 'meta', extra: HALO })
        )
      }
    })

    return fade(
      shown,
      out +
        label(24, 293, { en: 'IFN-γ response genes (help immune cells recognize cancer)', ko: 'IFN-γ 반응 유전자 (면역세포가 암세포를 알아보도록 도움)' }, { role: 'meta', color: COLOR.dim })
    )
  }

  /** One MKN1 cell condition row inside Act 3. */
  function cellRow(g: number, y: number, time: number): string {
    const { name, halfLabel, present, mrnas } = groups[g]
    const hours = clamp((time - ROW_START[g]) / RUN) * HOURS
    const isTriple = g === 2
    const activeGlow = time >= ROW_START[g] && time < ROW_START[g] + RUN + 0.4
    const strokeColor = isTriple && hours > 1.2 ? COLOR.pink : activeGlow ? COLOR.soft : COLOR.faint

    let out =
      rbox(ROW.left, y, ROW.w, ROW.h, 7, COLOR.faint, `fill-opacity="0.16" stroke="${strokeColor}" stroke-width="1"`) +
      label(ROW.left + 10, y + 18, name, {
        color: COLOR.ink,
        extra: 'style="font-size:11px;font-weight:600"',
      }) +
      label(ROW.left + ROW.w - 10, y + 18, halfLabel, {
        anchor: 'end',
        color: isTriple ? COLOR.pink : COLOR.soft,
        extra: `style="${MONO};font-size:10.5px;font-weight:600"`,
      })

    const pool = (p: number): Point => [POOL.x + POOL.step * (p - 1), y + 14]
    range(3).forEach((k) => {
      const [px, py] = pool(k + 1)
      out += present.includes(k + 1)
        ? token(px, py, k + 1)
        : circle(px, py, 7.1, 'none', COLOR.dim, 'stroke-dasharray="2.2 2.2"') +
          `<text x="${n1(px)}" y="${n1(py + 3.6)}" text-anchor="middle" font-size="10.5" fill="${COLOR.dim}">${k + 1}</text>`
    })

    mrnas.forEach(({ life, by }, i) => {
      const mx = SLOT.left + SLOT.pitch * i
      const base = y + 48
      const broken = phase(hours, life - 0.02, life + 0.18)
      const mark: Point = [mx + 0.42 * SLOT.length, base - 5.5]
      if (broken < 1) {
        const left = 1 - broken
        out += line(wave(mx, base, SLOT.length * left, 2.8, 2 * left), isTriple ? COLOR.ink : COLOR.soft, isTriple ? 2.5 : 2.1)
        if (left > 0.42) {
          out += line(`M${n1(mark[0])} ${n1(base - 2)}V${n1(mark[1])}`, COLOR.pink, 1.1) + circle(mark[0], mark[1], 2.3, COLOR.pink)
        }
      }
      if (broken > 0) {
        const bits = range(4).map((k) => `M${n1(mx + 6.8 * k)} ${n1(base + (k % 2 ? 2 : -1))}h${n1(2.4 * broken)}`).join('')
        out += line(bits, COLOR.dim, 1.4, `opacity="${broken.toFixed(2)}"`)
      }
      const come = by && life < HOURS ? phaseOut(hours, life - 0.34, life - 0.06) : 0
      if (come > 0) {
        const [px, py] = pool(by)
        out += token(mix(px, mark[0], come), mix(py, base - 10, come) + 12 * Math.sin(Math.PI * come), by)
      }
    })
    return out
  }

  /** Act 3 (17.6 – 28.4 s): MKN1 cell redundancy simulation + quantitative half-life decay plot. */
  function compare(time: number): string {
    const seen = phaseInOut(time, COMPARE - 0.35, COMPARE + 0.3) * (1 - phaseInOut(time, MOUSE - 0.35, MOUSE + 0.25))
    if (seen <= 0) return ''

    // Active clock shows elapsed hours for whichever row is currently running
    let activeIdx = 0
    if (time >= ROW_START[2] - 0.4) activeIdx = 2
    else if (time >= ROW_START[1] - 0.4) activeIdx = 1
    const activeHours = clamp((time - ROW_START[activeIdx]) / RUN) * HOURS

    const rows = range(3)
      .map((g) => fade(g ? phaseOut(time, ROW_START[g] - 0.55, ROW_START[g] - 0.1) : 1, cellRow(g, ROW.top + ROW.pitch * g, time)))
      .join('')

    // Quantitative decay curve panel (right top)
    const dx = (h: number) => mix(DECAY_PLOT.x0, DECAY_PLOT.x1, clamp(h / PLOT_MAX_H))
    const dy = (pct: number) => mix(DECAY_PLOT.y1, DECAY_PLOT.y0, clamp(pct / 100))
    const halfY = dy(50)

    let plot =
      rbox(296, 48, 170, 146, 7, COLOR.faint, `fill-opacity="0.15" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(306, 65, { en: 'IRF1 mRNA remaining', ko: '남은 IRF1 mRNA 비율' }, { color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' })

    ;[0, 50, 100].forEach((p) => {
      const py = dy(p)
      plot +=
        line(`M${DECAY_PLOT.x0} ${n1(py)}H${DECAY_PLOT.x1}`, p === 50 ? COLOR.pink : COLOR.faint, p === 50 ? 0.9 : 0.65, p === 50 ? 'stroke-dasharray="3 2.5" opacity="0.72"' : 'opacity="0.5"') +
        label(DECAY_PLOT.x0 - 5, py + 3, `${p}%`, { anchor: 'end', color: p === 50 ? COLOR.pink : COLOR.dim, extra: `style="${MONO};font-size:8.5px"` })
    })
    ;[0, 1, 2].forEach((h) => {
      const px = dx(h)
      plot +=
        line(`M${n1(px)} ${DECAY_PLOT.y1}V${DECAY_PLOT.y1 + 3.5}`, COLOR.dim, 0.85) +
        label(px, DECAY_PLOT.y1 + 13, `${h}h`, { anchor: 'middle', color: COLOR.dim, extra: `style="${MONO};font-size:8.5px"` })
    })
    plot += line(`M${DECAY_PLOT.x0} ${DECAY_PLOT.y0}V${DECAY_PLOT.y1}H${DECAY_PLOT.x1}`, COLOR.dim, 0.9, 'opacity="0.75"')

    const curveColors = [COLOR.dim, COLOR.soft, COLOR.pink]
    const curveWidths = [1.5, 1.75, 2.3]
    groups.forEach((group, g) => {
      const prog = clamp((time - ROW_START[g]) / RUN)
      if (prog <= 0) return
      const maxH = Math.min(PLOT_MAX_H, 2 * group.halfLife)
      const curH = maxH * prog
      const endPct = Math.max(0, 100 * (1 - 0.5 * (curH / group.halfLife)))
      const pathD = `M${n1(dx(0))} ${n1(dy(100))}L${n1(dx(curH))} ${n1(dy(endPct))}`
      if (g === 2) {
        plot += area(`${pathD}L${n1(dx(curH))} ${DECAY_PLOT.y1}L${DECAY_PLOT.x0} ${DECAY_PLOT.y1}Z`, 'url(#ythdf-decay-pink)')
      }
      plot += line(pathD, curveColors[g], curveWidths[g])

      // Mark the exact 50% half-life crossing once the line passes it
      if (curH >= group.halfLife) {
        const hx = dx(group.halfLife)
        const hlOp = phaseOut(curH, group.halfLife, Math.min(maxH, group.halfLife + 0.25))
        const lx = g === 0 ? hx - 5 : g === 1 ? hx + 7 : hx + 2
        const ly = g === 2 ? halfY - 10 : g === 0 ? halfY + 13 : halfY + 13
        const anchor = g === 0 ? 'end' : g === 1 ? 'start' : 'end'
        plot += fade(
          hlOp,
          circle(hx, halfY, g === 2 ? 3.4 : 2.6, curveColors[g], COLOR.bg) +
            label(lx, ly, group.halfLabel, {
              anchor,
              color: g === 2 ? COLOR.pink : curveColors[g],
              extra: `style="${MONO};font-size:8.6px;font-weight:${g === 2 ? 700 : 600}" ${HALO}`,
            })
        )
      }
    })

    // Right bottom card: IRF1 protein output bars
    let bars =
      rbox(296, 198, 170, 50, 7, COLOR.faint, `fill-opacity="0.15" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(306, 210, { en: 'IRF1 protein at 2 h', ko: '2시간 뒤 IRF1 단백질' }, { color: COLOR.soft, extra: 'style="font-size:9.5px;font-weight:600"' })

    const maxRatio = Math.max(2.2, finalProteinRatio(2))
    range(3).forEach((g) => {
      const by = 221 + g * 9.5
      const prog = phaseOut(time, ROW_START[g], ROW_START[g] + RUN)
      const ratio = finalProteinRatio(g) * prog
      const bw = ratio > 0 ? Math.max(4, (ratio / maxRatio) * 76) : 0
      const col = curveColors[g]
      bars +=
        label(306, by + 2.5, groups[g].short, { color: g === 2 ? COLOR.pink : COLOR.soft, extra: 'style="font-size:8.8px"' }) +
        rbox(348, by - 3.5, 76, 5.4, 2.5, COLOR.faint, 'fill-opacity="0.4"') +
        (bw > 0.2 ? rbox(348, by - 3.5, bw, 5.4, 2.5, col) : '') +
        fade(
          phaseOut(prog, 0.15, 0.55),
          label(458, by + 2.5, `${ratio.toFixed(1)}×`, { anchor: 'end', color: g === 2 ? COLOR.pink : col, extra: `style="${MONO};font-size:8.8px;font-weight:${g === 2 ? 700 : 500}"` })
        )
    })

    return fade(
      seen,
      label(14, 22, { en: 'Redundancy in gastric cancer cells', ko: '위암 세포(MKN1)의 기능 중복 비교' }, { color: COLOR.ink, role: 'head' }) +
        label(14, 37, { en: 'Each row tracks IRF1 mRNA and protein over 2 hours', ko: '세 조건의 IRF1 mRNA 분해와 단백질 생성 추적 (2시간)' }, { role: 'meta', color: COLOR.soft }) +
        rbox(408, 10, 58, 18, 9, COLOR.faint, `fill-opacity="0.28" stroke="${COLOR.dim}" stroke-width="0.9"`) +
        label(437, 22.5, `${activeHours.toFixed(1)} h`, { anchor: 'middle', color: COLOR.ink, extra: `style="${MONO};font-size:10.5px;font-weight:600"` }) +
        rows +
        plot +
        bars +
        label(14, 268, { en: 'YTHDF1/2/3 share the same job: losing one lets the others fill in', ko: '세 단백질은 같은 일을 하여 하나가 줄어도 나머지가 빈자리를 채움' }, { role: 'meta', color: COLOR.soft }) +
        label(14, 284, { en: 'Published MKN1 half-lives: 1.06 h, 1.37 h, 2.35 h (Jang et al. 2024)', ko: 'MKN1 위암 세포 측정 반감기: 1.06, 1.37, 2.35시간 (Jang et al. 2024)' }, { role: 'meta', color: COLOR.dim })
    )
  }

  /** Act 4 (28.4 – 39.4 s): Mouse tumor growth, T/NK cell infiltration, IFN-gamma block, and immunodeficient control. */
  function mice(time: number): string {
    const seen = phaseInOut(time, MOUSE - 0.15, MOUSE + 0.45) * (1 - phaseInOut(time, HUMAN - 0.4, HUMAN + 0.2))
    if (seen <= 0) return ''

    const day = DAYS * phaseInOut(time, MOUSE + 0.7, MOUSE + 3.6)
    const lensIn = phaseOut(time, MOUSE + 2.4, MOUSE + 3.1)
    const infiltrate = clamp((time - (MOUSE + 3.0)) / 1.9)
    const blockProg = phaseInOut(time, IFN_BLOCK + 0.1, IFN_BLOCK + 1.9)
    const immunoIn = phaseOut(time, IMMUNODEF, IMMUNODEF + 0.75)

    const gx = (d: number) => mix(GROWTH_PLOT.x0, GROWTH_PLOT.x1, clamp(d / DAYS))
    const gy = (vol: number) => mix(GROWTH_PLOT.y1, GROWTH_PLOT.y0, clamp(vol / largest))

    const curvePath = (fn: (d: number) => number, maxD: number) => {
      const steps = 20
      return range(steps + 1)
        .map((i) => {
          const d = (maxD * i) / steps
          return `${i ? 'L' : 'M'}${n1(gx(d))} ${n1(gy(fn(d)))}`
        })
        .join('')
    }

    // Left panel: tumor growth plot + mouse silhouettes
    let leftCard =
      rbox(14, 48, 228, 214, 7, COLOR.faint, `fill-opacity="0.15" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(24, 65, { en: 'Tumor growth (Days 0–23)', ko: '종양 크기 변화 (0~23일)' }, { color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
      label(232, 65, { en: `Day ${Math.round(day)}`, ko: `${Math.round(day)}일` }, { anchor: 'end', color: COLOR.pink, extra: `style="${MONO};font-size:10px;font-weight:600"` })

    ;[0, 0.5, 1].forEach((f) => {
      const py = mix(GROWTH_PLOT.y1, GROWTH_PLOT.y0, f)
      leftCard +=
        line(`M${GROWTH_PLOT.x0} ${n1(py)}H${GROWTH_PLOT.x1}`, COLOR.faint, 0.7, 'opacity="0.5"') +
        label(GROWTH_PLOT.x0 - 5, py + 3, `${Math.round(f * 100)}%`, { anchor: 'end', color: COLOR.dim, extra: `style="${MONO};font-size:8.5px"` })
    })
    ;[0, 10, 20].forEach((d) => {
      const px = gx(d)
      leftCard +=
        line(`M${n1(px)} ${GROWTH_PLOT.y1}V${GROWTH_PLOT.y1 + 3.5}`, COLOR.dim, 0.85) +
        label(px, GROWTH_PLOT.y1 + 13, `${d}d`, { anchor: 'middle', color: COLOR.dim, extra: `style="${MONO};font-size:8.5px"` })
    })
    leftCard += line(`M${GROWTH_PLOT.x0} ${GROWTH_PLOT.y0}V${GROWTH_PLOT.y1}H${GROWTH_PLOT.x1}`, COLOR.dim, 0.9, 'opacity="0.75"')

    if (day > 0.2) {
      const pCtrl = curvePath(tumors[0].volume, day)
      const pKd = curvePath(tumors[1].volume, day)
      leftCard +=
        line(pCtrl, COLOR.soft, 1.9) +
        line(pKd, COLOR.pink, 2.3) +
        circle(gx(day), gy(tumors[0].volume(day)), 2.8, COLOR.soft) +
        circle(gx(day), gy(tumors[1].volume(day)), 3.2, COLOR.pink)

      if (day > 16) {
        const lblOp = phaseOut(day, 16, 22)
        leftCard += fade(
          lblOp,
          label(GROWTH_PLOT.x1 - 6, gy(tumors[0].volume(DAYS)) + 11, { en: 'Control', ko: '대조군' }, { anchor: 'end', color: COLOR.soft, extra: `style="font-size:9.2px;font-weight:600" ${HALO}` }) +
            label(GROWTH_PLOT.x1 - 4, gy(tumors[1].volume(DAYS)) - 6, { en: 'Ythdf1↓', ko: 'Ythdf1↓' }, { anchor: 'end', color: COLOR.pink, extra: `style="font-size:9.5px;font-weight:700" ${HALO}` })
        )
      }
    }

    // IFN-gamma blockade rebound curve (Stage 4b)
    if (blockProg > 0) {
      const bd = DAYS * blockProg
      const pBlock = curvePath(blockVolume, bd)
      const endY = gy(blockVolume(DAYS))
      leftCard +=
        line(pBlock, COLOR.ink, 1.9, 'stroke-dasharray="4 2.5"') +
        circle(gx(bd), gy(blockVolume(bd)), 3.0, COLOR.ink) +
        fade(
          phaseOut(blockProg, 0.72, 1),
          line(arrow([GROWTH_PLOT.x1 + 11, gy(tumors[1].volume(DAYS)) - 2], [GROWTH_PLOT.x1 + 11, endY + 2], 4.2), COLOR.ink, 1.15) +
            label(GROWTH_PLOT.x1 - 24, gy(blockVolume(19)) - 10, { en: '+ anti-IFN-γ', ko: '+ IFN-γ 차단' }, { anchor: 'end', color: COLOR.ink, extra: `style="font-size:9.2px;font-weight:600" ${HALO}` })
        )
    }

    // Two mouse silhouettes below the growth chart
    const r0 = 12.2 * Math.cbrt(tumors[0].volume(day) / largest)
    const r1 = 12.2 * Math.cbrt(tumors[1].volume(day) / largest)
    leftCard +=
      mouse(68, 219, r0, COLOR.soft) +
      label(72, 252, { en: 'Usual Ythdf1', ko: 'Ythdf1 그대로' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
      mouse(174, 219, r1, COLOR.pink) +
      label(178, 252, { en: 'Less Ythdf1', ko: 'Ythdf1 줄임' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' })

    // Right top card: infiltrating T & NK cell lenses
    let rightTop =
      rbox(254, 48, 212, 114, 7, COLOR.faint, `fill-opacity="0.15" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(264, 64, { en: 'Tumor immune infiltrate', ko: '종양 내 면역세포 침윤' }, { color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
      circle(404, 60.5, 3.0, COLOR.pink) +
      label(411, 64, { en: 'T & NK', ko: 'T, NK세포' }, { color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' })

    tumors.forEach((tumor, g) => {
      const cx = LENS.cx[g]
      const immune = new Set(tumor.immune.slice(0, Math.round(tumor.immune.length * infiltrate)))
      const place = ([fx, fy]: Point): Point => [cx + fx, LENS.cy + fy]
      rightTop += fade(
        lensIn,
        circle(cx, LENS.cy, LENS.r, COLOR.bg, g ? COLOR.pink : COLOR.soft) +
          dots(field.filter((_, i) => !immune.has(i)).map(place), 2.4, COLOR.dim) +
          dots(field.filter((_, i) => immune.has(i)).map(place), 3.1, COLOR.pink) +
          label(cx, 154, g ? { en: 'Ythdf1↓ ~21%', ko: 'Ythdf1↓ ~21%' } : { en: 'Control ~7%', ko: '대조군 ~7%' }, {
            anchor: 'middle',
            color: g ? COLOR.pink : COLOR.soft,
            extra: `style="${MONO};font-size:9.5px;font-weight:${g ? 700 : 500}"`,
          })
      )
    })
    rightTop += fade(
      phaseOut(infiltrate, 0.35, 0.85),
      line(arrow([345, LENS.cy], [375, LENS.cy], 4.5), COLOR.pink, 1.3) +
        label(360, LENS.cy - 7, '~3×', { anchor: 'middle', color: COLOR.pink, extra: `style="${MONO};font-size:10px;font-weight:700"` })
    )

    // Right bottom card: causal controls (IFN-gamma blockade + immunodeficient mice)
    const controlsIn = phaseOut(time, IFN_BLOCK - 0.1, IFN_BLOCK + 0.5)
    const rightBot = fade(
      controlsIn,
      rbox(254, 170, 212, 92, 7, COLOR.faint, `fill-opacity="0.15" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(264, 186, { en: 'Causal controls in mice', ko: '원인 확인 대조 실험' }, { color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
        // Control 1: IFN-gamma blockade
        circle(268, 205, 3.2, COLOR.ink) +
        label(277, 208, { en: 'IFN-γ blocked: growth rebounds', ko: 'IFN-γ 차단: 종양 다시 빨리 성장' }, { color: COLOR.ink, extra: 'style="font-size:10px;font-weight:500"' }) +
        label(277, 220, { en: 'Confirms IFN-γ mediates effect', ko: '효과 일부가 IFN-γ 신호에서 기인' }, { color: COLOR.dim, extra: 'style="font-size:9.2px"' }) +
        line('M264 227H456', COLOR.faint, 0.85) +
        // Control 2: Immunodeficient mice
        fade(
          immunoIn,
          circle(268, 241, 3.2, 'none', COLOR.soft) +
            label(277, 244, { en: 'No T/NK cells:', ko: '면역 결핍 마우스:' }, { color: COLOR.soft, extra: 'style="font-size:10px;font-weight:500"' }) +
            rbox(402, 235, 52, 4.8, 2.4, COLOR.soft, 'fill-opacity="0.55"') +
            rbox(402, 243, 40 * immunoIn, 4.8, 2.4, COLOR.pink, 'fill-opacity="0.78"') +
            label(277, 256, { en: 'Ythdf1↓ still modestly slower', ko: '면역 없이도 종양 성장 약간 둔화' }, { color: COLOR.dim, extra: 'style="font-size:9.2px"' })
        )
    )

    return fade(
      seen,
      label(14, 22, { en: 'Mouse tumor model (colorectal cancer)', ko: '마우스 종양 실험 (대장암 세포 모델)' }, { color: COLOR.ink, role: 'head' }) +
        label(14, 37, { en: 'No suitable mouse gastric model; colorectal cells tested', ko: '적합한 마우스 위암 모델이 없어 대장암 세포로 검증' }, { role: 'meta', color: COLOR.soft }) +
        leftCard +
        rightTop +
        rightBot +
        label(14, 282, { en: 'Immunity and IFN-γ drive much of the effect, but not everything', ko: '면역세포와 IFN-γ가 핵심이지만 면역 반응만으로 모두 설명되지는 않음' }, { role: 'meta', color: COLOR.dim })
    )
  }

  /** Act 5 & END/Infinity still (39.4 – 48.6 s): Human gastric cancer cohort (n = 400, survival) + study synthesis. */
  function human(time: number): string {
    const seen = phaseInOut(time, HUMAN - 0.15, HUMAN + 0.45)
    if (seen <= 0) return ''

    const waffleProg = phaseOut(time, HUMAN + 0.35, HUMAN + 2.4)
    const survProg = phaseInOut(time, SURV + 0.1, SURV + 2.1)
    const r1In = phaseOut(time, SYNTH_R1, SYNTH_R1 + 0.9)
    const r2In = phaseOut(time, SYNTH_R2, SYNTH_R2 + 0.9)

    // Card 1 (top-left): 400 gastric cancer patients, 64% moderate/high YTHDF1 in tumor core
    const totalDots = 100
    const highDots = 64
    const litCount = Math.round(totalDots * waffleProg)
    let waffle = ''
    range(totalDots).forEach((i) => {
      if (i >= litCount) return
      const col = i % 20
      const row = Math.floor(i / 20)
      const cx = 27 + col * 6.8
      const cy = 79 + row * 9.2
      const isHigh = i < highDots
      waffle += circle(cx, cy, 2.35, isHigh ? COLOR.pink : COLOR.faint, isHigh ? '' : COLOR.dim)
    })

    const card1 =
      rbox(14, 46, 220, 106, 7, COLOR.faint, `fill-opacity="0.15" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(24, 63, { en: 'Gastric tumor core (n = 400)', ko: '위암 종양 중심부 (400명)' }, { color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
      waffle +
      fade(
        phaseOut(waffleProg, 0.45, 0.95),
        label(224, 98, '64%', { anchor: 'end', color: COLOR.pink, extra: `style="${MONO};font-size:21px;font-weight:700"` }) +
          label(224, 113, { en: 'mod / high', ko: '중간 이상' }, { anchor: 'end', color: COLOR.soft, extra: 'style="font-size:9.5px;font-weight:500"' }) +
          label(224, 125, 'YTHDF1', { anchor: 'end', color: COLOR.dim, extra: 'style="font-size:9.2px"' })
      ) +
      label(24, 142, { en: 'Each dot = 4 patients (tissue samples)', ko: '점 1개 = 환자 4명 (종양 조직 분석)' }, { color: COLOR.dim, extra: 'style="font-size:9.2px"' })

    // Card 2 (bottom-left): Public patient survival records
    const sx0 = 42
    const sx1 = 220
    const sy0 = 188
    const sy1 = 240
    const lowPath = stepPath(SURV_LOW, sx0, sx1, sy0, sy1, survProg)
    const highPath = stepPath(SURV_HIGH, sx0, sx1, sy0, sy1, survProg)

    const card2 = fade(
      phaseOut(time, SURV - 0.15, SURV + 0.35),
      rbox(14, 160, 220, 108, 7, COLOR.faint, `fill-opacity="0.15" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(24, 176, { en: 'Public patient survival', ko: '공개 환자 생존 자료' }, { color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
        line(`M${sx0} ${sy0}V${sy1}H${sx1}`, COLOR.dim, 0.9, 'opacity="0.75"') +
        label(sx0 - 5, sy0 + 3, '100', { anchor: 'end', color: COLOR.dim, extra: `style="${MONO};font-size:8.2px"` }) +
        label(sx0 - 5, sy1 + 3, '0%', { anchor: 'end', color: COLOR.dim, extra: `style="${MONO};font-size:8.2px"` }) +
        label(sx1, sy1 + 10, { en: 'Time →', ko: '경과 시간 →' }, { anchor: 'end', color: COLOR.dim, extra: 'style="font-size:8.5px"' }) +
        (lowPath
          ? area(`${lowPath}L${n1(mix(sx0, sx1, survProg))} ${sy1}L${sx0} ${sy1}Z`, 'url(#ythdf-surv-ink)') +
            line(lowPath, COLOR.ink, 1.8)
          : '') +
        (highPath ? line(highPath, COLOR.pink, 2.1) : '') +
        fade(
          phaseOut(survProg, 0.65, 1),
          label(sx1 - 2, sy0 + 13, { en: 'Low YTHDF1', ko: '낮은 YTHDF1' }, { anchor: 'end', color: COLOR.ink, extra: `style="font-size:9px;font-weight:600" ${HALO}` }) +
            label(sx1 - 2, sy1 - 6, { en: 'High YTHDF1', ko: '높은 YTHDF1' }, { anchor: 'end', color: COLOR.pink, extra: `style="font-size:9px;font-weight:700" ${HALO}` })
        ) +
        label(24, 260, { en: 'Observational link only, not causal proof', ko: '상관관계 경향, 원인 입증은 아님' }, { color: COLOR.dim, extra: 'style="font-size:9.2px"' })
    )

    // Card 3 (top-right): Mechanism & MKN1 half-life summary
    const barX = 342
    const barMaxW = 74
    const hlRows = [
      { label: { en: 'All 3 present', ko: '셋 모두 있음' }, h: 1.06, txt: '1.1 h', col: COLOR.dim, bold: false },
      { label: { en: 'YTHDF1↓', ko: 'YTHDF1만 줄임' }, h: 1.37, txt: '1.4 h', col: COLOR.soft, bold: false },
      { label: { en: 'All 3↓', ko: '셋 모두 줄임' }, h: 2.35, txt: '2.4 h', col: COLOR.pink, bold: true },
    ]
    const card3 = fade(
      r1In,
      rbox(246, 46, 220, 106, 7, COLOR.faint, `fill-opacity="0.15" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(256, 63, { en: 'IRF1 mRNA half-life (MKN1)', ko: 'IRF1 mRNA 반감기 요약' }, { color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
        // Mechanism strip
        rbox(256, 71, 66, 15, 7.5, COLOR.pink, `fill-opacity="0.16" stroke="${COLOR.pink}" stroke-opacity="0.55" stroke-width="0.8"`) +
        label(289, 81.5, 'YTHDF1/2/3', { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:8.6px;font-weight:700"' }) +
        line('M325 78.5H338M335 76.2L338 78.5L335 80.8', COLOR.dim, 0.9) +
        label(342, 81.5, { en: 'm6A decay', ko: 'm6A 분해' }, { color: COLOR.soft, extra: 'style="font-size:8.8px"' }) +
        line('M392 78.5H405M402 76.2L405 78.5L402 80.8', COLOR.dim, 0.9) +
        label(409, 81.5, '↓ IRF1', { color: COLOR.ink, extra: 'style="font-size:9px;font-weight:600"' }) +
        hlRows
          .map((row, idx) => {
            const ry = 104 + idx * 18
            const bw = (row.h / PLOT_MAX_H) * barMaxW * r1In
            return (
              label(256, ry + 3, row.label, { color: row.bold ? COLOR.pink : COLOR.soft, extra: `style="font-size:9.5px;font-weight:${row.bold ? 600 : 400}"` }) +
              rbox(barX, ry - 4.5, barMaxW, 6.5, 2.5, COLOR.faint, 'fill-opacity="0.4"') +
              rbox(barX, ry - 4.5, bw, 6.5, 2.5, row.col) +
              label(457, ry + 3, row.txt, { anchor: 'end', color: row.col, extra: `style="${MONO};font-size:9.5px;font-weight:${row.bold ? 700 : 500}"` })
            )
          })
          .join('')
    )

    // Card 4 (bottom-right): Mouse validation & clinical outlook
    const card4 = fade(
      r2In,
      rbox(246, 160, 220, 108, 7, COLOR.faint, `fill-opacity="0.15" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(256, 176, { en: 'In vivo & research outlook', ko: '마우스 검증과 연구 한계' }, { color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
        circle(260, 196, 3.2, COLOR.pink) +
        label(269, 199, { en: 'Ythdf1↓: smaller tumor, ↑ T & NK', ko: 'Ythdf1↓: 종양 감소, T, NK 증가' }, { color: COLOR.ink, extra: 'style="font-size:9.8px;font-weight:500"' }) +
        circle(260, 219, 3.2, COLOR.ink) +
        label(269, 222, { en: 'IFN-γ block restores fast growth', ko: 'IFN-γ 차단 시 종양 다시 빨리 성장' }, { color: COLOR.soft, extra: 'style="font-size:9.8px"' }) +
        circle(260, 242, 3.2, 'none', COLOR.soft) +
        label(269, 245, { en: 'Candidate targets; no trial yet', ko: '치료 표적 후보, 환자 치료 미적용' }, { color: COLOR.soft, extra: 'style="font-size:9.8px"' }) +
        label(256, 260, { en: 'Individual reader roles need further study', ko: '각 단백질의 역할은 추가 연구 필요' }, { color: COLOR.dim, extra: 'style="font-size:9.2px"' })
    )

    return fade(
      seen,
      label(14, 22, { en: 'Human gastric cancer & synthesis', ko: '위암 환자 조직 분석과 기전 요약' }, { color: COLOR.ink, role: 'head' }) +
        label(466, 22, 'Jang et al. (2024)', { anchor: 'end', color: COLOR.dim, role: 'meta' }) +
        label(14, 37, { en: 'Patient tumor samples, survival records, and mechanism', ko: '환자 종양 조직, 공개 생존 자료와 기전 종합' }, { role: 'meta', color: COLOR.soft }) +
        card1 +
        card2 +
        card3 +
        card4 +
        label(14, 285, { en: 'YTHDF1/2/3 curb IFN-γ immunity by accelerating IRF1 mRNA decay', ko: 'YTHDF1, 2, 3은 IRF1 mRNA 분해를 앞당겨 IFN-γ 면역 반응을 약화함' }, { role: 'meta', color: COLOR.dim })
    )
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') + arrival(time) + letters(time) + compare(time) + mice(time) + human(time),
    caption(time) {
      if (time < ZOOM) return { en: 'IFN-γ from immune cells activates IRF1 in a cancer cell', ko: '면역세포의 IFN-γ 신호로 IRF1이 켜지는 위암 세포' }
      if (time < BIND - 0.2) return { en: 'IRF1 protein from mRNA turns on immune-response genes', ko: 'mRNA로 만든 IRF1 단백질이 켜는 면역 반응 유전자' }
      if (time < OTHERS - 0.2) return { en: 'YTHDF1 binds m6A on IRF1 mRNA and accelerates its decay', ko: 'm6A 표시에 YTHDF1이 붙은 뒤 빨라지는 mRNA 분해' }
      if (time < COMPARE - 0.2) return { en: 'YTHDF2 and YTHDF3 bind the same m6A mark to degrade mRNA', ko: '같은 m6A 표시를 인식해 분해를 돕는 YTHDF2와 YTHDF3' }
      if (time < ROW_START[1] - 0.3) return { en: 'All three readers present: IRF1 mRNA half-life is ~1.1 h', ko: '세 단백질 모두 있음: IRF1 mRNA 반감기 약 1.1시간' }
      if (time < ROW_START[2] - 0.3) return { en: 'YTHDF1 reduced alone: YTHDF2 and YTHDF3 fill in (~1.4 h)', ko: 'YTHDF1만 줄임: 빈자리를 채우는 YTHDF2와 YTHDF3' }
      if (time < MOUSE - 0.2) return { en: 'All three reduced: half-life rises to ~2.4 h, more IRF1', ko: '셋 모두 줄임: 반감기 약 2.4시간으로 늘어난 IRF1 mRNA' }
      if (time < IFN_BLOCK) return { en: 'Mouse colon tumors with less Ythdf1 grow slower, more T/NK', ko: '마우스 대장암 Ythdf1 감소: 종양 성장 둔화와 T, NK 증가' }
      if (time < HUMAN - 0.2) return { en: 'Blocking IFN-γ restores growth; mild effect without T/NK', ko: 'IFN-γ 차단 시 성장 회복, 면역 결핍에서도 약한 둔화 유지' }
      if (time < SURV) return { en: '64% of 400 gastric tumors show moderate or high YTHDF1', ko: '위암 환자 400명 중 약 64%: 종양 중심부 YTHDF1 발현' }
      if (time < SYNTH_R1 + 0.6) return { en: 'Higher tumor YTHDF1 links to shorter survival (not causal)', ko: '공개 자료: YTHDF1이 높을수록 짧은 생존 경향 (인과 미입증)' }
      return { en: 'YTHDF1/2/3 curb IFN-γ immunity; candidate targets untested', ko: 'YTHDF1/2/3의 IFN-γ 반응 약화 기전과 향후 치료 표적 후보' }
    },
  }
}
