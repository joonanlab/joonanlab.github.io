/**
 * Sex differences under a liability threshold, after Kim et al. (2024), Genome Medicine.
 *
 * Every person is drawn as a figure that fills with the variants linked to autism. A small
 * ball is one inherited variant. A bar is a new variant, which weighs as much as a full row
 * of balls. Both sexes draw from the same distributions. A person is autistic when the sum
 * passes the threshold, and the only assumption about sex is that the threshold is one row
 * higher in females. First, one male and one female receive the same balls, and the female
 * then receives more until she passes her threshold. Next come random people from the
 * simulated population, and last only its autistic people. The numbers in each picture match
 * the shares in the whole population. The thresholds and rates are chosen for the picture
 * and are not estimates from the paper.
 */
import {
  COLOR, dots, label, line, mean, mix, n1, phase, range, type Bilingual, type Random, type Scene,
} from './core'

const POPULATION = 24000
const INHERITED = 10
const NEW_RATE = 0.1
/** Balls in one row. A new variant weighs one row. */
const ROW = 4
/** Rows below the threshold: male, then female. */
const THRESHOLD = [3, 4]
/** Rows that fit in a figure. */
const ROWS = 6

/** Size of the large figure. Smaller figures scale all of it. */
const BALL = 28
const BODY = { w: ROW * BALL + 8, h: ROWS * BALL + 6, shoulder: 40, foot: 16 }
const HEAD = 21
const CENTRES = [115, 365]
const FLOOR = 236

/** The crowd, and the group of autistic people. */
const CROWD = { columns: 6, rows: 4, scale: 0.24, dx: 35, top: 85, dy: 60 }
const GROUP = { columns: 5, rows: 2, scale: 0.32, dx: 43, top: 116, dy: 118 }
/** Place in the crowd of the two people from the first part. */
const SLOT = [8, 9]

/** Start times in seconds. */
const POUR = 3.2
const EVERY = 0.22
const FALL = 0.45
const SAME = 14
const MORE = 10
const NEW = 11.1
const MANY = 14.6
const AUTISTIC = 19.4
const END = 24.2

interface Person {
  inherited: number
  added: boolean
  autistic: boolean
}
interface Place {
  x: number
  floor: number
  scale: number
}

const weight = (p: { inherited: number; added: boolean }) => p.inherited + (p.added ? ROW : 0)
const share = (list: Person[], test: (p: Person) => boolean) => list.filter(test).length / list.length

/** Poisson draw (Knuth). */
function poisson(rate: number, random: Random): number {
  const stop = Math.exp(-rate)
  let count = 0
  for (let p = random(); p > stop; p *= random()) count++
  return count
}

/** `size` people who look like the whole group they come from. `fixed` is one of them. */
function sample(group: Person[], size: number, random: Random, fixed: Person[] = []): Person[] {
  const fits = group.filter((p) => weight(p) <= ROWS * ROW)
  const goal = { autistic: share(group, (p) => p.autistic), added: share(group, (p) => p.added), inherited: mean(group.map((p) => p.inherited)) }
  let best: Person[] = []
  let least = Infinity
  for (let i = 0; i < 400; i++) {
    const drawn = [...range(size - fixed.length).map(() => fits[Math.floor(random() * fits.length)]), ...fixed]
    const miss =
      3 * Math.abs(share(drawn, (p) => p.autistic) - goal.autistic) +
      3 * Math.abs(share(drawn, (p) => p.added) - goal.added) +
      Math.abs(mean(drawn.map((p) => p.inherited)) - goal.inherited) / INHERITED
    if (miss < least) [best, least] = [drawn, miss]
  }
  return best
}

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

/** Height of the top of a row of balls above the floor. */
const level = (rows: number, scale: number) => (rows * BALL + 3) * scale

/** Head and body. */
function outline({ x, floor, scale }: Place, color: string): string {
  const [w, h, r, f] = [BODY.w, BODY.h, BODY.shoulder, BODY.foot].map((v) => v * scale)
  const body =
    `M${n1(x - w / 2)} ${n1(floor - f)}v${n1(-(h - f - r))}q0 ${n1(-r)} ${n1(r)} ${n1(-r)}h${n1(w - 2 * r)}` +
    `q${n1(r)} 0 ${n1(r)} ${n1(r)}v${n1(h - f - r)}q0 ${n1(f)} ${n1(-f)} ${n1(f)}h${n1(-(w - 2 * f))}q${n1(-f)} 0 ${n1(-f)} ${n1(-f)}z`
  return dots([[x, floor - h - (HEAD + 5) * scale]], HEAD * scale, color) + line(body, color, Math.max(0.8, 2 * scale))
}

/** Where the ball number `k` lies. A new variant fills a row on top of the full rows. */
function ball({ x, floor, scale }: Place, k: number, full: number): [number, number] {
  const row = Math.floor(k / ROW)
  const raised = row >= full ? 1 : 0
  return [x + ((k % ROW) - (ROW - 1) / 2) * BALL * scale, floor - level(row + raised + 0.5, scale)]
}

function bar({ x, floor, scale }: Place, row: number, lift = 0): string {
  const y = floor - level(row + 0.5, scale) - lift
  const half = ((ROW - 1) / 2) * BALL * scale
  return line(`M${n1(x - half)} ${n1(y)}h${n1(2 * half)}`, COLOR.ink, (BALL - 4) * scale)
}

/** One person with all variants in place. */
function person(p: Person, at: Place): string {
  const color = p.autistic ? COLOR.pink : COLOR.dim
  const full = p.added ? Math.floor(p.inherited / ROW) : ROWS
  return (
    outline(at, color) +
    dots(range(p.inherited).map((k) => ball(at, k, full)), (BALL / 2 - 2) * at.scale, color) +
    (p.added ? bar(at, full) : '')
  )
}

const place = (grid: typeof CROWD, sex: number, i: number): Place => ({
  x: CENTRES[sex] + ((i % grid.columns) - (grid.columns - 1) / 2) * grid.dx,
  floor: grid.top + Math.floor(i / grid.columns) * grid.dy,
  scale: grid.scale,
})

/** The threshold across `reach` units on both sides of the centre. */
const threshold = (sex: number, floor: number, scale: number, reach: number) => {
  const d = `M${n1(CENTRES[sex] - reach)} ${n1(floor - level(THRESHOLD[sex], scale) - 0.5 * scale)}h${n1(2 * reach)}`
  return line(d, COLOR.bg, 2 + 2 * scale) + line(d, COLOR.ink, 1 + 0.8 * scale, 'stroke-dasharray="4 3.5"')
}

const NAMES: Bilingual[] = [{ en: 'Male', ko: '남성' }, { en: 'Female', ko: '여성' }]
const NAMES_AUTISTIC: Bilingual[] = [{ en: 'Autistic male', ko: '자폐인 남성' }, { en: 'Autistic female', ko: '자폐인 여성' }]
const PLURAL: Bilingual[] = [{ en: 'Males', ko: '남성' }, { en: 'Females', ko: '여성' }]
const PLURAL_AUTISTIC: Bilingual[] = [{ en: 'Autistic males', ko: '자폐인 남성' }, { en: 'Autistic females', ko: '자폐인 여성' }]
const HEIGHTS: Bilingual[] = [{ en: 'Lower threshold', ko: '낮은 문턱' }, { en: 'Higher threshold', ko: '높은 문턱' }]

export function create(random: Random): Scene {
  const people = [0, 1].map((sex) =>
    range(POPULATION / 2).map((): Person => {
      const p = { inherited: poisson(INHERITED, random), added: random() < NEW_RATE }
      return { ...p, autistic: weight(p) > THRESHOLD[sex] * ROW }
    })
  )
  /** The two people of the first part, as they are at its end. */
  const pair: Person[] = [
    { inherited: SAME, added: false, autistic: true },
    { inherited: THRESHOLD[1] * ROW, added: true, autistic: true },
  ]
  const headings = (names: Bilingual[], color: string) =>
    names.map((n, sex) => label(CENTRES[sex], 20, n, { anchor: 'middle', color })).join('')

  // The crowd, without the pair, which moves to its place.
  const crowds = people.map((group, sex) => {
    const drawn = sample(group, CROWD.columns * CROWD.rows, random, [pair[sex]]).slice(0, -1)
    drawn.splice(SLOT[sex], 0, pair[sex])
    return drawn
  })
  const members = (autistic: boolean) =>
    crowds
      .map((group, sex) =>
        group.map((p, i) => (i !== SLOT[sex] && p.autistic === autistic ? person(p, place(CROWD, sex, i)) : '')).join('')
      )
      .join('')
  const rest = [members(true), members(false)]
  const crowdLines = [0, 1]
    .map((sex) => range(CROWD.rows).map((r) => threshold(sex, CROWD.top + r * CROWD.dy, CROWD.scale, 105)).join(''))
    .join('')

  // Autistic people only. Those with a new variant stand first.
  const groups = people.map((group) =>
    sample(group.filter((p) => p.autistic), GROUP.columns * GROUP.rows, random).sort((a, b) => Number(b.added) - Number(a.added))
  )
  const group =
    headings(PLURAL_AUTISTIC, COLOR.pink) +
    groups.map((g, sex) => g.map((p, i) => person(p, place(GROUP, sex, i))).join('')).join('') +
    [0, 1].map((sex) => range(GROUP.rows).map((r) => threshold(sex, GROUP.top + r * GROUP.dy, GROUP.scale, 108)).join('')).join('')
  const counts = groups.map((g) => Math.min(GROUP.columns, g.filter((p) => p.added).length))

  const landed = (k: number) => POUR + k * EVERY + FALL
  /** When each of the pair passes the threshold. */
  const passed = [landed(THRESHOLD[0] * ROW), NEW + FALL]

  function pairOf(time: number): string {
    const away = phase(time, MANY, MANY + 1.2)
    const gone = 1 - phase(time, MANY, MANY + 0.5)
    return [0, 1]
      .map((sex) => {
        const goal = place(CROWD, sex, SLOT[sex])
        const at = {
          x: mix(CENTRES[sex], goal.x, away),
          floor: mix(FLOOR, goal.floor, away),
          scale: mix(1, goal.scale, away),
        }
        const tint = phase(time, passed[sex], passed[sex] + 0.35)
        const balls: Array<[number, number]> = []
        for (let k = 0; k < pair[sex].inherited; k++) {
          const start = k < SAME ? POUR + k * EVERY : MORE + (k - SAME) * 0.4
          if (time < start) break
          const [x, y] = ball(at, k, ROWS)
          const t = Math.min(1, (time - start) / FALL)
          balls.push([x, y - (1 - t * t) * (y - (at.floor - level(ROWS - 0.6, at.scale)))])
        }
        const t = Math.min(1, (time - NEW) / FALL)
        const lift = (1 - t * t) * (ROWS - 1 - THRESHOLD[1]) * BALL
        const inside = (color: string) => outline(at, color) + dots(balls, (BALL / 2 - 2) * at.scale, color)
        const side = sex ? -1 : 1
        const y = FLOOR - level(THRESHOLD[sex], 1)
        return (
          (tint < 1 ? inside(COLOR.dim) : '') +
          fade(tint, inside(COLOR.pink)) +
          (pair[sex].added && time >= NEW ? bar(at, THRESHOLD[1], lift) : '') +
          fade(
            gone,
            threshold(sex, FLOOR, 1, BODY.w / 2 + 12) +
              label(CENTRES[sex] + side * (BODY.w / 2 + 18), y + 4, HEIGHTS[sex], { anchor: sex ? 'end' : 'start', color: COLOR.ink }) +
              fade(1 - tint, label(CENTRES[sex], FLOOR + 20, NAMES[sex], { anchor: 'middle', color: COLOR.ink })) +
              fade(tint, label(CENTRES[sex], FLOOR + 20, NAMES_AUTISTIC[sex], { anchor: 'middle', color: COLOR.pink }))
          )
        )
      })
      .join('')
  }

  function crowd(time: number): string {
    const shown = phase(time, MANY + 0.7, MANY + 1.6)
    // People below the threshold leave first.
    const others = shown * (1 - phase(time, AUTISTIC, AUTISTIC + 0.6))
    return (
      fade(shown, headings(PLURAL, COLOR.ink) + rest[0]) + fade(others, rest[1]) + pairOf(time) + fade(shown, crowdLines)
    )
  }

  function autistic(time: number): string {
    const marked = phase(time, AUTISTIC + 1.8, AUTISTIC + 2.4)
    const y = GROUP.top + 7
    return (
      group +
      counts
        .map((n, sex) => {
          if (!n) return ''
          const left = place(GROUP, sex, 0).x - 19
          const width = (n - 1) * GROUP.dx + 38
          return fade(
            marked,
            line(`M${n1(left)} ${y}v4h${n1(width * marked)}v-4`, COLOR.ink, 1.4) +
              label(left, y + 19, { en: 'With a new variant', ko: '새 변이가 있는 사람' }, { color: COLOR.ink })
          )
        })
        .join('')
    )
  }

  function legend(time: number): string {
    const y = 287
    return (
      dots([[20, y - 4]], 5, COLOR.dim) +
      label(31, y, { en: 'Inherited variant', ko: '물려받은 변이' }) +
      fade(
        phase(time, NEW - 0.3, NEW + 0.2),
        line(`M150 ${y - 4}h16`, COLOR.ink, 9) + label(178, y, { en: 'New variant, large effect', ko: '새로 생긴 변이 (영향이 큼)' })
      ) +
      fade(phase(time, passed[0], passed[0] + 0.4), dots([[362, y - 4]], 5, COLOR.pink) + label(373, y, { en: 'Autistic', ko: '자폐인' }))
    )
  }

  return {
    seconds: END,
    draw(time) {
      const change = phase(time, AUTISTIC + 0.6, AUTISTIC + 1.6)
      return fade(1 - 2 * change, crowd(time)) + fade(2 * change - 1, autistic(time)) + legend(time)
    },
    caption(time) {
      if (time < POUR) return { en: 'Hypothesis: the threshold for autism is higher in females', ko: '가설: 자폐가 나타나는 문턱은 여성이 더 높습니다' }
      if (time < passed[0]) return { en: 'Each ball is one genetic variant linked to autism', ko: '구슬 하나는 자폐와 관련된 유전변이 하나입니다' }
      if (time < MORE) return { en: 'Same number of variants: only the male passes the threshold', ko: '변이의 수가 같아도 남성만 문턱을 넘습니다' }
      if (time < MANY) return { en: 'The female passes only when more variants are added', ko: '여성은 변이가 더 쌓여야 문턱을 넘습니다' }
      if (time < AUTISTIC) return { en: 'In a crowd: more autistic males than autistic females', ko: '여러 사람을 모아 보면 자폐인은 남성이 더 많습니다' }
      return { en: 'Autistic people only: new variants more common in females', ko: '자폐인만 모아 보면 새 변이는 여성에게 더 많습니다' }
    },
  }
}
