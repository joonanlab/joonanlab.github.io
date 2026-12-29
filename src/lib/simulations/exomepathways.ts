/**
 * Different combinations of variants that meet in one pathway, after An et al. (2014),
 * Translational Psychiatry.
 *
 * 1. One family. The child inherits a rare variant from the mother and another from the father,
 *    and a new one appears that neither parent has. The DNA letters are random.
 * 2. 48 children, as in the paper, each with rare variants in genes drawn at random from many
 *    pathways. In four of them some variants are placed in genes of the L1CAM pathway. For each
 *    child a test asks whether more variants fall in one pathway than chance would give, and it
 *    finds these four again (the paper reports 4 of 48).
 * 3. The variants of the four children are put on the proteins made by those genes. Each child
 *    has another combination, and all of them are parts of the same pathway.
 *
 * The six genes that can carry a variant are named in the paper with this pathway. Which child
 * carries which gene, and from whom, is made up on every run, and gene pairs that the paper
 * describes in a real participant are never drawn together. The proteins at the cell membrane are
 * schematic: their shapes, sizes and places are simplified.
 */
import {
  COLOR, HALO, area, box, dots, label, line, mix, n1, phase, phaseInOut, phaseOut, placeMotif, range, shuffle,
  type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_PYRAMIDAL_MINI } from './motifs/common'
import { MOTIF_GROWTH_CONE } from './motifs/cells'

const DEFS = MOTIF_GROWTH_CONE + MOTIF_PYRAMIDAL_MINI

type Origin = 'mother' | 'father' | 'new'
interface Hit { gene: number; origin: Origin }
type Spot = [number, number]

const GENES = ['ITGA4', 'NFASC', 'SCN2A', 'DLG4', 'ERBB2IP', 'MACF1']
const [ITGA4, NFASC, SCN2A, DLG4, ERBB2IP, MACF1] = range(GENES.length)
/** Pairs the paper describes together in one participant. No simulated child gets such a pair. */
const REAL = [[DLG4, ITGA4], [SCN2A, ERBB2IP], [SCN2A, MACF1], [ERBB2IP, MACF1]]

const CHILDREN = 48
/** Rare variants that may change a protein, per child. */
const VARIANTS = 12
const PATHWAYS = 330
const SIZE = GENES.length
const ALL_GENES = PATHWAYS * SIZE

/** Where the variants of the four children come from. The first child is the one of the family. */
const ORIGINS: Origin[][] = [
  ['mother', 'father', 'new'],
  ['mother', 'father', 'father'],
  ['mother', 'father'],
  ['mother', 'new'],
]

const COLUMNS = [60, 180, 300, 420]
const LETTERS = 'ACGT'
const LENGTH = 9
const MIDDLE = 4

// Times in seconds
const PASS = [1.4, 3]
const NEW = 4.2
const CROWD = 7.4
const SEARCH = [9.2, 12]
const FOUR = 13
const CELL = 15.6
const DROP = 17.8
const STEP = 1.8
const MEET = DROP + 4 * STEP
const END = MEET + 2.4

const diamond = (x: number, y: number, s: number) =>
  `M${n1(x)} ${n1(y - s)}L${n1(x + s)} ${n1(y)}L${n1(x)} ${n1(y + s)}L${n1(x - s)} ${n1(y)}z`
const circle = (x: number, y: number, r: number) =>
  `M${n1(x - r)} ${n1(y)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0z`
const oval = (x: number, y: number, a: number, b: number) =>
  `M${n1(x - a)} ${n1(y)}a${n1(a)} ${n1(b)} 0 1 0 ${n1(2 * a)} 0a${n1(a)} ${n1(b)} 0 1 0 ${n1(-2 * a)} 0z`
/** A box with round ends. */
const bar = (x: number, y: number, w: number, h: number) => {
  const r = Math.min(w, h) / 2
  const turn = (dx: number, dy: number) => `a${n1(r)} ${n1(r)} 0 0 1 ${n1(dx)} ${n1(dy)}`
  return `M${n1(x - w / 2 + r)} ${n1(y - h / 2)}h${n1(w - 2 * r)}${turn(r, r)}v${n1(h - 2 * r)}${turn(-r, r)}h${n1(2 * r - w)}${turn(-r, -r)}v${n1(2 * r - h)}${turn(r, -r)}z`
}
function star(x: number, y: number, r: number): string {
  const at = (i: number) => {
    const reach = i % 2 ? r * 0.48 : r
    return `${n1(x + reach * Math.sin((i * Math.PI) / 5))} ${n1(y - reach * Math.cos((i * Math.PI) / 5))}`
  }
  return `M${range(10).map(at).join('L')}z`
}
/** The mark of a variant: circle from the mother, square from the father, star when new. */
const mark = (o: Origin, x: number, y: number, s: number) =>
  o === 'mother' ? circle(x, y, s) : o === 'father' ? box(x - 0.9 * s, y - 0.9 * s, 1.8 * s, 1.8 * s) : star(x, y, 1.35 * s)

const see = (t: number) => `opacity="${n1(Math.round(t * 20) / 2) === '10' ? 1 : Math.round(t * 100) / 100}"`
const group = (t: number, body: string) => (t > 0.005 && body ? `<g ${see(t)}>${body}</g>` : '')

/** Chance of at least `k` of a child's variants in one pathway (hypergeometric tail). */
function chance(k: number): number {
  const choose = (n: number, r: number) => range(r).reduce((p, i) => (p * (n - i)) / (i + 1), 1)
  return range(SIZE + 1)
    .filter((i) => i >= k)
    .reduce((p, i) => p + (choose(SIZE, i) * choose(ALL_GENES - SIZE, VARIANTS - i)) / choose(ALL_GENES, VARIANTS), 0)
}

/** Gene sets of the four children: all different, each gene in one or two children. */
function combinations(random: Random): Hit[][] {
  for (;;) {
    const sets = ORIGINS.map((from) => {
      const genes = shuffle(range(SIZE), random)
      return from.map((origin, i): Hit => ({ gene: genes[i], origin }))
    })
    const genes = sets.map((s) => s.map((h) => h.gene))
    const used = range(SIZE).map((g) => genes.filter((s) => s.includes(g)).length)
    const real = genes.some((s) => REAL.some((r) => r.every((g) => s.includes(g))))
    const within = genes.some((a, i) => genes.some((b, j) => i !== j && a.every((g) => b.includes(g))))
    if (!real && !within && used.every((u) => u === 1 || u === 2)) return sets
  }
}

/** All 48 children and the search. Pathway 0 is the L1CAM pathway. */
function study(random: Random) {
  const sets = combinations(random)
  for (;;) {
    const planted = shuffle(range(CHILDREN), random).slice(0, sets.length)
    const found = range(CHILDREN).filter((c) => {
      const own = planted.includes(c) ? sets[planted.indexOf(c)].map((h) => h.gene) : []
      const carried = new Set(own)
      while (carried.size < VARIANTS) carried.add(Math.floor(random() * ALL_GENES))
      const hits = new Map<number, number>()
      carried.forEach((g) => hits.set(Math.floor(g / SIZE), (hits.get(Math.floor(g / SIZE)) ?? 0) + 1))
      // Bonferroni correction over the pathways that were hit at all
      return chance(hits.get(0) ?? 0) * hits.size < 0.05
    })
    if (found.length === sets.length && found.every((c) => planted.includes(c))) return { sets, planted }
  }
}

/** Middle of each protein that can carry a variant, and where its marks go. */
const PROTEIN: Array<{ at: Spot; name: Spot; marks: number }> = [
  { at: [174, 161], name: [174, 149], marks: 13 },
  { at: [338, 161], name: [338, 149], marks: 13 },
  { at: [424, 184], name: [424, 149], marks: 20 },
  { at: [172, 222], name: [172, 247], marks: 13 },
  { at: [284, 222], name: [284, 247], marks: 13 },
  { at: [404, 222], name: [404, 247], marks: 15 },
]
const MEMBRANE = [177, 191]
const PANEL = { x: 130, y: 132, w: 342, h: 121 }

/** One protein, drawn in `color`. */
function protein(gene: number, color: string): string {
  const [x, y] = PROTEIN[gene].at
  if (gene === ITGA4)
    return line(`M${x - 7} ${y}L${x - 4} 200M${x + 7} ${y}L${x + 4} 200`, color, 5) + area(oval(x, y, 18, 8), color)
  if (gene === NFASC) return adhesion(x, color)
  if (gene === SCN2A) return area(bar(x - 10, y, 17, 32) + bar(x + 10, y, 17, 32), color)
  if (gene === DLG4) return line(`M${x - 26} ${y}h52`, color, 4) + area(bar(x, y, 38, 17), color)
  if (gene === ERBB2IP) return area(bar(x, y, 44, 17), color)
  return line(`M${x - 44} ${y}h88M${x - 40} ${y - 6}v12M${x + 40} ${y - 6}v12`, color, 4) + area(bar(x, y, 46, 17), color)
}
/** L1CAM and NFASC belong to one family: a string of round parts outside, a stem through the membrane. */
const adhesion = (x: number, color: string) =>
  line(`M${x} 160V199`, color, 5) + area(oval(x, 161, 18, 8) + oval(x, 174, 9, 4.5), color)

const ORIGIN_NAMES: Array<[Origin, Bilingual, Bilingual]> = [
  ['mother', { en: 'from mother', ko: '어머니에게서' }, { en: 'Mother', ko: '어머니' }],
  ['father', { en: 'from father', ko: '아버지에게서' }, { en: 'Father', ko: '아버지' }],
  ['new', { en: 'new in the child', ko: '새로 생김' }, { en: '', ko: '' }],
]
const LEGEND_X = [88, 212, 336]

export function create(random: Random): Scene {
  const { sets, planted } = study(random)
  const columns = shuffle(COLUMNS, random)

  // DNA around the three variants of the first family: the usual letter and the changed one
  const dna = sets[0].map(() => {
    const usual = range(LENGTH).map(() => LETTERS[Math.floor(random() * 4)])
    const other = LETTERS.replace(usual[MIDDLE], '')
    return { usual, changed: other[Math.floor(random() * 3)] }
  })

  const gridSpot = (c: number): Spot => [42 + 36 * (c % 12), 66 + 46 * Math.floor(c / 12)]
  /** The variants of each child as two rows of dots. In the four children some are in the L1CAM pathway. */
  const variantSpot = (c: number, v: number): Spot => {
    const [x, y] = gridSpot(c)
    return [x + 4.8 * ((v % 6) - 2.5), y + 16 + 5.4 * Math.floor(v / 6)]
  }
  const meeting = sets.map((hits) => shuffle(range(VARIANTS), random).slice(0, hits.length).sort((a, b) => (a % 6) - (b % 6)))
  const stripSpot = (c: number): Spot => [204 + 11.5 * (c % 24), 270 + 12.5 * Math.floor(c / 24)]
  const rows = (child: number) => range(sets[child].length).map((i): Spot => [columns[child] - 28, 50 + 16 * i])
  /** Second mark on the same protein goes next to the first one. */
  const place = (child: number, hit: Hit): Spot => {
    const sharing = range(sets.length).filter((c) => sets[c].some((h) => h.gene === hit.gene))
    const { at, marks } = PROTEIN[hit.gene]
    const side = hit.gene === SCN2A || sharing.length > 1 ? (sharing.indexOf(child) - 0.5) * marks : 0
    return [at[0] + side, at[1]]
  }

  /** Nine letters of one gene. `turn` goes from the usual letter to the changed one. */
  const strand = (i: number, x: number, y: number, turn: number, ring: number) => {
    const { usual, changed } = dna[i]
    const at = (k: number) => x + 11.5 * (k - MIDDLE) + (sets[0][i].origin === 'new' ? 10 : 7) * Math.sign(k - MIDDLE)
    const text = range(LENGTH)
      .map((k) => {
        const altered = k === MIDDLE && turn > 0.5
        return label(at(k), y, altered ? changed : usual[k], { anchor: 'middle', color: altered ? COLOR.pink : COLOR.soft })
      })
      .join('')
    const o = sets[0][i].origin
    const outline = o === 'new' ? star(x, y - 4.2, 17) : mark(o, x, y - 4.6, 9.5)
    return line(`M${n1(at(0) - 6)} ${n1(y + 9)}H${n1(at(8) + 6)}`, COLOR.dim, 1.5) + text + group(ring, line(outline, COLOR.ink, 1.4))
  }

  const family = (time: number) => {
    const leave = 1 - phase(time, CROWD, CROWD + 0.8)
    if (leave <= 0) return ''
    const pass = phase(time, PASS[0], PASS[1])
    const born = phase(time, PASS[0] - 0.6, PASS[0])
    const change = phase(time, NEW, NEW + 0.7)
    const name = (i: number, x: number, y: number) => label(x, y, GENES[sets[0][i].gene], { anchor: 'middle', color: COLOR.ink })
    const inherited = [0, 1]
      .map((i) => {
        const x = [88, 392][i]
        const y = mix(104, 230, pass)
        return strand(i, x, 104, 1, 1) + name(i, x, 128) + group(pass, strand(i, x, y, 1, 1) + name(i, x, y + 24))
      })
      .join('')
    const fresh =
      strand(2, 240, 230, change, change) +
      name(2, 240, 254) +
      group(change, label(240, 278, ORIGIN_NAMES[2][1], { anchor: 'middle', color: COLOR.pink }))
    const from = [0, 1]
      .map((i) => label([88, 392][i], 278, ORIGIN_NAMES[i][1], { anchor: 'middle', color: COLOR.soft }))
      .join('')
    return group(
      leave,
      line('M108 46H372', COLOR.dim, 1.2) +
        area(circle(88, 46, 20), COLOR.bg) + line(circle(88, 46, 20), COLOR.ink, 1.6) +
        area(box(373, 27, 38, 38), COLOR.bg) + line(box(373, 27, 38, 38), COLOR.ink, 1.6) +
        label(88, 18, ORIGIN_NAMES[0][2], { anchor: 'middle' }) +
        label(392, 18, ORIGIN_NAMES[1][2], { anchor: 'middle' }) +
        inherited +
        group(born, line('M240 46V112', COLOR.dim, 1.2)) +
        group(phase(time, PASS[1] - 0.3, PASS[1] + 0.2), line('M240 162V182M88 206V196Q88 182 102 182H378Q392 182 392 196V206M240 182V206', COLOR.dim, 1.2)) +
        group(pass, from) +
        group(phase(time, PASS[1], PASS[1] + 0.6), fresh)
    ) + group(born * leave, label(272, 132, { en: 'Autistic child', ko: '자폐인 자녀' }, { color: COLOR.ink }))
  }

  /** The child of the family, 48 children, and later the small row at the bottom. */
  const crowd = (time: number) => {
    const born = phase(time, PASS[0] - 0.6, PASS[0])
    const spread = phase(time, CROWD, CROWD + 1)
    const others = phase(time, CROWD + 0.5, CROWD + 1.3)
    const down = phase(time, FOUR, FOUR + 1.2)
    const reached = ((time - SEARCH[0]) / (SEARCH[1] - SEARCH[0])) * CHILDREN
    const size = mix(mix(25, 9, spread), 4.2, down)
    const children = range(CHILDREN)
      .map((c) => {
        const [gx, gy] = gridSpot(c)
        const [sx, sy] = stripSpot(c)
        const first = c === planted[0]
        const x = mix(first ? mix(240, gx, spread) : gx, sx, down)
        const y = mix(first ? mix(137, gy, spread) : gy, sy, down)
        const met = planted.includes(c) && reached > c + 1
        const now = reached > c && reached < c + 2.5
        const shape = diamond(x, y, size)
        const picture = met
          ? area(shape, COLOR.pink)
          : area(shape, COLOR.bg) + line(shape, first && spread < 0.5 ? COLOR.ink : now ? COLOR.ink : COLOR.dim, mix(1.6, 1.1, down))
        return group(first ? born : others, picture)
      })
      .join('')
    const gathered = planted
      .map((c, child) => {
        const spots = meeting[child].map((v) => variantSpot(c, v))
        return reached > c + 1 ? line(`M${spots.map(([x, y]) => `${n1(x)} ${n1(y)}`).join('L')}`, COLOR.pink, 1.4) + dots(spots, 2, COLOR.pink) : ''
      })
      .join('')
    const words =
      group(
        others * (1 - phase(time, FOUR, FOUR + 0.5)),
        label(240, 30, { en: 'Diamond: one autistic child. Small dot: a rare variant', ko: '마름모: 자폐인 자녀 한 명, 작은 점: 드물게 나타나는 변이' }, { anchor: 'middle' }) +
          dots(range(CHILDREN).flatMap((c) => range(VARIANTS).map((v) => variantSpot(c, v))), 1.3, COLOR.dim) +
          gathered +
          group(
            phase(time, SEARCH[1], SEARCH[1] + 0.4),
            label(240, 268, { en: 'Variants meet in the L1CAM pathway: 4 of 48', ko: '변이가 L1CAM 경로에 모인 자녀: 48명 가운데 4명' }, { anchor: 'middle', color: COLOR.pink })
          )
      ) + group(phase(time, FOUR + 0.8, FOUR + 1.4), label(12, 281, { en: '4 of 48 autistic children', ko: '자폐인 자녀 48명 중 4명' }))
    return children + words
  }

  /** The four children with their genes at the top. */
  const four = (time: number) => {
    const rise = phase(time, FOUR, FOUR + 1.2)
    if (rise <= 0) return ''
    const write = phase(time, FOUR + 1, FOUR + 1.8)
    const legend = ORIGIN_NAMES.map(([o, text], i) => line(mark(o, LEGEND_X[i], 9.5, 4.3), COLOR.soft, 1.3) + label(LEGEND_X[i] + 10, 14, text)).join('')
    const list = sets
      .map((hits, child) => {
        const [gx, gy] = gridSpot(planted[child])
        const lit = phase(time, DROP + child * STEP, DROP + child * STEP + 0.4)
        const spots = rows(child)
        const names = hits
          .map((h, i) => {
            const [x, y] = spots[i]
            const color = lit > 0.5 ? COLOR.pink : COLOR.ink
            return line(mark(h.origin, x, y - 4.3, 4.3), color, 1.4) + label(x + 11, y, GENES[h.gene], { color })
          })
          .join('')
        return area(diamond(mix(gx, columns[child], rise), mix(gy, 30, rise), mix(9, 7, rise)), COLOR.pink) + group(write, names)
      })
      .join('')
    return group(write, legend) + list
  }

  /** Two nerve cells connecting via a growth cone, and the L1CAM pathway proteins in the membrane. */
  const cell = (time: number) => {
    const show = phaseOut(time, CELL, CELL + 1)
    if (show <= 0) return ''
    const meet = phaseOut(time, MEET, MEET + 0.8)
    const grow = mix(0.82, 1, phaseInOut(time, CELL + 0.4, MEET))
    const nerve =
      label(8, 149, { en: 'Nerve cells', ko: '신경세포' }, { color: COLOR.ink, role: 'head' }) +
      line(`M90 210L${PANEL.x} ${PANEL.y}M90 227L${PANEL.x} ${PANEL.y + PANEL.h}`, COLOR.dim, 0.8, 'stroke-dasharray="2.5 2.5"') +
      placeMotif('m-pyramidal-mini', 106, 238, 0.21, { color: COLOR.soft, opacity: 0.85 }) +
      placeMotif('m-growth-cone', 55, 202, 0.29 * grow, { rotate: 22, color: meet > 0.5 ? COLOR.pink : COLOR.ink }) +
      line(circle(86, 218, 9), meet > 0.5 ? COLOR.pink : COLOR.ink, 1.3)
    const lipids = range(48).map((i) => PANEL.x + 7 + 7 * i)
    const membrane =
      `<rect x="${PANEL.x}" y="${PANEL.y}" width="${PANEL.w}" height="${PANEL.h}" rx="4" fill="${COLOR.faint}" fill-opacity="0.14"/>` +
      line(lipids.map((x) => `M${x} ${MEMBRANE[0] + 2}v4M${x} ${MEMBRANE[1] - 2}v-4`).join(''), COLOR.faint, 1) +
      dots(lipids.flatMap((x): Spot[] => [[x, MEMBRANE[0]], [x, MEMBRANE[1]]]), 2, COLOR.dim)
    // Ankyrin holds the L1 family and the sodium channel from inside.
    const fixed =
      adhesion(256, COLOR.soft) +
      area(bar(340, 204, 200, 7), COLOR.soft) +
      label(256, 149, 'L1CAM', { anchor: 'middle', color: COLOR.ink })
    const started = (child: number, i: number) => DROP + child * STEP + 0.35 + 0.15 * i
    const parts = GENES.map((name, g) => {
      const arrivals = sets.flatMap((hits, child) => hits.flatMap((h, i) => (h.gene === g ? [started(child, i) + 0.8] : [])))
      const hit = phaseOut(time, Math.min(...arrivals), Math.min(...arrivals) + 0.3)
      const [x, y] = PROTEIN[g].name
      return protein(g, COLOR.dim) + group(hit, protein(g, COLOR.pink)) + label(x, y, name, { anchor: 'middle', color: hit > 0.5 ? COLOR.pink : COLOR.soft })
    }).join('')
    const marks = sets
      .map((hits, child) =>
        hits
          .map((h, i) => {
            const from = started(child, i)
            const go = phaseInOut(time, from, from + 0.8)
            if (go <= 0) return ''
            const [x0, y0] = rows(child)[i]
            const [x1, y1] = place(child, h)
            const shape = mark(h.origin, mix(x0, x1, go), mix(y0 - 4.3, y1, go), 4.3)
            return go < 1 ? line(shape, COLOR.pink, 1.6) : line(shape, COLOR.bg, 1.7)
          })
          .join('')
      )
      .join('')
    const funnel = sets
      .map((hits, child) => {
        const x = columns[child]
        const t = phaseOut(time, DROP + child * STEP + 0.2, DROP + child * STEP + 0.9)
        const y = 57 + 16 * (hits.length - 1)
        const end = 301 + (x - 240) * 0.05
        return group(t * mix(0.6, 1, meet), line(`M${x} ${y}V92C${x} 108 ${n1(end)} 98 ${n1(end)} 112`, COLOR.pink, 1.3))
      })
      .join('')
    const title = label(301, 126, { en: 'L1CAM pathway: proteins that help nerve cells connect', ko: 'L1CAM 경로: 신경세포의 연결을 돕는 단백질들' }, {
      anchor: 'middle', color: meet > 0.5 ? COLOR.pink : COLOR.ink, extra: HALO, role: 'head',
    })
    return group(
      show,
      nerve + membrane + fixed + parts + funnel + title + `<rect x="${PANEL.x}" y="${PANEL.y}" width="${PANEL.w}" height="${PANEL.h}" rx="4" fill="none" stroke="${meet > 0.5 ? COLOR.pink : COLOR.dim}" stroke-width="${n1(mix(0.8, 1.6, meet))}"/>` + marks
    )
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') + family(time) + crowd(time) + four(time) + cell(time),
    caption(time) {
      if (time < NEW - 0.6) return { en: 'Variants passed on from each parent', ko: '부모가 저마다 자녀에게 물려준 변이' }
      if (time < CROWD) return { en: 'A new variant that neither parent has', ko: '부모에게는 없고 자녀에게 새로 생긴 변이' }
      if (time < FOUR) return { en: 'A search for variants that meet in the same pathway', ko: '같은 경로에 모인 변이 찾기' }
      if (time < CELL) return { en: 'Four children, four different combinations of variants', ko: '네 자녀에게서 저마다 다른 변이의 조합' }
      if (time < MEET) return { en: 'Each variant placed on the protein its gene makes', ko: '유전자가 만드는 단백질 위에 놓은 변이' }
      return { en: 'Different combinations that meet in one pathway', ko: '서로 다른 조합이 모이는 하나의 경로' }
    },
  }
}
