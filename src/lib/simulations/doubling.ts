/**
 * Whole-genome doubling in cancer, after the pan-cancer study of Chang et al. (2024).
 *
 * First, a synthetic cell copies its chromosomes and either divides or keeps all four sets.
 * Next, 20 synthetic tumours are drawn for each of the ten cancer types of the study. The share
 * with a doubled genome follows the published share for that cancer (Fig. 1C). Last, the cancers
 * move into the three types that the paper defines. For each type, random events act on a genome
 * before it doubles: whole chromosomes are lost and others shatter (type 1), short pieces are
 * lost (type 2), or nothing happens (type 3).
 */
import {
  COLOR, area, label, line, mix, n1, phase, phaseInOut, phaseOut, placeMotif, range, shuffle, type Bilingual,
  type Random, type Scene,
} from './core'
import { MOTIF_SPINDLE } from './motifs/cells'

const DEFS = MOTIF_SPINDLE

const CHROMOSOMES = 6
const PIECES = 10
const ROD = { step: 7.4, width: 5.4, height: 46 }

const DIVISION = { left: 118, right: 362, y: 146, column: 40, rowGap: 8, scale: 0.78 }
const TUMOURS = 20
const ROWS = { name: 16, top: 52, pitch: 24.4, dots: 136, step: 17 }
const PANEL = { left: 138, first: 160, pitch: 55, line: 124, namePitch: 20 }

/** Start times in seconds. */
const COPY = 1.4
const SPLIT = 3
const SHARES = 6.8
const FOUND = SHARES + 1.2
const SORT = SHARES + 3.4
const REGROUP = 13
const TYPE = [REGROUP + 2.3, REGROUP + 5.7, REGROUP + 8.7]
const END = 25.4

/** The cancers of the study: share with a doubled genome, and type (0 to 2). */
const CANCERS: Array<{ name: Bilingual; share: number; type: number }> = [
  { name: { en: 'Ovary', ko: '난소암' }, share: 0.83, type: 1 },
  { name: { en: 'Breast', ko: '유방암' }, share: 0.59, type: 1 },
  { name: { en: 'Brain', ko: '뇌종양' }, share: 0.53, type: 2 },
  { name: { en: 'Colon', ko: '대장암' }, share: 0.52, type: 2 },
  { name: { en: 'Kidney', ko: '신장암' }, share: 0.42, type: 2 },
  { name: { en: 'Lung, adeno', ko: '폐 선암' }, share: 0.39, type: 0 },
  { name: { en: 'Lung, squamous', ko: '폐 편평상피암' }, share: 0.36, type: 0 },
  { name: { en: 'Head and neck', ko: '두경부암' }, share: 0.35, type: 0 },
  { name: { en: 'Uterus', ko: '자궁내막암' }, share: 0.26, type: 2 },
  { name: { en: 'Pancreas', ko: '췌장암' }, share: 0.094, type: 2 },
]

/** `rates` are mean numbers of events: lost chromosomes, shattered chromosomes, lost short pieces. */
const TYPES: Array<{ name: Bilingual; rates: number[]; top: number; height: number }> = [
  { name: { en: 'WGD type 1: highly unstable genome', ko: 'WGD 1형: 매우 불안정한 유전체' }, rates: [2, 3, 0.3], top: 10, height: 74 },
  { name: { en: 'WGD type 2: focal instability', ko: 'WGD 2형: 일부만 불안정한 유전체' }, rates: [0, 0, 4], top: 101, height: 74 },
  { name: { en: 'WGD type 3: tetraploidy (four sets)', ko: 'WGD 3형: 4배체(염색체 네 벌)' }, rates: [0, 0, 0], top: 192, height: 100 },
]

/** One chromosome: the pieces that each parent's copy still has, those it has in excess, and how far each flies off. */
interface Chromosome { copies: boolean[][]; extra: boolean[]; shattered: number; fly: Array<[number, number]> }

function poisson(rate: number, random: Random): number {
  let n = 0
  for (let p = random(); p > Math.exp(-rate); p *= random()) n++
  return n
}

/** A genome after random events, and how many of each kind there were. */
function damaged([whole, shattered, short]: number[], random: Random) {
  const genome: Chromosome[] = range(CHROMOSOMES).map(() => ({
    copies: range(2).map(() => range(PIECES).map(() => true)),
    extra: range(PIECES).map(() => false),
    shattered: -1,
    fly: range(PIECES).map(() => [18 * (random() - 0.5), 14 * (random() - 0.5)]),
  }))
  const counts = [poisson(whole, random), poisson(shattered, random), poisson(short, random)]
  if (counts[0] + counts[1] + counts[2] > CHROMOSOMES) return null
  const order = shuffle(range(CHROMOSOMES), random)
  const hit = (n: number) => order.splice(0, n).map((i) => ({ chromosome: genome[i], copy: Math.floor(random() * 2) }))
  for (const { chromosome, copy } of hit(counts[0])) chromosome.copies[copy].fill(false)
  for (const { chromosome, copy } of hit(counts[1])) {
    // A shattered copy is put back together with some pieces missing and others multiplied.
    chromosome.shattered = copy
    for (let from = 0; from < PIECES; ) {
      const to = Math.min(PIECES, from + 2 + Math.floor(random() * 2))
      const fate = random()
      for (let k = from; k < to; k++) {
        if (fate < 0.4) chromosome.copies[copy][k] = false
        else if (fate > 0.6) chromosome.extra[k] = true
      }
      from = to
    }
  }
  for (const { chromosome, copy } of hit(counts[2])) {
    const from = Math.floor(random() * (PIECES - 2))
    chromosome.copies[copy].fill(false, from, from + 3)
  }
  return { genome, counts }
}

function threeGenomes(random: Random): Chromosome[][] {
  return TYPES.map(({ rates }, type) => {
    for (;;) {
      const result = damaged(rates, random)
      if (!result) continue
      const [whole, shattered, short] = result.counts
      const pieces = result.genome.reduce((s, c) => s + c.extra.filter(Boolean).length, 0)
      if (type === 0 ? whole >= 2 && whole <= 3 && shattered >= 2 && pieces >= 9 : type === 1 ? short >= 3 && short <= 5 : true) return result.genome
    }
  })
}

const circle = (x: number, y: number, r: number) =>
  `M${n1(x - r)} ${n1(y)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0z`

/** One or more touching cells with a single outline around them. */
function membrane(cells: Array<[number, number, number]>): string {
  const d = cells.map(([x, y, r]) => circle(x, y, r)).join('')
  return line(d, COLOR.soft, 2.6) + area(d, COLOR.bg) + area(d, COLOR.faint, 'fill-opacity="0.45"')
}

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

/** The runs of a rod where `on` holds, as one path. */
function rod(x: number, top: number, on: (piece: number) => boolean, scale = 1): string {
  const h = (ROD.height * scale) / PIECES
  const cap = (ROD.width * scale) / 2
  let d = ''
  for (let k = 0; k < PIECES; k++) {
    if (!on(k) || (k > 0 && on(k - 1))) continue
    let end = k
    while (end < PIECES && on(end)) end++
    d += `M${n1(x)} ${n1(top + k * h + cap)}V${n1(top + end * h - cap)}`
  }
  return d
}
const all = () => true

/** Colours of the copies from the two parents. */
const PARENT = [COLOR.ink, COLOR.dim]
const LOST = 'stroke-dasharray="0.6 4.2"'
/** Slots, in rod steps from the centre, of the copies from each parent before and after doubling. */
const before = (parent: number) => parent - 0.5
const after = (parent: number, second: boolean) => (parent ? 1 : -1) * (second ? 0.5 : 1.5)

export function create(random: Random): Scene {
  const genomes = threeGenomes(random)

  // Tumours stand in random order first. Sorting puts the doubled ones on the left.
  const rows = CANCERS.map(({ share }) => {
    const doubled = Math.round(TUMOURS * share)
    const order = shuffle(range(TUMOURS), random)
    return order.map((seat, k) => ({ seat, sorted: k, doubled: k < doubled, found: 1.3 * random() }))
  })

  // Lines of the cancer names once they are grouped by type.
  const grouped = CANCERS.map(({ type }, i) => {
    const members = CANCERS.flatMap((c, k) => (c.type === type ? [k] : []))
    const { top, height } = TYPES[type]
    return top + height / 2 + 5 + (members.indexOf(i) - (members.length - 1) / 2) * PANEL.namePitch
  })

  function division(time: number): string {
    const copied = phaseOut(time, COPY, COPY + 0.9)
    const apart = phaseInOut(time, SPLIT, SPLIT + 1.3)
    const { left, right, y, column, rowGap, scale } = DIVISION
    const step = ROD.step * scale
    const height = ROD.height * scale
    const r = mix(62, 70, copied)
    const small = mix(r, 52, apart)
    const place = (i: number, x: number, width: number): [number, number] => [x + ((i % 3) - 1) * width, y + (i < 3 ? -height - rowGap / 2 : rowGap / 2)]
    const sides = ['', '']
    for (const i of range(CHROMOSOMES)) {
      for (const parent of [0, 1]) {
        for (const second of [false, true]) {
          if (second && copied === 0) continue
          const slot = mix(before(parent), after(parent, second), copied)
          const [x, top] = place(i, right, column)
          sides[parent] += rod(x + slot * step, top, all, scale)
          const [x2, top2] = place(i, left + (second ? 54 : -54) * apart, mix(column, 25, apart))
          sides[parent] += rod(x2 + mix(slot, before(parent), apart) * step, top2, all, scale)
        }
      }
    }
    const mid = { anchor: 'middle' as const }
    const spindleOp = phaseOut(time, SPLIT - 0.15, SPLIT + 0.35) * (1 - 0.35 * phaseOut(time, SPLIT + 1.4, SPLIT + 2.2))
    return (
      membrane([[left - 54 * apart, y, small], [left + 54 * apart, y, small]]) + membrane([[right, y, mix(r, 74, apart)]]) +
      fade(spindleOp * 0.65, placeMotif('m-spindle', left, y, mix(0.45, 0.84, apart))) +
      sides.map((d, parent) => line(d, PARENT[parent], ROD.width * scale)).join('') +
      label(left, 40, { en: 'Usual cell division', ko: '보통의 세포 분열' }, { ...mid, color: COLOR.ink, role: 'head' }) +
      label(right, 40, { en: 'Whole-genome doubling (WGD)', ko: '전장 유전체 배수화(WGD)' }, { ...mid, color: COLOR.ink, role: 'head' }) +
      fade(
        phaseOut(time, SPLIT + 1.1, SPLIT + 1.6),
        label(left, 246, { en: 'Two cells with', ko: '염색체가 두 벌씩' }, { ...mid, role: 'meta' }) + label(left, 262, { en: 'two sets each', ko: '들어 있는 두 세포' }, { ...mid, role: 'meta' }) +
          label(right, 246, { en: 'One cell with', ko: '염색체가 네 벌' }, { ...mid, role: 'meta' }) + label(right, 262, { en: 'four sets', ko: '들어 있는 한 세포' }, { ...mid, role: 'meta' })
      )
    )
  }

  /** Shift and text line of each cancer: in order of the shares, then in groups by type. */
  function lineUp(time: number): Array<[number, number]> {
    const s = phaseInOut(time, REGROUP + 0.3, REGROUP + 1.9)
    // Type 1 has to pass the other cancers on its way up, so it swings out to the right.
    return CANCERS.map(({ type }, i) => [type === 0 ? 60 * Math.sin(Math.PI * s) : 0, mix(ROWS.top + i * ROWS.pitch, grouped[i], s)])
  }

  const names = (time: number) =>
    lineUp(time).map(([shift, y], i) => label(ROWS.name + shift, y, CANCERS[i].name, { color: COLOR.ink })).join('')

  function shares(time: number): string {
    const sort = phaseInOut(time, SORT, SORT + 1.4)
    const at = lineUp(time)
    let plain = ''
    let doubled = ''
    let rising = ''
    rows.forEach((row, i) => {
      const [shift, y] = at[i]
      for (const t of row) {
        const d = `M${n1(ROWS.dots + shift + mix(t.seat, t.sorted, sort) * ROWS.step)} ${n1(y - 5)}h.01`
        const s = t.doubled ? phaseOut(time, FOUND + t.found, FOUND + t.found + 0.3) : 0
        if (s >= 1) doubled += d
        else {
          plain += d
          if (s > 0) rising += line(d, COLOR.ink, mix(4, 13, s))
        }
      }
    })
    const key = (x: number, r: number, color: string, text: Bilingual) => line(`M${x} 18h.01`, color, r) + label(x + 12, 23, text, { role: 'meta' })
    // Only the doubled tumours go on to the types.
    const others = 1 - phaseOut(time, REGROUP, REGROUP + 0.3)
    return (
      fade(others, line(plain, COLOR.dim, 7) + key(318, 7, COLOR.dim, { en: 'Other tumour', ko: '나머지 종양' }) + label(ROWS.dots - 6, 293, { en: 'One dot is one tumour', ko: '점 하나가 종양 하나' }, { role: 'meta' })) +
      line(doubled, COLOR.ink, 13) + rising +
      fade(others * phaseOut(time, FOUND - 0.4, FOUND), key(ROWS.dots, 13, COLOR.ink, { en: 'Doubled tumour', ko: '유전체가 두 배인 종양' }))
    )
  }

  function genome(type: number, time: number): string {
    const start = TYPE[type]
    // Type 3 has no damage to show, so its genome doubles sooner.
    const hurt = type === 2 ? 0 : phaseOut(time, start + 0.7, start + 1.7)
    const double = start + (type === 2 ? 0.8 : 1.9)
    const twice = phaseInOut(time, double, double + 0.9)
    const top = TYPES[type].top + 22
    const h = ROD.height / PIECES
    const sides = ['', '']
    let whole = ''
    let lost = ''
    let extra = ''
    genomes[type].forEach((c, i) => {
      const x = PANEL.first + i * PANEL.pitch
      for (const parent of [0, 1]) {
        const kept = c.copies[parent]
        for (const second of [false, true]) {
          if (second && twice === 0) continue
          const at = x + mix(before(parent), after(parent, second), twice) * ROD.step
          if (hurt > 0 && hurt < 1 && c.shattered === parent) {
            // The pieces fly apart and come back.
            const far = Math.sin(Math.PI * hurt)
            c.fly.forEach(([dx, dy], k) => {
              const d = `M${n1(at + dx * far)} ${n1(top + (k + 0.5) * h + dy * far - 0.8)}v1.6`
              if (kept[k]) sides[parent] += d
              else whole += line(d, PARENT[parent], ROD.width, `opacity="${(1 - hurt).toFixed(2)}"`)
            })
          } else {
            sides[parent] += rod(at, top, (k) => hurt === 0 || kept[k])
            if (hurt > 0 && hurt < 1) whole += line(rod(at, top, all), PARENT[parent], ROD.width, `opacity="${(1 - hurt).toFixed(2)}"`)
          }
          lost += rod(at, top, (k) => !kept[k])
        }
      }
      for (const slot of [2.5, 3.5]) if (slot < 3 || twice > 0) extra += rod(x + mix(1.5, slot, twice) * ROD.step, top, (k) => c.extra[k])
    })
    return (
      label(PANEL.left, TYPES[type].top + 12, TYPES[type].name, { color: COLOR.ink, role: 'head' }) +
      sides.map((d, parent) => line(d, PARENT[parent], ROD.width)).join('') + whole +
      fade(hurt, line(lost, COLOR.pink, 2, LOST) + line(extra, COLOR.pink, ROD.width))
    )
  }

  function types(time: number): string {
    const y = 283
    return (
      TYPES.map(({ top, height }, type) =>
        fade(
          phaseOut(time, TYPE[type] + 0.1, TYPE[type] + 0.6),
          `<rect x="${PANEL.left - 8}" y="${top - 2}" width="${474 - PANEL.left}" height="${type === 2 ? 78 : height + 4}" rx="5" fill="${COLOR.faint}" fill-opacity="0.13"/>` +
            line(`M${PANEL.line} ${top + 3}v${height - 6}`, COLOR.dim, 1.4) +
            genome(type, time)
        )
      ).join('') +
      fade(
        phaseOut(time, TYPE[0] + 1.2, TYPE[0] + 1.7),
        line(`M${PANEL.left + 3} ${y - 11}v12`, COLOR.pink, 2, LOST) + label(PANEL.left + 13, y, { en: 'Lost part', ko: '잃은 부분' }, { role: 'meta' }) +
          line(`M${PANEL.left + 113} ${y - 9}v8`, COLOR.pink, ROD.width) + label(PANEL.left + 123, y, { en: 'Extra copies', ko: '더 늘어난 부분' }, { role: 'meta' })
      )
    )
  }

  return {
    seconds: END,
    defs: DEFS,
    draw(time, includeDefs = true) {
      const head = includeDefs ? `<defs>${DEFS}</defs>` : ''
      if (time < SHARES) return head + fade(1 - phase(time, SHARES - 0.4, SHARES), division(time))
      return (
        head +
        fade(phaseOut(time, SHARES, SHARES + 0.4), names(time)) +
        fade(phaseOut(time, SHARES, SHARES + 0.4) * (1 - phaseOut(time, TYPE[0] - 0.1, TYPE[0] + 0.3)), shares(time)) +
        types(time)
      )
    },
    caption(time) {
      if (time < COPY) return { en: 'Two sets of chromosomes, one from each parent', ko: '부모에게서 한 벌씩 받은 염색체 두 벌' }
      if (time < SHARES) return { en: 'Whole-genome doubling: four sets stay in one cell', ko: '한 세포에 염색체 네 벌이 남는 전장 유전체 배수화' }
      if (time < REGROUP) return { en: 'How often the genome had doubled in ten kinds of cancer', ko: '암의 종류에 따라 다른 전장 유전체 배수화의 비율' }
      return { en: 'Three types of whole-genome doubling, by kind of cancer', ko: '암의 종류에 따라 세 유형으로 나뉜 전장 유전체 배수화' }
    },
  }
}
