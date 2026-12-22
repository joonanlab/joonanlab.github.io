/**
 * Autism genetics, after Kim et al. (2025), Genome Medicine.
 *
 * Parents pass on recombined chromosomes, and a de novo variant arises in one child.
 * The within-family standardized deviation (WFSD) is the score of that child minus the
 * score of the sibling, divided by the population SD (SRS 10, VABS 15). The group means
 * follow the published figure; every family here is simulated.
 */
import { COLOR, HALO, area, arrow, box, clamp, dots, label, line, mean, mix, n1, normal, phase, range, type Random, type Scene } from './core'

const FAMILIES = 60
const SLOW = 3 // families shown one by one
const EACH = 2.2
const RUSH = SLOW * EACH
const ALL = RUSH + 2.6
const SRS_SD = 10
const VABS_SD = 15

const HAPLOTYPES = ['#dededc', '#8e8e8c', '#686866', '#434345'] // two of the father, two of the mother
const BAR = { width: 9, height: 54 }
const SPOT = {
  father: [48, 34],
  mother: [138, 34],
  sibling: [48, 178],
  carrier: [138, 178],
} as const
const PLANE = { left: 220, right: 468, top: 12, bottom: 256 }

const px = (srs: number) => mix(PLANE.left, PLANE.right, (srs - 32) / (94 - 32))
const py = (vabs: number) => mix(PLANE.bottom, PLANE.top, (vabs - 38) / (134 - 38))

/** The pieces of one chromosome after crossing over: end of each piece and its parental copy. */
type Gamete = Array<{ to: number; copy: number }>

function gamete(copies: [number, number], random: Random): Gamete {
  const cuts = random() < 0.5 ? [mix(0.2, 0.8, random())] : [mix(0.15, 0.4, random()), mix(0.6, 0.85, random())]
  const first = random() < 0.5 ? 0 : 1
  return [...cuts, 1].map((to, i) => ({ to, copy: copies[(first + i) % 2] }))
}

export function create(random: Random): Scene {
  const families = range(FAMILIES).map((i) => {
    const sibling: [number, number] = [clamp(42 + 5 * normal(random), 34, 60), clamp(102 + 11 * normal(random), 78, 131)]
    const carrier: [number, number] = [clamp(82 + 10 * normal(random), 52, 90), clamp(70 + 11 * normal(random), 42, 108)]
    return {
      sibling,
      carrier,
      start: i < SLOW ? i * EACH + 1.1 : mix(RUSH, ALL - 0.4, (i - SLOW) / (FAMILIES - SLOW)),
      chromosomes: [gamete([0, 1], random), gamete([2, 3], random), gamete([0, 1], random), gamete([2, 3], random)],
      variant: { bar: random() < 0.75 ? 0 : 1, at: mix(0.15, 0.85, random()) }, // most DNVs arise on the paternal copy
      carrierMale: random() < 0.8,
      siblingMale: random() < 0.5,
    }
  })

  const centre = (key: 'sibling' | 'carrier'): [number, number] => [
    mean(families.map((f) => f[key][0])),
    mean(families.map((f) => f[key][1])),
  ]
  const from = centre('sibling')
  const to = centre('carrier')
  const deviation = Math.hypot((to[0] - from[0]) / SRS_SD, (to[1] - from[1]) / VABS_SD).toFixed(1)

  const person = ([x, y]: readonly [number, number], male: boolean, fill: string, stroke: string) =>
    male
      ? `<rect x="${x - 11}" y="${y - 11}" width="22" height="22" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>`
      : `<circle cx="${x}" cy="${y}" r="12" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>`
  const barAt = ([x, y]: readonly [number, number], side: number): [number, number] => [x - 12 + side * 15, y + 19]

  const parents =
    line(`M${SPOT.father[0] + 11} 34H${SPOT.mother[0] - 12}M93 34V148M48 166V148H138V166`, COLOR.dim, 1.2) +
    person(SPOT.father, true, COLOR.bg, COLOR.soft) +
    person(SPOT.mother, false, COLOR.bg, COLOR.soft) +
    [SPOT.father, SPOT.mother]
      .flatMap((spot, p) => [0, 1].map((side) => area(box(...barAt(spot, side), BAR.width, BAR.height), HAPLOTYPES[p * 2 + side])))
      .join('')

  function family(index: number, age: number): string {
    const f = families[index]
    const grown = phase(age, 0.1, 0.8)
    let out = parents
    out += person(SPOT.sibling, f.siblingMale, COLOR.bg, COLOR.soft)
    out += person(SPOT.carrier, f.carrierMale, COLOR.pink, COLOR.pink)
    f.chromosomes.forEach((pieces, i) => {
      const [x, y] = barAt(i < 2 ? SPOT.sibling : SPOT.carrier, i % 2)
      let done = 0
      for (const piece of pieces) {
        const end = Math.min(piece.to, grown)
        if (end > done) out += area(box(x, y + done * BAR.height, BAR.width, (end - done) * BAR.height), HAPLOTYPES[piece.copy])
        done = piece.to
      }
    })
    const seen = phase(age, 0.8, 1.1)
    if (seen) {
      const [x, y] = barAt(SPOT.carrier, f.variant.bar)
      const at = y + f.variant.at * BAR.height
      out += area(box(x - 1.5, at - 2.5, BAR.width + 3, 5), COLOR.pink, `stroke="${COLOR.bg}" stroke-width="1" opacity="${n1(seen)}"`)
      out += line(`M${n1(SPOT.carrier[0] + 19)} ${n1(at)}h5`, COLOR.pink, 1.4, `opacity="${n1(seen)}"`)
      out += label(SPOT.carrier[0] + 28, at + 4.5, 'DNV', { color: COLOR.pink, extra: `opacity="${n1(seen)}"` })
    }
    return out
  }

  const frame =
    line(`M${PLANE.left} ${PLANE.top}V${PLANE.bottom}H${PLANE.right}`, COLOR.dim, 1) +
    label((PLANE.left + PLANE.right) / 2, 276, { en: 'Symptom severity (SRS)', ko: '자폐 증상 정도 (SRS)' }, { anchor: 'middle' }) +
    label(0, 0, { en: 'Adaptive ability (VABS)', ko: '적응 능력 (VABS)' }, {
      anchor: 'middle',
      extra: `transform="translate(${PLANE.left - 9} ${(PLANE.top + PLANE.bottom) / 2}) rotate(-90)"`,
    }) +
    label(48, 272, { en: 'Sibling', ko: '형제자매' }, { anchor: 'middle' }) +
    label(138, 272, { en: 'Carrier', ko: 'DNV 보유 자녀' }, { anchor: 'middle', color: COLOR.pink })

  return {
    seconds: ALL + 1.4,
    draw(time) {
      const index = clamp(Math.floor(time / EACH), 0, SLOW - 1)
      let out = frame + family(index, time - index * EACH)

      let thin = ''
      let fresh = ''
      const siblings: Array<[number, number]> = []
      const carriers: Array<[number, number]> = []
      const summary = phase(time, ALL, ALL + 0.9)
      families.forEach((f, i) => {
        const age = time - f.start
        if (age < 0) return
        const a: [number, number] = [px(f.sibling[0]), py(f.sibling[1])]
        const b: [number, number] = [px(f.carrier[0]), py(f.carrier[1])]
        const reach = phase(age, 0.1, i < SLOW ? 0.7 : 0.3)
        const tip: [number, number] = [mix(a[0], b[0], reach), mix(a[1], b[1], reach)]
        siblings.push(a)
        if (reach > 0.98) carriers.push(b)
        if (i < SLOW && i === index && time < RUSH && reach > 0.05) fresh += arrow(a, tip, 5)
        else thin += `M${n1(a[0])} ${n1(a[1])}L${n1(tip[0])} ${n1(tip[1])}`
      })
      out += line(thin, COLOR.pink, 0.7, `opacity="${n1(0.3 - 0.2 * summary)}"`)
      out += dots(siblings, 3.2, COLOR.soft, `opacity="${summary ? 0.6 : 0.9}"`)
      out += dots(carriers, 3.2, COLOR.pink, `opacity="${summary ? 0.6 : 0.9}"`)
      out += line(fresh, COLOR.pink, 1.6)

      if (summary) {
        const a: [number, number] = [px(from[0]), py(from[1])]
        const b: [number, number] = [px(to[0]), py(to[1])]
        const tip: [number, number] = [mix(a[0], b[0], summary), mix(a[1], b[1], summary)]
        const d = arrow(a, tip, 9)
        out += line(d, COLOR.bg, 6) + line(d, COLOR.ink, 2.6)
        if (summary > 0.6) {
          out += label((a[0] + b[0]) / 2 + 10, (a[1] + b[1]) / 2 - 18, `${deviation} WFSD`, {
            color: COLOR.ink,
            extra: `font-weight="600" ${HALO}`,
          })
        }
      }
      return out
    },
    caption(time) {
      if (time < 1.3)
        return {
          en: 'A de novo variant (DNV) in the child, absent from both parents',
          ko: '부모에게 없고 자녀에게 새로 생긴 de novo variant (DNV)',
        }
      if (time < ALL)
        return {
          en: 'Difference between the DNV carrier and the sibling in each family',
          ko: '가족마다 비교한 DNV 보유 자녀와 형제자매의 차이',
        }
      return {
        en: `Mean within-family deviation of ${deviation} WFSD in ${FAMILIES} simulated families`,
        ko: `모의 가족 ${FAMILIES}가구의 평균 가족 내 표현형 편차 ${deviation} WFSD`,
      }
    },
  }
}
