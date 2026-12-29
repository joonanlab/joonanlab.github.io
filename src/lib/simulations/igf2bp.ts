/**
 * Tumors with much IGF2BP across six cancers, after Ryu et al. (2025), Int. J. Med. Sci.
 *
 * First, IGF2BP sits on RNA that carries an m6A mark. Copies of three RNAs are lost at random;
 * a copy without IGF2BP is lost sooner, so fewer are left after IGF2BP is reduced, as in the
 * HepG2 cell data that the paper analyzed again.
 *
 * Next, synthetic tumors of six cancers get activities of 25 m6A genes. They are clustered in
 * each cancer (k-means, k = 3) and the clusters are named after their mean IGF2BP1/2/3.
 *
 * Last, two pieces of tissue grow. Cells divide at random and push each other away, and CD8+
 * T cells walk in. Only the rate of division and the number of T cells differ between the
 * groups. The bars are means over synthetic tumors of each cancer. As in the paper, uterine
 * cancer has few T cells in both groups. Rates and amounts are chosen, not measured.
 */
import {
  COLOR, HALO, area, box, clamp, dots, easeOutBack, label, line, mean, mix, n1, normal, phase, phaseInOut, phaseOut,
  placeMotif, range, shuffle, type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_TCELL_ACT } from './motifs/common'
import { MOTIF_RRM_PROTEIN, MOTIF_SPINDLE } from './motifs/cells'

const DEFS = MOTIF_RRM_PROTEIN + MOTIF_SPINDLE + MOTIF_TCELL_ACT

type Point = [number, number]

/** Start times in seconds. */
const BIND = 1.2
const COPIES = 4
const REDUCE = 5.4
const DECAY = 6.2
const TUMORS = 10.6
const SPREAD = 12.4
const NAMED = 14.4
const TISSUE = 17
const END = 27.4

const GENES = ['TOP2A', 'ANLN', 'TFRC']
const PER_GENE = 5

/** The cancers of the paper, in its order. `divide` and `tcells` are the means of IGF2BP-H and IGF2BP-L. */
const CANCERS: Array<{ name: Bilingual[]; divide: Point; tcells: Point }> = [
  { name: [{ en: 'Kidney', ko: '신장암' }], divide: [0.21, 0.07], tcells: [6, 15] },
  { name: [{ en: 'Head and', ko: '두경부암' }, { en: 'neck', ko: '' }], divide: [0.2, 0.06], tcells: [5, 14] },
  { name: [{ en: 'Lung', ko: '폐' }, { en: 'squamous', ko: '편평상피암' }], divide: [0.23, 0.08], tcells: [5, 14] },
  { name: [{ en: 'Lung', ko: '폐' }, { en: 'adeno', ko: '선암' }], divide: [0.27, 0.05], tcells: [6, 16] },
  { name: [{ en: 'Pancreas', ko: '췌장암' }], divide: [0.19, 0.06], tcells: [4, 12] },
  { name: [{ en: 'Uterus', ko: '자궁내막암' }], divide: [0.18, 0.1], tcells: [4, 4] },
]
const UTERUS = 5
const PER_CANCER = 24
const M6A_GENES = 25
const IGF2BPS = 3
const GROUPS = ['IGF2BP-H', 'IGF2BP-M', 'IGF2BP-L']
const GROUP_COLOR = [COLOR.pink, COLOR.soft, COLOR.dim]

const COLUMN = { first: 148, pitch: 59, name: 264 }
const SPREAD_Y = { top: 30, bottom: 236 }
const BARS = { base: [204, 246], height: 34, width: 13 }

const VIEW = { r: 62, y: 90, x: [112, 368] }
const CELL = 8.6
const T_CELL = 4.6
/** Cells are followed up to this distance from the centre, beyond the visible circle. */
const EDGE = 92
const STEP = 0.1
const DIVISION = 2.2
const TISSUES = [{ rate: 0.1, tcells: 2 }, { rate: 0.012, tcells: 11 }]

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`
const circle = (x: number, y: number, r: number) =>
  `M${n1(x - r)} ${n1(y)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0z`
const middle = { anchor: 'middle' as const }

/** k-means with several starts. Returns the cluster of every row. */
function kmeans(rows: number[][], k: number, random: Random): number[] {
  const far = (a: number[], b: number[]) => a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0)
  let best = { cost: Infinity, own: [] as number[] }
  for (let start = 0; start < 8; start++) {
    let centres = shuffle(rows, random).slice(0, k)
    let own: number[] = []
    for (let round = 0; round < 12; round++) {
      own = rows.map((row) => range(k).reduce((a, b) => (far(row, centres[b]) < far(row, centres[a]) ? b : a)))
      centres = centres.map((old, c) => {
        const members = rows.filter((_, i) => own[i] === c)
        return members.length ? old.map((_, g) => mean(members.map((m) => m[g]))) : old
      })
    }
    const cost = rows.reduce((s, row, i) => s + far(row, centres[own[i]]), 0)
    if (cost < best.cost) best = { cost, own }
  }
  return best.own
}

/** Tumors of one cancer: mean IGF2BP and the group from clustering all 25 genes. */
function cancer(random: Random) {
  const rows = range(PER_CANCER).map((i) => {
    const level = 2.1 * (1 - (i % 3)) + 0.35 * normal(random)
    return range(M6A_GENES).map((g) => (g < IGF2BPS ? level : 0) + 0.5 * normal(random))
  })
  const amount = rows.map((row) => mean(row.slice(0, IGF2BPS)))
  const own = kmeans(rows, 3, random)
  const centre = range(3).map((c) => mean(amount.filter((_, i) => own[i] === c)))
  const rank = range(3).sort((a, b) => centre[b] - centre[a])
  return amount.map((value, i) => ({ value, group: rank.indexOf(own[i]) }))
}

interface Particle {
  tcell: boolean
  x: number
  y: number
  /** Where a T cell goes, and the step in which it sets off. */
  goal?: Point
  leaves: number
  /** First step in which the particle exists, and its place in every step since then. */
  from: number
  path: Point[]
  gone: boolean
  /** The other half and the first step of the division it is in. */
  twin?: Particle
  split: number
}
interface Division { a: Particle; b: Particle; start: number; turn: number }

/** Share of a division that has passed, and the distance between the two halves. */
const apart = (steps: number) => 2 * CELL * phase((steps * STEP) / DIVISION, 0.3, 0.95)

/** A piece of tissue in which cells divide at the given rate and T cells walk in. */
function tissue({ rate, tcells }: { rate: number; tcells: number }, steps: number, random: Random) {
  const all: Particle[] = []
  const divisions: Division[] = []
  const add = (x: number, y: number, from: number, extra: Partial<Particle> = {}) => {
    const p: Particle = { tcell: false, x, y, leaves: 0, from, path: [], gone: false, split: -99, ...extra }
    all.push(p)
    return p
  }
  const gap = 2 * CELL
  for (let row = -6; row <= 6; row++)
    for (let k = -6; k <= 6; k++) {
      const x = (k + (row % 2 ? 0.5 : 0)) * gap + 2.5 * normal(random)
      const y = row * gap * 0.87 + 2.5 * normal(random)
      if (Math.hypot(x, y) < EDGE - 4) add(x, y, 0)
    }
  const goals: Point[] = []
  while (goals.length < tcells) {
    const [angle, far] = [2 * Math.PI * random(), (VIEW.r - 9) * Math.sqrt(random())]
    const goal: Point = [far * Math.cos(angle), far * Math.sin(angle)]
    if (goals.every((g) => Math.hypot(g[0] - goal[0], g[1] - goal[1]) > 24)) goals.push(goal)
  }
  goals.forEach((goal, i) => {
    const angle = Math.atan2(goal[1], goal[0]) + 0.5 * normal(random)
    add(EDGE * Math.cos(angle), EDGE * Math.sin(angle), 0, { tcell: true, goal, leaves: 8 + (i / tcells) * 42 })
  })

  for (let step = 0; step < steps; step++) {
    const live = all.filter((p) => !p.gone)
    for (const p of live) {
      if (p.tcell) {
        if (step < p.leaves) continue
        const [dx, dy] = [p.goal![0] - p.x, p.goal![1] - p.y]
        const far = Math.hypot(dx, dy)
        const pace = Math.min(1, 3 / (far + 1e-6)) * (far < 3 ? 0.3 : 1)
        p.x += dx * pace
        p.y += dy * pace
      } else if (!p.twin && step - p.split > 34 && random() < rate * STEP) {
        const twin = add(p.x, p.y, step, { split: step })
        p.split = step
        p.twin = twin
        twin.twin = p
        divisions.push({ a: p, b: twin, start: step, turn: Math.PI * random() })
      }
    }
    const now = all.filter((p) => !p.gone)
    for (let round = 0; round < 3; round++) {
      // Plain loops, because this runs in the browser.
      for (let i = 0; i < now.length; i++)
        for (let j = i + 1; j < now.length; j++) {
          const a = now[i]
          const b = now[j]
          const dx = b.x - a.x
          if (dx >= gap || dx <= -gap) continue
          const dy = b.y - a.y
          if (dy >= gap || dy <= -gap || a.twin === b) continue
          const reach = (a.tcell ? T_CELL + 1 : CELL) + (b.tcell ? T_CELL + 1 : CELL)
          const d = Math.sqrt(dx * dx + dy * dy)
          if (d >= reach || d === 0) continue
          const push = (0.3 * (reach - d)) / d
          a.x -= dx * push
          a.y -= dy * push
          b.x += dx * push
          b.y += dy * push
        }
      for (const { a, b, start, turn } of divisions) {
        if (a.twin !== b) continue
        // The halves move apart along one line, whatever pushes them.
        const [x, y] = [(a.x + b.x) / 2, (a.y + b.y) / 2]
        const half = apart(step - start) / 2
        a.x = x - half * Math.cos(turn)
        a.y = y - half * Math.sin(turn)
        b.x = x + half * Math.cos(turn)
        b.y = y + half * Math.sin(turn)
      }
    }
    for (const { a, b, start } of divisions)
      if (a.twin === b && (step - start) * STEP >= DIVISION) {
        a.twin = undefined
        b.twin = undefined
      }
    for (const p of now) {
      p.path.push([p.x, p.y])
      if (!p.tcell && !p.twin && Math.hypot(p.x, p.y) > EDGE) p.gone = true
    }
  }

  const place = (p: Particle, at: number): Point | null => {
    const k = at - p.from
    if (k < 0 || k > p.path.length - 1 + (p.gone ? 0 : 1)) return null
    const i = Math.min(p.path.length - 1, Math.floor(k))
    const next = p.path[Math.min(p.path.length - 1, i + 1)]
    return [mix(p.path[i][0], next[0], k - Math.floor(k)), mix(p.path[i][1], next[1], k - Math.floor(k))]
  }
  /** Divisions under way at a step, with the places of the two halves. */
  const splitting = (at: number) =>
    divisions.flatMap(({ a, b, start, turn }) => {
      const [p, q] = [place(a, at), place(b, at)]
      return at >= start && (at - start) * STEP < DIVISION && p && q ? [{ a, b, p, q, turn }] : []
    })
  return { all, place, splitting }
}

/** Mean of many synthetic tumors of one cancer. */
function bars(random: Random) {
  return CANCERS.map(({ divide, tcells }) => ({
    divide: divide.map((share) => mean(range(40).map(() => range(100).filter(() => random() < share).length / 100))),
    tcells: tcells.map((count) => mean(range(40).map(() => Math.max(0, count + 0.35 * count * normal(random))))),
  }))
}

export function create(random: Random): Scene {
  // The m6A mark is on the A in the middle of the RNA.
  const letters = range(13).map((i) => (i === 6 ? 'A' : 'AUGC'[Math.floor(4 * random())]))

  /** RNA copies in cells with IGF2BP and in cells in which it was reduced. */
  const copies = () =>
    [0, 1].map((reduced) =>
      range(GENES.length * PER_GENE).map(() => {
        const loses = reduced === 1 && random() < 0.87
        return { loses, off: 0.6 * random(), lost: -Math.log(1 - random()) / (loses ? 0.55 : 0.05), wave: random() }
      })
    )
  const window = TUMORS - 0.8 - DECAY
  const left = (cells: Array<{ lost: number }>, gene: number) => cells.slice(gene * PER_GENE, (gene + 1) * PER_GENE).filter((c) => c.lost > window).length
  let rna = copies()
  while (!range(GENES.length).every((g) => left(rna[0], g) >= 4 && left(rna[1], g) >= 1 && left(rna[1], g) <= 2)) rna = copies()

  const tumors = CANCERS.map(() => {
    for (;;) {
      const set = cancer(random)
      if (range(3).every((g) => set.filter((t) => t.group === g).length >= 6)) {
        return set.map((t) => {
          const [angle, far] = [2 * Math.PI * random(), 22 * Math.sqrt(random())]
          return { ...t, x: 34 * (random() - 0.5), heap: [far * Math.cos(angle), far * Math.sin(angle)] as Point, late: random() }
        })
      }
    }
  })
  const values = tumors.flat().map((t) => t.value)
  const [low, high] = [Math.min(...values), Math.max(...values)]
  const levelY = (value: number) => mix(SPREAD_Y.bottom, SPREAD_Y.top, (value - low) / (high - low))
  const groupY = GROUPS.map((_, g) => levelY(mean(tumors.flat().filter((t) => t.group === g).map((t) => t.value))))

  const steps = Math.round((END - TISSUE) / STEP)
  const inView = ([x, y]: Point, margin: number) => Math.hypot(x, y) < VIEW.r - margin
  const tissues = TISSUES.map((kind, g) => {
    let made = tissue(kind, steps, random)
    // Another piece of tissue when chance hides the difference.
    for (let i = 0; i < 40; i++) {
      const seen = (at: number) => made.splitting(at).filter(({ p, q }) => inView([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], 7)).length
      const last = seen(steps - 1)
      const before = range(Math.floor(steps / 6)).map((k) => seen(k * 6 + 5))
      if (g === 0 ? last >= 6 && last <= 12 && Math.min(...before) >= 2 : (last === 1 || last === 2) && Math.max(...before) <= 3) break
      made = tissue(kind, steps, random)
    }
    return made
  })

  let share = bars(random)
  while (Math.abs(share[UTERUS].tcells[0] - share[UTERUS].tcells[1]) > 0.35) share = bars(random)
  const most = [Math.max(...share.flatMap((s) => s.divide)), Math.max(...share.flatMap((s) => s.tcells))]

  /** IGF2BP RRM protein motif positioned above the m6A mark at (x, y). */
  const protein = (x: number, y: number, size: number) =>
    placeMotif('m-rrm-protein', x, y - 0.72 * size, size / 56, { color: COLOR.pink })

  function strand(time: number): string {
    const [first, pitch, y] = [84, 26, 196]
    const mark = phaseOut(time, 0.5, 1)
    const rawDown = clamp((time - BIND) / 1.1)
    const down = rawDown > 0 ? easeOutBack(rawDown, 0.9) : 0
    const x = first + 6 * pitch
    const py = mix(48, y - 50, down)
    return (
      line(`M${first - 40} ${y}` + range(8).map((i) => `q${26} ${i % 2 ? 10 : -10} 49 0`).join(''), COLOR.soft, 4) +
      letters
        .map((l, i) => {
          const at = first + i * pitch
          return (
            line(`M${at} ${y - 4}v-8`, COLOR.dim, 2) +
            `<text x="${at}" y="${y - 18}" text-anchor="middle" font-size="19" font-weight="600" fill="${i === 6 ? COLOR.ink : COLOR.soft}">${l}</text>`
          )
        })
        .join('') +
      fade(mark, line(`M${x} ${y - 36}v-10`, COLOR.ink, 2.4) + dots([[x, y - 50]], 8, COLOR.ink)) +
      fade(phaseOut(time, 0.7, 1.1), label(x + 118, y - 62, { en: 'm6A mark', ko: 'm6A 표시' }, { color: COLOR.ink }) + line(`M${x + 112} ${y - 64}L${x + 13} ${y - 51}`, COLOR.dim, 1)) +
      fade(
        phaseOut(time, BIND, BIND + 0.3),
        protein(x, py, 36) +
          `<text x="${x}" y="${n1(py - 20)}" text-anchor="middle" font-size="14" font-weight="700" fill="${COLOR.bg}">IGF2BP</text>`
      ) +
      label(first - 40, y + 32, 'RNA', { color: COLOR.ink, role: 'head' })
    )
  }

  /** Copies of the three RNAs, with IGF2BP on the left and with little of it on the right. */
  function decay(time: number): string {
    const pitch = 38
    let whole = ''
    const marks: Point[] = []
    let out = ''
    rna.forEach((cells, side) =>
      cells.forEach((c, i) => {
        const x = (side ? 304 : 24) + (i % PER_GENE) * pitch
        const y = 106 + Math.floor(i / PER_GENE) * 58
        const broken = phase(time, DECAY + c.lost, DECAY + c.lost + 0.7)
        const bound = c.loses ? 1 - phase(time, REDUCE + c.off, REDUCE + c.off + 0.5) : 1
        const wave = (from: number, dy: number) => `M${n1(x + from)} ${n1(y + dy)}q3.5 -5 7 0`
        if (broken <= 0) {
          whole += `M${x - 14} ${y}q3.5 -6 7 0t7 0t7 0t7 0`
          marks.push([x, y - 9])
          whole += `M${x} ${y - 1}v-6`
        } else if (broken < 1) {
          // The copy falls into pieces.
          const pieces = [-14, -7, 0, 7].map((from, k) => wave(from + (k - 1.5) * 4 * broken, 9 * broken * (0.4 + ((k * 0.37 + c.wave) % 1)))).join('')
          out += fade(1 - broken, line(pieces, COLOR.soft, 2.2))
        }
        const held = bound * (1 - broken)
        if (held > 0) out += fade(held, protein(x, y - 9 - 12 * (1 - bound), 10))
      })
    )
    const names = GENES.map((g, i) => label(240, 110 + i * 58, g, { ...middle, color: COLOR.ink })).join('')
    const usual = 1 - phase(time, REDUCE - 0.6, REDUCE - 0.3)
    const reduced = phase(time, REDUCE - 0.3, REDUCE)
    return (
      line(whole, COLOR.soft, 2.2) +
      dots(marks, 2.8, COLOR.ink) +
      out +
      names +
      label(100, 50, { en: 'With IGF2BP', ko: 'IGF2BP가 있는 세포' }, { ...middle, color: COLOR.ink, role: 'head' }) +
      fade(usual, label(380, 50, { en: 'With IGF2BP', ko: 'IGF2BP가 있는 세포' }, { ...middle, color: COLOR.ink, role: 'head' })) +
      fade(reduced, label(380, 50, { en: 'IGF2BP reduced', ko: 'IGF2BP를 줄인 세포' }, { ...middle, color: COLOR.ink, role: 'head' })) +
      label(240, 278, { en: 'Data from liver cancer cells (HepG2)', ko: '간암 세포(HepG2) 자료' }, { ...middle, role: 'meta' })
    )
  }

  const columnX = (i: number) => COLUMN.first + i * COLUMN.pitch
  const names = CANCERS.map(({ name }, i) =>
    name.map((text, k) => label(columnX(i), COLUMN.name + 16 * k, text, { ...middle, color: COLOR.ink })).join('')
  ).join('')

  function groups(time: number): string {
    const colored = phase(time, NAMED, NAMED + 0.6)
    const places = GROUPS.map((): Point[] => [])
    tumors.forEach((set, i) => {
      for (const t of set) {
        const s = phase(time, SPREAD + 0.5 * t.late, SPREAD + 0.5 * t.late + 1.1)
        places[t.group].push([columnX(i) + mix(t.heap[0], t.x, s), mix(133 + t.heap[1], levelY(t.value), s)])
      }
    })
    const axis = phase(time, SPREAD, SPREAD + 0.6)
    return (
      places.map((p, g) => fade(1 - colored, dots(p, 3.1, COLOR.soft)) + fade(colored, dots(p, 3.1, GROUP_COLOR[g]))).join('') +
      fade(
        axis * (1 - colored),
        line(`M20 ${SPREAD_Y.bottom}V${SPREAD_Y.top + 2}m-4 7l4 -7l4 7`, COLOR.dim, 1.2) +
          label(32, SPREAD_Y.top + 12, { en: 'More', ko: 'IGF2BP가' }) + label(32, SPREAD_Y.top + 29, { en: 'IGF2BP', ko: '많은 종양' })
      ) +
      fade(colored, GROUPS.map((name, g) => label(8, groupY[g] + 4, name, { color: g === 0 ? COLOR.pink : COLOR.ink })).join(''))
    )
  }

  /** A cell in division: one outline around both halves, mitotic spindle, and separating chromosomes. */
  function dividing(p: Point, q: Point, turn: number, fill: string, opacity: number): string {
    const both = circle(p[0], p[1], CELL - 0.6) + circle(q[0], q[1], CELL - 0.6)
    const [ux, uy] = [-Math.sin(turn) * 4, Math.cos(turn) * 4]
    const plate = ([x, y]: Point, way: number) => {
      const [cx, cy] = [x + way * 1.6 * Math.cos(turn), y + way * 1.6 * Math.sin(turn)]
      return `M${n1(cx - ux)} ${n1(cy - uy)}L${n1(cx + ux)} ${n1(cy + uy)}`
    }
    const mx = (p[0] + q[0]) / 2
    const my = (p[1] + q[1]) / 2
    const deg = (turn * 180) / Math.PI
    return (
      line(both, COLOR.ink, 2.5) +
      area(both, COLOR.bg) +
      area(both, fill, `fill-opacity="${opacity}"`) +
      placeMotif('m-spindle', mx, my, 0.14, { rotate: deg, opacity: 0.78 }) +
      line(plate(p, -1) + plate(q, 1), COLOR.ink, 2.4)
    )
  }

  /** Activated CD8+ T cells rendered with the shared T-cell motif. */
  const tcell = (points: Point[], scale = 0.036) =>
    points.map(([x, y]) => placeMotif('m-tcell-act', x, y, scale, { color: COLOR.ink })).join('')

  /** What is seen of a tumor through a round window. */
  function view(g: number, time: number): string {
    const { all, place, splitting } = tissues[g]
    const at = clamp((time - TISSUE) / STEP, 0, steps - 1)
    const [cx, cy] = [VIEW.x[g], VIEW.y]
    const move = ([x, y]: Point): Point => [cx + x, cy + y]
    const [fill, opacity] = g === 0 ? [COLOR.pink, 0.36] : [COLOR.faint, 0.6]
    const active = splitting(at)
    const busy = new Set(active.flatMap(({ a, b }) => [a, b]))
    let plain = ''
    const nuclei: Point[] = []
    const immune: Point[] = []
    for (const p of all) {
      const spot = place(p, at)
      if (!spot || busy.has(p) || !inView(spot, -CELL)) continue
      const [x, y] = move(spot)
      if (p.tcell) immune.push([x, y])
      else {
        plain += circle(x, y, CELL - 0.6)
        nuclei.push([x, y])
      }
    }
    return (
      area(plain, fill, `fill-opacity="${opacity}"`) +
      line(plain, g === 0 ? COLOR.pink : COLOR.dim, 0.9, 'opacity="0.75"') +
      dots(nuclei, 2.6, g === 0 ? COLOR.pink : COLOR.dim, 'opacity="0.8"') +
      active.filter(({ p, q }) => inView(p, -CELL) || inView(q, -CELL)).map(({ p, q, turn }) => dividing(move(p), move(q), turn, fill, opacity)).join('') +
      tcell(immune) +
      // Covers what lies outside the window.
      line(circle(cx, cy, VIEW.r + 18), COLOR.bg, 36) +
      line(circle(cx, cy, VIEW.r), COLOR.soft, 1.4)
    )
  }

  function legend(): string {
    return (
      dividing([233, 46], [247, 46], 0, COLOR.faint, 0.6) +
      label(240, 71, { en: 'Dividing cell', ko: '분열하는 세포' }, { ...middle, color: COLOR.ink }) +
      tcell([[240, 100]], 0.046) +
      label(240, 123, { en: 'CD8+ T cell:', ko: 'CD8+ T세포:' }, { ...middle, color: COLOR.ink }) +
      label(240, 140, { en: 'kills cancer cells', ko: '암세포를 공격' }, { ...middle, role: 'meta' })
    )
  }

  function chart(time: number): string {
    const rows: Bilingual[] = [{ en: 'Cell division', ko: '세포 분열' }, { en: 'CD8+ T cells', ko: 'CD8+ T세포' }]
    const grown = rows.map((_, r) => phase(time, TISSUE + 2.6 + 2.6 * r, TISSUE + 4.2 + 2.6 * r))
    return (
      rows
        .map((text, r) => {
          const y = BARS.base[r]
          const bar = (side: number) =>
            share
              .map((s, i) => {
                const h = Math.max(0.1, (grown[r] * BARS.height * (r ? s.tcells : s.divide)[side]) / most[r])
                return box(columnX(i) + (side ? 1.5 : -1.5 - BARS.width), y - h, BARS.width, h)
              })
              .join('')
          return (
            fade(phase(time, TISSUE + 2.2 + 2.6 * r, TISSUE + 2.6 + 2.6 * r), label(8, y - 6, text, { color: COLOR.ink }) + line(`M${COLUMN.first - 22} ${y}H${columnX(5) + 22}`, COLOR.dim, 1)) +
            (grown[r] > 0 ? area(bar(0), COLOR.pink) + area(bar(1), COLOR.soft) : '')
          )
        })
        .join('') +
      fade(
        phase(time, TISSUE + 2.2, TISSUE + 2.6),
        area(box(8, 262, 9, 9), COLOR.pink) + label(21, 271, 'H') + area(box(46, 262, 9, 9), COLOR.soft) + label(59, 271, 'L')
      )
    )
  }

  return {
    seconds: END,
    defs: DEFS,
    draw(time, includeDefs = true) {
      const zoomOut = phaseInOut(time, COPIES - 0.45, COPIES + 0.15)
      const decayIn = phaseInOut(time, COPIES - 0.2, COPIES + 0.35)
      const toTumorsOut = phaseInOut(time, TUMORS - 0.5, TUMORS + 0.15)
      const tumorsIn = phaseInOut(time, TUMORS - 0.25, TUMORS + 0.35)
      const toTissue = phaseInOut(time, TISSUE - 0.5, TISSUE + 0.1)
      let out = includeDefs ? `<defs>${DEFS}</defs>` : ''
      if (zoomOut < 1) out += fade(1 - zoomOut, strand(time))
      if (time >= COPIES - 0.25 && toTumorsOut < 1) out += fade(decayIn * (1 - toTumorsOut), decay(time))
      if (toTissue > 0)
        out +=
          fade(toTissue, view(0, time) + view(1, time)) +
          fade(
            toTissue,
            label(VIEW.x[0], 18, { en: 'IGF2BP-H: high IGF2BP', ko: 'IGF2BP-H: IGF2BP가 많은 종양' }, { ...middle, color: COLOR.pink, extra: HALO, role: 'head' }) +
              label(VIEW.x[1], 18, { en: 'IGF2BP-L: low IGF2BP', ko: 'IGF2BP-L: IGF2BP가 적은 종양' }, { ...middle, color: COLOR.ink, extra: HALO, role: 'head' }) +
              legend()
          ) +
          chart(time)
      if (time >= TUMORS - 0.3 && toTissue < 1) out += fade(tumorsIn * (1 - toTissue), groups(time))
      if (time >= TUMORS - 0.3) out += fade(tumorsIn, names)
      return out
    },
    caption(time) {
      if (time < COPIES) return { en: 'IGF2BP holds RNA that carries the m6A mark', ko: 'm6A 표시가 있는 RNA를 붙잡는 단백질 IGF2BP' }
      if (time < TUMORS) return { en: 'With less IGF2BP, three RNAs for cell division run low', ko: 'IGF2BP를 줄이면 함께 줄어드는 세포 분열 관련 RNA' }
      if (time < NAMED) return { en: 'One dot is one tumor, from six kinds of cancer', ko: '점 하나가 종양 하나, 여섯 종류의 암' }
      if (time < TISSUE) return { en: 'In each cancer: three groups that differ most in IGF2BP', ko: '암마다 IGF2BP의 양이 가장 크게 다른 세 그룹' }
      return { en: 'High IGF2BP: active division, and fewer T cells in five cancers', ko: 'IGF2BP가 많은 종양: 활발한 세포 분열, 다섯 암에서 적은 CD8+ T세포' }
    },
  }
}
