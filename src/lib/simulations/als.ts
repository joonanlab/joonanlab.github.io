/**
 * Rare damaging variants in sporadic ALS, after Kwon et al. (2026), Genome Medicine.
 *
 * Protein-coding DNA of one person after another runs through a reader. Each rare damaging
 * variant falls on its gene: variants of patients pile up above the line, those of controls
 * below it. The study had 1,141 patients and 19,850 controls, so both are drawn as people out
 * of 1,000. SOD1 and TBK1 have the patient counts of the paper (9 and 8). Their control counts
 * (7 and 6) are worked out from the published odds ratios of 22.19 and 22.89. The nine
 * other genes are simulated with the same rate in both groups. Every gene gets a two-sided
 * Fisher's exact test, and those below the Bonferroni threshold for 15,404 genes are marked.
 *
 * Then the 16 different variants in SOD1 and TBK1 are looked up in European data: 3 and 2 are
 * found there and 11 are not. The paper gives only these numbers, so which tile is found, its
 * letter and its order are drawn at random and say nothing about real variants or people.
 */
import {
  COLOR, area, box, clamp, label, line, mix, n1, phase, range, shuffle, type Bilingual, type Random, type Scene,
} from './core'

const PATIENTS = 1141
const CONTROLS = 19850
const TESTED = 15404
const OUT_OF = 1000
const LETTERS = 'ACGT'

/** The two genes: carriers in each group, different variants, and how many are in European data. */
const FOUND = [
  { name: 'TBK1', slot: 3, cases: 8, controls: 6, variants: 8, shared: 2 },
  { name: 'SOD1', slot: 7, cases: 9, controls: 7, variants: 8, shared: 3 },
]
const SLOTS = 11

const READER = { y: 48, middle: 240, step: 18, count: 25, speed: 4.2 }
const STREET = { left: 74, step: 36, up: 170, down: 187, tile: 15, pitch: 16 }
const TABLE = { rows: [116, 206], text: 14, bars: 74, unit: 8, tile: 26, pitch: 30, shared: 220, only: 350 }

/** Start times in seconds. */
const READ = [0.6, 9]
const READING = [7.6, 4.4]
const FALL = 0.7
const MARK = 14.2
const TURN = 16.6
const VARIANTS = 17.4
const EUROPE = 19.6
const CHECK = 20.6
const END = 25

/** Two-sided Fisher's exact test. */
function fisher(cases: number, controls: number): number {
  const carriers = cases + controls
  // Chance of k cases among the carriers, up to a constant.
  const weights = [1]
  for (let k = 0; k < carriers; k++) weights.push((weights[k] * ((PATIENTS - k) * (carriers - k))) / ((k + 1) * (CONTROLS - carriers + k + 1)))
  const sum = weights.reduce((a, b) => a + b, 0)
  return weights.filter((w) => w <= weights[cases] * (1 + 1e-7)).reduce((a, b) => a + b, 0) / sum
}

/** Number of rare events (Knuth's Poisson draw). */
function count(expected: number, random: Random): number {
  const limit = Math.exp(-expected)
  let k = 0
  for (let p = random(); p > limit; p *= random()) k++
  return k
}

export function create(random: Random): Scene {
  const letter = () => LETTERS[Math.floor(4 * random())]

  const genes = range(SLOTS).map((slot) => {
    const found = FOUND.find((gene) => gene.slot === slot)
    let [cases, controls] = found ? [found.cases, found.controls] : [0, 0]
    while (!found) {
      const rate = mix(2, 5, random()) / OUT_OF
      cases = count(rate * PATIENTS, random)
      controls = count(rate * CONTROLS, random)
      if (cases > 1 && cases < 8) break
    }
    return {
      name: found?.name,
      people: [(cases / PATIENTS) * OUT_OF, (controls / CONTROLS) * OUT_OF],
      passes: fisher(cases, controls) * TESTED < 0.05,
    }
  })

  // When each variant leaves the reader. Reading starts slowly and gets faster.
  const falls = [0, 1].flatMap((group) => {
    const tiles = shuffle(
      genes.flatMap((gene, slot) => range(Math.round(gene.people[group])).map(() => slot)),
      random
    )
    const height = range(SLOTS).fill(0)
    return tiles.map((slot, i) => {
      const person = (i + 0.35 + 0.3 * random()) / tiles.length
      return { group, slot, level: height[slot]++, letter: letter(), start: READ[group] + READING[group] * Math.pow(person, 0.62) }
    })
  })

  const strip = range(400).map(letter)
  const variants = FOUND.map((gene) => {
    const shared = shuffle(range(gene.variants), random).slice(0, gene.shared)
    return range(gene.variants).map((i) => ({ letter: letter(), shared: shared.includes(i), rank: shared.includes(i) ? shared.filter((j) => j < i).length : i - shared.filter((j) => j < i).length }))
  })

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

  /** A tile with one DNA letter, its middle at x, y. */
  function tile(x: number, y: number, size: number, text: string, color: string, solid = 0.24): string {
    return (
      area(box(x - size / 2, y - size / 2, size, size), color, `fill-opacity="${solid}"`) +
      label(x, y + 0.27 * size, text, { anchor: 'middle', color, extra: `style="font-size:${n1(0.76 * size)}px"` })
    )
  }

  const person = (x: number, y: number, color: string) =>
    `<g transform="translate(${n1(x)} ${n1(y)})" fill="${color}"><circle cy="-4.5" r="3.6"/><path d="M-6.5 7a6.5 6.5 0 0 1 13 0z"/></g>`

  const slotX = (slot: number) => STREET.left + STREET.step * (slot + 0.5)

  /** The reader and the stream of letters. */
  function reader(time: number): string {
    const shown = phase(time, 0, 0.4) * (1 - phase(time, MARK - 0.7, MARK - 0.2))
    if (shown <= 0) return ''
    const group = time < READ[1] - 0.4 ? 0 : 1
    const u = clamp((time - READ[group]) / READING[group])
    const people = Math.round(OUT_OF * Math.pow(u, 1 / 0.62))
    const moved = READER.speed * (time + 3 * Math.pow(u, 2))
    const first = Math.floor(moved)
    let letters = ''
    range(READER.count + 2).forEach((i) => {
      const x = READER.middle + READER.step * (i - (READER.count + 1) / 2 - (moved - first))
      const edge = clamp((226 - Math.abs(x - READER.middle)) / 40)
      if (edge <= 0) return
      letters += label(x, READER.y + 6, strip[(first + i) % strip.length], { anchor: 'middle', color: COLOR.soft, extra: `style="font-size:16px" opacity="${edge.toFixed(2)}"` })
    })
    const names: Bilingual[] = [
      { en: 'Reading ALS patients', ko: 'ALS 환자의 유전자 읽기' },
      { en: 'Reading East Asian controls', ko: '동아시아 대조군의 유전자 읽기' },
    ]
    const n = people.toLocaleString('en-US')
    return fade(
      shown,
      person(21, 17, group ? COLOR.soft : COLOR.pink) +
        label(35, 22, names[group], { color: COLOR.ink }) +
        label(466, 22, { en: `${n} of 1,000`, ko: `1,000명 중 ${n}명` }, { anchor: 'end' }) +
        letters +
        area(box(READER.middle - 11, READER.y - 13, 22, 26), 'none', `stroke="${COLOR.ink}" stroke-width="1.4"`)
    )
  }

  /** Genes in a row, with the variants of patients above and those of controls below. */
  function street(time: number): string {
    const shown = phase(time, 0.1, 0.6) * (1 - phase(time, TURN - 0.1, TURN + 0.5))
    if (shown <= 0) return ''
    const marked = phase(time, MARK, MARK + 0.6)
    const middle = (STREET.up + STREET.down) / 2
    let back = ''
    let front = ''
    genes.forEach(({ name }, slot) => {
      back += area(box(slotX(slot) - 15, name ? middle - 8 : middle - 3, 30, name ? 16 : 6), name ? COLOR.bg : COLOR.faint)
    })
    falls.forEach(({ group, slot, level, letter: text, start }) => {
      if (time < start) return
      const color = group ? COLOR.soft : COLOR.pink
      const down = phase(time, start, start + FALL)
      const x = slotX(slot) + (level % 2 ? 0.5 : -0.5) * STREET.pitch
      const row = (Math.floor(level / 2) + 0.5) * STREET.pitch
      const y = group ? STREET.down + row : STREET.up - row
      const drawn = tile(mix(READER.middle, x, down), mix(READER.y + 24, y, down * down), STREET.tile, text, color)
      if (genes[slot].passes) front += drawn
      else back += drawn
    })
    genes.forEach(({ name, passes }, slot) => {
      if (!name) return
      const x = slotX(slot)
      front += label(x, middle + 4.5, name, { anchor: 'middle', color: COLOR.ink })
      if (passes)
        front += fade(
          marked,
          area(box(x - 26, STREET.up - 90, 52, 152), 'none', `stroke="${COLOR.pink}" stroke-width="1.4" rx="4"`) +
            label(x, STREET.up - 73, { en: `${Math.round(genes[slot].people[0])}`, ko: `${Math.round(genes[slot].people[0])}명` }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:16px"' }) +
            label(x, STREET.down + 22, { en: '< 1', ko: '1명' }, { anchor: 'middle', color: COLOR.ink }) +
            label(x, STREET.down + 36, { en: '', ko: '미만' }, { anchor: 'middle', color: COLOR.ink })
        )
    })
    return fade(
      shown,
      label(14, STREET.up - 24, { en: 'Patients', ko: 'ALS 환자' }, { color: COLOR.pink }) +
        label(14, STREET.up - 8, { en: 'of 1,000', ko: '1,000명' }) +
        label(14, STREET.down + 16, { en: 'Controls', ko: '대조군' }, { color: COLOR.ink }) +
        label(14, STREET.down + 32, { en: 'of 1,000', ko: '1,000명' }) +
        fade(1 - 0.72 * marked, back) +
        front +
          fade(
          1 - marked,
          label(14, 270, { en: 'Tile: a person with a rare damaging variant in that gene', ko: '타일 하나: 그 유전자에 해로운 rare variant가 있는 사람' }) +
            label(14, 288, { en: 'Genes without a name are simulated examples.', ko: '이름이 없는 유전자는 모의로 만든 예시' })
        ) +
        fade(marked, label(240, 288, { en: 'Compared: 1,141 patients and 19,850 controls', ko: '비교한 사람: 환자 1,141명, 대조군 19,850명' }, { anchor: 'middle' })) +
        fade(marked, label(240, 40, { en: 'Only these two pass the strict threshold', ko: '엄격한 통계 기준을 넘은 두 유전자' }, { anchor: 'middle', color: COLOR.ink }) + label(240, 57, { en: 'among about 15,000 genes', ko: '(유전자 약 1만 5천 개 중)' }, { anchor: 'middle' }))
    )
  }

  /** The two genes: people with a variant, and their variants looked up in European data. */
  function table(time: number): string {
    const shown = phase(time, TURN + 0.2, TURN + 0.8)
    if (shown <= 0) return ''
    const europe = phase(time, EUROPE, EUROPE + 0.6)
    const done = phase(time, CHECK + 2.7, CHECK + 3.2)
    let out = fade(
      europe,
      area(box(TABLE.shared - 24, 62, 108, 192), COLOR.faint, `fill-opacity="0.45" stroke="${COLOR.dim}" stroke-width="1"`) +
        label(TABLE.shared - 24, 28, { en: 'In European', ko: '유럽 자료에도' }, { color: COLOR.ink }) +
        fade(1 - done, label(TABLE.shared - 24, 46, { en: 'data?', ko: '있을까?' }, { color: COLOR.ink })) +
        fade(done, label(TABLE.shared - 24, 46, { en: 'data: 5', ko: '있음: 5개' }, { color: COLOR.ink }))
    )
    out +=
      label(TABLE.text, 28, { en: 'Two genes stand out', ko: '통계 기준을 넘은 두 유전자' }, { color: COLOR.ink }) +
      label(TABLE.text, 46, { en: 'with a variant, per 1,000', ko: '1,000명 중 변이가 있는 사람' }) +
      fade(1 - europe, label(TABLE.only - 18, 28, { en: 'Variants found', ko: '환자에게서 찾은' }, { color: COLOR.pink }) + label(TABLE.only - 18, 46, { en: 'in patients: 16', ko: '변이 16개' }, { color: COLOR.pink })) +
      fade(done, label(TABLE.only - 18, 28, { en: 'Not in European', ko: '유럽 자료에' }, { color: COLOR.pink }) + label(TABLE.only - 18, 46, { en: 'data: 11', ko: '없음: 11개' }, { color: COLOR.pink }))
    const order = [1, 0] // SOD1 first
    order.forEach((g, row) => {
      const y = TABLE.rows[row]
      const { name, slot } = FOUND[g]
      const [cases, controls] = genes[slot].people
      const bar = (at: number, value: number, color: string, text: Bilingual) =>
        area(box(TABLE.bars, at - 9, value * TABLE.unit, 10), color) + label(TABLE.bars + value * TABLE.unit + 5, at, text, { color })
      out +=
        label(TABLE.text, y - 22, name, { color: COLOR.ink, extra: 'style="font-size:18px"' }) +
        label(TABLE.text, y + 4, { en: 'Patients', ko: 'ALS 환자' }, { color: COLOR.pink }) +
        bar(y + 4, cases, COLOR.pink, { en: `${Math.round(cases)}`, ko: `${Math.round(cases)}명` }) +
        label(TABLE.text, y + 26, { en: 'Controls', ko: '대조군' }) +
        bar(y + 26, controls, COLOR.soft, { en: 'under 1', ko: '1명 미만' })
      variants[g].forEach((variant, i) => {
        const seen = phase(time, VARIANTS + 0.08 * (i + 8 * row), VARIANTS + 0.4 + 0.08 * (i + 8 * row))
        if (seen <= 0) return
        const looked = CHECK + 0.15 * (i + 8 * row)
        const at = phase(time, looked, looked + 0.55)
        const from = [TABLE.only + TABLE.pitch * (i % 4), y - 15 + TABLE.pitch * Math.floor(i / 4)]
        const columns = variant.shared ? 2 : 3
        const left = variant.shared ? TABLE.shared : TABLE.only
        const to = [left + TABLE.pitch * (variant.rank % columns), y - 15 + TABLE.pitch * Math.floor(variant.rank / columns)]
        const color = variant.shared && at > 0.5 ? COLOR.ink : COLOR.pink
        out += fade(seen, tile(mix(from[0], to[0], at), mix(from[1], to[1], at), TABLE.tile, variant.letter, color))
      })
    })
    return fade(shown, out + line('M14 161H178', COLOR.faint) + label(14, 288, { en: 'Tile: a variant. Its letter and order are made up.', ko: '타일 하나: 변이 하나(글자와 순서는 임의)' }))
  }

  return {
    seconds: END,
    draw: (time) => street(time) + reader(time) + table(time),
    caption(time) {
      if (time < READ[1] - 0.4) return { en: 'Rare damaging variants in the genes of ALS patients', ko: 'ALS 환자의 유전자에서 찾은 해로운 rare variant' }
      if (time < MARK) return { en: 'The same search in people of East Asian ancestry', ko: '동아시아 대조군의 유전자에서 찾은 해로운 rare variant' }
      if (time < TURN) return { en: 'SOD1 and TBK1: far more variants in ALS patients', ko: 'ALS 환자에게 유난히 많은 SOD1과 TBK1의 변이' }
      if (time < CHECK + 2.7) return { en: 'The Korean variants looked up in European data', ko: '한국인 환자의 변이를 유럽 자료와 맞대어 본 결과' }
      return { en: 'Same two genes, but 11 of 16 variants not in European data', ko: '같은 두 유전자, 변이 16개 중 11개는 유럽 자료에 없음' }
    },
  }
}
