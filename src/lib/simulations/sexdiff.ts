/**
 * Sex differences in the genetics of autism, after Kim et al. (2024), Genome Medicine.
 *
 * 1. Liability threshold hypothesis (0.0-13.6s):
 *    Synthetic polygenic liability sums (8,000 individuals, 60 small-effect variants) form a
 *    shared normal distribution for males and females. Raising the female threshold yields
 *    roughly 4:1 more diagnosed males than females and predicts a higher average variant
 *    burden among autistic females.
 * 2. Cross-ancestry multi-cohort study & variant classes (13.6-20.4s):
 *    Whole genomes of 2,255 people in 673 Korean families (plus autistic traits in parents
 *    and siblings without autism) compared with 15,839 people of European ancestry in two
 *    North American family studies, evaluating two classes: new gene-disrupting variants
 *    and inherited common variants (PS).
 * 3. Empirical results in autistic females vs males across 3 cohorts (20.4-28.4s):
 *    New gene-disrupting variants are more frequent in autistic females in all 3 studies
 *    (~2x in Korea, though female count is small and only 1 of 3 studies is statistically
 *    clear). Inherited common variants vary from study to study depending on intellectual
 *    disability (ID) rate and autistic trait severity.
 * 4. Unaffected family members (28.4-35.0s):
 *    Unaffected sisters and mothers carry slightly more inherited variants on average than
 *    brothers and fathers (statistically clear in 1 North American study, not in Korea), yet
 *    show mostly milder autistic traits in Korean families, consistent with a higher female
 *    threshold.
 * 5. Nuanced conclusion & still frame (35.0-42.2s, Infinity):
 *    Once ID and autistic trait severity are accounted for, autistic females and males no
 *    longer differ in inherited variants. A higher threshold fits part of the evidence, while
 *    missed female diagnoses and small female samples call for larger studies with more females.
 */
import {
  COLOR, HALO, area, arrow, dots, label, line, mean, mix, n1, phase, phaseInOut, phaseOut, placeMotif, range, shuffle,
  type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_PERSON_BUST } from './motifs/common'

const DEFS =
  MOTIF_PERSON_BUST +
  `<linearGradient id="sexdiff-rail-fade" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `<stop offset="12%" stop-color="${COLOR.faint}" stop-opacity="0.85"/>` +
  `<stop offset="88%" stop-color="${COLOR.faint}" stop-opacity="0.85"/>` +
  `<stop offset="100%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `</linearGradient>` +
  `<linearGradient id="sexdiff-tail-grad" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0.34"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0.06"/>` +
  `</linearGradient>`

const PEOPLE = 8000
const VARIANTS = 60
/** Quantile dots shown in each bell curve. */
const SHOWN = 260

const CENTRE = 198
/** One standard deviation and dot-stack geometry. */
const SD = 58
const COLUMN = 6.8
const STEP = 6.2
const DOT = 2.55
/** Baselines for males (top) and females (bottom). */
const BASE = [124, 232]
const DROP_HEIGHT = 82
/** Threshold columns: shared initially (~9.8% tail), then raised in females (~2.3% tail, ~4:1 ratio). */
const LOW = 11
const HIGH = 17
const LEFT = 14
const RIGHT = 466
const CURVE_LEFT = 24
const CURVE_RIGHT = 402

/** Timeline in seconds (~42.2s, ~1.53x original 27.6s). */
const FALL = 0.45
const DROPS = [0.25, 3.0]
const CURVE = 3.4
const LINES = 5.0
const SHIFT = 7.4
const AVERAGE = 10.6
const COHORT = 13.6
const CLASSES = 16.6
const RESULTS = 20.4
const INHERITED = 24.6
const RELATIVES = 28.4
const SYNTHESIS = 31.6
const CONCLUSION = 35.0
const ADJUST_RUN = 36.2
const MISSED = 38.8
const END = 42.2

interface Dot {
  column: number
  level: number
  start: number
}

const X = (column: number) => CENTRE + column * COLUMN

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

/** Sums of many small effects, standardized to mean 0 and SD 1. */
function liabilities(effects: number[], random: Random): number[] {
  const sums = range(PEOPLE).map(() => effects.reduce((sum, effect) => (random() < 0.3 ? sum + effect : sum), 0))
  const centre = mean(sums)
  const sd = Math.sqrt(mean(sums.map((v) => (v - centre) ** 2)))
  return sums.map((v) => (v - centre) / sd).sort((a, b) => a - b)
}

/** Normal curve height above baseline. */
const density = (x: number) =>
  ((SHOWN * COLUMN * STEP) / (SD * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * ((x - CENTRE) / SD) ** 2)

const curve = (base: number, from: number, to: number) => {
  const steps = Math.max(1, Math.ceil((to - from) / 4.5))
  return range(steps + 1)
    .map((i) => mix(from, to, i / steps))
    .map((x, i) => `${i ? 'L' : 'M'}${n1(x)} ${n1(base - density(x))}`)
    .join('')
}

export function create(random: Random): Scene {
  const effects = range(VARIANTS).map(() => 0.5 + random())
  const groups = [0, 1].map((): Dot[] => {
    const people = liabilities(effects, random)
    const levels = new Map<number, number>()
    const shown = range(SHOWN).map((i) => people[Math.floor(((i + 0.5) / SHOWN) * PEOPLE)])
    return shuffle(shown, random).map((value, i) => {
      const column = Math.floor((value * SD) / COLUMN)
      const level = levels.get(column) ?? 0
      levels.set(column, level + 1)
      return { column, level, start: mix(DROPS[0], DROPS[1], i / SHOWN) }
    })
  })

  /** Mean x-coordinate of autistic individuals in each sex after the female threshold shift. */
  const averages = groups.map((group, sex) =>
    mean(group.filter((d) => d.column >= (sex ? HIGH : LOW)).map((d) => X(d.column + 0.5)))
  )

  const sexNames: Bilingual[] = [
    { en: 'Males', ko: '남성' },
    { en: 'Females', ko: '여성' },
  ]

  /** Act 1 (0.0-13.6s): Liability threshold model, higher female threshold, and mean-burden prediction. */
  function actTheory(time: number): string {
    const shown = 1 - phaseInOut(time, COHORT - 0.55, COHORT + 0.1)
    if (shown <= 0) return ''

    const shiftProg = phaseInOut(time, SHIFT, SHIFT + 1.5)
    const ratioIn = phaseOut(time, SHIFT + 0.9, SHIFT + 1.6)
    const meanIn = phaseOut(time, AVERAGE, AVERAGE + 0.65)
    const deltaIn = phaseOut(time, AVERAGE + 0.55, AVERAGE + 1.25)

    const header =
      label(LEFT, 22, { en: 'Liability threshold hypothesis', ko: '유전적 문턱 가설' }, { color: COLOR.ink, role: 'head' }) +
      fade(
        1 - ratioIn,
        label(RIGHT, 21, { en: 'Same genetic distribution', ko: '남녀 동일한 유전 분포' }, { anchor: 'end', color: COLOR.soft, role: 'meta' })
      ) +
      fade(
        ratioIn,
        rbox(326, 8.5, 140, 18, 9, COLOR.pink, `fill-opacity="0.14" stroke="${COLOR.pink}" stroke-opacity="0.58" stroke-width="0.9"`) +
          label(396, 20.8, { en: 'Diagnosis ratio ~4:1', ko: '진단 비율 남녀 약 4:1' }, {
            anchor: 'middle',
            color: COLOR.pink,
            role: 'meta',
            extra: 'style="font-weight:600"',
          })
      ) +
      `<rect x="${LEFT}" y="31" width="${RIGHT - LEFT}" height="1" fill="url(#sexdiff-rail-fade)"/>`

    const rowMarkup = (sex: number) => {
      const base = BASE[sex]
      const cut = X(mix(LOW, sex ? HIGH : LOW, shiftProg))
      const tint = phaseOut(time, LINES + 0.55, LINES + 1.15)
      const drawn = phaseInOut(time, CURVE, CURVE + 1.1)
      const lineIn = phaseOut(time, LINES, LINES + 0.55)
      const below: Array<[number, number]> = []
      const beyond: Array<[number, number]> = []

      for (const { column, level, start } of groups[sex]) {
        if (time < start) continue
        const x = X(column + 0.5)
        const y = base - 1 - (level + 0.5) * STEP
        const t = Math.min(1, (time - start) / FALL)
        const at: [number, number] = [x, mix(base - DROP_HEIGHT, y, t * t)]
        if (x > cut) beyond.push(at)
        else below.push(at)
      }

      const top = base - 56
      const tail = `${curve(base, cut, CURVE_RIGHT)}L${CURVE_RIGHT} ${base}L${n1(cut)} ${base}z`
      const meanX = averages[sex]

      // Subtle z-score reference ticks along baseline (-2, 0, +2 SD)
      const ticks = [-2, 0, 2]
        .map((z) => {
          const tx = CENTRE + z * SD
          return line(`M${n1(tx)} ${base}V${base + 3}`, COLOR.faint, 0.9)
        })
        .join('')

      return (
        placeMotif('m-person-bust', LEFT + 11, base - 45, 0.092, { color: sex ? COLOR.pink : COLOR.soft }) +
        label(LEFT, base - 19, sexNames[sex], { color: COLOR.ink, role: 'head' }) +
        line(`M${LEFT} ${base}H${RIGHT}`, COLOR.dim, 0.9) +
        ticks +
        fade(tint, `<path d="${tail}" fill="url(#sexdiff-tail-grad)"/>`) +
        dots(below, DOT, COLOR.dim) +
        (tint < 1 ? dots(beyond, DOT, COLOR.dim) : '') +
        fade(tint, dots(beyond, DOT, COLOR.pink)) +
        (drawn > 0 ? line(curve(base, CURVE_LEFT, mix(CURVE_LEFT, CURVE_RIGHT, drawn)), COLOR.ink, 1.55) : '') +
        // Ghost reference of original threshold + shift arrow in female row
        (sex
          ? fade(
              phaseOut(time, SHIFT, SHIFT + 0.35),
              line(`M${n1(X(LOW))} ${base}V${top}`, COLOR.soft, 1, 'stroke-dasharray="1.5 3.5" opacity="0.8"')
            ) +
            fade(
              phaseOut(time, SHIFT + 0.85, SHIFT + 1.45),
              line(arrow([X(LOW) + 4, top + 6], [X(HIGH) - 5, top + 6], 4.5), COLOR.ink, 1.35)
            )
          : '') +
        // Active threshold line and label
        fade(
          lineIn,
          line(`M${n1(cut)} ${base}V${top}`, COLOR.ink, 1.65, 'stroke-dasharray="4.5 3.5"') +
            (sex
              ? fade(
                  1 - ratioIn,
                  label(cut, top - 6, { en: 'Threshold', ko: '문턱' }, { anchor: 'middle', color: COLOR.ink, role: 'meta', extra: HALO })
                ) +
                fade(
                  ratioIn,
                  label(cut, top - 6, { en: 'Higher threshold', ko: '더 높은 문턱' }, {
                    anchor: 'middle',
                    color: COLOR.pink,
                    role: 'meta',
                    extra: `style="font-weight:600" ${HALO}`,
                  })
                )
              : label(cut, top - 6, { en: 'Threshold', ko: '문턱' }, { anchor: 'middle', color: COLOR.ink, role: 'meta', extra: HALO }))
        ) +
        // Right-side tail callout
        fade(
          tint,
          label(410, base - 25, { en: 'Autistic', ko: '자폐인' }, { color: COLOR.pink, extra: 'style="font-size:11px;font-weight:600"' }) +
            fade(
              ratioIn,
              label(410, base - 12, sex ? { en: 'Fewer', ko: '더 적음' } : { en: '~4× more', ko: '약 4배 많음' }, {
                color: sex ? COLOR.pink : COLOR.soft,
                role: 'meta',
              })
            )
        ) +
        // Mean burden markers below baseline
        fade(
          meanIn,
          area(`M${n1(meanX)} ${base + 2.5}l5.5 9h-11z`, COLOR.pink) +
            (sex === 0
              ? label(meanX + 9, base + 12.5, { en: 'Male autistic mean', ko: '자폐인 남성 평균' }, { color: COLOR.soft, role: 'meta' })
              : label(meanX + 9, base + 12.5, { en: 'Higher mean burden', ko: '평균 변이 부담 더 큼' }, {
                  color: COLOR.pink,
                  role: 'meta',
                  extra: 'style="font-weight:600"',
                }))
        )
      )
    }

    // Vertical comparison guide from male autistic mean down to female row + delta arrow
    const meanGuide = fade(
      deltaIn,
      line(`M${n1(averages[0])} ${BASE[0] + 14}V${BASE[1] + 9}`, COLOR.dim, 1, 'stroke-dasharray="2.5 3"') +
        line(arrow([averages[0] + 2, BASE[1] + 9], [averages[1] - 7, BASE[1] + 9], 4), COLOR.pink, 1.3)
    )

    // Bottom liability axis
    const axisY = 266
    const axis =
      line(arrow([LEFT + 2, axisY], [RIGHT, axisY], 5), COLOR.soft, 1) +
      label(LEFT, axisY + 15, { en: 'Fewer', ko: '적음' }, { role: 'meta', color: COLOR.soft }) +
      label((LEFT + RIGHT) / 2, axisY + 15, { en: 'Genetic variants linked to autism', ko: '자폐 관련 유전변이' }, {
        anchor: 'middle',
        role: 'meta',
        color: COLOR.ink,
      }) +
      label(RIGHT, axisY + 15, { en: 'More', ko: '많음' }, { anchor: 'end', role: 'meta', color: COLOR.soft })

    return fade(shown, header + rowMarkup(0) + meanGuide + rowMarkup(1) + axis)
  }

  /** Act 2 (13.6-20.4s): Cross-ancestry family study scale & two variant classes tested. */
  function actDesign(time: number): string {
    const shown = phaseInOut(time, COHORT - 0.1, COHORT + 0.5) * (1 - phaseInOut(time, RESULTS - 0.5, RESULTS + 0.15))
    if (shown <= 0) return ''

    const topIn = phaseOut(time, COHORT + 0.2, COHORT + 0.9)
    const barGrow = phaseOut(time, COHORT + 0.75, COHORT + 1.8)
    const clsLeftIn = phaseOut(time, CLASSES, CLASSES + 0.7)
    const clsRightIn = phaseOut(time, CLASSES + 0.55, CLASSES + 1.25)

    const header =
      label(LEFT, 23, { en: 'Testing in Korean & European families', ko: '한국인과 유럽계 가족 유전체 검증' }, { color: COLOR.ink, role: 'head' }) +
      label(LEFT, 39, { en: 'Whole genomes of 18,094 people across 3 family studies', ko: '세 가족 연구 18,094명의 유전체와 자폐 특성 분석' }, {
        color: COLOR.soft,
        role: 'meta',
      })

    // Top card: Korean cohort vs two North American European-ancestry studies
    const barX = 26
    const barW = 428
    const krFrac = 2255 / (2255 + 15839)
    const krW = barW * krFrac * barGrow
    const naW = barW * (1 - krFrac) * barGrow

    const cohortCard = fade(
      topIn,
      rbox(LEFT, 48, 452, 98, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        rbox(LEFT + 0.5, 55, 2.8, 84, 1.4, COLOR.pink) +
        // Left column: Korea
        label(26, 67, { en: 'Korean cohort (this study)', ko: '한국인 가족 (본 연구)' }, {
          color: COLOR.pink,
          extra: 'style="font-size:11.5px;font-weight:600"',
        }) +
        label(26, 88, { en: '673 families, 2,255 people', ko: '673가족, 2,255명' }, {
          color: COLOR.ink,
          extra: 'style="font-variant-numeric:tabular-nums;font-size:13.5px;font-weight:700"',
        }) +
        label(26, 105, { en: 'Genomes + autistic traits in relatives', ko: '유전체와 비자폐 가족의 자폐 특성 측정' }, {
          color: COLOR.soft,
          role: 'meta',
        }) +
        // Center hairline divider
        line('M238 58V110', COLOR.faint, 0.9) +
        // Right column: North America (2 European cohorts)
        label(252, 67, { en: 'North America (2 studies)', ko: '북미 유럽계 두 연구' }, {
          color: COLOR.ink,
          extra: 'style="font-size:11.5px;font-weight:600"',
        }) +
        label(252, 88, { en: '15,839 people', ko: '유럽계 15,839명' }, {
          color: COLOR.ink,
          extra: 'style="font-variant-numeric:tabular-nums;font-size:13.5px;font-weight:700"',
        }) +
        label(252, 105, { en: 'European-ancestry family cohorts', ko: '기존 유럽계 대규모 비교 코호트' }, {
          color: COLOR.soft,
          role: 'meta',
        }) +
        // Proportional scale bar
        rbox(barX, 117, barW, 8, 3, COLOR.faint, 'fill-opacity="0.35"') +
        (krW > 0.5 ? rbox(barX, 117, krW, 8, 3, COLOR.pink) : '') +
        (naW > 0.5 ? rbox(barX + krW + 2, 117, Math.max(0, naW - 2), 8, 3, COLOR.soft, 'fill-opacity="0.48"') : '') +
        label(barX, 138, { en: 'Korea 12.5%', ko: '한국 12.5%' }, { color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' }) +
        label(barX + barW, 138, { en: 'North America 87.5%', ko: '북미 두 연구 87.5%' }, {
          anchor: 'end',
          color: COLOR.soft,
          role: 'meta',
        })
    )

    // Bottom-left card: 1. New gene-disrupting variants (de novo pedigree schematic)
    const dnPulse = phaseOut(time, CLASSES + 0.55, CLASSES + 1.15)
    const leftCard = fade(
      clsLeftIn,
      rbox(LEFT, 156, 220, 116, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(26, 175, { en: '1. New gene-disrupting', ko: '1. 유전자 손상 새 변이' }, {
          color: COLOR.pink,
          extra: 'style="font-size:11.5px;font-weight:600"',
        }) +
        // Miniature trio pedigree: Father (square) + Mother (circle) -> Child (filled pink circle)
        rbox(44, 189, 13, 13, 2, COLOR.bg, `stroke="${COLOR.soft}" stroke-width="1.2"`) +
        `<circle cx="94.5" cy="195.5" r="6.5" fill="${COLOR.bg}" stroke="${COLOR.soft}" stroke-width="1.2"/>` +
        line('M57 195.5H88M72.5 195.5V220', COLOR.dim, 1.05) +
        fade(dnPulse, `<circle cx="72.5" cy="227" r="10.5" fill="${COLOR.pink}" fill-opacity="0.18"/>`) +
        `<circle cx="72.5" cy="227" r="6.5" fill="${COLOR.pink}" stroke="${COLOR.ink}" stroke-width="0.9"/>` +
        // Exon disruption pin next to child
        line('M116 229H218', COLOR.dim, 1.2) +
        rbox(138, 225, 26, 8, 2, COLOR.faint, `stroke="${COLOR.soft}" stroke-width="0.8"`) +
        rbox(172, 225, 24, 8, 2, COLOR.faint, `stroke="${COLOR.soft}" stroke-width="0.8"`) +
        fade(
          dnPulse,
          line('M151 225V212', COLOR.pink, 1.5) +
            `<circle cx="151" cy="211" r="2.6" fill="${COLOR.pink}"/>` +
            label(167, 200, { en: 'Absent in parents', ko: '부모에게 없음' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9.2px"' }) +
            label(167, 245, { en: 'New in child', ko: '아이에게 새로 생김' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' })
        ) +
        label(26, 261, { en: 'Rare variant disrupting a gene', ko: '드물지만 유전자 기능을 망가뜨림' }, { color: COLOR.soft, role: 'meta' })
    )

    // Bottom-right card: 2. Inherited common variants (PS)
    const psFlow = phaseOut(time, CLASSES + 1.0, CLASSES + 1.65)
    const parentTicksF = [264, 271, 278, 285]
    const parentTicksM = [316, 323, 330, 337]
    const childTicks = [362, 371, 380, 389, 398, 407, 416, 425, 434, 443]
    const rightCard = fade(
      clsRightIn,
      rbox(246, 156, 220, 116, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(258, 175, { en: '2. Inherited common (PS)', ko: '2. 물려받은 흔한 변이 (PS)' }, {
          color: COLOR.ink,
          extra: 'style="font-size:11.5px;font-weight:600"',
        }) +
        // Parents with scattered small variants
        rbox(268, 189, 13, 13, 2, COLOR.soft, `fill-opacity="0.24" stroke="${COLOR.soft}" stroke-width="1.2"`) +
        `<circle cx="326.5" cy="195.5" r="6.5" fill="${COLOR.pink}" fill-opacity="0.24" stroke="${COLOR.pink}" stroke-width="1.2"/>` +
        parentTicksF.map((tx) => `<circle cx="${tx}" cy="184" r="1.4" fill="${COLOR.soft}"/>`).join('') +
        parentTicksM.map((tx) => `<circle cx="${tx}" cy="184" r="1.4" fill="${COLOR.pink}"/>`).join('') +
        line('M281 195.5H320M300.5 195.5V220', COLOR.dim, 1.05) +
        `<circle cx="300.5" cy="227" r="6.5" fill="${COLOR.soft}" fill-opacity="0.35" stroke="${COLOR.ink}" stroke-width="1.1"/>` +
        // Combined polygenic tick strip next to child
        line('M352 229H452', COLOR.dim, 1.1) +
        fade(
          psFlow,
          childTicks
            .map((tx, idx) => {
              const col = idx % 2 === 0 ? COLOR.soft : COLOR.pink
              const h = 5 + ((idx * 3) % 7)
              return line(`M${tx} 229V${229 - h}`, col, 1.8)
            })
            .join('') +
            label(402, 200, { en: 'Passed from parents', ko: '부모에게서 물려받음' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9.2px"' }) +
            label(402, 245, { en: 'Sum of small effects', ko: '작은 효과들의 합' }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:9.5px;font-weight:600"' })
        ) +
        label(258, 261, { en: 'Common variants across genome', ko: '유전체 전반의 흔한 변이 합산' }, { color: COLOR.soft, role: 'meta' })
    )

    const footer = label(
      LEFT,
      288,
      { en: 'Both variant classes tested in autistic children & unaffected relatives', ko: '자폐인과 비자폐 가족 모두에서 두 변이 유형의 성별 차이 검증' },
      { color: COLOR.dim, role: 'meta' }
    )

    return fade(shown, header + cohortCard + leftCard + rightCard + footer)
  }

  /** Act 3 (20.4-28.4s): Empirical comparison in autistic females vs males across all 3 cohorts. */
  function actResults(time: number): string {
    const shown = phaseInOut(time, RESULTS - 0.1, RESULTS + 0.5) * (1 - phaseInOut(time, RELATIVES - 0.5, RELATIVES + 0.15))
    if (shown <= 0) return ''

    const leftIn = phaseOut(time, RESULTS + 0.25, RESULTS + 0.9)
    const rightIn = phaseOut(time, INHERITED, INHERITED + 0.75)

    const header =
      label(LEFT, 23, { en: 'Autistic females vs autistic males', ko: '자폐인 여성과 남성의 유전변이 비교' }, { color: COLOR.ink, role: 'head' }) +
      label(LEFT, 39, { en: 'Direction & statistical clarity across all 3 family cohorts', ko: '세 가족 연구에서의 성별 차이 방향성과 통계적 뚜렷함' }, {
        color: COLOR.soft,
        role: 'meta',
      })

    // Left panel: New gene-disrupting variants across 3 cohorts
    const refL = 112
    const rowsL: Array<{
      y: number
      name: Bilingual
      x: number
      lo: number
      hi: number
      clear: boolean
      note: Bilingual
      delay: number
    }> = [
      {
        y: 118,
        name: { en: 'Korea', ko: '한국' },
        x: 170,
        lo: 106,
        hi: 214,
        clear: false,
        note: { en: '~2× (small F count)', ko: '약 2배 (여성 소수)' },
        delay: 0.45,
      },
      {
        y: 150,
        name: { en: 'N. America 1', ko: '북미 연구 1' },
        x: 156,
        lo: 132,
        hi: 180,
        clear: true,
        note: { en: 'Statistically clear', ko: '통계적으로 뚜렷' },
        delay: 0.9,
      },
      {
        y: 182,
        name: { en: 'N. America 2', ko: '북미 연구 2' },
        x: 146,
        lo: 107,
        hi: 185,
        clear: false,
        note: { en: 'Same direction', ko: '같은 방향' },
        delay: 1.35,
      },
    ]

    let leftRows = ''
    rowsL.forEach((r) => {
      const p = phaseOut(time, RESULTS + r.delay, RESULTS + r.delay + 0.65)
      if (p <= 0) return
      const cx = mix(refL, r.x, p)
      const lx = mix(refL, r.lo, p)
      const hx = mix(refL, r.hi, p)
      leftRows += fade(
        p,
        label(26, r.y + 3.5, r.name, {
          color: r.clear || r.y === 118 ? COLOR.ink : COLOR.soft,
          extra: `style="font-size:10.5px;font-weight:${r.y === 118 ? '600' : '500'}"`,
        }) +
          line(`M${n1(lx)} ${r.y}H${n1(hx)}`, r.clear ? COLOR.pink : COLOR.soft, r.clear ? 1.8 : 1.25, r.clear ? '' : 'opacity="0.72"') +
          (r.clear
            ? `<circle cx="${n1(cx)}" cy="${r.y}" r="7" fill="${COLOR.pink}" fill-opacity="0.18"/>` +
              `<circle cx="${n1(cx)}" cy="${r.y}" r="3.8" fill="${COLOR.pink}" stroke="${COLOR.ink}" stroke-width="0.9"/>`
            : `<circle cx="${n1(cx)}" cy="${r.y}" r="3.8" fill="${COLOR.bg}" stroke="${COLOR.pink}" stroke-width="1.6"/>`) +
          label(cx, r.y - 8, r.note, {
            anchor: 'middle',
            color: r.clear ? COLOR.ink : r.y === 118 ? COLOR.pink : COLOR.soft,
            extra: `style="font-size:9.2px;font-weight:${r.clear || r.y === 118 ? '600' : '400'}"`,
          })
      )
    })

    const leftSummaryIn = phaseOut(time, RESULTS + 1.85, RESULTS + 2.4)
    const leftPanel = fade(
      leftIn,
      rbox(LEFT, 50, 220, 218, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(26, 70, { en: 'New gene-disrupting', ko: '유전자 손상 새 변이' }, {
          color: COLOR.pink,
          extra: 'style="font-size:12px;font-weight:600"',
        }) +
        label(refL, 88, 'F = M', { anchor: 'middle', color: COLOR.dim, extra: 'style="font-size:9.2px"' }) +
        label(222, 88, { en: 'Higher in F →', ko: '여성 높음 →' }, { anchor: 'end', color: COLOR.pink, extra: 'style="font-size:9.2px;font-weight:600"' }) +
        line(`M${refL} 94V194`, COLOR.dim, 0.9, 'stroke-dasharray="3 3"') +
        leftRows +
        line('M26 202H222', COLOR.faint, 0.85) +
        fade(
          leftSummaryIn,
          label(26, 220, { en: 'Higher in females in all 3 cohorts', ko: '세 연구 모두 자폐인 여성에서 높음' }, {
            color: COLOR.pink,
            extra: 'style="font-size:10.5px;font-weight:600"',
          }) +
            label(26, 236, { en: 'Statistically clear in 1 of 3 studies', ko: '통계적 뚜렷함은 3곳 중 1곳' }, { color: COLOR.soft, role: 'meta' }) +
            `<circle cx="30" cy="252" r="2.8" fill="${COLOR.pink}"/>` +
            label(37, 255, { en: 'Clear', ko: '뚜렷함' }, { color: COLOR.dim, extra: 'style="font-size:9.2px"' }) +
            `<circle cx="96" cy="252" r="2.8" fill="${COLOR.bg}" stroke="${COLOR.pink}" stroke-width="1.4"/>` +
            label(103, 255, { en: 'Directional only', ko: '방향성만 일치' }, { color: COLOR.dim, extra: 'style="font-size:9.2px"' })
        )
    )

    // Right panel: Inherited common variants (PS) across 3 cohorts — varies with ID & trait severity
    const refR = 372
    const rowsR: Array<{
      y: number
      name: Bilingual
      x: number
      lo: number
      hi: number
      accent: boolean
      delay: number
    }> = [
      { y: 118, name: { en: 'Korea', ko: '한국' }, x: 382, lo: 356, hi: 408, accent: false, delay: 0.4 },
      { y: 150, name: { en: 'N. America 1', ko: '북미 연구 1' }, x: 414, lo: 388, hi: 440, accent: true, delay: 0.8 },
      { y: 182, name: { en: 'N. America 2', ko: '북미 연구 2' }, x: 364, lo: 340, hi: 388, accent: false, delay: 1.2 },
    ]

    let rightRows = ''
    rowsR.forEach((r) => {
      const p = phaseOut(time, INHERITED + r.delay, INHERITED + r.delay + 0.65)
      if (p <= 0) return
      const cx = mix(refR, r.x, p)
      const lx = mix(refR, r.lo, p)
      const hx = mix(refR, r.hi, p)
      const col = r.accent ? COLOR.pink : COLOR.soft
      rightRows += fade(
        p,
        label(258, r.y + 3.5, r.name, {
          color: r.accent ? COLOR.ink : COLOR.soft,
          extra: 'style="font-size:10.5px"',
        }) +
          line(`M${n1(lx)} ${r.y}H${n1(hx)}`, col, r.accent ? 1.6 : 1.25, 'opacity="0.8"') +
          `<circle cx="${n1(cx)}" cy="${r.y}" r="3.8" fill="${r.accent ? COLOR.pink : COLOR.bg}" stroke="${col}" stroke-width="${r.accent ? 0.9 : 1.6}"/>`
      )
    })

    const rightSummaryIn = phaseOut(time, INHERITED + 1.55, INHERITED + 2.15)
    const rightPanel = fade(
      rightIn,
      rbox(246, 50, 220, 218, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(258, 70, { en: 'Inherited common (PS)', ko: '물려받은 흔한 변이 (PS)' }, {
          color: COLOR.ink,
          extra: 'style="font-size:12px;font-weight:600"',
        }) +
        label(258, 88, { en: 'Varies by study', ko: '연구마다 다름' }, { color: COLOR.soft, extra: 'style="font-size:9.2px;font-weight:500"' }) +
        label(refR, 88, 'F = M', { anchor: 'middle', color: COLOR.dim, extra: 'style="font-size:9.2px"' }) +
        label(454, 88, { en: 'Higher in F →', ko: '여성 높음 →' }, { anchor: 'end', color: COLOR.soft, extra: 'style="font-size:9.2px"' }) +
        line(`M${refR} 94V194`, COLOR.dim, 0.9, 'stroke-dasharray="3 3"') +
        rightRows +
        line('M258 202H454', COLOR.faint, 0.85) +
        fade(
          rightSummaryIn,
          label(258, 220, { en: 'Varied from study to study', ko: '연구마다 성별 차이가 달라짐' }, {
            color: COLOR.ink,
            extra: 'style="font-size:10.5px;font-weight:600"',
          }) +
            label(258, 236, { en: 'Depended on ID & trait severity', ko: '지적장애 비율과 특성 강도 영향' }, { color: COLOR.soft, role: 'meta' }) +
            label(258, 255, { en: 'Not uniform across cohorts', ko: '단일 문턱만으로 일관되지 않음' }, { color: COLOR.dim, extra: 'style="font-size:9.2px"' })
        )
    )

    const footer = label(
      LEFT,
      286,
      { en: 'Schematic intervals illustrate study-level direction & statistical clarity', ko: '도식 구간은 각 연구의 방향성과 통계적 뚜렷함을 나타냄' },
      { color: COLOR.dim, role: 'meta' }
    )

    return fade(shown, header + leftPanel + rightPanel + footer)
  }

  /** Act 4 (28.4-35.0s): Unaffected relatives — higher inherited variants yet milder autistic traits in females. */
  function actRelatives(time: number): string {
    const shown = phaseInOut(time, RELATIVES - 0.1, RELATIVES + 0.5) * (1 - phaseInOut(time, CONCLUSION - 0.5, CONCLUSION + 0.15))
    if (shown <= 0) return ''

    const leftBar = phaseOut(time, RELATIVES + 0.45, RELATIVES + 1.55)
    const rightBar = phaseOut(time, RELATIVES + 1.25, RELATIVES + 2.35)
    const synthIn = phaseOut(time, SYNTHESIS, SYNTHESIS + 0.75)

    const header =
      label(LEFT, 23, { en: 'Unaffected family members', ko: '자폐가 없는 가족 (부모와 형제자매)' }, { color: COLOR.ink, role: 'head' }) +
      label(LEFT, 39, { en: 'Sisters & mothers vs brothers & fathers without autism', ko: '자매와 어머니 대 형제와 아버지의 변이와 자폐 특성 비교' }, {
        color: COLOR.soft,
        role: 'meta',
      })

    const barRow = (
      x: number,
      y: number,
      trackW: number,
      frac: number,
      grow: number,
      color: string,
      who: Bilingual,
      tag: Bilingual | null,
      bold = false
    ) => {
      const fillW = Math.max(2, trackW * frac * grow)
      return (
        placeMotif('m-person-bust', x + 7, y + 6, 0.068, { color }) +
        label(x + 19, y + 3, who, {
          color: bold ? color : COLOR.soft,
          extra: `style="font-size:10.5px;font-weight:${bold ? '600' : '400'}"`,
        }) +
        rbox(x + 19, y + 9, trackW, 9, 3, COLOR.faint, 'fill-opacity="0.32"') +
        rbox(x + 19, y + 9, fillW, 9, 3, color, `fill-opacity="${bold ? '0.92' : '0.58'}"`) +
        (tag
          ? fade(
              phase(grow, 0.65, 1),
              label(x + 19 + trackW, y + 3, tag, {
                anchor: 'end',
                color,
                extra: 'style="font-size:9.5px;font-weight:600"',
              })
            )
          : '')
      )
    }

    // Left card: Inherited variants (PS) in unaffected relatives
    const leftCard =
      rbox(LEFT, 50, 220, 178, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(26, 70, { en: 'Inherited common (PS)', ko: '물려받은 흔한 변이 (PS)' }, {
        color: COLOR.ink,
        extra: 'style="font-size:11.5px;font-weight:600"',
      }) +
      barRow(24, 96, 178, 0.66, leftBar, COLOR.soft, { en: 'Brothers & fathers', ko: '형제와 아버지' }, null, false) +
      barRow(24, 138, 178, 0.84, leftBar, COLOR.pink, { en: 'Sisters & mothers', ko: '자매와 어머니' }, { en: 'Slightly higher', ko: '조금 더 많음' }, true) +
      line('M26 174H222', COLOR.faint, 0.85) +
      fade(
        phase(leftBar, 0.6, 1),
        label(26, 192, { en: 'Clear in 1 N. American study', ko: '북미 연구 한 곳에서 통계적 뚜렷' }, {
          color: COLOR.ink,
          extra: 'style="font-size:10px;font-weight:500"',
        }) +
          label(26, 209, { en: 'Not statistically clear in Korea', ko: '한국 가족에서는 뚜렷하지 않음' }, { color: COLOR.soft, role: 'meta' })
      )

    // Right card: Autistic traits in Korean unaffected relatives (opposite direction!)
    const rightCard =
      rbox(246, 50, 220, 178, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(258, 70, { en: 'Autistic traits (Korea)', ko: '자폐 특성 점수 (한국 가족)' }, {
        color: COLOR.ink,
        extra: 'style="font-size:11.5px;font-weight:600"',
      }) +
      barRow(256, 96, 178, 0.82, rightBar, COLOR.soft, { en: 'Brothers & fathers', ko: '형제와 아버지' }, null, false) +
      barRow(256, 138, 178, 0.56, rightBar, COLOR.pink, { en: 'Sisters & mothers', ko: '자매와 어머니' }, { en: 'Mostly milder', ko: '대체로 더 약함' }, true) +
      line('M258 174H454', COLOR.faint, 0.85) +
      fade(
        phase(rightBar, 0.6, 1),
        label(258, 192, { en: 'Milder traits despite higher PS', ko: '변이가 조금 더 많아도 특성 약함' }, {
          color: COLOR.pink,
          extra: 'style="font-size:10px;font-weight:600"',
        }) +
          label(258, 209, { en: 'Measured in Korean relatives', ko: '한국인 비자폐 가족에서 관찰' }, { color: COLOR.soft, role: 'meta' })
      )

    // Bottom synthesis banner linking back to the higher female threshold
    const synthBanner = fade(
      synthIn,
      rbox(LEFT, 238, 452, 48, 6, COLOR.pink, `fill-opacity="0.09" stroke="${COLOR.pink}" stroke-opacity="0.42" stroke-width="0.9"`) +
        // Miniature bell curve + high threshold glyph
        line('M28 273Q46 244 64 273', COLOR.ink, 1.3) +
        line('M54 274V249', COLOR.pink, 1.4, 'stroke-dasharray="2.5 2"') +
        label(78, 258, { en: 'More inherited variants yet milder autistic traits', ko: '물려받은 변이는 조금 더 많지만 자폐 특성은 더 약함' }, {
          color: COLOR.ink,
          extra: 'style="font-size:11px;font-weight:600"',
        }) +
        label(78, 274, { en: 'Consistent with a higher liability threshold in females', ko: '여성의 유전적 문턱이 더 높다는 가설과 맞는 결과' }, {
          color: COLOR.pink,
          role: 'meta',
        })
    )

    return fade(shown, header + leftCard + rightCard + synthBanner)
  }

  /** Act 5 (35.0-42.2s and Infinity still): Adjusting for ID & traits, remaining evidence, and missed female diagnoses. */
  function actConclusion(time: number): string {
    const shown = phaseInOut(time, CONCLUSION - 0.1, CONCLUSION + 0.5)
    if (shown <= 0) return ''

    const adj = phaseInOut(time, ADJUST_RUN, ADJUST_RUN + 1.4)
    const adjDone = phaseOut(time, ADJUST_RUN + 1.0, ADJUST_RUN + 1.6)
    const rightTopIn = phaseOut(time, CONCLUSION + 0.35, CONCLUSION + 1.0)
    const missedIn = phaseOut(time, MISSED, MISSED + 0.85)

    const header =
      label(LEFT, 23, { en: 'A higher threshold is not the whole story', ko: '높은 문턱만으로 모두 설명되지 않음' }, { color: COLOR.ink, role: 'head' }) +
      label(LEFT, 39, { en: 'Accounting for ID, autistic traits, and missed diagnoses', ko: '임상 특성 보정 결과와 여성 진단 누락 가능성 요약' }, {
        color: COLOR.soft,
        role: 'meta',
      })

    // Left card: Adjusting inherited variants (PS) in autistic females vs males
    const barX = 44
    const maleW = 104
    const rawFemW = 132
    const adjFemW = mix(rawFemW, maleW, adj)
    const adjCol = adj > 0.65 ? COLOR.soft : COLOR.pink

    const leftCard =
      rbox(LEFT, 50, 220, 220, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(26, 70, { en: 'Inherited variants in autism', ko: '자폐인의 물려받은 변이 (PS)' }, {
        color: COLOR.ink,
        extra: 'style="font-size:11.5px;font-weight:600"',
      }) +
      // Before adjustment (top mini-comparison)
      label(26, 89, { en: 'Unadjusted (varies by cohort)', ko: '보정 전 (연구마다 차이)' }, { color: COLOR.dim, extra: 'style="font-size:9.5px"' }) +
      label(26, 104, { en: 'M', ko: '남' }, { color: COLOR.soft, extra: 'style="font-size:9.5px;font-weight:600"' }) +
      rbox(barX, 96, maleW, 8, 2.5, COLOR.soft, 'fill-opacity="0.45"') +
      label(26, 118, { en: 'F', ko: '여' }, { color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
      rbox(barX, 110, rawFemW, 8, 2.5, COLOR.pink, `fill-opacity="${mix(0.78, 0.36, adj).toFixed(2)}"`) +
      // Adjustment filter pill
      line('M124 123V132M121 129L124 132L127 129', COLOR.dim, 1.05) +
      rbox(26, 134, 196, 20, 10, COLOR.faint, `fill-opacity="0.34" stroke="${COLOR.dim}" stroke-opacity="0.55" stroke-width="0.9"`) +
      label(124, 147.5, { en: 'Adjust for ID + trait severity', ko: '지적장애와 자폐 특성 강도 보정' }, {
        anchor: 'middle',
        color: COLOR.ink,
        extra: 'style="font-size:9.5px;font-weight:600"',
      }) +
      line('M124 155V164M121 161L124 164L127 161', COLOR.dim, 1.05) +
      // After adjustment (bottom mini-comparison closing to equal!)
      label(26, 178, { en: 'After adjustment', ko: '보정 후' }, { color: COLOR.ink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
      label(26, 193, { en: 'M', ko: '남' }, { color: COLOR.soft, extra: 'style="font-size:9.5px;font-weight:600"' }) +
      rbox(barX, 185, maleW, 9, 2.5, COLOR.soft, 'fill-opacity="0.78"') +
      label(26, 209, { en: 'F', ko: '여' }, { color: adjCol, extra: 'style="font-size:9.5px;font-weight:600"' }) +
      rbox(barX, 201, adjFemW, 9, 2.5, adjCol, 'fill-opacity="0.82"') +
      fade(
        adjDone,
        line(`M${barX + maleW} 182V213`, COLOR.ink, 1.15, 'stroke-dasharray="2 2"') +
          rbox(156, 189, 64, 18, 9, COLOR.faint, `fill-opacity="0.38" stroke="${COLOR.soft}" stroke-opacity="0.5" stroke-width="0.85"`) +
          label(188, 201, { en: 'No gap', ko: '차이 없음' }, {
            anchor: 'middle',
            color: COLOR.ink,
            extra: 'style="font-size:9.5px;font-weight:600"',
          })
      ) +
      line('M26 224H222', COLOR.faint, 0.85) +
      label(26, 241, { en: 'Autistic females & males no longer', ko: '지적장애와 특성 정도를 고려하면' }, {
        color: COLOR.ink,
        extra: 'style="font-size:10px;font-weight:500"',
      }) +
      label(26, 256, { en: 'differ in inherited variants', ko: '물려받은 변이 성별 차이 사라짐' }, { color: COLOR.soft, role: 'meta' })

    // Top-right card: What supports a higher female threshold
    const topRightCard = fade(
      rightTopIn,
      rbox(246, 50, 220, 105, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        rbox(246.5, 56, 2.8, 93, 1.4, COLOR.pink) +
        label(258, 69, { en: 'Fits a higher female threshold', ko: '여성의 높은 문턱 가설과 부합' }, {
          color: COLOR.pink,
          extra: 'style="font-size:11px;font-weight:600"',
        }) +
        `<circle cx="262" cy="88" r="2.5" fill="${COLOR.pink}"/>` +
        label(270, 91, { en: 'New gene-disrupting variants', ko: '유전자 손상 새 변이' }, {
          color: COLOR.ink,
          extra: 'style="font-size:10px;font-weight:600"',
        }) +
        label(270, 104, { en: '~2× in Korea, all 3 cohorts (1/3 clear)', ko: '한국 약 2배, 세 연구 일관 (1곳 뚜렷)' }, {
          color: COLOR.soft,
          extra: 'style="font-size:9.3px"',
        }) +
        `<circle cx="262" cy="124" r="2.5" fill="${COLOR.pink}"/>` +
        label(270, 127, { en: 'Unaffected female relatives', ko: '자폐가 없는 여성 가족' }, {
          color: COLOR.ink,
          extra: 'style="font-size:10px;font-weight:600"',
        }) +
        label(270, 140, { en: 'Slightly more PS, milder traits', ko: '변이는 조금 더 많지만 특성 약함' }, {
          color: COLOR.soft,
          extra: 'style="font-size:9.3px"',
        })
    )

    // Bottom-right card: Missed diagnoses in females & need for larger female cohorts
    const diagDots: Array<[number, number, boolean]> = [
      [272, 200, true],
      [287, 208, true],
      [301, 199, true],
      [316, 207, true],
      [330, 200, true],
      [368, 200, false],
      [383, 208, false],
      [397, 199, false],
      [412, 207, false],
      [427, 200, false],
    ]
    const diagVisual =
      rbox(258, 191, 196, 36, 4, COLOR.bg, `stroke="${COLOR.faint}" stroke-width="0.85"`) +
      line('M348 195V223', COLOR.dim, 1, 'stroke-dasharray="2.5 2.5"') +
      diagDots
        .map(([dx, dy, diagnosed]) =>
          diagnosed
            ? `<circle cx="${dx}" cy="${dy}" r="2.7" fill="${COLOR.pink}"/>`
            : `<circle cx="${dx}" cy="${dy}" r="2.7" fill="${COLOR.bg}" stroke="${COLOR.pink}" stroke-width="1.25" stroke-dasharray="1.8 1.3"/>`
        )
        .join('') +
      label(303, 223, { en: 'Diagnosed', ko: '진단됨' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:8.8px"' }) +
      label(401, 223, { en: 'Missed?', ko: '진단 누락?' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:8.8px;font-weight:600"' })

    const bottomRightCard = fade(
      missedIn,
      rbox(246, 165, 220, 105, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(258, 184, { en: 'Diagnostic gap & next step', ko: '진단 누락 가능성과 향후 과제' }, {
          color: COLOR.ink,
          extra: 'style="font-size:11px;font-weight:600"',
        }) +
        diagVisual +
        label(258, 243, { en: 'Female autism may be missed more', ko: '여성은 진단에서 더 놓칠 수 있음' }, {
          color: COLOR.ink,
          extra: 'style="font-size:10px;font-weight:500"',
        }) +
        label(258, 258, { en: 'Larger studies with more females needed', ko: '더 많은 여성을 포함한 연구 필요' }, {
          color: COLOR.pink,
          extra: 'style="font-size:9.6px;font-weight:600"',
        })
    )

    const footer = label(
      LEFT,
      287,
      {
        en: 'Kim et al. (2024), 673 Korean families & 15,839 European-ancestry participants',
        ko: 'Kim et al. (2024), 한국 673가족과 북미 유럽계 15,839명 분석',
      },
      { color: COLOR.dim, role: 'meta' }
    )

    return fade(shown, header + leftCard + topRightCard + bottomRightCard + footer)
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') +
      actTheory(time) +
      actDesign(time) +
      actResults(time) +
      actRelatives(time) +
      actConclusion(time),
    caption(time) {
      if (time < CURVE) return { en: 'Each dot is one person: further right, more variants', ko: '점 하나는 한 사람, 변이가 많을수록 오른쪽에 놓임' }
      if (time < LINES) return { en: 'Many small genetic effects form one shared bell curve', ko: '작은 유전 효과가 모여 남녀 같은 종 모양 곡선을 이룸' }
      if (time < SHIFT) return { en: 'Autism appears when combined variants pass a threshold', ko: '자폐 관련 유전변이가 문턱을 넘으면 자폐가 나타남' }
      if (time < AVERAGE) return { en: 'Hypothesis: a higher female threshold yields a 4:1 ratio', ko: '가설: 여성의 문턱이 더 높아 자폐 진단이 약 4:1로 적음' }
      if (time < COHORT) return { en: 'Prediction: autistic females carry more variants on average', ko: '예측: 문턱을 넘은 자폐인 여성은 평균 변이 부담이 더 큼' }
      if (time < CLASSES) return { en: 'Genomes from 673 Korean families & 15,839 European people', ko: '한국 673가족 2,255명과 북미 유럽계 15,839명 비교' }
      if (time < RESULTS) return { en: 'Testing two classes: new disrupting vs inherited variants', ko: '부모에게 없는 새 변이와 물려받은 흔한 변이로 나누어 분석' }
      if (time < INHERITED) return { en: 'New disrupting variants: higher in females in all 3 cohorts', ko: '새 변이는 세 연구 모두 여성에서 높고, 한 곳만 통계적 뚜렷' }
      if (time < RELATIVES) return { en: 'Inherited variants vary by study with ID and trait severity', ko: '물려받은 변이 차이는 지적장애와 자폐 특성에 따라 달라짐' }
      if (time < CONCLUSION) return { en: 'Unaffected sisters & mothers: more variants, milder traits', ko: '비자폐 자매와 어머니는 변이가 조금 많지만 특성은 더 약함' }
      if (time < MISSED) return { en: 'Adjusting for ID & traits removes the inherited variant gap', ko: '지적장애와 특성을 보정하면 물려받은 변이의 성별 차이 사라짐' }
      return { en: 'Threshold fits partly; missed female cases need more data', ko: '문턱만으로 부족, 여성 진단 누락 고려해 더 큰 연구 필요' }
    },
  }
}
