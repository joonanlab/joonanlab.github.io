/**
 * Sex differences under a liability threshold, after Kim et al. (2024), Genome Medicine.
 *
 * Synthetic families have two children. Each child carries inherited variants, half of them
 * shared within the family on average, and sometimes a new variant that weighs as much as
 * several inherited ones. Both sexes draw from the same distributions. A child is autistic
 * when the sum reaches the threshold, and the only assumption about sex is that the threshold
 * is higher in females. Below the threshold, autistic traits are taken as the sum divided by
 * the threshold. The three comparisons at the bottom are counted in all simulated families:
 * new variants in autistic children, and inherited variants and traits in the brothers and
 * sisters without autism of an autistic child. The thresholds and rates are chosen for the
 * picture and are not estimates from the paper.
 */
import {
  COLOR, area, box, label, line, mean, mix, n1, phase, range, type Bilingual, type Random, type Scene,
} from './core'

const FAMILIES = 12000
const INHERITED = 10
const NEW_RATE = 0.08
const NEW_WEIGHT = 5
/** Male, then female. */
const THRESHOLD = [14, 17]
const TALLEST = 26

const PEOPLE = 26
const PITCH = 7
const UNIT = 5.6
const BASE = 176
const PANEL = [14, 285]
const PANEL_WIDTH = PEOPLE * PITCH
const CENTRE = 240
const ROWS = [205, 238, 271]
const METER = { drop: 6, h: 8, gap: 3, length: 190 }

/** Start times in seconds. */
const NEW = 4.2
const LINES = 6.4
const AUTISTIC = 10.4
const SIBLINGS = 15.2
const ALL = 20.6
const END = 22.4

interface Child {
  sex: 0 | 1
  inherited: number
  added: boolean
  total: number
  autistic: boolean
}

/** Poisson draw (Knuth). */
function poisson(rate: number, random: Random): number {
  const stop = Math.exp(-rate)
  let count = 0
  for (let p = random(); p > stop; p *= random()) count++
  return count
}

function child(shared: number, random: Random): Child {
  const sex = random() < 0.5 ? 0 : 1
  const added = random() < NEW_RATE
  const inherited = shared + poisson(INHERITED / 2, random)
  const total = inherited + (added ? NEW_WEIGHT : 0)
  return { sex, inherited, added, total, autistic: total >= THRESHOLD[sex] }
}

const share = (list: Child[], test: (c: Child) => boolean) => list.filter(test).length / list.length

/** People for one panel, drawn again until they look like the whole group they come from. */
function sample(group: Child[], random: Random): Child[] {
  const fits = group.filter((c) => c.total <= TALLEST)
  let best: Child[] = []
  let least = Infinity
  for (let i = 0; i < 60; i++) {
    const drawn = range(PEOPLE).map(() => fits[Math.floor(random() * fits.length)])
    const miss =
      Math.abs(share(drawn, (c) => c.autistic) - share(group, (c) => c.autistic)) +
      Math.abs(share(drawn, (c) => c.added) - share(group, (c) => c.added)) +
      Math.abs(mean(drawn.map((c) => c.inherited)) - mean(group.map((c) => c.inherited))) / INHERITED
    if (miss < least) [best, least] = [drawn, miss]
  }
  return best
}

export function create(random: Random): Scene {
  const families = range(FAMILIES).map(() => {
    const shared = poisson(INHERITED / 2, random)
    return [child(shared, random), child(shared, random)]
  })
  const everyone = families.flat()
  const autistic = everyone.filter((c) => c.autistic)
  const siblings = families.filter(([a, b]) => a.autistic !== b.autistic).map(([a, b]) => (a.autistic ? b : a))
  const bySex = (list: Child[]) => [0, 1].map((sex) => list.filter((c) => c.sex === sex))

  const crowds = [everyone, autistic, siblings].map((list) => bySex(list).map((group) => sample(group, random)))
  const meters = [
    { values: bySex(autistic).map((g) => share(g, (c) => c.added)), full: 0.6, color: COLOR.ink, from: AUTISTIC + 1.6 },
    { values: bySex(siblings).map((g) => mean(g.map((c) => c.inherited))), full: 13, color: COLOR.soft, from: SIBLINGS + 1.4 },
    { values: bySex(siblings).map((g) => mean(g.map((c) => c.total / THRESHOLD[c.sex]))), full: 1, color: COLOR.pink, from: SIBLINGS + 3 },
  ]
  const names: Bilingual[] = [
    { en: 'New variant, among autistic people', ko: '자폐인 가운데 새 변이가 있는 비율' },
    { en: 'Inherited variants, siblings without autism', ko: '자폐가 없는 형제자매의 물려받은 변이' },
    { en: 'Autistic traits, siblings without autism', ko: '자폐가 없는 형제자매의 자폐 특성' },
  ]
  const headings: Bilingual[][] = [
    [{ en: 'Males', ko: '남성' }, { en: 'Females', ko: '여성' }],
    [{ en: 'Autistic males', ko: '자폐인 남성' }, { en: 'Autistic females', ko: '자폐인 여성' }],
    [{ en: 'Brothers without autism', ko: '자폐가 없는 형제' }, { en: 'Sisters without autism', ko: '자폐가 없는 자매' }],
  ]

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

  /** One group in both panels. `rise` stacks the inherited variants, `land` drops the new ones. */
  function crowd(which: number, rise: number, land: number, tint: number): string {
    let grey = ''
    let pink = ''
    let white = ''
    crowds[which].forEach((people, sex) =>
      people.forEach((c, i) => {
        const x = PANEL[sex] + i * PITCH
        const shown = Math.min(c.inherited, Math.floor(rise * (TALLEST - 4)))
        let blocks = ''
        for (let k = 0; k < shown; k++) blocks += box(x, BASE - (k + 1) * UNIT, PITCH - 1.6, UNIT - 1.2)
        if (c.autistic) pink += blocks
        else grey += blocks
        if (c.added && land > 0) {
          const top = BASE - c.total * UNIT
          white += box(x, mix(26, top, land), PITCH - 1.6, NEW_WEIGHT * UNIT - 1.2)
        }
      })
    )
    return (
      area(grey, COLOR.dim) +
      (tint < 1 ? area(pink, COLOR.dim) : '') +
      fade(tint, area(pink, COLOR.pink)) +
      fade(Math.min(1, land * 4), area(white, COLOR.ink))
    )
  }

  function thresholds(time: number): string {
    const drawn = phase(time, LINES, LINES + 0.8)
    if (drawn <= 0) return ''
    const y = THRESHOLD.map((t) => BASE - (t - 0.5) * UNIT)
    const reach = (PANEL_WIDTH + 12) * drawn
    const left = `M${PANEL[0] - 6} ${n1(y[0])}h${n1(reach)}`
    const right = `M${PANEL[1] + PANEL_WIDTH + 4} ${n1(y[1])}h${n1(-reach)}`
    return (
      line(left + right, COLOR.bg, 4) +
      line(left + right, COLOR.ink, 1.4, 'stroke-dasharray="4 3"') +
      fade(phase(time, LINES + 0.5, LINES + 1), label(CENTRE, (y[0] + y[1]) / 2 + 4, { en: 'Threshold', ko: '문턱' }, { anchor: 'middle', color: COLOR.ink }))
    )
  }

  function legend(time: number): string {
    const leaving = 1 - phase(time, AUTISTIC + 0.9, AUTISTIC + 1.3)
    const item = (y: number, color: string, text: Bilingual) => area(box(PANEL[0], y - 9, 9, 9), color) + label(PANEL[0] + 16, y, text)
    return fade(
      leaving,
      item(207, COLOR.dim, { en: 'Inherited variants, each with a small effect', ko: '물려받은 변이 (하나하나의 영향은 작음)' }) +
        fade(phase(time, NEW, NEW + 0.5), item(231, COLOR.ink, { en: 'New variant that disrupts a gene', ko: '유전자를 망가뜨리는 새 변이' })) +
        fade(phase(time, LINES + 1.2, LINES + 1.7), item(255, COLOR.pink, { en: 'Autistic: above the threshold', ko: '문턱을 넘은 자폐인' }))
    )
  }

  function meter(time: number): string {
    return meters
      .map(({ values, full, color, from }, row) => {
        const grown = phase(time, from + 0.2, from + 1.1)
        const y = ROWS[row] + METER.drop
        const [male, female] = values.map((v) => (METER.length * grown * v) / full)
        return fade(
          phase(time, from, from + 0.4),
          label(CENTRE, ROWS[row], names[row], { anchor: 'middle' }) +
            area(box(CENTRE - METER.gap - male, y, male, METER.h) + box(CENTRE + METER.gap, y, female, METER.h), color)
        )
      })
      .join('')
  }

  function draw(time: number): string {
    const toAutistic = phase(time, AUTISTIC, AUTISTIC + 0.8)
    const toSiblings = phase(time, SIBLINGS, SIBLINGS + 0.8)
    const toAll = phase(time, ALL, ALL + 0.8)
    const tint = phase(time, LINES + 0.8, LINES + 1.6)
    // Each group fades out before the next one fades in.
    const weight = [
      Math.max(1 - 2 * toAutistic, 2 * toAll - 1),
      Math.min(2 * toAutistic - 1, 1 - 2 * toSiblings),
      Math.min(2 * toSiblings - 1, 1 - 2 * toAll),
    ]
    return (
      weight
        .map((w, g) =>
          fade(
            w,
            crowd(g, g ? 1 : phase(time, 0.2, NEW - 0.6), g ? 1 : phase(time, NEW, NEW + 1.2), g ? 1 : tint) +
              headings[g].map((h, sex) => label(PANEL[sex] + PANEL_WIDTH / 2, 16, h, { anchor: 'middle', color: COLOR.ink })).join('')
          )
        )
        .join('') +
      line(`M${PANEL[0] - 6} ${BASE + 1}h${PANEL_WIDTH + 10}M${PANEL[1] - 6} ${BASE + 1}h${PANEL_WIDTH + 10}`, COLOR.dim) +
      thresholds(time) +
      legend(time) +
      meter(time)
    )
  }

  return {
    seconds: END,
    draw,
    caption(time) {
      if (time < NEW) return { en: 'Variants linked to autism in each person (one bar: one person)', ko: '사람마다 다른 자폐 관련 유전변이의 양 (막대 하나: 한 사람)' }
      if (time < LINES) return { en: 'New variants, absent from both parents, in a few people', ko: '일부 사람에게만 있는, 부모에게 없던 새 변이' }
      if (time < AUTISTIC) return { en: 'The hypothesis: a higher threshold in females, so fewer are autistic', ko: '가설: 문턱이 더 높아 자폐인이 더 적은 여성' }
      if (time < SIBLINGS) return { en: 'Autistic people only: new variants more common in females', ko: '자폐인만 모아 비교한 새 변이: 여성에게 더 많음' }
      if (time < ALL) return { en: 'Siblings without autism: sisters with slightly more inherited variants and milder traits', ko: '자폐가 없는 형제자매: 자매가 물려받은 변이는 조금 더 많고 자폐 특성은 더 약함' }
      return { en: 'What a higher threshold in females would lead to (pink bars at the top: autistic people)', ko: '여성의 문턱이 더 높을 때 나타나는 남녀의 차이 (위쪽 분홍 막대: 자폐인)' }
    },
  }
}
