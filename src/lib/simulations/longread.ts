/**
 * De novo variant discovery with long reads, after A2Denovo (Lee et al., 2026).
 *
 * A synthetic genome holds a tandem repeat. Short reads of the child are compared with
 * every position of the reference; reads that fit several places equally well are set
 * aside. Long reads are assembled without the reference: reads of one haplotype are joined
 * where they overlap, and every overlap reaches past the repeat. The two assembled
 * haplotypes are then compared with the reference, which gives candidate variants, some of
 * them false. Last, the long reads of the family are aligned to the reference, and a
 * logistic regression trained on simulated candidates keeps those that the reads of the
 * child support and the reads of the parents do not.
 */
import {
  COLOR, area, box, clamp, label, line, mix, n1, phase, phaseInOut, phaseOut, range, shuffle, type Bilingual,
  type Random, type Scene,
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
/** The reads before and during assembly, when the reference is hidden. */
const LOOSE = { middle: 142, row: 16, h: 9, gap: 2 }
const JOINED = { middle: 142, row: 13, h: 9, gap: 2 }
const TILES = 5
const OVERLAP = 6

/** Start times in seconds. */
const LONG_READS = 6
const ASSEMBLE = 8.4
const MERGE = 12.4
const COMPARE = 13.4
const CANDIDATES = 14.3
const FAMILY = 15.8
const CHECK = 17.4
const EACH = 0.6
const END = 23.9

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

/** A read of one haplotype, and where it overlaps the reads joined before it. */
interface Link { from: number; to: number; letters: number[]; haplotype: number; overlap: [number, number] | null }

/** Joins reads of one haplotype by their overlaps. Null when an overlap is too short or lies inside the repeat. */
function assemble(reads: Array<Omit<Link, 'overlap'>>): Link[] | null {
  let end = 0
  const links = reads.map((read, i): Link => {
    const overlap: Link['overlap'] = i ? [read.from, Math.min(end, read.to)] : null
    end = Math.max(end, read.to)
    return { ...read, overlap }
  })
  const sound = links.every(
    ({ overlap }) => !overlap || (overlap[1] - overlap[0] >= OVERLAP && !(overlap[0] >= REPEAT.from && overlap[1] <= REPEAT.to))
  )
  return sound && links[0].from === 0 && end === BASES ? links : null
}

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

  // Whole reads that tile each haplotype of the child, for the assembly.
  const chains = [0, 1].map((haplotype) =>
    assemble(
      range(TILES).map((i) => {
        const size = length()
        const even = (i * (BASES - size)) / (TILES - 1)
        const from = i === 0 || i === TILES - 1 ? even : Math.round(even + 4 * (random() - 0.5))
        return { from, to: from + size, haplotype, letters: range(size).map((k) => base(CHILD, haplotype, from + k)) }
      })
    )
  )
  const clear =
    sites.length === 8 &&
    chains.every((links) => links !== null) &&
    sites.every((s, k) => {
      const [father, mother, child] = support[k]
      if (s.kind === 'new') return kept[k] && child >= 3 && father + mother === 0
      if (s.kind === 'false') return !kept[k] && child + father + mother === 0
      return !kept[k] && child >= 2 && (s.kind === 'father' ? father : mother) >= 2
    })
  return { reference: reference.slice(MARGIN, MARGIN + BASES), sites, shortReads, long, chains: chains.map((links) => links ?? []), kept, clear }
}

export function create(random: Random): Scene {
  const weights = train(random)
  let sim = simulate(random, weights)
  for (let i = 0; i < 300 && !sim.clear; i++) sim = simulate(random, weights)
  const { reference, sites, long, chains, kept } = sim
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

  // Before assembly the long reads lie in random order and places.
  const free: number[] = []
  const links = shuffle(chains.flat(), random).map((link) => {
    const length = link.to - link.from
    let row = free.findIndex((used) => used + length <= BASES)
    if (row < 0) row = free.push(0) - 1
    const x = free[row]
    free[row] += length + LOOSE.gap
    return { ...link, x, row, chain: chains[link.haplotype].indexOf(link) }
  })
  const slack = free.map((used) => random() * Math.max(0, BASES - used + LOOSE.gap))
  const looseY = (row: number) => LOOSE.middle + (row - free.length / 2) * LOOSE.row

  // During assembly each haplotype grows from left to right, one read per line.
  const lines = chains[0].length + chains[1].length + JOINED.gap
  const joinedY = (haplotype: number, chain: number) =>
    JOINED.middle + (chain + (haplotype ? chains[0].length + JOINED.gap : 0) - lines / 2) * JOINED.row
  const contigY = [0, 1].map((h) => joinedY(h, (chains[h].length - 1) / 2))
  const step = (MERGE - 0.9 - ASSEMBLE) / Math.max(chains[0].length, chains[1].length)
  const assembled = [0, 1].map((h) =>
    reference.map((l, b) => {
      const s = sites.find((v) => v.at === b && v.haplotype === h)
      return s ? s.alt : l
    })
  )
  const decided = (k: number) => CHECK + EACH * k + 0.3

  function shortReads(time: number): string {
    const shown = 1 - phaseInOut(time, LONG_READS - 0.3, LONG_READS + 0.25)
    if (shown <= 0) return ''
    const fills = blank()
    order.forEach((i, k) => {
      const read = short[i]
      const start = 0.4 + 0.058 * k
      if (time < start) return
      const rise = phaseOut(time, start, start + 0.7)
      const home = LARGE.y + read.row * LARGE.row
      let from = mix(scatter[i].x, read.from, rise)
      let y = mix(266, home, rise)
      const slot = lost.indexOf(i)
      if (slot >= 0) {
        // Try another place that fits just as well, then leave the pile.
        const others = read.places.filter((p) => p !== read.from)
        from = mix(from, others[Math.floor(scatter[i].hop * others.length)], phaseInOut(time, start + 0.8, start + 1.1))
        const drop = phaseInOut(time, start + 1.25, start + 1.8)
        from = mix(from, (slot % TRAY.perRow) * (SHORT + 1), drop)
        y = mix(y, TRAY.y + Math.floor(slot / TRAY.perRow) * TRAY.row, drop)
      }
      strip(read.letters, from, y, LARGE.h, fills, SHORT, 0.45)
    })
    const named = phaseOut(time, 3.9, 4.4)
    const rows = Math.ceil(lost.length / TRAY.perRow)
    return fade(
      shown,
      paint(fills) +
        fade(named, label(LEFT, TRAY.y + rows * TRAY.row + 15, { en: 'Reads that fit more than one place', ko: '자리를 정하지 못한 조각' }, { role: 'meta' }))
    )
  }

  function longReads(time: number): string {
    if (time < LONG_READS || time >= MERGE + 0.7) return ''
    const fills = blank()
    let boxes = ''
    links.forEach((link, k) => {
      const start = LONG_READS + 0.2 + 0.06 * k
      const shown = Math.round(link.letters.length * clamp((time - start) / 0.8))
      const at = ASSEMBLE + step * link.chain
      const join = phaseInOut(time, at, at + 0.6)
      const merge = phaseInOut(time, MERGE, MERGE + 0.7)
      const line = joinedY(link.haplotype, link.chain)
      const y = mix(mix(looseY(link.row), line, join), contigY[link.haplotype], merge)
      strip(link.letters, mix(link.x + slack[link.row], link.from, join), y, mix(LOOSE.h, ASSEMBLY.h, merge), fills, shown, 0.45)
      // Outline the shared letters while the read is being joined.
      const seen = phaseOut(time, at + 0.4, at + 0.6) * (1 - phaseOut(time, at + step + 0.4, at + step + 0.7))
      if (link.overlap && seen > 0) {
        const [from, to] = link.overlap
        boxes += area(box(X(from) - 2, line - JOINED.row - 2, (to - from) * CELL + 3, JOINED.row + JOINED.h + 4), 'none', `stroke="${COLOR.pink}" stroke-width="1.3" opacity="${seen.toFixed(2)}"`)
      }
    })
    return paint(fills) + boxes
  }

  function assembly(time: number): string {
    if (time < MERGE + 0.7) return ''
    const rise = phase(time, COMPARE, COMPARE + 0.7)
    const quiet = 1 - 0.62 * phase(time, CANDIDATES, CANDIDATES + 0.5)
    const fills = blank()
    assembled.forEach((letters, h) => strip(letters, 0, mix(contigY[h], ASSEMBLY.y[h], rise), ASSEMBLY.h, fills))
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
    return out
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
    // Assembly does not use the reference, so it leaves the picture until the comparison.
    const used = 1 - phase(time, LONG_READS - 0.3, LONG_READS + 0.2) + phase(time, COMPARE + 0.2, COMPARE + 0.8)
    let out = fade(
      used,
      area(box(X(REPEAT.from), REFERENCE.y - 3, (REPEAT.to - REPEAT.from) * CELL, 224), COLOR.faint, 'fill-opacity="0.16"') +
        paint(fills) +
        line(`M${X(REPEAT.from)} 24v-4H${X(REPEAT.to) - 1}v4`, COLOR.soft, 1.1) +
        label(middle, 14, { en: 'Repeated sequence', ko: '반복 구간' }, { anchor: 'middle', role: 'meta' }) +
        label(8, REFERENCE.y + 9, { en: 'Reference', ko: '표준 유전체' }, { role: 'meta' })
    )
    const early = phaseOut(time, 0.2, 0.6) * (1 - phaseOut(time, MERGE, MERGE + 0.5))
    out += fade(
      early,
      label(8, 118, { en: "Child's", ko: '자녀의' }, { color: COLOR.ink, role: 'head' }) + label(8, 134, { en: 'DNA reads', ko: 'DNA 조각' }, { color: COLOR.ink, role: 'head' })
    )
    out += fade(
      phaseOut(time, MERGE + 0.5, MERGE + 0.9),
      label(8, mix(JOINED.middle, ASSEMBLY.y[0] + 13, phaseInOut(time, COMPARE, COMPARE + 0.7)), { en: 'Assembled', ko: '조립한 유전체' }, { color: COLOR.ink, role: 'head' })
    )
    out += fade(
      phaseOut(time, ASSEMBLE + 0.4, ASSEMBLE + 0.9) * (1 - phaseOut(time, MERGE, MERGE + 0.4)),
      area(box(LEFT, 281, 14, 8), 'none', `stroke="${COLOR.pink}" stroke-width="1.3"`) + label(LEFT + 21, 290, { en: 'Overlap', ko: '겹치는 부분' }, { color: COLOR.pink, role: 'meta' })
    )
    PEOPLE.forEach((name, person) => {
      const y = SMALL.y[person] + (DEPTH * SMALL.row) / 2 + 4
      out += fade(phaseOut(time, FAMILY + 0.25 * person, FAMILY + 0.25 * person + 0.5), label(8, y, name, { color: COLOR.ink, role: 'head' }))
    })
    out += fade(
      phaseOut(time, FAMILY + 0.8, FAMILY + 1.3),
      area(box(LEFT, 262, CELL * 0.88, 8), COLOR.ink) + label(LEFT + 13, 271, { en: 'Differs from the reference', ko: '표준 유전체와 다른 글자' }, { role: 'meta' })
    )
    out += fade(
      phaseOut(time, decided(0), decided(0) + 0.4),
      area(`M${LEFT + 3} 281l3.8 6.6h-7.6z`, COLOR.pink) +
        label(LEFT + 13, 289, { en: 'New variant in the child', ko: '자녀에게만 있는 새 변이' }, { role: 'meta' }) +
        line('M294 281.4l5.2 5.2m0 -5.2l-5.2 5.2', COLOR.dim, 1.4) +
        label(306, 289, { en: 'Candidate ruled out', ko: '제외한 후보' }, { role: 'meta' })
    )
    return out
  }

  return {
    seconds: END,
    draw: (time) => notes(time) + shortReads(time) + longReads(time) + assembly(time) + family(time),
    caption(time) {
      if (time < LONG_READS) return { en: 'Short reads that fit many places in the repeat', ko: '짧은 조각으로는 자리를 정할 수 없는 반복 구간' }
      if (time < ASSEMBLE) return { en: 'Long reads that are longer than the repeat', ko: '반복 구간보다 긴 DNA 조각' }
      if (time < COMPARE) return { en: 'Assembly: long reads joined where they overlap', ko: '조립: 겹치는 부분끼리 이어 맞추는 긴 조각' }
      if (time < FAMILY) return { en: 'Assembled genome compared with the reference', ko: '조립한 유전체를 표준 유전체와 비교해 찾은 새 변이 후보' }
      if (time < decided(sites.length - 1) + 0.4)
        return { en: 'Alignment: candidates checked in the reads of the family', ko: '정렬: 가족의 긴 조각을 표준 유전체에 맞추어 확인하는 후보' }
      return { en: 'New variants confirmed, even inside the repeat', ko: '반복 구간에서도 찾은 자녀의 새 변이' }
    },
  }
}
