/**
 * Rare variants in regulatory DNA, after Williams, An et al. (2019), Molecular Psychiatry
 * (doi:10.1038/s41380-018-0049-x).
 *
 * 1. Regulatory DNA architecture (Fig. 1): three regulatory classes outside protein-coding
 *    exons — a promoter bound by a regulator protein, a microRNA binding site on an mRNA 3' UTR,
 *    and a microRNA gene processed from a hairpin precursor — each hit by a rare single-letter
 *    variant predicted to alter gene control.
 * 2. Cohort burden & disease-gene enrichment (Fig. 2): re-analysis of 48 autistic children and
 *    80 parents in Australian families found ~299 rare predicted-effect regulatory variants per
 *    autistic child on average, comparable to 288 in protein-coding DNA. Regulatory variants
 *    were enriched in autism-linked genes above chance, but not in Crohn's disease or coronary
 *    artery disease genes (40 dots represent 4,000 simulated genes; 1.25x is an illustrative ratio).
 * 3. Brain microRNA miR-873-5p seed variant (Fig. 3a): four microRNAs carried sequence variants.
 *    In brain-expressed miR-873-5p, a single base change at seed position 3 (A to U in RNA,
 *    positions 2-8) disrupts Watson-Crick pairing with an original mRNA target and matches a
 *    different target mRNA instead.
 * 4. Experimental pulldown in human neuroblastoma cells (Fig. 3b): magnetic-bead pulldown of
 *    usual and variant miR-873-5p captures ~3,200 target genes each (2,321 shared, 905 usual
 *    only, 928 variant only). Among autism-linked genes, NRXN2 drops (log2 FC 1.8 to 1.1),
 *    LINGO2 is lost (0.72 to n.s.), CNTNAP2 rises slightly (0.58 to 0.75), and FOXP1 is newly
 *    captured (n.s. to 0.53).
 * 5. Family inheritance, additive-hit hypothesis & caveats: the miR-873-5p variant was inherited
 *    from an unaffected father, so it is not sufficient for autism on its own. Authors proposed
 *    an additive effect with other variants such as maternal NRXN1 (hypothesis), noting the
 *    neuroblastoma cell model and partial coverage of regulatory regions.
 */
import {
  COLOR, HALO, dots, label, line, mean, mix, n1, phase, phaseInOut, phaseOut, placeMotif, range, shuffle,
  type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_BRAIN_ADULT, MOTIF_CULTURE_DISH } from './motifs/brain'
import { MOTIF_MAGNET_PULLDOWN, MOTIF_TF_DIMER } from './motifs/cells'

const MONO = 'font-family:var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)'

const DEFS =
  MOTIF_TF_DIMER +
  MOTIF_MAGNET_PULLDOWN +
  MOTIF_BRAIN_ADULT +
  MOTIF_CULTURE_DISH +
  `<linearGradient id="regvariants-rail-fade" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.dim}" stop-opacity="0"/>` +
  `<stop offset="10%" stop-color="${COLOR.dim}" stop-opacity="0.85"/>` +
  `<stop offset="90%" stop-color="${COLOR.dim}" stop-opacity="0.85"/>` +
  `<stop offset="100%" stop-color="${COLOR.dim}" stop-opacity="0"/>` +
  `</linearGradient>` +
  `<radialGradient id="regvariants-pink-glow" cx="50%" cy="50%" r="50%">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0.28"/>` +
  `<stop offset="68%" stop-color="${COLOR.pink}" stop-opacity="0.08"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0"/>` +
  `</radialGradient>`

const DNA = 'ACGT'
const RNA = 'ACGU'
const DNA_PAIR: Record<string, string> = { A: 'T', T: 'A', C: 'G', G: 'C' }
const RNA_PAIR: Record<string, string> = { A: 'U', U: 'A', C: 'G', G: 'C' }

/** Mature miR-873-5p sequence (21 nt); position 3 (index 2) changes from A to U inside seed (nt 2-8). */
const USUAL = 'GCAGGAACUUGUGAGUCUCCU'
const CHANGED = 2
const VARIANT = USUAL.slice(0, CHANGED) + 'U' + USUAL.slice(CHANGED + 1)
const SEED = [1, 8]

/** Act 1 three zoom cards: Promoter, microRNA binding site, microRNA gene. */
const CARDS = {
  x0: [14, 169, 324],
  cx: [85, 240, 395],
  w: 142,
  top: 82,
  h: 174,
  letters: [7, 7, 6],
  pitch: [16, 16, 14.8],
  hit: [3, 3, 2],
}

/** Act 2 cohort burden & 3-disease enrichment simulation (40 dots = 4,000 genes). */
const GENES = 4000
const DRAWN = 40
const LISTS = [1.25, 1, 1]
const CHANCE = 0.4
const ENRICH = { left: 32, pitch: 10.2, y: [154, 198, 242] }

/** Act 3 miR-873-5p seed pairing geometry. */
const PAIRING = { left: 30, pitch: 21, y: [100, 208] }

/** Act 4 experimental pulldown genes and published log2 fold-change enrichments. */
const CAUGHT: Array<{
  name: string
  autism: boolean
  log2: [number | null, number | null]
  change: Bilingual
}> = [
  { name: 'NRXN2', autism: true, log2: [1.8, 1.1], change: { en: 'less', ko: '줄어듦' } },
  { name: 'LINGO2', autism: false, log2: [0.72, null], change: { en: 'lost', ko: '사라짐' } },
  { name: 'CNTNAP2', autism: true, log2: [0.58, 0.75], change: { en: 'slightly more', ko: '조금 증가' } },
  { name: 'FOXP1', autism: true, log2: [null, 0.53], change: { en: 'new', ko: '새로 생김' } },
]
const COPIES = 40000
const STRANDS = 5
const BEADS: Array<[number, number]> = [[108, 128], [72, 198], [156, 198]]
const TARGETS = [905, 2321, 928]

/** Timeline in seconds (43.5s = 1.52x of original 28.6s across five scientific acts). */
const ACT2 = 7.4
const ENRICH_AT = 9.8
const SORT = 12.6
const ACT3 = 16.8
const CHANGE = 20.6
const MOVE = 22.4
const ACT4 = 26.8
const WASH = 29.0
const READOUT = 31.6
const ACT5 = 36.6
const END = 43.5

type Spot = [number, number]
interface Strand {
  gene: number
  float: Spot
  turn: number
  bead: Spot
  angle: number
  row: Spot
  kept: boolean
  wave: number
}

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

const pairs = (a: string, b: string) => RNA_PAIR[a] === b
const holds = (micro: string, site: string) =>
  range(SEED[1] - SEED[0]).every((k) => pairs(micro[SEED[0] + k], site[SEED[0] + k]))

export function create(random: Random): Scene {
  const letter = (from: string) => from[Math.floor(4 * random())]
  const other = (from: string, not: string) => shuffle([...from].filter((l) => l !== not), random)[0]

  const panels = [DNA, RNA, RNA].map((alphabet, p) => {
    const text = range(CARDS.letters[p]).map(() => letter(alphabet))
    return { text, changed: other(alphabet, text[CARDS.hit[p]]) }
  })

  const lists = LISTS.map((ratio) => {
    const share = mean(range(GENES).map(() => (random() < CHANCE * ratio ? 1 : 0)))
    const hit = Math.round(DRAWN * share)
    return { hit, place: shuffle(range(DRAWN), random), at: range(DRAWN).map(() => random()) }
  })
  const chance = DRAWN * mean(range(GENES).map(() => (random() < CHANCE ? 1 : 0)))

  const site = (micro: string) =>
    [...micro].map((l, k) => (k >= SEED[0] && k < SEED[1] ? RNA_PAIR[l] : letter(RNA))).join('')
  const sites = [site(USUAL), site(VARIANT)]

  const counts = CAUGHT.map(({ log2 }) =>
    log2.map((value) => {
      if (value === null) return 0
      const extra = 2 ** value - 1
      return Math.max(1, Math.round((3 * STRANDS * range(COPIES).filter(() => random() < extra / 3).length) / COPIES))
    })
  )

  const sides = [0, 1].map((side): Strand[] => {
    const slots = shuffle(
      BEADS.flatMap(([x, y]) => range(8).map((k) => ({ x, y, angle: (2 * Math.PI * (k + 0.5)) / 8 }))),
      random
    )
    const kept = counts.flatMap((c, gene) => range(c[side]).map((k) => ({ gene, k })))
    const loose = range(11).map(() => ({ gene: -1, k: 0 }))
    const floats = shuffle(range(36), random)
    return [...kept, ...loose].map(({ gene, k }, i) => {
      const f = floats[i % 36]
      const slot = slots[i % slots.length]
      return {
        gene,
        kept: gene >= 0,
        float: [38 + 26 * (f % 6) + 6 * random(), 98 + 23 * Math.floor(f / 6) + 6 * random()],
        turn: 2 * Math.PI * random(),
        bead: [slot.x + 21 * Math.cos(slot.angle), slot.y + 21 * Math.sin(slot.angle)],
        angle: slot.angle,
        row: [100 + 8 * Math.min(k, 7), 86 + 34 * Math.max(0, gene) + (side ? 3.5 : -4.5)],
        wave: 2 * Math.PI * random(),
      }
    })
  })

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

  const between = (time: number, from: number, to: number) =>
    phaseInOut(time, from - 0.25, from + 0.35) * (1 - phaseInOut(time, to - 0.45, to + 0.15))

  const base = (x: number, y: number, text: string, color: string, size: number, bold = true) =>
    label(x, y, text, {
      anchor: 'middle',
      color,
      extra: `style="${MONO};font-size:${size}px;font-weight:${bold ? 600 : 400}"`,
    })

  /** Act 1: Regulatory DNA architecture and three rare single-letter variant classes. */
  function places(time: number): string {
    const seen = 1 - phaseInOut(time, ACT2 - 0.45, ACT2 + 0.15)
    if (seen <= 0) return ''

    const trackY = 53
    const boxes: Array<[number, number]> = [[34, 72], [204, 74], [374, 66]]
    const names: Bilingual[] = [
      { en: 'Promoter', ko: '프로모터' },
      { en: 'microRNA binding site', ko: 'microRNA 결합 부위' },
      { en: 'microRNA gene', ko: 'microRNA 유전자' },
    ]
    const subs: Bilingual[] = [
      { en: 'Controls gene onset', ko: '유전자 발현 개시 조절' },
      { en: "mRNA 3' UTR target site", ko: "mRNA 3' UTR 결합 자리" },
      { en: 'Alters microRNA itself', ko: 'microRNA 서열 자체 변화' },
    ]

    let out =
      label(14, 21, { en: 'Regulatory DNA outside protein code', ko: '단백질 정보 바깥의 조절 부위' }, { color: COLOR.ink, role: 'head' }) +
      label(466, 21, { en: '48 autistic children, 80 parents', ko: '호주 가족 자녀 48명, 부모 80명' }, { anchor: 'end', color: COLOR.soft, role: 'meta' }) +
      // Genomic backbone with break before separate microRNA locus
      line(`M14 ${trackY}H342M358 ${trackY}H466`, COLOR.dim, 1.4) +
      line(`M345 ${trackY + 5}L350 ${trackY - 5}M351 ${trackY + 5}L356 ${trackY - 5}`, COLOR.dim, 1.1) +
      // TSS bent arrow leaving promoter toward coding exons
      line(`M109 ${trackY}V40H118M115 37.5L118 40L115 42.5`, COLOR.soft, 1.1) +
      // Coding exons
      rbox(122, trackY - 7, 30, 14, 2.5, COLOR.dim, 'fill-opacity="0.65"') +
      rbox(162, trackY - 7, 34, 14, 2.5, COLOR.dim, 'fill-opacity="0.65"') +
      label(159, 39, { en: 'Protein code', ko: '단백질 정보' }, { anchor: 'middle', color: COLOR.dim, extra: 'style="font-size:9.5px"' })

    panels.forEach(({ text, changed }, p) => {
      const enter = phaseOut(time, 0.35 + 0.65 * p, 0.95 + 0.65 * p)
      const swap = phaseInOut(time, 3.0 + 0.6 * p, 3.6 + 0.6 * p)
      const [bx, bw] = boxes[p]
      const xCard = CARDS.x0[p]
      const cx = CARDS.cx[p]
      const nLet = CARDS.letters[p]
      const pitch = CARDS.pitch[p]
      const x0 = p === 2 ? cx - ((nLet - 1) * pitch) / 2 - 11 : cx - ((nLet - 1) * pitch) / 2
      const at = (k: number) => x0 + pitch * k
      const leftX = at(0) - 9
      const rightX = at(nLet - 1) + 9
      const topY = 194
      const botY = 221
      const hitStroke = swap > 0.5 ? COLOR.pink : COLOR.ink

      out += rbox(bx, trackY - 8, bw, 16, 3, COLOR.bg, `stroke="${hitStroke}" stroke-width="1.3"`)

      let card =
        line(`M${bx} ${trackY + 10}L${xCard + 10} ${CARDS.top}M${bx + bw} ${trackY + 10}L${xCard + CARDS.w - 10} ${CARDS.top}`, COLOR.dim, 0.85, 'opacity="0.45"') +
        rbox(xCard, CARDS.top, CARDS.w, CARDS.h, 6, COLOR.faint, `fill-opacity="0.15" stroke="${COLOR.faint}" stroke-width="0.95"`) +
        label(cx, 100, names[p], { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' })

      // Molecular context artwork in the upper half of each card
      if (p === 0) {
        const tfLift = -3.5 * swap
        card +=
          placeMotif('m-tf-dimer', cx, 141 + tfLift, 0.255, { color: COLOR.dim, opacity: 0.92 }) +
          label(cx, 144 + tfLift, { en: 'Regulator', ko: '조절 단백질' }, { anchor: 'middle', color: COLOR.ink, extra: `style="font-size:9.5px;font-weight:600" ${HALO}` }) +
          line(`M${n1(leftX)} 179H${n1(rightX)}M${n1(leftX)} 227H${n1(rightX)}`, COLOR.soft, 1.3)
      } else if (p === 1) {
        // Mini mRNA transcript bar showing 3' UTR target region above the RNA duplex
        card +=
          line(`M${xCard + 16} 135H${xCard + CARDS.w - 16}`, COLOR.dim, 1.2) +
          rbox(xCard + 24, 129, 44, 12, 2.5, COLOR.dim, 'fill-opacity="0.55"') +
          rbox(xCard + 76, 129, 42, 12, 2.5, COLOR.pink, `fill-opacity="${mix(0.14, 0.26, swap).toFixed(2)}" stroke="${COLOR.pink}" stroke-opacity="0.65" stroke-width="0.9"`) +
          label(xCard + 46, 123, { en: 'Coding', ko: '단백질' }, { anchor: 'middle', color: COLOR.dim, extra: 'style="font-size:8.5px"' }) +
          label(xCard + 97, 123, "3' UTR", { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:8.5px;font-weight:600"' }) +
          line(`M${xCard + 97} 143V156`, COLOR.dim, 0.9, 'stroke-dasharray="2 2"') +
          label(cx, 170, 'microRNA', { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:10px;font-weight:600"' }) +
          line(`M${n1(leftX)} 179H${n1(rightX)}`, COLOR.ink, 1.5) +
          line(`M${n1(leftX - 6)} 227H${n1(rightX + 6)}`, COLOR.soft, 1.3)
      } else {
        // Precursor hairpin RNA: stem-loop folded back on itself with processing ticks
        card +=
          label(cx, 126, { en: 'Hairpin precursor', ko: '헤어핀 전구체 RNA' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
          label(cx - 10, 170, 'microRNA', { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:10px;font-weight:600"' }) +
          line(
            `M${n1(leftX)} 179H${n1(rightX)}C${n1(rightX + 20)} 170 ${n1(rightX + 30)} 188 ${n1(rightX + 28)} 203C${n1(rightX + 30)} 218 ${n1(rightX + 20)} 236 ${n1(rightX)} 227H${n1(leftX)}`,
            COLOR.soft,
            1.35
          ) +
          line(`M${n1(leftX + 2)} 179H${n1(rightX - 2)}`, COLOR.ink, 2.0) +
          // Processing cut ticks
          line(`M${n1(leftX + 4)} 174v-4M${n1(rightX - 4)} 174v-4`, COLOR.dim, 1.0)
      }

      const pairOf = p === 0 ? DNA_PAIR : RNA_PAIR
      const lettersMarkup = text
        .map((l, k) => {
          const hit = k === CARDS.hit[p]
          const lx = at(k)
          const partnerY = p === 1 ? topY : botY
          const mutY = p === 1 ? botY : topY
          const partner = base(lx, partnerY, pairOf[l], COLOR.dim, 13, false)
          const rung = line(`M${n1(lx)} 199v9`, COLOR.dim, 1.1)
          if (!hit) return partner + rung + base(lx, mutY, l, COLOR.ink, 13)
          const away = p === 1 ? 12 : -12
          const oldOp = Math.max(0, 1 - swap * 2.2)
          const newOp = Math.max(0, (swap - 0.45) * 1.9)
          const chipY = mutY - 12.2
          return (
            partner +
            fade(oldOp, rung + base(lx, mutY + away * swap, l, COLOR.ink, 13)) +
            fade(
              newOp,
              rbox(lx - 7.5, chipY, 15, 16, 3, COLOR.pink, `fill-opacity="0.22" stroke="${COLOR.pink}" stroke-width="1"`) +
                base(lx, mutY, changed, COLOR.pink, 14) +
                line(`M${n1(lx - 3)} 201l6 6m0 -6l-6 6`, COLOR.pink, 1.4)
            )
          )
        })
        .join('')

      card +=
        lettersMarkup +
        label(cx, 246, subs[p], { anchor: 'middle', color: COLOR.soft, role: 'meta' })

      out += fade(enter, card)
    })

    out += fade(
      phaseOut(time, 3.2, 3.8),
      rbox(14, 267, 13, 14, 3, COLOR.pink, `fill-opacity="0.22" stroke="${COLOR.pink}" stroke-width="1"`) +
        base(20.5, 277.5, 'U', COLOR.pink, 10) +
        label(34, 278, { en: 'Rare single-letter variant predicted to alter gene control', ko: '유전자 조절에 영향이 예측된 드문 단일 글자 변이' }, { color: COLOR.pink, role: 'meta' })
    )
    return fade(seen, out)
  }

  /** Act 2: Per-child regulatory vs coding burden (~299 vs 288) and disease-gene enrichment. */
  function enrichment(time: number): string {
    const seen = between(time, ACT2, ACT3)
    if (seen <= 0) return ''

    const barGrow = phaseOut(time, ACT2 + 0.55, ACT2 + 1.8)
    const regGrow = phaseOut(time, ACT2 + 1.0, ACT2 + 2.25)
    const panelIn = phaseOut(time, ACT2 + 0.35, ACT2 + 1.0)
    const sorted = phaseInOut(time, SORT, SORT + 1.05)
    const lineIn = phaseOut(time, SORT + 1.05, SORT + 1.6)

    const trackX = 160
    const trackW = 248
    const regW = (299 / 330) * trackW * regGrow
    const codW = (288 / 330) * trackW * barGrow

    let out =
      label(14, 21, { en: 'Rare regulatory variants in autism families', ko: '자폐 가족의 조절 부위 희귀 변이 분석' }, { color: COLOR.ink, role: 'head' }) +
      label(466, 21, { en: '48 autistic children, 80 parents', ko: '자폐 자녀 48명, 부모 80명' }, { anchor: 'end', color: COLOR.soft, role: 'meta' }) +
      // Top quantitative card: 299 regulatory vs 288 protein-coding per autistic child
      rbox(14, 32, 452, 62, 6, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.95"`) +
      label(26, 48, { en: 'Average rare predicted-effect variants per autistic child', ko: '자폐 자녀 한 명당 평균 희귀 예측 변이 수' }, { color: COLOR.soft, role: 'meta' }) +
      // Row 1: Regulatory DNA (299)
      label(26, 67, { en: 'Regulatory DNA', ko: '조절 부위 DNA' }, { color: COLOR.pink, extra: 'style="font-size:11px;font-weight:600"' }) +
      rbox(trackX, 58, trackW, 10, 3, COLOR.faint, 'fill-opacity="0.40"') +
      (regW > 0.5 ? rbox(trackX, 58, regW, 10, 3, COLOR.pink) : '') +
      fade(regGrow, label(454, 67, { en: '~299', ko: '약 299개' }, { anchor: 'end', color: COLOR.pink, extra: 'style="font-size:11.5px;font-weight:700"' })) +
      // Row 2: Protein-coding DNA (288)
      label(26, 84, { en: 'Protein-coding DNA', ko: '단백질 정보 부위' }, { color: COLOR.soft, extra: 'style="font-size:11px"' }) +
      rbox(trackX, 75, trackW, 10, 3, COLOR.faint, 'fill-opacity="0.40"') +
      (codW > 0.5 ? rbox(trackX, 75, codW, 10, 3, COLOR.ink, 'fill-opacity="0.72"') : '') +
      fade(barGrow, label(454, 84, { en: '288', ko: '288개' }, { anchor: 'end', color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }))

    // Bottom card: 3-disease enrichment dot test
    const names: Bilingual[] = [
      { en: 'Genes linked to autism', ko: '자폐 관련 유전자' },
      { en: "Genes linked to Crohn's disease", ko: '크론병 관련 유전자' },
      { en: 'Genes linked to coronary artery disease', ko: '관상동맥질환 관련 유전자' },
    ]
    const badges: Bilingual[] = [
      { en: 'Above chance', ko: '기대치 초과' },
      { en: 'At chance', ko: '기대치 수준' },
      { en: 'At chance', ko: '기대치 수준' },
    ]
    const xOf = (i: number) => ENRICH.left + ENRICH.pitch * i
    const plain: Spot[] = []
    const marked: Spot[] = []
    let panel =
      rbox(14, 104, 452, 168, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.95"`) +
      dots([[28, 118]], 3.4, COLOR.dim) +
      label(37, 121.5, { en: 'Each dot: 100 genes (4,000 total)', ko: '점 하나: 유전자 100개 (총 4,000개)' }, { color: COLOR.soft, role: 'meta' }) +
      dots([[268, 118]], 3.4, COLOR.pink) +
      label(277, 121.5, { en: 'Carries rare regulatory variant', ko: '조절 부위 희귀 변이 보유' }, { color: COLOR.pink, role: 'meta' })

    lists.forEach(({ hit, place, at }, r) => {
      const y = ENRICH.y[r]
      panel += label(26, y - 13, names[r], {
        color: r === 0 ? COLOR.ink : COLOR.soft,
        extra: r === 0 ? 'style="font-size:11.5px;font-weight:600"' : 'style="font-size:11px"',
      })
      range(DRAWN).forEach((i) => {
        const lit = i < hit && time > ENRICH_AT + 0.45 + 1.35 * at[i]
        ;(lit ? marked : plain).push([mix(xOf(place[i]), xOf(i), sorted), y])
      })
      panel += fade(
        lineIn,
        rbox(
          388,
          y - 23,
          66,
          15,
          7.5,
          r === 0 ? COLOR.pink : COLOR.faint,
          `fill-opacity="${r === 0 ? '0.18' : '0.32'}" stroke="${r === 0 ? COLOR.pink : COLOR.dim}" stroke-opacity="${r === 0 ? '0.68' : '0.45'}" stroke-width="0.85"`
        ) +
          label(421, y - 12.5, badges[r], {
            anchor: 'middle',
            color: r === 0 ? COLOR.pink : COLOR.soft,
            extra: 'style="font-size:9px;font-weight:600"',
          })
      )
    })

    panel += dots(plain, 3.5, COLOR.dim) + dots(marked, 3.5, COLOR.pink)
    const level = ENRICH.left + ENRICH.pitch * (chance - 0.5)
    const rowSegs = ENRICH.y.map((ry) => `M${n1(level)} ${ry - 8}v16`).join('') + `M${n1(level)} 251v3`
    panel += fade(
      lineIn,
      line(rowSegs, COLOR.ink, 1.5, 'stroke-dasharray="3 2"') +
        label(level, 265, { en: 'Expected by chance', ko: '우연히 기대되는 수' }, { anchor: 'middle', color: COLOR.ink, role: 'meta' })
    )

    out += fade(panelIn, panel)
    out += fade(
      panelIn,
      label(14, 288, {
        en: 'Illustrative 4,000-gene panel reflecting significant enrichment in autism genes only',
        ko: '자폐 관련 유전자에만 변이가 유의하게 몰린 결과를 4,000개 유전자 모형으로 표현',
      }, { color: COLOR.dim, role: 'meta' })
    )
    return fade(seen, out)
  }

  /** Act 3: Brain-expressed miR-873-5p and single-letter seed change (pos 3: A to U). */
  function matching(time: number): string {
    const seen = between(time, ACT3, ACT4)
    if (seen <= 0) return ''

    const { left, pitch, y: rows } = PAIRING
    const x = (k: number) => left + pitch * k
    const end = x(USUAL.length - 1)
    const swap = phaseInOut(time, CHANGE, CHANGE + 0.65)
    const micro = swap < 0.5 ? USUAL : VARIANT
    const fit = sites.map((s) => holds(micro, s))
    const land = phaseOut(time, ACT3 + 0.55, ACT3 + 1.4)
    const move = phaseInOut(time, MOVE, MOVE + 1.45)
    const y = mix(rows[0] - 20 * (1 - land), rows[1], move) - 10 * Math.sin(Math.PI * move)
    const tight = [land * (1 - phase(time, MOVE, MOVE + 0.2)), phaseOut(time, MOVE + 1.3, MOVE + 1.7)]

    const seedLeft = x(SEED[0]) - 10
    const seedW = x(SEED[1] - 1) - x(SEED[0]) + 20

    let out =
      label(14, 21, { en: 'Brain microRNA miR-873-5p: seed variant', ko: '뇌 발현 microRNA miR-873-5p의 seed 변이' }, { color: COLOR.ink, role: 'head' }) +
      label(14, 37, { en: '4 microRNAs altered; position 3 changes A to U', ko: '4개 microRNA에서 변이 발견, 3번 자리 A가 U로 변화' }, { color: COLOR.soft, role: 'meta' }) +
      // Human brain expression badge in top right
      rbox(366, 9, 100, 34, 6, COLOR.faint, `fill-opacity="0.20" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      placeMotif('m-brain-adult', 385, 26, 0.068, { color: COLOR.soft, opacity: 0.92 }) +
      label(403, 23, { en: 'Human brain', ko: '사람 뇌' }, { color: COLOR.ink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
      label(403, 35, { en: 'All regions', ko: '전체 발현' }, { color: COLOR.soft, extra: 'style="font-size:9px"' }) +
      // Dedicated duplex-only seed-region frames (never cross status label text)
      rbox(seedLeft, 76, seedW, 70, 5, COLOR.faint, `fill-opacity="${mix(0.16, 0.08, move).toFixed(2)}" stroke="${COLOR.dim}" stroke-opacity="${mix(0.40, 0.22, move).toFixed(2)}" stroke-width="0.85" stroke-dasharray="3 2.5"`) +
      rbox(seedLeft, 184, seedW, 70, 5, COLOR.faint, `fill-opacity="${mix(0.08, 0.16, move).toFixed(2)}" stroke="${COLOR.dim}" stroke-opacity="${mix(0.22, 0.42, move).toFixed(2)}" stroke-width="0.85" stroke-dasharray="3 2.5"`) +
      line(`M${n1(seedLeft)} 69v-5H${n1(seedLeft + seedW)}v5`, COLOR.soft, 1.1) +
      label(seedLeft + seedW / 2, 59, { en: 'Seed (nt 2-8)', ko: 'seed (2-8번 자리)' }, { anchor: 'middle', color: COLOR.ink, role: 'meta' }) +
      // Position 3 mutation pill
      fade(
        phaseOut(time, CHANGE + 0.15, CHANGE + 0.6),
        rbox(204, 48, 128, 18, 9, COLOR.pink, `fill-opacity="0.16" stroke="${COLOR.pink}" stroke-opacity="0.68" stroke-width="0.9"`) +
          label(268, 60.5, { en: 'Seed pos 3: A → U', ko: 'seed 3번: A → U' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:10px;font-weight:600"' })
      )

    sites.forEach((s, r) => {
      const top = rows[r]
      const held = r ? tight[1] > 0 : tight[0] > 0 && fit[0]
      out += line(`M${left - 12} ${top + 42}H${end + 12}`, COLOR.soft, 1.5)
      ;[...s].forEach((l, k) => {
        const inSeed = k >= SEED[0] && k < SEED[1]
        const key = k === CHANGED
        out += base(x(k), top + 34, l, key ? COLOR.ink : inSeed ? COLOR.soft : COLOR.dim, key ? 16 : 14.5, inSeed)
        if (pairs(micro[k], l)) {
          const isNewPink = r === 1 && key && swap > 0.5
          out += fade(
            tight[r],
            line(
              `M${n1(x(k))} ${top + 8}v10`,
              isNewPink ? COLOR.pink : inSeed ? COLOR.ink : COLOR.dim,
              isNewPink ? 2.2 : inSeed ? 1.8 : 1.1
            )
          )
        }
      })
      if (!r && !fit[0]) {
        out += fade(tight[0], line(`M${n1(x(CHANGED) - 4.5)} ${top + 8.5}l9 9m0 -9l-9 9`, COLOR.pink, 2.0))
      }
      const words: Bilingual = r
        ? held
          ? { en: 'New 7/7 seed match: newly held', ko: 'seed 7글자 새로 일치: 새로 붙잡힘' }
          : { en: 'Different gene mRNA: mismatch at pos 3', ko: '다른 유전자 mRNA: 3번 자리 한 글자 불일치' }
        : held || time < CHANGE
          ? { en: 'Original target mRNA: 7/7 seed match', ko: '기존 표적 mRNA: seed 7글자 모두 일치' }
          : { en: 'Mismatch at pos 3: no longer held', ko: '3번 자리 불일치: 더는 붙잡지 못함' }
      const strong = r ? held : !held && time >= CHANGE
      out += label(left - 12, top + 58, words, {
        color: strong ? COLOR.pink : COLOR.soft,
        extra: strong ? 'style="font-size:11px;font-weight:600"' : 'style="font-size:11px"',
      })
    })

    // Gliding miR-873-5p strand; dims only at the brief instant it crosses Row 0 letters
    const row0Cross = Math.exp(-(((y - 134) / 14) ** 2))
    const flightDim = Math.max(0.18, 1 - 0.85 * row0Cross)
    out += fade(Math.max(0.35, 1 - 0.65 * row0Cross), line(`M${left - 12} ${n1(y - 16)}H${end + 12}`, COLOR.ink, 2.2))
    let microLetters = ''
    ;[...USUAL].forEach((l, k) => {
      const inSeed = k >= SEED[0] && k < SEED[1]
      if (k !== CHANGED) {
        microLetters += base(x(k), y, l, inSeed ? COLOR.ink : COLOR.soft, 15, inSeed)
        return
      }
      const oldOp = Math.max(0, 1 - swap * 2.2)
      const newOp = Math.max(0, (swap - 0.45) * 1.9)
      microLetters +=
        fade(oldOp, base(x(k), y - 12 * swap, l, COLOR.ink, 15)) +
        fade(
          newOp,
          rbox(x(k) - 8.5, y - 13.5, 17, 18, 3.5, COLOR.pink, `fill-opacity="0.24" stroke="${COLOR.pink}" stroke-width="1.1"`) +
            base(x(k), y, VARIANT[k], COLOR.pink, 16)
        )
    })
    out += fade(flightDim, microLetters)
    out += label(14, 289, {
      en: "5'→3' miR-873-5p paired to complementary 3'→5' mRNA seed sites",
      ko: 'miR-873-5p와 표적 mRNA 사이의 상보적 염기쌍 결합 모형',
    }, { color: COLOR.dim, role: 'meta' })
    return fade(seen, out)
  }

  /** Wavy mRNA strand used during the magnetic-bead pulldown assay. */
  function strand(x: number, y: number, angle: number, color: string): string {
    const l = 5.5
    return `<path d="M0 0q${n1(l / 2)} 3.4 ${n1(l)} 0t${n1(l)} 0t${n1(l)} 0t${n1(l)} 0" transform="translate(${n1(x)} ${n1(y)}) rotate(${n1((angle * 180) / Math.PI)})" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round"/>`
  }

  /** Seed comb header for Usual vs Variant miR-873-5p in Act 4A. */
  const seedComb = (x: number, y: number, text: string, isVariant: boolean) =>
    [...text.slice(0, 8)]
      .map((l, k) => {
        const lx = x + 6 + 13 * k
        if (k === CHANGED && isVariant) {
          return (
            rbox(lx - 6.5, y - 11.5, 13, 15, 2.5, COLOR.pink, `fill-opacity="0.22" stroke="${COLOR.pink}" stroke-width="0.9"`) +
            base(lx, y, l, COLOR.pink, 13)
          )
        }
        return base(lx, y, l, k === CHANGED ? COLOR.ink : COLOR.soft, k === CHANGED ? 13 : 11.5, k >= 1 && k < 8)
      })
      .join('') + base(x + 6 + 13 * 8 + 2, y, '…', COLOR.soft, 11.5, false)

  /** Act 4A: Magnetic-bead pulldown in human neuroblastoma cells. */
  function pulldown(time: number): string {
    const seen = phaseInOut(time, ACT4 - 0.25, ACT4 + 0.35) * (1 - phaseInOut(time, READOUT + 0.35, READOUT + 0.95))
    if (seen <= 0) return ''

    const wash = phaseInOut(time, WASH, WASH + 1.0)
    const sort = phaseInOut(time, READOUT - 0.2, READOUT + 0.7)
    const names: Bilingual[] = [
      { en: 'Usual miR-873-5p', ko: '원래 miR-873-5p' },
      { en: 'Variant miR-873-5p (A>U)', ko: '변이 miR-873-5p (A>U)' },
    ]

    let out = fade(
      1 - sort,
      label(14, 21, { en: 'Experimental mRNA pulldown', ko: '배양 세포 mRNA 결합 실험' }, { color: COLOR.ink, role: 'head' }) +
        rbox(294, 7, 172, 24, 12, COLOR.faint, `fill-opacity="0.20" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        placeMotif('m-culture-dish', 312, 19, 0.056, { color: COLOR.soft }) +
        label(329, 22.5, { en: 'Human neuroblastoma cells', ko: '사람 신경모세포종 배양 세포' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' })
    )

    sides.forEach((strands, side) => {
      const cardX = side ? 246 : 14
      const shift = side ? 232 : 0
      const color = side ? COLOR.pink : COLOR.ink

      let card =
        rbox(cardX, 38, 220, 214, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.95"`) +
        label(cardX + 12, 56, names[side], { color: side ? COLOR.pink : COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
        seedComb(cardX + 12, 74, side ? VARIANT : USUAL, Boolean(side))

      BEADS.forEach(([bx, by]) => {
        card += range(8)
          .map((k) => {
            const a = (2 * Math.PI * (k + 0.5)) / 8
            return line(
              `M${n1(bx + shift + 11 * Math.cos(a))} ${n1(by + 11 * Math.sin(a))}L${n1(bx + shift + 19 * Math.cos(a))} ${n1(by + 19 * Math.sin(a))}`,
              color,
              1.9
            )
          })
          .join('')
        card +=
          `<circle cx="${bx + shift}" cy="${by}" r="11" fill="${COLOR.faint}" stroke="${COLOR.soft}" stroke-width="1.1"/>` +
          `<circle cx="${bx + shift}" cy="${by}" r="4.5" fill="${COLOR.dim}"/>`
      })
      card += placeMotif('m-magnet-pulldown', 194 + shift, 118, 0.145, {
        color: side ? COLOR.pink : COLOR.soft,
        opacity: 0.72 + 0.22 * wash,
      })

      out += fade(1 - sort, card)

      strands.forEach((s, i) => {
        const grab = phaseOut(time, ACT4 + 0.55 + 0.03 * i, ACT4 + 1.35 + 0.03 * i)
        const drift = 2.6 * Math.sin(1.7 * Math.min(time, READOUT) + s.wave)
        const from: Spot = [s.float[0] + shift + drift, s.float[1] + drift]
        if (!s.kept) {
          out += fade((1 - wash) * (1 - sort), strand(from[0], from[1] - 10 * wash, s.turn, COLOR.dim))
          return
        }
        const sx = mix(mix(from[0], s.bead[0] + shift, grab), s.row[0], sort)
        const sy = mix(mix(from[1], s.bead[1], grab), s.row[1], sort)
        const near = s.angle + 2 * Math.PI * Math.round((s.turn - s.angle) / (2 * Math.PI))
        const flat = 2 * Math.PI * Math.round(near / (2 * Math.PI))
        out += strand(sx, sy, mix(mix(s.turn, near, grab), flat, sort), grab > 0.5 ? color : COLOR.dim)
      })
    })

    out += fade(
      phaseOut(time, ACT4 + 0.4, ACT4 + 0.9) * (1 - sort),
      `<circle cx="22" cy="273" r="6" fill="${COLOR.faint}" stroke="${COLOR.soft}" stroke-width="1"/>` +
        `<circle cx="22" cy="273" r="2.5" fill="${COLOR.pink}"/>` +
        label(34, 277, { en: 'Magnetic bead carrying microRNA', ko: 'microRNA를 붙인 자석 구슬' }, { color: COLOR.soft, role: 'meta' }) +
        strand(246, 273, 0, COLOR.soft) +
        label(274, 277, { en: 'Cellular mRNA (unbound washed out)', ko: '세포 mRNA (미결합 분자는 세척)' }, { color: COLOR.soft, role: 'meta' })
    )
    return fade(seen, out)
  }

  /** Act 4B + Act 5 (and Infinity still): Quantitative target readout, global rewiring, and family hypothesis. */
  function synthesis(time: number): string {
    const seen = phaseInOut(time, READOUT + 0.25, READOUT + 0.85)
    if (seen <= 0) return ''

    const barsIn = phaseOut(time, READOUT + 0.55, READOUT + 1.45)
    const vennIn = phaseOut(time, READOUT + 0.8, READOUT + 1.6)
    const act5 = phaseInOut(time, ACT5, ACT5 + 0.7)
    const pedIn = phaseOut(time, ACT5 + 0.4, ACT5 + 1.15)
    const childIn = phaseOut(time, ACT5 + 1.25, ACT5 + 2.05)
    const caveatIn = phaseOut(time, ACT5 + 2.25, ACT5 + 3.0)

    // Header transitions smoothly from Act 4B (pulldown results) to Act 5 (target rewiring & family genetics)
    let out =
      fade(
        1 - act5,
        label(14, 21, { en: 'Pulldown results: shifted mRNA targets', ko: '실험 결과: 달라진 mRNA 표적 유전자' }, { color: COLOR.ink, role: 'head' }) +
          label(466, 21, { en: '~3,200 genes held by each form', ko: '두 형태 모두 약 3,200개 유전자 결합' }, { anchor: 'end', color: COLOR.soft, role: 'meta' })
      ) +
      fade(
        act5,
        label(14, 21, { en: 'Target rewiring and family genetics', ko: '표적 변화와 가족 유전 해석' }, { color: COLOR.ink, role: 'head' }) +
          label(466, 21, { en: 'miR-873-5p seed variant (A>U)', ko: 'miR-873-5p seed 변이 (A>U)' }, { anchor: 'end', color: COLOR.pink, role: 'meta' })
      )

    // LEFT CARD (x: 14..242, y: 36..286): 4 key genes (log2 FC) + global summary bar in Act 5
    const lx = 14
    const lw = 228
    const trackX = 94
    const trackW = 70
    const maxLog2 = 2.0
    out +=
      rbox(lx, 36, lw, 250, 6, COLOR.faint, `fill-opacity="0.15" stroke="${COLOR.faint}" stroke-width="0.95"`) +
      label(24, 53, { en: 'Selected target mRNAs', ko: '주요 표적 mRNA 변화' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
      dots([[27, 65]], 2.7, COLOR.pink) +
      label(34, 68.5, { en: 'Autism gene', ko: '자폐 유전자' }, { color: COLOR.soft, extra: 'style="font-size:9px"' }) +
      rbox(134, 61.5, 9, 5.5, 1.5, COLOR.ink, 'fill-opacity="0.78"') +
      label(146, 68, { en: 'Usual', ko: '원래' }, { color: COLOR.soft, extra: 'style="font-size:9px"' }) +
      rbox(182, 61.5, 9, 5.5, 1.5, COLOR.pink) +
      label(194, 68, { en: 'Variant', ko: '변이' }, { color: COLOR.pink, extra: 'style="font-size:9px"' })

    CAUGHT.forEach(({ name, autism, log2, change }, g) => {
      const y = 89 + 33 * g
      const rowGrow = phaseOut(time, READOUT + 0.55 + 0.14 * g, READOUT + 1.25 + 0.14 * g)
      if (g > 0) out += line(`M24 ${y - 16}H232`, COLOR.faint, 0.75, 'opacity="0.55"')
      out += autism
        ? dots([[27, y - 2]], 2.8, COLOR.pink)
        : `<circle cx="27" cy="${y - 2}" r="2.6" fill="none" stroke="${COLOR.dim}" stroke-width="1"/>`
      out += label(34, y + 1.5, name, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' })

      // Paired Usual (top) & Variant (bottom) log2 fold-change bars
      log2.forEach((val, side) => {
        const by = side ? y + 0.5 : y - 7.5
        out += rbox(trackX, by, trackW, 5.5, 1.8, COLOR.faint, 'fill-opacity="0.34"')
        if (val === null) {
          out += line(`M${trackX + 3} ${by + 2.8}h9`, COLOR.dim, 1.2)
        } else {
          const bw = Math.max(4, (val / maxLog2) * trackW) * rowGrow
          out += rbox(
            trackX,
            by,
            bw,
            5.5,
            1.8,
            side ? COLOR.pink : COLOR.ink,
            side ? '' : 'fill-opacity="0.78"'
          )
        }
      })

      out += fade(
        rowGrow,
        label(232, y + 1.5, change, {
          anchor: 'end',
          color: autism ? COLOR.pink : COLOR.soft,
          extra: 'style="font-size:9.5px;font-weight:600"',
        })
      )
    })

    // Left Card bottom footer: Act 4B shows log2 FC axis legend; Act 5 docks the 905 | 2,321 | 928 global bar
    out += line('M24 210H232', COLOR.faint, 0.85)
    out += fade(
      (1 - act5) * barsIn,
      label(trackX, 224, '0', { anchor: 'middle', color: COLOR.dim, extra: 'style="font-size:8.8px"' }) +
        label(trackX + trackW / 2, 224, '1.0', { anchor: 'middle', color: COLOR.dim, extra: 'style="font-size:8.8px"' }) +
        label(trackX + trackW, 224, '2.0', { anchor: 'middle', color: COLOR.dim, extra: 'style="font-size:8.8px"' }) +
        label(24, 242, { en: 'Bar length: log2 enrichment over background', ko: '막대 길이: 배경 대비 결합 농축도 (log2)' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
        label(24, 257, { en: 'Dash (—): not significantly enriched', ko: '가로선: 유의한 결합 신호 없음' }, { color: COLOR.dim, extra: 'style="font-size:9px"' }) +
        label(24, 273, { en: 'NRXN2 drops, CNTNAP2 rises, FOXP1 new', ko: 'NRXN2 감소, CNTNAP2 증가, FOXP1 신규' }, { color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' })
    )

    const total = TARGETS.reduce((a, b) => a + b, 0)
    const segNames: Bilingual[] = [
      { en: 'Usual', ko: '원래만' },
      { en: 'Shared', ko: '공통' },
      { en: 'Variant', ko: '변이만' },
    ]
    const barW = 208
    let from = 24
    let dockedBar = label(24, 225, { en: 'All genes held (~3,200 each)', ko: '붙잡힌 전체 유전자 (각 약 3,200개)' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' })
    TARGETS.forEach((n, k) => {
      const segW = (barW * n) / total
      const mid = from + segW / 2
      dockedBar +=
        rbox(from, 232, segW - 1.5, 20, 2.5, [COLOR.ink, COLOR.dim, COLOR.pink][k]) +
        label(mid - 0.7, 245.5, n.toLocaleString('en-US'), {
          anchor: 'middle',
          color: COLOR.bg,
          extra: 'style="font-size:9.5px;font-weight:700"',
        }) +
        label(mid - 0.7, 266, segNames[k], {
          anchor: 'middle',
          color: [COLOR.ink, COLOR.soft, COLOR.pink][k],
          extra: 'style="font-size:9px;font-weight:500"',
        })
      from += segW
    })
    out += fade(act5, dockedBar)

    // RIGHT CARD (x: 254..466, y: 36..286): Act 4B global overlap Venn -> Act 5 family pedigree & caveats
    const rx = 254
    const rw = 212
    const rcx = rx + rw / 2
    out += rbox(rx, 36, rw, 250, 6, COLOR.faint, `fill-opacity="0.15" stroke="${COLOR.faint}" stroke-width="0.95"`)

    // Act 4B Right Card: Proportional overlap diagram (905 | 2,321 | 928)
    const rCirc = 56
    const cLeft = rcx - 30
    const cRight = rcx + 30
    const cy = 148
    out += fade(
      (1 - act5) * vennIn,
      label(266, 53, { en: 'Global target gene overlap', ko: '전체 표적 유전자 겹침 비교' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
        label(266, 68, { en: 'Genes pulled down per microRNA', ko: '각 microRNA가 붙잡은 유전자 수' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
        `<circle cx="${cLeft}" cy="${cy}" r="${rCirc}" fill="${COLOR.ink}" fill-opacity="0.10" stroke="${COLOR.ink}" stroke-opacity="0.72" stroke-width="1.35"/>` +
        `<circle cx="${cRight}" cy="${cy}" r="${rCirc}" fill="${COLOR.pink}" fill-opacity="0.15" stroke="${COLOR.pink}" stroke-opacity="0.82" stroke-width="1.35"/>` +
        // Left crescent (905)
        label(cLeft - 27, cy - 1, '905', { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:13px;font-weight:700"' }) +
        label(cLeft - 27, cy + 13, { en: 'Usual', ko: '원래만' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9px"' }) +
        // Shared overlap (2,321)
        label(rcx, cy - 1, '2,321', { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:14px;font-weight:700"' }) +
        label(rcx, cy + 13, { en: 'Shared', ko: '공통' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9px"' }) +
        // Right crescent (928)
        label(cRight + 27, cy - 1, '928', { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:13px;font-weight:700"' }) +
        label(cRight + 27, cy + 13, { en: 'Variant', ko: '변이만' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9px"' }) +
        line('M266 220H454', COLOR.faint, 0.85) +
        label(rcx, 240, { en: '1,833 genes gained or lost', ko: '1,833개 유전자의 결합이 바뀜' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:11px;font-weight:600"' }) +
        label(rcx, 257, { en: 'One seed change rewires ~28% of hits', ko: '글자 하나로 표적의 약 28%가 재편' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
        label(rcx, 272, { en: 'Includes key autism-linked genes', ko: '주요 자폐 관련 유전자 포함' }, { anchor: 'middle', color: COLOR.dim, extra: 'style="font-size:9px"' })
    )

    // Act 5 Right Card (also Infinity still): Family inheritance, additive-hit hypothesis & caveats
    const dadX = 308
    const momX = 412
    const parY = 102
    const kidY = 171
    const chip = (cx: number, y: number, w: number, text: string, accent: boolean) =>
      rbox(
        cx - w / 2,
        y,
        w,
        15,
        7.5,
        accent ? COLOR.pink : COLOR.ink,
        `fill-opacity="${accent ? '0.18' : '0.10'}" stroke="${accent ? COLOR.pink : COLOR.soft}" stroke-opacity="${accent ? '0.72' : '0.55'}" stroke-width="0.9"`
      ) +
      label(cx, y + 10.6, text, {
        anchor: 'middle',
        color: accent ? COLOR.pink : COLOR.ink,
        extra: 'style="font-size:9px;font-weight:600"',
      })

    out += fade(
      act5,
      label(266, 53, { en: 'Family context (hypothesis)', ko: '가족 유전과 복합 효과 가설' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
        label(266, 68, { en: 'Not sufficient for autism on its own', ko: '변이 하나만으로 자폐 발현 안 함' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
        // Pedigree: unaffected parents
        fade(
          pedIn,
          line(`M${dadX + 10} ${parY}H${momX - 10}`, COLOR.dim, 1.25) +
            // Father (unaffected male square)
            label(dadX, 87, { en: 'Father', ko: '아버지' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9.5px;font-weight:500"' }) +
            rbox(dadX - 10, parY - 10, 20, 20, 2.5, COLOR.bg, `stroke="${COLOR.soft}" stroke-width="1.4"`) +
            label(dadX, 123, { en: 'Unaffected', ko: '비자폐' }, { anchor: 'middle', color: COLOR.dim, extra: 'style="font-size:8.8px"' }) +
            chip(dadX, 128, 72, 'miR-873-5p', true) +
            // Mother (unaffected female circle)
            label(momX, 87, { en: 'Mother', ko: '어머니' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9.5px;font-weight:500"' }) +
            `<circle cx="${momX}" cy="${parY}" r="10" fill="${COLOR.bg}" stroke="${COLOR.soft}" stroke-width="1.4"/>` +
            label(momX, 123, { en: 'Unaffected', ko: '비자폐' }, { anchor: 'middle', color: COLOR.dim, extra: 'style="font-size:8.8px"' }) +
            chip(momX, 128, 60, 'NRXN1', false)
        ) +
        // Descent line + Autistic child carrying both variants
        fade(
          childIn,
          line(`M${rcx} ${parY}V${kidY - 10}`, COLOR.dim, 1.25) +
            // Subtle additive-contribution arcs from parental chips toward child
            line(`M${dadX} 145Q${dadX} 171 ${rcx - 14} ${kidY}`, COLOR.pink, 1.0, 'stroke-dasharray="2.5 2.5" opacity="0.65"') +
            line(`M${momX} 145Q${momX} 171 ${rcx + 14} ${kidY}`, COLOR.soft, 1.0, 'stroke-dasharray="2.5 2.5" opacity="0.55"') +
            `<circle cx="${rcx}" cy="${kidY}" r="18" fill="url(#regvariants-pink-glow)"/>` +
            rbox(rcx - 10, kidY - 10, 20, 20, 2.5, COLOR.pink, `fill-opacity="0.28" stroke="${COLOR.pink}" stroke-width="1.6"`) +
            rbox(rcx - 4, kidY - 4, 8, 8, 1.5, COLOR.pink) +
            label(rcx, 194, { en: 'Autistic child', ko: '자폐 자녀' }, { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:10px;font-weight:600"' }) +
            chip(rcx - 40, 200, 72, 'miR-873-5p', true) +
            label(rcx + 6, 211, '+', { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:11px;font-weight:600"' }) +
            chip(rcx + 44, 200, 56, 'NRXN1', false)
        ) +
        // Scientific caveat & hypothesis box
        fade(
          caveatIn,
          rbox(264, 224, 192, 52, 5, COLOR.faint, `fill-opacity="0.22" stroke="${COLOR.faint}" stroke-width="0.85"`) +
            label(272, 238, { en: 'Additive effect is still a hypothesis', ko: '변이 합산 효과는 아직 가설 단계' }, { color: COLOR.ink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
            label(272, 252, { en: 'Cells: neuroblastoma (not brain neurons)', ko: '실험: 신경모세포종 세포 (뇌 신경세포 아님)' }, { color: COLOR.soft, extra: 'style="font-size:8.8px"' }) +
            label(272, 266, { en: 'Data covered part of regulatory DNA', ko: '전체 조절 부위 중 일부만 분석' }, { color: COLOR.dim, extra: 'style="font-size:8.8px"' })
        )
    )

    return fade(seen, out)
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') +
      places(time) +
      enrichment(time) +
      matching(time) +
      pulldown(time) +
      synthesis(time),
    caption(time) {
      if (time < 3.0) {
        return {
          en: 'Regulatory DNA controls when and how much genes are used',
          ko: '단백질 정보 바깥에서 유전자 발현을 조절하는 DNA 부위',
        }
      }
      if (time < ACT2) {
        return {
          en: 'Rare single-letter variants also hit regulatory DNA',
          ko: '유전자를 조절하는 부위에도 드문 단일 글자 변이가 발생',
        }
      }
      if (time < ENRICH_AT) {
        return {
          en: 'Each autistic child carries ~299 rare regulatory variants',
          ko: '자폐 자녀 한 명당 조절 부위 희귀 변이 평균 299개',
        }
      }
      if (time < ACT3) {
        return {
          en: "Enriched in autism genes, not in Crohn's or heart disease",
          ko: '자폐 관련 유전자에만 변이 집중, 크론병과 관상동맥질환은 무관',
        }
      }
      if (time < CHANGE) {
        return {
          en: 'Brain microRNA miR-873-5p binds mRNAs via its 7-letter seed',
          ko: '뇌의 miR-873-5p는 7글자 seed 짝으로 mRNA를 붙잡음',
        }
      }
      if (time < ACT4) {
        return {
          en: 'Seed letter A changes to U, shifting which mRNAs are held',
          ko: 'seed 3번 글자가 A에서 U로 바뀌며 표적 mRNA가 달라짐',
        }
      }
      if (time < READOUT) {
        return {
          en: 'Pulldown in human cells isolates mRNAs held by each form',
          ko: '사람 배양 세포에서 각 microRNA가 붙잡은 mRNA를 분리',
        }
      }
      if (time < ACT5) {
        return {
          en: 'Over 1,800 target genes shift, including NRXN2 and FOXP1',
          ko: '유전자 1,800여 개의 결합이 달라지고 자폐 유전자도 포함',
        }
      }
      return {
        en: 'Passed from an unaffected father: additive-hit hypothesis',
        ko: '비자폐 아버지에게서 유전, 다른 변이와 합산 효과 가설',
      }
    },
  }
}
