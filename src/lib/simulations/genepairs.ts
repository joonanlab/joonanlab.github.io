/**
 * The oligogenic model behind the study of Lee et al. (2026), Genome Biology: two rare variants
 * with incomplete penetrance, one from each parent, meet in one child and in one pathway.
 *
 * Every person has the same pathway: two genes, one after the other, that keep up the
 * cytoskeleton of a cell. Each parent carries a variant in one of the genes and is not autistic.
 * The child inherits both. Which filaments of a cell are left is drawn at random; how many is
 * set by the cell experiment of the paper (Fig. 4), where 34.6% of the cells had a cilium, 22.9%
 * and 21.2% after lowering one gene of a pair, and 9.0% after lowering both. The experiment
 * lowered genes in cells grown in a dish, so the amounts in people are an assumption. That the
 * pair leads to autism is the hypothesis, not a result.
 *
 * The bars at the end are published numbers: carriers of variants in both genes of any pair
 * among 16,241 autistic people and 36,752 people without autism of European ancestry.
 */
import {
  COLOR, arrow, area, box, label, line, mix, n1, phase, range, shuffle, type Bilingual, type Random, type Scene,
} from './core'

/** Part of the pathway that is left: no variant, the first gene, the second gene, both. */
const LEFT = { first: 22.9 / 34.6, second: 21.2 / 34.6, both: 9 / 34.6 }
const FILAMENTS = 34

/** Left edge and middle height of the three rows: father, mother, child. */
const ROWS = [
  { x: 10, y: 58 },
  { x: 252, y: 58 },
  { x: 131, y: 184 },
]
/** Places in a row: person, the two genes, cell. */
const PERSON = 18
const GENE = [66, 108]
const CELL = 184
const RADIUS = 32
const FLOW = 9

const SHARES = [6, 0.8]
const BAR = { x: 172, y: [264, 281], perPercent: 34 }

/** Start times in seconds. */
const PARENTS = 2.6
const CHILD = 6.2
const PASS = 7
const ARRIVE = 8.8
const NAME = 10.6
const PROOF = 13.4
const END = 17.2

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

/** Head and shoulders, 27 x 45 units, centred on (x, y). */
function figure(x: number, y: number): string {
  return (
    `M${n1(x)} ${n1(y - 22)}a8 8 0 0 1 0 16a8 8 0 0 1 0 -16z` +
    `M${n1(x - 4.5)} ${n1(y - 3)}h9a9 9 0 0 1 9 9v17h-27v-17a9 9 0 0 1 9 -9z`
  )
}

export function create(random: Random): Scene {
  /** Filaments run from beside the nucleus to the edge, slightly bent, as microtubules do. */
  const cells = ROWS.map(({ x, y }) => {
    const turn = 2 * Math.PI * random()
    const filaments = range(FILAMENTS).map((i) => {
      const angle = turn + (2 * Math.PI * (i + 0.5 * (random() - 0.5))) / FILAMENTS
      const bend = angle + 0.5 * (random() - 0.5)
      const reach = RADIUS * (0.88 + 0.07 * random())
      const at = (r: number, a: number) => `${n1(x + CELL + r * Math.cos(a))} ${n1(y + r * Math.sin(a))}`
      return `M${at(9.5, angle)}Q${at(21, bend)} ${at(reach, angle)}`
    })
    return { filaments, order: shuffle(range(FILAMENTS), random) }
  })

  /** How far each of the two variants has taken effect in a row, from 0 to 1. */
  function hits(who: number, time: number): [number, number] {
    const own = phase(time, PARENTS, PARENTS + 1)
    const got = phase(time, ARRIVE, ARRIVE + 1)
    return who === 2 ? [got, got] : who ? [0, own] : [own, 0]
  }

  function row(who: number, time: number): string {
    const { x, y } = ROWS[who]
    const [one, two] = hits(who, time)
    const middle = mix(1, LEFT.first, one)
    const last = who === 2 ? mix(1, LEFT.both, one) : mix(middle, LEFT.second, two)
    const ends = [x + PERSON + 18, x + GENE[0], x + GENE[1], x + CELL - RADIUS]
    const widths = [1, middle, last]
    // Stripes move along the path towards the cell.
    const moving = Number.isFinite(time) ? n1(-((26 * time) % 12)) : '0'
    let out = ''
    widths.forEach((w, i) => {
      const d = `M${n1(ends[i])} ${y}H${n1(ends[i + 1])}`
      out += `<path d="${d}" fill="none" stroke="${COLOR.faint}" stroke-width="${FLOW + 3}"/>`
      out += `<path d="${d}" fill="none" stroke="${COLOR.soft}" stroke-width="${n1(FLOW * w)}" stroke-dasharray="8 4" stroke-dashoffset="${moving}"/>`
    })
    GENE.forEach((g, i) => {
      const hit = i ? two : one
      out +=
        `<circle cx="${n1(x + g)}" cy="${y}" r="9" fill="${COLOR.bg}" stroke="${COLOR.ink}" stroke-width="1.6"/>` +
        fade(hit, `<circle cx="${n1(x + g)}" cy="${y}" r="9.8" fill="${COLOR.pink}"/>`)
    })

    const { filaments, order } = cells[who]
    const kept = Math.round(FILAMENTS * last)
    out +=
      `<circle cx="${n1(x + CELL)}" cy="${y}" r="${RADIUS}" fill="${COLOR.bg}" stroke="${COLOR.dim}" stroke-width="1.4"/>` +
      line(order.slice(kept).map((i) => filaments[i]).join(''), COLOR.faint, 0.8) +
      line(order.slice(0, kept).map((i) => filaments[i]).join(''), COLOR.ink, 1.5) +
      `<circle cx="${n1(x + CELL)}" cy="${y}" r="7.5" fill="${COLOR.dim}"/>`
    const both = who === 2 ? one : 0
    return out + area(figure(x + PERSON, y), COLOR.soft) + fade(both, area(figure(x + PERSON, y), COLOR.pink))
  }

  function parents(time: number): string {
    const known = phase(time, PARENTS + 1, PARENTS + 1.6)
    const names: Bilingual[] = [{ en: 'Father', ko: '아버지' }, { en: 'Mother', ko: '어머니' }]
    return ROWS.slice(0, 2)
      .map(
        ({ x, y }, who) =>
          row(who, time) +
          label(x + 4, 16, names[who], { color: COLOR.ink }) +
          label(x + (GENE[0] + GENE[1]) / 2, y - 18, { en: 'Two genes', ko: '두 유전자' }, { anchor: 'middle' }) +
          label(x + 218, 16, { en: 'Cytoskeleton', ko: '세포골격' }, { anchor: 'end' }) +
          fade(known, label(x + 4, 108, { en: 'One variant, not autistic', ko: '변이 하나, 자폐 없음' }, { color: COLOR.ink }))
      )
      .join('')
  }

  function child(time: number): string {
    const seen = phase(time, CHILD, CHILD + 0.7)
    if (seen <= 0) return ''
    const { x, y } = ROWS[2]
    const met = phase(time, ARRIVE + 0.8, ARRIVE + 1.4)
    let out = row(2, time)
    // Each variant goes down from the parent to the same gene of the child.
    ;[0, 1].forEach((who) => {
      const from: [number, number] = [ROWS[who].x + GENE[who], 118]
      const to: [number, number] = [x + GENE[who], y - 13]
      const down = phase(time, PASS, PASS + 0.7)
      const along = phase(time, PASS + 0.6, ARRIVE)
      out += line(arrow(from, to, 6), COLOR.dim, 1.2, 'stroke-dasharray="3 4"')
      if (time > PASS && time < ARRIVE + 1) {
        out += `<circle cx="${n1(mix(from[0], to[0], along))}" cy="${n1(mix(mix(ROWS[who].y, from[1], down), y, along))}" r="9.8" fill="${COLOR.pink}"/>`
      }
    })
    out += label(x - 4, y + 5, { en: 'Autistic child', ko: '자폐인 자녀' }, { anchor: 'end', color: COLOR.ink })
    out += fade(met, label(x + (GENE[0] + GENE[1]) / 2, y + 47, { en: 'Two variants, one pathway', ko: '두 변이가 같은 경로에' }, { anchor: 'middle', color: COLOR.pink }))
    out += fade(
      phase(time, NAME, NAME + 0.6),
      label(364, y - 10, 'Oligogenic', { color: COLOR.ink, extra: 'font-weight="700"' }) +
        label(364, y + 9, { en: 'A few variants', ko: '몇 개의 변이가' }) +
        label(364, y + 26, { en: 'acting together', ko: '함께 작용' })
    )
    return fade(seen, out)
  }

  function proof(time: number): string {
    const seen = phase(time, PROOF, PROOF + 0.6)
    if (seen <= 0) return ''
    const grown = phase(time, PROOF + 0.4, PROOF + 1.4)
    const names: Bilingual[] = [{ en: 'Autistic people', ko: '자폐인' }, { en: 'People without autism', ko: '자폐가 없는 사람' }]
    return fade(
      seen,
      SHARES.map((share, i) => {
        const y = BAR.y[i]
        const width = share * BAR.perPercent * grown
        return (
          label(BAR.x - 8, y + 4, names[i], { anchor: 'end', color: i ? COLOR.soft : COLOR.ink }) +
          area(box(BAR.x, y - 6, width, 11), i ? COLOR.soft : COLOR.pink) +
          label(BAR.x + width + 7, y + 4, `${share.toFixed(1)}%`, { color: i ? COLOR.soft : COLOR.ink })
        )
      }).join('') + label(470, BAR.y[1] + 4, { en: 'European ancestry', ko: '유럽계 참여자' }, { anchor: 'end' })
    )
  }

  return {
    seconds: END,
    draw: (time) => parents(time) + child(time) + proof(time),
    caption(time) {
      if (time < PARENTS) return { en: 'Two genes in one pathway keep up the skeleton of a cell', ko: '같은 경로에서 세포의 뼈대(세포골격)를 유지하는 두 유전자' }
      if (time < CHILD) return { en: 'Incomplete penetrance: a variant, but no autism', ko: 'Incomplete penetrance: 변이가 있어도 자폐가 나타나지 않는 부모' }
      if (time < NAME) return { en: 'One variant from each parent, meeting in the same pathway', ko: '부모에게서 하나씩 와서 자녀의 같은 경로에 모이는 두 변이' }
      if (time < PROOF) return { en: 'Hypothesis: together, two weak variants are linked to autism', ko: '가설: 하나로는 약한 두 변이가 함께 있을 때 자폐와 관련됨' }
      return { en: 'People with both variants: a larger share in autism', ko: '두 변이가 함께 있는 사람의 비율은 자폐인에게서 더 높음' }
    },
  }
}
