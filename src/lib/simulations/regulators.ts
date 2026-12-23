/**
 * Shared targets of five regulators, after Fazel Darbandi, An et al. (2024).
 *
 * Synthetic ChIP-seq: every regulator pulls down DNA pieces from the genes it is attached to,
 * on top of a background of stray pieces. The pieces pile up where they came from. Windows with
 * more pieces than a control without a regulator (Poisson test) are peaks, and the regulators
 * with a peak near the start of a gene are counted. Gene activity is drawn from a level that
 * rises with the number of attached regulators and is highest with all five, as in Fig. 4I.
 * Only the places near gene starts are simulated.
 */
import {
  COLOR, HALO, area, box, clamp, label, line, mean, mix, n1, normal, phase, range, shuffle, type Bilingual, type Random, type Scene,
} from './core'

const NAMES = ['ARID1B', 'BCL11A', 'FOXP1', 'TBR1', 'TCF7L2']
/** The regulator that is shown first and alone. */
const FIRST = 3
const ALL = NAMES.length

/** How many regulators are attached to each gene, before shuffling. */
const ATTACHED = [5, 5, 5, 5, 3, 2, 1, 0]
/** Mean activity of a gene with 0 to 5 regulators. */
const ACTIVITY = [0.35, 1.5, 1.7, 1.9, 2.2, 4]

const LEFT = 92
const RIGHT = 472
const GENE = { first: 116, gap: 47, body: 19 }
const PIECE = 13
/** Half the width of the place in front of a gene. */
const REACH = 19
const STRAY = 15
const WINDOW = 18
const P_VALUE = 0.001

const TRACK = { top: 27, row: 27, h: 21 }
/** The first regulator is drawn large, with the DNA lower in the picture. */
const LARGE = { base: 211, h: 158, dna: 228 }
const DNA = 178
const COUNT = 207
const BAR = { base: 268, h: 46, w: 20 }

/** Start times in seconds. */
const PIECES = 1.7
const ROWS = 6.4
const CALL = 10.6
const COUNTING = 12
const EACH = 0.45
const ACTIVE = COUNTING + ATTACHED.length * EACH + 0.6
const END = ACTIVE + 2.8

interface Piece { x: number; level: number }

const X = (gene: number) => GENE.first + gene * GENE.gap
/** Regulators attach just before the start of a gene. */
const site = (gene: number) => X(gene) - 4
const base = (row: number) => TRACK.top + TRACK.row * (row + 1) - 1

/** Probability of at least `count` pieces when `expected` are usual. */
function chance(count: number, expected: number): number {
  let term = Math.exp(-expected)
  let below = 0
  for (let k = 0; k < count; k++) {
    below += term
    term *= expected / (k + 1)
  }
  return 1 - below
}

function simulate(random: Random) {
  const genes = shuffle(ATTACHED, random)
  const attached = genes.map((n) => shuffle(range(ALL), random).slice(0, n))
  const stray = () => range(STRAY).map(() => mix(LEFT + PIECE / 2, RIGHT - PIECE / 2, random()))
  const expected = (stray().length * WINDOW) / (RIGHT - LEFT)

  let clear = true
  const tracks = range(ALL).map((regulator) => {
    const centres = stray()
    genes.forEach((_, g) => {
      if (attached[g].includes(regulator))
        centres.push(...range(15 + Math.floor(8 * random())).map(() => site(g) + 6 * clamp(normal(random), -2, 2)))
    })
    const near = (at: number) => centres.filter((c) => Math.abs(c - at) <= WINDOW / 2).length
    const peaks = range(Math.floor((RIGHT - LEFT) / 2))
      .map((k) => LEFT + 2 * k)
      .filter((at) => chance(near(at), expected) < P_VALUE)
    const found = genes.map((_, g) => peaks.some((at) => Math.abs(at - site(g)) <= 8))
    clear &&= found.every((yes, g) => yes === attached[g].includes(regulator))
    clear &&= peaks.every((at) => genes.some((_, g) => Math.abs(at - site(g)) <= 21))

    // Pieces land in random order, each in the lowest free place where it came from.
    const pieces: Piece[] = []
    for (const c of shuffle(centres, random)) {
      const x = c - PIECE / 2
      const taken = pieces.filter((p) => Math.abs(p.x - x) < PIECE + 0.6).map((p) => p.level)
      pieces.push({ x, level: range(taken.length + 1).find((l) => !taken.includes(l)) ?? 0 })
    }
    return { pieces, found }
  })

  const counts = genes.map((_, g) => tracks.filter((t) => t.found[g]).length)
  const activity = counts.map((n) => clamp((ACTIVITY[n] + 0.28 * normal(random)) / 4.7, 0.03, 1))
  const shared = range(counts.length).filter((g) => counts[g] === ALL)
  const rest = range(counts.length).filter((g) => counts[g] < ALL)
  clear &&= Math.min(...shared.map((g) => activity[g])) > Math.max(...rest.map((g) => activity[g])) + 0.15
  return { tracks, counts, activity, clear }
}

export function create(random: Random): Scene {
  let sim = simulate(random)
  for (let i = 0; i < 200 && !sim.clear; i++) sim = simulate(random)
  const { tracks, counts, activity } = sim
  const levels = Math.max(...tracks.flatMap((t) => t.pieces.map((p) => p.level))) + 1

  // The number of pieces over every position, smoothed: the usual way to draw such a measurement.
  const depth = tracks.map(({ pieces }) => {
    const raw = range(RIGHT - LEFT + 1).map((k) => pieces.filter((p) => p.x <= LEFT + k && p.x + PIECE >= LEFT + k).length)
    return raw.map((_, k) => mean(raw.slice(Math.max(0, k - 3), k + 4)))
  })
  const deepest = Math.max(...depth.flat())

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`
  const counted = (gene: number) => COUNTING + EACH * gene

  /** How far the picture has moved from the first regulator to all five. */
  const together = (time: number) => phase(time, ROWS, ROWS + 0.9)
  const dna = (time: number) => mix(LARGE.dna, DNA, together(time))

  /** DNA pieces of one regulator, landing where they came from. */
  function pile(time: number, regulator: number): string {
    const shown = 1 - phase(time, CALL, CALL + 0.7)
    if (shown <= 0) return ''
    const first = regulator === FIRST
    const shrink = first ? together(time) : 1
    const floor = mix(LARGE.base, base(regulator), shrink)
    const step = mix(LARGE.h, TRACK.h, shrink) / levels
    const { pieces } = tracks[regulator]
    const start = first ? PIECES : ROWS + 0.9 + 0.35 * (regulator - (regulator > FIRST ? 1 : 0))
    const pace = (first ? 3.6 : 1.7) / pieces.length
    let d = ''
    pieces.forEach((p, k) => {
      const at = start + pace * k
      if (time < at) return
      const y = mix(first ? TRACK.top : floor - TRACK.h, floor - step * (p.level + 1), phase(time, at, at + (first ? 0.55 : 0.2)))
      d += box(p.x, y, PIECE, step * mix(0.8, 1.02, shrink))
    })
    return fade(shown, area(d, COLOR.soft))
  }

  /** The same pieces as a curve: bright at the places found, pink where all five meet. */
  function curve(time: number, regulator: number): string {
    const y = (k: number) => n1(base(regulator) - (TRACK.h * depth[regulator][k]) / deepest)
    const part = (from: number, to: number) =>
      `M${from} ${base(regulator)}${range(to - from + 1).map((k) => `L${from + k} ${y(from + k - LEFT)}`).join('')}V${base(regulator)}z`
    let peak = ''
    let shared = ''
    tracks[regulator].found.forEach((yes, g) => {
      if (!yes) return
      const d = part(site(g) - REACH, site(g) + REACH)
      if (counts[g] === ALL && time >= counted(g) + 0.25) shared += d
      else peak += d
    })
    return fade(phase(time, CALL, CALL + 0.7), area(part(LEFT, RIGHT), COLOR.dim) + area(peak, COLOR.ink) + area(shared, COLOR.pink))
  }

  function proteins(time: number): string {
    let out = ''
    tracks[FIRST].found.forEach((yes, g) => {
      if (!yes) return
      const s = phase(time, 0.4 + 0.12 * g, 1 + 0.12 * g)
      if (s > 0)
        out += `<circle cx="${n1(site(g))}" cy="${n1(mix(LARGE.dna - 80, LARGE.dna - 5, s))}" r="6" fill="${COLOR.ink}" fill-opacity="${s.toFixed(2)}" stroke="${COLOR.bg}" stroke-width="1.5"/>`
    })
    return fade(1 - phase(time, ROWS - 0.5, ROWS), out)
  }

  const gene = (x: number, y: number) =>
    area(box(x, y - 4, GENE.body, 8), COLOR.dim) + line(`M${n1(x)} ${n1(y - 4)}v-6h9m-3 -3l3 3l-3 3`, COLOR.soft, 1.1)

  function columns(time: number): string {
    let out = ''
    counts.forEach((n, g) => {
      const at = counted(g)
      const seen = phase(time, at, at + 0.25)
      const left = box(site(g) - REACH, TRACK.top - 2, 2 * REACH, DNA - 14 - TRACK.top)
      if (n === ALL) out += area(left, COLOR.pink, `fill-opacity="${(0.17 * seen).toFixed(2)}"`)
      else out += area(left, COLOR.ink, `fill-opacity="${(0.14 * seen * (1 - phase(time, at + EACH, at + EACH + 0.3))).toFixed(2)}"`)
    })
    return out
  }

  function results(time: number): string {
    let out = ''
    counts.forEach((n, g) => {
      const color = n === ALL ? COLOR.pink : COLOR.soft
      out += fade(phase(time, counted(g) + 0.15, counted(g) + 0.4), label(X(g) + 4, COUNT, String(n), { anchor: 'middle', color: n === ALL ? COLOR.pink : COLOR.ink }))
      const h = BAR.h * activity[g] * phase(time, ACTIVE + 0.4 + 0.08 * g, ACTIVE + 1.2 + 0.08 * g)
      if (h > 0) out += area(box(X(g) + 4 - BAR.w / 2, BAR.base - h, BAR.w, h), color)
    })
    const two = (y: number, a: Bilingual, b: Bilingual) => label(8, y, a) + label(8, y + 16, b)
    return (
      out +
      fade(phase(time, COUNTING - 0.4, COUNTING), label(8, COUNT, { en: 'Attached', ko: '붙은 개수' })) +
      fade(
        phase(time, ACTIVE, ACTIVE + 0.4),
        line(`M${LEFT} ${BAR.base + 0.5}H${RIGHT}`, COLOR.dim) + two(246, { en: 'Activity in', ko: '뇌에서의' }, { en: 'the brain', ko: '유전자 활동' })
      ) +
      fade(
        phase(time, COUNTING + 1, COUNTING + 1.5),
        area(box(LEFT, 282, 9, 9), COLOR.pink) + label(LEFT + 15, 291, { en: 'All five attached near the gene start', ko: '다섯 가지가 모두 앞부분에 붙은 유전자' })
      )
    )
  }

  function notes(time: number): string {
    const alone = 1 - phase(time, ROWS - 0.4, ROWS)
    const at = dna(time)
    const key = LARGE.dna + 33
    const rows = phase(time, ROWS + 0.4, ROWS + 0.9)
    const ink = { color: COLOR.ink }
    return (
      label(8, at + 4, 'DNA') +
      line(`M${LEFT} ${n1(at)}H${RIGHT}`, COLOR.dim, 1.6) +
      range(counts.length).map((g) => gene(X(g), at)).join('') +
      fade(
        alone,
        label(8, 16, { en: 'TBR1, a protein that regulates genes', ko: '유전자를 조절하는 단백질 TBR1' }, ink) +
          `<circle cx="${LEFT + 6}" cy="${key - 4}" r="6" fill="${COLOR.ink}"/>` +
          label(LEFT + 18, key, 'TBR1') +
          gene(190, key - 2) +
          label(216, key, { en: 'Gene (arrow: its start)', ko: '유전자 (화살표: 시작 부분)' })
      ) +
      fade(
        alone * phase(time, PIECES, PIECES + 0.5),
        label(8, 118, { en: 'DNA pieces', ko: 'TBR1이' }) + label(8, 134, { en: 'found with', ko: '붙어 있던' }) + label(8, 150, { en: 'TBR1', ko: 'DNA 조각' })
      ) +
      fade(
        rows,
        label(8, 16, { en: 'Five regulators made by autism-linked genes', ko: '자폐 관련 유전자가 만드는 조절 단백질 다섯 가지' }, ink) +
          NAMES.map((name, r) => label(8, base(r) - 5, name, { extra: HALO })).join('')
      )
    )
  }

  return {
    seconds: END,
    draw: (time) => columns(time) + range(ALL).map((r) => pile(time, r) + curve(time, r)).join('') + notes(time) + proteins(time) + results(time),
    caption(time) {
      if (time < ROWS) return { en: 'DNA pieces that show where one regulator attaches', ko: '조절 단백질 하나가 붙는 자리를 알려 주는 DNA 조각' }
      if (time < COUNTING) return { en: 'The same measurement for five regulators', ko: '조절 단백질 다섯 가지가 붙는 자리' }
      if (time < ACTIVE) return { en: 'Counting the regulators attached to each gene', ko: '유전자마다 붙은 조절 단백질의 개수' }
      return { en: 'Genes with all five attached, more active in the brain', ko: '다섯 가지가 모두 붙고 뇌에서 더 활발한 유전자' }
    },
  }
}
