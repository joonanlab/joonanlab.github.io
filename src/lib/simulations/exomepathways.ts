/**
 * Different combinations of variants that meet in one pathway, after An et al. (2014),
 * Translational Psychiatry (doi:10.1038/tp.2014.38).
 *
 * 1. Family exome trio & variant filtering (40 Australian families, 48 autistic children, 80
 *    parents): exome sequencing keeps rare, in-silico predicted protein-damaging variants
 *    inherited from mother or father, plus de novo variants (44 new variants in 28 children).
 * 2. Known autism protein-interaction map overlap: genes carrying de novo variants and genes
 *    with variants inherited from parents showing mild autistic traits both overlap a known
 *    autism protein map more than expected by chance. Exome sequencing misses large DNA
 *    copy-number changes and intergenic regulatory switches.
 * 3. Per-child pathway convergence scan across 48 children (~330 pathways): hypergeometric
 *    enrichment testing with Bonferroni correction identifies 4 of 48 children converging on
 *    the L1CAM pathway, alongside other children converging on brain-growth and neural-wiring
 *    pathways.
 * 4. Four distinct multi-hit combinations converging on the L1CAM neuronal membrane complex
 *    (ITGA4, L1CAM, NFASC, SCN2A, Ankyrin scaffold, DLG4, ERBB2IP, MACF1) at a neuronal
 *    growth cone.
 * 5. Synthesis & scope note: distinct rare-variant combinations converge on one pathway,
 *    serving as a biological clue from a small exome study rather than causal proof or
 *    individual diagnosis.
 *
 * Privacy/synthetic-data constraint preserved from the original scene: the six variable genes
 * are named in the paper with the L1CAM pathway, but which simulated child carries which gene
 * and origin is randomized on each run, and gene pairs reported together in a real participant
 * are never drawn together.
 */
import {
  COLOR, area, box, dots, label, line, mix, n1, phaseInOut, phaseOut,
  placeMotif, range, shuffle,
  type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_PYRAMIDAL_MINI } from './motifs/common'
import { MOTIF_GROWTH_CONE } from './motifs/cells'

const MONO = 'font-family:var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)'

const DEFS =
  MOTIF_GROWTH_CONE +
  MOTIF_PYRAMIDAL_MINI +
  `<linearGradient id="exomepathways-bilayer-grad" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0%" stop-color="${COLOR.dim}" stop-opacity="0.22"/>` +
  `<stop offset="50%" stop-color="${COLOR.faint}" stop-opacity="0.06"/>` +
  `<stop offset="100%" stop-color="${COLOR.dim}" stop-opacity="0.22"/>` +
  `</linearGradient>` +
  `<linearGradient id="exomepathways-rail-fade" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `<stop offset="14%" stop-color="${COLOR.faint}" stop-opacity="0.8"/>` +
  `<stop offset="86%" stop-color="${COLOR.faint}" stop-opacity="0.8"/>` +
  `<stop offset="100%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `</linearGradient>`

type Origin = 'mother' | 'father' | 'new'
interface Hit { gene: number; origin: Origin }
type Spot = [number, number]

const GENES = ['ITGA4', 'NFASC', 'SCN2A', 'DLG4', 'ERBB2IP', 'MACF1']
const [ITGA4, NFASC, SCN2A, DLG4, ERBB2IP, MACF1] = range(GENES.length)
/** Pairs the paper describes together in one participant. No simulated child gets such a pair. */
const REAL = [[DLG4, ITGA4], [SCN2A, ERBB2IP], [SCN2A, MACF1], [ERBB2IP, MACF1]]

const CHILDREN = 48
/** Rare variants predicted to damage a protein, per child. */
const VARIANTS = 12
const PATHWAYS = 330
const SIZE = GENES.length
const ALL_GENES = PATHWAYS * SIZE

/** Origins for the four L1CAM children. The first child is shown in Act 1's trio. */
const ORIGINS: Origin[][] = [
  ['mother', 'father', 'new'],
  ['mother', 'father', 'father'],
  ['mother', 'father'],
  ['mother', 'new'],
]

const CARD_XS = [14, 129.5, 245, 360.5]
const CARD_W = 105.5
const COLUMNS = CARD_XS.map((x) => x + CARD_W / 2)
const LETTERS = 'ACGT'
const LENGTH = 9
const MIDDLE = 4

// Timeline in seconds (~42.4s = ~1.55x of original 27.4s)
const PASS = [1.4, 3.2]
const NEW = 4.0
const ACT2 = 8.4
const PPI_DENOVO = 10.0
const PPI_MILD = 12.4
const PPI_SCOPE = 14.3
const ACT3 = 16.6
const SCAN = [17.8, 22.0]
const FOUR = 25.0
const CELL = 25.9
const DROP = 27.8
const STEP = 2.0
const MEET = DROP + 4 * STEP // 35.8
const SCOPE_END = 37.6
const END = 42.4

const rbox = (x: number, y: number, w: number, h: number, rx: number, fill: string, extra = '') =>
  `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`

const diamond = (x: number, y: number, s: number) =>
  `M${n1(x)} ${n1(y - s)}L${n1(x + s)} ${n1(y)}L${n1(x)} ${n1(y + s)}L${n1(x - s)} ${n1(y)}z`
const circle = (x: number, y: number, r: number) =>
  `M${n1(x - r)} ${n1(y)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0z`
const oval = (x: number, y: number, a: number, b: number) =>
  `M${n1(x - a)} ${n1(y)}a${n1(a)} ${n1(b)} 0 1 0 ${n1(2 * a)} 0a${n1(a)} ${n1(b)} 0 1 0 ${n1(-2 * a)} 0z`

function star(x: number, y: number, r: number): string {
  const at = (i: number) => {
    const reach = i % 2 ? r * 0.46 : r
    return `${n1(x + reach * Math.sin((i * Math.PI) / 5))} ${n1(y - reach * Math.cos((i * Math.PI) / 5))}`
  }
  return `M${range(10).map(at).join('L')}z`
}

/** Origin mark: circle from mother, square from father, star when new in child. */
const mark = (o: Origin, x: number, y: number, s: number) =>
  o === 'mother' ? circle(x, y, s) : o === 'father' ? box(x - 0.88 * s, y - 0.88 * s, 1.76 * s, 1.76 * s) : star(x, y, 1.32 * s)

const fade = (t: number, body: string) =>
  t <= 0.005 || !body ? '' : t >= 0.995 ? body : `<g opacity="${t.toFixed(2)}">${body}</g>`

/** Chance of at least `k` of a child's variants falling in one pathway (hypergeometric tail). */
function chance(k: number): number {
  const choose = (n: number, r: number) => range(r).reduce((p, i) => (p * (n - i)) / (i + 1), 1)
  return range(SIZE + 1)
    .filter((i) => i >= k)
    .reduce((p, i) => p + (choose(SIZE, i) * choose(ALL_GENES - SIZE, VARIANTS - i)) / choose(ALL_GENES, VARIANTS), 0)
}

/** Gene sets of the four L1CAM children: all distinct, each gene in 1 or 2 children, no real pairs. */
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

/** All 48 children and the pathway convergence scan. Pathway 0 is L1CAM. */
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
      return chance(hits.get(0) ?? 0) * hits.size < 0.05
    })
    if (found.length === sets.length && found.every((c) => planted.includes(c))) {
      // Pick 5 other children to illustrate convergence in other brain-growth / neural-wiring pathways
      const others = shuffle(range(CHILDREN).filter((c) => !planted.includes(c)), random).slice(0, 5)
      return { sets, planted, others }
    }
  }
}

// Known autism PPI network nodes (Act 2 left panel: x in 24..256, y in 74..234)
interface PpiNode {
  x: number
  y: number
  r: number
  kind: 'bg' | 'denovo' | 'mild'
}

const PPI_NODES: PpiNode[] = [
  { x: 140, y: 152, r: 6.2, kind: 'denovo' }, // 0 central hub
  { x: 102, y: 126, r: 5.5, kind: 'denovo' }, // 1
  { x: 180, y: 122, r: 5.2, kind: 'mild' },   // 2
  { x: 96, y: 174, r: 5.4, kind: 'mild' },    // 3
  { x: 184, y: 178, r: 5.8, kind: 'denovo' }, // 4
  { x: 142, y: 102, r: 4.8, kind: 'bg' },     // 5
  { x: 138, y: 204, r: 5.0, kind: 'mild' },   // 6
  { x: 64, y: 148, r: 4.8, kind: 'denovo' },  // 7
  { x: 218, y: 148, r: 5.0, kind: 'denovo' }, // 8
  { x: 68, y: 104, r: 4.2, kind: 'bg' },      // 9
  { x: 112, y: 84, r: 4.2, kind: 'mild' },    // 10
  { x: 178, y: 86, r: 4.4, kind: 'denovo' },  // 11
  { x: 222, y: 106, r: 4.0, kind: 'bg' },     // 12
  { x: 54, y: 192, r: 4.2, kind: 'bg' },      // 13
  { x: 94, y: 214, r: 4.4, kind: 'bg' },      // 14
  { x: 182, y: 216, r: 4.6, kind: 'mild' },   // 15
  { x: 226, y: 190, r: 4.2, kind: 'bg' },     // 16
  { x: 42, y: 126, r: 3.6, kind: 'bg' },      // 17
  { x: 242, y: 132, r: 3.6, kind: 'bg' },     // 18
  { x: 240, y: 168, r: 3.6, kind: 'bg' },     // 19
]

const PPI_EDGES: Array<[number, number]> = [
  [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6],
  [1, 5], [1, 7], [1, 9], [1, 10], [1, 3],
  [2, 5], [2, 8], [2, 11], [2, 12], [2, 4],
  [3, 6], [3, 7], [3, 13], [3, 14],
  [4, 6], [4, 8], [4, 15], [4, 16],
  [5, 10], [5, 11],
  [6, 14], [6, 15],
  [7, 9], [7, 13], [7, 17],
  [8, 12], [8, 16], [8, 18], [8, 19],
  [9, 17], [11, 12], [15, 16], [18, 19],
]

// L1CAM membrane complex geometry (Act 4 & 5 right panel)
const PANEL = { x: 130, y: 118, w: 336, h: 134 }
const MEMBRANE = [176, 192]

const PROTEIN: Array<{ at: Spot; name: Spot; marks: number }> = [
  { at: [192, 158.5], name: [192, 146], marks: 13 }, // ITGA4
  { at: [334, 158.5], name: [334, 146], marks: 13.5 }, // NFASC
  { at: [422, 184], name: [422, 146], marks: 20 }, // SCN2A
  { at: [186, 226], name: [186, 246], marks: 14 }, // DLG4
  { at: [300, 226], name: [300, 246], marks: 14 }, // ERBB2IP
  { at: [414, 226], name: [414, 246], marks: 15 }, // MACF1
]

/** L1-family adhesion receptor (L1CAM / NFASC): extracellular Ig loops + transmembrane stem to Ankyrin. */
function adhesionReceptor(x: number, color: string, isAnchor = false): string {
  const stem = line(`M${n1(x)} 160V203`, color, isAnchor ? 4.4 : 4.2)
  const cap = area(oval(x, 158.5, isAnchor ? 17 : 18.5, 7.6), color)
  const neck = area(oval(x, 170.5, 8.5, 4.1), color)
  const foot = rbox(x - 4.5, 198, 9, 5, 2, color)
  return stem + cap + neck + foot
}

/** Draw one of the 6 variable L1CAM-pathway proteins in `color`. */
function protein(gene: number, color: string, showRibs = true): string {
  const [x, y] = PROTEIN[gene].at
  if (gene === ITGA4) {
    // Integrin receptor: twin transmembrane stalks + extracellular bilobed head
    return (
      line(`M${n1(x - 6)} 162L${n1(x - 4.5)} 199M${n1(x + 6)} 162L${n1(x + 4.5)} 199`, color, 3.8) +
      area(oval(x - 7.5, y, 10.5, 7.2) + oval(x + 7.5, y, 10.5, 7.2), color) +
      rbox(x - 8, 196.5, 16, 4.5, 2, color, 'opacity="0.72"')
    )
  }
  if (gene === NFASC) return adhesionReceptor(x, color)
  if (gene === SCN2A) {
    // Voltage-gated sodium channel: twin transmembrane domain bundles flanking an ion pore
    return (
      rbox(x - 18.5, y - 15, 15, 30, 5.5, color) +
      rbox(x + 3.5, y - 15, 15, 30, 5.5, color) +
      line(`M${n1(x - 11)} ${n1(y - 16)}C${n1(x - 6)} ${n1(y - 21)} ${n1(x + 6)} ${n1(y - 21)} ${n1(x + 11)} ${n1(y - 16)}`, color, 2.2) +
      line(`M${n1(x)} ${n1(y - 13)}V${n1(y + 13)}`, COLOR.bg, 1.8, 'stroke-dasharray="2.5 2.5" opacity="0.6"')
    )
  }
  if (gene === DLG4) {
    // PSD-95 postsynaptic scaffold: cytoplasmic bar with 3 PDZ domain modules
    return (
      line(`M${n1(x - 28)} ${n1(y)}H${n1(x + 28)}`, color, 3.6) +
      rbox(x - 22, y - 8, 44, 16, 7, color) +
      (showRibs ? line(`M${n1(x - 8)} ${n1(y - 4.5)}V${n1(y + 4.5)}M${n1(x + 8)} ${n1(y - 4.5)}V${n1(y + 4.5)}`, COLOR.bg, 1.1, 'opacity="0.28"') : '')
    )
  }
  if (gene === ERBB2IP) {
    // Erbin intracellular adaptor: elongated body with LRR domain ribs
    return (
      rbox(x - 24, y - 8, 48, 16, 7, color) +
      (showRibs ? line(`M${n1(x - 12)} ${n1(y - 4.5)}V${n1(y + 4.5)}M${n1(x)} ${n1(y - 4.5)}V${n1(y + 4.5)}M${n1(x + 12)} ${n1(y - 4.5)}V${n1(y + 4.5)}`, COLOR.bg, 1.1, 'opacity="0.28"') : '')
    )
  }
  // MACF1 microtubule-actin crosslinker: cytoskeletal filament beam + terminal anchor caps
  return (
    line(`M${n1(x - 42)} ${n1(y)}H${n1(x + 42)}M${n1(x - 38)} ${n1(y - 6.5)}V${n1(y + 6.5)}M${n1(x + 38)} ${n1(y - 6.5)}V${n1(y + 6.5)}`, color, 3.4) +
    rbox(x - 24, y - 8, 48, 16, 7, color)
  )
}

const ORIGIN_NAMES: Array<[Origin, Bilingual, Bilingual]> = [
  ['mother', { en: 'From mother', ko: '어머니 유래' }, { en: 'Mother', ko: '어머니' }],
  ['father', { en: 'From father', ko: '아버지 유래' }, { en: 'Father', ko: '아버지' }],
  ['new', { en: 'New in child', ko: '새로 생김' }, { en: '', ko: '' }],
]
const LEGEND_X = [98, 214, 330]

export function create(random: Random): Scene {
  const { sets, planted, others } = study(random)
  const colOrder = shuffle(range(4), random)
  const cardX = (child: number) => CARD_XS[colOrder[child]]
  const colCenter = (child: number) => COLUMNS[colOrder[child]]
  /** Sequential drop step (0..3) ordered left-to-right from Child 1 to Child 4. */
  const dropStep = (child: number) => colOrder[child]

  // DNA around the three variants of the first family: normal sequence & changed base
  const dna = sets[0].map(() => {
    const usual = range(LENGTH).map(() => LETTERS[Math.floor(random() * 4)])
    const other = LETTERS.replace(usual[MIDDLE], '')
    return { usual, changed: other[Math.floor(random() * 3)] }
  })

  const gridSpot = (c: number): Spot => [42 + 36 * (c % 12), 73 + 43 * Math.floor(c / 12)]
  const variantSpot = (c: number, v: number): Spot => {
    const [x, y] = gridSpot(c)
    return [x + 4.7 * ((v % 6) - 2.5), y + 14.5 + 5.2 * Math.floor(v / 6)]
  }
  const meeting = sets.map((hits) =>
    shuffle(range(VARIANTS), random).slice(0, hits.length).sort((a, b) => (a % 6) - (b % 6))
  )
  const otherMeeting = others.map(() =>
    shuffle(range(VARIANTS), random).slice(0, 2).sort((a, b) => (a % 6) - (b % 6))
  )

  const stripSpot = (c: number): Spot => [206 + 11 * (c % 24), 269 + 13 * Math.floor(c / 24)]
  const cardRows = (child: number) =>
    range(sets[child].length).map((i): Spot => [cardX(child) + 18, 52 + 15.5 * i])

  /** Second mark on the same protein sits cleanly beside the first one. */
  const place = (child: number, hit: Hit): Spot => {
    const sharing = range(sets.length).filter((c) => sets[c].some((h) => h.gene === hit.gene))
    const { at, marks } = PROTEIN[hit.gene]
    const side = hit.gene === SCN2A || sharing.length > 1 ? (sharing.indexOf(child) - 0.5) * marks : 0
    return [at[0] + side, at[1]]
  }

  /** Compact 9-letter DNA strand centered at (x, y) with origin frame on central nucleotide. */
  function strand(i: number, x: number, y: number, turn: number, ring: number, pitch = 10.2): string {
    const { usual, changed } = dna[i]
    const o = sets[0][i].origin
    const pad = o === 'new' ? 7 : 5.5
    const at = (k: number) => x + pitch * (k - MIDDLE) + pad * Math.sign(k - MIDDLE)
    const text = range(LENGTH)
      .map((k) => {
        const altered = k === MIDDLE && turn > 0.5
        return label(at(k), y, altered ? changed : usual[k], {
          anchor: 'middle',
          color: altered ? COLOR.pink : COLOR.soft,
          extra: `style="${MONO};font-size:10.5px;font-weight:${altered ? 700 : 500}"`,
        })
      })
      .join('')
    const outline = o === 'new' ? star(x, y - 3.9, 12.2) : mark(o, x, y - 3.8, 8)
    return (
      line(`M${n1(at(0) - 5)} ${n1(y + 9.4)}H${n1(at(8) + 5)}`, COLOR.dim, 1.2) +
      text +
      fade(ring, line(outline, turn > 0.5 && o === 'new' ? COLOR.pink : COLOR.ink, 1.35))
    )
  }

  /** Act 1: One Australian family trio + exome filtering + maternal, paternal, and de novo hits. */
  function act1(time: number): string {
    const show = phaseOut(time, 0, 0.35) * (1 - phaseInOut(time, ACT2 - 0.55, ACT2 + 0.05))
    if (show <= 0) return ''

    const pass = phaseInOut(time, PASS[0], PASS[1])
    const born = phaseOut(time, PASS[0] - 0.65, PASS[0] - 0.1)
    const freshIn = phaseOut(time, PASS[1] + 0.05, PASS[1] + 0.55)
    const change = phaseOut(time, NEW, NEW + 0.65)
    const tally = phaseOut(time, NEW + 0.9, NEW + 1.5)

    // Top-right 3-stage exome variant filter pipeline
    const filterY = 17
    const filterPill = (cx: number, w: number, text: Bilingual, active: boolean) =>
      rbox(
        cx - w / 2,
        filterY,
        w,
        16,
        8,
        active ? COLOR.pink : COLOR.faint,
        `fill-opacity="${active ? '0.16' : '0.26'}" stroke="${active ? COLOR.pink : COLOR.dim}" stroke-opacity="${active ? '0.72' : '0.42'}" stroke-width="0.85"`
      ) +
      label(cx, filterY + 11.2, text, {
        anchor: 'middle',
        color: active ? COLOR.ink : COLOR.soft,
        extra: 'style="font-size:9.3px;font-weight:500"',
      })

    const header =
      label(14, 24, { en: 'Exome sequencing in 40 families', ko: '호주 40가족의 엑솜 분석' }, { color: COLOR.ink, role: 'head' }) +
      label(14, 39, { en: '48 autistic children, 80 parents', ko: '자폐인 자녀 48명, 부모 80명' }, { role: 'meta', color: COLOR.soft }) +
      filterPill(280, 50, { en: 'Exome', ko: '엑솜' }, false) +
      line('M307 25H318M315.5 22.8L318 25L315.5 27.2', COLOR.dim, 0.9) +
      filterPill(344, 46, { en: 'Rare', ko: '희귀' }, false) +
      line('M369 25H380M377.5 22.8L380 25L377.5 27.2', COLOR.dim, 0.9) +
      filterPill(424, 82, { en: 'Damaging', ko: '손상 예측' }, true)

    // Pedigree frame
    const frame = rbox(14, 50, 452, 210, 6, COLOR.faint, `fill-opacity="0.11" stroke="${COLOR.faint}" stroke-width="0.9"`)

    // Pedigree symbols: Mother (92, 79), Father (388, 79), Child diamond (240, 114)
    const pedigree =
      line('M106 79H375', COLOR.dim, 1.2) +
      area(circle(92, 79, 13.5), COLOR.bg) +
      line(circle(92, 79, 13.5), COLOR.ink, 1.5) +
      rbox(375, 66, 26, 26, 3, COLOR.bg, `stroke="${COLOR.ink}" stroke-width="1.5"`) +
      label(92, 61, ORIGIN_NAMES[0][2], { anchor: 'middle', role: 'meta', color: COLOR.soft }) +
      label(388, 61, ORIGIN_NAMES[1][2], { anchor: 'middle', role: 'meta', color: COLOR.soft }) +
      fade(
        born,
        line('M240 79V98', COLOR.dim, 1.2) +
          area(diamond(240, 113, 14.5), COLOR.bg) +
          line(diamond(240, 113, 14.5), COLOR.ink, 1.55) +
          label(240, 141, { en: 'Autistic child', ko: '자폐인 자녀' }, { anchor: 'middle', role: 'meta', color: COLOR.ink, extra: 'style="font-weight:600"' })
      )

    // Parent DNA strips at y=118 (left x=92, right x=388) + animated descent into child cards (y=212)
    const childCardXs = [24, 172, 320]
    const childCardCxs = [92, 240, 388]
    const cardBg = (idx: number, highlight: boolean) =>
      rbox(
        childCardXs[idx],
        166,
        136,
        84,
        5,
        highlight ? COLOR.pink : COLOR.faint,
        `fill-opacity="${highlight ? '0.08' : '0.16'}" stroke="${highlight ? COLOR.pink : COLOR.faint}" stroke-opacity="${highlight ? '0.62' : '0.85'}" stroke-width="0.9"`
      )

    // Connector branches from child diamond to 3 variant cards
    const branch = fade(
      phaseOut(time, PASS[1] - 0.35, PASS[1] + 0.15),
      line('M240 146V156M92 165V161Q92 156 98 156H382Q388 156 388 161V165M240 156V165', COLOR.dim, 1.1)
    )

    // Maternal (0) & Paternal (1) strands: parent copy + moving/landed child copy
    const inherited = [0, 1]
      .map((i) => {
        const cx = childCardCxs[i === 0 ? 0 : 2]
        const cardIdx = i === 0 ? 0 : 2
        const geneName = GENES[sets[0][i].gene]
        const curY = mix(118, 213, pass)
        const cardReveal = phaseOut(time, PASS[1] - 0.5, PASS[1] + 0.1)
        return (
          strand(i, cx, 118, 1, 1) +
          label(cx, 139, geneName, { anchor: 'middle', role: 'meta', color: COLOR.soft }) +
          fade(cardReveal, cardBg(cardIdx, false)) +
          fade(
            pass,
            strand(i, cx, curY, 1, 1) +
              fade(
                cardReveal,
                line(mark(sets[0][i].origin, cx - 36, 180.5, 4.2), COLOR.soft, 1.3) +
                  label(cx - 26, 184, ORIGIN_NAMES[i][1], { role: 'meta', color: COLOR.soft }) +
                  label(cx, 240, geneName, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' })
              )
          )
        )
      })
      .join('')

    // De novo (new) variant card in center (index 2 in sets[0])
    const newGene = GENES[sets[0][2].gene]
    const fresh = fade(
      freshIn,
      cardBg(1, change > 0.5) +
        line(mark('new', 240 - 36, 180.5, 4.2), change > 0.5 ? COLOR.pink : COLOR.soft, 1.3) +
        label(240 - 26, 184, ORIGIN_NAMES[2][1], { role: 'meta', color: change > 0.5 ? COLOR.pink : COLOR.soft }) +
        strand(2, 240, 213, change, change) +
        label(240, 240, newGene, { anchor: 'middle', color: change > 0.5 ? COLOR.pink : COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' })
    )

    // Bottom cohort de novo summary
    const footer =
      fade(
        tally,
        line(star(20, 275, 5.2), COLOR.pink, 1.3) +
          label(30, 279, {
            en: 'Cohort de novo hits: 44 new variants in 28 of 48 children',
            ko: '전체 새로 생긴 변이: 자녀 48명 중 28명에서 44개 확인',
          }, { role: 'meta', color: COLOR.pink })
      ) +
      fade(
        1 - tally,
        label(14, 279, {
          en: 'Filtering exomes for rare variants predicted to harm a protein',
          ko: '엑솜에서 드물고 단백질 손상이 예측되는 변이만 선별',
        }, { role: 'meta', color: COLOR.dim })
      ) +
      label(466, 279, 'An et al. 2014', { anchor: 'end', role: 'meta', color: COLOR.dim })

    return fade(show, header + frame + pedigree + branch + inherited + fresh + footer)
  }

  /** Act 2: Overlap with known autism protein-interaction map + exome scope limits. */
  function act2(time: number): string {
    const show = phaseInOut(time, ACT2, ACT2 + 0.55) * (1 - phaseInOut(time, ACT3 - 0.5, ACT3 + 0.1))
    if (show <= 0) return ''

    const netIn = phaseOut(time, ACT2 + 0.25, ACT2 + 1.0)
    const dnIn = phaseOut(time, PPI_DENOVO, PPI_DENOVO + 0.9)
    const mildIn = phaseOut(time, PPI_MILD, PPI_MILD + 0.9)
    const scopeIn = phaseOut(time, PPI_SCOPE, PPI_SCOPE + 0.7)

    const header =
      label(14, 24, { en: 'Overlap with known autism protein map', ko: '기존 자폐 단백질 지도와의 겹침' }, { color: COLOR.ink, role: 'head' }) +
      label(14, 39, { en: 'Testing whether rare-variant genes connect to known autism genes', ko: '변이 유전자가 기존 자폐 관련 단백질 망과 겹치는지 비교' }, { role: 'meta', color: COLOR.soft })

    // Left card: Known autism PPI network
    const leftCard =
      rbox(14, 50, 250, 208, 6, COLOR.faint, `fill-opacity="0.12" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(24, 67, { en: 'Known autism protein network', ko: '기존 자폐 단백질 상호작용 지도' }, { role: 'meta', color: COLOR.soft })

    // Edges
    let edgesMarkup = ''
    PPI_EDGES.forEach(([a, b]) => {
      const na = PPI_NODES[a]
      const nb = PPI_NODES[b]
      const bothDn = na.kind === 'denovo' && nb.kind === 'denovo'
      const anyDn = na.kind === 'denovo' || nb.kind === 'denovo'
      const anyMild = na.kind === 'mild' || nb.kind === 'mild'
      const lit =
        bothDn
          ? dnIn
          : (anyDn && anyMild)
            ? Math.min(dnIn, mildIn) * 0.75
            : 0
      edgesMarkup += line(
        `M${n1(na.x)} ${n1(na.y)}L${n1(nb.x)} ${n1(nb.y)}`,
        lit > 0.35 ? COLOR.pink : COLOR.dim,
        lit > 0.35 ? 1.25 : 0.85,
        `opacity="${(lit > 0.35 ? 0.65 * lit : 0.42 * netIn).toFixed(2)}"`
      )
    })

    // Nodes
    let nodesMarkup = ''
    PPI_NODES.forEach((nd) => {
      const isDn = nd.kind === 'denovo'
      const isMild = nd.kind === 'mild'
      const active = isDn ? dnIn : isMild ? mildIn : 0
      const baseFill = COLOR.faint
      const baseStroke = COLOR.dim
      nodesMarkup +=
        `<circle cx="${n1(nd.x)}" cy="${n1(nd.y)}" r="${n1(nd.r)}" fill="${baseFill}" stroke="${baseStroke}" stroke-width="1" opacity="${(0.85 * netIn).toFixed(2)}"/>`
      if (active > 0.02) {
        if (isDn) {
          nodesMarkup += fade(
            active,
            `<circle cx="${n1(nd.x)}" cy="${n1(nd.y)}" r="${n1(nd.r + 4.2)}" fill="${COLOR.pink}" fill-opacity="0.16"/>` +
              `<circle cx="${n1(nd.x)}" cy="${n1(nd.y)}" r="${n1(nd.r)}" fill="${COLOR.pink}" stroke="${COLOR.ink}" stroke-width="0.9"/>` +
              area(star(nd.x, nd.y, nd.r * 0.72), COLOR.bg)
          )
        } else {
          nodesMarkup += fade(
            active,
            `<circle cx="${n1(nd.x)}" cy="${n1(nd.y)}" r="${n1(nd.r + 3.4)}" fill="${COLOR.ink}" fill-opacity="0.12"/>` +
              `<circle cx="${n1(nd.x)}" cy="${n1(nd.y)}" r="${n1(nd.r)}" fill="${COLOR.bg}" stroke="${COLOR.pink}" stroke-width="1.6"/>` +
              `<circle cx="${n1(nd.x)}" cy="${n1(nd.y)}" r="2" fill="${COLOR.pink}"/>`
          )
        }
      }
    })

    // Left card micro-legend
    const netLegend =
      fade(
        dnIn,
        `<circle cx="29" cy="245" r="4.2" fill="${COLOR.pink}"/>` +
          area(star(29, 245, 3.0), COLOR.bg) +
          label(38, 248.5, { en: 'New variant gene', ko: '새 변이 유전자' }, { role: 'meta', color: COLOR.ink })
      ) +
      fade(
        mildIn,
        `<circle cx="144" cy="245" r="4.2" fill="${COLOR.bg}" stroke="${COLOR.pink}" stroke-width="1.4"/>` +
          `<circle cx="144" cy="245" r="1.6" fill="${COLOR.pink}"/>` +
          label(153, 248.5, { en: 'Mild-trait parent', ko: '경미 특성 부모' }, { role: 'meta', color: COLOR.soft })
      )

    // Right card: Enrichment vs chance bars + exome scope
    const rx = 276
    const rw = 190
    const il = rx + 12
    const ir = rx + rw - 12
    const trackX = il + 56
    const trackW = ir - trackX

    const pairBars = (
      topY: number,
      title: Bilingual,
      sub: Bilingual,
      chanceRatio: number,
      obsRatio: number,
      progress: number
    ) =>
      fade(
        progress,
        label(il, topY, title, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
          rbox(ir - 54, topY - 10, 54, 14, 7, COLOR.pink, `fill-opacity="0.16" stroke="${COLOR.pink}" stroke-opacity="0.55" stroke-width="0.8"`) +
          label(ir - 27, topY - 0.5, { en: '> chance', ko: '우연 초과' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:8.8px;font-weight:600"' }) +
          label(il, topY + 13, sub, { role: 'meta', color: COLOR.dim, extra: 'style="font-size:9.5px"' }) +
          // Chance bar
          label(il, topY + 29, { en: 'Chance', ko: '우연 기대' }, { role: 'meta', color: COLOR.dim, extra: 'style="font-size:9.5px"' }) +
          rbox(trackX, topY + 21.5, trackW, 7.5, 2.5, COLOR.faint, 'fill-opacity="0.35"') +
          rbox(trackX, topY + 21.5, Math.max(4, trackW * chanceRatio * progress), 7.5, 2.5, COLOR.dim) +
          // Observed bar
          label(il, topY + 43, { en: 'Observed', ko: '실제 겹침' }, { role: 'meta', color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
          rbox(trackX, topY + 35.5, trackW, 7.5, 2.5, COLOR.faint, 'fill-opacity="0.35"') +
          rbox(trackX, topY + 35.5, Math.max(4, trackW * obsRatio * progress), 7.5, 2.5, COLOR.pink)
      )

    const rightCard =
      rbox(rx, 50, rw, 208, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      pairBars(
        70,
        { en: 'New variants', ko: '새 변이 유전자' },
        { en: '44 hits in 28 children', ko: '자녀 28명에서 44개' },
        0.34,
        0.84,
        dnIn
      ) +
      line(`M${il} 126H${ir}`, COLOR.faint, 0.85) +
      pairBars(
        142,
        { en: 'Mild-trait parents', ko: '경미 특성 부모' },
        { en: 'Inherited rare hits', ko: '물려받은 희귀 변이' },
        0.34,
        0.74,
        mildIn
      ) +
      line(`M${il} 199H${ir}`, COLOR.faint, 0.85) +
      fade(
        scopeIn,
        label(il, 215, { en: 'Exome sequencing limits', ko: '엑솜 분석의 범위 한계' }, { role: 'meta', color: COLOR.soft, extra: 'style="font-weight:600"' }) +
          label(il, 229, { en: 'Misses large DNA CNVs', ko: '큰 DNA 결실과 중복 제외' }, { role: 'meta', color: COLOR.dim, extra: 'style="font-size:9.5px"' }) +
          label(il, 243, { en: 'Misses intergenic switches', ko: '유전자 사이 스위치 제외' }, { role: 'meta', color: COLOR.dim, extra: 'style="font-size:9.5px"' })
      )

    const footer =
      label(14, 279, {
        en: 'Single genes vary widely across children, yet map onto shared networks',
        ko: '자녀마다 유전자는 달라도 기존 자폐 단백질 망에서 공통점이 드러남',
      }, { role: 'meta', color: COLOR.soft })

    return fade(show, header + leftCard + edgesMarkup + nodesMarkup + netLegend + rightCard + footer)
  }

  /** Act 3 (48-child grid & pathway scan) + morph into the bottom 48-child strip in Act 4–5. */
  function cohort(time: number): string {
    const enter = phaseOut(time, ACT3, ACT3 + 0.65)
    if (enter <= 0) return ''

    const down = phaseInOut(time, FOUR, FOUR + 1.25)
    const gridOnly = enter * (1 - phaseOut(time, FOUR, FOUR + 0.45))
    const reached = ((time - SCAN[0]) / (SCAN[1] - SCAN[0])) * CHILDREN
    const scanDone = phaseOut(time, SCAN[1], SCAN[1] + 0.45)
    const size = mix(8.6, 4.2, down)

    // Act 3 header & frame (fades out cleanly as the 48 children compress to the bottom strip)
    const header = fade(
      gridOnly,
      label(14, 24, { en: 'Pathway convergence across 48 children', ko: '자녀 48명의 공통 경로 탐색' }, { color: COLOR.ink, role: 'head' }) +
        label(14, 39, { en: 'Testing each child across ~330 functional pathways', ko: '자녀마다 약 330개 기능 경로의 변이 수렴 검정' }, { role: 'meta', color: COLOR.soft }) +
        // Top-right micro-legend
        area(diamond(322, 21, 4.5), COLOR.bg) +
        line(diamond(322, 21, 4.5), COLOR.ink, 1.1) +
        label(331, 24.5, { en: '1 child', ko: '자녀 1명' }, { role: 'meta', color: COLOR.soft }) +
        dots([[394, 21]], 1.8, COLOR.dim) +
        label(401, 24.5, { en: 'Rare hit', ko: '희귀 변이' }, { role: 'meta', color: COLOR.soft }) +
        rbox(14, 50, 452, 188, 6, COLOR.faint, `fill-opacity="0.11" stroke="${COLOR.faint}" stroke-width="0.9"`)
    )

    // Live scan cursor highlight on active child during SCAN
    const activeIdx = Math.floor(reached)
    const scanHighlight =
      gridOnly > 0.05 && reached >= 0 && activeIdx < CHILDREN
        ? fade(
            gridOnly,
            rbox(
              gridSpot(activeIdx)[0] - 15,
              gridSpot(activeIdx)[1] - 13,
              30,
              39,
              4,
              COLOR.ink,
              `fill-opacity="0.06" stroke="${COLOR.ink}" stroke-opacity="0.38" stroke-width="0.9"`
            )
          )
        : ''

    // All 48 child diamonds (morphing smoothly from 12x4 grid to 24x2 bottom strip)
    const children = range(CHILDREN)
      .map((c) => {
        const [gx, gy] = gridSpot(c)
        const [sx, sy] = stripSpot(c)
        const x = mix(gx, sx, down)
        const y = mix(gy, sy, down)
        const isL1 = planted.includes(c)
        const isOther = others.includes(c)
        const metL1 = isL1 && reached > c + 0.8
        const metOther = isOther && reached > c + 0.8 && down < 0.5
        const scanning = reached > c && reached < c + 1.8 && down < 0.2
        const shape = diamond(x, y, size)
        if (metL1) {
          const halo = down < 0.3 ? area(diamond(x, y, size + 3.2), COLOR.pink, 'fill-opacity="0.18"') : ''
          return halo + area(shape, COLOR.pink)
        }
        return (
          area(shape, COLOR.bg) +
          line(
            shape,
            scanning || metOther ? COLOR.ink : COLOR.dim,
            mix(scanning || metOther ? 1.5 : 1.15, 0.95, down)
          )
        )
      })
      .join('')

    // 12 rare variant dots per child (shown only while in grid mode)
    const allDots =
      gridOnly > 0.01
        ? fade(
            gridOnly,
            dots(range(CHILDREN).flatMap((c) => range(VARIANTS).map((v) => variantSpot(c, v))), 1.25, COLOR.dim)
          )
        : ''

    // Connecting polylines for the 4 L1CAM children & 5 other-pathway children
    const gatheredL1 =
      gridOnly > 0.01
        ? fade(
            gridOnly,
            planted
              .map((c, child) => {
                if (reached <= c + 0.8) return ''
                const spots = meeting[child].map((v) => variantSpot(c, v))
                return (
                  line(`M${spots.map(([x, y]) => `${n1(x)} ${n1(y)}`).join('L')}`, COLOR.pink, 1.4) +
                  dots(spots, 2.0, COLOR.pink)
                )
              })
              .join('')
          )
        : ''

    const gatheredOther =
      gridOnly > 0.01
        ? fade(
            gridOnly,
            others
              .map((c, idx) => {
                if (reached <= c + 0.8) return ''
                const spots = otherMeeting[idx].map((v) => variantSpot(c, v))
                return (
                  line(`M${spots.map(([x, y]) => `${n1(x)} ${n1(y)}`).join('L')}`, COLOR.soft, 1.1) +
                  dots(spots, 1.65, COLOR.ink)
                )
              })
              .join('')
          )
        : ''

    // Act 3 bottom quantitative result cards (appear when scan finishes)
    const resultCards = fade(
      gridOnly * scanDone,
      rbox(14, 246, 224, 40, 5, COLOR.pink, `fill-opacity="0.10" stroke="${COLOR.pink}" stroke-opacity="0.55" stroke-width="0.9"`) +
        area(diamond(28, 261, 5.2), COLOR.pink) +
        label(39, 264.5, { en: 'L1CAM pathway: 4 of 48', ko: 'L1CAM 경로 수렴: 48명 중 4명' }, { color: COLOR.pink, extra: 'style="font-size:11.2px;font-weight:600"' }) +
        label(39, 279, { en: 'Hypergeometric test, Bonferroni < 0.05', ko: '초기하 검정, 다중검정 보정 통과' }, { role: 'meta', color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
        rbox(246, 246, 220, 40, 5, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        area(diamond(260, 261, 5.2), COLOR.bg) +
        line(diamond(260, 261, 5.2), COLOR.ink, 1.2) +
        label(271, 264.5, { en: 'Other pathways in some children', ko: '일부 자녀는 다른 경로에 수렴' }, { color: COLOR.ink, extra: 'style="font-size:10.8px;font-weight:500"' }) +
        label(271, 279, { en: 'Brain growth and neural connections', ko: '뇌 발달과 신경세포 연결 경로' }, { role: 'meta', color: COLOR.dim, extra: 'style="font-size:9.5px"' })
    )

    // Act 4 & 5 bottom cohort strip caption + study scope reminder
    const stripLabels = fade(
      phaseOut(time, FOUR + 0.85, FOUR + 1.45),
      rbox(14, 258, 452, 32, 5, COLOR.faint, `fill-opacity="0.11" stroke="${COLOR.faint}" stroke-width="0.85"`) +
        area(diamond(25, 270, 4.4), COLOR.pink) +
        label(34, 273.5, { en: '4 of 48 autistic children', ko: '자폐인 자녀 48명 중 4명' }, { color: COLOR.pink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
        fade(
          phaseOut(time, SCOPE_END, SCOPE_END + 0.8),
          label(22, 285.5, { en: 'Small exome study; clue, not diagnosis', ko: '소규모 엑솜 연구, 진단 근거 아님' }, { role: 'meta', color: COLOR.dim, extra: 'style="font-size:9.2px"' })
        )
    )

    return header + scanHighlight + stripLabels + allDots + gatheredOther + gatheredL1 + fade(enter, children) + resultCards
  }

  /** Act 4 & 5 top: Four child combination cards rising smoothly from the 48-child grid. */
  function fourCards(time: number): string {
    const rise = phaseInOut(time, FOUR, FOUR + 1.25)
    if (rise <= 0) return ''

    const write = phaseOut(time, FOUR + 0.45, FOUR + 1.15)
    const legend = ORIGIN_NAMES.map(
      ([o, text], i) =>
        line(mark(o, LEGEND_X[i], 10, 4.0), COLOR.soft, 1.25) +
        label(LEGEND_X[i] + 9, 13.5, text, { role: 'meta', color: COLOR.soft })
    ).join('')

    const cards = sets
      .map((hits, child) => {
        const [gx, gy] = gridSpot(planted[child])
        const bx = cardX(child)
        const step = dropStep(child)
        const lit = phaseOut(time, DROP + step * STEP, DROP + step * STEP + 0.45)
        const spots = cardRows(child)
        const childNum = step + 1

        const frame = fade(
          write,
          rbox(
            bx,
            22,
            CARD_W,
            72,
            5,
            lit > 0.4 ? COLOR.pink : COLOR.faint,
            `fill-opacity="${mix(0.14, 0.09, lit).toFixed(2)}" stroke="${lit > 0.4 ? COLOR.pink : COLOR.faint}" stroke-opacity="${mix(0.85, 0.72, lit).toFixed(2)}" stroke-width="${mix(0.9, 1.15, lit).toFixed(2)}"`
          ) +
            label(bx + 26, 36, { en: `Child ${childNum}`, ko: `자녀 ${childNum}` }, {
              color: lit > 0.4 ? COLOR.pink : COLOR.ink,
              extra: 'style="font-size:10.5px;font-weight:600"',
            }) +
            line(`M${bx + 8} 41.5H${bx + CARD_W - 8}`, COLOR.faint, 0.8, 'opacity="0.7"')
        )

        const names = hits
          .map((h, i) => {
            const [x, y] = spots[i]
            const color = lit > 0.5 ? COLOR.pink : COLOR.ink
            return (
              line(mark(h.origin, x, y - 3.6, 3.8), color, 1.3) +
              label(x + 9.5, y, GENES[h.gene], {
                color,
                extra: 'style="font-size:10.5px;font-weight:600"',
              })
            )
          })
          .join('')

        const dX = mix(gx, bx + 16, rise)
        const dY = mix(gy, 32.5, rise)
        const dS = mix(8.6, 5.2, rise)

        return frame + area(diamond(dX, dY, dS), COLOR.pink) + fade(write, names)
      })
      .join('')

    return fade(write, legend) + cards
  }

  /** Act 4 & 5 middle: Neuronal growth cone + L1CAM lipid bilayer complex & landing variant marks. */
  function pathwayComplex(time: number): string {
    const show = phaseOut(time, CELL, CELL + 0.9)
    if (show <= 0) return ''

    const meet = phaseOut(time, MEET, MEET + 0.85)
    const grow = mix(0.84, 1, phaseInOut(time, CELL + 0.3, MEET))

    // Left neuronal context card (x=14..122, y=118..252)
    const nerveCard =
      rbox(14, 118, 108, 134, 5, COLOR.faint, `fill-opacity="0.12" stroke="${meet > 0.5 ? COLOR.pink : COLOR.faint}" stroke-opacity="${mix(0.9, 0.55, meet).toFixed(2)}" stroke-width="0.9"`) +
      label(22, 134, { en: 'Nerve cells', ko: '신경세포' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
      label(22, 146.5, { en: 'Axon guidance', ko: '신경 가지 연결' }, { role: 'meta', color: COLOR.soft, extra: 'style="font-size:9.3px"' }) +
      // Zoom callout lines into membrane panel
      line(`M89 197L${PANEL.x} ${PANEL.y + 4}M89 211L${PANEL.x} ${PANEL.y + PANEL.h - 4}`, COLOR.dim, 0.85, 'stroke-dasharray="2.5 2.5" opacity="0.7"') +
      placeMotif('m-pyramidal-mini', 99, 212, 0.175, { color: COLOR.soft, opacity: 0.86 }) +
      placeMotif('m-growth-cone', 57, 192, 0.215 * grow, { rotate: 22, color: meet > 0.5 ? COLOR.pink : COLOR.ink }) +
      line(circle(83, 204, 8.2), meet > 0.5 ? COLOR.pink : COLOR.ink, 1.3) +
      label(22, 244, { en: 'Migration, wiring', ko: '이동과 연결 조절' }, { role: 'meta', color: COLOR.dim, extra: 'style="font-size:9.2px"' })

    // Right L1CAM lipid bilayer membrane panel
    const lipids = range(45).map((i) => PANEL.x + 10 + 7.1 * i)
    const membrane =
      rbox(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 5, COLOR.faint, 'fill-opacity="0.13"') +
      `<rect x="${PANEL.x + 4}" y="${MEMBRANE[0]}" width="${PANEL.w - 8}" height="${MEMBRANE[1] - MEMBRANE[0]}" rx="2" fill="url(#exomepathways-bilayer-grad)"/>` +
      line(lipids.map((x) => `M${n1(x - 1.1)} ${MEMBRANE[0] + 2}v4.5M${n1(x + 1.1)} ${MEMBRANE[0] + 2}v4.5M${n1(x - 1.1)} ${MEMBRANE[1] - 2}v-4.5M${n1(x + 1.1)} ${MEMBRANE[1] - 2}v-4.5`).join(''), COLOR.faint, 0.8) +
      dots(lipids.flatMap((x): Spot[] => [[x, MEMBRANE[0]], [x, MEMBRANE[1]]]), 1.9, COLOR.dim) +
      label(PANEL.x + 7, 171.5, { en: 'Outside', ko: '세포 밖' }, { color: COLOR.dim, extra: 'style="font-size:8.4px"' }) +
      label(PANEL.x + 7, 206, { en: 'Inside', ko: '세포 안' }, { color: COLOR.dim, extra: 'style="font-size:8.4px"' })

    // Anchor L1CAM adhesion receptor + Ankyrin intracellular rail linking L1CAM, NFASC, and SCN2A
    const fixed =
      adhesionReceptor(260, COLOR.soft, true) +
      rbox(250, 201, 182, 6.5, 3.2, COLOR.soft, 'fill-opacity="0.68"') +
      label(260, 146, 'L1CAM', { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:700"' }) +
      label(364, 215, 'Ankyrin', { anchor: 'middle', color: COLOR.dim, extra: 'style="font-size:8.6px"' })

    // Timing for each child's hits dropping sequentially left-to-right (Child 1 -> Child 4)
    const started = (child: number, i: number) => DROP + dropStep(child) * STEP + 0.35 + 0.18 * i

    // The 6 variable L1CAM-pathway proteins
    const parts = GENES.map((name, g) => {
      const arrivals = sets.flatMap((hits, child) =>
        hits.flatMap((h, i) => (h.gene === g ? [started(child, i) + 0.85] : []))
      )
      const hit = phaseOut(time, Math.min(...arrivals), Math.min(...arrivals) + 0.35)
      const [x, y] = PROTEIN[g].name
      return (
        protein(g, COLOR.dim, true) +
        fade(hit, protein(g, COLOR.pink, false)) +
        label(x, y, name, {
          anchor: 'middle',
          color: hit > 0.5 ? COLOR.pink : COLOR.soft,
          extra: `style="font-size:10.3px;font-weight:${hit > 0.5 ? 600 : 500}"`,
        })
      )
    }).join('')

    // Flying & landed variant marks
    const marks = sets
      .map((hits, child) =>
        hits
          .map((h, i) => {
            const from = started(child, i)
            const go = phaseInOut(time, from, from + 0.85)
            if (go <= 0) return ''
            const [x0, y0] = cardRows(child)[i]
            const [x1, y1] = place(child, h)
            const mx = mix(x0, x1, go)
            const my = mix(y0 - 3.6, y1, go) - 8 * Math.sin(Math.PI * go)
            const shape = mark(h.origin, mx, my, 4.1)
            return go < 0.98
              ? area(shape, COLOR.bg) + line(shape, COLOR.pink, 1.55)
              : line(shape, COLOR.bg, 1.75)
          })
          .join('')
      )
      .join('')

    // Funnel convergence lines from the 4 child cards to the L1CAM panel top border
    const funnel = sets
      .map((_, child) => {
        const x = colCenter(child)
        const step = dropStep(child)
        const t = phaseOut(time, DROP + step * STEP + 0.15, DROP + step * STEP + 0.85)
        const end = 298 + (x - 240) * 0.12
        const d = `M${n1(x)} 94V102C${n1(x)} 110 ${n1(end)} 105 ${n1(end)} 116`
        return (
          fade(
            t * mix(0.65, 1, meet),
            `<path d="${d}" pathLength="100" fill="none" stroke="${COLOR.pink}" stroke-width="1.3" stroke-linecap="round" stroke-dasharray="100" stroke-dashoffset="${n1(100 * (1 - t))}"/>` +
              (t > 0.92 ? `<circle cx="${n1(end)}" cy="117" r="2.1" fill="${COLOR.pink}"/>` : '')
          )
        )
      })
      .join('')

    // Panel title & border
    const title = label(
      PANEL.x + PANEL.w / 2,
      133,
      { en: 'L1CAM pathway: membrane & scaffold complex', ko: 'L1CAM 경로: 신경세포 연결 단백질 복합체' },
      {
        anchor: 'middle',
        color: meet > 0.5 ? COLOR.pink : COLOR.ink,
        extra: 'style="font-size:11.3px;font-weight:600"',
      }
    )

    const panelBorder = rbox(
      PANEL.x,
      PANEL.y,
      PANEL.w,
      PANEL.h,
      5,
      'none',
      `stroke="${meet > 0.5 ? COLOR.pink : COLOR.dim}" stroke-width="${n1(mix(0.85, 1.45, meet))}"`
    )

    return fade(show, nerveCard + membrane + fixed + parts + funnel + title + panelBorder + marks)
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') +
      act1(time) +
      act2(time) +
      cohort(time) +
      fourCards(time) +
      pathwayComplex(time),
    caption(time) {
      if (time < PASS[1] + 0.4) {
        return {
          en: '40 families: rare damaging variants inherited from parents',
          ko: '40가족 엑솜: 부모에게서 물려받은 희귀 손상 변이',
        }
      }
      if (time < ACT2) {
        return {
          en: 'Plus 44 new variants found in 28 of 48 autistic children',
          ko: '부모에 없는 새 변이도 자녀 28명에서 44개 확인',
        }
      }
      if (time < PPI_MILD) {
        return {
          en: 'Genes with new variants overlap the autism protein map',
          ko: '새 변이 유전자는 기존 자폐 단백질 지도와 더 겹침',
        }
      }
      if (time < ACT3) {
        return {
          en: 'Variants from mild-trait parents also enrich in this map',
          ko: '경미한 자폐 특성 부모의 유래 변이도 지도와 겹침',
        }
      }
      if (time < SCAN[1] - 0.2) {
        return {
          en: "Testing if each child's variants meet in one pathway",
          ko: '자녀 48명마다 변이가 한 경로에 모이는지 통계 검정',
        }
      }
      if (time < FOUR) {
        return {
          en: 'Variants converge in L1CAM in 4 of 48 autistic children',
          ko: '자녀 48명 중 4명은 변이가 L1CAM 경로에 수렴',
        }
      }
      if (time < DROP) {
        return {
          en: 'Four children carry four distinct variant combinations',
          ko: '네 자녀가 지닌 변이 조합은 저마다 서로 다름',
        }
      }
      if (time < MEET + 0.8) {
        return {
          en: 'Each variant maps onto a protein in the L1CAM complex',
          ko: '저마다 다른 변이가 L1CAM 경로의 단백질 위에 놓임',
        }
      }
      return {
        en: 'Distinct variants meet in one pathway; clue, not diagnosis',
        ko: '서로 다른 변이가 한 경로로 수렴, 단서이지 진단은 아님',
      }
    },
  }
}
