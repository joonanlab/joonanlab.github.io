/**
 * De novo variant discovery with long reads, after A2Denovo (Lee et al., 2026, Genome Medicine).
 *
 * 1. Short reads in tandem repeats: child short reads are matched against every position of a
 *    synthetic reference holding a tandem repeat; multi-mapping reads cannot be placed uniquely
 *    and drop out, leaving an unresolved coverage gap over the repeat.
 * 2. Reference-free long-read haplotype assembly: long reads (14-18 kb) spanning past both edges
 *    of the repeat are joined where they overlap without using the reference, forming two
 *    continuous haplotype contigs (Hap 1, Hap 2).
 * 3. Candidate discovery & method trade-off: comparing assembled haplotypes with the reference
 *    reveals candidate variants inside and outside the repeat, motivating A2Denovo to combine
 *    assembly sensitivity with reference-alignment accuracy.
 * 4. A2Denovo family alignment & logistic classification: aligned long reads of Father, Mother,
 *    and Child inspect every candidate, and a logistic regression trained on simulated allele
 *    shares scores P(de novo) to confirm child-only de novo variants (including inside the repeat)
 *    while excluding inherited and false assembly calls.
 * 5. Cohort findings & clinical scope: across 15 individuals in 4 Korean families (7 children),
 *    long reads find ~9% more small de novo variants than short reads, 73% of long-read-only
 *    variants lie in hard-to-read regions such as repeats, and A2Denovo predicts 30 more. Some
 *    variants fall in autism-linked genes with unknown functional effects and 0 confirmed causes,
 *    opening previously excluded regions for autism and rare disease research.
 */
import {
  COLOR, HALO, area, clamp, label, line, mix, n1, phase, phaseInOut, phaseOut, placeMotif, range, shuffle,
  type Bilingual, type Random, type Scene,
} from './core'
import { dot, fit, sigmoid, type Row } from './logistic'
import { MOTIF_PERSON_BUST } from './motifs/common'

const MONO = 'font-family:var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)'

const DEFS =
  MOTIF_PERSON_BUST +
  `<pattern id="longread-repeat-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
  `<line x1="0" y1="0" x2="0" y2="6" stroke="${COLOR.faint}" stroke-width="1.2" stroke-opacity="0.55"/>` +
  `</pattern>` +
  `<linearGradient id="longread-rail-fade" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `<stop offset="12%" stop-color="${COLOR.faint}" stop-opacity="0.9"/>` +
  `<stop offset="88%" stop-color="${COLOR.faint}" stop-opacity="0.9"/>` +
  `<stop offset="100%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `</linearGradient>` +
  `<radialGradient id="longread-glow-pink" cx="50%" cy="50%" r="50%">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0.28"/>` +
  `<stop offset="70%" stop-color="${COLOR.pink}" stop-opacity="0.06"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0"/>` +
  `</radialGradient>`

const BASES = 60
/** Bases simulated on each side of the window so reads can extend past edges. */
const MARGIN = 40
const REPEAT = { from: 20, to: 40, unit: 4 }
const DEPTH = 6
const SHORT = 7
const LONG = [26, 35]
const READ_ERROR = 0.01
const TILES = 5
const OVERLAP = 6

const LEFT = 104
const CELL = 5.8
const CARD = { x: 14, y: 46, w: 452, hMain: 214, hFam: 200 }

const REF_ACT1 = { y: 68, h: 8 }
const SHORT_PILE = { y: 88, row: 11.5, h: 7.8 }
const TRAY = { y: 186, row: 12.5, perRow: 7 }

const LOOSE = { y0: 76, row: 15.5, h: 8.2, gap: 2 }
const HAP_LADDER = { topY: 74, botY: 168, row: 14, h: 8.2 }
const MERGED_Y = [104, 198]

const REF_ACT3 = { y: 60, h: 6 }
const ASM_ACT3 = { y: [71.5, 82.5], h: 5.5 }
const MARKER_Y = 97.5
const FAM_PILE = { y: [110, 151, 192], row: 5.0, h: 3.6 }

/** Timeline in seconds (~38.0s = ~1.59x of original 23.9s). */
const LONG_READS = 7.4
const ASSEMBLE = 9.6
const MERGE = 13.6
const COMPARE = 15.4
const TRADEOFF = 17.0
const FAMILY = 19.6
const CHECK = 21.4
const EACH = 0.8
const CHECK_END = CHECK + EACH * 8 // 27.8
const RESULTS = 29.2
const COHORT_A2 = 33.4
const END = 38.0

const PEOPLE: Bilingual[] = [
  { en: 'Father', ko: '아버지' },
  { en: 'Mother', ko: '어머니' },
  { en: 'Child', ko: '자녀' },
]
const CHILD = 2

type Kind = 'new' | 'father' | 'mother' | 'false'
interface Site { at: number; alt: number; kind: Kind; haplotype: number }
interface Read { from: number; to: number; row: number; haplotype: number }
interface Link { from: number; to: number; letters: number[]; haplotype: number; overlap: [number, number] | null }

const X = (base: number) => LEFT + base * CELL
const LEVELS = [0.16, 0.36, 0.62, 0.92]

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  if (w <= 0 || h <= 0) return ''
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

/** Joins reads of one haplotype by overlaps; null when an overlap is too short or lies inside the repeat. */
function assemble(reads: Array<Omit<Link, 'overlap'>>): Link[] | null {
  let end = 0
  const links = reads.map((read, i): Link => {
    const overlap: Link['overlap'] = i ? [read.from, Math.min(end, read.to)] : null
    end = Math.max(end, read.to)
    return { ...read, overlap }
  })
  const sound = links.every(
    ({ overlap }) =>
      !overlap ||
      (overlap[1] - overlap[0] >= OVERLAP && !(overlap[0] >= REPEAT.from && overlap[1] <= REPEAT.to))
  )
  return sound && links[0].from === 0 && end === BASES ? links : null
}

/** Logistic regression weights for [1, child_share, father_share, mother_share] fitted to simulated candidates. */
function train(random: Random): Row {
  const draw = (rate: number) => range(DEPTH).filter(() => random() < rate).length / DEPTH
  const answers = range(160).map((i) => (i % 2 ? 1 : 0))
  const shares = answers.map((yes, i) => {
    const parent = !yes && i % 4 === 0 ? (random() < 0.5 ? 1 : 2) : 0
    return [
      1,
      draw(yes || parent ? 0.5 : READ_ERROR),
      draw(parent === 1 ? 0.5 : READ_ERROR),
      draw(parent === 2 ? 0.5 : READ_ERROR),
    ]
  })
  return fit(shares, answers, [0, 0, 0, 0], [1200], 2.5, 0.0005)[0]
}

/** Rows of reads laid end to end, covering every base once per row. */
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
      haplotype: kinds[i] === 'father' ? 0 : kinds[i] === 'mother' ? 1 : random() < 0.7 ? 0 : 1,
    }))
  const sites = [
    ...place(inside, spots(REPEAT.from + 1, REPEAT.to - 1, 4)),
    ...place(shuffle(outside, random), flank),
  ].sort((a, b) => a.at - b.at)

  const carries = (person: number, haplotype: number, s: Site) =>
    person === CHILD
      ? s.kind !== 'false' && s.haplotype === haplotype
      : haplotype === 0 && s.kind === (person === 0 ? 'father' : 'mother')

  const base = (person: number, haplotype: number, at: number) => {
    const s = sites.find((v) => v.at === at)
    return s && carries(person, haplotype, s) ? s.alt : reference[at + MARGIN]
  }

  const shortReads = () =>
    pile(random, () => SHORT).map((r) => {
      const letters = range(SHORT).map((i) => base(CHILD, r.haplotype, r.from + i))
      const misses = range(reference.length - SHORT).map((s) =>
        letters.reduce((m, l, i) => m + (l === reference[s + i] ? 0 : 1), 0)
      )
      const best = Math.min(...misses)
      const places = range(misses.length)
        .filter((s) => misses[s] === best)
        .map((s) => s - MARGIN)
      return { ...r, letters, places }
    })

  const length = () => LONG[0] + Math.floor(random() * (LONG[1] - LONG[0]))
  const long = PEOPLE.map((_, person) =>
    pile(random, length).map((r) => ({
      ...r,
      letters: range(r.to - r.from).map((i) => base(person, r.haplotype, r.from + i)),
      alt: sites.map(
        (s) => s.at >= r.from && s.at < r.to && carries(person, r.haplotype, s) !== (random() < READ_ERROR)
      ),
    }))
  )
  const support = sites.map((_, k) => long.map((reads) => reads.filter((r) => r.alt[k]).length))
  const probs = support.map(([father, mother, child]) =>
    sigmoid(dot(weights, [1, child / DEPTH, father / DEPTH, mother / DEPTH]))
  )
  const kept = probs.map((p) => p > 0.5)

  const chains = [0, 1].map((haplotype) =>
    assemble(
      range(TILES).map((i) => {
        const size = length()
        const even = (i * (BASES - size)) / (TILES - 1)
        const from = i === 0 || i === TILES - 1 ? even : Math.round(even + 4 * (random() - 0.5))
        return {
          from,
          to: from + size,
          haplotype,
          letters: range(size).map((k) => base(CHILD, haplotype, from + k)),
        }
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

  return {
    reference: reference.slice(MARGIN, MARGIN + BASES),
    sites,
    shortReads,
    long,
    support,
    probs,
    chains: chains.map((links) => links ?? []),
    kept,
    clear,
  }
}

export function create(random: Random): Scene {
  const weights = train(random)
  let sim = simulate(random, weights)
  for (let i = 0; i < 300 && !sim.clear; i++) sim = simulate(random, weights)
  const { reference, sites, long, support, probs, chains, kept } = sim
  const short = sim.shortReads()

  const order = shuffle(range(short.length), random)
  const lost = order.filter((i) => short[i].places.length > 1)
  const scatter = short.map(() => ({ x: random() * (BASES - SHORT), hop: random() }))

  // Before assembly, long reads lie in random loose rows.
  const free: number[] = []
  const links = shuffle(chains.flat(), random).map((link) => {
    const len = link.to - link.from
    let row = free.findIndex((used) => used + len <= BASES)
    if (row < 0) row = free.push(0) - 1
    const x = free[row]
    free[row] += len + LOOSE.gap
    return { ...link, x, row, chain: chains[link.haplotype].indexOf(link) }
  })
  const slack = free.map((used) => random() * Math.max(0, BASES - used + LOOSE.gap))
  const looseY = (row: number) => LOOSE.y0 + row * LOOSE.row
  const joinedY = (haplotype: number, chain: number) =>
    (haplotype === 0 ? HAP_LADDER.topY : HAP_LADDER.botY) + chain * HAP_LADDER.row

  const step = (MERGE - 0.85 - ASSEMBLE) / TILES
  const assembled = [0, 1].map((h) =>
    reference.map((l, b) => {
      const s = sites.find((v) => v.at === b && v.haplotype === h)
      return s ? s.alt : l
    })
  )
  const decided = (k: number) => CHECK + EACH * k + 0.52

  /** Renders a sequence strip with rounded base tiles and an optional subtle capsule backing. */
  function stripRects(
    letters: number[],
    from: number,
    y: number,
    h: number,
    {
      shown = letters.length,
      color = COLOR.ink,
      capsule = false,
      capsuleStroke = '',
      endTrim = 0.84,
      opacity = 1,
    }: {
      shown?: number
      color?: string
      capsule?: boolean
      capsuleStroke?: string
      endTrim?: number
      opacity?: number
    } = {}
  ): string {
    if (shown <= 0 || opacity <= 0) return ''
    const firstVis = Math.max(0, Math.ceil(-0.5 - from))
    const lastVis = Math.min(shown - 1, Math.floor(BASES - 0.5 - from))
    if (lastVis < firstVis) return ''
    let out = ''
    if (capsule) {
      const x0 = X(from + firstVis) - 1
      const w = (lastVis - firstVis + 1) * CELL + 0.6
      const strokeAttr = capsuleStroke ? ` stroke="${capsuleStroke}" stroke-width="0.9" stroke-opacity="0.72"` : ''
      out += rbox(x0, y - 0.6, w, h + 1.2, 2.2, COLOR.faint, `fill-opacity="0.24"${strokeAttr}`)
    }
    for (let i = firstVis; i <= lastVis; i++) {
      const at = from + i
      const w = CELL * (i === letters.length - 1 ? endTrim : 0.84)
      out += rbox(X(at), y, w, h, 1.1, color, `fill-opacity="${(LEVELS[letters[i]] * opacity).toFixed(2)}"`)
    }
    return out
  }

  /** Compact rounded header pill at top-right. */
  function topPill(text: Bilingual, accent: string, w = 114): string {
    const x = 466 - w
    return (
      rbox(
        x,
        12,
        w,
        18,
        9,
        accent,
        `fill-opacity="0.14" stroke="${accent}" stroke-opacity="0.55" stroke-width="0.85"`
      ) +
      label(x + w / 2, 24.3, text, {
        anchor: 'middle',
        color: accent === COLOR.pink ? COLOR.pink : COLOR.ink,
        extra: 'style="font-size:9.6px;font-weight:600"',
      })
    )
  }

  /** Top title, subtitle, and badge pill for Acts 1-4. */
  function headerEarly(time: number): string {
    const outOp = 1 - phaseInOut(time, RESULTS - 0.45, RESULTS + 0.15)
    if (outOp <= 0) return ''

    const a1 = 1 - phaseInOut(time, LONG_READS - 0.35, LONG_READS + 0.2)
    const a2 = phaseInOut(time, LONG_READS - 0.2, LONG_READS + 0.3) * (1 - phaseInOut(time, COMPARE - 0.25, COMPARE + 0.25))
    const a3 = phaseInOut(time, COMPARE - 0.15, COMPARE + 0.3) * (1 - phaseInOut(time, FAMILY - 0.25, FAMILY + 0.25))
    const a4 = phaseInOut(time, FAMILY - 0.15, FAMILY + 0.3)

    const block = (op: number, title: Bilingual, sub: Bilingual, pill: Bilingual, accent: string, pillW = 116) =>
      fade(
        op,
        label(14, 23, title, { color: COLOR.ink, role: 'head' }) +
          label(14, 38, sub, { color: COLOR.soft, role: 'meta' }) +
          topPill(pill, accent, pillW)
      )

    return fade(
      outOp,
      block(
        a1,
        { en: 'Short reads in a repeat region', ko: '반복 구간의 숏리드 정렬' },
        { en: '4 Korean families (15 people) unsolved by short reads', ko: '숏리드로 원인을 찾지 못한 한국인 네 가족 15명' },
        { en: 'Short read ~150 bp', ko: '숏리드 ~150 bp' },
        COLOR.soft,
        112
      ) +
        block(
          a2,
          { en: 'Reference-free haplotype assembly', ko: '표준 유전체 없는 롱리드 조립' },
          { en: 'Long reads (14-18 kb) span past the repeat into flanks', ko: '14~18 kb 롱리드가 반복 구간 양옆까지 걸쳐 이어짐' },
          { en: 'Long read 14-18 kb', ko: '롱리드 14~18 kb' },
          COLOR.pink,
          114
        ) +
        block(
          a3,
          { en: 'Candidate variants from assembly', ko: '조립 유전체에서 변이 후보 추출' },
          { en: 'Comparing assembled haplotypes with the reference genome', ko: '조립한 두 염색체를 표준 유전체와 대조해 후보 탐색' },
          { en: 'Assembly vs Ref', ko: '조립 vs 표준' },
          COLOR.ink,
          106
        ) +
        block(
          a4,
          { en: 'A2Denovo family read verification', ko: 'A2Denovo 가족 정렬 리드 검증' },
          { en: 'Checking assembly candidates in aligned trio long reads', ko: '부모와 자녀의 정렬된 롱리드로 후보 변이 판별' },
          { en: 'A2Denovo model', ko: 'A2Denovo 판별' },
          COLOR.pink,
          108
        )
    )
  }

  /** Shared genomic frame, repeat zone shading, and reference track for Acts 1-4. */
  function genomicFrame(time: number): string {
    const outOp = 1 - phaseInOut(time, RESULTS - 0.45, RESULTS + 0.15)
    if (outOp <= 0) return ''

    const famMode = phaseInOut(time, FAMILY - 0.35, FAMILY + 0.3)
    const cardH = mix(CARD.hMain, CARD.hFam, famMode)
    const repX = X(REPEAT.from)
    const repW = (REPEAT.to - REPEAT.from) * CELL
    const repMid = repX + repW / 2

    const refVis =
      (1 - phaseInOut(time, LONG_READS - 0.35, LONG_READS + 0.2)) +
      phaseInOut(time, COMPARE + 0.1, COMPARE + 0.7)
    const ghostVis =
      phaseInOut(time, LONG_READS + 0.1, LONG_READS + 0.6) *
      (1 - phaseInOut(time, COMPARE, COMPARE + 0.5))

    const refY = time < COMPARE - 0.1 ? REF_ACT1.y : REF_ACT3.y
    const refH = time < COMPARE - 0.1 ? REF_ACT1.h : REF_ACT3.h
    const bandTop = time < COMPARE - 0.1 ? 64 : 57
    const bandH = time < LONG_READS
      ? 104
      : time < FAMILY
        ? 52
        : 169

    let out = rbox(
      CARD.x,
      CARD.y,
      CARD.w,
      cardH,
      6,
      COLOR.faint,
      `fill-opacity="0.12" stroke="${COLOR.faint}" stroke-width="0.9"`
    )

    // Repeat region shading (visible with reference in Acts 1, 3, 4)
    const refLabelExtra = time < COMPARE - 0.1 ? '' : 'style="font-size:9.2px"'
    const refLabelY = time < COMPARE - 0.1 ? refY + refH - 0.5 : refY + refH + 0.2
    out += fade(
      clamp(refVis),
      rbox(repX - 1, bandTop, repW + 2, bandH, 3, 'url(#longread-repeat-hatch)', `stroke="${COLOR.faint}" stroke-opacity="0.55" stroke-width="0.7"`) +
        line(`M${n1(repX)} ${bandTop - 1}v-3H${n1(repX + repW)}v3`, COLOR.soft, 0.95, 'opacity="0.75"') +
        label(repMid, bandTop - 5.5, { en: 'Repeated sequence', ko: '반복 구간' }, {
          anchor: 'middle',
          color: COLOR.soft,
          extra: 'style="font-size:9.2px;font-weight:500"',
        }) +
        label(24, refLabelY, { en: 'Reference', ko: '표준 유전체' }, { color: COLOR.soft, role: 'meta', extra: refLabelExtra }) +
        stripRects(reference, 0, refY, refH, { color: COLOR.ink })
    )

    // Subtle repeat span guide during reference-free assembly (Act 2)
    out += fade(
      ghostVis,
      line(`M${n1(repX)} 66V250M${n1(repX + repW)} 66V250`, COLOR.dim, 0.85, 'stroke-dasharray="3 3" opacity="0.5"') +
        rbox(repX, 66, repW, 184, 2, COLOR.faint, 'fill-opacity="0.08"') +
        label(repMid, 58, { en: 'Repeat span (no reference used)', ko: '반복 구간 너비 (표준 유전체 미사용)' }, {
          anchor: 'middle',
          color: COLOR.soft,
          extra: 'style="font-size:9.5px" opacity="0.82"',
        })
    )

    return fade(outOp, out)
  }

  /** Act 1: Short reads attempting to map; multi-mapping reads bounce to ambiguous tray, leaving a gap. */
  function act1ShortReads(time: number): string {
    const shown = 1 - phaseInOut(time, LONG_READS - 0.35, LONG_READS + 0.2)
    if (shown <= 0) return ''

    let readsMarkup = ''
    let droppedCount = 0

    order.forEach((i, k) => {
      const read = short[i]
      const start = 0.25 + 0.062 * k
      if (time < start) return
      const rise = phaseOut(time, start, start + 0.65)
      const home = SHORT_PILE.y + read.row * SHORT_PILE.row
      let from = mix(scatter[i].x, read.from, rise)
      let y = mix(248, home, rise)
      const slot = lost.indexOf(i)
      let stroke = ''
      let op = 1
      if (slot >= 0) {
        const others = read.places.filter((p) => p !== read.from)
        const hop = phaseInOut(time, start + 0.72, start + 1.08)
        if (others.length > 0) {
          from = mix(from, others[Math.floor(scatter[i].hop * others.length)], hop)
        }
        const drop = phaseInOut(time, start + 1.22, start + 1.78)
        if (drop > 0.65) droppedCount++
        from = mix(from, (slot % TRAY.perRow) * (SHORT + 1.2) + 0.5, drop)
        y = mix(y, TRAY.y + Math.floor(slot / TRAY.perRow) * TRAY.row, drop)
        if (hop > 0.15) stroke = COLOR.pink
        op = mix(1, 0.78, drop)
      }
      readsMarkup += stripRects(read.letters, from, y, SHORT_PILE.h, {
        shown: SHORT,
        capsule: true,
        capsuleStroke: stroke,
        endTrim: 0.68,
        opacity: op,
      })
    })

    const trayIn = phaseOut(time, 2.2, 2.8)
    const gapIn = phaseOut(time, 4.4, 5.1)
    const repX = X(REPEAT.from)
    const repW = (REPEAT.to - REPEAT.from) * CELL

    const gapCallout = fade(
      gapIn,
      rbox(
        repX + 3,
        SHORT_PILE.y - 2,
        repW - 6,
        DEPTH * SHORT_PILE.row + 2,
        4,
        COLOR.bg,
        `fill-opacity="0.45" stroke="${COLOR.pink}" stroke-width="1" stroke-dasharray="3 3" stroke-opacity="0.72"`
      ) +
        rbox(repX + repW / 2 - 46, 113, 92, 18, 9, COLOR.bg, `stroke="${COLOR.pink}" stroke-width="0.9" stroke-opacity="0.8"`) +
        label(repX + repW / 2, 125.2, { en: 'Unresolved gap', ko: '해독 공백 발생' }, {
          anchor: 'middle',
          color: COLOR.pink,
          extra: 'style="font-size:9.5px;font-weight:600"',
        })
    )

    const trayBox = fade(
      trayIn,
      line('M24 172H456', COLOR.faint, 0.85, 'opacity="0.7"') +
        rbox(LEFT - 2, 178, BASES * CELL + 4, 72, 5, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.dim}" stroke-opacity="0.4" stroke-width="0.85" stroke-dasharray="3 2"`) +
        label(24, 198, { en: 'Ambiguous', ko: '위치 미확정' }, { color: COLOR.pink, extra: 'style="font-size:11px;font-weight:600"' }) +
        label(24, 212, { en: 'short reads', ko: '숏리드 조각' }, { color: COLOR.soft, role: 'meta' }) +
        label(24, 231, { en: `${droppedCount} unplaced`, ko: `${droppedCount}개 보류` }, {
          color: COLOR.ink,
          role: 'meta',
          extra: `style="${MONO};font-size:9.6px;font-weight:600"`,
        })
    )

    const footer =
      label(14, 280, {
        en: 'Reads fitting multiple repeat copies cannot be placed uniquely',
        ko: '반복 구간 여러 곳에 똑같이 맞는 숏리드는 제자리를 정할 수 없음',
      }, { role: 'meta', color: COLOR.dim })

    return fade(
      shown,
      label(24, 116, { en: "Child's", ko: '자녀의' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
        label(24, 130, { en: 'short reads', ko: '숏리드' }, { color: COLOR.soft, role: 'meta' }) +
        trayBox +
        readsMarkup +
        gapCallout +
        footer
    )
  }

  /** Act 2: Reference-free long-read haplotype assembly. */
  function act2LongReads(time: number): string {
    if (time < LONG_READS - 0.1 || time >= MERGE + 0.75) return ''

    let readsMarkup = ''
    let overlaps = ''
    const hapLabelsIn = phaseOut(time, ASSEMBLE + 0.1, ASSEMBLE + 0.65)
    const mergeP = phaseInOut(time, MERGE, MERGE + 0.75)

    links.forEach((link, k) => {
      const start = LONG_READS + 0.15 + 0.08 * k
      const shownLen = Math.round(link.letters.length * clamp((time - start) / 0.75))
      const at = ASSEMBLE + step * link.chain
      const join = phaseInOut(time, at, at + 0.62)
      const yLine = joinedY(link.haplotype, link.chain)
      const y = mix(mix(looseY(link.row), yLine, join), MERGED_Y[link.haplotype], mergeP)
      const h = mix(LOOSE.h, ASM_ACT3.h + 1.4, mergeP)
      const from = mix(link.x + slack[link.row], link.from, join)

      readsMarkup += stripRects(link.letters, from, y, h, {
        shown: shownLen,
        capsule: true,
        endTrim: 0.72,
      })

      const seen =
        phaseOut(time, at + 0.36, at + 0.56) *
        (1 - phaseOut(time, at + step + 0.35, at + step + 0.65)) *
        (1 - mergeP)
      if (link.overlap && seen > 0) {
        const [oFrom, oTo] = link.overlap
        overlaps += rbox(
          X(oFrom) - 2,
          yLine - HAP_LADDER.row - 2,
          (oTo - oFrom) * CELL + 3.2,
          HAP_LADDER.row + HAP_LADDER.h + 4,
          3,
          COLOR.pink,
          `fill-opacity="${(0.10 * seen).toFixed(2)}" stroke="${COLOR.pink}" stroke-width="1.35" stroke-opacity="${seen.toFixed(2)}"`
        )
      }
    })

    const earlyLeft = fade(
      phaseOut(time, LONG_READS + 0.1, LONG_READS + 0.5) * (1 - hapLabelsIn),
      label(24, 146, { en: "Child's", ko: '자녀의' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
        label(24, 160, { en: 'long reads', ko: '롱리드' }, { color: COLOR.soft, role: 'meta' }) +
        label(24, 174, '14-18 kb', { color: COLOR.pink, role: 'meta', extra: `style="${MONO}"` })
    )

    const hapLeft = fade(
      hapLabelsIn,
      line('M24 156H456', COLOR.faint, 0.85, 'stroke-dasharray="3 3" opacity="0.7"') +
        label(24, mix(106, MERGED_Y[0] + 6, mergeP), { en: 'Hap 1', ko: '염색체 1' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
        label(24, mix(120, MERGED_Y[0] + 20, mergeP), { en: 'Paternal', ko: '부계 조립' }, { color: COLOR.soft, role: 'meta' }) +
        label(24, mix(200, MERGED_Y[1] + 6, mergeP), { en: 'Hap 2', ko: '염색체 2' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
        label(24, mix(214, MERGED_Y[1] + 20, mergeP), { en: 'Maternal', ko: '모계 조립' }, { color: COLOR.soft, role: 'meta' })
    )

    const overlapLegend = fade(
      phaseOut(time, ASSEMBLE + 0.25, ASSEMBLE + 0.7) * (1 - mergeP),
      rbox(14, 271, 14, 8.5, 2, COLOR.pink, `fill-opacity="0.14" stroke="${COLOR.pink}" stroke-width="1.2"`) +
        label(34, 279, { en: 'Overlap reaching past repeat', ko: '반복 구간 밖까지 겹치는 부분' }, { color: COLOR.pink, role: 'meta' })
    )

    const mergedNote = fade(
      mergeP,
      label(14, 280, {
        en: 'Two continuous haplotype contigs assembled without a reference',
        ko: '표준 유전체 없이 이어 맞춘 두 개의 연속 염색체 서열',
      }, { color: COLOR.soft, role: 'meta' })
    )

    const preNote = fade(
      phaseOut(time, LONG_READS + 0.15, LONG_READS + 0.55) * (1 - phaseOut(time, ASSEMBLE + 0.1, ASSEMBLE + 0.4)),
      label(14, 280, {
        en: 'Long reads span completely across the tandem repeat',
        ko: '롱리드 한 조각이 반복 구간 전체를 통과해 양끝을 연결함',
      }, { color: COLOR.dim, role: 'meta' })
    )

    return earlyLeft + hapLeft + readsMarkup + overlaps + preNote + overlapLegend + mergedNote
  }

  /** Acts 3-4 top: Assembled contigs rise under Reference, revealing 8 candidates & method trade-off. */
  function act3AssemblyAndTradeoff(time: number): string {
    const outOp = 1 - phaseInOut(time, RESULTS - 0.45, RESULTS + 0.15)
    if (time < MERGE + 0.75 || outOp <= 0) return ''

    const rise = phaseInOut(time, COMPARE, COMPARE + 0.75)
    const quiet = 1 - 0.58 * phase(time, COMPARE + 0.75, COMPARE + 1.25)

    let contigs = ''
    assembled.forEach((letters, h) => {
      const y = mix(MERGED_Y[h], ASM_ACT3.y[h], rise)
      const curH = mix(ASM_ACT3.h + 1.4, ASM_ACT3.h, rise)
      contigs += stripRects(letters, 0, y, curH, { color: COLOR.ink, opacity: quiet })
    })

    const hapFontSize = mix(11.5, 9.2, rise).toFixed(1)
    const hapTrackLabels =
      label(24, mix(MERGED_Y[0] + 6, ASM_ACT3.y[0] + 5.6, rise), { en: 'Hap 1', ko: '염색체 1' }, { color: COLOR.ink, role: 'meta', extra: `style="font-size:${hapFontSize}px;font-weight:600"` }) +
      fade(1 - rise, label(24, MERGED_Y[0] + 20, { en: 'Paternal', ko: '부계 조립' }, { color: COLOR.soft, role: 'meta' })) +
      label(24, mix(MERGED_Y[1] + 6, ASM_ACT3.y[1] + 5.6, rise), { en: 'Hap 2', ko: '염색체 2' }, { color: COLOR.ink, role: 'meta', extra: `style="font-size:${hapFontSize}px;font-weight:600"` }) +
      fade(1 - rise, label(24, MERGED_Y[1] + 20, { en: 'Maternal', ko: '모계 조립' }, { color: COLOR.soft, role: 'meta' })) +
      fade(1 - rise, line('M24 156H456', COLOR.faint, 0.85, 'stroke-dasharray="3 3" opacity="0.7"')) +
      fade(
        1 - rise,
        label(14, 280, {
          en: 'Two continuous haplotype contigs assembled without a reference',
          ko: '표준 유전체 없이 이어 맞춘 두 개의 연속 염색체 서열',
        }, { color: COLOR.soft, role: 'meta' })
      )

    // Candidate variant markers (8 total: 4 in repeat, 4 in flanks)
    let candMarkup = ''
    sites.forEach((s, k) => {
      const seen = phaseOut(time, COMPARE + 0.75 + 0.08 * k, COMPARE + 1.1 + 0.08 * k)
      if (seen <= 0) return
      const done = time >= decided(k)
      const x = X(s.at) + CELL * 0.42
      const isKept = kept[k]
      const isInherited = s.kind === 'father' || s.kind === 'mother'

      const cellFill = done ? (isKept ? COLOR.pink : COLOR.dim) : COLOR.ink
      const cellOp = done && !isKept ? 0.45 : 1
      const cell = rbox(X(s.at), ASM_ACT3.y[s.haplotype], CELL * 0.84, ASM_ACT3.h, 1.1, cellFill, `fill-opacity="${cellOp}"`)

      let mark = ''
      if (!done) {
        mark = area(`M${n1(x)} ${MARKER_Y - 3.6}l3.6 6.4h-7.2z`, COLOR.ink)
      } else if (isKept) {
        mark =
          `<circle cx="${n1(x)}" cy="${MARKER_Y}" r="8.5" fill="url(#longread-glow-pink)"/>` +
          area(`M${n1(x)} ${MARKER_Y - 3.8}l3.9 6.8h-7.8z`, COLOR.pink)
      } else if (isInherited) {
        mark = `<circle cx="${n1(x)}" cy="${MARKER_Y}" r="2.9" fill="${COLOR.bg}" stroke="${COLOR.soft}" stroke-width="1.35"/>`
      } else {
        mark = line(`M${n1(x - 2.4)} ${MARKER_Y - 2.4}l4.8 4.8m0 -4.8l-4.8 4.8`, COLOR.dim, 1.35)
      }

      candMarkup += fade(seen, cell + mark)
    })

    // Method trade-off diagram (Act 3b, between candidate discovery and family alignment)
    const tradeIn =
      phaseOut(time, TRADEOFF - 0.1, TRADEOFF + 0.45) *
      (1 - phaseInOut(time, FAMILY - 0.25, FAMILY + 0.2))
    let tradeMarkup = ''
    if (tradeIn > 0) {
      const bridgeIn = phaseOut(time, TRADEOFF + 0.55, TRADEOFF + 1.05)
      tradeMarkup = fade(
        tradeIn,
        line('M24 114H456', COLOR.faint, 0.85, 'opacity="0.7"') +
          // Left card: Assembly
          rbox(26, 124, 206, 78, 6, COLOR.faint, `fill-opacity="0.18" stroke="${COLOR.dim}" stroke-opacity="0.45" stroke-width="0.9"`) +
          label(38, 143, { en: 'Assembly', ko: '조립 (Assembly)' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
          `<circle cx="42" cy="161" r="2.2" fill="${COLOR.ink}"/>` +
          label(50, 164.5, { en: 'Finds variants inside repeats', ko: '반복 구간 변이까지 포착' }, { color: COLOR.soft, role: 'meta' }) +
          `<circle cx="42" cy="181" r="2.2" fill="${COLOR.pink}"/>` +
          label(50, 184.5, { en: 'Produces many false calls', ko: '잘못 찾은 위양성 후보 다수' }, { color: COLOR.pink, role: 'meta' }) +
          // Right card: Alignment
          rbox(248, 124, 206, 78, 6, COLOR.faint, `fill-opacity="0.18" stroke="${COLOR.dim}" stroke-opacity="0.45" stroke-width="0.9"`) +
          label(260, 143, { en: 'Alignment', ko: '정렬 (Alignment)' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
          `<circle cx="264" cy="161" r="2.2" fill="${COLOR.ink}"/>` +
          label(272, 164.5, { en: 'High read-level accuracy', ko: '오류가 적은 높은 정확도' }, { color: COLOR.soft, role: 'meta' }) +
          `<circle cx="264" cy="181" r="2.2" fill="${COLOR.dim}"/>` +
          label(272, 184.5, { en: 'Misses difficult repeat loci', ko: '읽기 어려운 구간 변이 누락' }, { color: COLOR.soft, role: 'meta' }) +
          // Converging connectors & A2Denovo pill
          fade(
            bridgeIn,
            line('M129 202V213H240V220M351 202V213H240', COLOR.pink, 1.15, 'opacity="0.75"') +
              rbox(78, 220, 324, 26, 13, COLOR.pink, `fill-opacity="0.15" stroke="${COLOR.pink}" stroke-opacity="0.7" stroke-width="1"`) +
              label(240, 236.5, {
                en: 'A2Denovo: check assembly candidates in aligned reads',
                ko: 'A2Denovo: 조립 후보를 가족의 정렬 리드에서 검증',
              }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' })
          )
      )
    }

    const act3Footer = fade(
      phaseOut(time, COMPARE + 0.6, COMPARE + 1.0) * (1 - phaseInOut(time, FAMILY - 0.2, FAMILY + 0.2)),
      label(14, 280, {
        en: '8 assembly candidates (4 inside repeat) ready for A2Denovo triage',
        ko: '조립에서 찾은 후보 8개(반복 구간 4개)를 A2Denovo로 검증 준비',
      }, { color: COLOR.dim, role: 'meta' })
    )

    return fade(outOp, hapTrackLabels + contigs + candMarkup + tradeMarkup + act3Footer)
  }

  /** Act 4: Trio aligned long reads + live A2Denovo logistic classifier readout. */
  function act4FamilyAndClassifier(time: number): string {
    const outOp = 1 - phaseInOut(time, RESULTS - 0.45, RESULTS + 0.15)
    if (time < FAMILY - 0.15 || outOp <= 0) return ''

    const inOp = phaseOut(time, FAMILY, FAMILY + 0.5)
    let guides = ''
    let readCapsules = ''
    let altTiles = ''

    // Active candidate index during scan
    let activeIdx = -1
    sites.forEach((_, k) => {
      if (time >= CHECK + EACH * k && time < CHECK + EACH * (k + 1)) activeIdx = k
    })

    // Vertical highlight columns for active / confirmed sites
    sites.forEach((s, k) => {
      const scanIn = phase(time, CHECK + EACH * k, CHECK + EACH * k + 0.18)
      const isKept = kept[k]
      const scanOut = isKept ? 1 : 1 - phase(time, decided(k) + 0.08, decided(k) + 0.36)
      const vis = scanIn * scanOut
      if (vis <= 0) return
      const isDone = time >= decided(k)
      const colFill = isDone && isKept ? COLOR.pink : COLOR.ink
      const colOp = isDone && isKept ? 0.15 * vis : 0.12 * vis
      guides += rbox(X(s.at) - 1.2, MARKER_Y + 6.5, CELL + 1.5, 119, 2, colFill, `fill-opacity="${colOp.toFixed(2)}"`)
    })

    // Trio aligned long reads (Father, Mother, Child)
    long.forEach((reads, person) => {
      reads.forEach((read, k) => {
        const start = FAMILY + 0.22 * person + 0.025 * k
        const from = Math.max(0, read.from)
        const to = mix(from, Math.min(BASES, read.to), phaseOut(time, start, start + 0.62))
        if (to <= from + 0.2) return
        const y = FAM_PILE.y[person] + read.row * FAM_PILE.row
        const w = (to - from) * CELL - 1.8
        readCapsules += rbox(X(from), y, w, FAM_PILE.h, 1.8, COLOR.faint, 'fill-opacity="0.72"')

        sites.forEach((s, n) => {
          if (!read.alt[n] || s.at >= to) return
          const done = time >= decided(n)
          const fill = !done ? COLOR.ink : kept[n] ? COLOR.pink : COLOR.ink
          const op = !done ? 0.95 : kept[n] ? 1 : 0.38
          altTiles += rbox(X(s.at), y, CELL * 0.84, FAM_PILE.h, 1, fill, `fill-opacity="${op.toFixed(2)}"`)
        })
      })
    })

    // Person icons & labels
    let peopleLabels = ''
    PEOPLE.forEach((name, person) => {
      const cy = FAM_PILE.y[person] + (DEPTH * FAM_PILE.row) / 2
      const pOp = phaseOut(time, FAMILY + 0.2 * person, FAMILY + 0.2 * person + 0.45)
      const tint = person === CHILD ? COLOR.pink : COLOR.soft
      peopleLabels += fade(
        pOp,
        placeMotif('m-person-bust', 25, cy - 1, 0.068, { color: tint }) +
          label(37, cy + 3.5, name, {
            color: person === CHILD ? COLOR.ink : COLOR.soft,
            extra: `style="font-size:11px;font-weight:${person === CHILD ? 600 : 500}"`,
          })
      )
    })

    // Subtle track separators & inline legend inside bottom of family card
    const dividers =
      line('M24 145H456', COLOR.faint, 0.75, 'opacity="0.6"') +
      line('M24 186H456', COLOR.faint, 0.75, 'opacity="0.6"')

    const legend = fade(
      phaseOut(time, FAMILY + 0.6, FAMILY + 1.1),
      area('M26 232.5l3.3 5.8h-6.6z', COLOR.pink) +
        label(34, 238.5, { en: 'De novo', ko: '신규 변이' }, { color: COLOR.pink, extra: 'style="font-size:9.6px;font-weight:500"' }) +
        `<circle cx="114" cy="235.5" r="2.6" fill="${COLOR.bg}" stroke="${COLOR.soft}" stroke-width="1.25"/>` +
        label(122, 238.5, { en: 'Inherited', ko: '유전 변이' }, { color: COLOR.soft, extra: 'style="font-size:9.6px"' }) +
        line('M206 233.2l4.4 4.4m0 -4.4l-4.4 4.4', COLOR.soft, 1.3) +
        label(216, 238.5, { en: 'False call', ko: '위양성 제외' }, { color: COLOR.soft, extra: 'style="font-size:9.6px"' }) +
        rbox(314, 232.5, 6.5, 5.8, 1, COLOR.ink) +
        label(325, 238.5, { en: 'Variant base in read', ko: '변이 지지 리드' }, { color: COLOR.soft, extra: 'style="font-size:9.6px"' })
    )

    // Bottom A2Denovo Logistic Classifier Card (y = 252..290)
    const clfIn = phaseOut(time, FAMILY + 0.4, FAMILY + 0.9)
    let clfBody = ''
    if (time < CHECK) {
      clfBody =
        label(24, 267, { en: 'A2Denovo logistic classifier', ko: 'A2Denovo 로지스틱 분류기' }, {
          color: COLOR.ink,
          extra: 'style="font-size:10.5px;font-weight:600"',
        }) +
        label(24, 281, {
          en: 'Scoring child vs parent allele support across aligned long reads',
          ko: '정렬된 부모와 자녀 롱리드의 대립유전자 지지 비율 계산 준비',
        }, { color: COLOR.soft, role: 'meta' })
    } else if (time < CHECK_END + 0.25) {
      const idx = activeIdx >= 0 ? activeIdx : sites.length - 1
      const s = sites[idx]
      const [f, m, c] = support[idx]
      const p = probs[idx]
      const barGrow = phaseOut(time, CHECK + EACH * idx, CHECK + EACH * idx + 0.38)
      const verdictIn = phaseOut(time, decided(idx) - 0.08, decided(idx) + 0.14)
      const isKept = kept[idx]
      const isInherited = s.kind === 'father' || s.kind === 'mother'
      const barColor = verdictIn > 0.5 ? (isKept ? COLOR.pink : COLOR.dim) : COLOR.ink
      const pillColor = isKept ? COLOR.pink : isInherited ? COLOR.soft : COLOR.dim
      const pillText: Bilingual = isKept
        ? { en: 'De novo kept', ko: '신규 변이 확정' }
        : isInherited
          ? { en: 'Inherited out', ko: '유전 변이 제외' }
          : { en: 'False call out', ko: '위양성 제외' }

      clfBody =
        label(24, 267, { en: 'A2Denovo logistic model', ko: 'A2Denovo 로지스틱 판별' }, {
          color: COLOR.ink,
          extra: 'style="font-size:10.5px;font-weight:600"',
        }) +
        label(
          24,
          281,
          {
            en: `Site ${idx + 1}/8   F ${f}/${DEPTH}  M ${m}/${DEPTH}  C ${c}/${DEPTH}`,
            ko: `후보 ${idx + 1}/8   부 ${f}/${DEPTH}  모 ${m}/${DEPTH}  자 ${c}/${DEPTH}`,
          },
          { color: COLOR.soft, extra: `style="${MONO};font-size:9.6px"` }
        ) +
        label(212, 266, 'P(de novo)', { color: COLOR.soft, extra: `style="${MONO};font-size:9.4px"` }) +
        label(342, 266, (p * barGrow).toFixed(2), {
          anchor: 'end',
          color: barColor,
          extra: `style="${MONO};font-size:10px;font-weight:700"`,
        }) +
        rbox(212, 272, 130, 8, 4, COLOR.faint, 'fill-opacity="0.55"') +
        rbox(212, 272, Math.max(3, 130 * p * barGrow), 8, 4, barColor) +
        line('M277 270V282', COLOR.soft, 1, 'stroke-dasharray="2 2" opacity="0.8"') +
        fade(
          verdictIn,
          rbox(356, 261, 100, 20, 10, pillColor, `fill-opacity="0.16" stroke="${pillColor}" stroke-opacity="0.7" stroke-width="0.9"`) +
            label(406, 274.2, pillText, {
              anchor: 'middle',
              color: isKept ? COLOR.pink : COLOR.ink,
              extra: 'style="font-size:9.8px;font-weight:600"',
            })
        )
    } else {
      const sumIn = phaseOut(time, CHECK_END + 0.2, CHECK_END + 0.65)
      clfBody = fade(
        sumIn,
        area('M27 268l3.8 6.6h-7.6z', COLOR.pink) +
          label(38, 275, {
            en: '2 de novo confirmed (1 inside repeat)',
            ko: '신규 변이 2개 확정 (반복 구간 1개 포함)',
          }, { color: COLOR.pink, extra: 'style="font-size:10.8px;font-weight:600"' }) +
          label(456, 275, {
            en: '3 inherited, 3 false ruled out',
            ko: '유전 3개, 위양성 3개 제외',
          }, { anchor: 'end', color: COLOR.soft, role: 'meta' })
      )
    }

    const clfCard = fade(
      clfIn,
      rbox(14, 252, 452, 38, 6, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.9"`) + clfBody
    )

    return fade(outOp * inOp, dividers + guides + readCapsules + altTiles + peopleLabels + legend + clfCard)
  }

  /** Act 5 (and Infinity still): Quantitative cohort results across 4 Korean families & clinical caveat. */
  function act5CohortResults(time: number): string {
    if (time < RESULTS - 0.1) return ''
    const shown = phaseInOut(time, RESULTS, RESULTS + 0.65)
    if (shown <= 0) return ''

    const c1 = phaseOut(time, RESULTS + 0.35, RESULTS + 1.15)
    const c1Gain = phaseOut(time, RESULTS + 1.0, RESULTS + 1.75)
    const c2 = phaseOut(time, RESULTS + 1.5, RESULTS + 2.65)
    const c3 = phaseOut(time, COHORT_A2 - 0.2, COHORT_A2 + 0.65)
    const c4 = phaseOut(time, COHORT_A2 + 1.15, COHORT_A2 + 2.0)

    // Header
    const head =
      label(14, 23, { en: 'Long-read de novo findings', ko: '롱리드 신규 변이 분석 결과' }, { color: COLOR.ink, role: 'head' }) +
      label(14, 38, {
        en: '15 people in 4 Korean families (7 children), short-read unsolved',
        ko: '숏리드로 원인 미확인 한국인 네 가족 15명(자녀 7명)',
      }, { color: COLOR.soft, role: 'meta' }) +
      topPill({ en: 'A2Denovo', ko: 'A2Denovo' }, COLOR.pink, 84)

    // Card 1: +9% more small de novo variants than short reads
    const baseW = 82
    const gainW = 11
    const card1 =
      rbox(14, 48, 220, 112, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(26, 66, { en: 'Small de novo variants', ko: '소규모 신규 변이 발굴' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
      label(26, 79, { en: '7 children compared side by side', ko: '자녀 7명 숏리드와 롱리드 비교' }, { color: COLOR.dim, extra: 'style="font-size:9.6px"' }) +
      // Short reads bar
      label(26, 101, { en: 'Short reads', ko: '숏리드' }, { color: COLOR.soft, extra: 'style="font-size:10.4px"' }) +
      rbox(92, 92.5, 96, 9, 3, COLOR.faint, 'fill-opacity="0.38"') +
      rbox(92, 92.5, baseW * c1, 9, 3, COLOR.soft, 'fill-opacity="0.68"') +
      fade(c1, label(222, 100.5, '100%', { anchor: 'end', color: COLOR.soft, extra: `style="${MONO};font-size:10px"` })) +
      // Long reads bar
      label(26, 123, { en: 'Long reads', ko: '롱리드' }, { color: COLOR.ink, extra: 'style="font-size:10.4px;font-weight:600"' }) +
      rbox(92, 114.5, 96, 9, 3, COLOR.faint, 'fill-opacity="0.38"') +
      rbox(92, 114.5, baseW * c1, 9, 3, COLOR.ink, 'fill-opacity="0.72"') +
      rbox(92 + baseW + 1.5, 114.5, gainW * c1Gain, 9, 2.5, COLOR.pink) +
      fade(
        c1Gain,
        label(222, 122.5, '+9%', { anchor: 'end', color: COLOR.pink, extra: `style="${MONO};font-size:11px;font-weight:700"` })
      ) +
      fade(
        c1Gain,
        label(26, 147, {
          en: '~9% more small DNVs than short reads',
          ko: '숏리드보다 소규모 신규 변이 약 9% 증가',
        }, { color: COLOR.pink, extra: 'style="font-size:9.8px;font-weight:500"' })
      )

    // Card 2: 73% of long-read-only variants lie in hard-to-read regions (repeats)
    const r = 24
    const circ = 2 * Math.PI * r
    const arcLen = circ * 0.73 * c2
    const cx = 294
    const cy = 121
    const card2 =
      rbox(246, 48, 220, 112, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(258, 66, { en: 'Long-read-only variants', ko: '롱리드로만 찾은 변이' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
      label(258, 79, { en: 'Genomic region breakdown', ko: '추가 발견 변이의 위치 비율' }, { color: COLOR.dim, extra: 'style="font-size:9.6px"' }) +
      `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${COLOR.faint}" stroke-width="7.5" stroke-opacity="0.65"/>` +
      `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${COLOR.pink}" stroke-width="7.5" stroke-linecap="round" stroke-dasharray="${n1(arcLen)} ${n1(circ)}" transform="rotate(-90 ${cx} ${cy})"/>` +
      label(cx, cy + 4.5, `${Math.round(73 * c2)}%`, {
        anchor: 'middle',
        color: COLOR.ink,
        extra: `style="${MONO};font-size:12.5px;font-weight:700"`,
      }) +
      fade(
        c2,
        `<circle cx="338" cy="107" r="2.8" fill="${COLOR.pink}"/>` +
          label(346, 110.5, { en: '73% Hard-to-read', ko: '73% 읽기 어려운 곳' }, { color: COLOR.pink, extra: 'style="font-size:10.2px;font-weight:600"' }) +
          label(346, 123, { en: 'tandem repeats, etc.', ko: '반복 구간 등 포함' }, { color: COLOR.soft, extra: 'style="font-size:9.4px"' }) +
          `<circle cx="338" cy="139" r="2.8" fill="${COLOR.faint}" stroke="${COLOR.soft}" stroke-width="0.9"/>` +
          label(346, 142.5, { en: '27% Other regions', ko: '27% 일반 구간' }, { color: COLOR.soft, extra: 'style="font-size:10px"' })
      )

    // Card 3: A2Denovo predicts 30 additional de novo variants (10 x 3 unit grid)
    let dots30 = ''
    for (let i = 0; i < 30; i++) {
      const col = i % 10
      const row = Math.floor(i / 10)
      const lit = phaseOut(time, COHORT_A2 + 0.04 * i, COHORT_A2 + 0.35 + 0.04 * i)
      const x = 112 + col * 10.8
      const y = 216 + row * 10.8
      dots30 += rbox(
        x,
        y,
        7.6,
        7.6,
        1.8,
        lit > 0.25 ? COLOR.pink : COLOR.faint,
        `fill-opacity="${mix(0.35, 0.92, lit).toFixed(2)}"`
      )
    }
    const count30 = Math.round(30 * phaseOut(time, COHORT_A2, COHORT_A2 + 1.35))
    const card3 = fade(
      c3,
      rbox(14, 170, 220, 96, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(26, 188, { en: 'A2Denovo extra calls', ko: 'A2Denovo 추가 예측' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
        label(26, 201, { en: 'Assembly candidates validated by reads', ko: '조립 후보 중 정렬 검증 통과' }, { color: COLOR.dim, extra: 'style="font-size:9.6px"' }) +
        label(26, 236, `+${count30}`, { color: COLOR.pink, extra: `style="${MONO};font-size:23px;font-weight:700"` }) +
        label(26, 251, { en: 'predicted DNVs', ko: '추가 신규 변이' }, { color: COLOR.soft, extra: 'style="font-size:9.6px"' }) +
        dots30
    )

    // Card 4: Honest clinical interpretation & scope
    const card4 = fade(
      c4,
      rbox(246, 170, 220, 96, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(258, 188, { en: 'Autism genes & scope', ko: '임상 해석과 연구 범위' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
        `<circle cx="262" cy="206.5" r="2.6" fill="${COLOR.ink}"/>` +
        label(271, 210, { en: 'Some lie in autism-linked genes', ko: '일부는 자폐 관련 유전자에 위치' }, { color: COLOR.ink, extra: 'style="font-size:10px"' }) +
        `<circle cx="262" cy="226.5" r="2.6" fill="${COLOR.bg}" stroke="${COLOR.soft}" stroke-width="1.25"/>` +
        label(271, 230, { en: 'Effect unknown, 0 causes confirmed', ko: '기능 미확정, 원인 변이 확정 없음' }, { color: COLOR.soft, extra: 'style="font-size:10px"' }) +
        area('M262 243.5l3.2 5.6h-6.4z', COLOR.pink) +
        label(271, 250, { en: 'Opens repeats for rare disease', ko: '자폐와 희귀질환 연구 영역 확장' }, { color: COLOR.pink, extra: 'style="font-size:10px;font-weight:500"' })
    )

    const footer =
      line('M14 270H466', 'url(#longread-rail-fade)', 1) +
      label(14, 284, { en: 'Lee et al. (2026), Genome Medicine', ko: 'Lee et al. (2026), Genome Medicine' }, { color: COLOR.dim, role: 'meta' }) +
      label(466, 284, { en: '14-18 kb long reads, 4 families', ko: '14~18 kb 롱리드, 한국인 네 가족' }, {
        anchor: 'end',
        color: COLOR.dim,
        role: 'meta',
        extra: HALO,
      })

    return fade(shown, head + card1 + card2 + card3 + card4 + footer)
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') +
      headerEarly(time) +
      genomicFrame(time) +
      act1ShortReads(time) +
      act2LongReads(time) +
      act3AssemblyAndTradeoff(time) +
      act4FamilyAndClassifier(time) +
      act5CohortResults(time),
    caption(time) {
      if (time < LONG_READS) {
        return {
          en: 'Short reads map ambiguously and leave a gap in repeats',
          ko: '숏리드는 반복 구간 여러 곳에 겹쳐 맞아 공백이 남음',
        }
      }
      if (time < ASSEMBLE) {
        return {
          en: 'Long reads (14-18 kb) span past the repeat into unique DNA',
          ko: '14~18 kb 롱리드는 반복 구간을 넘어 양옆까지 덮음',
        }
      }
      if (time < COMPARE) {
        return {
          en: 'Assembly joins overlapping long reads per haplotype',
          ko: '조립: 표준 유전체 없이 겹치는 롱리드를 이어 유전체 구성',
        }
      }
      if (time < TRADEOFF) {
        return {
          en: 'Assembled haplotypes vs reference yield variant candidates',
          ko: '조립한 두 염색체를 표준 유전체와 비교해 변이 후보 추출',
        }
      }
      if (time < FAMILY) {
        return {
          en: 'A2Denovo pairs assembly sensitivity with alignment accuracy',
          ko: 'A2Denovo는 조립의 포착력과 정렬의 정확도를 결합함',
        }
      }
      if (time < CHECK) {
        return {
          en: 'Aligned long reads from parents and child inspect each site',
          ko: '부모와 자녀의 정렬된 롱리드로 후보 자리를 하나씩 확인',
        }
      }
      if (time < CHECK_END + 0.1) {
        return {
          en: 'A2Denovo logistic model keeps child-only de novo variants',
          ko: 'A2Denovo 모델이 부모와 자녀 리드 비율로 신규 변이 판별',
        }
      }
      if (time < RESULTS) {
        return {
          en: 'True de novo variants confirmed even inside the repeat',
          ko: '반복 구간 안의 자녀 신규 변이 확정, 유전과 위양성 제외',
        }
      }
      if (time < COHORT_A2) {
        return {
          en: 'Long reads find 9% more DNVs, 73% of new calls in repeats',
          ko: '자녀 7명에서 9% 추가 발굴, 롱리드 전용 변이의 73%가 반복 구간',
        }
      }
      return {
        en: 'A2Denovo predicts 30 more DNVs, 12 of them in hard regions',
        ko: 'A2Denovo로 30개 추가 예측, 그중 12개가 읽기 어려운 구간',
      }
    },
  }
}
