/**
 * Rare damaging variants in sporadic ALS, after Kwon et al. (2026), Genome Medicine.
 *
 * Protein-coding DNA of one person after another runs through a reader. Each rare damaging
 * variant falls on its gene: variants of patients pile up above the line, those of controls
 * below it. The study had 1,141 patients and 19,850 controls, so both are drawn as people out
 * of 1,000. SOD1 and TBK1 have the patient counts of the paper (9 and 8). Their control counts
 * (7 and 6) are worked out from the published odds ratios of 22.19 and 22.89. The seven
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
  COLOR, HALO, clamp, label, line, mix, n1, phase, phaseInOut, phaseOut, placeMotif, range, shuffle,
  type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_PERSON_BUST } from './motifs/common'

const MONO = 'font-family:var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)'

const DEFS =
  MOTIF_PERSON_BUST +
  `<linearGradient id="als-rail-fade" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `<stop offset="14%" stop-color="${COLOR.faint}" stop-opacity="0.85"/>` +
  `<stop offset="86%" stop-color="${COLOR.faint}" stop-opacity="0.85"/>` +
  `<stop offset="100%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `</linearGradient>`

const PATIENTS = 1141
const CONTROLS = 19850
const TESTED = 15404
const OUT_OF = 1000
const LETTERS = 'ACGT'

/** The two genes: carriers in each group, different variants, and how many are in European data. */
const FOUND = [
  { name: 'TBK1', slot: 2, cases: 8, controls: 6, variants: 8, shared: 2 },
  { name: 'SOD1', slot: 6, cases: 9, controls: 7, variants: 8, shared: 3 },
]
const SLOTS = 9

/** Sporadic ALS patients with a mutation in each gene, per 1,000 (Zou et al. 2017), and the rank in Asia. */
const COMMON = [
  { name: 'C9orf72', europe: 51, asia: 3, rank: 2 },
  { name: 'SOD1', europe: 12, asia: 15, rank: 0 },
  { name: 'TARDBP', europe: 8, asia: 2, rank: 3 },
  { name: 'FUS', europe: 3, asia: 9, rank: 1 },
]

const READER = { y: 47, middle: 240, step: 18, count: 25, speed: 4.2 }
const STREET = { left: 78, step: 43, up: 166, down: 194, tile: 13.5, pitch: 15 }
const LEFT = { x: 14, right: 184, trackX: 68, trackW: 80, barH: 7.5 }
const CATALOG = {
  x: 200,
  y: 56,
  wEuro: 108,
  wFull: 266,
  h: 182,
  dividerX: 314,
  splitY: 139,
  rows: [93, 173],
  rowLabels: [73, 154],
  tile: 23,
  pitch: 28,
  euroCols: [240, 268],
  koCols: [353, 381, 409],
  initCols: [344, 372, 400, 428],
}
const MAKEUP = { europe: 89, asia: 187, row: 17, max: 60 }
const NEXT = { cardY: 246, cardH: 42, tileX: 446, tileY: 267, tile: 23 }

/** Start times in seconds (28.6s total). */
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
  const weights = [1]
  for (let k = 0; k < carriers; k++) {
    weights.push((weights[k] * ((PATIENTS - k) * (carriers - k))) / ((k + 1) * (CONTROLS - carriers + k + 1)))
  }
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

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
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
      const controlRate = (controls / CONTROLS) * OUT_OF
      if (cases > 1 && cases < 8 && controlRate < 6.4) break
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
      return {
        group,
        slot,
        level: height[slot]++,
        letter: letter(),
        start: READ[group] + READING[group] * Math.pow(person, 0.62),
      }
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

  /** A crisp rounded tile with one DNA letter, centred at (x, y). */
  function tile(
    x: number,
    y: number,
    size: number,
    text: string,
    color: string,
    { fillOp = 0.18, strokeOp = 0.52, showLetter = 1, rx = size >= 20 ? 4 : 2.6 }: {
      fillOp?: number
      strokeOp?: number
      showLetter?: number
      rx?: number
    } = {}
  ): string {
    const sw = size >= 20 ? 1 : 0.85
    const fontSize = size >= 20 ? 0.56 * size : 0.68 * size
    const baseline = size >= 20 ? 0.21 * size : 0.24 * size
    return (
      rbox(
        x - size / 2,
        y - size / 2,
        size,
        size,
        rx,
        color,
        `fill-opacity="${fillOp.toFixed(2)}" stroke="${color}" stroke-opacity="${strokeOp.toFixed(2)}" stroke-width="${sw}"`
      ) +
      fade(
        showLetter,
        label(x, y + baseline, text, {
          anchor: 'middle',
          color,
          extra: `style="${MONO};font-size:${n1(fontSize)}px;font-weight:600"`,
        })
      )
    )
  }

  const person = (x: number, y: number, color: string, scale = 0.076) =>
    placeMotif('m-person-bust', x, y, scale, { color })

  const slotX = (slot: number) => STREET.left + STREET.step * (slot + 0.5)

  /** Horizontal micro-bar with a full-width subtle scale rail. */
  function microBar(
    y: number,
    name: string | Bilingual,
    value: number,
    max: number,
    color: string,
    valueText: Bilingual,
    { grown = 1, labelOp = 1, nameColor = color, bold = false }: {
      grown?: number
      labelOp?: number
      nameColor?: string
      bold?: boolean
    } = {}
  ): string {
    const fillW = value > 0 ? Math.max(3, (value / max) * LEFT.trackW) * grown : 0
    return (
      fade(
        labelOp,
        label(LEFT.x, y, name, {
          color: nameColor,
          extra: bold ? 'style="font-size:11.5px;font-weight:600"' : 'style="font-size:11.5px"',
        })
      ) +
      rbox(LEFT.trackX, y - 7.5, LEFT.trackW, LEFT.barH, 2.4, COLOR.faint, 'fill-opacity="0.32"') +
      (fillW > 0.2 ? rbox(LEFT.trackX, y - 7.5, fillW, LEFT.barH, 2.4, color) : '') +
      fade(
        grown * labelOp,
        label(LEFT.right, y - 0.5, valueText, {
          anchor: 'end',
          color,
          role: 'meta',
          extra: bold ? 'style="font-weight:600"' : '',
        })
      )
    )
  }

  /** The exome reader track and optical reading head. */
  function reader(time: number): string {
    const shown = phase(time, 0, 0.4) * (1 - phase(time, MARK - 0.7, MARK - 0.2))
    if (shown <= 0) return ''
    const group = time < READ[1] - 0.4 ? 0 : 1
    const accent = group ? COLOR.soft : COLOR.pink
    const u = clamp((time - READ[group]) / READING[group])
    const people = Math.round(OUT_OF * Math.pow(u, 1 / 0.62))
    const moved = READER.speed * (time + 3 * Math.pow(u, 2))
    const first = Math.floor(moved)
    let letters = ''
    range(READER.count + 2).forEach((i) => {
      const x = READER.middle + READER.step * (i - (READER.count + 1) / 2 - (moved - first))
      const dist = Math.abs(x - READER.middle)
      const edge = clamp((224 - dist) / 44)
      if (edge <= 0) return
      const inWindow = dist < 10
      const baseColor = inWindow ? (group ? COLOR.ink : COLOR.pink) : COLOR.soft
      const weight = inWindow ? 700 : 400
      letters += label(x, READER.y + 5.5, strip[(first + i) % strip.length], {
        anchor: 'middle',
        color: baseColor,
        extra: `style="${MONO};font-size:15px;font-weight:${weight}" opacity="${(inWindow ? 1 : edge * 0.78).toFixed(2)}"`,
      })
    })
    const names: Bilingual[] = [
      { en: 'Reading ALS patients', ko: 'ALS 환자의 유전자 읽기' },
      { en: 'Reading East Asian controls', ko: '동아시아 대조군의 유전자 읽기' },
    ]
    const n = people.toLocaleString('en-US')
    // Scanner corner brackets around the active base
    const rx0 = READER.middle - 12
    const rx1 = READER.middle + 12
    const ry0 = READER.y - 12
    const ry1 = READER.y + 12
    const c = 5
    const brackets =
      `M${rx0} ${ry0 + c}V${ry0}H${rx0 + c}` +
      `M${rx1 - c} ${ry0}H${rx1}V${ry0 + c}` +
      `M${rx0} ${ry1 - c}V${ry1}H${rx0 + c}` +
      `M${rx1 - c} ${ry1}H${rx1}V${ry1 - c}`
    return fade(
      shown,
      person(21, 18, accent) +
        label(35, 22, names[group], { color: COLOR.ink, role: 'head' }) +
        label(466, 22, { en: `${n} of 1,000`, ko: `1,000명 중 ${n}명` }, { anchor: 'end', color: accent, role: 'meta' }) +
        // Top and bottom sequencing rails with smooth edge fade
        `<rect x="14" y="${READER.y - 14}" width="452" height="1" fill="url(#als-rail-fade)"/>` +
        `<rect x="14" y="${READER.y + 13}" width="452" height="1" fill="url(#als-rail-fade)"/>` +
        // Tinted optical lens + corner brackets + downward emitter tick
        rbox(rx0, ry0, 24, 24, 3, accent, 'fill-opacity="0.10"') +
        letters +
        line(brackets, COLOR.ink, 1.4) +
        line(`M${READER.middle} ${ry1 + 2}V${ry1 + 7}`, accent, 1.2, 'opacity="0.65"')
    )
  }

  /** Genes in a row, with variants of patients above and controls below. */
  function street(time: number): string {
    const shown = phaseOut(time, 0.1, 0.6) * (1 - phaseInOut(time, TURN - 0.1, TURN + 0.5))
    if (shown <= 0) return ''
    const marked = phaseOut(time, MARK, MARK + 0.6)
    const middle = (STREET.up + STREET.down) / 2
    let back = line(`M${STREET.left} ${middle}H${STREET.left + STREET.step * SLOTS}`, COLOR.faint, 1, 'opacity="0.65"')
    let front = ''

    genes.forEach(({ name }, slot) => {
      if (!name) {
        back += rbox(slotX(slot) - 14, middle - 3, 28, 6, 3, COLOR.faint)
      }
    })

    falls.forEach(({ group, slot, level, letter: text, start }) => {
      if (time < start) return
      const color = group ? COLOR.soft : COLOR.pink
      const down = phaseOut(time, start, start + FALL)
      const targetX = slotX(slot) + (level % 2 ? 0.5 : -0.5) * STREET.pitch
      const row = (Math.floor(level / 2) + 0.5) * STREET.pitch
      const targetY = group ? STREET.down + row : STREET.up - row
      // Quadratic Bezier arc: glides laterally from the emitter tip, then drops vertically into the gene bin.
      const inv = 1 - down
      const x = inv * inv * READER.middle + 2 * inv * down * targetX + down * down * targetX
      const y = inv * inv * (READER.y + 22) + 2 * inv * down * 82 + down * down * targetY
      const tileOp = phase(down, 0, 0.14)
      const drawn = fade(
        tileOp,
        tile(x, y, STREET.tile, text, color, {
          fillOp: group ? 0.17 : 0.22,
          strokeOp: group ? 0.40 : 0.55,
          showLetter: phase(down, 0.55, 0.92),
        })
      )
      if (genes[slot].passes) front += drawn
      else back += drawn
    })

    genes.forEach(({ name, passes }, slot) => {
      if (!name) return
      const x = slotX(slot)
      if (passes) {
        // Spotlight card sits cleanly inside the 43px slot with zero neighbor overlap.
        front += fade(
          marked,
          rbox(x - 20.5, 76, 41, 168, 6, COLOR.pink, `fill-opacity="0.06" stroke="${COLOR.pink}" stroke-width="1.25"`) +
            label(x, 96, { en: `${Math.round(genes[slot].people[0])}`, ko: `${Math.round(genes[slot].people[0])}명` }, {
              anchor: 'middle',
              color: COLOR.pink,
              extra: 'style="font-size:15px;font-weight:700"',
            }) +
            label(x, STREET.down + 21, { en: '', ko: '1명' }, { anchor: 'middle', color: COLOR.ink, role: 'meta' }) +
            label(x, STREET.down + 34, { en: '', ko: '미만' }, { anchor: 'middle', color: COLOR.soft, role: 'meta' }) +
            label(x, STREET.down + 27, { en: '< 1', ko: '' }, { anchor: 'middle', color: COLOR.ink, role: 'meta' })
        )
      }
      // Gene exon capsule pill on the genomic axis
      front +=
        rbox(
          x - 17,
          middle - 9,
          34,
          18,
          4,
          COLOR.bg,
          `stroke="${passes && marked > 0.3 ? COLOR.pink : COLOR.dim}" stroke-width="${passes && marked > 0.3 ? '1.1' : '0.9'}"`
        ) +
        label(x, middle + 4, name, {
          anchor: 'middle',
          color: COLOR.ink,
          extra: 'style="font-size:10.5px;font-weight:600;letter-spacing:0.01em"',
        })
    })

    return fade(
      shown,
      label(14, STREET.up - 22, { en: 'Patients', ko: 'ALS 환자' }, { color: COLOR.pink, extra: 'style="font-weight:600"' }) +
        label(14, STREET.up - 8, { en: 'of 1,000', ko: '1,000명당' }, { role: 'meta' }) +
        label(14, STREET.down + 16, { en: 'Controls', ko: '대조군' }, { color: COLOR.ink, extra: 'style="font-weight:600"' }) +
        label(14, STREET.down + 30, { en: 'of 1,000', ko: '1,000명당' }, { role: 'meta' }) +
        fade(1 - 0.74 * marked, back) +
        front +
        fade(
          Math.max(0, 1 - marked * 2.2),
          label(14, 270, { en: 'Tile: a person with a rare damaging variant in that gene', ko: '타일 하나: 그 유전자에 해로운 rare variant가 있는 사람' }, { role: 'meta' }) +
            label(14, 286, { en: 'Genes without a name are simulated examples.', ko: '이름이 없는 유전자는 모의로 만든 예시' }, { role: 'meta', color: COLOR.dim })
        ) +
        fade(
          Math.max(0, (marked - 0.5) * 2.2),
          label(240, 282, { en: 'Compared: 1,141 patients and 19,850 controls', ko: '비교한 사람: 환자 1,141명, 대조군 19,850명' }, { anchor: 'middle', role: 'meta' })
        ) +
        fade(
          marked,
          label(240, 28, { en: 'Only these two pass the strict threshold', ko: '엄격한 통계 기준을 넘은 두 유전자' }, { anchor: 'middle', color: COLOR.ink, role: 'head' }) +
            label(240, 46, { en: 'among about 15,000 genes', ko: '유전자 약 1만 5천 개 중' }, { anchor: 'middle', role: 'meta' })
        )
    )
  }

  /** The two genes, their 16 Korean variants, European lookup, population make-up, and next patient. */
  function table(time: number): string {
    const shown = phaseInOut(time, TURN + 0.15, TURN + 0.75)
    if (shown <= 0) return ''
    const europe = phaseOut(time, EUROPE, EUROPE + 0.55)
    const done = phaseOut(time, CHECK + 2.3, CHECK + 2.8)
    const meaning = phaseInOut(time, DIFFER, DIFFER + 0.6)
    const wide = phaseInOut(time, WIDEN, WIDEN + 0.9)
    const askOp = Math.max(0, 1 - done * 2.2)
    const ansOp = Math.max(0, (done - 0.5) * 2.2)

    let out = ''

    // Companion subtle dashed slot on the right before the catalog widens to absorb it
    out += fade(
      (1 - wide) * phaseOut(time, VARIANTS, VARIANTS + 0.45),
      rbox(
        320,
        CATALOG.y,
        146,
        CATALOG.h,
        6,
        COLOR.pink,
        `fill-opacity="0.03" stroke="${COLOR.pink}" stroke-opacity="0.24" stroke-width="0.9" stroke-dasharray="3 3"`
      )
    )

    // European catalog frame that smoothly expands to include the Korean variants
    const boxW = mix(CATALOG.wEuro, CATALOG.wFull, wide)
    out += fade(
      europe,
      rbox(
        CATALOG.x,
        CATALOG.y,
        boxW,
        CATALOG.h,
        6,
        COLOR.faint,
        `fill-opacity="${mix(0.24, 0.20, wide).toFixed(2)}" stroke="${COLOR.dim}" stroke-width="1"`
      ) +
        label(CATALOG.x, 26, { en: 'In European', ko: '유럽 자료에도' }, { color: COLOR.ink, role: 'head' }) +
        fade(askOp, label(CATALOG.x, 43, { en: 'data?', ko: '있을까?' }, { color: COLOR.soft, role: 'meta' })) +
        fade(ansOp, label(CATALOG.x, 43, { en: 'data: 5', ko: '있음: 5개' }, { color: COLOR.ink, role: 'meta' }))
    )

    // Internal dashed separator between European-shared (5) and Korean-only (11) inside expanded catalog
    out += fade(
      wide * 0.65,
      line(`M${CATALOG.dividerX} ${CATALOG.y + 10}V${CATALOG.y + CATALOG.h - 24}`, COLOR.dim, 0.9, 'stroke-dasharray="2 3"')
    )

    // Subtle horizontal gene-row dividers kept cleanly inside each subzone
    out += fade(
      europe * 0.55,
      line(`M${CATALOG.x + 10} ${CATALOG.splitY}H${CATALOG.x + CATALOG.wEuro - 10}`, COLOR.faint, 0.9)
    )
    out += fade(
      phaseOut(time, VARIANTS, VARIANTS + 0.45) * 0.55,
      line(`M328 ${CATALOG.splitY}H${CATALOG.x + CATALOG.wFull - 10}`, COLOR.faint, 0.9)
    )

    // Right column header (16 found -> 11 not in European data)
    out +=
      fade(
        1 - europe,
        label(320, 26, { en: 'Variants found', ko: '환자에게서 찾은' }, { color: COLOR.pink, role: 'head' }) +
          label(320, 43, { en: 'in patients: 16', ko: '변이 16개' }, { color: COLOR.pink, role: 'meta' })
      ) +
      fade(
        ansOp,
        label(320, 26, { en: 'Not in European', ko: '유럽 자료에' }, { color: COLOR.pink, role: 'head' }) +
          label(320, 43, { en: 'data: 11', ko: '없음: 11개' }, { color: COLOR.pink, role: 'meta' })
      )

    // Left panel: Two genes stand out (aligned vertically with SOD1 & TBK1 bands on the right)
    let left =
      label(LEFT.x, 26, { en: 'Two genes stand out', ko: '통계 기준을 넘은 두 유전자' }, { color: COLOR.ink, role: 'head' }) +
      label(LEFT.x, 43, { en: 'with a variant, per 1,000', ko: '1,000명 중 변이가 있는 사람' }, { role: 'meta' }) +
      line(`M${LEFT.x} ${CATALOG.splitY}H${LEFT.right}`, COLOR.faint, 0.9, 'opacity="0.6"') +
      label(LEFT.x, 276, { en: 'Tile: a variant (letter & order made up)', ko: '타일 하나: 변이 하나(글자와 순서 임의)' }, { role: 'meta', color: COLOR.dim })

    const order = [1, 0] // SOD1 first, TBK1 second
    order.forEach((g, row) => {
      const { name, slot } = FOUND[g]
      const [cases, controls] = genes[slot].people
      const bandTop = CATALOG.rowLabels[row]
      const rowBaseY = CATALOG.rows[row]

      // Gene label inside catalog when left panel switches to Europe/Asia
      out += fade(
        meaning,
        label(CATALOG.x + 12, bandTop, name, {
          color: COLOR.ink,
          extra: 'style="font-size:11.5px;font-weight:600;letter-spacing:0.02em"',
        })
      )

      // Left panel burden comparison bars aligned with the right panel's gene bands
      left +=
        label(LEFT.x, bandTop + 1, name, {
          color: COLOR.ink,
          extra: 'style="font-size:13.5px;font-weight:600;letter-spacing:0.01em"',
        }) +
        microBar(rowBaseY + 3, { en: 'Patients', ko: 'ALS 환자' }, cases, 9, COLOR.pink, { en: `${Math.round(cases)}`, ko: `${Math.round(cases)}명` }, { bold: true }) +
        microBar(rowBaseY + 25, { en: 'Controls', ko: '대조군' }, controls, 9, COLOR.soft, { en: '< 1', ko: '1명 미만' })

      // 8 variants per gene
      variants[g].forEach((variant, i) => {
        const seen = phaseOut(time, VARIANTS + 0.06 * (i + 8 * row), VARIANTS + 0.35 + 0.06 * (i + 8 * row))
        if (seen <= 0) return
        const looked = CHECK + 0.12 * (i + 8 * row)
        const at = phaseInOut(time, looked, looked + 0.48)
        const fromX = CATALOG.initCols[i % 4]
        const fromY = rowBaseY + CATALOG.pitch * Math.floor(i / 4)
        const toCols = variant.shared ? CATALOG.euroCols : CATALOG.koCols
        const cols = toCols.length
        const toX = toCols[variant.rank % cols]
        const toY = rowBaseY + CATALOG.pitch * Math.floor(variant.rank / cols)
        const lift = -6 * Math.sin(Math.PI * at)
        const isShared = variant.shared && at > 0.5
        const color = isShared ? COLOR.ink : COLOR.pink
        // Gently dip letter opacity only near midpoint so tiles glide cleanly without blanking out
        const letterOp = 1 - 0.65 * Math.sin(Math.PI * at)
        out += fade(
          seen,
          tile(mix(fromX, toX, at), mix(fromY, toY, at) + lift, CATALOG.tile, variant.letter, color, {
            fillOp: isShared ? 0.14 : 0.19,
            strokeOp: isShared ? 0.42 : 0.58,
            showLetter: letterOp,
          })
        )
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
      label(LEFT.x, 26, { en: 'The top gene differs', ko: '가장 흔한 유전자가 다름' }, { color: COLOR.ink, role: 'head' }) +
      label(LEFT.x, 43, { en: 'per 1,000 sporadic ALS', ko: '산발성 ALS 환자 1,000명당' }, { role: 'meta' }) +
      label(LEFT.x, MAKEUP.europe - 18, { en: 'Europe', ko: '유럽' }, { color: COLOR.ink, extra: 'style="font-size:12px;font-weight:600"' }) +
      label(LEFT.x, MAKEUP.asia - 18, { en: 'Asia', ko: '아시아' }, { color: COLOR.ink, extra: 'style="font-size:12px;font-weight:600"' }) +
      line(`M${LEFT.x} ${CATALOG.splitY + 12}H${LEFT.right}`, COLOR.faint, 0.9, 'opacity="0.6"') +
      label(LEFT.x, 276, { en: 'Source: Zou et al. 2017', ko: '출처: Zou et al. 2017' }, { role: 'meta', color: COLOR.dim })

    const sortLabelOp = 1 - 0.82 * Math.sin(Math.PI * sorted)
    COMMON.forEach(({ name, europe, asia, rank }, i) => {
      out +=
        microBar(
          MAKEUP.europe + MAKEUP.row * i,
          name,
          europe,
          MAKEUP.max,
          i === 0 ? COLOR.pink : COLOR.soft,
          { en: `${europe}`, ko: `${europe}명` },
          { grown: phaseOut(time, DIFFER + 0.7 + 0.12 * i, DIFFER + 1.3 + 0.12 * i), bold: i === 0 }
        ) +
        microBar(
          MAKEUP.asia + MAKEUP.row * mix(i, rank, sorted),
          name,
          asia,
          MAKEUP.max,
          rank === 0 ? COLOR.pink : COLOR.soft,
          { en: `${asia}`, ko: `${asia}명` },
          { grown: phaseOut(time, DIFFER + 1.5 + 0.12 * i, DIFFER + 2.0 + 0.12 * i), labelOp: sortLabelOp, bold: rank === 0 }
        )
    })
    return fade(shown, out)
  }

  /** A made-up next patient: no match in European data, a match once Korean data are added. */
  function patient(time: number): string {
    const shown = phaseOut(time, PATIENT, PATIENT + 0.45)
    if (shown <= 0) return ''
    const there = phaseInOut(time, PATIENT + 0.55, PATIENT + 1.25)
    const back = phaseInOut(time, PATIENT + 1.9, PATIENT + 2.4)
    const match = phaseInOut(time, WIDEN + 0.95, WIDEN + 1.75)
    const matched = phaseOut(time, WIDEN + 1.45, WIDEN + 1.95)

    const targetX = CATALOG.koCols[next.rank % 3]
    const targetY = CATALOG.rows[0] + CATALOG.pitch * Math.floor(next.rank / 3)
    const away = there * (1 - back)
    const size = NEXT.tile
    const visitX = CATALOG.x + CATALOG.wEuro / 2
    const visitY = CATALOG.rows[1] + CATALOG.pitch
    const lift = -10 * Math.sin(Math.PI * away)
    const curX = mix(NEXT.tileX, visitX, away)
    const curY = mix(NEXT.tileY, visitY, away) + lift
    const letterOp = 1 - 0.65 * Math.sin(Math.PI * away)

    // Smooth rounded orthogonal connector running cleanly along the dedicated right channel (x = 446)
    const startY = NEXT.tileY - (size + 4) / 2
    const endX = targetX + (CATALOG.tile + 5) / 2
    const cornerR = 8
    const route = `M${NEXT.tileX} ${n1(startY)}V${n1(targetY + cornerR)}Q${NEXT.tileX} ${n1(targetY)} ${n1(NEXT.tileX - cornerR)} ${n1(targetY)}H${n1(endX)}`

    const highlightRing = (x: number, y: number, s: number, stroke: string) =>
      rbox(x - s / 2, y - s / 2, s, s, 5.5, 'none', `stroke="${stroke}" stroke-width="1.5"`)

    return fade(
      shown,
      // Dedicated clinical lookup card below the catalog
      rbox(CATALOG.x, NEXT.cardY, CATALOG.wFull, NEXT.cardH, 6, COLOR.faint, `fill-opacity="0.18" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        person(CATALOG.x + 19, NEXT.cardY + NEXT.cardH / 2, COLOR.pink, 0.095) +
        label(CATALOG.x + 36, NEXT.cardY + 18, { en: 'Made-up next patient', ko: '가상의 다음 환자' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:500"' }) +
        label(CATALOG.x + 36, NEXT.cardY + 32, { en: 'made-up DNA letter', ko: '글자는 임의' }, { color: COLOR.dim, role: 'meta' }) +
        // Match badge pill inside the card
        fade(
          matched,
          rbox(380, NEXT.cardY + 12, 46, 18, 9, COLOR.pink, `fill-opacity="0.16" stroke="${COLOR.pink}" stroke-opacity="0.65" stroke-width="0.9"`) +
            label(403, NEXT.cardY + 24.5, { en: 'Match', ko: '일치' }, { anchor: 'middle', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' })
        ) +
        // Empty resting slot outline when tile is visiting European box
        rbox(NEXT.tileX - size / 2, NEXT.tileY - size / 2, size, size, 4, 'none', `stroke="${COLOR.dim}" stroke-width="1" stroke-dasharray="2 2"`) +
        // Patient variant tile
        tile(curX, curY, size, next.letter, COLOR.pink, { fillOp: 0.22, strokeOp: 0.72, showLetter: letterOp }) +
        fade(matched, highlightRing(NEXT.tileX, NEXT.tileY, size + 4, COLOR.ink)) +
        // "No match" notice inside the European box
        fade(
          phaseOut(time, PATIENT + 1.2, PATIENT + 1.5) * (1 - back),
          label(visitX, CATALOG.y + CATALOG.h - 9, { en: 'No match', ko: '같은 변이 없음' }, { anchor: 'middle', color: COLOR.ink, role: 'meta' })
        ) +
        // Animated precision match connector + matched tile halo ring
        (match > 0
          ? `<path d="${route}" pathLength="100" fill="none" stroke="${COLOR.bg}" stroke-width="4" stroke-linecap="round" stroke-dasharray="100" stroke-dashoffset="${n1(100 * (1 - match))}"/>` +
            `<path d="${route}" pathLength="100" fill="none" stroke="${COLOR.ink}" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="100" stroke-dashoffset="${n1(100 * (1 - match))}"/>` +
            `<circle cx="${NEXT.tileX}" cy="${n1(startY)}" r="2.2" fill="${COLOR.ink}"/>` +
            fade(
              matched,
              `<circle cx="${n1(endX)}" cy="${n1(targetY)}" r="2.2" fill="${COLOR.ink}"/>` +
                highlightRing(targetX, targetY, CATALOG.tile + 5, COLOR.ink)
            )
          : '') +
        // Unified catalog caption at the bottom of the widened box
        fade(
          phaseOut(time, WIDEN + 0.4, WIDEN + 0.9),
          label(CATALOG.x + CATALOG.wFull / 2, CATALOG.y + CATALOG.h - 9, {
            en: 'Variant list with Korean data',
            ko: '한국인 자료로 넓어진 변이 목록',
          }, { anchor: 'middle', color: COLOR.ink, role: 'meta', extra: HALO })
        )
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
