/**
 * Gene expression dosage and cell fate in the developing human brain,
 * after the dosage dominance study (Koh, Shin et al., 2026).
 *
 * A C++ program (public/sims/dosage.wasm) draws the hill, the cells, the brain cells of the model card and the
 * gene bars; this file draws everything else, so the times and places below are also those of that program.
 * Both run the simulation of seed 7 with the same draws: the bars of cell fate count the cells on the hill.
 *
 * 1. In silico developmental landscape (~390,000 human brain cells, early pregnancy to old age):
 *    Progenitor cells evolve on a bifurcating potential landscape (Neurons vs Glia) while a
 *    subset remains in the upper progenitor basin: du = -dV/du ds + sigma dW.
 * 2. Bidirectional dosage switch (NFIA): lowering NFIA shifts cells towards neurons, whereas
 *    raising NFIA shifts the same cells towards glia.
 * 3. Gene-specific responses (DLX2, HES1, and minimal-effect genes): lowering DLX2 pushes cells
 *    towards glia (opposite to NFIA); lowering HES1 sharply depletes retained progenitors; other
 *    genes barely alter cell fate.
 * 4. Genome-wide dosage dominance (~14,000 genes): genes expressed mostly in progenitors and
 *    immature cells tend to show larger effects when lowered, whereas genes expressed mostly in
 *    mature cells show larger effects when raised.
 * 5. Progenitor-dominant loss and honest caveat: stronger lowering-side dosage dominance aligns
 *    with a greater shift towards glia upon loss. These remain AI model predictions with weak
 *    agreement to laboratory experiments so far and require testing in real cells.
 */
import {
  COLOR, HALO, arrow, clamp, label, line, mix, n1, normal, phase, phaseInOut, phaseOut, range, seeded,
  type Bilingual, type Scene,
} from './core'

/** The seed that the C++ program also uses. */
const SEED = 7
const CELLS = 400
const STEPS = 72
const RATE = 5.6
const SIGMA = 0.68
/** Slight tilt of the baseline potential towards the neuronal valley. */
const TILT = 0.14

const LAND = { x: 132, scale: 48 }
const PANEL = { left: 254, right: 468, w: 214 }
const BAR = { left: 336, right: 458, h: 13, y: [164, 188, 212] }
const RNA = { columns: 6, y: [54, 72], usual: 6, lowered: 1, raised: 12 }
const ALL = { left: 264, right: 460, middle: 126, reach: 50 }

/** Timeline in seconds (~43.0s = 1.54x of original 28s). */
const RUN = 2.6
const MODEL_END = 7.5
const NFIA = 7.5
const DLX2 = 17.5
const HES1 = 22.2
const EVERY = 27.5
const HIGHLIGHT = 34.4
const LAST = 36.0
const CAVEAT = 37.6
const END = 43.0

const DEFS =
  `<linearGradient id="dosage-lifespan" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0.72"/>` +
  `<stop offset="55%" stop-color="${COLOR.soft}" stop-opacity="0.65"/>` +
  `<stop offset="100%" stop-color="${COLOR.dim}" stop-opacity="0.55"/>` +
  `</linearGradient>` +
  `<linearGradient id="dosage-axis" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0.88"/>` +
  `<stop offset="48%" stop-color="${COLOR.soft}" stop-opacity="0.55"/>` +
  `<stop offset="100%" stop-color="${COLOR.soft}" stop-opacity="0.85"/>` +
  `</linearGradient>` +
  `<linearGradient id="dosage-valley-pink" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0.11"/>` +
  `</linearGradient>`

type Dose = 'usual' | 'lowered' | 'raised'

interface RunSpec {
  at: number
  dose: Dose
  shift: number
  retain: number
  badge: Bilingual
}

/** Six developmental perturbation runs sharing identical underlying stochastic draws. */
const RUNS: RunSpec[] = [
  { at: 0.8, dose: 'usual', shift: 0, retain: 0.24, badge: { en: 'Baseline (unchanged)', ko: '기준 상태 (원래대로)' } },
  { at: 8.9, dose: 'lowered', shift: -0.48, retain: 0.20, badge: { en: 'NFIA lowered ↓', ko: 'NFIA 발현량 줄임 ↓' } },
  { at: 13.5, dose: 'raised', shift: 0.48, retain: 0.20, badge: { en: 'NFIA raised ↑', ko: 'NFIA 발현량 늘림 ↑' } },
  { at: 18.8, dose: 'lowered', shift: 0.46, retain: 0.21, badge: { en: 'DLX2 lowered ↓', ko: 'DLX2 발현량 줄임 ↓' } },
  { at: 23.4, dose: 'lowered', shift: 0.04, retain: 0.06, badge: { en: 'HES1 lowered ↓', ko: 'HES1 발현량 줄임 ↓' } },
  { at: LAST, dose: 'lowered', shift: 0.64, retain: 0.16, badge: { en: 'Early-gene loss ↓', ko: '전구세포 유전자 줄임 ↓' } },
]

const ROWS: Record<Dose, Bilingual> = {
  usual: { en: 'Unchanged', ko: '원래대로' },
  lowered: { en: 'Lowered ↓', ko: '줄임 ↓' },
  raised: { en: 'Raised ↑', ko: '늘림 ↑' },
}

/** Potential landscape V(u, s) splitting from a single progenitor well into two valleys. */
const split = (s: number) => -0.35 + 1.95 * s
const slope = (u: number, s: number) => u ** 3 - split(s) * u + TILT

const X = (u: number) => LAND.x + LAND.scale * u

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

export function create(): Scene {
  const random = seeded(SEED)
  const starts = range(CELLS).map(() => 0.15 * normal(random))
  const retainScore = range(CELLS).map(() => random())
  const retainDepth = range(CELLS).map(() => mix(0.14, 0.30, random()))
  const noise = range(CELLS).map(() => range(STEPS).map(() => (SIGMA * normal(random)) / Math.sqrt(STEPS)))

  const runs = RUNS.map(({ shift, retain }) => {
    const fates = starts.map((start, i) => {
      const staysProgenitor = retainScore[i] < retain
      const maxS = staysProgenitor ? retainDepth[i] : 1
      let u = start + (staysProgenitor ? shift * 0.25 : shift)
      for (let k = 0; k < STEPS; k++) {
        const sNow = (k / STEPS) * maxS
        const damp = staysProgenitor ? 0.52 : 1
        u += -(RATE / STEPS) * slope(u, sNow) * damp + noise[i][k] * (staysProgenitor ? 0.45 : 1)
      }
      return staysProgenitor ? 'progenitor' : u > 0 ? 'glia' : 'neuron'
    })
    const progenitors = fates.filter((fate) => fate === 'progenitor').length / CELLS
    const glia = fates.filter((fate) => fate === 'glia').length / CELLS
    return { neurons: Math.max(0, 1 - progenitors - glia), progenitors, glia }
  })

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

  /** Active simulation run index for a given timestamp. */
  const current = (time: number) => {
    if (!Number.isFinite(time) || time >= LAST - 0.45) return 5
    if (time >= EVERY) return -1 // Quiet gathering at progenitor crest during genome-wide spectrum
    return Math.max(0, RUNS.filter(({ at }, idx) => idx < 5 && time >= at - 0.45).length - 1)
  }

  /** Marks on the hill: the pool that HES1 drains and the glial valley when cells shift there. */
  function marks(time: number): string {
    const runIdx = current(time)
    if (runIdx === -1) return ''
    const start = RUNS[runIdx].at

    // Subtle progenitor basin contour highlight during HES1 depletion
    let basinCue = ''
    if (runIdx === 4) {
      const cueOp = phaseOut(time, HES1 + 0.4, HES1 + 1.0) * (1 - phase(time, EVERY - 0.5, EVERY))
      basinCue = fade(
        cueOp,
        `<ellipse cx="${LAND.x}" cy="106" rx="34" ry="17" fill="none" stroke="${COLOR.pink}" stroke-width="1" stroke-dasharray="3 2.5" opacity="0.8"/>` +
          label(LAND.x + 39, 109, { en: 'Pool ↓', ko: '유지 ↓' }, { color: COLOR.pink, extra: `style="font-size:9.5px;font-weight:600" ${HALO}` })
      )
    }

    // Subtle glial valley glow accent during strong glial shifts (NFIA raised, DLX2 lowered, Early-gene loss)
    let valleyGlow = ''
    if (runIdx === 2 || runIdx === 3 || runIdx === 5) {
      const glowOp = phaseOut(time, start + RUN * 0.55, start + RUN * 0.95)
      valleyGlow = fade(
        glowOp,
        `<ellipse cx="${n1(X(1.26))}" cy="233" rx="38" ry="12" fill="url(#dosage-valley-pink)"/>`
      )
    }

    return fade(phase(time, 0.1, 0.5), valleyGlow + basinCue)
  }

  /** Status pill centered cleanly above the landscape crest. */
  function conditionBadge(time: number): string {
    const runIdx = current(time)
    const isSpectrum = runIdx === -1
    const text: Bilingual = isSpectrum
      ? { en: '~14,000 genes in silico', ko: '유전자 약 1만 4천 개 가상 교란' }
      : RUNS[runIdx].badge
    const isPink = runIdx === 2 || runIdx === 3 || runIdx === 4 || runIdx === 5 || (isSpectrum && time >= HIGHLIGHT)
    const accent = isPink ? COLOR.pink : COLOR.soft
    const pillW = isSpectrum ? 142 : 126
    return fade(
      phase(time, 0.25, 0.65),
      rbox(
        LAND.x - pillW / 2,
        32,
        pillW,
        16,
        8,
        accent,
        `fill-opacity="0.12" stroke="${accent}" stroke-opacity="0.55" stroke-width="0.85"`
      ) +
        label(LAND.x, 43.2, text, {
          anchor: 'middle',
          color: isPink ? COLOR.pink : COLOR.ink,
          extra: 'style="font-size:9.6px;font-weight:500"',
        })
    )
  }

  /** Act 1 top-right: AI virtual brain model trained on ~390,000 human brain cells across the lifespan. */
  function modelCard(time: number): string {
    const shown = phaseOut(time, 0.15, 0.65) * (1 - phaseInOut(time, MODEL_END - 0.45, MODEL_END + 0.1))
    if (shown <= 0) return ''
    const spanIn = phaseOut(time, 1.0, 2.2)
    const copyIn = phaseOut(time, 3.3, 4.1)

    // Miniature gene copy-number icons: 1 copy (loss), 2 copies (usual), 3 copies (gain)
    const copyGlyph = (cx: number, copies: number, tag: string, accent: string) => {
      const bars = range(copies)
        .map((k) => {
          const bx = cx - ((copies - 1) * 4.5) / 2 + k * 4.5 - 1.3
          return rbox(bx, 100, 2.6, 11, 1.1, accent)
        })
        .join('')
      return bars + label(cx, 121, tag, { anchor: 'middle', color: accent, extra: 'style="font-size:8.6px;font-weight:600"' })
    }

    return fade(
      shown,
      rbox(PANEL.left, 14, PANEL.w, 114, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(264, 32, { en: 'AI model of human brain', ko: '사람 뇌 발달 AI 모델' }, { color: COLOR.ink, role: 'head' }) +
        label(264, 47, { en: '~390,000 cells learned across life', ko: '사람 뇌세포 약 39만 개로 학습' }, { color: COLOR.soft, role: 'meta' }) +
        fade(
          spanIn,
          `<rect x="266" y="75" width="188" height="2.4" rx="1.2" fill="url(#dosage-lifespan)"/>` +
            label(266, 87, { en: 'Early pregnancy', ko: '임신 초기' }, { color: COLOR.pink, extra: 'style="font-size:9px;font-weight:500"' }) +
            label(454, 87, { en: 'Old age', ko: '노년' }, { anchor: 'end', color: COLOR.soft, extra: 'style="font-size:9px"' })
        ) +
        line('M264 94H458', COLOR.faint, 0.85) +
        fade(
          copyIn,
          copyGlyph(278, 1, '1×', COLOR.pink) +
            copyGlyph(303, 2, '2×', COLOR.soft) +
            copyGlyph(331, 3, '3×', COLOR.pink) +
            label(456, 108, { en: '~14,000 genes tested', ko: '유전자 약 1만 4천 개' }, { anchor: 'end', color: COLOR.ink, extra: 'style="font-size:9.8px;font-weight:600"' }) +
            label(456, 120, { en: 'in silico, one by one', ko: '하나씩 가상 발현 교란' }, { anchor: 'end', color: COLOR.dim, extra: 'style="font-size:9.2px"' })
        )
    )
  }

  /** Act 2 & 3 top-right: Gene locus and mRNA transcripts made from it (lowered vs usual vs raised). */
  function expression(time: number, name: string, from: number, own: number[]): string {
    const wave = (x: number, y: number) => `M${n1(x)} ${n1(y)}q2.8 -5.2 5.6 0t5.6 0t5.6 0t5.6 0`
    const count = own.reduce(
      (n, run) => mix(n, RNA[RUNS[run].dose], phase(time, RUNS[run].at - 0.75, RUNS[run].at - 0.15)),
      RNA.usual
    )
    const step = (456 - 266) / RNA.columns
    const strands = range(RNA.raised)
      .map((i) => {
        const x = 266 + step * (i % RNA.columns) + 3.5
        const y = RNA.y[1 - Math.floor(i / RNA.columns)]
        const op = clamp(count - i)
        if (op <= 0) return ''
        return fade(
          op,
          `<circle cx="${n1(x)}" cy="${n1(y)}" r="1.4" fill="${COLOR.pink}"/>` + line(wave(x, y), COLOR.pink, 1.7)
        )
      })
      .join('')

    // Live dosage status pill synchronized with the landscape condition transition
    const activeOwn = own.filter((r) => time >= RUNS[r].at - 0.45)
    const activeDose: Dose = activeOwn.length ? RUNS[activeOwn[activeOwn.length - 1]].dose : 'usual'
    const pillLabel: Bilingual =
      activeDose === 'lowered'
        ? { en: 'Lowered ↓', ko: '줄임 ↓' }
        : activeDose === 'raised'
          ? { en: 'Raised ↑', ko: '늘림 ↑' }
          : { en: 'Usual RNA', ko: '보통 발현' }
    const pillCol = activeDose === 'usual' ? COLOR.soft : COLOR.pink
    const geneX = 321

    return fade(
      phaseOut(time, from, from + 0.35),
      rbox(PANEL.left, 14, PANEL.w, 114, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(264, 33, { en: `${name} RNA`, ko: `${name} RNA 발현량` }, { color: COLOR.ink, role: 'head' }) +
        rbox(396, 20, 62, 16, 8, pillCol, `fill-opacity="0.14" stroke="${pillCol}" stroke-opacity="0.6" stroke-width="0.85"`) +
        label(427, 31.2, pillLabel, { anchor: 'middle', color: pillCol, extra: 'style="font-size:9.3px;font-weight:600"' }) +
        strands +
        line('M266 105H456', COLOR.dim, 1.3) +
        line('M361 95V83M358.5 85.8L361 83L363.5 85.8', COLOR.soft, 1.0, 'opacity="0.65"') +
        rbox(geneX, 96, 80, 18, 4, COLOR.ink) +
        `<text class="sim-label" x="${geneX + 40}" y="109" text-anchor="middle" font-weight="700" font-size="11.5" fill="${COLOR.bg}">${name}</text>`
    )
  }

  /**
   * Act 1–3 bottom-right: 3-compartment stacked fate share bars (Neurons | Progenitors | Glia)
   * with baseline reference lines and contextual takeaway.
   */
  function bars(
    time: number,
    own: number[],
    insight: Bilingual,
    subInsight?: Bilingual,
    showNeutralAt?: number
  ): string {
    const width = BAR.right - BAR.left
    const base = runs[0]
    const drawStackedRow = (
      rowIdx: number,
      rowLabel: Bilingual,
      neurons: number,
      progenitors: number,
      glia: number,
      grow: number,
      highlight: boolean
    ) => {
      const y = BAR.y[rowIdx]
      const wN = neurons * width * grow
      const wP = progenitors * width * grow
      const wG = glia * width * grow
      let r =
        label(264, y + 10.2, rowLabel, {
          color: highlight ? COLOR.ink : COLOR.soft,
          extra: `style="font-size:10px;font-weight:${highlight ? 600 : 400}"`,
        }) + rbox(BAR.left, y, width, BAR.h, 2.5, COLOR.faint, 'fill-opacity="0.35"')
      if (grow > 0.01) {
        r +=
          rbox(BAR.left, y, wN, BAR.h, 2, COLOR.soft) +
          rbox(
            BAR.left + wN + 0.6,
            y + 0.6,
            Math.max(0, wP - 1.2),
            BAR.h - 1.2,
            1.5,
            COLOR.bg,
            `stroke="${COLOR.ink}" stroke-opacity="0.72" stroke-width="0.95"`
          ) +
          rbox(BAR.right - wG, y, wG, BAR.h, 2, COLOR.pink)
      }
      return r
    }

    let rowsMarkup = ''
    let maxRow = 0
    ;[0, ...own].forEach((runIdx, row) => {
      const { at, dose } = RUNS[runIdx]
      if (row > 0 && time < at - 0.9) return
      maxRow = Math.max(maxRow, row)
      const grow = phaseOut(time, at + RUN - 0.15, at + RUN + 0.45)
      const rData = runs[runIdx]
      rowsMarkup += drawStackedRow(row, ROWS[dose], rData.neurons, rData.progenitors, rData.glia, grow, runIdx === current(time))
    })

    if (showNeutralAt !== undefined && time >= showNeutralAt) {
      maxRow = Math.max(maxRow, 2)
      const neutralGrow = phaseOut(time, showNeutralAt, showNeutralAt + 0.55)
      rowsMarkup += fade(
        neutralGrow,
        drawStackedRow(
          2,
          { en: 'Other gene', ko: '무변화 예' },
          base.neurons + 0.01,
          base.progenitors - 0.005,
          base.glia - 0.005,
          neutralGrow,
          false
        )
      )
    }

    const baseN = BAR.left + base.neurons * width
    const baseG = BAR.right - base.glia * width
    const refBottom = BAR.y[maxRow] + BAR.h + 4
    const refOp = phaseOut(time, RUNS[0].at + RUN + 0.25, RUNS[0].at + RUN + 0.7)

    return (
      rbox(PANEL.left, 136, PANEL.w, 156, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(264, 152, { en: 'Cell fate share', ko: '세포 운명 비율' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
      label(458, 152, { en: 'Model readout', ko: '모델 예측' }, { anchor: 'end', color: COLOR.dim, extra: 'style="font-size:9.3px"' }) +
      rowsMarkup +
      fade(
        refOp,
        line(`M${n1(baseN)} ${BAR.y[0] - 3}V${refBottom}`, COLOR.ink, 0.9, 'stroke-dasharray="2 2.5" opacity="0.52"') +
          line(`M${n1(baseG)} ${BAR.y[0] - 3}V${refBottom}`, COLOR.ink, 0.95, 'stroke-dasharray="2 2.5" opacity="0.72"')
      ) +
      // 3-compartment legend
      rbox(264, 238, 8, 8, 1.8, COLOR.soft) +
      label(275, 245.5, { en: 'Neurons', ko: '신경세포' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
      rbox(334, 238, 8, 8, 1.8, COLOR.bg, `stroke="${COLOR.ink}" stroke-opacity="0.78" stroke-width="0.95"`) +
      label(345, 245.5, { en: 'Progenitor', ko: '전구세포' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
      rbox(414, 238, 8, 8, 1.8, COLOR.pink) +
      label(425, 245.5, { en: 'Glia', ko: '교세포' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
      line('M264 256H458', COLOR.faint, 0.85) +
      label(264, 271, insight, { color: COLOR.ink, extra: 'style="font-size:9.8px;font-weight:500"' }) +
      (subInsight ? label(264, 284, subInsight, { color: COLOR.dim, extra: 'style="font-size:9.2px"' }) : '')
    )
  }

  /** Act 4 & 5 right panel: Genome-wide ~14,000-gene dosage dominance mirrored spectrum + caveat card. */
  function every(time: number): string {
    const early = phase(time, HIGHLIGHT, HIGHLIGHT + 0.85)
    const cavIn = phaseOut(time, CAVEAT, CAVEAT + 0.85)

    const leftZoneW = (ALL.right - ALL.left) / 3

    return (
      // Top spectrum card
      rbox(PANEL.left, 14, PANEL.w, 214, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(264, 31, { en: '~14,000 genes: dosage dominance', ko: '유전자 약 1만 4천 개: dosage dominance' }, { color: COLOR.ink, extra: 'style="font-size:10.7px;font-weight:600"' }) +
      label(264, 44, { en: 'Each bar: one gene (illustrative pattern)', ko: '막대 하나가 유전자 하나 (경향 모의)' }, { color: COLOR.dim, extra: 'style="font-size:9.3px"' }) +
      // Subtle highlight backdrop behind progenitor-expressed lowering-dominant zone
      fade(
        early,
        rbox(ALL.left - 1, ALL.middle + 2, leftZoneW + 1, ALL.reach + 2, 3, COLOR.pink, `fill-opacity="0.08" stroke="${COLOR.pink}" stroke-opacity="0.22" stroke-width="0.7"`)
      ) +
      label(ALL.right, 60, { en: 'Larger effect when raised ↑', ko: '늘릴 때 영향 큼 ↑' }, { anchor: 'end', color: COLOR.soft, extra: 'style="font-size:9.3px"' }) +
      line(`M${ALL.left} ${ALL.middle}H${ALL.right}`, COLOR.ink, 1.0) +
      label(
        ALL.right,
        191,
        { en: 'Larger effect when lowered ↓', ko: '줄일 때 영향 큼 ↓' },
        { anchor: 'end', color: early > 0.5 ? COLOR.pink : COLOR.soft, extra: 'style="font-size:9.3px;font-weight:500"' }
      ) +
      `<rect x="${ALL.left}" y="200" width="${ALL.right - ALL.left}" height="2.4" rx="1.2" fill="url(#dosage-axis)"/>` +
      label(
        ALL.left,
        217,
        { en: 'Progenitor genes', ko: '전구세포 발현' },
        { color: early > 0.5 ? COLOR.pink : COLOR.ink, extra: 'style="font-size:9.6px;font-weight:600"' }
      ) +
      label(
        ALL.right,
        217,
        { en: 'Mature-cell genes', ko: '성숙 세포 발현' },
        { anchor: 'end', color: COLOR.soft, extra: 'style="font-size:9.6px"' }
      ) +
      // Bottom synthesis & honest model caveat card
      fade(
        cavIn,
        rbox(PANEL.left, 234, PANEL.w, 58, 6, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.9"`) +
          `<circle cx="266" cy="249" r="2.6" fill="${COLOR.pink}"/>` +
          label(274, 252.5, { en: 'Stronger lowering bias → glia', ko: '줄임 우세 클수록 교세포로 이동' }, { color: COLOR.ink, extra: 'style="font-size:10px;font-weight:600"' }) +
          line('M264 261H458', COLOR.faint, 0.85) +
          label(264, 274, { en: 'AI model predictions only', ko: 'AI 모델 예측 결과' }, { color: COLOR.soft, extra: 'style="font-size:9.4px;font-weight:500"' }) +
          label(264, 286, { en: 'Weak lab match; test in real cells', ko: '실험 일치도 낮아 세포 검증 필요' }, { color: COLOR.dim, extra: 'style="font-size:9.2px"' })
      )
    )
  }

  function draw(time: number, includeDefs = true): string {
    const mid = { anchor: 'middle' as const, extra: HALO, color: COLOR.ink }
    let out =
      (includeDefs ? `<defs>${DEFS}</defs>` : '') +
      line(arrow([14, 78], [14, 226], 5), COLOR.dim, 1.1) +
      label(10, 66, { en: 'Time', ko: '발달' }, { role: 'meta', color: COLOR.dim }) +
      marks(time) +
      label(LAND.x, 24, { en: 'Progenitor cells', ko: '전구세포' }, { ...mid, role: 'head' }) +
      conditionBadge(time) +
      label(X(-1.26), 266, { en: 'Neurons', ko: '신경세포' }, { ...mid, role: 'head' }) +
      label(X(1.26), 266, { en: 'Glia', ko: '교세포' }, { ...mid, color: COLOR.pink, role: 'head' }) +
      label(LAND.x, 288, { en: 'Each dot: one cell', ko: '점 하나가 세포 하나' }, { anchor: 'middle', role: 'meta', color: COLOR.dim })

    const shown = (from: number, to: number) =>
      phaseInOut(time, from - 0.15, from + 0.35) * (1 - phaseInOut(time, to - 0.4, to + 0.15))

    // Act 1: Model overview card + baseline bar
    if (time < MODEL_END + 0.2) {
      out += modelCard(time)
    }
    if (time < DLX2 + 0.2) {
      const nfiaInsight: Bilingual =
        time < NFIA
          ? { en: 'Copy loss or gain alters RNA dosage', ko: '유전자 결실이나 중복으로 RNA 양 변화' }
          : time < RUNS[2].at - 0.9
            ? { en: 'Lowered NFIA → shift to neurons', ko: 'NFIA를 줄이면 신경세포 비율 증가' }
            : { en: 'Raised NFIA → shift to glia', ko: 'NFIA를 늘리면 반대로 교세포 증가' }
      const nfiaSub: Bilingual =
        time < NFIA
          ? { en: 'Relevant to autism and schizophrenia', ko: '자폐, 조현병 이해와 연결되는 질문' }
          : { en: 'Dashed lines mark unchanged baseline', ko: '점선은 변화 전 기준 비율 표시' }
      out += fade(shown(0.15, DLX2), bars(time, time < NFIA ? [] : [1, 2], nfiaInsight, nfiaSub))
    }

    // Act 2: NFIA expression card
    if (time >= NFIA - 0.2 && time < DLX2 + 0.2) {
      out += fade(shown(NFIA, DLX2), expression(time, 'NFIA', NFIA, [1, 2]))
    }

    // Act 3A: DLX2 expression card + bars
    if (time >= DLX2 - 0.2 && time < HES1 + 0.2) {
      out += fade(
        shown(DLX2, HES1),
        expression(time, 'DLX2', DLX2, [3]) +
          bars(
            time,
            [3],
            { en: 'Opposite to NFIA: loss shifts to glia', ko: 'NFIA와 반대로 줄일 때 교세포 증가' },
            { en: 'Same lowering, different fate direction', ko: '같은 감소라도 유전자마다 방향이 다름' }
          )
      )
    }

    // Act 3B: HES1 expression card + bars (with minimal-effect gene comparison)
    if (time >= HES1 - 0.2 && time < EVERY + 0.2) {
      out += fade(
        shown(HES1, EVERY),
        expression(time, 'HES1', HES1, [4]) +
          bars(
            time,
            [4],
            { en: 'HES1 loss sharply depletes progenitors', ko: 'HES1을 줄이면 전구세포 유지가 급감' },
            { en: 'Other genes barely change cell fate', ko: '운명이 거의 안 바뀌는 유전자도 있음' },
            25.6
          )
      )
    }

    // Act 4 & 5: Genome-wide dosage dominance + honest caveat
    if (time >= EVERY - 0.2) {
      out += fade(phaseInOut(time, EVERY - 0.15, EVERY + 0.35), every(time))
    }

    return out
  }

  return {
    seconds: END,
    defs: DEFS,
    draw,
    caption(time) {
      if (time < 3.8) return { en: 'Progenitor cells become neurons, glia, or stay immature', ko: '전구세포가 신경세포나 교세포로 분화하는 과정' }
      if (time < NFIA) return { en: 'AI model of 390,000 brain cells tests 14,000 genes', ko: '뇌세포 39만 개로 학습한 AI로 유전자 1만 4천 개 예측' }
      if (time < RUNS[2].at - 0.9) return { en: 'Lowering NFIA shifts developing cells towards neurons', ko: 'NFIA 발현량을 줄이면 세포가 신경세포 쪽으로 이동' }
      if (time < DLX2) return { en: 'Raising NFIA shifts the same cells towards glia', ko: 'NFIA 발현량을 늘리면 반대로 교세포 쪽으로 이동' }
      if (time < HES1) return { en: 'Lowering DLX2 moves cells towards glia, unlike NFIA', ko: 'DLX2는 줄였을 때 NFIA와 반대로 교세포로 이동' }
      if (time < EVERY) return { en: 'Lowering HES1 drains progenitors; some genes barely shift', ko: 'HES1을 줄이면 전구세포가 급감, 영향 없는 유전자도 있음' }
      if (time < LAST - 0.2) return { en: 'Dosage dominance: early genes hit harder when lowered', ko: '전구세포 유전자는 줄일 때, 성숙 세포 유전자는 늘릴 때 영향 큼' }
      return { en: 'Lowering early genes pushes to glia; model needs lab tests', ko: '줄임 우세일수록 교세포로 이동, 모델 예측이라 실험 검증 필요' }
    },
  }
}
