/**
 * YTHDF proteins, IRF1 mRNA and the response to IFN-gamma, after Jang et al. (2024), Advanced
 * Science.
 *
 * The scene follows one cancer cell first: IFN-gamma arrives, the IRF1 gene is read into mRNA,
 * ribosomes make IRF1 protein from it, and the protein turns on genes of the response (TAP1 and
 * TAPBP, two of those measured). Then YTHDF1 binds the m6A mark on the mRNA, the mRNA breaks
 * down from its tail and the genes fall quiet. YTHDF2 and YTHDF3 do the same. The letters are
 * made up around the motif UGGAC, which the paper found at the places YTHDF1 binds; they are
 * not the IRF1 sequence.
 *
 * Then three simulated cells start with the same number of IRF1 mRNAs and are followed for two
 * hours. Only the half-life of the mRNA differs: 1.06 h with all three proteins, 1.37 h with
 * less YTHDF1 and 2.35 h with less of all three, the values measured in MKN1 cells. The share
 * that is left falls in a straight line, as fitted in the paper. IRF1 protein is made from the
 * mRNAs that are left and is lost with a half-life of half an hour (an assumed value). The cell
 * on screen is the one closest to the mean of many. mRNAs that break down without a protein on
 * them are lost in other ways.
 *
 * Last, tumors of mouse colorectal cancer cells grow in five simulated mice per group, with
 * growth rates and shares of T and NK cells set near the published group means.
 */
import {
  COLOR, HALO, area, clamp, dots, easeOutBack, label, line, mean, mix, n1, normal, phase, phaseInOut, phaseOut, placeMotif,
  range, type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_MOUSE_SIDE, MOTIF_TCELL_ACT } from './motifs/common'
import { MOTIF_GASTRIC_CANCER, MOTIF_RIBOSOME } from './motifs/cells'

const DEFS = MOTIF_TCELL_ACT + MOTIF_GASTRIC_CANCER + MOTIF_RIBOSOME + MOTIF_MOUSE_SIDE

const LETTERS = 'AUGCCUUGGACUCCUGAAAAAAAA'
/** The A that carries the m6A mark. */
const MARK = 9
const STEP = 18
const LEFT = 24
/** Height of the three mRNAs shown letter by letter. */
const STRAND_Y = [88, 178, 264]
/** The first one stands lower while it is alone, above the genes that IRF1 turns on. */
const ALONE = 112
const GENES = { y: 244, x: [156, 324], names: ['TAP1', 'TAPBP'] }

const MRNAS = 7
const HOURS = 2
const PROTEIN_LOSS = Math.LN2 / 0.5
const CELLS = 600
const GROUPS: Array<{ name: Bilingual; halfLife: number; present: number[] }> = [
  { name: { en: 'All three present', ko: '셋 모두 있음' }, halfLife: 1.06, present: [1, 2, 3] },
  { name: { en: 'YTHDF1 reduced', ko: 'YTHDF1만 줄임' }, halfLife: 1.37, present: [2, 3] },
  { name: { en: 'All three reduced', ko: '셋 모두 줄임' }, halfLife: 2.35, present: [] },
]
const ROW = { left: 8, right: 472, top: 20, pitch: 60, h: 54 }
const SLOT = { left: 21, pitch: 44, length: 33 }
const POOL = { x: 236, step: 22 }
/** IRF1 proteins fill this block column by column. */
const STOCK = { left: 349, pitch: 8.5, columns: 14, lines: 3 }
/** The rows stand lower while there is nothing under them. */
const LOW = 46

const MICE = 5
const DAYS = 23
const TUMORS: Array<{ name: Bilingual; growth: number; share: number }> = [
  { name: { en: 'Mouse colon cancer, usual Ythdf1', ko: '마우스 대장암, Ythdf1 그대로' }, growth: 0.19, share: 0.07 },
  { name: { en: 'Mouse colon cancer, less Ythdf1', ko: '마우스 대장암, Ythdf1 줄임' }, growth: 0.113, share: 0.21 },
]
const LENS = { x: 172, y: 257, r: 33 }

/** Start times in seconds. */
const ZOOM = 4.2
const RIBOSOME = 5.3
const BIND = 9
const BREAK = 10.1
const OTHERS = 12.8
const COMPARE = 15.6
const ROW_START = [16.3, 19.4, 22.5]
const RUN = 4
const MOUSE = 27
const END = 32.6

type Point = [number, number]

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

/** Grey while off, white when on. */
const lit = (on: number) => (on > 0.5 ? COLOR.ink : COLOR.soft)

const circle = (x: number, y: number, r: number, fill: string, stroke = '', extra = '') =>
  `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" fill="${fill}" ${stroke && `stroke="${stroke}" stroke-width="1.3"`} ${extra}/>`

const ellipse = (x: number, y: number, rx: number, ry: number, fill: string, stroke: string, extra = '') =>
  `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(rx)}" ry="${n1(ry)}" fill="${fill}" stroke="${stroke}" stroke-width="1.4" ${extra}/>`

/** A wavy line from x to x + length. */
function wave(x: number, y: number, length: number, height: number, turns: number): string {
  const n = Math.max(2, Math.ceil(turns * 8))
  return range(n + 1)
    .map((i) => `${i ? 'L' : 'M'}${n1(x + (length * i) / n)} ${n1(y + height * Math.sin((2 * Math.PI * turns * i) / n))}`)
    .join('')
}

/** A YTHDF protein with a pocket at the bottom for the mark; (x, y) is the top of the pocket. */
function reader(x: number, y: number, name: string): string {
  const d = `M${n1(x - 7)} ${n1(y + 11)}v-5a7 7 0 0 1 14 0v5h20a16 16 0 0 0 16 -16v-6a16 16 0 0 0 -16 -16h-54a16 16 0 0 0 -16 16v6a16 16 0 0 0 16 16z`
  return (
    area(d, COLOR.pink) +
    `<text x="${n1(x)}" y="${n1(y - 6)}" text-anchor="middle" font-size="15" font-weight="700" fill="${COLOR.bg}">${name}</text>`
  )
}

/** The same protein in a small cell: its number in a disc. */
const token = (x: number, y: number, number: number) =>
  circle(x, y, 8.4, COLOR.pink) + `<text x="${n1(x)}" y="${n1(y + 4.4)}" text-anchor="middle" font-size="12.5" font-weight="700" fill="${COLOR.bg}">${number}</text>`

/** A mouse from the side, nose to the left, with a tumor under the skin of its back. */
function mouse(x: number, y: number, tumor: number): string {
  return (
    circle(x + 12, y - 10 - 0.4 * tumor, tumor, COLOR.soft, COLOR.bg) +
    placeMotif('m-mouse-side', x + 5, y + 4, -0.105, { scaleY: 0.105 })
  )
}

interface Mrna {
  /** Hours until it breaks down. */
  life: number
  /** The YTHDF protein that binds it, or 0. */
  by: number
}

/** IRF1 protein in one cell, hour by hour: made from the mRNAs that are left, lost at a steady rate. */
function protein(mrnas: Mrna[], hours: number): number {
  // Each mRNA adds the integral of its own output, reduced by what is lost until `hours`.
  return mrnas.reduce((sum, { life }) => {
    const end = Math.min(life, hours)
    return end <= 0 ? sum : sum + Math.exp(-PROTEIN_LOSS * (hours - end)) - Math.exp(-PROTEIN_LOSS * hours)
  }, 0) / MRNAS
}

export function create(random: Random): Scene {
  const groups = GROUPS.map((group) => {
    const cells = range(CELLS).map(() =>
      range(MRNAS).map((): Mrna => ({
        life: 2 * group.halfLife * random(),
        by: group.present.length ? group.present[Math.floor(random() * group.present.length)] : 0,
      }))
    )
    const level = mean(cells.map((cell) => protein(cell, HOURS)))
    const left = (cell: Mrna[]) => cell.filter(({ life }) => life > HOURS).length
    const usual = Math.round(mean(cells.map(left)))
    // The typical cell: every protein that is present binds, and no mRNA is half broken at the end.
    const off = (cell: Mrna[]) =>
      Math.abs(protein(cell, HOURS) - level) +
      Math.abs(left(cell) - usual) +
      (cell.some(({ life }) => Math.abs(life - HOURS) < 0.2) ? 1 : 0) +
      group.present.filter((p) => !cell.some(({ by, life }) => by === p && life < HOURS)).length
    return { ...group, mrnas: cells.reduce((a, b) => (off(b) < off(a) ? b : a)) }
  })
  /** Dots of IRF1 protein. */
  const stock = (g: number, hours: number) => Math.min(STOCK.columns * STOCK.lines, Math.round(60 * protein(groups[g].mrnas, hours)))

  // Cells seen through the lens, in the order in which T and NK cells take their places.
  const field = range(11)
    .flatMap((row) => range(11).map((k): Point => [(k - 5 + (row % 2) / 2) * 7.6, (row - 5) * 6.6]))
    .filter(([x, y]) => Math.hypot(x, y) < LENS.r - 4)
    .map(([x, y]): Point => [x + 1.2 * (random() - 0.5), y + 1.2 * (random() - 0.5)])
  const tumors = TUMORS.map((group) => {
    const mice = range(MICE).map(() => ({
      growth: group.growth + 0.01 * clamp(normal(random), -2, 2),
      immune: mean(field.map(() => (random() < group.share ? 1 : 0))),
    }))
    const order = field.map((_, i) => ({ i, key: random() })).sort((a, b) => a.key - b.key).map(({ i }) => i)
    return {
      ...group,
      volume: (day: number) => mean(mice.map(({ growth }) => Math.exp(growth * day))),
      immune: order.slice(0, Math.round(field.length * mean(mice.map((m) => m.immune)))),
    }
  })
  const largest = Math.max(...tumors.map((t) => t.volume(DAYS)))

  const signal = range(12).map((i) => ({ start: 0.3 + 0.13 * i, lift: random() - 0.5 }))
  const crumbs = range(3).map(() => range(LETTERS.length).map((): Point => [random() - 0.5, random()]))

  /** IFN-gamma from an immune cell reaches a cancer cell, and IRF1 mRNA leaves the nucleus. */
  function arrival(time: number): string {
    const gone = phaseInOut(time, ZOOM, ZOOM + 0.6)
    if (gone >= 1) return ''
    const flying = signal.flatMap(({ start, lift }): Point[] => {
      const t = clamp((time - start) / 1.1)
      if (t <= 0 || t >= 1) return []
      return [[mix(92, 236, t), mix(56, 126, t) + 26 * lift * Math.sin(Math.PI * t)]]
    })
    const on = phaseOut(time, 1.3, 1.7)
    const run = phaseInOut(time, 1.6, 2.3)
    return fade(
      1 - gone,
      placeMotif('m-tcell-act', 56, 52, 0.165, { color: on > 0.25 ? COLOR.pink : COLOR.soft }) +
        label(96, 36, { en: 'Immune cell', ko: '면역세포' }, { color: COLOR.ink, role: 'head' }) +
        label(178, 74, 'IFN-γ', { color: COLOR.ink, extra: HALO }) +
        placeMotif('m-gastric-cancer', 432, 56, 0.17, { color: COLOR.pink }) +
        label(396, 54, { en: 'Gastric cancer cell', ko: '위암 세포' }, { anchor: 'end', color: COLOR.ink, role: 'head' }) +
        line('M414 84L396 158M448 84L456 178', COLOR.faint, 1, 'stroke-dasharray="2.5 2.5"') +
        ellipse(240, 216, 226, 78, COLOR.faint, COLOR.soft, 'fill-opacity="0.22"') +
        dots(flying, 2.6, COLOR.ink) +
        line('M240 150V134M240 134l-7 -8M240 134l7 -8', lit(on), 3.4) +
        (run > 0 && run < 1 ? circle(mix(240, 160, run), mix(152, 196, run), 4, COLOR.ink) : '') +
        ellipse(130, 220, 70, 46, COLOR.bg, COLOR.dim) +
        line(wave(78, 222, 104, 7, 2.5), lit(phase(time, 2.1, 2.4)), 1.8) +
        line(wave(78, 222, 104, -7, 2.5), COLOR.dim, 1.8) +
        label(130, 206, { en: 'IRF1 gene', ko: 'IRF1 유전자' }, { anchor: 'middle', color: COLOR.ink }) +
        label(130, 259, { en: 'Nucleus', ko: '핵' }, { anchor: 'middle', role: 'meta' }) +
        fade(phaseOut(time, 3.2, 3.6), label(344, 196, 'IRF1 mRNA', { anchor: 'middle', color: COLOR.ink }))
    )
  }

  /** Height of the first enlarged mRNA. */
  const first = (time: number) => mix(ALONE, STRAND_Y[0], phaseInOut(time, OTHERS - 0.9, OTHERS - 0.2))

  /** The backbone of the mRNA: read from the gene, out of the nucleus, then enlarged. */
  function letters(time: number): string {
    const over = 1 - phaseInOut(time, COMPARE - 0.5, COMPARE + 0.15)
    if (time < 2.3 || over <= 0) return ''
    let out = ''
    STRAND_Y.forEach((level, s) => {
      const base = s ? level : first(time)
      const near = s ? 1 : phaseInOut(time, ZOOM, ZOOM + 1)
      const seen = s ? phaseOut(time, OTHERS - 0.3, OTHERS + 0.1) : 1
      if (seen <= 0) return
      const bind = s ? OTHERS + 0.1 : BIND
      const start = s ? OTHERS + 1 : BREAK
      const whole = STEP * LETTERS.length
      const leave = s ? 1 : phaseInOut(time, 3, 3.9)
      const x = mix(mix(80, 252, leave), LEFT, near)
      const y = mix(mix(239, 216, leave), base, near)
      const length = mix(184, whole, near) * (s ? 1 : mix(0.5, 1, leave)) * (s ? 1 : phase(time, 2.3, 3.1))
      // Letters are lost one by one from the tail.
      const lost = LETTERS.length * clamp((time - start) / 1.5)
      const left = 1 - lost / LETTERS.length
      const at = (i: number) => x + ((i + 0.5) * length) / LETTERS.length
      const y0 = (i: number) => y + mix(5, 3, near) * Math.sin((2 * Math.PI * 4 * (i + 0.5)) / LETTERS.length)
      let part = left > 0.02 ? line(wave(x, y, length * left, mix(5, 3, near), 4 * left), near >= 1 ? COLOR.soft : COLOR.ink, 2.4) : ''
      const text = LETTERS.split('')
        .map((letter, i) => {
          const fallen = clamp(lost - (LETTERS.length - 1 - i))
          const [dx, dy] = crumbs[s][i]
          return fade(
            1 - 0.72 * fallen,
            `<text x="${n1(at(i) + 9 * dx * fallen)}" y="${n1(y0(i) - 6 + (13 + 9 * dy) * fallen)}" text-anchor="middle" font-size="16" font-weight="600" fill="${i === MARK && fallen < 1 ? COLOR.pink : fallen < 1 ? COLOR.ink : COLOR.dim}">${letter}</text>`
          )
        })
        .join('')
      part += fade(phase(near, 0.6, 1), text)
      const tag = clamp(LETTERS.length - MARK - lost)
      const top = y0(MARK) - 30
      part += fade(phase(near, 0.7, 1) * tag, line(`M${n1(at(MARK))} ${n1(top + 10)}V${n1(top + 5)}`, COLOR.pink, 2) + circle(at(MARK), top + 5, 4.6, COLOR.pink))
      const rawCome = clamp((time - bind) / 0.7)
      const come = phaseOut(time, bind, bind + 0.7)
      const snap = rawCome > 0 ? easeOutBack(rawCome, 1.1) : 0
      if (!s) part += fade(phaseOut(time, ZOOM + 1, ZOOM + 1.4), label(LEFT, base - 64, 'IRF1 mRNA', { color: COLOR.ink, role: 'head' }))
      if (!s) part += fade(phaseOut(time, BIND - 1, BIND - 0.6) * (1 - come), label(at(MARK) + 10, top + 4, { en: 'm6A mark', ko: 'm6A 표시' }, { color: COLOR.pink }))
      if (come > 0) part += fade(come, reader(at(MARK) + 60 * (1 - snap), top - 1 - 16 * (1 - snap), `YTHDF${s + 1}`))
      out += fade(seen, part)
    })
    return fade(over, out + ribosomes(time))
  }

  /** Two ribosomes read the mRNA, and each releases an IRF1 protein that turns on a gene. */
  function ribosomes(time: number): string {
    const shown = phaseOut(time, ZOOM + 0.8, ZOOM + 1.2) * (1 - phaseOut(time, OTHERS - 0.9, OTHERS - 0.4))
    if (shown <= 0) return ''
    const lost = phaseInOut(time, BREAK + 1, BREAK + 1.6)
    const y = first(time)
    const stop = LEFT + 15 * STEP
    let out = line(wave(30, GENES.y, 420, -6, 10), COLOR.dim, 1.6) + line(wave(30, GENES.y, 420, 6, 10), COLOR.dim, 1.6)
    range(2).forEach((r) => {
      const start = RIBOSOME + 0.7 * r
      const t = clamp((time - start) / 1.5)
      const x = mix(LEFT + 12, stop, t)
      const done = phaseOut(time, start + 1.5, start + 1.8)
      const land = phaseInOut(time, start + 1.6, start + 2.5)
      const chain: Point[] = range(Math.floor(9 * t)).map((k) => [x + 5 * Math.sin(1.7 * k), y + 20 + 3.4 * k])
      out += fade(
        clamp(t * 8) * (1 - done),
        dots(chain, 2.4, COLOR.ink) + placeMotif('m-ribosome', x, y + 1, 0.145, { opacity: 0.94 })
      )
      const gene = GENES.x[1 - r]
      const on = phaseOut(time, start + 2.4, start + 2.7) * (1 - lost)
      out += fade(done * (1 - lost), circle(mix(stop, gene, land), mix(y + 36, GENES.y - 16, land), 9, COLOR.ink))
      out += fade(on, line(wave(gene - 42, GENES.y, 84, -6, 2), COLOR.ink, 2.6) + line(wave(gene - 42, GENES.y, 84, 6, 2), COLOR.ink, 2.6))
      out += label(gene, GENES.y + 26, GENES.names[1 - r], { anchor: 'middle', color: lit(on), role: 'head' })
      if (r) out += fade(land * (1 - lost), label(GENES.x[0] + 16, GENES.y - 14, { en: 'IRF1 protein', ko: 'IRF1 단백질' }, { color: COLOR.ink, extra: HALO }))
    })
    return fade(shown, out + label(LEFT, 294, { en: 'IFN-γ response genes', ko: 'IFN-γ 반응 유전자' }, { role: 'meta' }))
  }

  /** One cell: the YTHDF proteins it has, its IRF1 mRNAs and the IRF1 protein made from them. */
  function cell(g: number, y: number, time: number): string {
    const { name, present, mrnas } = groups[g]
    const hours = clamp((time - ROW_START[g]) / RUN) * HOURS
    let out =
      `<rect x="${ROW.left}" y="${n1(y)}" width="${ROW.right - ROW.left}" height="${ROW.h}" rx="14" fill="${COLOR.faint}" fill-opacity="0.18" stroke="${COLOR.dim}" stroke-width="1.1"/>` +
      label(SLOT.left, y + 17, name, { color: COLOR.ink }) +
      label(POOL.x - 15, y + 17, 'YTHDF', { anchor: 'end', color: present.length ? COLOR.pink : COLOR.dim, role: 'meta' })
    const pool = (p: number): Point => [POOL.x + POOL.step * (p - 1), y + 13]
    range(3).forEach((k) => {
      const [x, py] = pool(k + 1)
      out += present.includes(k + 1)
        ? token(x, py, k + 1)
        : circle(x, py, 7.8, 'none', COLOR.dim, 'stroke-dasharray="2.4 2.4"') +
          `<text x="${n1(x)}" y="${n1(py + 4.4)}" text-anchor="middle" font-size="12.5" fill="${COLOR.dim}">${k + 1}</text>`
    })
    mrnas.forEach(({ life, by }, i) => {
      const x = SLOT.left + SLOT.pitch * i
      const base = y + 46
      const broken = phase(hours, life - 0.02, life + 0.18)
      const mark: Point = [x + 0.42 * SLOT.length, base - 6]
      if (broken < 1) {
        const left = 1 - broken
        out += line(wave(x, base, SLOT.length * left, 3.2, 2 * left), COLOR.ink, 2.6)
        if (left > 0.42) out += line(`M${n1(mark[0])} ${n1(base - 2)}V${n1(mark[1])}`, COLOR.pink, 1.2) + circle(mark[0], mark[1], 2.6, COLOR.pink)
      }
      if (broken > 0) {
        const bits = range(5).map((k) => `M${n1(x + 7.4 * k)} ${n1(base + (k % 2 ? 2.4 : -1))}h${n1(2.6 * broken)}`).join('')
        out += line(bits, COLOR.dim, 1.6, `opacity="${broken.toFixed(2)}"`)
      }
      const come = by && life < HOURS ? phaseOut(hours, life - 0.34, life - 0.06) : 0
      if (come > 0) {
        const [px, py] = pool(by)
        out += token(mix(px, mark[0], come), mix(py, base - 11, come) + 14 * Math.sin(Math.PI * come), by)
      }
    })
    const made = stock(g, hours)
    out += dots(range(made).map((i): Point => [STOCK.left + STOCK.pitch * Math.floor(i / STOCK.lines), y + 17 + 10 * (i % STOCK.lines)]), 3.3, COLOR.ink)
    return out
  }

  function compare(time: number): string {
    const seen = phaseInOut(time, COMPARE - 0.35, COMPARE + 0.3)
    if (seen <= 0) return ''
    const dy = LOW * (1 - phaseInOut(time, MOUSE - 0.5, MOUSE + 0.4))
    const rows = range(3)
      .map((g) => fade(g ? phaseOut(time, ROW_START[g] - 0.8, ROW_START[g] - 0.3) : 1, cell(g, ROW.top + ROW.pitch * g + dy, time)))
      .join('')
    const edge = STOCK.left + STOCK.pitch * (Math.ceil(stock(0, HOURS) / STOCK.lines) - 0.5)
    return fade(
      seen,
      label(ROW.left + 4, 13 + dy, { en: 'IRF1 mRNA in gastric cancer cells', ko: '위암 세포 속 IRF1 mRNA' }, { role: 'meta' }) +
        label(ROW.right - 4, 13 + dy, { en: 'IRF1 protein → response', ko: 'IRF1 단백질 → IFN-γ 반응' }, { anchor: 'end', role: 'meta' }) +
        rows +
        fade(
          phaseOut(time, ROW_START[0] + RUN, ROW_START[0] + RUN + 0.5),
          line(range(3).filter((g) => time >= ROW_START[g] - 0.3).map((g) => `M${n1(edge)} ${n1(ROW.top + ROW.pitch * g + dy + 7)}v40`).join(''), COLOR.soft, 1.2, 'stroke-dasharray="2 3"')
        )
    )
  }

  /** Tumors in mice, and the T and NK cells in them. */
  function mice(time: number): string {
    const seen = phaseOut(time, MOUSE + 0.3, MOUSE + 0.8)
    if (seen <= 0) return ''
    const day = DAYS * phaseInOut(time, MOUSE + 0.8, MOUSE + 3)
    const open = phaseOut(time, MOUSE + 2.8, MOUSE + 3.3)
    const come = clamp((time - MOUSE - 3.3) / 1.6)
    let out = ''
    tumors.forEach((tumor, g) => {
      const x = 236 * g
      const r = 17 * Math.cbrt(tumor.volume(day) / largest)
      const spot: Point = [x + 70, 256 - 10 - 0.4 * r]
      const immune = new Set(tumor.immune.slice(0, Math.round(tumor.immune.length * come)))
      const place = ([fx, fy]: Point): Point => [x + LENS.x + fx, LENS.y + fy]
      out +=
        label(x + 12, 214, tumor.name, { color: COLOR.ink }) +
        mouse(x + 58, 256, r) +
        fade(
          open,
          line(`M${n1(spot[0] + 3)} ${n1(spot[1] - r)}L${x + LENS.x - 8} ${LENS.y - LENS.r + 1}M${n1(spot[0] + r)} ${n1(spot[1] + 4)}L${x + LENS.x - 26} ${LENS.y + 20}`, COLOR.dim, 0.9) +
            circle(x + LENS.x, LENS.y, LENS.r, COLOR.bg, COLOR.soft) +
            dots(field.filter((_, i) => !immune.has(i)).map(place), 2.8, COLOR.dim) +
            dots(field.filter((_, i) => immune.has(i)).map(place), 3.6, COLOR.pink)
        )
    })
    return fade(seen, out + fade(open, dots([[17, 289]], 3.6, COLOR.pink) + label(27, 294, { en: 'T and NK cells', ko: 'T세포와 NK세포' }, { color: COLOR.pink, role: 'meta' })))
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') + arrival(time) + letters(time) + compare(time) + mice(time),
    caption(time) {
      if (time < ZOOM + 0.4) return { en: 'IFN-γ from immune cells turns on IRF1 in a cancer cell', ko: '면역세포의 IFN-γ 신호로 IRF1이 켜지는 암세포' }
      if (time < BIND - 0.5) return { en: 'IRF1 protein, made from the mRNA, turns on response genes', ko: 'mRNA로 IRF1 단백질을 만들어 켜는 IFN-γ 반응 유전자' }
      if (time < OTHERS - 0.3) return { en: 'YTHDF1 binds the m6A mark, and the mRNA breaks down', ko: 'm6A 표시에 YTHDF1이 붙은 뒤 분해되는 mRNA' }
      if (time < COMPARE - 0.3) return { en: 'YTHDF2 and YTHDF3 do the same', ko: '같은 일을 하는 YTHDF2와 YTHDF3' }
      if (time < ROW_START[1] - 0.6) return { en: 'With all three proteins: IRF1 mRNA soon breaks down', ko: '세 단백질이 모두 있을 때: 금방 분해되는 IRF1 mRNA' }
      if (time < ROW_START[2] - 0.6) return { en: 'With YTHDF1 reduced: YTHDF2 and YTHDF3 fill in', ko: 'YTHDF1만 줄였을 때: 빈자리를 채우는 YTHDF2와 YTHDF3' }
      if (time < MOUSE) return { en: 'With all three reduced: more mRNA, stronger IFN-γ response', ko: '셋 모두 줄였을 때: 오래 남는 mRNA와 강해진 IFN-γ 반응' }
      return { en: 'In mice: less Ythdf1, smaller tumors with more T and NK cells', ko: '마우스에서 Ythdf1을 줄인 암: 더 작은 크기와 더 많은 T세포, NK세포' }
    },
  }
}
