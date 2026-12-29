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
 *
 * The end is about what this means. The genes behind sporadic ALS differ between populations
 * (pooled mutation frequencies of Zou et al. 2017, reference 14 of the paper): C9orf72 is the
 * most common one in Europe and SOD1 in Asia. A made-up next patient has a variant that the
 * European data lack and that is on the list once the Korean variants are added.
 */
import {
  COLOR, area, box, clamp, label, line, mix, n1, phase, phaseInOut, phaseOut, placeMotif, range, shuffle,
  type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_PERSON_BUST } from './motifs/common'

const DEFS = MOTIF_PERSON_BUST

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

/** Sporadic ALS patients with a mutation in each gene, per 1,000 (Zou et al. 2017), and the rank in Asia. */
const COMMON = [
  { name: 'C9orf72', europe: 51, asia: 3, rank: 2 },
  { name: 'SOD1', europe: 12, asia: 15, rank: 0 },
  { name: 'TARDBP', europe: 8, asia: 2, rank: 3 },
  { name: 'FUS', europe: 3, asia: 9, rank: 1 },
]

const READER = { y: 48, middle: 240, step: 18, count: 25, speed: 4.2 }
const STREET = { left: 74, step: 36, up: 170, down: 187, tile: 15, pitch: 16 }
const TABLE = { rows: [116, 206], text: 14, bars: 74, unit: 8, tile: 26, pitch: 30, shared: 220, only: 350, top: 62, bottom: 258 }
const MAKEUP = { bars: 76, unit: 1.2, europe: 93, asia: 199, row: 18 }
const NEXT = { x: 448, y: 283, tile: 22 }

/** Start times in seconds (tightened pacing from 36s to 28.6s). */
const READ = [0.4, 5.2]
const READING = [4.4, 2.8]
const FALL = 0.55
const MARK = 8.8
const TURN = 10.8
const VARIANTS = 11.5
const EUROPE = 13
const CHECK = 13.7
const DIFFER = 17.8
const PATIENT = 22
const WIDEN = 24.6
const END = 28.6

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
  // The variant of the next patient: at the end of a row of tiles, with a letter no other tile has.
  const next = { rank: random() < 0.5 ? 2 : 4, letter: letter() }
  const others = [...LETTERS].filter((text) => text !== next.letter)
  const variants = FOUND.map((gene) => {
    const shared = shuffle(range(gene.variants), random).slice(0, gene.shared)
    return range(gene.variants).map((i) => {
      const before = shared.filter((j) => j < i).length
      const found = shared.includes(i)
      const rank = found ? before : i - before
      const same = gene.name === 'SOD1' && !found && rank === next.rank
      return { letter: same ? next.letter : others[Math.floor(3 * random())], shared: found, rank }
    })
  })

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

  /** A tile with one DNA letter, its middle at x, y. */
  function tile(x: number, y: number, size: number, text: string, color: string, solid = 0.24, showLetter = 1): string {
    return (
      area(box(x - size / 2, y - size / 2, size, size), color, `fill-opacity="${solid}"`) +
      fade(showLetter, label(x, y + 0.27 * size, text, { anchor: 'middle', color, extra: `style="font-size:${n1(0.76 * size)}px"` }))
    )
  }

  const person = (x: number, y: number, color: string) =>
    placeMotif('m-person-bust', x, y, 0.076, { color })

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
        label(35, 22, names[group], { color: COLOR.ink, role: 'head' }) +
        label(466, 22, { en: `${n} of 1,000`, ko: `1,000명 중 ${n}명` }, { anchor: 'end', role: 'meta' }) +
        letters +
        area(box(READER.middle - 11, READER.y - 13, 22, 26), 'none', `stroke="${COLOR.ink}" stroke-width="1.4"`)
    )
  }

  /** Genes in a row, with the variants of patients above and those of controls below. */
  function street(time: number): string {
    const shown = phaseOut(time, 0.1, 0.6) * (1 - phaseInOut(time, TURN - 0.1, TURN + 0.5))
    if (shown <= 0) return ''
    const marked = phaseOut(time, MARK, MARK + 0.6)
    const middle = (STREET.up + STREET.down) / 2
    let back = ''
    let front = ''
    genes.forEach(({ name }, slot) => {
      back += area(box(slotX(slot) - 15, name ? middle - 8 : middle - 3, 30, name ? 16 : 6), name ? COLOR.bg : COLOR.faint)
    })
    falls.forEach(({ group, slot, level, letter: text, start }) => {
      if (time < start) return
      const color = group ? COLOR.soft : COLOR.pink
      const down = phaseOut(time, start, start + FALL)
      const x = slotX(slot) + (level % 2 ? 0.5 : -0.5) * STREET.pitch
      const row = (Math.floor(level / 2) + 0.5) * STREET.pitch
      const y = group ? STREET.down + row : STREET.up - row
      // Show the letter only after landing so in-flight tiles never collide over text.
      const drawn = tile(mix(READER.middle, x, down), mix(READER.y + 24, y, down * down), STREET.tile, text, color, 0.24, phase(down, 0.85, 1))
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
          Math.max(0, 1 - marked * 2.2),
          label(14, 270, { en: 'Tile: a person with a rare damaging variant in that gene', ko: '타일 하나: 그 유전자에 해로운 rare variant가 있는 사람' }, { role: 'meta' }) +
            label(14, 288, { en: 'Genes without a name are simulated examples.', ko: '이름이 없는 유전자는 모의로 만든 예시' }, { role: 'meta' })
        ) +
        fade(Math.max(0, (marked - 0.5) * 2.2), label(240, 288, { en: 'Compared: 1,141 patients and 19,850 controls', ko: '비교한 사람: 환자 1,141명, 대조군 19,850명' }, { anchor: 'middle', role: 'meta' })) +
        fade(marked, label(240, 40, { en: 'Only these two pass the strict threshold', ko: '엄격한 통계 기준을 넘은 두 유전자' }, { anchor: 'middle', color: COLOR.ink }) + label(240, 57, { en: 'among about 15,000 genes', ko: '(유전자 약 1만 5천 개 중)' }, { anchor: 'middle' }))
    )
  }

  /** The two genes: people with a variant, and their variants looked up in European data. */
  function table(time: number): string {
    const shown = phaseInOut(time, TURN + 0.15, TURN + 0.75)
    if (shown <= 0) return ''
    const europe = phaseOut(time, EUROPE, EUROPE + 0.55)
    const done = phaseOut(time, CHECK + 2.3, CHECK + 2.8)
    const meaning = phaseInOut(time, DIFFER, DIFFER + 0.6)
    const wide = phaseInOut(time, WIDEN, WIDEN + 0.9)
    const askOp = Math.max(0, 1 - done * 2.2)
    const ansOp = Math.max(0, (done - 0.5) * 2.2)
    let out = fade(
      europe,
      `<rect x="${TABLE.shared - 24}" y="${TABLE.top}" width="${n1(mix(108, 270, wide))}" height="${TABLE.bottom - TABLE.top}" rx="4" fill="${COLOR.faint}" fill-opacity="0.32" stroke="${COLOR.dim}" stroke-width="1"/>` +
        label(TABLE.shared - 24, 28, { en: 'In European', ko: '유럽 자료에도' }, { color: COLOR.ink, role: 'head' }) +
        fade(askOp, label(TABLE.shared - 24, 46, { en: 'data?', ko: '있을까?' }, { color: COLOR.ink })) +
        fade(ansOp, label(TABLE.shared - 24, 46, { en: 'data: 5', ko: '있음: 5개' }, { color: COLOR.ink }))
    )
    let left =
      line('M14 161H178', COLOR.faint) +
      label(14, 288, { en: 'Tile: a variant. Its letter and order are made up.', ko: '타일 하나: 변이 하나(글자와 순서는 임의)' }, { role: 'meta' }) +
      label(TABLE.text, 28, { en: 'Two genes stand out', ko: '통계 기준을 넘은 두 유전자' }, { color: COLOR.ink, role: 'head' }) +
      label(TABLE.text, 46, { en: 'with a variant, per 1,000', ko: '1,000명 중 변이가 있는 사람' }, { role: 'meta' })
    out +=
      fade(1 - europe, label(TABLE.only - 18, 28, { en: 'Variants found', ko: '환자에게서 찾은' }, { color: COLOR.pink, role: 'head' }) + label(TABLE.only - 18, 46, { en: 'in patients: 16', ko: '변이 16개' }, { color: COLOR.pink })) +
      fade(ansOp, label(TABLE.only - 18, 28, { en: 'Not in European', ko: '유럽 자료에' }, { color: COLOR.pink, role: 'head' }) + label(TABLE.only - 18, 46, { en: 'data: 11', ko: '없음: 11개' }, { color: COLOR.pink }))
    const order = [1, 0] // SOD1 first
    order.forEach((g, row) => {
      const y = TABLE.rows[row]
      const { name, slot } = FOUND[g]
      const [cases, controls] = genes[slot].people
      const bar = (at: number, value: number, color: string, text: Bilingual) =>
        area(box(TABLE.bars, at - 9, value * TABLE.unit, 10), color) + label(TABLE.bars + value * TABLE.unit + 5, at, text, { color })
      out += fade(meaning, label(TABLE.shared - 13, y - 33, name, { color: COLOR.ink, role: 'head' }))
      left +=
        label(TABLE.text, y - 22, name, { color: COLOR.ink, extra: 'style="font-size:18px"' }) +
        label(TABLE.text, y + 4, { en: 'Patients', ko: 'ALS 환자' }, { color: COLOR.pink }) +
        bar(y + 4, cases, COLOR.pink, { en: `${Math.round(cases)}`, ko: `${Math.round(cases)}명` }) +
        label(TABLE.text, y + 26, { en: 'Controls', ko: '대조군' }) +
        bar(y + 26, controls, COLOR.soft, { en: 'under 1', ko: '1명 미만' })
      variants[g].forEach((variant, i) => {
        const seen = phaseOut(time, VARIANTS + 0.06 * (i + 8 * row), VARIANTS + 0.35 + 0.06 * (i + 8 * row))
        if (seen <= 0) return
        const looked = CHECK + 0.12 * (i + 8 * row)
        const at = phaseInOut(time, looked, looked + 0.48)
        const from = [TABLE.only + TABLE.pitch * (i % 4), y - 15 + TABLE.pitch * Math.floor(i / 4)]
        const columns = variant.shared ? 2 : 3
        const leftX = variant.shared ? TABLE.shared : TABLE.only
        const to = [leftX + TABLE.pitch * (variant.rank % columns), y - 15 + TABLE.pitch * Math.floor(variant.rank / columns)]
        const color = variant.shared && at > 0.5 ? COLOR.ink : COLOR.pink
        const moving = at > 0.06 && at < 0.94
        out += fade(seen, tile(mix(from[0], to[0], at), mix(from[1], to[1], at), TABLE.tile, variant.letter, color, 0.24, moving ? 0 : 1))
      })
    })
    return fade(shown, out + fade(1 - meaning, left) + makeup(time) + patient(time))
  }

  /** The genes behind sporadic ALS in Europe and in Asia, most common first. */
  function makeup(time: number): string {
    const shown = phaseOut(time, DIFFER + 0.35, DIFFER + 0.85)
    if (shown <= 0) return ''
    const sorted = phaseInOut(time, DIFFER + 2.3, DIFFER + 3.2)
    let out =
      label(TABLE.text, 28, { en: 'The top gene differs', ko: '가장 흔한 유전자가 다름' }, { color: COLOR.ink, role: 'head' }) +
      label(TABLE.text, 46, { en: 'per 1,000 sporadic ALS', ko: '산발성 ALS 환자 1,000명당' }, { role: 'meta' }) +
      label(TABLE.text, MAKEUP.europe - 19, { en: 'Europe', ko: '유럽' }, { color: COLOR.ink, role: 'head' }) +
      label(TABLE.text, MAKEUP.asia - 19, { en: 'Asia', ko: '아시아' }, { color: COLOR.ink, role: 'head' }) +
      line('M14 161H178', COLOR.faint) +
      label(TABLE.text, 288, { en: 'Source: Zou et al. 2017', ko: '출처: Zou et al. 2017' }, { role: 'meta' })
    const sortLabelOp = 1 - 0.85 * Math.sin(Math.PI * sorted)
    COMMON.forEach(({ name, europe, asia, rank }, i) => {
      const row = (y: number, people: number, grown: number, top: boolean, labelOp = 1) => {
        const color = top ? COLOR.pink : COLOR.soft
        const long = people * grown * MAKEUP.unit
        return (
          fade(labelOp, label(TABLE.text, y, name, { color })) +
          area(box(MAKEUP.bars, y - 9, long, 10), color) +
          fade(grown * labelOp, label(MAKEUP.bars + long + 5, y, { en: `${people}`, ko: `${people}명` }, { color, role: 'meta' }))
        )
      }
      out +=
        row(MAKEUP.europe + MAKEUP.row * i, europe, phaseOut(time, DIFFER + 0.7 + 0.12 * i, DIFFER + 1.3 + 0.12 * i), i === 0) +
        row(MAKEUP.asia + MAKEUP.row * mix(i, rank, sorted), asia, phaseOut(time, DIFFER + 1.5 + 0.12 * i, DIFFER + 2.0 + 0.12 * i), rank === 0, sortLabelOp)
    })
    return fade(shown, out)
  }

  /** A made-up next patient: no match in European data, a match on the list with Korean data. */
  function patient(time: number): string {
    const shown = phaseOut(time, PATIENT, PATIENT + 0.45)
    if (shown <= 0) return ''
    const there = phaseInOut(time, PATIENT + 0.55, PATIENT + 1.25)
    const back = phaseInOut(time, PATIENT + 1.9, PATIENT + 2.4)
    const match = phaseInOut(time, WIDEN + 1, WIDEN + 1.7)
    const target = [TABLE.only + TABLE.pitch * (next.rank % 3), TABLE.rows[0] - 15 + TABLE.pitch * Math.floor(next.rank / 3)]
    const ring = (x: number, y: number, size: number) => area(box(x - size / 2, y - size / 2, size, size), 'none', `stroke="${COLOR.ink}" stroke-width="1.6"`)
    const away = there * (1 - back)
    const size = NEXT.tile
    const up = NEXT.y - size / 2 - 1
    const turn = Math.min(1, match * 1.4)
    const over = Math.max(0, (match - 1 / 1.4) / (1 - 1 / 1.4))
    const inFlight = away > 0.06 && away < 0.94
    return fade(
      shown,
      person(202, NEXT.y + 1, COLOR.ink) +
        label(216, NEXT.y + 5, { en: 'Made-up next patient and letter', ko: '가상의 다음 환자(글자도 임의)' }, { color: COLOR.ink }) +
        ring(NEXT.x, NEXT.y, size) +
        tile(mix(NEXT.x, TABLE.shared + 30, away), mix(NEXT.y, TABLE.rows[1] + 15, away), size, next.letter, COLOR.pink, 0.24, inFlight ? 0 : 1) +
        fade(phaseOut(time, PATIENT + 1.2, PATIENT + 1.5) * (1 - back), label(TABLE.shared + 30, TABLE.bottom - 7, { en: 'No match', ko: '같은 변이 없음' }, { anchor: 'middle', color: COLOR.ink })) +
        (match > 0
          ? line(`M${NEXT.x} ${up}V${n1(mix(up, target[1], turn))}${over > 0 ? `H${n1(mix(NEXT.x, target[0] + 15, over))}` : ''}`, COLOR.ink, 1.4) +
            fade(over, ring(target[0], target[1], TABLE.tile + 3))
          : '') +
        fade(phaseOut(time, WIDEN + 0.4, WIDEN + 0.9), label(331, TABLE.bottom - 7, { en: 'Variant list with Korean data', ko: '한국인 자료로 넓어진 변이 목록' }, { anchor: 'middle', color: COLOR.ink }))
    )
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') + street(time) + reader(time) + table(time),
    caption(time) {
      if (time < READ[1] - 0.4) return { en: 'Rare damaging variants in the genes of ALS patients', ko: 'ALS 환자의 유전자에서 찾은 해로운 rare variant' }
      if (time < MARK) return { en: 'The same search in people of East Asian ancestry', ko: '동아시아 대조군의 유전자에서 찾은 해로운 rare variant' }
      if (time < TURN) return { en: 'SOD1 and TBK1: far more variants in ALS patients', ko: 'ALS 환자에게 유난히 많은 SOD1과 TBK1의 변이' }
      if (time < CHECK + 2.3) return { en: 'The Korean variants looked up in European data', ko: '한국인 환자의 변이를 유럽 자료와 맞대어 본 결과' }
      if (time < DIFFER + 0.3) return { en: 'Same two genes, but 11 of 16 variants not in European data', ko: '같은 두 유전자, 변이 16개 중 11개는 유럽 자료에 없음' }
      if (time < PATIENT) return { en: 'The genetic make-up of ALS differs between populations', ko: '인구집단마다 다른 ALS의 유전적 조성' }
      if (time < WIDEN) return { en: 'A next patient, with a variant missing from European data', ko: '유럽 자료에서는 찾을 수 없는 다음 환자의 변이' }
      return { en: 'A different genetic make-up, so Korean genomes are needed', ko: '유전적 조성이 달라서 꼭 필요한 한국인의 유전체 자료' }
    },
  }
}
