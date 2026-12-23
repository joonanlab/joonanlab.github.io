/**
 * De novo variant discovery with long reads, after A2Denovo (Lee et al., 2026).
 *
 * A synthetic genome holds a tandem repeat. Short reads of the child are compared with
 * every position of the reference; reads that fit several places equally well are set
 * aside. Long reads reach past the repeat and are joined into two assembled haplotypes,
 * whose differences give candidate variants, some of them false. A logistic regression
 * trained on simulated candidates then keeps those that the reads of the child support
 * and the reads of the parents do not.
 */
import {
  COLOR, HEIGHT, area, box, clamp, label, line, mix, n1, phase, range, shuffle, type Bilingual, type Random, type Scene,
} from './core'
import { dot, fit, sigmoid, type Row } from './logistic'

const BASES = 62
/** Bases simulated on each side of the picture, so that reads can run past its edges. */
const MARGIN = 40
const REPEAT = { from: 22, to: 42, unit: 4 }
const DEPTH = 7
const SHORT = 7
const LONG = [27, 36]
const READ_ERROR = 0.01

const LEFT = 96
const CELL = 6
const REFERENCE = { y: 30, h: 8 }
const ASSEMBLY = { y: [46, 55], h: 7 }
const MARKER = 70
const LARGE = { y: 84, row: 11, h: 8.6 }
const SMALL = { y: [86, 145, 204], row: 7, h: 5.4 }
const TRAY = { y: 196, row: 12, perRow: 7 }

/** Start times in seconds. */
const LONG_READS = 6
const ASSEMBLE = 10
const CANDIDATES = 12.2
const FAMILY = 13.7
const CHECK = 15.3
const EACH = 0.6
const END = 21.8

const PEOPLE: Bilingual[] = [
  { en: 'Father', ko: '아버지' },
  { en: 'Mother', ko: '어머니' },
  { en: 'Child', ko: '자녀' },
]
const CHILD = 2

type Kind = 'new' | 'father' | 'mother' | 'false'
interface Site { at: number; alt: number; kind: Kind; haplotype: number }
interface Read { from: number; to: number; row: number; haplotype: number }

const X = (base: number) => LEFT + base * CELL

/** Weights of [1, child, father, mother], the shares of reads with the variant, fitted to candidates with known answers. */
function train(random: Random): Row {
  const draw = (rate: number) => range(DEPTH).filter(() => random() < rate).length / DEPTH
  const answers = range(160).map((i) => (i % 2 ? 1 : 0))
  const shares = answers.map((yes, i) => {
    const parent = !yes && i % 4 === 0 ? (random() < 0.5 ? 1 : 2) : 0
    return [1, draw(yes || parent ? 0.5 : READ_ERROR), draw(parent === 1 ? 0.5 : READ_ERROR), draw(parent === 2 ? 0.5 : READ_ERROR)]
  })
  return fit(shares, answers, [0, 0, 0, 0], [500], 2, 0.001)[0]
}

/** Rows of reads laid end to end, so every base is covered by one read per row. */
function pile(random: Random, length: () => number): Read[] {
  const reads: Read[] = []
  for (let row = 0; row < DEPTH; row++) {
    let from = -Math.floor(random() * length())
    while (from < BASES) {
      const to = from + length()
      if (to > 0) reads.push({ from, to, row, haplotype: random() < 0.5 ? 0 : 1 })
      from = to
    }
  }
  return reads
}

function simulate(random: Random, weights: Row) {
  const letter = () => Math.floor(random() * 4)
  const unit = shuffle(range(REPEAT.unit), random)
  const reference = range(BASES + 2 * MARGIN).map((i) => {
    const base = i - MARGIN
    return base >= REPEAT.from && base < REPEAT.to ? unit[(base - REPEAT.from) % REPEAT.unit] : letter()
  })

  const spots = (from: number, to: number, count: number) => {
    const out: number[] = []
    for (let i = 0; i < 400 && out.length < count; i++) {
      const at = from + Math.floor(random() * (to - from))
      if (out.every((o) => Math.abs(o - at) >= 4)) out.push(at)
    }
    return out
  }
  const inside: Kind[] = ['new', 'false', 'false', random() < 0.5 ? 'father' : 'mother']
  const outside: Kind[] = ['new', 'father', 'mother', 'false']
  const flank = [...spots(2, REPEAT.from - 3, 2), ...spots(REPEAT.to + 3, BASES - 2, 2)]
  const place = (kinds: Kind[], at: number[]): Site[] =>
    at.map((a, i) => ({
      at: a,
      alt: (reference[a + MARGIN] + 1 + Math.floor(random() * 3)) % 4,
      kind: kinds[i],
      haplotype: kinds[i] === 'father' ? 0 : kinds[i] === 'mother' ? 1 : random() < 0.74 ? 0 : 1,
    }))
  const sites = [...place(inside, spots(REPEAT.from + 1, REPEAT.to - 1, 4)), ...place(shuffle(outside, random), flank)].sort(
    (a, b) => a.at - b.at
  )

  /** Whether a person truly carries the variant on this haplotype. */
  const carries = (person: number, haplotype: number, s: Site) =>
    person === CHILD
      ? s.kind !== 'false' && s.haplotype === haplotype
      : haplotype === 0 && s.kind === (person === 0 ? 'father' : 'mother')
  const base = (person: number, haplotype: number, at: number) => {
    const s = sites.find((v) => v.at === at)
    return s && carries(person, haplotype, s) ? s.alt : reference[at + MARGIN]
  }

  // Short reads of the child, and the places where each fits best.
  const shortReads = () => pile(random, () => SHORT).map((r) => {
    const letters = range(SHORT).map((i) => base(CHILD, r.haplotype, r.from + i))
    const misses = range(reference.length - SHORT).map((s) => letters.reduce((m, l, i) => m + (l === reference[s + i] ? 0 : 1), 0))
    const best = Math.min(...misses)
    const places = range(misses.length).filter((s) => misses[s] === best).map((s) => s - MARGIN)
    return { ...r, letters, places }
  })

  const length = () => LONG[0] + Math.floor(random() * (LONG[1] - LONG[0]))
  const long = PEOPLE.map((_, person) =>
    pile(random, length).map((r) => ({
      ...r,
      letters: range(r.to - r.from).map((i) => base(person, r.haplotype, r.from + i)),
      alt: sites.map((s) => s.at >= r.from && s.at < r.to && carries(person, r.haplotype, s) !== random() < READ_ERROR),
    }))
  )
  const support = sites.map((_, k) => long.map((reads) => reads.filter((r) => r.alt[k]).length))

  const kept = support.map(([father, mother, child]) => sigmoid(dot(weights, [1, child / DEPTH, father / DEPTH, mother / DEPTH])) > 0.5)

  const covered = [0, 1].every((h) => range(BASES).every((b) => long[CHILD].some((r) => r.haplotype === h && b >= r.from && b < r.to)))
  const clear =
    sites.length === 8 &&
    covered &&
    sites.every((s, k) => {
      const [father, mother, child] = support[k]
      if (s.kind === 'new') return kept[k] && child >= 3 && father + mother === 0
      if (s.kind === 'false') return !kept[k] && child + father + mother === 0
      return !kept[k] && child >= 2 && (s.kind === 'father' ? father : mother) >= 2
    })
  return { reference: reference.slice(MARGIN, MARGIN + BASES), sites, shortReads, long, kept, clear }
}

export function create(random: Random): Scene {
  const weights = train(random)
  let sim = simulate(random, weights)
  for (let i = 0; i < 300 && !sim.clear; i++) sim = simulate(random, weights)
  const { reference, sites, long, kept } = sim
  const short = sim.shortReads()

  const LEVELS = [0.15, 0.36, 0.62, 0.95]
  const paint = (fills: string[], color: string = COLOR.ink) =>
    fills.map((d, l) => area(d, color, `fill-opacity="${LEVELS[l]}"`)).join('')
  const blank = () => LEVELS.map(() => '')
  /** Adds the letters that fall inside the picture. `from` may be fractional while a read moves. */
  const strip = (letters: number[], from: number, y: number, h: number, fills: string[], shown = letters.length, end = 0.88) => {
    for (let i = 0; i < shown; i++) {
      const at = from + i
      if (at > -0.5 && at < BASES - 0.5) fills[letters[i]] += box(X(at), y, CELL * (i === letters.length - 1 ? end : 0.88), h)
    }
  }
  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

  const order = shuffle(range(short.length), random)
  const lost = order.filter((i) => short[i].places.length > 1)
  const scatter = short.map(() => ({ x: random() * (BASES - SHORT), hop: random() }))
  const childReads = long[CHILD]
  const assembled = [0, 1].map((h) =>
    reference.map((l, b) => {
      const s = sites.find((v) => v.at === b && v.haplotype === h)
      return s ? s.alt : l
    })
  )
  const decided = (k: number) => CHECK + EACH * k + 0.3

  function shortReads(time: number): string {
    const shown = 1 - phase(time, LONG_READS - 0.3, LONG_READS + 0.2)
    if (shown <= 0) return ''
    const fills = blank()
    order.forEach((i, k) => {
      const read = short[i]
      const start = 0.4 + 0.058 * k
      if (time < start) return
      const rise = phase(time, start, start + 0.7)
      const home = LARGE.y + read.row * LARGE.row
      let from = mix(scatter[i].x, read.from, rise)
      let y = mix(HEIGHT, home, rise)
      const slot = lost.indexOf(i)
      if (slot >= 0) {
        // Try another place that fits just as well, then leave the pile.
        const others = read.places.filter((p) => p !== read.from)
        from = mix(from, others[Math.floor(scatter[i].hop * others.length)], phase(time, start + 0.8, start + 1.1))
        const drop = phase(time, start + 1.25, start + 1.8)
        from = mix(from, (slot % TRAY.perRow) * (SHORT + 1), drop)
        y = mix(y, TRAY.y + Math.floor(slot / TRAY.perRow) * TRAY.row, drop)
      }
      strip(read.letters, from, y, LARGE.h, fills, SHORT, 0.45)
    })
    const named = phase(time, 3.9, 4.4)
    const rows = Math.ceil(lost.length / TRAY.perRow)
    return fade(
      shown,
      paint(fills) +
        fade(named, label(LEFT, TRAY.y + rows * TRAY.row + 15, { en: 'Reads that fit more than one place', ko: '자리를 정하지 못한 조각' }))
    )
  }

  function longReads(time: number): string {
    if (time < LONG_READS || time > CANDIDATES - 0.2) return ''
    const fills = blank()
    childReads.forEach((read, k) => {
      const start = LONG_READS + 0.3 + 0.13 * k
      const shown = Math.round(read.letters.length * clamp((time - start) / 0.9))
      const join = phase(time, ASSEMBLE + 0.06 * k, ASSEMBLE + 0.06 * k + 0.8)
      const y = mix(LARGE.y + read.row * LARGE.row, ASSEMBLY.y[read.haplotype], join)
      strip(read.letters, read.from, y, mix(LARGE.h, ASSEMBLY.h, join), fills, shown, 0.45)
    })
    return paint(fills)
  }

  function assembly(time: number): string {
    const shown = phase(time, CANDIDATES - 0.5, CANDIDATES - 0.1)
    if (shown <= 0) return ''
    const quiet = 1 - 0.62 * phase(time, CANDIDATES, CANDIDATES + 0.5)
    const fills = blank()
    assembled.forEach((letters, h) => strip(letters, 0, ASSEMBLY.y[h], ASSEMBLY.h, fills))
    let out = fade(quiet, paint(fills))
    sites.forEach((s, k) => {
      const seen = phase(time, CANDIDATES + 0.1 * k, CANDIDATES + 0.1 * k + 0.4)
      const done = time >= decided(k)
      const x = X(s.at) + CELL * 0.44
      const mark =
        done && !kept[k]
          ? line(`M${n1(x - 2.6)} ${MARKER - 2.6}l5.2 5.2m0 -5.2l-5.2 5.2`, COLOR.dim, 1.4)
          : area(`M${n1(x)} ${MARKER - 3.4}l3.8 6.6h-7.6z`, done ? COLOR.pink : COLOR.ink)
      const cell = area(box(X(s.at), ASSEMBLY.y[s.haplotype], CELL * 0.88, ASSEMBLY.h), done && kept[k] ? COLOR.pink : COLOR.ink)
      out += fade(seen, fade(done && !kept[k] ? 0.45 : 1, cell) + mark)
    })
    return fade(shown, out)
  }

  function family(time: number): string {
    if (time < FAMILY) return ''
    let bars = ''
    let guides = ''
    const differs = { open: '', out: '', kept: '' }
    sites.forEach((s, k) => {
      const near = phase(time, decided(k) - 0.35, decided(k) - 0.1) * (kept[k] ? 1 : 1 - phase(time, decided(k) + 0.1, decided(k) + 0.45))
      if (near > 0)
        guides += area(
          box(X(s.at) - 1, MARKER + 8, CELL + 1.3, SMALL.y[CHILD] + DEPTH * SMALL.row - MARKER - 8),
          time >= decided(k) && kept[k] ? COLOR.pink : COLOR.ink,
          `fill-opacity="${(0.16 * near).toFixed(2)}"`
        )
    })
    long.forEach((reads, person) =>
      reads.forEach((read, k) => {
        const start = FAMILY + 0.25 * person + 0.03 * k
        const from = Math.max(0, read.from)
        const to = mix(from, Math.min(BASES, read.to), phase(time, start, start + 0.7))
        if (to <= from) return
        const y = SMALL.y[person] + read.row * SMALL.row
        bars += box(X(from), y, (to - from) * CELL - 2, SMALL.h)
        sites.forEach((s, n) => {
          if (!read.alt[n] || s.at >= to) return
          differs[time < decided(n) ? 'open' : kept[n] ? 'kept' : 'out'] += box(X(s.at), y, CELL * 0.88, SMALL.h)
        })
      })
    )
    return (
      area(bars, COLOR.faint, 'fill-opacity="0.75"') +
      guides +
      area(differs.open, COLOR.ink) +
      area(differs.out, COLOR.ink, 'fill-opacity="0.45"') +
      area(differs.kept, COLOR.pink)
    )
  }

  function notes(time: number): string {
    const middle = X((REPEAT.from + REPEAT.to) / 2)
    const fills = blank()
    strip(reference, 0, REFERENCE.y, REFERENCE.h, fills)
    let out =
      paint(fills) +
      line(`M${X(REPEAT.from)} 24v-4H${X(REPEAT.to) - 1}v4`, COLOR.soft, 1.1) +
      label(middle, 14, { en: 'Repeated sequence', ko: '반복 구간' }, { anchor: 'middle' }) +
      label(8, REFERENCE.y + 9, { en: 'Reference', ko: '표준 유전체' })
    const early = phase(time, 0.2, 0.6) * (1 - phase(time, ASSEMBLE + 0.6, ASSEMBLE + 1.2))
    out += fade(
      early,
      label(8, 118, { en: "Child's", ko: '자녀의' }, { color: COLOR.ink }) + label(8, 134, { en: 'DNA reads', ko: 'DNA 조각' }, { color: COLOR.ink })
    )
    out += fade(
      phase(time, ASSEMBLE + 1.2, ASSEMBLE + 1.8),
      label(8, ASSEMBLY.y[0] + 13, { en: 'Assembled', ko: '조립한 유전체' }, { color: COLOR.ink })
    )
    PEOPLE.forEach((name, person) => {
      const y = SMALL.y[person] + (DEPTH * SMALL.row) / 2 + 4
      out += fade(phase(time, FAMILY + 0.25 * person, FAMILY + 0.25 * person + 0.5), label(8, y, name, { color: COLOR.ink }))
    })
    out += fade(
      phase(time, FAMILY + 0.8, FAMILY + 1.3),
      area(box(LEFT, 262, CELL * 0.88, 8), COLOR.ink) + label(LEFT + 13, 271, { en: 'Differs from the reference', ko: '표준 유전체와 다른 글자' })
    )
    out += fade(
      phase(time, decided(0), decided(0) + 0.4),
      area(`M${LEFT + 3} 281l3.8 6.6h-7.6z`, COLOR.pink) +
        label(LEFT + 13, 289, { en: 'New variant in the child', ko: '자녀에게만 있는 새 변이' }) +
        line('M294 281.4l5.2 5.2m0 -5.2l-5.2 5.2', COLOR.dim, 1.4) +
        label(306, 289, { en: 'Candidate ruled out', ko: '제외한 후보' })
    )
    return out
  }

  return {
    seconds: END,
    draw: (time) => notes(time) + shortReads(time) + longReads(time) + assembly(time) + family(time),
    caption(time) {
      if (time < LONG_READS) return { en: 'Short reads that fit many places in the repeat', ko: '짧은 조각으로는 자리를 정할 수 없는 반복 구간' }
      if (time < ASSEMBLE) return { en: 'Long reads that reach past the repeat', ko: '반복 구간을 넘어서까지 읽은 긴 조각' }
      if (time < FAMILY) return { en: 'New variant candidates in the genome assembled from long reads', ko: '긴 조각을 이어 맞춘 유전체와 새 변이 후보' }
      if (time < decided(sites.length - 1) + 0.4)
        return { en: 'Each candidate checked in the reads of the whole family', ko: '부모와 자녀의 조각에서 하나씩 확인하는 후보' }
      return { en: 'New variants confirmed, even inside the repeat', ko: '반복 구간에서도 찾은 자녀의 새 변이' }
    },
  }
}
