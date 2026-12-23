/**
 * Rare damaging variants in sporadic ALS, after Kwon et al. (2026), Genome Medicine.
 *
 * The scene opens on the start of the SOD1 gene (public reference sequence). A letter chosen at
 * random changes, and the codon table gives the amino acid that changes with it.
 *
 * Carriers are then drawn in 1,141 simulated patients and 19,850 simulated controls for 15,122
 * genes, the numbers of the paper (protein-truncating and deleterious missense variants, minor
 * allele frequency below 0.001%). Three genes have carrier rates near the published odds ratios
 * (30.27 for SOD1, 23.85 for TBK1, 13.81 for CDK15); in all others patients and controls have the
 * same rate. As in the paper, every gene gets a two-sided Fisher's exact test and the line is the
 * Bonferroni threshold. A draw that would change the verdict of the paper is drawn again: SOD1
 * and TBK1 pass the line, CDK15 stays just below it and no other gene comes near.
 * Every person here is simulated.
 */
import {
  COLOR, HALO, area, clamp, dots, label, line, mix, n1, normal, phase, range, shuffle, type Bilingual, type Random, type Scene,
} from './core'

const PATIENTS = 1141
const CONTROLS = 19850
const GENES = 15122
const CUTOFF = -Math.log10(0.05 / GENES)
/** Carriers are shown as a number out of this many people. */
const OUT_OF = 1000

/** Codons 4 to 10 of SOD1, and the part of the standard code that one changed letter can reach. */
const CODONS = ['AAG', 'GCC', 'GTG', 'TGC', 'GTG', 'CTG', 'AAG']
const BASES = 'TCAG'
const AMINO = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG'
const NAMES: Record<string, string> = {
  A: 'Ala', C: 'Cys', D: 'Asp', E: 'Glu', F: 'Phe', G: 'Gly', H: 'His', I: 'Ile', K: 'Lys', L: 'Leu',
  M: 'Met', N: 'Asn', P: 'Pro', Q: 'Gln', R: 'Arg', S: 'Ser', T: 'Thr', V: 'Val', W: 'Trp', Y: 'Tyr',
}
const translate = (codon: string) => AMINO[codon.split('').reduce((sum, base) => 4 * sum + BASES.indexOf(base), 0)]

/** Length of chromosomes 1 to 22 in millions of letters (GRCh38). */
const CHROMOSOMES = [249, 242, 198, 190, 182, 171, 159, 145, 138, 134, 135, 133, 114, 107, 102, 90, 83, 80, 59, 64, 47, 51]
const TOTAL = CHROMOSOMES.reduce((a, b) => a + b, 0)
const place = (chromosome: number, position: number) =>
  (CHROMOSOMES.slice(0, chromosome - 1).reduce((a, b) => a + b, 0) + position) / TOTAL

/** Expected carriers, the place on the genome and whether the gene passes the line. */
const HITS = [
  { name: 'SOD1', cases: 9, controls: 5, at: place(21, 31.7), passes: true },
  { name: 'TBK1', cases: 8, controls: 6, at: place(12, 64.5), passes: true },
  { name: 'CDK15', cases: 7, controls: 9, at: place(2, 201.8), passes: false },
]
/** Highest evidence among all other genes. */
const QUIET = 4

const DNA = { left: 14, right: 466, rows: [34, 164] }
const CROWD = { left: [14, 254], top: 64, columns: 40, step: 5.4, gap: 6.6 }
const PLOT = { left: 22, right: 304, top: 44, bottom: 238, max: 10 }
const PANEL = { left: 326, top: 62, step: 68, icon: 13 }

/** Start times in seconds. */
const CHANGE = 2.4
const PEOPLE = 6.2
const LOOK = 8
const GATHER = 12.4
const SCAN = 14.4
const SCANNED = 19
const END = 22.5

/** Logarithms of the factorials, for the exact test. */
const FACTORIAL = [0]
function chance(k: number, carriers: number): number {
  for (let i = FACTORIAL.length; i <= PATIENTS + CONTROLS; i++) FACTORIAL.push(FACTORIAL[i - 1] + Math.log(i))
  const choose = (n: number, r: number) => FACTORIAL[n] - FACTORIAL[r] - FACTORIAL[n - r]
  return Math.exp(choose(PATIENTS, k) + choose(CONTROLS, carriers - k) - choose(PATIENTS + CONTROLS, carriers))
}

/** Two-sided Fisher's exact test, as -log10(P). */
function evidence(cases: number, controls: number): number {
  const carriers = cases + controls
  const seen = chance(cases, carriers) * (1 + 1e-7)
  let p = 0
  for (let k = 0; k <= carriers; k++) {
    const one = chance(k, carriers)
    if (one <= seen) p += one
  }
  return Math.max(0, -Math.log10(p))
}

/** Number of successes in n tries, each with the same small chance (Knuth's Poisson draw). */
function count(expected: number, random: Random): number {
  const limit = Math.exp(-expected)
  let k = 0
  for (let p = random(); p > limit; p *= random()) k++
  return k
}

export function create(random: Random): Scene {
  // A letter in one of the middle codons that changes the amino acid and does not stop the protein.
  const options = range(5).flatMap((c) =>
    range(3).flatMap((i) =>
      BASES.split('').flatMap((base) => {
        const codon = CODONS[c + 1]
        const changed = codon.slice(0, i) + base + codon.slice(i + 1)
        const amino = translate(changed)
        return amino !== '*' && amino !== translate(codon) ? [{ codon: c + 1, letter: 3 * (c + 1) + i, base, amino }] : []
      })
    )
  )
  const variant = options[Math.floor(random() * options.length)]

  const hits = HITS.map((gene) => {
    for (;;) {
      const cases = count(gene.cases, random)
      const controls = count(gene.controls, random)
      const strength = evidence(cases, controls)
      const close = Math.abs(cases - gene.cases) <= 2 && Math.abs(controls - gene.controls) <= 3
      const verdict = gene.passes ? strength > CUTOFF + 0.3 && strength < PLOT.max - 0.3 : strength > QUIET + 0.5 && strength < CUTOFF - 0.2
      if (close && verdict) return { ...gene, strength, icons: Math.round((OUT_OF * cases) / PATIENTS) }
    }
  })

  const X = (at: number) => mix(PLOT.left, PLOT.right, at)
  const Y = (strength: number) => mix(PLOT.bottom, PLOT.top, strength / PLOT.max)

  // Of the dots that would cover each other, only one is drawn.
  const spots = new Map<string, { at: [number, number]; odd: boolean }>()
  const starts = CHROMOSOMES.map((_, i) => place(i + 1, 0))
  range(GENES - HITS.length).forEach(() => {
    const at = random()
    let strength = Infinity
    while (strength > QUIET) {
      const carriers = 1 + Math.min(300, Math.floor(Math.exp(2.4 + 1.1 * normal(random))))
      let cases = 0
      for (let i = 0; i < carriers; i++) if (random() < PATIENTS / (PATIENTS + CONTROLS)) cases++
      strength = evidence(cases, carriers - cases)
    }
    const spot = [X(at), Y(strength)].map((v) => Math.round(v / 1.8)).join()
    if (!spots.has(spot)) spots.set(spot, { at: [X(at), Y(strength)], odd: starts.filter((s) => s <= at).length % 2 === 1 })
  })
  const genes = [...spots.values()]

  // The crowds. Carriers stand apart from each other and from the edges, so that all can be seen.
  const rows = OUT_OF / CROWD.columns
  const cell = (group: number, i: number): [number, number] => [
    CROWD.left[group] + CROWD.step * ((i % CROWD.columns) + 0.5),
    CROWD.top + CROWD.gap * (Math.floor(i / CROWD.columns) + 0.5),
  ]
  const crowd = [0, 1].map((group) => dots(range(OUT_OF).map((i) => cell(group, i)), 1.6, COLOR.dim)).join('')
  const carriers = shuffle(range(12), random)
    .slice(0, hits[0].icons)
    .map((k) => cell(0, CROWD.columns * (3 + 8 * Math.floor(k / 4) + Math.floor(4 * random())) + 3 + 10 * (k % 4) + Math.floor(5 * random())))
    .sort((a, b) => a[0] - b[0])

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

  /** A person whose middle is at x, y. */
  const person = (x: number, y: number, size: number, style: string) =>
    `<g transform="translate(${n1(x)} ${n1(y)}) scale(${size.toFixed(2)})" ${style}><circle cy="-4.5" r="3.6"/><path d="M-6.5 7a6.5 6.5 0 0 1 13 0z"/></g>`
  const solid = `fill="${COLOR.pink}" stroke="${COLOR.bg}" stroke-width="1.5" paint-order="stroke"`
  const hollow = `fill="none" stroke="${COLOR.pink}" stroke-width="1.3"`

  /** The letters of the gene and the chain of amino acids that they spell. */
  function strand(time: number, row: number): string {
    const top = DNA.rows[row]
    const wide = (DNA.right - DNA.left) / (3 * CODONS.length)
    const turned = row ? phase(time, CHANGE, CHANGE + 0.5) : 0
    const folded = row ? phase(time, CHANGE + 1, CHANGE + 1.6) : 0
    const middle = (c: number) => DNA.left + (3 * c + 1.5) * wide
    const shown = (c: number) => (row ? 1 : phase(time, 0.2 + 0.16 * c, 0.6 + 0.16 * c))
    let out = range(CODONS.length - 1)
      .map((c) => fade(shown(c + 1), line(`M${n1(middle(c))} ${top + 72}H${n1(middle(c + 1))}`, COLOR.dim, 2)))
      .join('')
    CODONS.forEach((codon, c) => {
      const changed = row === 1 && c === variant.codon
      let part = line(`M${n1(middle(c) - 1.35 * wide)} ${top + 37}H${n1(middle(c) + 1.35 * wide)}M${n1(middle(c))} ${top + 37}V${top + 58}`, COLOR.dim)
      codon.split('').forEach((base, i) => {
        const x = middle(c) + (i - 1) * wide
        const here = changed && 3 * c + i === variant.letter
        const text = (letter: string, color: string, y: number) =>
          label(x, y, letter, { anchor: 'middle', color, extra: 'style="font-size:19px"' })
        if (!here || turned < 1) part += fade(here ? 1 - turned : 1, text(base, COLOR.ink, top + 29))
        if (here && turned > 0)
          part += fade(turned, area(`M${n1(x - 9)} ${top + 11}h18v22h-18z`, COLOR.pink, 'fill-opacity="0.22"') + text(variant.base, COLOR.pink, mix(top + 15, top + 29, turned)))
      })
      const bead = (amino: string, color: string, r: number) =>
        `<circle cx="${n1(middle(c))}" cy="${top + 72}" r="${n1(r)}" fill="${COLOR.bg}" stroke="${color}" stroke-width="1.6"/>` +
        label(middle(c), top + 76.5, NAMES[amino], { anchor: 'middle', color })
      if (!changed || folded < 1) part += fade(changed ? 1 - folded : 1, bead(translate(codon), COLOR.soft, 16.5))
      if (changed) part += fade(folded, bead(variant.amino, COLOR.pink, 16.5 + 4 * Math.sin(Math.PI * folded) + 2 * folded))
      out += fade(shown(c), part)
    })
    return out
  }

  function gene(time: number): string {
    const shown = 1 - phase(time, PEOPLE - 0.4, PEOPLE + 0.1)
    if (shown <= 0) return ''
    const [first, second] = DNA.rows
    return fade(
      shown,
      label(DNA.left, first, { en: 'Start of the SOD1 gene', ko: 'SOD1 유전자의 앞부분' }, { color: COLOR.ink }) +
        label(DNA.right, first, { en: 'DNA letters and protein', ko: 'DNA 글자와 단백질' }, { anchor: 'end' }) +
        strand(time, 0) +
        fade(
          phase(time, 1.5, 2),
          label(DNA.left + 20, second, { en: 'An ALS patient with one changed letter', ko: '글자 하나가 바뀐 ALS 환자' }, { color: COLOR.ink }) + strand(time, 1)
        ) +
        fade(
          phase(time, CHANGE + 1.2, CHANGE + 1.7),
          label(240, second + 112, { en: 'One letter changed, one part of the protein changed', ko: '글자 하나가 바뀌자 단백질의 한 부분도 바뀜' }, { anchor: 'middle', color: COLOR.pink })
        )
    )
  }

  const block = (g: number) => PANEL.top + PANEL.step * g

  function people(time: number): string {
    const shown = phase(time, PEOPLE, PEOPLE + 0.5) * (1 - phase(time, GATHER - 0.1, GATHER + 0.5))
    if (shown <= 0) return ''
    const bottom = CROWD.top + rows * CROWD.gap
    const looked = clamp((time - LOOK) / 2)
    const found = carriers.filter(([x]) => (x - CROWD.left[0]) / (CROWD.columns * CROWD.step) < looked).length
    const big = 'style="font-size:17px"'
    const head = (group: number, text: Bilingual) => label(CROWD.left[group], 54, text, { color: COLOR.ink })
    const beam = CROWD.left
      .map((left) => {
        const x = left + CROWD.columns * CROWD.step * looked
        return line(`M${n1(x)} ${CROWD.top}V${bottom}`, COLOR.ink, 1.2)
      })
      .join('')
    return fade(
      shown,
      label(240, 26, { en: 'Who has a rare damaging variant in SOD1?', ko: 'SOD1에 해로운 rare variant가 있는 사람은?' }, { anchor: 'middle' }) +
        head(0, { en: '1,000 ALS patients', ko: 'ALS 환자 1,000명' }) +
        head(1, { en: '1,000 East Asian controls', ko: '동아시아 대조군 1,000명' }) +
        crowd +
        label(CROWD.left[0], bottom + 50, { en: 'Each dot: a person', ko: '점 하나: 한 사람' }) +
        (looked > 0 && looked < 1 ? beam : '') +
        (looked > 0 ? label(CROWD.left[0], bottom + 26, { en: `${found} people`, ko: `${found}명` }, { color: COLOR.pink, extra: big }) : '') +
        fade(phase(time, LOOK + 1.8, LOOK + 2.2), label(CROWD.left[1], bottom + 26, { en: 'Fewer than 1', ko: '1명 미만' }, { color: COLOR.ink, extra: big }))
    )
  }

  /** The first carrier comes from the DNA picture; all of them move on to the counts on the right. */
  function movers(time: number): string {
    if (time >= GATHER + 1.4) return ''
    let out = ''
    carriers.forEach(([x, y], i) => {
      const lead = i === 0
      const seen = lead ? phase(time, 1.5, 2) : phase(time, LOOK + (2 * (x - CROWD.left[0])) / (CROWD.columns * CROWD.step), LOOK + 0.25 + (2 * (x - CROWD.left[0])) / (CROWD.columns * CROWD.step))
      if (seen <= 0) return
      const walk = lead ? phase(time, PEOPLE - 0.2, PEOPLE + 1) : 1
      const go = phase(time, GATHER + 0.04 * i, GATHER + 0.9 + 0.04 * i)
      const px = mix(mix(DNA.left + 7, x, walk), PANEL.left + PANEL.icon * (i + 0.5), go)
      const py = mix(mix(DNA.rows[1] - 5, y, walk), block(0) + 19, go)
      out += fade(seen, person(px, py, mix(1.05, 0.86, go), solid))
    })
    return out
  }

  function counts(time: number): string {
    let out = fade(
      phase(time, GATHER + 0.4, GATHER + 0.9),
      label(PANEL.left, 22, { en: 'With a rare damaging', ko: '해로운 rare variant가' }) +
        label(PANEL.left, 38, { en: 'variant, per 1,000', ko: '있는 사람(1,000명당)' })
    )
    hits.forEach((hit, g) => {
      const start = g ? SCAN + (SCANNED - SCAN) * hit.at : GATHER + 0.9
      const y = block(g)
      out += fade(
        phase(time, start, start + 0.5),
        label(PANEL.left, y + 4, hit.name, { color: COLOR.ink }) +
          label(472, y + 4, { en: `ALS: ${hit.icons}`, ko: `환자 ${hit.icons}명` }, { anchor: 'end', color: COLOR.pink }) +
          (g || time >= GATHER + 1.4
            ? range(hit.icons).map((i) => person(PANEL.left + PANEL.icon * (i + 0.5), y + 19, 0.86, hit.passes ? solid : hollow)).join('')
            : '') +
          label(PANEL.left, y + 41, { en: 'Controls: under 1', ko: '대조군 1명 미만' })
      )
    })
    return out
  }

  function genome(time: number): string {
    const shown = phase(time, GATHER + 0.3, GATHER + 1)
    if (shown <= 0) return ''
    const swept = clamp((time - SCAN) / (SCANNED - SCAN))
    const front = X(swept)
    const seen = genes.filter(({ at }) => at[0] <= front)
    const cut = Y(CUTOFF)
    let named = ''
    hits.forEach((hit) => {
      const start = SCAN + (SCANNED - SCAN) * hit.at
      const rise = phase(time, start, start + 0.6)
      if (rise <= 0) return
      const x = X(hit.at)
      const y = mix(PLOT.bottom, Y(hit.strength), rise)
      named += hit.passes
        ? `<circle cx="${n1(x)}" cy="${n1(y)}" r="5" fill="${COLOR.pink}" stroke="${COLOR.bg}" stroke-width="1"/>`
        : `<circle cx="${n1(x)}" cy="${n1(y)}" r="4.3" fill="${COLOR.bg}" stroke="${COLOR.pink}" stroke-width="1.6"/>`
      named += fade(
        phase(time, start + 0.4, start + 0.8),
        hit.passes
          ? label(x - 9, y + 4, hit.name, { anchor: 'end', color: COLOR.pink, extra: HALO })
          : label(x + 9, y + 8, { en: 'CDK15 (suggestive)', ko: 'CDK15 (암시적 신호)' }, { color: COLOR.pink, extra: HALO })
      )
    })
    return fade(
      shown,
      label(PLOT.left, 22, { en: 'Clearer difference ↑', ko: '더 뚜렷한 차이 ↑' }) +
        line(`M${PLOT.left - 4} ${PLOT.top - 10}V${PLOT.bottom + 3}H${PLOT.right + 4}`, COLOR.dim) +
        dots(seen.filter((g) => g.odd).map((g) => g.at), 1.3, COLOR.soft) +
        dots(seen.filter((g) => !g.odd).map((g) => g.at), 1.3, COLOR.dim) +
        (swept > 0 && swept < 1 ? line(`M${n1(front)} ${PLOT.top - 10}V${PLOT.bottom}`, COLOR.ink, 1.2) : '') +
        line(`M${PLOT.left - 4} ${n1(cut)}H${PLOT.right + 4}`, COLOR.ink, 1.1, 'stroke-dasharray="4 4"') +
        label(PLOT.left, cut - 7, { en: 'Statistical threshold', ko: '통계 기준선' }, { color: COLOR.ink }) +
        named +
        label(PLOT.left, 258, { en: 'Chromosome 1', ko: '1번 염색체' }) +
        label(PLOT.right + 4, 258, { en: '22', ko: '22번' }, { anchor: 'end' }) +
        label(PLOT.left, 280, { en: 'Each dot: a gene', ko: '점 하나: 유전자 하나' })
    )
  }

  return {
    seconds: END,
    draw: (time) => gene(time) + people(time) + genome(time) + counts(time) + movers(time),
    caption(time) {
      if (time < PEOPLE) return { en: 'A changed DNA letter that changes the protein', ko: 'DNA 글자 하나가 바뀌면서 달라지는 단백질' }
      if (time < GATHER) return { en: 'SOD1 variants: more frequent in people with ALS', ko: 'ALS 환자에게 더 많은 SOD1의 rare variant' }
      if (time < SCANNED) return { en: 'The same comparison for about 15,000 genes', ko: '유전자 약 1만 5천 개에서 되풀이한 같은 비교' }
      return { en: 'Clear signals in SOD1 and TBK1, a suggestive one in CDK15', ko: 'SOD1과 TBK1의 뚜렷한 신호, CDK15의 암시적 신호' }
    },
  }
}
