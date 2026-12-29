/**
 * Ranking candidate drugs for one tumor, after IDAP (Ryu et al., 2026).
 *
 * The order follows the Methods section of the paper:
 * 1. The input is a cancer type and the altered genes of one tumor.
 * 2. OncoKB gives the variant-drug links curated by experts.
 * 3. A knowledge graph gives the drugs linked to the altered genes or to the cancer. Rules score
 *    them: a drug approved for another disease that targets an altered gene scores highest, with a
 *    bonus for each further gene. This is a rule-based score, not a prediction by a neural network.
 * 4. PubMed abstracts found with the cancer type and each gene give counts of gene-drug mentions.
 * 5. ClinicalTrials.gov is searched with each candidate drug and the cancer type.
 * 6. The three scores become percentiles within the tumor and are added up:
 *    0.50 graph + 0.40 PubMed + 0.10 OncoKB + 0.20 for each source after the first
 *    + 0.30 for any OncoKB support + 0.05 for a registered trial.
 *
 * Drawn simply: a drug that a source does not know gets no bar for that source. The published
 * code gives tied zeros a small percentile, and a scene is kept only if both ways give one order.
 * Genes 1-4 and drugs A-H are made up, and so are all scores.
 */
import {
  COLOR, area, box, clamp, dots, label, line, mix, n1, phase, phaseInOut, phaseOut, range, shuffle, type Bilingual,
  type Random, type Scene,
} from './core'

type Spot = [number, number]
interface Drug {
  /** Altered genes that the drug acts on. */
  targets: number[]
  /** Approved for this cancer, or for another disease. */
  here: boolean
  elsewhere: boolean
  /** Raw scores of the sources. Zero means that the source does not know the drug. */
  oncokb: number
  graph: number
  pubmed: number
  trial: boolean
}
interface Page { drug: number; gene: number; at: Spot; start: number; lines: number[]; flip: boolean }

const GENES = 4
const DRUGS = 8
const WEIGHT = { graph: 0.5, pubmed: 0.4, oncokb: 0.1, overlap: 0.2, curated: 0.3, trial: 0.05 }

/** Left column: the disease and gene nodes. */
const NODE_X = 108
const GENE_Y = [104, 140, 176, 212]
const OTHER_Y = 62
const CANCER_Y = 258
const HEAD_Y = 32
const NOTE_Y = 291
/** Table of candidate drugs: beside the nodes at first, later over the full width. */
const rowY = (i: number) => 62 + 28 * i
const DRUG_X = [226, 42]
const COLUMNS = { oncokb: [282, 106], graph: [334, 216], pubmed: [386, 326], trial: [444, 432] }
const CELL = 84
const CHIP = 9.5
const STACK = { left: 62, right: 466, h: 15 }
/** What stands between the nodes and the table. */
const CARD = { x: 128, w: 78 }
const PAGE = { w: 40, h: 56, x: [124, 170], y: [58, 128, 198] }

/** Start times in seconds. */
const ONCOKB = 3
const GRAPH = 7
const BEST = 10
const PUBMED = 12.6
const TRIALS = 18.4
const PERCENT = 21.6
const SUM = 25.4
const SORT = 29.2
const END = 32

function rank(values: number[], zeros: boolean): number[] {
  return values.map((v) => {
    if (v === 0 && !zeros) return 0
    const below = values.filter((o) => o < v).length
    const tied = values.filter((o) => o === v).length
    return (below + (tied + 1) / 2) / values.length
  })
}

function simulate(random: Random) {
  const int = (lo: number, hi: number) => lo + Math.floor(random() * (hi - lo + 1))
  const some = (n: number) => shuffle(range(GENES), random).slice(0, n)
  /** Score of the graph module by the category of the drug. */
  const drug = (n: number, here: boolean, elsewhere: boolean, oncokb: number, pubmed: number, trial: boolean): Drug => {
    const base = elsewhere && n && !here ? 20 + 2 * (n - 1) : here ? (n ? 8 : 5) : n ? 10 + (n - 1) : 0
    return { targets: some(n), here, elsewhere, oncokb, graph: base, pubmed, trial }
  }
  const chance = (p: number) => random() < p
  const curated = drug(1, true, false, [6, 8, 10][int(0, 2)], int(24, 34), true)
  const graph = [
    drug(2, false, true, 0, int(2, 5), chance(0.7)),
    drug(1, false, true, 0, int(12, 20), true),
    drug(1, false, true, 0, 0, chance(0.4)),
    drug(1, false, false, 0, 0, chance(0.4)),
    drug(0, true, false, 0, int(38, 62), true),
  ]
  const abstracts = [drug(0, false, false, 0, int(6, 10), chance(0.6)), drug(0, false, false, 0, 1, chance(0.4))]
  const drugs = [curated, ...shuffle(graph, random), ...shuffle(abstracts, random)]

  const score = (zeros: boolean) => {
    const g = rank(drugs.map((d) => d.graph), zeros)
    const p = rank(drugs.map((d) => d.pubmed), zeros)
    const o = rank(drugs.map((d) => d.oncokb), zeros)
    const parts = drugs.map((d, i) => {
      const sources = [d.graph, d.pubmed, d.oncokb].filter((v) => v > 0).length
      return {
        graph: WEIGHT.graph * g[i],
        pubmed: WEIGHT.pubmed * p[i],
        oncokb: WEIGHT.oncokb * o[i] + (d.oncokb > 0 ? WEIGHT.curated : 0),
        overlap: WEIGHT.overlap * Math.max(0, sources - 1),
        trial: d.trial ? WEIGHT.trial : 0,
      }
    })
    const total = parts.map((q) => q.graph + q.pubmed + q.oncokb + q.overlap + q.trial)
    const order = range(DRUGS).sort((a, b) => total[b] - total[a])
    return { percent: { graph: g, pubmed: p, oncokb: o }, parts, total, order }
  }
  const result = score(false)
  const gaps = result.order.slice(1).map((d, i) => result.total[result.order[i]] - result.total[d])
  const clear = score(true).order.every((d, i) => d === result.order[i]) && gaps.every((gap) => gap > 0.015)
  return { drugs, ...result, clear }
}

export function create(random: Random): Scene {
  let sim = simulate(random)
  for (let i = 0; i < 100 && !sim.clear; i++) sim = simulate(random)
  const { drugs, percent, parts, total, order } = sim
  const place = drugs.map((_, i) => order.indexOf(i))
  const unit = (STACK.right - STACK.left) / Math.max(...total)
  const marks = range(GENES).map(() => 170 + 230 * random())

  // Two rounds of six abstracts. Every drug that PubMed knows is in at least one of them.
  const known = range(DRUGS).filter((i) => drugs[i].pubmed > 0)
  const often = [...known].sort((a, b) => drugs[b].pubmed - drugs[a].pubmed)
  const mentions = shuffle([...known, ...often.slice(0, 3), ...often.slice(0, 2), often[0]], random)
  const pages: Page[] = mentions.map((drug, k) => ({
    drug,
    gene: k % GENES,
    at: [PAGE.x[k % 2], PAGE.y[Math.floor(k / 2) % 3]],
    start: PUBMED + 0.5 + (k < 6 ? 0 : 2.4) + 0.14 * (k % 6),
    lines: range(6).map(() => 0.55 + 0.45 * random()),
    flip: random() < 0.5,
  }))
  const arrival = (p: Page) => p.start + 1.9

  /** When a drug enters the table: with the first source that finds it. */
  const enters = drugs.map((d, i) => {
    if (d.oncokb > 0) return ONCOKB + 2.4
    if (d.graph > 0) return GRAPH + 0.5 + 0.3 * i
    return Math.min(...pages.filter((p) => p.drug === i).map(arrival)) - 0.3
  })

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`
  /** Visible between two times, with a soft start and end. */
  const during = (time: number, from: number, to: number) => phase(time, from, from + 0.4) * (1 - phase(time, to - 0.4, to))
  const chip = (x: number, y: number, i: number, color: string = COLOR.ink) =>
    `<circle cx="${n1(x)}" cy="${n1(y)}" r="${CHIP}" fill="${COLOR.bg}" stroke="${color}" stroke-width="1.2"/>` +
    label(x, y + 4.4, 'ABCDEFGH'[i], { anchor: 'middle', color })
  /** The first `part` of a curve between two points. */
  const link = (a: Spot, b: Spot, part: number, color: string, width = 1.2) => {
    if (part <= 0) return ''
    const middle = (a[0] + b[0]) / 2
    return line(
      `M${n1(a[0])} ${n1(a[1])}C${n1(middle)} ${n1(a[1])} ${n1(middle)} ${n1(b[1])} ${n1(b[0])} ${n1(b[1])}`,
      color, width, part < 1 ? `pathLength="1" stroke-dasharray="${part.toFixed(3)} 2"` : ''
    )
  }

  /** The tumor: a cancer type and altered genes, first as strips of DNA and then as nodes. */
  function nodes(time: number): string {
    const left = 1 - phase(time, PERCENT - 0.2, PERCENT + 0.4)
    if (left <= 0) return ''
    const shrink = phase(time, ONCOKB - 0.7, ONCOKB)
    let out = label(12, HEAD_Y, { en: 'One patient’s tumor', ko: '환자 한 명의 종양' }, { color: COLOR.ink, role: 'head' })
    out += label(12, CANCER_Y + 4, { en: 'Cancer type', ko: '암 종류' }) + dots([[NODE_X, CANCER_Y]], 5.5, COLOR.ink)
    out += fade(
      phase(time, 1.2, 1.6) * (1 - phase(time, ONCOKB - 0.7, ONCOKB - 0.3)),
      area(box(13, NOTE_Y - 12, 6, 16), COLOR.pink) + label(27, NOTE_Y, { en: 'Variant', ko: '변이' })
    )
    GENE_Y.forEach((y, g) => {
      const seen = phase(time, 0.2 + 0.25 * g, 0.7 + 0.25 * g)
      const from = mix(NODE_X - 4, NODE_X, shrink)
      const to = mix(464, NODE_X, shrink)
      const mark = mix(marks[g], NODE_X, shrink)
      const strip = shrink < 1 ? area(box(from, y - 5, to - from, 10), COLOR.faint) : ''
      const hit = phase(time, 1.2 + 0.2 * g, 1.6 + 0.2 * g)
      out += fade(
        seen,
        label(12, y + 4, { en: `Gene ${g + 1}`, ko: `유전자 ${g + 1}` }) +
          strip +
          fade(hit, shrink < 1 ? area(box(mark - 3, y - 8, 6, 16), COLOR.pink, `opacity="${n1(1 - shrink)}"`) : '') +
          fade(shrink, dots([[NODE_X, y]], 5.5, COLOR.pink))
      )
    })
    return fade(left, out)
  }

  /** Step 2: a list written by experts, looked up gene by gene. */
  function curatedList(time: number): string {
    const shown = during(time, ONCOKB, GRAPH)
    if (shown <= 0) return ''
    const hit = drugs[0].targets[0]
    let out = `<rect x="${CARD.x}" y="84" width="${CARD.w}" height="148" rx="4" fill="${COLOR.faint}" fill-opacity="0.14" stroke="${COLOR.dim}"/>`
    GENE_Y.forEach((y, g) => {
      const start = ONCOKB + 0.4 + 0.3 * g
      out += link([NODE_X + 8, y], [CARD.x, y], phase(time, start, start + 0.4), g === hit ? COLOR.ink : COLOR.dim)
      out += fade(
        phase(time, start + 0.5, start + 0.9),
        g === hit
          ? label(CARD.x + CARD.w / 2, y + 4, { en: 'Drug A', ko: '약 A' }, { anchor: 'middle', color: COLOR.ink })
          : label(CARD.x + CARD.w / 2, y + 4, { en: 'No record', ko: '기록 없음' }, { anchor: 'middle', color: COLOR.dim })
      )
      if (g) out += line(`M${CARD.x + 8} ${y - 18}h${CARD.w - 16}`, COLOR.faint)
    })
    out += link([CARD.x + CARD.w, GENE_Y[hit]], [DRUG_X[0] - CHIP, rowY(0)], phase(time, ONCOKB + 1.9, ONCOKB + 2.4), COLOR.ink)
    return fade(shown, out)
  }

  /** Step 3: links of the graph. White: the drug acts on the gene. Gray: approved for the disease. */
  function graphLinks(time: number): string {
    const shown = during(time, GRAPH, PUBMED)
    if (shown <= 0) return ''
    const best = phase(time, BEST, BEST + 0.6)
    let quiet = ''
    let loud = ''
    drugs.forEach((d, i) => {
      const start = GRAPH + 0.5 + 0.3 * i
      const end: Spot = [DRUG_X[0] - CHIP, rowY(i)]
      const grow = phase(time, start, start + 0.8)
      const top = d.graph >= 20
      const draw = (y: number, color: string) => link([NODE_X + 8, y], end, grow, color, color === COLOR.pink ? 1.8 : 1.2)
      const links = (color?: string) =>
        d.targets.map((g) => draw(GENE_Y[g], color ?? COLOR.ink)).join('') +
        (d.here ? draw(CANCER_Y, color ?? COLOR.dim) : '') +
        (d.elsewhere ? draw(OTHER_Y, color ?? COLOR.dim) : '')
      if (!d.graph) return
      if (top) loud += fade(1 - best, links()) + fade(best, links(COLOR.pink))
      else quiet += links()
    })
    const key = (x: number, color: string, text: Bilingual) => line(`M${x} ${NOTE_Y - 4}h16`, color, 1.6) + label(x + 23, NOTE_Y, text)
    return fade(
      shown,
      label(12, OTHER_Y + 4, { en: 'Other disease', ko: '다른 질환' }) +
        dots([[NODE_X, OTHER_Y]], 5.5, COLOR.soft) +
        fade(1 - 0.75 * best, quiet) +
        loud +
        fade(1 - best, key(12, COLOR.ink, { en: 'Acts on the gene', ko: '유전자에 작용' }) + key(180, COLOR.dim, { en: 'Approved for the disease', ko: '질환에 허가' }))
    )
  }

  /** Step 4: abstracts that name both an altered gene and a drug. */
  function abstracts(time: number): string {
    const shown = during(time, PUBMED, TRIALS)
    if (shown <= 0) return ''
    let out = ''
    let flying = ''
    const ask = phase(time, PUBMED, PUBMED + 0.5)
    ;[...GENE_Y, CANCER_Y].forEach((y) => (out += link([NODE_X + 8, y], [PAGE.x[0] - 3, 156], ask, COLOR.faint)))
    for (const p of pages) {
      const here = phase(time, p.start, p.start + 0.3) * (1 - phase(time, p.start + 1.9, p.start + 2.2))
      const [x, y] = p.at
      const found = phase(time, p.start + 0.5, p.start + 0.8)
      const spot: Spot = [x + (p.flip ? 12 : 28), y + 40]
      if (here > 0) {
        const text = p.lines.map((w, l) => (l === 1 || l > 2 ? '' : line(`M${x + 5} ${y + 8 + l * 7}h${n1(30 * w)}`, COLOR.dim, 1.6))).join('')
        out += fade(
          here,
          `<rect x="${x}" y="${y}" width="${PAGE.w}" height="${PAGE.h}" rx="2.5" fill="${COLOR.bg}" stroke="${COLOR.dim}"/>` +
            text +
            line(`M${x + 5} ${y + 15}h30`, COLOR.dim, 1.6) +
            line(`M${x + (p.flip ? 26 : 5)} ${y + 40}h9`, COLOR.dim, 1.6) +
            fade(found, line(`M${x + (p.gene % 2 ? 8 : 16)} ${y + 15}h14`, COLOR.pink, 4))
        )
      }
      const go = phaseInOut(time, p.start + 1.1, p.start + 1.9)
      const gone = phaseOut(time, p.start + 1.8, p.start + 2)
      const to: Spot = [COLUMNS.pubmed[0], rowY(p.drug)]
      if (found > 0 && gone < 1) {
        if (go < 0.08) {
          flying += fade(found * (1 - go / 0.08), chip(spot[0], spot[1], p.drug))
        } else {
          const arcLift = -22 * Math.sin(Math.PI * go)
          const fx = mix(spot[0], to[0], go)
          const fy = mix(spot[1], to[1], go) + arcLift
          const ctrlX = (spot[0] + to[0]) / 2
          const ctrlY = (spot[1] + to[1]) / 2 - 26
          flying += fade(
            (1 - gone) * 0.9,
            line(`M${n1(spot[0])} ${n1(spot[1])}Q${n1(ctrlX)} ${n1(ctrlY)} ${n1(fx)} ${n1(fy)}`, COLOR.pink, 1.1, 'opacity="0.45"') +
              `<circle cx="${n1(fx)}" cy="${n1(fy)}" r="4.8" fill="${COLOR.bg}" stroke="${COLOR.pink}" stroke-width="1.6"/>`
          )
        }
      }
    }
    const note =
      line(`M15 ${NOTE_Y - 4}h12`, COLOR.pink, 4) + label(36, NOTE_Y, { en: 'Gene', ko: '유전자' }, { role: 'meta' }) +
      `<circle cx="112" cy="${NOTE_Y - 4}" r="6" fill="none" stroke="${COLOR.ink}" stroke-width="1.2"/>` +
      label(125, NOTE_Y, { en: 'Drug name in the abstract', ko: '초록에 나온 약 이름' }, { role: 'meta' })
    return fade(shown, out + fade(ask, note)) + fade(shown, flying)
  }

  /** Step 5: a search with each drug and the cancer type. */
  const checked = (i: number) => TRIALS + 0.6 + 0.2 * i
  function registry(time: number): string {
    const shown = during(time, TRIALS, PERCENT)
    if (shown <= 0) return ''
    const middle = 160
    let out = link([NODE_X + 8, CANCER_Y], [CARD.x, middle], phase(time, TRIALS + 0.1, TRIALS + 0.6), COLOR.ink)
    drugs.forEach((_, i) => {
      out += link([DRUG_X[0] - CHIP, rowY(i)], [CARD.x + CARD.w, middle], phase(time, checked(i) - 0.3, checked(i)), COLOR.dim)
    })
    out +=
      `<rect x="${CARD.x}" y="${middle - 32}" width="${CARD.w}" height="64" rx="4" fill="${COLOR.faint}" fill-opacity="0.16" stroke="${COLOR.soft}"/>` +
      label(CARD.x + CARD.w / 2, middle - 5, { en: 'Registered', ko: '등록된' }, { anchor: 'middle', color: COLOR.ink }) +
      label(CARD.x + CARD.w / 2, middle + 14, { en: 'trials', ko: '임상시험' }, { anchor: 'middle', color: COLOR.ink })
    return fade(shown, out)
  }

  /** The candidates with what each source says, then their percentiles, then one bar each. */
  function table(time: number): string {
    const wide = phaseInOut(time, PERCENT, PERCENT + 1)
    const toBars = phaseOut(time, PERCENT + 1.3, PERCENT + 2.3)
    const summed = phaseInOut(time, SUM - 0.2, SUM + 0.3)
    const at = (pair: number[]) => mix(pair[0], pair[1], wide)
    const x = at(DRUG_X)
    const y = drugs.map((_, i) => {
      const start = SORT + 0.08 * place[i]
      return mix(rowY(i), rowY(place[i]), phaseInOut(time, start, start + 1.1))
    })

    const heads: Array<[number, Bilingual, number]> = [
      [x, { en: 'Drugs', ko: '후보 약' }, ONCOKB + 2],
      [at(COLUMNS.oncokb), { en: 'OncoKB', ko: 'OncoKB' }, ONCOKB + 0.1],
      [at(COLUMNS.graph), { en: 'Graph', ko: '그래프' }, GRAPH + 0.1],
      [at(COLUMNS.pubmed), { en: 'PubMed', ko: 'PubMed' }, PUBMED + 0.1],
      [at(COLUMNS.trial), { en: 'Trials', ko: '임상시험' }, TRIALS + 0.1],
    ]
    let out = fade(1 - summed, heads.map(([hx, text, from]) => fade(phaseOut(time, from, from + 0.4), label(hx, HEAD_Y, text, { anchor: 'middle', color: COLOR.ink, role: 'head' }))).join(''))

    drugs.forEach((d, i) => {
      const cy = y[i]
      const seen = phase(time, enters[i], enters[i] + 0.4)
      if (seen <= 0) return
      const arrived = pages.filter((p) => p.drug === i)
      const counted = Math.round((d.pubmed * arrived.filter((p) => time >= arrival(p)).length) / Math.max(1, arrived.length))
      /** Raw values: number, time it appears, column. A dash means that the source has nothing. */
      const cells: Array<[number, number, number[]]> = [
        [d.oncokb, ONCOKB + 2.6, COLUMNS.oncokb],
        [d.graph, GRAPH + 1.2 + 0.3 * i, COLUMNS.graph],
        [d.pubmed ? counted : 0, d.pubmed ? Math.min(...arrived.map(arrival)) : TRIALS - 1, COLUMNS.pubmed],
      ]
      let row = chip(x, cy, i)
      cells.forEach(([value, from, column]) => {
        row += fade(
          phase(time, from, from + 0.3) * (1 - toBars),
          label(at(column), cy + 4.4, value ? String(value) : '–', { anchor: 'middle', color: value ? COLOR.ink : COLOR.dim })
        )
      })
      const tx = at(COLUMNS.trial)
      row += fade(
        phase(time, checked(i), checked(i) + 0.3) * (1 - summed),
        d.trial ? line(`M${n1(tx - 5)} ${n1(cy)}l4 4l7 -8`, COLOR.ink, 1.8) : label(tx, cy + 4.4, '–', { anchor: 'middle', color: COLOR.dim })
      )

      // Each percentile bar moves from its column to its place in the sum.
      if (toBars > 0) {
        let left = STACK.left
        const bars: Array<[number, number[], number, string, number]> = [
          [percent.oncokb[i], COLUMNS.oncokb, parts[i].oncokb, COLOR.dim, 0],
          [percent.graph[i], COLUMNS.graph, parts[i].graph, COLOR.ink, 0.5],
          [percent.pubmed[i], COLUMNS.pubmed, parts[i].pubmed, COLOR.soft, 1],
        ]
        for (const [share, column, part, color, wait] of bars) {
          const go = phase(time, SUM + wait, SUM + wait + 0.9)
          const start = column[1] - CELL / 2
          const h = mix(10, STACK.h, go)
          const track = 0.55 * toBars * (1 - summed)
          if (track > 0) row += area(box(start, cy - 5, CELL, 10), COLOR.faint, `opacity="${track.toFixed(2)}"`)
          if (share > 0) row += area(box(mix(start, left, go), cy - h / 2, mix(CELL * share * toBars, part * unit, go), h), color)
          left += part * unit
        }
        const more = phase(time, SUM + 2, SUM + 2.6)
        const last = phase(time, SUM + 2.6, SUM + 3)
        if (more > 0 && parts[i].overlap) row += area(box(left, cy - STACK.h / 2, parts[i].overlap * unit * more, STACK.h), COLOR.pink)
        left += parts[i].overlap * unit
        if (last > 0 && d.trial)
          row += area(box(left + 0.6, cy - STACK.h / 2 + 0.6, parts[i].trial * unit * last - 1.2 * last, STACK.h - 1.2), COLOR.bg, `stroke="${COLOR.ink}" stroke-width="1.2"`)
      }
      out += fade(seen, row)
    })

    // Key of the summed bars, in the order in which they are added.
    const key = (kx: number, color: string, text: Bilingual, from: number, open = false) =>
      fade(
        phase(time, from, from + 0.4),
        area(box(kx, HEAD_Y - 9, 9, 9), open ? COLOR.bg : color, open ? `stroke="${color}" stroke-width="1.2"` : '') + label(kx + 14, HEAD_Y, text)
      )
    out +=
      key(12, COLOR.dim, { en: 'OncoKB', ko: 'OncoKB' }, SUM + 0.2) +
      key(96, COLOR.ink, { en: 'Graph', ko: '그래프' }, SUM + 0.7) +
      key(168, COLOR.soft, { en: 'PubMed', ko: 'PubMed' }, SUM + 1.2) +
      key(252, COLOR.pink, { en: '2+ sources', ko: '근거 2곳 이상' }, SUM + 2) +
      key(380, COLOR.ink, { en: 'Trials', ko: '임상시험' }, SUM + 2.6, true)
    const ranked = phase(time, SORT + 1.6, SORT + 2.1)
    out += fade(ranked, range(DRUGS).map((k) => label(16, rowY(k) + 4.4, String(k + 1), { anchor: 'middle' })).join(''))
    out += fade(ranked, label(12, NOTE_Y, { en: 'A high rank does not show that a drug works', ko: '순위가 높아도 효과가 확인된 것은 아님' }, { color: COLOR.ink }))
    return out
  }

  return {
    seconds: END,
    draw: (time) => {
      const t = clamp(time, 0, END)
      return nodes(t) + curatedList(t) + graphLinks(t) + registry(t) + table(t) + abstracts(t)
    },
    caption(time) {
      if (time < ONCOKB) return { en: 'One patient’s cancer type and the genes altered in the tumor', ko: '환자 한 명의 암 종류와 종양에서 변이가 생긴 유전자' }
      if (time < GRAPH) return { en: 'OncoKB: links between variants and drugs, curated by experts', ko: 'OncoKB: 전문가가 정리한 변이와 약의 관계' }
      if (time < BEST) return { en: 'Knowledge graph: drugs linked to these genes or this cancer', ko: '지식 그래프: 변이가 생긴 유전자나 이 암과 이어진 약' }
      if (time < PUBMED) return { en: 'Top graph scores: approved elsewhere, act on an altered gene', ko: '다른 질환에 허가되었고 변이가 생긴 유전자에 작용하는 약에 가장 높은 점수' }
      if (time < TRIALS) return { en: 'PubMed: how often abstracts name both a gene and a drug', ko: 'PubMed: 논문 초록에 유전자와 약이 함께 나온 횟수' }
      if (time < PERCENT) return { en: 'ClinicalTrials.gov: trials of each drug in this cancer', ko: 'ClinicalTrials.gov: 이 암에서 후보 약을 시험한 임상시험' }
      if (time < SUM) return { en: 'Scores on different scales, turned into percentiles', ko: '단위가 다른 세 점수를 환자 안에서의 백분위로 변환' }
      if (time < SORT) return { en: 'Weighted sum, with extra points for overlapping evidence', ko: '비중에 따른 합계와 근거가 겹친 약에 더하는 점수' }
      return { en: 'Ranked candidates for experts to review', ko: '전문가가 검토할 후보 약의 순위' }
    },
  }
}
