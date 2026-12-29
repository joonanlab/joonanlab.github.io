/**
 * Scores read within the family, after Kim et al. (2025), Genome Medicine.
 *
 * Every simulated family has the symptom scores of two parents and of an autistic child with
 * a new variant (scale of the SRS T-score: population mean 50, SD 10). As in the paper, a
 * score of 76 or more counts as severe, and so does a distance of 2.6 SD or more from the
 * mean of the parents. Parents score a little below the population mean and correlate only
 * weakly with the child. Moving every family until its parents stand at 50 turns the first
 * definition into the second, so the same line at 76 serves both. The first two families are
 * drawn with the same child score and with parents who score low and high. Families are drawn
 * again until the picture has children who cross the line in both directions and more who rise
 * above it, as the paper found more genes with the second definition.
 */
import {
  COLOR, HALO, arrow, clamp, dots, label, line, mix, n1, normal, phaseInOut, phaseOut, placeMotif, range,
  type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_PERSON_BUST } from './motifs/common'

const DEFS = MOTIF_PERSON_BUST

const FAMILIES = 16
const POPULATION = 50
const SD = 10
const SEVERE = POPULATION + 2.6 * SD

const PLOT = { axis: 120, left: 138, right: 466, top: 34, bottom: 252, low: 32, high: 100 }
const PAIR = [196, 372] // the two families shown first
const PLACES = [3, 11] // and their columns later
const FEET = 11 // half the height of a person

/** Start times in seconds. */
const SAME = 1.2
const PARENTS = 2.6
const DISTANCE = 4.2
const MANY = 7.8
const LINE = 11.2
const ALIGN = 14
const RESULT = 18.4
const END = 20.4

const y = (score: number) => mix(PLOT.bottom, PLOT.top, (score - PLOT.low) / (PLOT.high - PLOT.low))
const column = (i: number) => mix(PLOT.left, PLOT.right, i / (FAMILIES - 1))

interface Family {
  parents: [number, number]
  middle: number
  child: number
}

function family(middle: number, child: number, random: Random): Family {
  const apart = mix(2, 4, random())
  return { parents: random() < 0.5 ? [middle - apart, middle + apart] : [middle + apart, middle - apart], middle, child }
}

/** Inside the picture before and after the move, and never so close to the line that the eye cannot tell the side. */
const fits = (child: number, middle: number) =>
  [child, child - middle + POPULATION].every((v) => v > 59 && v < 97 && Math.abs(v - SEVERE) > 1.7)

function simulate(random: Random) {
  const same = mix(71.5, 73.5, random())
  const pair = [family(mix(37, 39, random()), same, random), family(mix(57, 59, random()), same, random)]
  const families = range(FAMILIES).map((i) => {
    const place = PLACES.indexOf(i)
    if (place >= 0) return pair[place]
    const middle = clamp(47 + 5 * normal(random), 37, 60)
    let child = 0
    while (!fits(child, middle)) child = 79 + 0.2 * (middle - 47) + 9 * normal(random)
    return family(middle, child, random)
  })
  const byScore = families.map((f) => f.child >= SEVERE)
  const byFamily = families.map((f) => f.child - f.middle >= SEVERE - POPULATION)
  const risen = range(FAMILIES).filter((i) => byFamily[i] && !byScore[i])
  const fallen = range(FAMILIES).filter((i) => byScore[i] && !byFamily[i])
  return { families, risen, clear: fallen.length > 0 && risen.length >= fallen.length + 2 }
}

export function create(random: Random): Scene {
  let sim = simulate(random)
  for (let i = 0; i < 2000 && !sim.clear; i++) sim = simulate(random)
  const { families, risen } = sim

  // The other families come in from left to right, and all of them move in the same order.
  const others = range(FAMILIES).filter((i) => !PLACES.includes(i))
  const enters = families.map((_, i) => (PLACES.includes(i) ? 0 : MANY + 0.9 + 0.13 * others.indexOf(i)))
  const moves = families.map((_, i) => ALIGN + 0.7 + 0.12 * i)

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

  const person = (x: number, at: number, color: string, filled: boolean) =>
    placeMotif('m-person-bust', x, at + 0.5, 0.088, { color, opacity: filled ? 1 : 0.72 })

  /** The scale on the left, with the names of the two lines. */
  function scale(time: number): string {
    const within = phaseOut(time, ALIGN, ALIGN + 0.6)
    const oldOp = Math.max(0, 1 - within * 2.3)
    const newOp = Math.max(0, (within - 0.45) * 1.9)
    const severe = phaseOut(time, LINE, LINE + 0.6)
    const name = (at: number, first: Bilingual, second: Bilingual, color: string = COLOR.soft) =>
      label(PLOT.axis - 8, at - 3, first, { anchor: 'end', color, role: 'meta' }) + label(PLOT.axis - 8, at + 11, second, { anchor: 'end', color, role: 'meta' })
    return (
      `<rect x="${PLOT.axis}" y="${PLOT.top - 4}" width="${PLOT.right - PLOT.axis + 8}" height="${PLOT.bottom - PLOT.top + 8}" rx="4" fill="${COLOR.faint}" fill-opacity="0.1"/>` +
      line(arrow([PLOT.axis, PLOT.bottom + 4], [PLOT.axis, 26], 5), COLOR.dim, 1.1) +
      fade(oldOp, label(8, 16, { en: 'Autism symptom score', ko: '자폐 증상 점수' }, { color: COLOR.ink, role: 'head' })) +
      fade(newOp, label(8, 16, { en: 'Distance from the parents', ko: '부모와의 차이' }, { color: COLOR.ink, role: 'head' })) +
      line(`M${PLOT.axis} ${n1(y(POPULATION))}H${PLOT.right + 8}`, COLOR.dim, 1, 'stroke-dasharray="3 4"') +
      fade(oldOp, name(y(POPULATION), { en: 'Population', ko: '일반 인구의' }, { en: 'average', ko: '평균' })) +
      fade(newOp, name(y(POPULATION), { en: 'Average of', ko: '부모의' }, { en: 'the parents', ko: '평균' }, COLOR.ink)) +
      fade(
        severe,
        line(`M${PLOT.axis} ${n1(y(SEVERE))}H${n1(mix(PLOT.axis, PLOT.right + 8, severe))}`, COLOR.ink, 1.1) +
          name(y(SEVERE), { en: 'Severe', ko: '심한 증상의' }, { en: 'symptoms', ko: '기준' }, COLOR.ink)
      )
    )
  }

  /** Two families whose children have the same score. */
  function pair(time: number): string {
    const top = y(families[PLACES[0]].child)
    let out = ''
    const joined = phaseOut(time, SAME, SAME + 0.8)
    const [a, b] = PAIR.map((x) => x + 30)
    if (joined > 0) out += line(`M${a + 14} ${n1(top)}H${n1(mix(a + 14, b - 14, joined))}`, COLOR.pink, 1.2, 'stroke-dasharray="2 4"')
    out += fade(phaseOut(time, SAME + 0.5, SAME + 1), label((a + b) / 2, top - 11, { en: 'Same score', ko: '같은 점수' }, { anchor: 'middle', color: COLOR.pink, extra: HALO }))
    out += fade(
      phaseOut(time, 0.2, 0.7),
      label((a + b) / 2, top - 36, { en: 'Autistic children with a new variant', ko: '새로운 유전변이가 있는 자폐인 자녀' }, { anchor: 'middle', color: COLOR.ink })
    )
    PLACES.forEach((place, k) => {
      const f = families[place]
      const x = PAIR[k]
      const base = y(f.middle)
      out += fade(phaseOut(time, 0.1, 0.6), person(x + 30, top, COLOR.pink, true))
      const seen = phaseOut(time, PARENTS + 0.5 * k, PARENTS + 0.6 + 0.5 * k)
      out += fade(
        seen,
        line(`M${x - 48} ${n1(base)}H${x + 38}`, COLOR.soft, 1.2) +
          person(x - 34, y(f.parents[0]), COLOR.soft, false) +
          person(x - 8, y(f.parents[1]), COLOR.soft, false) +
          label(x - 21, base + 41, { en: 'Parents', ko: '부모' }, { anchor: 'middle', extra: HALO, role: 'meta' })
      )
      const reach = phaseOut(time, DISTANCE + 0.9 * k, DISTANCE + 0.9 + 0.9 * k)
      if (reach > 0.05) out += line(arrow([x + 30, base], [x + 30, mix(base, top + FEET + 4, reach)], 6), COLOR.ink, 1.8)
      const middle = (base + top + FEET) / 2
      const large = f.child - f.middle > families[PLACES[1 - k]].child - families[PLACES[1 - k]].middle
      const style = { color: COLOR.ink, extra: HALO }
      out += fade(
        phaseOut(time, DISTANCE + 0.7 + 0.9 * k, DISTANCE + 1.2 + 0.9 * k),
        label(x + 40, middle - 2, large ? { en: 'Large', ko: '큰' } : { en: 'Small', ko: '작은' }, style) +
          label(x + 40, middle + 14, { en: 'distance', ko: '차이' }, style)
      )
    })
    return out
  }

  /** One column for each family: the mean of the parents, the child and the distance between them. */
  function columns(time: number): string {
    let links = ''
    let parents = ''
    let rings = ''
    const above: Array<[number, number]> = []
    const below: Array<[number, number]> = []
    const judged = time >= LINE + 0.6
    families.forEach((f, i) => {
      const place = PLACES.indexOf(i)
      const grown = place >= 0 ? 1 : phaseOut(time, enters[i], enters[i] + 0.5)
      if (grown <= 0) return
      const x = place >= 0 ? mix(PAIR[place] + 30, column(i), phaseInOut(time, MANY, MANY + 1)) : column(i)
      const shift = (POPULATION - f.middle) * phaseInOut(time, moves[i], moves[i] + 1.3)
      const base = y(f.middle + shift)
      const top = y(mix(f.middle, f.child, grown) + shift)
      links += `M${n1(x)} ${n1(base)}V${n1(top)}`
      parents += `M${n1(x - 6)} ${n1(base)}h12`
      ;(!judged || f.child + shift >= SEVERE ? above : below).push([x, top])
      if (risen.includes(i)) {
        const r = 8 * phaseOut(time, RESULT + 0.08 * risen.indexOf(i), RESULT + 0.5 + 0.08 * risen.indexOf(i))
        if (r > 0) rings += `<circle cx="${n1(x)}" cy="${n1(top)}" r="${n1(r)}" fill="none" stroke="${COLOR.ink}" stroke-width="1.5"/>`
      }
    })
    return (
      line(links, COLOR.pink, 1.1, 'opacity="0.45"') +
      line(parents, COLOR.soft, 2.4) +
      dots(above, 4.6, COLOR.pink) +
      below.map(([x, at]) => `<circle cx="${n1(x)}" cy="${n1(at)}" r="3.9" fill="${COLOR.bg}" stroke="${COLOR.pink}" stroke-width="1.4"/>`).join('') +
      rings
    )
  }

  function key(time: number): string {
    const ringed = phaseOut(time, RESULT, RESULT + 0.5)
    return (
      line('M124 274h12', COLOR.soft, 2.4) +
      label(143, 278.5, { en: "Average of a child's parents", ko: '한 가족의 부모 평균' }, { role: 'meta' }) +
      dots([[130, 291]], 4.6, COLOR.pink) +
      label(143, 295.5, { en: 'Autistic child with a new variant', ko: '새로운 유전변이가 있는 자폐인 자녀' }, { role: 'meta' }) +
      fade(
        ringed,
        `<circle cx="338" cy="274" r="6" fill="none" stroke="${COLOR.ink}" stroke-width="1.5"/>` +
          label(350, 278.5, { en: 'Newly above the line', ko: '기준을 새로 넘은 자녀' }, { color: COLOR.ink, role: 'meta' })
      )
    )
  }

  return {
    seconds: END,
    defs: DEFS,
    draw(time, includeDefs = true) {
      const change = phaseOut(time, MANY, MANY + 0.6)
      return (
        (includeDefs ? `<defs>${DEFS}</defs>` : '') +
        scale(time) +
        fade(1 - change, pair(time)) +
        fade(change, columns(time)) +
        fade(phaseOut(time, MANY + 0.6, MANY + 1.1), key(time))
      )
    },
    caption(time) {
      if (time < PARENTS) return { en: 'Two autistic children with the same symptom score', ko: '증상 점수가 같은 두 자폐인 자녀' }
      if (time < MANY) return { en: 'The same score at different distances from the parents', ko: '점수는 같지만 부모와의 차이는 다른 두 자녀' }
      if (time < ALIGN)
        return { en: `${FAMILIES} simulated families, judged by each child's score alone`, ko: `모의 가족 ${FAMILIES}가구에서 자녀의 점수만으로 나눈 결과` }
      if (time < RESULT)
        return { en: 'Families moved until their parents stand at the same height', ko: '부모의 평균이 같은 높이에 오도록 옮긴 가족들' }
      return {
        en: `${risen.length} children newly above the threshold relative to parents`,
        ko: `부모와 비교했을 때 기준을 새로 넘은 자녀 ${risen.length}명`,
      }
    },
  }
}
