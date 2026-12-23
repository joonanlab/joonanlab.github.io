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
  COLOR, HALO, area, arrow, dots, label, line, mean, mix, n1, phase, range, shuffle, type Bilingual, type Random, type Scene,
} from './core'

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
const DROPS = [0.4, 4]
const CURVE = 4.8
const LINES = 8
const SHIFT = 11.8
const AVERAGE = 16.4
const END = 21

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
    const cut = X(mix(LOW, sex ? HIGH : LOW, phase(time, SHIFT, SHIFT + 1.6)))
    const tint = phase(time, LINES + 0.7, LINES + 1.3)
    const drawn = phase(time, CURVE, CURVE + 1.2)
    const marked = phase(time, AVERAGE, AVERAGE + 0.6)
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
      label(LEFT, base - 28, names[sex], { color: COLOR.ink }) +
      line(`M${LEFT} ${base}H${RIGHT}`, COLOR.dim) +
      fade(tint * 0.25, area(tail, COLOR.pink)) +
      dots(below, DOT, COLOR.dim) +
      (tint < 1 ? dots(beyond, DOT, COLOR.dim) : '') +
      fade(tint, dots(beyond, DOT, COLOR.pink)) +
      (drawn > 0 ? line(curve(base, 14, mix(14, RIGHT - 40, drawn)), COLOR.ink, 1.6) : '') +
      // The old position of the threshold, and the move away from it.
      (sex ? fade(phase(time, SHIFT, SHIFT + 0.4), line(`M${X(LOW)} ${base}V${top}`, COLOR.soft, 1, 'stroke-dasharray="1 4"')) : '') +
      (sex ? fade(phase(time, SHIFT + 1, SHIFT + 1.6), line(arrow([X(LOW) + 4, top + 5], [X(HIGH) - 5, top + 5], 5), COLOR.ink, 1.4)) : '') +
      fade(
        phase(time, LINES, LINES + 0.6),
        line(`M${n1(cut)} ${base}V${top}`, COLOR.ink, 1.8, 'stroke-dasharray="5 4"') +
          label(cut, top - 6, { en: 'Threshold', ko: '문턱' }, { anchor: 'middle', color: COLOR.ink, extra: HALO })
      ) +
      fade(tint, label(X(HIGH) + 24, base - 25, { en: 'Autistic people', ko: '자폐인' }, { color: COLOR.pink })) +
      fade(
        marked,
        area(`M${n1(averages[sex])} ${base + 3}l6 10h-12z`, COLOR.pink) +
          label(averages[sex] + 11, base + 14, { en: 'Autistic average', ko: '자폐인의 평균' }, { color: COLOR.pink })
      )
    )
  }

  function axis(): string {
    const y = 279
    return (
      line(arrow([LEFT + 4, y - 13], [RIGHT, y - 13], 5), COLOR.soft, 1) +
      label(LEFT, y + 5, { en: 'Fewer', ko: '적음' }) +
      label((LEFT + RIGHT) / 2, y + 5, { en: 'Variants linked to autism', ko: '자폐 관련 유전변이' }, { anchor: 'middle' }) +
      label(RIGHT, y + 5, { en: 'More', ko: '많음' }, { anchor: 'end' })
    )
  }

  return {
    seconds: END,
    draw: (time) => row(0, time) + row(1, time) + axis(),
    caption(time) {
      if (time < CURVE) return { en: 'Each dot is one person: further right, more variants', ko: '점 하나는 한 사람입니다. 변이가 많을수록 오른쪽에 놓입니다' }
      if (time < LINES) return { en: 'Most people are in the middle, which makes a bell curve', ko: '대부분은 가운데에 모여 종 모양의 곡선을 이룹니다' }
      if (time < SHIFT) return { en: 'Autism appears in people beyond the threshold', ko: '변이가 많아 문턱을 넘으면 자폐가 나타납니다' }
      if (time < AVERAGE) return { en: 'Hypothesis: a higher threshold in females, so fewer autistic', ko: '가설: 여성은 문턱이 더 높아 자폐인이 더 적습니다' }
      return { en: 'If so, autistic females should carry more variants on average', ko: '이 가설이 맞다면 자폐인 여성은 평균적으로 변이가 더 많아야 합니다' }
    },
  }
}
