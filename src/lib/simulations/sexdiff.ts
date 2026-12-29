/**
 * The liability threshold model behind the study of Kim et al. (2024), Genome Medicine.
 *
 * Every simulated person carries many variants linked to autism, each with a small effect.
 * Their sum is the position from left to right. Sums of many small effects make a bell
 * curve, and males and females draw from the same one. People beyond the threshold are
 * autistic. Both sexes start with the same threshold; then it moves to the right in females,
 * which is the hypothesis. Fewer females lie beyond it, and those who do carry more variants
 * on average. The dots are evenly spaced quantiles of the simulated people, and the curve is
 * the normal curve with their mean and standard deviation. The thresholds are chosen for the
 * picture and are not estimates from the paper.
 */
import {
  COLOR, HALO, area, arrow, box, dots, label, line, mean, mix, n1, phaseInOut, phaseOut, placeMotif, range, shuffle,
  type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_PERSON_BUST } from './motifs/common'

const DEFS = MOTIF_PERSON_BUST

const PEOPLE = 8000
const VARIANTS = 60
/** Dots in each curve. */
const SHOWN = 280

const CENTRE = 200
/** One standard deviation, and the width of a column of dots. */
const SD = 60
const COLUMN = 7
const STEP = 6.6
const DOT = 2.75
/** Base line of the curve: males, then females. */
const BASE = [122, 238]
const HEIGHT = 92
/** Column of the threshold: the same in both sexes, then the higher one in females. */
const LOW = 11
const HIGH = 17
const LEFT = 14
const RIGHT = 466

/** Start times in seconds. */
const FALL = 0.5
const DROPS = [0.4, 3.8]
const CURVE = 4.6
const LINES = 7.6
const SHIFT = 11.2
const AVERAGE = 15.6
const STUDY = 20.6
const ADJUST = 24.4
const END = 27.6

interface Dot {
  column: number
  level: number
  start: number
}

const X = (column: number) => CENTRE + column * COLUMN

/** Sums of many small effects, scaled to mean 0 and standard deviation 1. */
function liabilities(effects: number[], random: Random): number[] {
  const sums = range(PEOPLE).map(() => effects.reduce((sum, effect) => (random() < 0.3 ? sum + effect : sum), 0))
  const centre = mean(sums)
  const sd = Math.sqrt(mean(sums.map((v) => (v - centre) ** 2)))
  return sums.map((v) => (v - centre) / sd).sort((a, b) => a - b)
}

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

/** Height of the curve above its base line. */
const density = (x: number) =>
  ((SHOWN * COLUMN * STEP) / (SD * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * ((x - CENTRE) / SD) ** 2)

const curve = (base: number, from: number, to: number) => {
  const steps = Math.max(1, Math.ceil((to - from) / 5))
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
  /** Mean position of the autistic people at the end. */
  const averages = groups.map((group, sex) =>
    mean(group.filter((d) => d.column >= (sex ? HIGH : LOW)).map((d) => X(d.column + 0.5)))
  )

  const names: Bilingual[] = [{ en: 'Males', ko: '남성' }, { en: 'Females', ko: '여성' }]

  function row(sex: number, time: number): string {
    const base = BASE[sex]
    const cut = X(mix(LOW, sex ? HIGH : LOW, phaseInOut(time, SHIFT, SHIFT + 1.6)))
    const tint = phaseOut(time, LINES + 0.7, LINES + 1.3)
    const drawn = phaseInOut(time, CURVE, CURVE + 1.2)
    const marked = phaseOut(time, AVERAGE, AVERAGE + 0.6)
    const below: Array<[number, number]> = []
    const beyond: Array<[number, number]> = []
    for (const { column, level, start } of groups[sex]) {
      if (time < start) continue
      const x = X(column + 0.5)
      const y = base - 1 - (level + 0.5) * STEP
      const t = Math.min(1, (time - start) / FALL)
      const at: [number, number] = [x, mix(base - HEIGHT, y, t * t)]
      if (x > cut) beyond.push(at)
      else below.push(at)
    }
    const top = base - 60
    const tail = `${curve(base, cut, RIGHT - 40)}L${RIGHT - 40} ${base}L${n1(cut)} ${base}z`
    return (
      placeMotif('m-person-bust', LEFT + 12, base - 52, 0.105, { color: sex ? COLOR.pink : COLOR.soft }) +
      label(LEFT, base - 24, names[sex], { color: COLOR.ink, role: 'head' }) +
      line(`M${LEFT} ${base}H${RIGHT}`, COLOR.dim) +
      fade(tint * 0.25, area(tail, COLOR.pink)) +
      dots(below, DOT, COLOR.dim) +
      (tint < 1 ? dots(beyond, DOT, COLOR.dim) : '') +
      fade(tint, dots(beyond, DOT, COLOR.pink)) +
      (drawn > 0 ? line(curve(base, 14, mix(14, RIGHT - 40, drawn)), COLOR.ink, 1.6) : '') +
      // The old position of the threshold, and the move away from it.
      (sex ? fade(phaseOut(time, SHIFT, SHIFT + 0.4), line(`M${X(LOW)} ${base}V${top}`, COLOR.soft, 1, 'stroke-dasharray="1 4"')) : '') +
      (sex ? fade(phaseOut(time, SHIFT + 1, SHIFT + 1.6), line(arrow([X(LOW) + 4, top + 5], [X(HIGH) - 5, top + 5], 5), COLOR.ink, 1.4)) : '') +
      fade(
        phaseOut(time, LINES, LINES + 0.6),
        line(`M${n1(cut)} ${base}V${top}`, COLOR.ink, 1.8, 'stroke-dasharray="5 4"') +
          label(cut, top - 6, { en: 'Threshold', ko: '문턱' }, { anchor: 'middle', color: COLOR.ink, extra: HALO })
      ) +
      fade(tint, label(X(HIGH) + 24, base - 25, { en: 'Autistic people', ko: '자폐인' }, { color: COLOR.pink })) +
      fade(
        marked,
        area(`M${n1(averages[sex])} ${base + 3}l6 10h-12z`, COLOR.pink) +
          label(averages[sex] + 11, base + 14, { en: 'Autistic average', ko: '자폐인의 평균' }, { color: COLOR.pink, role: 'meta' })
      )
    )
  }

  function axis(): string {
    const y = 279
    return (
      line(arrow([LEFT + 4, y - 13], [RIGHT, y - 13], 5), COLOR.soft, 1) +
      label(LEFT, y + 5, { en: 'Fewer', ko: '적음' }, { role: 'meta' }) +
      label((LEFT + RIGHT) / 2, y + 5, { en: 'Variants linked to autism', ko: '자폐 관련 유전변이' }, { anchor: 'middle', role: 'meta' }) +
      label(RIGHT, y + 5, { en: 'More', ko: '많음' }, { anchor: 'end', role: 'meta' })
    )
  }

  /** Summary of empirical findings in Korean (673 families) and North American cohorts. */
  function empirical(time: number): string {
    const shown = phaseInOut(time, STUDY - 0.25, STUDY + 0.4)
    if (shown <= 0) return ''
    const grow = phaseOut(time, STUDY + 0.4, STUDY + 1.4)
    const adj = phaseInOut(time, ADJUST, ADJUST + 1.1)
    const card = (x: number, w: number) =>
      `<rect x="${x}" y="46" width="${w}" height="214" rx="5" fill="${COLOR.faint}" fill-opacity="0.18" stroke="${COLOR.faint}" stroke-width="1"/>`
    const barPair = (cx: number, mH: number, fH: number, fColor: string) => {
      const floor = 194
      const bw = 36
      const mx = cx - 44
      const fx = cx + 8
      return (
        line(`M${cx - 72} ${floor}H${cx + 72}`, COLOR.dim) +
        area(box(mx, floor - mH, bw, mH), COLOR.soft) +
        area(box(fx, floor - fH, bw, fH), fColor) +
        placeMotif('m-person-bust', mx + bw / 2, floor - mH - 14, 0.08, { color: COLOR.soft }) +
        placeMotif('m-person-bust', fx + bw / 2, floor - fH - 14, 0.08, { color: fColor }) +
        label(mx + bw / 2, floor + 16, { en: 'Males', ko: '남성' }, { anchor: 'middle', color: COLOR.soft, role: 'meta' }) +
        label(fx + bw / 2, floor + 16, { en: 'Females', ko: '여성' }, { anchor: 'middle', color: fColor, role: 'meta' })
      )
    }
    // Left panel: new gene-disrupting variants (~2x higher in autistic females across cohorts)
    const leftPanel =
      card(16, 214) +
      label(123, 68, { en: 'New gene-disrupting variants', ko: '유전자를 망가뜨리는 새 변이' }, { anchor: 'middle', color: COLOR.ink, role: 'head' }) +
      barPair(123, 38 * grow, 76 * grow, COLOR.pink) +
      fade(
        phaseOut(time, STUDY + 1.2, STUDY + 1.7),
        label(123, 234, { en: 'Higher in autistic females', ko: '자폐인 여성에게서 더 높음' }, { anchor: 'middle', color: COLOR.pink }) +
          label(123, 250, { en: 'in all three cohorts', ko: '세 연구 모두 같은 방향' }, { anchor: 'middle', role: 'meta' })
      )
    // Right panel: inherited common variants (gap closes once ID & trait severity are accounted for)
    const rawOp = Math.max(0, 1 - adj * 2.2)
    const adjOp = Math.max(0, (adj - 0.45) * 1.9)
    const fCommonH = mix(64, 52, adj) * grow
    const rightPanel =
      card(250, 214) +
      label(357, 68, { en: 'Inherited common variants', ko: '물려받은 흔한 변이' }, { anchor: 'middle', color: COLOR.ink, role: 'head' }) +
      barPair(357, 50 * grow, fCommonH, adj > 0.5 ? COLOR.soft : COLOR.pink) +
      fade(
        phaseOut(time, STUDY + 1.2, STUDY + 1.7) * rawOp,
        label(357, 234, { en: 'Varies across cohorts', ko: '연구마다 차이가 다름' }, { anchor: 'middle', color: COLOR.ink }) +
          label(357, 250, { en: 'depends on traits & ID', ko: '자폐 특성과 지적장애 영향' }, { anchor: 'middle', role: 'meta' })
      ) +
      fade(
        adjOp,
        label(357, 234, { en: 'After adjusting traits & ID:', ko: '지적장애와 특성 보정 후:' }, { anchor: 'middle', color: COLOR.ink }) +
          label(357, 250, { en: 'no clear sex difference', ko: '성별 차이 사라짐' }, { anchor: 'middle', color: COLOR.soft })
      )
    return fade(
      shown,
      label(16, 26, { en: 'Observed in autistic males and females', ko: '자폐인 남녀에서 관찰한 유전변이 비교' }, { color: COLOR.ink, role: 'head' }) +
        leftPanel +
        rightPanel +
        label(240, 286, { en: 'Group summary: 673 Korean families & two North American cohorts', ko: '집단 비교 요약: 한국 673가족, 북미 두 연구' }, { anchor: 'middle', role: 'meta' })
    )
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) => {
      const theory = 1 - phaseInOut(time, STUDY - 0.5, STUDY + 0.15)
      return (
        (includeDefs ? `<defs>${DEFS}</defs>` : '') +
        fade(theory, row(0, time) + row(1, time) + axis()) +
        empirical(time)
      )
    },
    caption(time) {
      if (time < CURVE) return { en: 'Each dot is one person: further right, more variants', ko: '점 하나는 한 사람입니다. 변이가 많을수록 오른쪽에 놓입니다' }
      if (time < LINES) return { en: 'Most people are in the middle, which makes a bell curve', ko: '대부분은 가운데에 모여 종 모양의 곡선을 이룹니다' }
      if (time < SHIFT) return { en: 'Autism appears in people beyond the threshold', ko: '변이가 많아 문턱을 넘으면 자폐가 나타납니다' }
      if (time < AVERAGE) return { en: 'Hypothesis: a higher threshold in females, so fewer autistic', ko: '가설: 여성은 문턱이 더 높아 자폐인이 더 적습니다' }
      if (time < STUDY) return { en: 'If so, autistic females should carry more variants on average', ko: '이 가설이 맞다면 자폐인 여성은 평균적으로 변이가 더 많아야 합니다' }
      if (time < ADJUST) return { en: 'Study results: new gene-disrupting variants higher in females', ko: '연구 결과: 유전자를 망가뜨리는 새 변이는 자폐인 여성에게서 더 많음' }
      return { en: 'For inherited variants, the sex gap fades after adjusting traits', ko: '물려받은 변이는 지적장애와 특성을 보정하면 성별 차이가 사라짐' }
    },
  }
}
