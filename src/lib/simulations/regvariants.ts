/**
 * Rare variants in regulatory DNA, after Williams, An et al. (2019), Molecular Psychiatry.
 *
 * 1. Three of the places the paper searched, as letters with the molecule that uses them: a
 *    promoter, a microRNA binding site and a microRNA gene (Fig. 1). One letter changes in each.
 *    These letters are drawn at random.
 * 2. Variants fall on synthetic genes. The genes on the autism list are hit 1.25 times as often as
 *    the rest and the genes of two other diseases are not (Fig. 2). The paper's text gives P values
 *    and no ratio, so the 1.25 is an assumption. The dots are 40 genes standing for 4,000.
 * 3. The letters of miR-873-5p and its variant (Fig. 3a, position 3, A to U in RNA). An mRNA is held
 *    when all seven seed letters pair, which is computed from the letters. The seed sites are the
 *    exact partners of the two seeds, and the letters around them are drawn at random.
 * 4. The pulldown experiment. Copies of four mRNAs are caught by chance, in proportion to the
 *    enrichment over background in the paper (log2 fold changes 1.8 and 1.1 for NRXN2, 0.58 and 0.75
 *    for CNTNAP2, 0.72 for LINGO2, 0.53 for FOXP1). Where the enrichment was not significant nothing
 *    is drawn. The bar has the numbers of genes in Fig. 3b.
 */
import {
  COLOR, HALO, area, box, dots, label, line, mean, mix, n1, phase, phaseInOut, phaseOut, placeMotif, range, shuffle,
  type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_MAGNET_PULLDOWN, MOTIF_TF_DIMER } from './motifs/cells'

const DEFS = MOTIF_TF_DIMER + MOTIF_MAGNET_PULLDOWN

const DNA = 'ACGT'
const RNA = 'ACGU'
const DNA_PAIR: Record<string, string> = { A: 'T', T: 'A', C: 'G', G: 'C' }
const RNA_PAIR: Record<string, string> = { A: 'U', U: 'A', C: 'G', G: 'C' }

const USUAL = 'GCAGGAACUUGUGAGUCUCCU'
/** Index of the changed letter, its new letter and the seed (letters 2 to 8). */
const CHANGED = 2
const VARIANT = USUAL.slice(0, CHANGED) + 'U' + USUAL.slice(CHANGED + 1)
const SEED = [1, 8]

/** Three places on the DNA: middle of each panel, letters and width of one letter. */
const PANEL = { x: [78, 240, 402], letters: [9, 9, 7], pitch: 14, title: 106 }
const HIT = [5, 3, 3]

const GENES = 4000
const DRAWN = 40
const LISTS = [1.25, 1, 1]
const CHANCE = 0.4
const ROW = { left: 18, pitch: 11.4, y: [84, 158, 232] }

const PAIRING = { left: 20, pitch: 22, y: [92, 212] }

/** Genes the paper calls ASD-risk genes are marked. log2 fold change with the usual and the changed microRNA; null where nothing was caught. */
const CAUGHT: Array<{ name: string; autism: boolean; log2: Array<number | null>; change: Bilingual }> = [
  { name: 'NRXN2', autism: true, log2: [1.8, 1.1], change: { en: 'less', ko: '줄어듦' } },
  { name: 'LINGO2', autism: false, log2: [0.72, null], change: { en: 'lost', ko: '사라짐' } },
  { name: 'CNTNAP2', autism: true, log2: [0.58, 0.75], change: { en: 'slightly more', ko: '조금 늘어남' } },
  { name: 'FOXP1', autism: true, log2: [null, 0.53], change: { en: 'new', ko: '새로 생김' } },
]
const COPIES = 40000
/** Strands drawn for an amount equal to the background. */
const STRANDS = 6
const COLUMN = [92, 262]
const RESULT = { y: 57, row: 40, pitch: 9.8, length: 25 }
const BEADS = [[108, 100], [54, 196], [164, 196]]
const TARGETS = [905, 2321, 928]

/** Start times in seconds. */
const LISTED = 6.6
const SORT = LISTED + 2.4
const MATCH = 12.4
const CHANGE = MATCH + 3
const MOVE = CHANGE + 1.3
const PULL = 20.6
const WASH = PULL + 1.9
const SHOW = 24.6
const END = 28.6

type Spot = [number, number]
interface Strand { gene: number; float: Spot; turn: number; bead: Spot; angle: number; row: Spot; kept: boolean; wave: number }

const pairs = (a: string, b: string) => RNA_PAIR[a] === b
/** A microRNA holds a site when every letter of its seed pairs. */
const holds = (micro: string, site: string) => range(SEED[1] - SEED[0]).every((k) => pairs(micro[SEED[0] + k], site[SEED[0] + k]))

export function create(random: Random): Scene {
  const letter = (from: string) => from[Math.floor(4 * random())]
  const other = (from: string, not: string) => shuffle([...from].filter((l) => l !== not), random)[0]

  const panels = [DNA, RNA, RNA].map((letters, p) => {
    const text = range(PANEL.letters[p]).map(() => letter(letters))
    return { text, changed: other(letters, text[HIT[p]]) }
  })

  /** Genes with a variant in each list, and the place of the dot of each drawn gene. */
  const lists = LISTS.map((ratio) => {
    const share = mean(range(GENES).map(() => (random() < CHANCE * ratio ? 1 : 0)))
    const hit = Math.round(DRAWN * share)
    return { hit, place: shuffle(range(DRAWN), random), at: range(DRAWN).map(() => random()) }
  })
  const chance = DRAWN * mean(range(GENES).map(() => (random() < CHANCE ? 1 : 0)))

  /** Letters of an mRNA: the exact partner of one seed with random letters around it. */
  const site = (micro: string) =>
    [...micro].map((l, k) => (k >= SEED[0] && k < SEED[1] ? RNA_PAIR[l] : letter(RNA))).join('')
  const sites = [site(USUAL), site(VARIANT)]

  const counts = CAUGHT.map(({ log2 }) =>
    log2.map((value) => {
      if (value === null) return 0
      const extra = 2 ** value - 1
      return Math.round((3 * STRANDS * range(COPIES).filter(() => random() < extra / 3).length) / COPIES)
    })
  )

  /** Loose mRNAs around the beads of one side. The caught ones go to a free place on a bead. */
  const sides = [0, 1].map((side): Strand[] => {
    const slots = shuffle(BEADS.flatMap(([x, y]) => range(8).map((k) => ({ x, y, angle: (2 * Math.PI * (k + 0.5)) / 8 }))), random)
    const kept = counts.flatMap((c, gene) => range(c[side]).map((k) => ({ gene, k })))
    const loose = range(12).map(() => ({ gene: -1, k: 0 }))
    const floats = shuffle(range(36), random)
    return [...kept, ...loose].map(({ gene, k }, i) => {
      const f = floats[i % 36]
      const slot = slots[i % slots.length]
      return {
        gene,
        kept: gene >= 0,
        float: [32 + 31 * (f % 6) + 10 * random(), 74 + 29 * Math.floor(f / 6) + 8 * random()],
        turn: 2 * Math.PI * random(),
        bead: [slot.x + 25 * Math.cos(slot.angle), slot.y + 25 * Math.sin(slot.angle)],
        angle: slot.angle,
        row: [COLUMN[side] + 5 + RESULT.pitch * k, RESULT.y + RESULT.row * Math.max(0, gene)],
        wave: 2 * Math.PI * random(),
      }
    })
  })

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`
  const between = (time: number, from: number, to: number) =>
    phaseInOut(time, from - 0.25, from + 0.35) * (1 - phaseInOut(time, to - 0.45, to + 0.15))
  const base = (x: number, y: number, text: string, color: string, size: number) =>
    label(x, y, text, { anchor: 'middle', color, extra: `style="font-size:${size}px;font-weight:600"` })

  /** A gene, and three places that control genes with their letters and molecules. */
  function places(time: number): string {
    const seen = 1 - phaseInOut(time, LISTED - 0.45, LISTED + 0.15)
    if (seen <= 0) return ''
    const y = 48
    const boxes = [[42, 72], [204, 72], [372, 60]]
    let out =
      line(`M8 ${y}H334M352 ${y}H472`, COLOR.dim, 1.6) +
      area(box(122, y - 9, 76, 18), COLOR.dim) +
      label(160, 26, { en: 'Protein code', ko: '단백질 정보' }, { anchor: 'middle' })
    const names: Bilingual[] = [
      { en: 'Promoter', ko: '프로모터' },
      { en: 'microRNA binding site', ko: 'microRNA 결합 부위' },
      { en: 'microRNA gene', ko: 'microRNA 유전자' },
    ]
    panels.forEach(({ text, changed }, p) => {
      const start = 0.5 + 0.8 * p
      const s = phase(time, start, start + 0.6)
      const [bx, bw] = boxes[p]
      const cx = PANEL.x[p]
      const x0 = cx - (PANEL.pitch * (PANEL.letters[p] - 1)) / 2 - (p === 2 ? 9 : 0)
      const at = (k: number) => x0 + PANEL.pitch * k
      const [left, right] = [at(0) - 9, at(PANEL.letters[p] - 1) + 9]
      out += area(box(bx, y - 9, bw, 18), COLOR.bg, `stroke="${COLOR.ink}" stroke-width="1.4"`)
      const pop = 3.2 + 0.5 * p
      const swap = phase(time, pop, pop + 0.5)
      const [top, bottom] = [206, 234]
      const pairOf = p === 0 ? DNA_PAIR : RNA_PAIR
      const letters = text.map((l, k) => {
        const hit = k === HIT[p]
        const partner = base(at(k), p === 1 ? top : bottom, pairOf[l], COLOR.dim, 15)
        const yy = p === 1 ? bottom : top
        const bar = line(`M${n1(at(k))} 211v7`, COLOR.dim, 1.2)
        if (!hit) return partner + bar + base(at(k), yy, l, COLOR.ink, 15)
        const away = p === 1 ? 16 : -16
        const oldOp = Math.max(0, 1 - swap * 2.3)
        const newOp = Math.max(0, (swap - 0.45) * 1.9)
        return (
          partner +
          fade(oldOp, bar + base(at(k), yy + away * swap, l, COLOR.ink, 15)) +
          fade(newOp, base(at(k), yy - away * 0.8 * (1 - swap), changed, COLOR.pink, 19))
        )
      }).join('')
      let molecule = ''
      if (p === 0) {
        // Transcription factor dimer reading the promoter letters on DNA.
        molecule =
          line(`M${left} 190H${right}M${left} 240H${right}`, COLOR.soft, 1.4) +
          placeMotif('m-tf-dimer', cx, 158, 0.34, { color: COLOR.dim, opacity: 0.92 }) +
          label(cx, 162, { en: 'Protein', ko: '단백질' }, { anchor: 'middle', color: COLOR.ink, extra: HALO })
      } else if (p === 1) {
        molecule =
          line(`M${left} 190H${right}M${left - 6} 240H${right + 6}`, COLOR.soft, 1.4) +
          label(cx, 180, 'microRNA', { anchor: 'middle', color: COLOR.ink }) +
          label(cx, 260, 'mRNA', { anchor: 'middle' })
      } else {
        // The microRNA is cut out of a hairpin: one strand folded back on itself.
        molecule =
          line(`M${left} 190H${right}C${right + 16} 178 ${right + 28} 196 ${right + 26} 215C${right + 28} 234 ${right + 16} 252 ${right} 240H${left}`, COLOR.soft, 1.4) +
          label(cx - 9, 180, 'microRNA', { anchor: 'middle', color: COLOR.ink })
      }
      out += fade(
        s,
        line(`M${bx} ${y + 13}L${cx - 70} 88M${bx + bw} ${y + 13}L${cx + 70} 88`, COLOR.dim) +
          label(cx, PANEL.title, names[p], { anchor: 'middle', color: COLOR.ink }) +
          molecule +
          letters
      )
    })
    out += fade(phase(time, 3.4, 3.9), dots([[14, 286]], 4, COLOR.pink) + label(25, 290, { en: 'Rare variant: one letter changed', ko: '드물게 나타나는 변이: 글자 하나가 바뀐 곳' }, { color: COLOR.pink }))
    return fade(seen, out)
  }

  /** Genes on three lists. The ones with a variant light up, line up and pass the chance level or not. */
  function enrichment(time: number): string {
    const seen = between(time, LISTED, MATCH)
    if (seen <= 0) return ''
    const names: Bilingual[] = [
      { en: 'Genes linked to autism', ko: '자폐 관련 유전자' },
      { en: "Genes linked to Crohn's disease", ko: '크론병 관련 유전자' },
      { en: 'Genes linked to coronary artery disease', ko: '관상동맥질환 관련 유전자' },
    ]
    const x = (i: number) => ROW.left + ROW.pitch * i
    const sorted = phase(time, SORT, SORT + 1)
    const plain: Spot[] = []
    const marked: Spot[] = []
    let out = ''
    lists.forEach(({ hit, place, at }, r) => {
      const y = ROW.y[r]
      out += label(ROW.left - 5, y - 17, names[r], { color: COLOR.ink })
      range(DRAWN).forEach((i) => {
        const lit = i < hit && time > LISTED + 0.6 + 1.3 * at[i]
        ;(lit ? marked : plain).push([mix(x(place[i]), x(i), sorted), y])
      })
    })
    out += dots(plain, 4.2, COLOR.dim) + dots(marked, 4.2, COLOR.pink)
    const level = ROW.left + ROW.pitch * (chance - 0.5)
    out += fade(
      phase(time, SORT + 1, SORT + 1.5),
      line(ROW.y.map((y) => `M${n1(level)} ${y - 11}v22`).join('') + `M${n1(level)} 246v3`, COLOR.ink, 1.8) +
        label(level, 264, { en: 'Expected by chance', ko: '우연히 기대되는 수' }, { anchor: 'middle', color: COLOR.ink })
    )
    out +=
      label(ROW.left - 5, 22, { en: 'Each dot: a gene', ko: '점 하나: 유전자 하나' }) +
      dots([[186, 18]], 4.2, COLOR.pink) +
      label(197, 22, { en: 'Variant in regulatory DNA', ko: '조절 부위에 변이가 있음' }, { color: COLOR.pink })
    return fade(seen, out)
  }

  /** miR-873-5p on the letters of an mRNA, before and after one letter changes. */
  function matching(time: number): string {
    const seen = between(time, MATCH, PULL)
    if (seen <= 0) return ''
    const { left, pitch, y: rows } = PAIRING
    const x = (k: number) => left + pitch * k
    const end = x(USUAL.length - 1)
    const swap = phase(time, CHANGE, CHANGE + 0.6)
    const micro = swap < 0.5 ? USUAL : VARIANT
    // The microRNA stays where its seed fits.
    const fit = sites.map((s) => holds(micro, s))
    const land = phase(time, MATCH + 0.7, MATCH + 1.5)
    const move = phase(time, MOVE, MOVE + 1.2)
    const y = mix(rows[0] - 18 * (1 - land), rows[1], move) - 14 * Math.sin(Math.PI * move)
    const tight = [land * (1 - phase(time, MOVE, MOVE + 0.2)), phase(time, MOVE + 1.1, MOVE + 1.4)]

    let out = ''
    sites.forEach((s, r) => {
      const top = rows[r]
      const held = r ? tight[1] > 0 : tight[0] > 0 && fit[0]
      out += line(`M${left - 12} ${top + 37}H${end + 12}`, COLOR.soft, 1.6)
      ;[...s].forEach((l, k) => {
        const inSeed = k >= SEED[0] && k < SEED[1]
        const key = k === CHANGED
        out += base(x(k), top + 31, l, key ? COLOR.ink : inSeed ? COLOR.soft : COLOR.dim, key ? 19 : 17)
        if (pairs(micro[k], l)) out += fade(tight[r], line(`M${x(k)} ${top + 6}v8`, inSeed ? COLOR.ink : COLOR.dim, inSeed ? 2 : 1.2))
      })
      // The letters no longer pair here.
      if (!r && !fit[0]) {
        out += fade(tight[0], line(`M${x(CHANGED) - 4} ${top + 6}l8 8m0 -8l-8 8`, COLOR.pink, 2))
      }
      const words: Bilingual = r
        ? held ? { en: 'Now held', ko: '새로 붙잡힘' } : { en: 'mRNA of another gene: one letter does not match', ko: '다른 유전자의 mRNA: 글자 하나가 맞지 않음' }
        : held || time < CHANGE ? { en: 'mRNA of a gene: letters match', ko: '한 유전자의 mRNA: 글자의 짝이 맞음' } : { en: 'No longer held', ko: '더는 붙잡히지 않음' }
      const strong = r ? held : !held && time >= CHANGE
      out += label(left - 12, top + 55, words, { color: strong ? COLOR.pink : COLOR.soft })
    })
    // The microRNA with its letters (faded out mid-flight while crossing row 0 to avoid collision).
    const flightDim = Math.max(0, 1 - 3.2 * Math.sin(Math.PI * move))
    out += line(`M${left - 12} ${n1(y - 17)}H${end + 12}`, COLOR.ink, 2.4)
    let microLetters = ''
    ;[...USUAL].forEach((l, k) => {
      const inSeed = k >= SEED[0] && k < SEED[1]
      if (k !== CHANGED) return void (microLetters += base(x(k), y, l, inSeed ? COLOR.ink : COLOR.soft, 17))
      const oldOp = Math.max(0, 1 - swap * 2.3)
      const newOp = Math.max(0, (swap - 0.45) * 1.9)
      microLetters +=
        fade(oldOp, base(x(k), y - 14 * swap, l, COLOR.ink, 17)) +
        fade(newOp, base(x(k), y, VARIANT[k], COLOR.pink, mix(26, 20, swap)))
    })
    out += fade(flightDim, microLetters)
    const first = phase(time, MATCH + 1.4, MATCH + 1.8) * (1 - phase(time, MOVE, MOVE + 0.3))
    out += fade(
      first,
      line(`M${x(SEED[0]) - 8} 66v-6H${x(SEED[1] - 1) + 8}v6`, COLOR.soft, 1.2) +
        label(x(SEED[0]) - 8, 52, { en: 'Seed: the part that finds a match', ko: 'seed: 짝을 찾는 자리' })
    )
    out += label(left - 12, 22, { en: 'miR-873-5p: a microRNA, a small RNA that controls genes', ko: 'miR-873-5p: 유전자를 조절하는 작은 RNA, microRNA의 하나' }, { color: COLOR.ink })
    return fade(seen, out)
  }

  /** A wavy strand of mRNA. */
  function strand(x: number, y: number, angle: number, color: string): string {
    const l = RESULT.length / 4
    return `<path d="M0 0q${n1(l / 2)} 4 ${n1(l)} 0t${n1(l)} 0t${n1(l)} 0t${n1(l)} 0" transform="translate(${n1(x)} ${n1(y)}) rotate(${n1((angle * 180) / Math.PI)})" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round"/>`
  }

  /** The start of the microRNA, with a comb of letters. */
  const heading = (x: number, text: string) =>
    [...text.slice(0, 8)].map((l, k) => base(x + 6 + 13 * k, 42, l, k === CHANGED ? (text === VARIANT ? COLOR.pink : COLOR.ink) : COLOR.soft, k === CHANGED ? 17 : 14)).join('') +
    base(x + 6 + 13 * 8 + 2, 42, '…', COLOR.soft, 14)

  function pulldown(time: number): string {
    const seen = phaseInOut(time, PULL - 0.25, PULL + 0.35)
    if (seen <= 0) return ''
    const sort = phaseInOut(time, SHOW, SHOW + 1.1)
    const wash = phaseInOut(time, WASH, WASH + 1)
    const names: Bilingual[] = [
      { en: 'Usual microRNA', ko: '원래 microRNA' },
      { en: 'With the variant', ko: '변이가 있는 microRNA' },
    ]
    let out = line('M248 10V209', COLOR.faint)
    sides.forEach((strands, side) => {
      const shift = 252 * side
      const color = side ? COLOR.pink : COLOR.ink
      const hx = mix(8 + shift + 4 * side, COLUMN[side], sort)
      out += label(hx, 20, names[side], { color: COLOR.ink, role: 'head' }) + heading(hx, side ? VARIANT : USUAL)
      // Magnetic beads carrying the microRNA, plus U-shaped magnet cue during pulldown.
      let beads = ''
      BEADS.forEach(([x, y]) => {
        beads += range(8).map((k) => {
          const a = (2 * Math.PI * (k + 0.5)) / 8
          return line(`M${n1(x + shift + 13 * Math.cos(a))} ${n1(y + 13 * Math.sin(a))}L${n1(x + shift + 22 * Math.cos(a))} ${n1(y + 22 * Math.sin(a))}`, color, 2.2)
        }).join('')
        beads +=
          `<circle cx="${x + shift}" cy="${y}" r="13" fill="${COLOR.faint}" stroke="${COLOR.soft}" stroke-width="1.2"/>` +
          `<circle cx="${x + shift}" cy="${y}" r="5.5" fill="${COLOR.dim}"/>`
      })
      beads += placeMotif('m-magnet-pulldown', 192 + shift, 86, 0.165, { color: side ? COLOR.pink : COLOR.soft, opacity: 0.72 + 0.2 * wash })
      out += fade(1 - sort, beads)
      strands.forEach((s, i) => {
        const grab = phaseOut(time, PULL + 0.6 + 0.03 * i, PULL + 1.4 + 0.03 * i)
        const drift = 3 * Math.sin(1.6 * Math.min(time, END) + s.wave)
        const from: Spot = [s.float[0] + shift + drift, s.float[1] + drift]
        if (!s.kept) return void (out += fade(1 - wash, strand(from[0], from[1] - 8 * wash, s.turn, COLOR.dim)))
        const x = mix(mix(from[0], s.bead[0] + shift, grab), s.row[0], sort)
        const y = mix(mix(from[1], s.bead[1], grab), s.row[1], sort)
        // Turn the short way round.
        const near = s.angle + 2 * Math.PI * Math.round((s.turn - s.angle) / (2 * Math.PI))
        const down = Math.PI / 2 + 2 * Math.PI * Math.round((near - Math.PI / 2) / (2 * Math.PI))
        out += strand(x, y, mix(mix(s.turn, near, grab), down, sort), grab > 0.5 ? color : COLOR.dim)
      })
    })
    out += fade(
      phaseOut(time, PULL + 0.4, PULL + 0.9) * (1 - phaseOut(time, SHOW - 0.2, SHOW + 0.2)),
      placeMotif('m-magnet-pulldown', 32, 265, 0.135, { color: COLOR.pink }) +
        label(62, 269, { en: 'Magnetic bead with the microRNA', ko: 'microRNA를 붙인 자석 구슬' }, { role: 'meta' }) +
        strand(268, 265, 0, COLOR.soft) +
        label(301, 269, { en: 'mRNA in cells', ko: '세포 속 mRNA' }, { role: 'meta' })
    )
    return fade(seen, out)
  }

  /** Four genes and the number of genes held by each microRNA. */
  function result(time: number): string {
    const seen = phase(time, SHOW + 0.7, SHOW + 1.3)
    if (seen <= 0) return ''
    let out =
      strand(8, 38, 0, COLOR.soft) + label(39, 42, 'mRNA') +
      dots([[11, 222]], 3, COLOR.ink) + label(20, 226, { en: 'Gene linked to autism', ko: '자폐 관련 유전자' })
    CAUGHT.forEach(({ name, autism, change }, g) => {
      const y = RESULT.y + RESULT.row * g
      out += line(`M8 ${y + 32.5}H472`, COLOR.faint)
      out += (autism ? dots([[11, y + 13]], 3, COLOR.ink) : '') + label(20, y + 17, name, { color: COLOR.ink }) + label(472, y + 17, change, { anchor: 'end', color: COLOR.pink })
      counts[g].forEach((n, side) => {
        if (!n) out += line(`M${COLUMN[side] + 2} ${y + 13}h12`, COLOR.dim, 1.6)
      })
    })
    const grow = phase(time, SHOW + 1.6, SHOW + 2.4)
    const total = TARGETS.reduce((a, b) => a + b, 0)
    const names: Bilingual[] = [
      { en: 'Usual only', ko: '원래 것만' },
      { en: 'Both', ko: '둘 다' },
      { en: 'Variant only', ko: '변이만' },
    ]
    let from = 8
    let bar = label(8, 246, { en: 'Number of genes held', ko: '붙잡힌 유전자 수' })
    TARGETS.forEach((n, k) => {
      const width = (464 * n) / total
      const middle = from + width / 2
      bar +=
        area(box(from, 252, width - 2, 21), [COLOR.ink, COLOR.dim, COLOR.pink][k]) +
        label(middle, 267, n.toLocaleString('en-US'), { anchor: 'middle', color: COLOR.bg, extra: 'style="font-weight:700"' }) +
        label(middle, 290, names[k], { anchor: 'middle', color: [COLOR.ink, COLOR.soft, COLOR.pink][k] })
      from += width
    })
    return fade(seen, out) + fade(grow, bar)
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') + places(time) + enrichment(time) + matching(time) + pulldown(time) + result(time),
    caption(time) {
      if (time < LISTED) return { en: 'Rare variants can also fall in DNA that controls genes', ko: '유전자를 조절하는 부위에도 있는 변이' }
      if (time < MATCH) return { en: 'Autism-linked genes: more such variants than by chance', ko: '우연히 기대되는 수보다 변이가 더 많은 자폐 관련 유전자' }
      if (time < CHANGE) return { en: 'A microRNA holds mRNAs whose letters match its own', ko: '글자의 짝이 맞는 mRNA를 붙잡는 microRNA' }
      if (time < PULL) return { en: 'One letter changes, and a different mRNA matches', ko: '글자 하나가 바뀌자 달라진 짝' }
      if (time < SHOW) return { en: 'The test: pulling out the mRNAs that each microRNA holds', ko: '실험: microRNA가 붙잡은 mRNA를 자석 구슬로 건져 내기' }
      return { en: 'One letter changes which genes are held, autism genes included', ko: '글자 하나로 달라진 유전자 목록, 자폐 관련 유전자도 포함' }
    },
  }
}
