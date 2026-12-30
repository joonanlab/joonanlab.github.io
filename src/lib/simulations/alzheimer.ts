/**
 * Cumulative genetic architecture of Alzheimer's disease in Koreans, after Kim et al. (2025),
 * Nature Communications (doi:10.1038/s41467-025-59949-y).
 *
 * 1. Liability-threshold model: non-genetic baseline (environment) plus inherited DNA variants of
 *    different effect sizes (one large, a few medium, many small, or a combined mix) crossing the
 *    same diagnostic threshold.
 * 2. Korean WGS + brain amyloid cohort (n = 1,559): multicenter clinical spectrum (no decline,
 *    mild cognitive decline, Alzheimer's dementia), all with brain amyloid scans and whole-genome
 *    sequencing capturing four variant classes together (APOE ε4, common small variants / PS,
 *    rare regulatory switch variants, and large deletions or tandem repeat expansions).
 * 3. East Asian combined analysis: combining Korean and Japanese datasets identifies a previously
 *    unreported Alzheimer's link near APCDD1 (chr 18), alongside the established APOE locus.
 * 4. Cumulative effects with APOE ε4: in 1,559 Koreans, adding many small variants (PS) or a large
 *    DNA change to ε4 associates with higher average brain amyloid than ε4 alone, and ε4 + many
 *    small variants also links to lower memory scores. Without ε4, one other type shows no clear
 *    difference.
 * 5. Group averages vs individual outcomes: exact 1-dot-per-person matrices show 39 of 208 people
 *    with ε4 alone did not have high amyloid, whereas 110 of 306 with none of these variants did.
 *    Findings show statistical links rather than causation, and rare or large variants require
 *    larger replication cohorts.
 */
import {
  COLOR, HALO, clamp, dots, label, line, mix, n1, phase, phaseInOut, phaseOut, placeMotif, range,
  type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_BRAIN_ADULT } from './motifs/brain'

const MONO = 'font-family:var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)'

const DEFS =
  MOTIF_BRAIN_ADULT +
  `<pattern id="alzheimer-base-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
  `<line x1="0" y1="0" x2="0" y2="6" stroke="${COLOR.dim}" stroke-width="1" stroke-opacity="0.32"/>` +
  `</pattern>` +
  `<linearGradient id="alzheimer-scan-glow" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0"/>` +
  `<stop offset="50%" stop-color="${COLOR.pink}" stop-opacity="0.45"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0"/>` +
  `</linearGradient>`

/** Timeline boundaries in seconds (~43.2s = 1.5x of original 28.8s). */
const ACT2 = 9.2
const ACT3 = 18.4
const ACT4 = 26.0
const ACT5 = 35.0
const END = 43.2

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

interface CohortRow {
  name: Bilingual
  shortName: Bilingual
  bar: number
  pink: boolean
  note: Bilingual
  memoryDrop: boolean
}

const COHORT_ROWS: CohortRow[] = [
  {
    name: { en: 'Without ε4 (one other type)', ko: 'ε4 없음 (다른 변이 1종)' },
    shortName: { en: 'No ε4 (1 other)', ko: 'ε4 없음 (다른 1종)' },
    bar: 0.35,
    pink: false,
    note: { en: 'No clear shift', ko: '뚜렷한 차이 없음' },
    memoryDrop: false,
  },
  {
    name: { en: 'APOE ε4 alone', ko: 'APOE ε4 단독' },
    shortName: { en: 'APOE ε4 alone', ko: 'APOE ε4 단독' },
    bar: 0.63,
    pink: false,
    note: { en: 'Higher amyloid', ko: '아밀로이드 높음' },
    memoryDrop: false,
  },
  {
    name: { en: 'ε4 + many small variants (PS)', ko: 'ε4 + 작은 변이 다수 (PS)' },
    shortName: { en: 'ε4 + many small (PS)', ko: 'ε4 + 작은 변이 다수' },
    bar: 0.94,
    pink: true,
    note: { en: 'Lower memory', ko: '기억력 더 낮음' },
    memoryDrop: true,
  },
  {
    name: { en: 'ε4 + large DNA change', ko: 'ε4 + 큰 구조 변이' },
    shortName: { en: 'ε4 + large change', ko: 'ε4 + 큰 구조 변이' },
    bar: 0.89,
    pink: true,
    note: { en: 'More amyloid', ko: '아밀로이드 더 높음' },
    memoryDrop: false,
  },
]

/** Amyloid PET spot offsets relative to brain center (scaled around adult brain cortex). */
function makeBrainSpots(count: number, cx: number, cy: number, rx: number, ry: number): Array<[number, number]> {
  return range(count).map((i) => {
    const a = i * 2.39996 + 0.35
    const r = Math.sqrt((i + 0.5) / count)
    // Shift slightly upward-front into cerebral cortex, avoiding brainstem
    return [cx + rx * r * Math.cos(a) - 3, cy + ry * r * Math.sin(a) - 7]
  })
}

export function create(random: Random): Scene {
  // Deterministic Manhattan background dots for Act 3 (22 chromosomes across x = 46..286)
  const gwasBg = range(210).map((i) => {
    const chr = i % 22
    const x = 47 + ((chr + 0.15 + 0.7 * random()) / 22) * 238
    // Keep background points well below the genome-wide threshold
    const h = Math.pow(random(), 2.3) * 46 + 4
    const y = 230 - h
    return { chr, x, y, delay: (chr / 22) * 0.75 + random() * 0.2 }
  })

  // Supporting regional LD dots around APOE (chr 19) and APCDD1 (chr 18)
  const apoeTower = range(9).map((k) => {
    const u = (k + 1) / 10
    const dx = (random() - 0.5) * 4.2 * (1 - u * 0.6)
    return { x: 247 + dx, y: mix(226, 102, Math.pow(u, 0.85)) }
  })
  const apcdd1Tower = range(7).map((k) => {
    const u = (k + 1) / 8
    const dx = (random() - 0.5) * 3.8 * (1 - u * 0.6)
    return { x: 235 + dx, y: mix(226, 128, Math.pow(u, 0.88)) }
  })

  // Brain amyloid spot positions for Act 2 and Act 4
  const act2Spots = makeBrainSpots(22, 100, 120, 31, 22)
  const act4Spots = makeBrainSpots(26, 74, 134, 30, 21)

  // Exact 1-dot-per-person coordinates for Act 5
  // Group A: APOE ε4 alone (n = 208 = 26 cols x 8 rows, column-major: 169 high pink, 39 not high)
  const e4HighPts: Array<[number, number]> = []
  const e4LowPts: Array<[number, number]> = []
  range(208).forEach((idx) => {
    const col = Math.floor(idx / 8)
    const row = idx % 8
    const pt: [number, number] = [246 + col * 4.3, 121 + row * 4.8]
    if (idx < 169) e4HighPts.push(pt)
    else e4LowPts.push(pt)
  })

  // Group B: No listed variants (n = 306 = 34 cols x 9 rows, column-major: 110 high pink, 196 not high)
  const noneHighPts: Array<[number, number]> = []
  const noneLowPts: Array<[number, number]> = []
  range(306).forEach((idx) => {
    const col = Math.floor(idx / 9)
    const row = idx % 9
    const pt: [number, number] = [246 + col * 4.1, 193 + row * 4.8]
    if (idx < 110) noneHighPts.push(pt)
    else noneLowPts.push(pt)
  })

  /** Act 1 (0.0–9.2s): Elevated Nature-style Cumulative Liability Threshold Model. */
  function act1(time: number): string {
    const shown = phaseOut(time, 0, 0.45) * (1 - phaseInOut(time, ACT2 - 0.5, ACT2 + 0.1))
    if (shown <= 0) return ''

    const baseTop = 188
    const vesselTop = 66
    const vesselBot = 234
    const threshY = 122
    const colW = 66
    const cols = [
      {
        cx: 114,
        start: 0.8,
        title: { en: 'One large', ko: '큰 효과 1개' },
        sub: { en: 'e.g. APOE ε4', ko: '예: APOE ε4' },
        blocks: [{ h: 74, kind: 'large' as const, tag: 'ε4' }],
      },
      {
        cx: 208,
        start: 2.5,
        title: { en: 'Few medium', ko: '중간 몇 개' },
        sub: { en: '3 variants', ko: '변이 몇 개' },
        blocks: [
          { h: 24, kind: 'med' as const, tag: '' },
          { h: 24, kind: 'med' as const, tag: '' },
          { h: 24, kind: 'med' as const, tag: '' },
        ],
      },
      {
        cx: 302,
        start: 4.1,
        title: { en: 'Many small', ko: '작은 여럿' },
        sub: { en: 'Polygenic (PS)', ko: '다유전자 (PS)' },
        blocks: range(12).map(() => ({ h: 4.6, kind: 'small' as const, tag: '' })),
      },
      {
        cx: 396,
        start: 5.75,
        title: { en: 'Combined mix', ko: '복합 조합' },
        sub: { en: 'ε4 + others', ko: 'ε4 + 추가 변이' },
        blocks: [
          { h: 52, kind: 'large' as const, tag: 'ε4' },
          { h: 17, kind: 'med' as const, tag: '' },
          { h: 5, kind: 'small' as const, tag: '' },
          { h: 5, kind: 'small' as const, tag: '' },
          { h: 5, kind: 'small' as const, tag: '' },
          { h: 19, kind: 'struct' as const, tag: '' },
        ],
      },
    ]

    let out =
      label(14, 24, { en: "Cumulative liability model of Alzheimer's disease", ko: '알츠하이머병의 유전변이 누적 모델' }, { color: COLOR.ink, role: 'head' }) +
      label(14, 40, { en: 'Non-genetic baseline plus inherited variants crossing threshold', ko: '비유전 요인 위에 유전변이가 쌓여 진단 기준선을 넘음' }, { role: 'meta' }) +
      // Left axis & markers
      line(`M68 ${vesselTop}V${vesselBot}H454`, COLOR.dim, 0.9, 'opacity="0.65"') +
      label(62, 74, { en: 'Liability', ko: '발병 위험' }, { anchor: 'end', color: COLOR.soft, role: 'meta' }) +
      label(62, threshY + 3.5, { en: 'Diagnosis', ko: '진단 기준' }, { anchor: 'end', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' }) +
      label(62, 214, { en: 'Baseline', ko: '비유전' }, { anchor: 'end', color: COLOR.dim, role: 'meta' })

    // Horizontal baseline guide across columns
    out +=
      rbox(69, baseTop, 385, vesselBot - baseTop, 0, COLOR.faint, 'fill-opacity="0.12"') +
      line(`M68 ${baseTop}H454`, COLOR.dim, 0.75, 'stroke-dasharray="2 3" opacity="0.5"')

    // Render each vessel and its dropping variant blocks
    cols.forEach((col, ci) => {
      const x0 = col.cx - colW / 2
      const colIn = phaseOut(time, 0.25 + ci * 0.12, 0.75 + ci * 0.12)
      const isCombined = ci === 3
      let stackTop = baseTop
      let blocksMarkup = ''
      const gap = col.blocks.length > 8 ? 1.6 : 2.2
      const totalStep = col.blocks.length > 8 ? 0.1 : isCombined ? 0.24 : 0.32

      col.blocks.forEach((b, bi) => {
        const t0 = col.start + bi * totalStep
        const u = phaseOut(time, t0, t0 + 0.55)
        const targetY = stackTop - b.h
        stackTop = targetY - gap
        if (u <= 0) return
        const curY = mix(vesselTop - 8, targetY, u)
        const crosses = targetY < threshY
        const fillCol = isCombined || crosses || b.kind === 'large' ? COLOR.pink : COLOR.soft
        const fillOp = b.kind === 'large' ? 0.28 : b.kind === 'small' ? 0.62 : 0.24
        const strokeOp = isCombined || crosses || b.kind === 'large' ? 0.85 : 0.58
        blocksMarkup += fade(
          phase(u, 0, 0.25),
          rbox(
            x0 + 5,
            curY,
            colW - 10,
            b.h,
            b.kind === 'small' ? 1.2 : 3,
            fillCol,
            `fill-opacity="${fillOp}" stroke="${fillCol}" stroke-opacity="${strokeOp}" stroke-width="${b.kind === 'small' ? '0.6' : '1'}"`
          ) +
            (b.tag
              ? label(col.cx, curY + b.h / 2 + 4, b.tag, {
                  anchor: 'middle',
                  color: COLOR.ink,
                  extra: 'style="font-size:11.5px;font-weight:700"',
                })
              : '')
        )
      })

      const crossedAt = col.start + (col.blocks.length - 1) * totalStep + 0.48
      const crossed = phaseOut(time, crossedAt, crossedAt + 0.35)
      const borderColor = crossed > 0.3 ? (isCombined ? COLOR.pink : COLOR.soft) : COLOR.faint

      out += fade(
        colIn,
        // Vessel frame
        rbox(x0, vesselTop, colW, vesselBot - vesselTop, 5, COLOR.faint, `fill-opacity="0.10" stroke="${borderColor}" stroke-opacity="${isCombined && crossed > 0.3 ? '0.8' : '0.55'}" stroke-width="${isCombined && crossed > 0.3 ? '1.15' : '0.9'}"`) +
          // Non-genetic baseline inside vessel
          rbox(x0 + 2, baseTop, colW - 4, vesselBot - baseTop - 2, 3, 'url(#alzheimer-base-hatch)') +
          rbox(x0 + 2, baseTop, colW - 4, vesselBot - baseTop - 2, 3, COLOR.dim, 'fill-opacity="0.16"') +
          blocksMarkup +
          // Crossed-threshold badge above vessel
          fade(
            crossed,
            `<circle cx="${col.cx}" cy="${vesselTop - 8}" r="3" fill="${COLOR.pink}"/>`
          ) +
          // Column labels below
          label(col.cx, 250, col.title, {
            anchor: 'middle',
            color: crossed > 0.2 ? COLOR.ink : COLOR.soft,
            extra: 'style="font-size:11.5px;font-weight:600"',
          }) +
          label(col.cx, 264, col.sub, { anchor: 'middle', color: COLOR.soft, role: 'meta' })
      )
    })

    // Dashed diagnosis threshold line drawn on top of vessels for crisp visibility
    out += line(`M68 ${threshY}H454`, COLOR.pink, 1.15, 'stroke-dasharray="4 3" opacity="0.88"')

    // Legend & schematic note at footer
    out +=
      label(14, 286, {
        en: 'Different genetic mixes can cross the same diagnosis threshold (schematic)',
        ko: '서로 다른 유전변이 조합이 같은 진단 기준선을 넘을 수 있음 (모식도)',
      }, { role: 'meta', color: COLOR.dim })

    return fade(shown, out)
  }

  /** Act 2 (9.2–18.4s): 1,559 Korean whole genomes, amyloid PET scans, and 4 variant classes. */
  function act2(time: number): string {
    const shown = phaseInOut(time, ACT2 - 0.1, ACT2 + 0.5) * (1 - phaseInOut(time, ACT3 - 0.45, ACT3 + 0.1))
    if (shown <= 0) return ''

    const brainIn = phaseOut(time, ACT2 + 0.25, ACT2 + 0.85)
    const spotsIn = phaseOut(time, ACT2 + 0.8, ACT2 + 1.6)
    const specIn = phaseOut(time, ACT2 + 1.1, ACT2 + 1.9)
    const scanProg = phaseInOut(time, ACT2 + 0.9, ACT2 + 6.8)
    const scanX = mix(244, 452, scanProg)

    let out =
      label(14, 24, { en: '1,559 Korean whole genomes & amyloid scans', ko: '한국인 1,559명 전장유전체와 뇌 아밀로이드 영상' }, { color: COLOR.ink, role: 'head' }) +
      label(14, 40, { en: 'Multicenter Korean cohort capturing four variant classes together', ko: '국내 병원 코호트에서 뇌 아밀로이드 영상과 네 종류의 변이 분석' }, { role: 'meta' })

    // Left card: Cohort & Brain PET
    out +=
      rbox(14, 54, 172, 212, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      fade(
        brainIn,
        placeMotif('m-brain-adult', 100, 120, 0.245) +
          fade(spotsIn, dots(act2Spots, 2.0, COLOR.pink, 'opacity="0.80"')) +
          label(100, 174, { en: 'Brain amyloid scan', ko: '뇌 아밀로이드 영상' }, { anchor: 'middle', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' })
      ) +
      line('M26 185H174', COLOR.faint, 0.9) +
      fade(
        specIn,
        label(26, 200, { en: 'Cohort spectrum', ko: '참여자 인지 상태' }, { color: COLOR.soft, role: 'meta' }) +
          label(174, 200, 'n = 1,559', { anchor: 'end', color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
          `<circle cx="31" cy="214" r="2.8" fill="${COLOR.dim}"/>` +
          label(40, 217.5, { en: 'No cognitive decline', ko: '정상 인지' }, { color: COLOR.soft, role: 'meta' }) +
          `<circle cx="31" cy="231" r="2.8" fill="${COLOR.soft}"/>` +
          label(40, 234.5, { en: 'Mild memory decline', ko: '경도 기억력 저하' }, { color: COLOR.soft, role: 'meta' }) +
          `<circle cx="31" cy="248" r="2.8" fill="${COLOR.pink}"/>` +
          label(40, 251.5, { en: "Alzheimer's dementia", ko: '알츠하이머 치매' }, { color: COLOR.ink, role: 'meta', extra: 'style="font-weight:500"' })
      )

    // Right top: Whole-genome scanner bar
    const anchorXs = [268, 322, 376, 430]
    let wgsBar =
      rbox(200, 54, 266, 28, 5, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(210, 71.5, 'WGS', { color: COLOR.ink, extra: `style="${MONO};font-size:10px;font-weight:700"` }) +
      line('M244 68H454', COLOR.dim, 1.3, 'opacity="0.7"')

    // Subtle genome ticks
    range(28).forEach((k) => {
      const tx = 248 + k * 7.4
      wgsBar += line(`M${n1(tx)} 65V71`, COLOR.dim, 0.7, 'opacity="0.45"')
    })
    // 4 locus markers along the WGS track
    anchorXs.forEach((ax, i) => {
      const hit = phaseOut(time, ACT2 + 1.2 + i * 1.4, ACT2 + 1.6 + i * 1.4)
      wgsBar +=
        `<circle cx="${ax}" cy="68" r="${hit > 0.3 ? '3.4' : '2.2'}" fill="${hit > 0.3 ? COLOR.pink : COLOR.soft}"/>`
    })
    // Moving scanner glow
    const scanVis = phase(time, ACT2 + 0.8, ACT2 + 1.1) * (1 - phase(time, ACT2 + 6.9, ACT2 + 7.4))
    wgsBar += fade(
      scanVis,
      `<rect x="${n1(scanX - 18)}" y="56" width="36" height="24" fill="url(#alzheimer-scan-glow)"/>` +
        line(`M${n1(scanX)} 57V79`, COLOR.pink, 1.2)
    )
    out += wgsBar

    // Right body: 4 variant class cards
    const classes: Array<{
      start: number
      title: Bilingual
      desc: Bilingual
      accent: boolean
      glyph: (gx: number, gy: number) => string
    }> = [
      {
        start: ACT2 + 1.2,
        title: { en: 'Major risk allele (APOE ε4)', ko: '주요 위험 대립유전자 (APOE ε4)' },
        desc: { en: 'Best-known genetic risk factor', ko: '가장 잘 알려진 주요 유전 요인' },
        accent: true,
        glyph: (gx, gy) =>
          line(`M${gx + 6} ${gy + 22}H${gx + 46}`, COLOR.dim, 1.2) +
          rbox(gx + 16, gy + 18, 20, 8, 2, COLOR.faint, `stroke="${COLOR.soft}" stroke-width="0.8"`) +
          line(`M${gx + 26} ${gy + 18}V${gy + 9}`, COLOR.pink, 1.6) +
          `<circle cx="${gx + 26}" cy="${gy + 8}" r="3" fill="${COLOR.pink}"/>`,
      },
      {
        start: ACT2 + 2.6,
        title: { en: 'Common small variants (PS)', ko: '흔한 작은 변이 다수 (PS)' },
        desc: { en: 'Many small-effect sites across DNA', ko: '유전체 전역에 흩어진 작은 변이들' },
        accent: false,
        glyph: (gx, gy) =>
          line(`M${gx + 5} ${gy + 24}H${gx + 47}`, COLOR.dim, 1.1) +
          [9, 14, 18, 23, 27, 32, 36, 40, 44]
            .map((dx, k) => {
              const h = 5 + ((k * 7) % 8)
              return line(`M${gx + dx} ${gy + 24}V${gy + 24 - h}`, k % 3 === 0 ? COLOR.pink : COLOR.soft, 1.4)
            })
            .join(''),
      },
      {
        start: ACT2 + 4.0,
        title: { en: 'Rare regulatory variants', ko: '조절 스위치의 희귀 변이' },
        desc: { en: 'Rare changes in gene switches', ko: '유전자를 켜고 끄는 부위의 희귀 변이' },
        accent: false,
        glyph: (gx, gy) =>
          line(`M${gx + 5} ${gy + 24}H${gx + 47}`, COLOR.dim, 1.1) +
          `<path d="M${gx + 13} ${gy + 23}Q${gx + 26} ${gy + 6} ${gx + 39} ${gy + 22}" fill="none" stroke="${COLOR.soft}" stroke-width="1.2" stroke-dasharray="2.5 2"/>` +
          `<circle cx="${gx + 13}" cy="${gy + 23}" r="2.6" fill="${COLOR.pink}"/>` +
          rbox(gx + 34, gy + 20, 11, 7, 1.5, COLOR.soft, 'fill-opacity="0.45"'),
      },
      {
        start: ACT2 + 5.4,
        title: { en: 'Large DNA changes', ko: '큰 DNA 구조 변이' },
        desc: { en: 'Missing stretches or long repeats', ko: 'DNA 결실 또는 길어진 반복 서열' },
        accent: true,
        glyph: (gx, gy) =>
          line(`M${gx + 5} ${gy + 19}H${gx + 14}M${gx + 38} ${gy + 19}H${gx + 47}`, COLOR.dim, 1.3) +
          line(`M${gx + 14} ${gy + 19}H${gx + 38}`, COLOR.pink, 1.2, 'stroke-dasharray="2.5 2"') +
          rbox(gx + 16, gy + 13, 6, 12, 1.5, COLOR.pink, 'fill-opacity="0.35" stroke="' + COLOR.pink + '" stroke-width="0.9"') +
          rbox(gx + 23.5, gy + 13, 6, 12, 1.5, COLOR.pink, 'fill-opacity="0.55" stroke="' + COLOR.pink + '" stroke-width="0.9"') +
          rbox(gx + 31, gy + 13, 6, 12, 1.5, COLOR.pink, 'fill-opacity="0.75" stroke="' + COLOR.pink + '" stroke-width="0.9"'),
      },
    ]

    classes.forEach((cls, i) => {
      const y = 92 + i * 44
      const u = phaseOut(time, cls.start, cls.start + 0.65)
      if (u <= 0) return
      const slide = mix(10, 0, u)
      out += fade(
        u,
        `<g transform="translate(${n1(slide)} 0)">` +
          rbox(
            200,
            y,
            266,
            38,
            5,
            COLOR.faint,
            `fill-opacity="0.16" stroke="${cls.accent ? COLOR.pink : COLOR.faint}" stroke-opacity="${cls.accent ? '0.45' : '0.9'}" stroke-width="0.9"`
          ) +
          rbox(205, y + 4, 52, 30, 4, COLOR.bg, `stroke="${COLOR.faint}" stroke-width="0.8"`) +
          cls.glyph(205, y + 2) +
          label(266, y + 16, cls.title, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
          label(266, y + 30.5, cls.desc, { color: COLOR.soft, role: 'meta' }) +
          '</g>'
      )
    })

    out += label(14, 286, {
      en: 'Whole-genome sequencing reads common, rare, and large variants in one dataset',
      ko: '전장유전체 분석으로 흔한 변이, 희귀 변이, 큰 구조 변이를 함께 탐색',
    }, { role: 'meta', color: COLOR.dim })

    return fade(shown, out)
  }

  /** Act 3 (18.4–26.0s): Korean + Japanese combined genome scan discovering APCDD1. */
  function act3(time: number): string {
    const shown = phaseInOut(time, ACT3 - 0.1, ACT3 + 0.5) * (1 - phaseInOut(time, ACT4 - 0.45, ACT4 + 0.1))
    if (shown <= 0) return ''

    const bgIn = phaseOut(time, ACT3 + 0.25, ACT3 + 1.3)
    const apoeIn = phaseOut(time, ACT3 + 0.7, ACT3 + 1.8)
    const metaIn = phaseInOut(time, ACT3 + 2.8, ACT3 + 3.6)
    const apcddIn = phaseOut(time, ACT3 + 3.2, ACT3 + 4.6)
    const cardIn = phaseOut(time, ACT3 + 3.8, ACT3 + 4.6)

    const px0 = 42
    const px1 = 290
    const py0 = 84
    const py1 = 234
    const threshY = 148

    let out =
      label(14, 24, { en: 'Korean and Japanese combined genome scan', ko: '한국인, 일본인 유전체 통합 연관 분석' }, { color: COLOR.ink, role: 'head' }) +
      label(14, 40, { en: 'Expanding beyond European-centered Alzheimer genome studies', ko: '유럽계 중심 연구를 넘어 동아시아 집단에서 새 연관 탐색' }, { role: 'meta' })

    // Left GWAS scan card
    out += rbox(14, 54, 290, 212, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`)

    // Active cohort badge at top of plot
    out +=
      fade(
        1 - metaIn,
        rbox(24, 62, 134, 16, 8, COLOR.faint, `fill-opacity="0.35" stroke="${COLOR.dim}" stroke-opacity="0.45" stroke-width="0.8"`) +
          label(91, 73.2, { en: 'Established GWAS locus', ko: '기존 알려진 유전자 기준' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9.5px"' })
      ) +
      fade(
        metaIn,
        rbox(24, 62, 166, 16, 8, COLOR.pink, `fill-opacity="0.16" stroke="${COLOR.pink}" stroke-opacity="0.65" stroke-width="0.85"`) +
          label(107, 73.2, { en: '+ Korean & Japanese cohorts', ko: '+ 한국인, 일본인 자료 통합' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' })
      )

    // Axes and threshold
    out +=
      line(`M${px0} ${py0}V${py1}H${px1}`, COLOR.dim, 0.9, 'opacity="0.65"') +
      label(px0 + 5, 93, { en: 'Signal', ko: '연관 신호' }, { color: COLOR.dim, extra: 'style="font-size:9.5px"' }) +
      line(`M${px0} ${threshY}H${px1}`, COLOR.pink, 1, 'stroke-dasharray="4 3" opacity="0.72"') +
      label(px0 + 5, threshY - 5, { en: 'Genome-wide threshold', ko: '전장유전체 유의 기준' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
      label((px0 + px1) / 2, 258, { en: 'Chromosomes 1 to 22 (schematic scan)', ko: '염색체 1번부터 22번 (연관 신호 모식도)' }, { anchor: 'middle', color: COLOR.soft, role: 'meta' })

    // Chromosome tick labels
    ;[1, 6, 12, 18, 22].forEach((c) => {
      const cx = 47 + ((c - 0.5) / 22) * 238
      const is18 = c === 18
      out +=
        line(`M${n1(cx)} ${py1}V${py1 + 3.5}`, is18 && apcddIn > 0.3 ? COLOR.pink : COLOR.dim, is18 ? 1.2 : 0.85) +
        label(cx, py1 + 12.5, String(c), {
          anchor: 'middle',
          color: is18 && apcddIn > 0.3 ? COLOR.pink : COLOR.dim,
          extra: `style="font-size:9px${is18 ? ';font-weight:600' : ''}"`,
        })
    })

    // Background Manhattan cloud
    if (bgIn > 0) {
      let pts = ''
      gwasBg.forEach((pt) => {
        const u = phaseOut(time, ACT3 + 0.2 + pt.delay, ACT3 + 0.9 + pt.delay)
        if (u <= 0) return
        const cy = mix(py1, pt.y, u)
        pts += `<circle cx="${n1(pt.x)}" cy="${n1(cy)}" r="1.4" fill="${pt.chr % 2 ? COLOR.soft : COLOR.dim}" opacity="${(0.56 * u).toFixed(2)}"/>`
      })
      out += pts
    }

    // Known APOE signal (chr 19, x = 247)
    if (apoeIn > 0) {
      apoeTower.forEach((pt) => {
        const cy = mix(py1, pt.y, apoeIn)
        out += `<circle cx="${n1(pt.x)}" cy="${n1(cy)}" r="1.7" fill="${COLOR.soft}" opacity="${(0.72 * apoeIn).toFixed(2)}"/>`
      })
      const leadY = mix(py1, 95, apoeIn)
      out +=
        `<circle cx="247" cy="${n1(leadY)}" r="3.6" fill="${COLOR.ink}"/>` +
        label(254, leadY + 3.5, 'APOE', { color: COLOR.ink, extra: `style="font-size:10.5px;font-weight:700" ${HALO}` }) +
        label(254, leadY + 14.5, { en: 'Known', ko: '기존' }, { color: COLOR.dim, extra: 'style="font-size:9px"' })
    }

    // Newly linked APCDD1 signal (chr 18, x = 235) rising when Korean + Japanese cohorts combine
    if (apcddIn > 0) {
      apcdd1Tower.forEach((pt) => {
        const cy = mix(206, pt.y, apcddIn)
        out += `<circle cx="${n1(pt.x)}" cy="${n1(cy)}" r="1.8" fill="${COLOR.pink}" opacity="${(0.78 * apcddIn).toFixed(2)}"/>`
      })
      const leadY = mix(202, 118, apcddIn)
      out +=
        `<circle cx="235" cy="${n1(leadY)}" r="8" fill="${COLOR.pink}" fill-opacity="${(0.18 * apcddIn).toFixed(2)}"/>` +
        `<circle cx="235" cy="${n1(leadY)}" r="4.2" fill="${COLOR.pink}" stroke="${COLOR.ink}" stroke-width="1"/>` +
        fade(
          phase(apcddIn, 0.5, 1),
          label(223, leadY - 2, { en: 'Near APCDD1', ko: 'APCDD1 근처' }, {
            anchor: 'end',
            color: COLOR.pink,
            extra: `style="font-size:11px;font-weight:700" ${HALO}`,
          }) +
            label(223, leadY + 10.5, { en: 'Newly linked (chr 18)', ko: '신규 연관 (18번 염색체)' }, {
              anchor: 'end',
              color: COLOR.ink,
              extra: `style="font-size:9.5px" ${HALO}`,
            })
        )
    }

    // Right insight card
    const rx = 316
    const rw = 150
    const il = rx + 12
    const ir = rx + rw - 12
    out +=
      rbox(rx, 54, rw, 212, 6, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(il, 74, { en: 'Ancestry gap', ko: '인구집단 편중' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
      label(il, 91, { en: 'Prior large studies', ko: '기존 대규모 연구' }, { color: COLOR.soft, role: 'meta' }) +
      rbox(il, 97, ir - il, 7.5, 2.5, COLOR.faint, 'fill-opacity="0.45"') +
      rbox(il, 97, (ir - il) * 0.86, 7.5, 2.5, COLOR.soft, 'fill-opacity="0.72"') +
      label(il, 117, { en: 'Mostly European', ko: '대부분 유럽계 대상' }, { color: COLOR.dim, extra: 'style="font-size:9.5px"' }) +
      label(il, 134, { en: 'This study + meta', ko: '이번 통합 분석' }, { color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' }) +
      rbox(il, 140, ir - il, 7.5, 2.5, COLOR.faint, 'fill-opacity="0.45"') +
      rbox(il, 140, (ir - il) * metaIn, 7.5, 2.5, COLOR.pink) +
      label(il, 159, { en: 'Korean & Japanese', ko: '한국인, 일본인 통합' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
      line(`M${il} 171H${ir}`, COLOR.faint, 0.9) +
      fade(
        cardIn,
        rbox(il, 180, 78, 16, 8, COLOR.pink, `fill-opacity="0.16" stroke="${COLOR.pink}" stroke-opacity="0.65" stroke-width="0.85"`) +
          label(il + 39, 191, { en: 'New locus', ko: '신규 연관' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
          label(il, 213, 'APCDD1', { color: COLOR.ink, extra: 'style="font-size:13px;font-weight:700"' }) +
          label(il, 229, { en: 'Not in prior GWAS', ko: '이전 연구 미보고' }, { color: COLOR.soft, role: 'meta' }) +
          label(il, 244, { en: 'Link, not cause', ko: '인과 아닌 관련성' }, { color: COLOR.dim, role: 'meta' })
      )

    out +=
      fade(
        1 - metaIn,
        label(14, 286, {
          en: 'Prior large genome studies were done mostly in European ancestry',
          ko: '기존 대규모 유전체 연구는 대부분 유럽계 인구를 대상으로 진행',
        }, { role: 'meta', color: COLOR.dim })
      ) +
      fade(
        metaIn,
        label(14, 286, {
          en: 'Combining Korean and Japanese cohorts revealed a variant linked near APCDD1',
          ko: '한국인과 일본인 자료 통합으로 기존에 보고되지 않은 APCDD1 근처 변이 확인',
        }, { role: 'meta', color: COLOR.dim })
      )

    return fade(shown, out)
  }

  /** Act 4 (26.0–35.0s): Cumulative effects with APOE ε4 on brain amyloid and memory. */
  function act4(time: number): string {
    const shown = phaseInOut(time, ACT4 - 0.1, ACT4 + 0.5) * (1 - phaseInOut(time, ACT5 - 0.45, ACT5 + 0.1))
    if (shown <= 0) return ''

    // Progressive amyloid spot intensity across the 4 rows
    const spotLevel =
      0.22 * phaseOut(time, ACT4 + 0.6, ACT4 + 1.4) +
      0.32 * phaseOut(time, ACT4 + 2.0, ACT4 + 2.9) +
      0.46 * phaseOut(time, ACT4 + 3.6, ACT4 + 4.8)
    const activeSpots = act4Spots.slice(0, Math.round(act4Spots.length * clamp(spotLevel, 0.15, 1)))

    const barX = 156
    const barW = 186
    const e4RefX = barX + barW * COHORT_ROWS[1].bar
    const refIn = phaseOut(time, ACT4 + 3.6, ACT4 + 4.3)

    let out =
      label(14, 24, { en: 'Variant combinations in 1,559 Koreans', ko: '한국인 1,559명의 변이 조합별 비교' }, { color: COLOR.ink, role: 'head' }) +
      label(14, 40, { en: 'Group averages for brain amyloid and memory scores', ko: '변이 조합에 따른 뇌 아밀로이드와 기억력 점수 평균' }, { role: 'meta' })

    // Left panel: Dynamic Brain Amyloid Monitor
    out +=
      rbox(14, 54, 120, 212, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      placeMotif('m-brain-adult', 74, 134, 0.245) +
      dots(activeSpots, 2.1, COLOR.pink, `opacity="${mix(0.45, 0.88, spotLevel).toFixed(2)}"`) +
      label(74, 194, { en: 'Brain amyloid', ko: '뇌 아밀로이드' }, { anchor: 'middle', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' }) +
      line('M26 205H122', COLOR.faint, 0.85) +
      fade(
        phaseOut(time, ACT4 + 4.2, ACT4 + 5.0),
        label(74, 222, { en: 'Additive effect', ko: '누적 효과 확인' }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
          label(74, 237, { en: 'with APOE ε4', ko: 'APOE ε4 보유군' }, { anchor: 'middle', color: COLOR.soft, role: 'meta' }) +
          label(74, 252, { en: 'Group mean', ko: '집단 평균 비교' }, { anchor: 'middle', color: COLOR.dim, role: 'meta' })
      )

    // Right panel: 4-group comparison chart
    out +=
      rbox(144, 54, 322, 212, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(barX, 71, { en: 'Variant combination & mean amyloid', ko: '변이 조합별 평균 아밀로이드' }, { color: COLOR.dim, role: 'meta' }) +
      label(356, 71, { en: 'Observed shift', ko: '관찰된 차이' }, { color: COLOR.dim, role: 'meta' }) +
      line('M154 78H456', COLOR.faint, 0.85)

    // Reference dashed line at APOE ε4 alone level
    out += fade(
      refIn,
      line(`M${n1(e4RefX)} 138V246`, COLOR.dim, 0.9, 'stroke-dasharray="2.5 2.5" opacity="0.75"') +
        label(e4RefX + 4, 257, { en: 'Above ε4 alone', ko: 'ε4 단독 대비 증가' }, { color: COLOR.pink, extra: 'style="font-size:9.5px"' })
    )

    COHORT_ROWS.forEach((row, i) => {
      const rowY = 98 + i * 42
      const t0 = ACT4 + 0.65 + i * 1.45
      const enter = phaseOut(time, t0, t0 + 0.45)
      const grow = phaseOut(time, t0 + 0.15, t0 + 1.05)
      if (enter <= 0) return
      const w = barW * row.bar * grow
      const barCol = row.pink ? COLOR.pink : i === 1 ? COLOR.ink : COLOR.soft
      const barOp = row.pink ? 0.92 : i === 1 ? 0.72 : 0.62

      out += fade(
        enter,
        label(barX, rowY, row.name, {
          color: row.pink || i === 1 ? COLOR.ink : COLOR.soft,
          extra: `style="font-size:11px${row.pink ? ';font-weight:600' : ''}"`,
        }) +
          rbox(barX, rowY + 6, barW, 10, 3, COLOR.faint, 'fill-opacity="0.42"') +
          (w > 0.5 ? rbox(barX, rowY + 6, w, 10, 3, barCol, `fill-opacity="${barOp}"`) : '') +
          fade(
            grow,
            row.memoryDrop
              ? rbox(354, rowY - 1, 102, 20, 10, COLOR.pink, `fill-opacity="0.16" stroke="${COLOR.pink}" stroke-opacity="0.65" stroke-width="0.9"`) +
                  label(405, rowY + 12.2, row.note, {
                    anchor: 'middle',
                    color: COLOR.pink,
                    role: 'meta',
                    extra: 'style="font-weight:600"',
                  })
              : label(356, rowY + 14.5, row.note, {
                  color: row.pink ? COLOR.pink : COLOR.soft,
                  role: 'meta',
                  extra: row.pink ? 'style="font-weight:600"' : '',
                })
          )
      )
    })

    out += label(14, 286, {
      en: 'Relative group averages in 1,559 Koreans; rare & large subgroups remain small',
      ko: '한국인 1,559명 집단 평균 비교, 희귀 및 큰 변이는 표본이 아직 작음',
    }, { role: 'meta', color: COLOR.dim })

    return fade(shown, out)
  }

  /** Act 5 (35.0–43.2s, and Infinity still): Group averages vs exact individual outcomes (n = 208 & n = 306). */
  function act5(time: number): string {
    const shown = phaseInOut(time, ACT5 - 0.1, ACT5 + 0.5)
    if (shown <= 0) return ''

    const e4In = phaseOut(time, ACT5 + 0.45, ACT5 + 1.8)
    const e4Call = phaseOut(time, ACT5 + 1.8, ACT5 + 2.5)
    const noneIn = phaseOut(time, ACT5 + 3.4, ACT5 + 4.9)
    const noneCall = phaseOut(time, ACT5 + 4.9, ACT5 + 5.6)

    let out =
      label(14, 24, { en: 'Group averages cannot predict one person', ko: '집단 평균은 개인의 결과를 예측할 수 없음' }, { color: COLOR.ink, role: 'head' }) +
      label(14, 40, { en: 'Individual amyloid outcomes in the 1,559-person Korean cohort', ko: '한국인 1,559명 코호트 내 개인별 뇌 아밀로이드 실제 분포' }, { role: 'meta' })

    // Left panel: Compact 4-group cumulative averages recap
    const lx = 14
    const lw = 206
    const lBarX = 25
    const lBarW = 184
    out +=
      rbox(lx, 54, lw, 212, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(lBarX, 72, { en: 'Group mean amyloid', ko: '변이 조합별 평균 아밀로이드' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
      line(`M${lBarX} 81H${lBarX + lBarW}`, COLOR.faint, 0.85)

    COHORT_ROWS.forEach((row, i) => {
      const ry = 100 + i * 39
      const barCol = row.pink ? COLOR.pink : i === 1 ? COLOR.ink : COLOR.soft
      const barOp = row.pink ? 0.92 : i === 1 ? 0.72 : 0.60
      out +=
        label(lBarX, ry, row.shortName, {
          color: row.pink || i === 1 ? COLOR.ink : COLOR.soft,
          extra: `style="font-size:10.5px${row.pink ? ';font-weight:600' : ''}"`,
        }) +
        (row.memoryDrop
          ? label(lBarX + lBarW, ry, { en: '↓ memory', ko: '기억력↓' }, {
              anchor: 'end',
              color: COLOR.pink,
              extra: 'style="font-size:9.5px;font-weight:600"',
            })
          : '') +
        rbox(lBarX, ry + 6, lBarW, 9, 2.5, COLOR.faint, 'fill-opacity="0.42"') +
        rbox(lBarX, ry + 6, lBarW * row.bar, 9, 2.5, barCol, `fill-opacity="${barOp}"`)
    })
    out +=
      line(`M${lBarX} 244H${lBarX + lBarW}`, COLOR.faint, 0.8) +
      label(lBarX, 258, { en: 'Trends hold on group averages', ko: '집단 평균에서만 나타나는 경향' }, { color: COLOR.dim, role: 'meta' })

    // Right panel: Exact 1-dot-per-person individual outcomes
    const rx = 232
    const rw = 234
    out +=
      rbox(rx, 54, rw, 212, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(244, 72, { en: 'Individual outcomes', ko: '개인별 실제 결과' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
      label(456, 72, { en: '1 dot = 1 person', ko: '점 1개 = 1명' }, { anchor: 'end', color: COLOR.dim, role: 'meta' }) +
      // Legend row
      `<circle cx="247" cy="84.5" r="2.3" fill="${COLOR.pink}"/>` +
      label(254, 88, { en: 'High amyloid', ko: '아밀로이드 높음' }, { color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:500"' }) +
      `<circle cx="348" cy="84.5" r="2.3" fill="${COLOR.soft}" fill-opacity="0.52"/>` +
      label(355, 88, { en: 'Not high', ko: '높지 않음' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
      line('M244 95H456', COLOR.faint, 0.85)

    // Sub-block A: APOE ε4 alone (n = 208; 169 high, 39 not high)
    const nE4High = Math.round(e4HighPts.length * e4In)
    const nE4Low = Math.round(e4LowPts.length * e4In)
    out += fade(
      phase(e4In, 0, 0.2),
      label(244, 111, { en: 'APOE ε4 alone (n = 208)', ko: 'APOE ε4 단독 (208명)' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
        dots(e4HighPts.slice(0, nE4High), 1.45, COLOR.pink, 'opacity="0.90"') +
        dots(e4LowPts.slice(0, nE4Low), 1.45, COLOR.soft, 'opacity="0.48"') +
        fade(
          e4Call,
          // Exact stepped contour enclosing only the 39 non-high exceptions (col 21 rows 1-7 + cols 22-25)
          `<path d="M338.5 118.6H355.7V157H334.2V123.4H338.5Z" fill="none" stroke="${COLOR.ink}" stroke-opacity="0.68" stroke-width="1" stroke-linejoin="round" stroke-dasharray="2.5 2"/>` +
            line('M358 137.5H384', COLOR.dim, 0.85, 'opacity="0.6"') +
            label(390, 134, '39 / 208', { color: COLOR.ink, extra: 'style="font-size:12px;font-weight:700"' }) +
            label(390, 147, { en: 'not high', ko: '높지 않음' }, { color: COLOR.soft, role: 'meta' })
        )
    )

    out += line('M244 166H456', COLOR.faint, 0.85)

    // Sub-block B: None of these variants (n = 306; 110 high, 196 not high)
    const nNoneHigh = Math.round(noneHighPts.length * noneIn)
    const nNoneLow = Math.round(noneLowPts.length * noneIn)
    out += fade(
      phase(noneIn, 0, 0.2),
      label(244, 182, { en: 'None of these variants (n = 306)', ko: '해당 변이 없음 (306명)' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
        dots(noneHighPts.slice(0, nNoneHigh), 1.45, COLOR.pink, 'opacity="0.90"') +
        dots(noneLowPts.slice(0, nNoneLow), 1.45, COLOR.soft, 'opacity="0.48"') +
        fade(
          noneCall,
          // Exact stepped contour enclosing only the 110 high-amyloid cases (cols 0-11 + col 12 rows 0-1)
          `<path d="M244 190.6H297.3V200.2H293.2V233.8H244Z" fill="none" stroke="${COLOR.pink}" stroke-opacity="0.82" stroke-width="1" stroke-linejoin="round" stroke-dasharray="2.5 2"/>` +
            label(390, 209, '110 / 306', { color: COLOR.pink, extra: 'style="font-size:12px;font-weight:700"' }) +
            label(390, 222, { en: 'high amyloid', ko: '아밀로이드 높음' }, { color: COLOR.pink, extra: 'style="font-size:9.8px"' })
        )
    )

    out +=
      line('M244 244H456', COLOR.faint, 0.8) +
      label(244, 258, { en: 'Links only, not proof of cause', ko: '인과가 아닌 통계적 관련성' }, { color: COLOR.dim, role: 'meta' })

    out += label(14, 286, {
      en: 'Rare and large-variant findings need replication in larger studies',
      ko: '희귀 변이와 큰 변이 결과는 더 큰 연구에서 재확인 필요',
    }, { role: 'meta', color: COLOR.dim })

    return fade(shown, out)
  }

  function draw(time: number, includeDefs = true): string {
    const t = Number.isFinite(time) ? time : END
    return (includeDefs ? `<defs>${DEFS}</defs>` : '') + act1(t) + act2(t) + act3(t) + act4(t) + act5(t)
  }

  return {
    seconds: END,
    defs: DEFS,
    draw,
    caption(time): Bilingual {
      const t = Number.isFinite(time) ? time : END
      if (t < 4.3) return { en: 'Inherited variants add to baseline risk toward diagnosis', ko: '비유전 요인 위에 유전변이가 쌓여 진단 기준선을 넘음' }
      if (t < ACT2) return { en: 'Large, small, or mixed variants can cross the same line', ko: '큰 변이, 작은 변이 조합이 달라도 같은 기준선을 넘음' }
      if (t < ACT2 + 4.0) return { en: '1,559 Korean genomes paired with brain amyloid scans', ko: '한국인 1,559명의 전장유전체와 뇌 아밀로이드 영상 분석' }
      if (t < ACT3) return { en: 'Whole genomes capture four variant classes together', ko: '전장유전체로 네 종류의 유전변이를 한꺼번에 탐색' }
      if (t < ACT3 + 3.0) return { en: 'Prior studies focused on Europe; APOE is the main locus', ko: '기존 대규모 연구는 유럽계 중심, APOE가 대표 유전자' }
      if (t < ACT4) return { en: 'Korean and Japanese data link a variant near APCDD1', ko: '한국인과 일본인 자료 통합으로 APCDD1 근처 변이 발견' }
      if (t < ACT4 + 3.5) return { en: 'Without ε4, one other variant type showed no clear shift', ko: 'ε4 없이 다른 변이 한 종류만 있으면 뚜렷한 차이 없음' }
      if (t < ACT5) return { en: 'Adding small or large variants to ε4 raised mean amyloid', ko: 'ε4에 작은 변이 다수나 큰 변이가 더해지면 아밀로이드 증가' }
      if (t < ACT5 + 3.4) return { en: '39 of 208 with ε4 alone did not have high brain amyloid', ko: 'ε4 단독 208명 중 39명은 뇌 아밀로이드가 높지 않음' }
      return { en: '110 of 306 with no listed variants still had high amyloid', ko: '변이가 없는 306명 중 110명도 아밀로이드가 높았음' }
    },
  }
}
