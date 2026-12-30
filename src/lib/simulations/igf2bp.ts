/**
 * Pan-cancer IGF2BP-high tumor subgroup across six cancers, after Ryu et al. (2025), Int. J. Med. Sci.
 *
 * 1. m6A RNA recognition: 25 m6A regulator genes (writers, erasers, readers) modulate the m6A
 *    mark on RNA; IGF2BP1, IGF2BP2, and IGF2BP3 bind m6A-marked transcripts and stabilize them.
 * 2. HepG2 mechanism: re-analysis of public liver cancer cell data shows IGF2BP binds m6A-marked
 *    TOP2A, ANLN, and TFRC RNAs; reducing IGF2BP accelerates loss of all three cell-division RNAs.
 * 3. Pan-cancer stratification: 1,060 tumors across 10 cancer types profiled by 25 m6A regulators;
 *    6 of 10 cancers separate cleanly into 3 subgroups (k-means, k = 3) driven most by IGF2BP1/2/3
 *    (IGF2BP-H, IGF2BP-M, IGF2BP-L).
 * 4. Tumor microenvironment: IGF2BP-H exhibits elevated cell-division activity across all six
 *    cancers and fewer infiltrating CD8+ T cells in five cancers (all except uterine cancer).
 * 5. Clinical implications: computational modeling predicts higher immunotherapy non-response in
 *    IGF2BP-H lung squamous and lung adenocarcinoma tumors (prediction, not treated patient data),
 *    and IGF2BP-H associates with shorter survival in kidney cancer and lung adenocarcinoma.
 */
import {
  COLOR, HALO, area, clamp, dots, easeOutBack, label, line, mean, mix, n1, normal, phase,
  phaseInOut, phaseOut, placeMotif, range, shuffle, type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_TCELL_ACT } from './motifs/common'
import { MOTIF_RRM_PROTEIN, MOTIF_SPINDLE } from './motifs/cells'

const MONO = 'font-family:var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)'

const DEFS =
  MOTIF_RRM_PROTEIN +
  MOTIF_SPINDLE +
  MOTIF_TCELL_ACT +
  `<linearGradient id="igf2bp-rail-fade" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `<stop offset="12%" stop-color="${COLOR.faint}" stop-opacity="0.85"/>` +
  `<stop offset="88%" stop-color="${COLOR.faint}" stop-opacity="0.85"/>` +
  `<stop offset="100%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `</linearGradient>` +
  `<radialGradient id="igf2bp-bind-glow" cx="50%" cy="50%" r="50%">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0.34"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0"/>` +
  `</radialGradient>` +
  `<linearGradient id="igf2bp-km-gap" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0.22"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0.04"/>` +
  `</linearGradient>` +
  `<clipPath id="igf2bp-clip-h"><circle cx="103" cy="84" r="50"/></clipPath>` +
  `<clipPath id="igf2bp-clip-l"><circle cx="377" cy="84" r="50"/></clipPath>`

type Point = [number, number]

/** Timeline in seconds (42.5s = 1.55x of original 27.4s). */
const MARK = 0.45
const BIND = 1.4
const STABILIZE = 2.9
const COPIES = 6.2
const REDUCE = 8.0
const DECAY = 8.8
const TUMORS = 13.8
const SPREAD = 15.6
const NAMED = 17.8
const TISSUE = 22.8
const CLINICAL = 32.8
const END = 42.5

const GENES = ['TOP2A', 'ANLN', 'TFRC']
const PER_GENE = 5

/** The six cancers with clear 3-way m6A stratification, in paper order. */
const CANCERS: Array<{
  name: Bilingual[]
  short: Bilingual
  divide: Point
  tcells: Point
  shorterSurvival: boolean
}> = [
  {
    name: [{ en: 'Kidney', ko: '신장암' }],
    short: { en: 'Kidney', ko: '신장암' },
    divide: [0.22, 0.07],
    tcells: [6, 15],
    shorterSurvival: true,
  },
  {
    name: [{ en: 'Head &', ko: '두경부암' }, { en: 'neck', ko: '' }],
    short: { en: 'Head/neck', ko: '두경부암' },
    divide: [0.20, 0.06],
    tcells: [5, 14],
    shorterSurvival: false,
  },
  {
    name: [{ en: 'Lung', ko: '폐' }, { en: 'squamous', ko: '편평상피암' }],
    short: { en: 'Lung sq.', ko: '폐 편평' },
    divide: [0.23, 0.08],
    tcells: [5, 14],
    shorterSurvival: false,
  },
  {
    name: [{ en: 'Lung', ko: '폐' }, { en: 'adeno', ko: '선암' }],
    short: { en: 'Lung adeno', ko: '폐 선암' },
    divide: [0.27, 0.05],
    tcells: [6, 16],
    shorterSurvival: true,
  },
  {
    name: [{ en: 'Pancreas', ko: '췌장암' }],
    short: { en: 'Pancreas', ko: '췌장암' },
    divide: [0.19, 0.06],
    tcells: [4, 12],
    shorterSurvival: false,
  },
  {
    name: [{ en: 'Uterus', ko: '자궁내막암' }],
    short: { en: 'Uterus', ko: '자궁내막암' },
    divide: [0.18, 0.10],
    tcells: [4, 4],
    shorterSurvival: false,
  },
]
const UTERUS = 5
const PER_CANCER = 24
const M6A_GENES = 25
const IGF2BPS = 3
const GROUPS = ['IGF2BP-H', 'IGF2BP-M', 'IGF2BP-L']
const GROUP_SUB: Bilingual[] = [
  { en: 'High', ko: '높음' },
  { en: 'Middle', ko: '중간' },
  { en: 'Low', ko: '낮음' },
]
const GROUP_COLOR = [COLOR.pink, COLOR.soft, COLOR.dim]

const COLUMN = { first: 138, pitch: 60, name: 268 }
const SPREAD_Y = { top: 80, bottom: 230 }
const BARS = { base: [197, 246], height: 30, width: 13 }

const VIEW = { r: 50, y: 84, x: [103, 377] }
const CELL = 7.4
const T_CELL = 4.1
const EDGE = 78
const STEP = 0.1
const DIVISION = 2.1
const TISSUES = [{ rate: 0.11, tcells: 2 }, { rate: 0.012, tcells: 11 }]

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

const circle = (x: number, y: number, r: number) =>
  `M${n1(x - r)} ${n1(y)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0z`

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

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

/** Synthetic tumors of one cancer: mean IGF2BP and cluster from all 25 m6A genes. */
function cancer(random: Random) {
  const rows = range(PER_CANCER).map((i) => {
    const level = 2.15 * (1 - (i % 3)) + 0.34 * normal(random)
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
  goal?: Point
  leaves: number
  from: number
  path: Point[]
  gone: boolean
  twin?: Particle
  split: number
}
interface Division { a: Particle; b: Particle; start: number; turn: number }

const apart = (steps: number) => 2 * CELL * phase((steps * STEP) / DIVISION, 0.3, 0.95)

/** Synthetic tissue section in which cells divide at the given rate and CD8+ T cells infiltrate. */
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
      const x = (k + (row % 2 ? 0.5 : 0)) * gap + 2.2 * normal(random)
      const y = row * gap * 0.87 + 2.2 * normal(random)
      if (Math.hypot(x, y) < EDGE - 4) add(x, y, 0)
    }
  const goals: Point[] = []
  while (goals.length < tcells) {
    const [angle, far] = [2 * Math.PI * random(), (VIEW.r - 8) * Math.sqrt(random())]
    const goal: Point = [far * Math.cos(angle), far * Math.sin(angle)]
    if (goals.every((g) => Math.hypot(g[0] - goal[0], g[1] - goal[1]) > 19)) goals.push(goal)
  }
  goals.forEach((goal, i) => {
    const angle = Math.atan2(goal[1], goal[0]) + 0.45 * normal(random)
    add(EDGE * Math.cos(angle), EDGE * Math.sin(angle), 0, { tcell: true, goal, leaves: 6 + (i / tcells) * 38 })
  })

  for (let step = 0; step < steps; step++) {
    const live = all.filter((p) => !p.gone)
    for (const p of live) {
      if (p.tcell) {
        if (step < p.leaves) continue
        const [dx, dy] = [p.goal![0] - p.x, p.goal![1] - p.y]
        const far = Math.hypot(dx, dy)
        const pace = Math.min(1, 2.8 / (far + 1e-6)) * (far < 2.8 ? 0.3 : 1)
        p.x += dx * pace
        p.y += dy * pace
      } else if (!p.twin && step - p.split > 32 && random() < rate * STEP) {
        const twin = add(p.x, p.y, step, { split: step })
        p.split = step
        p.twin = twin
        twin.twin = p
        divisions.push({ a: p, b: twin, start: step, turn: Math.PI * random() })
      }
    }
    const now = all.filter((p) => !p.gone)
    for (let round = 0; round < 3; round++) {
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
  const splitting = (at: number) =>
    divisions.flatMap(({ a, b, start, turn }) => {
      const [p, q] = [place(a, at), place(b, at)]
      return at >= start && (at - start) * STEP < DIVISION && p && q ? [{ a, b, p, q, turn }] : []
    })
  return { all, place, splitting }
}

function bars(random: Random) {
  return CANCERS.map(({ divide, tcells }) => ({
    divide: divide.map((share) => mean(range(40).map(() => range(100).filter(() => random() < share).length / 100))),
    tcells: tcells.map((count) => mean(range(40).map(() => Math.max(0, count + 0.32 * count * normal(random))))),
  }))
}

/** Expand normalized (t, s) points into exact step-function vertices in SVG coordinates. */
function kmStepVertices(pts: Point[], x0: number, x1: number, y0: number, y1: number): Point[] {
  const verts: Point[] = []
  pts.forEach(([t, s], i) => {
    const x = mix(x0, x1, t)
    const y = mix(y1, y0, s)
    if (i === 0) {
      verts.push([x, y])
    } else {
      const py = mix(y1, y0, pts[i - 1][1])
      verts.push([x, py])
      if (y !== py) verts.push([x, y])
    }
  })
  return verts
}

/** Stepped Kaplan-Meier curve path from exact step vertices. */
function kmStepPath(pts: Point[], x0: number, x1: number, y0: number, y1: number): string {
  return kmStepVertices(pts, x0, x1, y0, y1)
    .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${n1(x)} ${n1(y)}`)
    .join('')
}

/** Mathematically airtight closed polygon between upper (L) and lower (H) stepped KM curves. */
function kmBandPath(upper: Point[], lower: Point[], x0: number, x1: number, y0: number, y1: number): string {
  const topVerts = kmStepVertices(upper, x0, x1, y0, y1)
  const botVerts = kmStepVertices(lower, x0, x1, y0, y1).reverse()
  return (
    topVerts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${n1(x)} ${n1(y)}`).join('') +
    botVerts.map(([x, y]) => `L${n1(x)} ${n1(y)}`).join('') +
    'Z'
  )
}

/** Representative stepped survival trajectories illustrating the reported shorter IGF2BP-H survival. */
const KM_KIDNEY_L: Point[] = [[0, 1], [0.16, 0.94], [0.34, 0.88], [0.54, 0.82], [0.76, 0.77], [1, 0.72]]
const KM_KIDNEY_H: Point[] = [[0, 1], [0.14, 0.86], [0.30, 0.70], [0.48, 0.56], [0.70, 0.44], [1, 0.36]]
const KM_LUAD_L: Point[] = [[0, 1], [0.18, 0.92], [0.38, 0.84], [0.60, 0.76], [0.82, 0.70], [1, 0.66]]
const KM_LUAD_H: Point[] = [[0, 1], [0.15, 0.83], [0.32, 0.64], [0.52, 0.49], [0.74, 0.38], [1, 0.31]]

export function create(random: Random): Scene {
  const letters = range(13).map((i) => (i === 6 ? 'A' : 'AUGC'[Math.floor(4 * random())]))

  const copies = () =>
    [0, 1].map((reduced) =>
      range(GENES.length * PER_GENE).map(() => {
        const loses = reduced === 1 && random() < 0.88
        return { loses, off: 0.55 * random(), lost: -Math.log(1 - random()) / (loses ? 0.62 : 0.045), wave: random() }
      })
    )
  const decayWindow = TUMORS - 0.9 - DECAY
  const leftCount = (cells: Array<{ lost: number }>, gene: number) =>
    cells.slice(gene * PER_GENE, (gene + 1) * PER_GENE).filter((c) => c.lost > decayWindow).length
  let rna = copies()
  while (!range(GENES.length).every((g) => leftCount(rna[0], g) >= 4 && leftCount(rna[1], g) >= 1 && leftCount(rna[1], g) <= 2)) {
    rna = copies()
  }

  const tumors = CANCERS.map(() => {
    for (;;) {
      const set = cancer(random)
      if (range(3).every((g) => set.filter((t) => t.group === g).length >= 6)) {
        return set.map((t) => {
          const [angle, far] = [2 * Math.PI * random(), 19 * Math.sqrt(random())]
          return {
            ...t,
            x: 34 * (random() - 0.5),
            heap: [far * Math.cos(angle), far * Math.sin(angle)] as Point,
            late: random(),
          }
        })
      }
    }
  })
  const values = tumors.flat().map((t) => t.value)
  const [low, high] = [Math.min(...values), Math.max(...values)]
  const levelY = (value: number) => mix(SPREAD_Y.bottom, SPREAD_Y.top, (value - low) / (high - low))
  const groupY = GROUPS.map((_, g) => levelY(mean(tumors.flat().filter((t) => t.group === g).map((t) => t.value))))
  const colGroupMeans = tumors.map((set) =>
    range(3).map((g) => levelY(mean(set.filter((t) => t.group === g).map((t) => t.value))))
  )

  const steps = Math.round((CLINICAL - TISSUE) / STEP)
  const inView = ([x, y]: Point, margin: number) => Math.hypot(x, y) < VIEW.r - margin
  const tissues = TISSUES.map((kind, g) => {
    let made = tissue(kind, steps, random)
    for (let i = 0; i < 40; i++) {
      const seen = (at: number) =>
        made.splitting(at).filter(({ p, q }) => inView([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], 6)).length
      const last = seen(steps - 1)
      const before = range(Math.floor(steps / 6)).map((k) => seen(k * 6 + 5))
      if (g === 0 ? last >= 5 && last <= 11 && Math.min(...before) >= 2 : (last === 1 || last === 2) && Math.max(...before) <= 3) break
      made = tissue(kind, steps, random)
    }
    return made
  })

  let share = bars(random)
  while (Math.abs(share[UTERUS].tcells[0] - share[UTERUS].tcells[1]) > 0.35) share = bars(random)
  const most = [Math.max(...share.flatMap((s) => s.divide)), Math.max(...share.flatMap((s) => s.tcells))]

  const protein = (x: number, y: number, size: number) =>
    placeMotif('m-rrm-protein', x, y - 0.72 * size, size / 56, { color: COLOR.pink })

  const columnX = (i: number) => COLUMN.first + i * COLUMN.pitch

  const cancerNames = CANCERS.map(({ name }, i) =>
    name
      .map((text, k) =>
        label(columnX(i), COLUMN.name + 13 * k, text, {
          ...middle,
          color: COLOR.ink,
          role: 'meta',
          extra: 'style="font-size:10px;font-weight:500"',
        })
      )
      .join('')
  ).join('')

  /** Act 1: m6A writers/erasers/readers and IGF2BP1/2/3 binding m6A-marked RNA. */
  function strand(time: number): string {
    const first = 69
    const pitch = 28.5
    const y = 216
    const centerX = first + 6 * pitch
    const markIn = phaseOut(time, MARK, MARK + 0.55)
    const rawDown = clamp((time - BIND) / 1.15)
    const down = rawDown > 0 ? easeOutBack(rawDown, 0.85) : 0
    const bindIn = phaseOut(time, BIND, BIND + 0.35)
    const stabIn = phaseOut(time, STABILIZE, STABILIZE + 0.6)
    const py = mix(104, y - 66, down)

    const rolePill = (x: number, w: number, text: Bilingual, active: boolean) =>
      rbox(
        x,
        36,
        w,
        22,
        11,
        active ? COLOR.pink : COLOR.faint,
        `fill-opacity="${active ? '0.16' : '0.22'}" stroke="${active ? COLOR.pink : COLOR.dim}" stroke-opacity="${active ? '0.72' : '0.35'}" stroke-width="0.9"`
      ) +
      label(x + w / 2, 50.5, text, {
        ...middle,
        color: active ? COLOR.pink : COLOR.soft,
        extra: `style="font-size:9.8px;font-weight:${active ? 600 : 500}"`,
      })

    const readerActive = time >= BIND - 0.15
    const roleStrip =
      rolePill(14, 134, { en: 'Writers: add m6A', ko: '부착 단백질: m6A 추가' }, false) +
      line('M152 47H166M163 44.5L166 47L163 49.5', COLOR.dim, 0.95) +
      rolePill(170, 134, { en: 'Erasers: remove', ko: '제거 단백질: m6A 삭제' }, false) +
      line('M308 47H322M319 44.5L322 47L319 49.5', COLOR.dim, 0.95) +
      rolePill(326, 140, { en: 'Readers: IGF2BP1/2/3', ko: '인식 단백질: IGF2BP1/2/3' }, readerActive)

    const backbone =
      `M${first - 22} ${y}` +
      range(8)
        .map((i) => `q24 ${i % 2 ? 8 : -8} 48 0`)
        .join('')

    const bases = letters
      .map((l, i) => {
        const at = first + i * pitch
        const isA = i === 6
        return (
          line(`M${n1(at)} ${y - 4}v-8`, isA ? COLOR.ink : COLOR.dim, isA ? 2 : 1.5) +
          label(at, y - 16, l, {
            ...middle,
            color: isA ? COLOR.ink : COLOR.soft,
            extra: `style="${MONO};font-size:${isA ? '17.5px' : '15.5px'};font-weight:${isA ? 700 : 500}"`,
          })
        )
      })
      .join('')

    const m6aBadge = fade(
      markIn,
      line(`M${n1(centerX)} ${y - 34}v-10`, COLOR.ink, 2) +
        `<circle cx="${n1(centerX)}" cy="${y - 54}" r="11" fill="${COLOR.ink}"/>` +
        label(centerX, y - 50.8, 'm6A', {
          ...middle,
          color: COLOR.bg,
          extra: `style="${MONO};font-size:8.2px;font-weight:700"`,
        })
    )

    const markCallout = fade(
      phaseOut(time, MARK + 0.2, MARK + 0.65) * (1 - phaseOut(time, BIND + 0.05, BIND + 0.55)),
      line(`M${n1(centerX + 14)} ${y - 54}H${n1(centerX + 54)}`, COLOR.dim, 1, 'stroke-dasharray="2 2"') +
        label(centerX + 59, y - 50.5, { en: 'm6A chemical mark', ko: 'm6A 화학 표시' }, {
          color: COLOR.ink,
          extra: 'style="font-size:10.5px;font-weight:500"',
        })
    )

    const docked = phaseOut(time, BIND + 0.75, BIND + 1.25)
    const proteinMarkup = fade(
      bindIn,
      fade(docked, `<circle cx="${n1(centerX)}" cy="${n1(py - 20)}" r="46" fill="url(#igf2bp-bind-glow)"/>`) +
        protein(centerX, py, 36) +
        label(centerX, py - 19, 'IGF2BP1/2/3', {
          ...middle,
          color: COLOR.bg,
          extra: 'style="font-size:10.5px;font-weight:700;letter-spacing:-0.01em"',
        })
    )

    const sideCallouts = fade(
      stabIn,
      rbox(26, 102, 126, 40, 5, COLOR.faint, `fill-opacity="0.22" stroke="${COLOR.dim}" stroke-opacity="0.45" stroke-width="0.85"`) +
        label(89, 118, { en: 'Recognizes m6A', ko: 'm6A 표시 인식' }, { ...middle, color: COLOR.ink, extra: 'style="font-size:10.2px;font-weight:600"' }) +
        label(89, 133, { en: 'Attaches to RNA', ko: '표적 RNA에 결합' }, { ...middle, color: COLOR.soft, role: 'meta' }) +
        line(`M152 122H173`, COLOR.dim, 0.9, 'stroke-dasharray="2 2"') +
        rbox(328, 102, 126, 40, 5, COLOR.pink, `fill-opacity="0.11" stroke="${COLOR.pink}" stroke-opacity="0.52" stroke-width="0.9"`) +
        label(391, 118, { en: 'Stabilizes RNA', ko: 'RNA 안정성 유지' }, { ...middle, color: COLOR.pink, extra: 'style="font-size:10.2px;font-weight:600"' }) +
        label(391, 133, { en: 'Slows transcript loss', ko: '분해를 늦춰 유지' }, { ...middle, color: COLOR.soft, role: 'meta' }) +
        line(`M307 122H328`, COLOR.pink, 0.95, 'stroke-dasharray="2 2"') +
        line(`M168 ${y + 18}V${y + 23}H312V${y + 18}`, COLOR.pink, 1, 'opacity="0.72"') +
        label(240, y + 36, { en: 'Bound transcript protected', ko: '결합된 RNA 분해 억제' }, {
          ...middle,
          color: COLOR.pink,
          role: 'meta',
          extra: 'style="font-weight:500"',
        })
    )

    return (
      label(14, 21, { en: 'm6A RNA regulation', ko: 'm6A RNA 조절 기전' }, { color: COLOR.ink, role: 'head' }) +
      label(466, 21, { en: '25 regulator genes', ko: '조절 유전자 25개' }, { anchor: 'end', color: COLOR.soft, role: 'meta' }) +
      `<rect x="14" y="28" width="452" height="1" rx="0.5" fill="url(#igf2bp-rail-fade)"/>` +
      roleStrip +
      rbox(14, 68, 452, 198, 6, COLOR.faint, `fill-opacity="0.12" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      line(backbone, COLOR.soft, 3.2) +
      label(33, y + 4, "5'", { ...middle, color: COLOR.dim, extra: `style="${MONO};font-size:10px"` }) +
      label(447, y + 4, "3'", { ...middle, color: COLOR.dim, extra: `style="${MONO};font-size:10px"` }) +
      label(26, y + 36, 'mRNA', { color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
      bases +
      m6aBadge +
      markCallout +
      proteinMarkup +
      sideCallouts +
      label(14, 284, {
        en: 'Ryu et al. (2025): 25 m6A regulators profiled in 1,060 tumors across 10 cancers',
        ko: 'Ryu et al. (2025): 암 10종 종양 1,060개에서 m6A 조절 유전자 25개 분석',
      }, { role: 'meta', color: COLOR.dim })
    )
  }

  /** Act 2: Copies of TOP2A, ANLN, and TFRC RNAs in HepG2 cells with vs reduced IGF2BP. */
  function decay(time: number): string {
    const pitch = 32
    const rowY = [108, 164, 220]
    let whole = ''
    const marks: Point[] = []
    let out = ''

    const intactCounts: [number[], number[]] = [
      [0, 0, 0],
      [0, 0, 0],
    ]

    rna.forEach((cells, side) =>
      cells.forEach((c, i) => {
        const geneIdx = Math.floor(i / PER_GENE)
        const colIdx = i % PER_GENE
        const x = (side ? 308 : 44) + colIdx * pitch
        const y = rowY[geneIdx]
        const broken = phase(time, DECAY + c.lost, DECAY + c.lost + 0.65)
        const bound = c.loses ? 1 - phase(time, REDUCE + c.off, REDUCE + c.off + 0.5) : 1
        if (broken < 0.5) intactCounts[side][geneIdx]++
        const wave = (from: number, dy: number) => `M${n1(x + from)} ${n1(y + dy)}q3 -4.5 6 0`
        if (broken <= 0) {
          whole += `M${n1(x - 12)} ${y}q3 -5 6 0t6 0t6 0t6 0`
          marks.push([x, y - 8])
          whole += `M${n1(x)} ${y - 1}v-5.5`
        } else if (broken < 1) {
          const pieces = [-12, -6, 0, 6]
            .map((from, k) => wave(from + (k - 1.5) * 3.5 * broken, 8 * broken * (0.4 + ((k * 0.37 + c.wave) % 1))))
            .join('')
          out += fade(1 - broken, line(pieces, COLOR.soft, 2))
        }
        const held = bound * (1 - broken)
        if (held > 0) out += fade(held, protein(x, y - 8 - 10 * (1 - bound), 7.6))
      })
    )

    const reduced = phaseOut(time, REDUCE - 0.3, REDUCE + 0.15)
    const usual = 1 - reduced

    const leftCard =
      rbox(14, 38, 188, 222, 6, COLOR.faint, `fill-opacity="0.13" stroke="${COLOR.faint}" stroke-width="0.95"`) +
      label(108, 56, { en: 'With IGF2BP', ko: 'IGF2BP 유지 세포' }, { ...middle, color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
      label(108, 70, { en: 'm6A RNA stays protected', ko: 'm6A RNA 안정적 유지' }, { ...middle, color: COLOR.soft, role: 'meta' })

    const rightCard =
      rbox(
        278,
        38,
        188,
        222,
        6,
        reduced > 0.3 ? COLOR.pink : COLOR.faint,
        `fill-opacity="${mix(0.13, 0.06, reduced).toFixed(2)}" stroke="${reduced > 0.3 ? COLOR.pink : COLOR.faint}" stroke-opacity="${mix(1, 0.52, reduced).toFixed(2)}" stroke-width="0.95"`
      ) +
      fade(
        usual,
        label(372, 56, { en: 'With IGF2BP', ko: 'IGF2BP 유지 세포' }, { ...middle, color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
          label(372, 70, { en: 'Before knockdown', ko: '감소 처리 전' }, { ...middle, color: COLOR.soft, role: 'meta' })
      ) +
      fade(
        reduced,
        label(372, 56, { en: 'IGF2BP reduced', ko: 'IGF2BP 감소 세포' }, { ...middle, color: COLOR.pink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
          label(372, 70, { en: 'Unbound RNA lost faster', ko: '결합 해제 후 빠르게 감소' }, { ...middle, color: COLOR.soft, role: 'meta' })
      )

    let geneColumn =
      label(240, 56, { en: 'Targets', ko: '표적 RNA' }, { ...middle, color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
      label(240, 69, { en: 'Cell division', ko: '세포 분열' }, { ...middle, color: COLOR.dim, role: 'meta' })

    let meters = ''
    GENES.forEach((g, idx) => {
      const y = rowY[idx]
      geneColumn +=
        rbox(208, y - 10, 64, 22, 5, COLOR.faint, `fill-opacity="0.28" stroke="${COLOR.dim}" stroke-opacity="0.45" stroke-width="0.85"`) +
        label(240, y + 4.5, g, { ...middle, color: COLOR.ink, extra: `style="${MONO};font-size:10.8px;font-weight:700"` })

      // Live retention micro-bars & counts under each gene row
      const barY = y + 16
      const barW = 132
      const c0 = intactCounts[0][idx]
      const c1 = intactCounts[1][idx]
      meters +=
        rbox(24, barY, barW, 4.5, 2, COLOR.faint, 'fill-opacity="0.45"') +
        rbox(24, barY, Math.max(2, (c0 / PER_GENE) * barW), 4.5, 2, COLOR.ink, 'fill-opacity="0.72"') +
        label(192, barY + 5, `${c0}/${PER_GENE}`, { anchor: 'end', color: COLOR.soft, extra: `style="${MONO};font-size:9px;font-weight:600"` }) +
        rbox(288, barY, barW, 4.5, 2, COLOR.faint, 'fill-opacity="0.45"') +
        rbox(288, barY, Math.max(2, (c1 / PER_GENE) * barW), 4.5, 2, reduced > 0.3 ? COLOR.pink : COLOR.ink, 'fill-opacity="0.82"') +
        label(456, barY + 5, `${c1}/${PER_GENE}`, { anchor: 'end', color: reduced > 0.3 ? COLOR.pink : COLOR.soft, extra: `style="${MONO};font-size:9px;font-weight:600"` })
    })

    return (
      label(14, 21, { en: 'Target RNA stabilization (HepG2)', ko: '간암 세포(HepG2) 표적 RNA 안정화' }, { color: COLOR.ink, role: 'head' }) +
      label(466, 21, { en: 'Public HepG2 data', ko: '공개 세포 실험 자료' }, { anchor: 'end', color: COLOR.soft, role: 'meta' }) +
      `<rect x="14" y="28" width="452" height="1" rx="0.5" fill="url(#igf2bp-rail-fade)"/>` +
      leftCard +
      rightCard +
      line(whole, COLOR.soft, 2) +
      dots(marks, 2.5, COLOR.ink) +
      out +
      geneColumn +
      meters +
      label(14, 282, {
        en: 'IGF2BP binds m6A-marked TOP2A, ANLN, and TFRC RNAs; loss lowers all three',
        ko: 'IGF2BP 감소 시 m6A가 붙은 세 세포 분열 RNA의 양이 함께 줄어듦',
      }, { role: 'meta', color: COLOR.dim })
    )
  }

  /** Act 3: 1,060 patients across 10 cancers -> 6 cancers split into 3 IGF2BP subgroups. */
  function groups(time: number): string {
    const colored = phaseOut(time, NAMED, NAMED + 0.65)
    const axis = phaseOut(time, SPREAD, SPREAD + 0.6)
    const places = GROUPS.map((): Point[] => [])
    tumors.forEach((set, i) => {
      for (const t of set) {
        const s = phaseInOut(time, SPREAD + 0.45 * t.late, SPREAD + 0.45 * t.late + 1.05)
        places[t.group].push([
          columnX(i) + mix(t.heap[0], t.x, s),
          mix(156 + t.heap[1], levelY(t.value), s),
        ])
      }
    })

    // 10-cancer cohort filter banner showing 6 of 10 cancers splitting into 3 clear groups
    const tenCapsules = range(10)
      .map((i) =>
        rbox(
          24 + i * 11,
          42,
          8,
          8,
          2,
          i < 6 ? COLOR.pink : COLOR.dim,
          `fill-opacity="${i < 6 ? '0.88' : '0.42'}"`
        )
      )
      .join('')

    const banner =
      rbox(14, 34, 452, 24, 5, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.85"`) +
      tenCapsules +
      label(144, 49.5, {
        en: '6 of 10 cancers divide into 3 clear groups (k-means, k = 3)',
        ko: '암 10종 중 6종에서 종양이 세 그룹으로 뚜렷하게 나뉨',
      }, { color: COLOR.ink, role: 'meta', extra: 'style="font-weight:500"' })

    // Subtle column lanes inside main scatter card
    const lanes = range(5)
      .map((i) => line(`M${columnX(i) + COLUMN.pitch / 2} 70V246`, COLOR.faint, 0.75, 'opacity="0.45"'))
      .join('')

    // Group mean horizontal markers per column once named
    const meanTicks = fade(
      colored * 0.75,
      colGroupMeans
        .map((ys, i) =>
          ys
            .map((y, g) =>
              line(`M${columnX(i) - 18} ${n1(y)}H${columnX(i) + 18}`, GROUP_COLOR[g], g === 0 ? 1.5 : 1.1, 'opacity="0.7"')
            )
            .join('')
        )
        .join('')
    )

    // Left panel: axis before NAMED -> IGF2BP-H/M/L group pills + top driver card after NAMED
    const leftAxis = fade(
      axis * (1 - colored),
      line(`M26 ${SPREAD_Y.bottom - 4}V${SPREAD_Y.top + 4}m-3.5 6l3.5 -6l3.5 6`, COLOR.dim, 1.2) +
        label(36, SPREAD_Y.top + 14, { en: 'Higher', ko: 'IGF2BP' }, { color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
        label(36, SPREAD_Y.top + 27, { en: 'IGF2BP', ko: '높은 종양' }, { color: COLOR.soft, role: 'meta' }) +
        label(36, SPREAD_Y.bottom - 4, { en: 'Lower', ko: '낮음' }, { color: COLOR.dim, role: 'meta' })
    )

    const leftGroups = fade(
      colored,
      GROUPS.map((name, g) => {
        const gy = groupY[g]
        const isH = g === 0
        return (
          rbox(
            14,
            gy - 13,
            84,
            26,
            5,
            isH ? COLOR.pink : COLOR.faint,
            `fill-opacity="${isH ? '0.16' : '0.20'}" stroke="${isH ? COLOR.pink : COLOR.dim}" stroke-opacity="${isH ? '0.68' : '0.35'}" stroke-width="0.85"`
          ) +
          label(22, gy - 1, name, {
            color: isH ? COLOR.pink : COLOR.ink,
            extra: 'style="font-size:10px;font-weight:700"',
          }) +
          label(22, gy + 9.5, GROUP_SUB[g], { color: COLOR.soft, extra: 'style="font-size:8.8px"' })
        )
      }).join('') +
        label(16, 238, { en: 'Top drivers:', ko: '핵심 차이 유전자:' }, { color: COLOR.dim, extra: 'style="font-size:8.8px"' }) +
        label(16, 249, 'IGF2BP1/2/3', { color: COLOR.pink, extra: `style="${MONO};font-size:9.2px;font-weight:700"` })
    )

    return (
      label(14, 21, { en: 'Pan-cancer m6A subgroups', ko: '다중 암종 m6A 하위 그룹' }, { color: COLOR.ink, role: 'head' }) +
      label(466, 21, { en: '1,060 patients, 25 m6A genes', ko: '환자 1,060명, m6A 유전자 25개' }, { anchor: 'end', color: COLOR.soft, role: 'meta' }) +
      `<rect x="14" y="28" width="452" height="1" rx="0.5" fill="url(#igf2bp-rail-fade)"/>` +
      banner +
      rbox(106, 64, 360, 188, 6, COLOR.faint, `fill-opacity="0.11" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      lanes +
      meanTicks +
      places
        .map((p, g) => fade(1 - colored, dots(p, 2.9, COLOR.soft)) + fade(colored, dots(p, 2.9, GROUP_COLOR[g])))
        .join('') +
      leftAxis +
      leftGroups
    )
  }

  /** A cell in division: shared outline, mitotic spindle motif, and separating chromosomes. */
  function dividing(p: Point, q: Point, turn: number, fill: string, opacity: number): string {
    const both = circle(p[0], p[1], CELL - 0.5) + circle(q[0], q[1], CELL - 0.5)
    const [ux, uy] = [-Math.sin(turn) * 3.4, Math.cos(turn) * 3.4]
    const plate = ([x, y]: Point, way: number) => {
      const [cx, cy] = [x + way * 1.4 * Math.cos(turn), y + way * 1.4 * Math.sin(turn)]
      return `M${n1(cx - ux)} ${n1(cy - uy)}L${n1(cx + ux)} ${n1(cy + uy)}`
    }
    const mx = (p[0] + q[0]) / 2
    const my = (p[1] + q[1]) / 2
    const deg = (turn * 180) / Math.PI
    return (
      line(both, COLOR.ink, 2.2) +
      area(both, COLOR.bg) +
      area(both, fill, `fill-opacity="${opacity}"`) +
      placeMotif('m-spindle', mx, my, 0.12, { rotate: deg, opacity: 0.78 }) +
      line(plate(p, -1) + plate(q, 1), COLOR.ink, 2.1)
    )
  }

  const tcell = (points: Point[], scale = 0.032) =>
    points.map(([x, y]) => placeMotif('m-tcell-act', x, y, scale, { color: COLOR.ink })).join('')

  /** Circular tissue window with SVG clipPath for clean dark & white ground framing. */
  function view(g: number, time: number): string {
    const { all, place, splitting } = tissues[g]
    const at = clamp((time - TISSUE) / STEP, 0, steps - 1)
    const [cx, cy] = [VIEW.x[g], VIEW.y]
    const move = ([x, y]: Point): Point => [cx + x, cy + y]
    const [fill, opacity] = g === 0 ? [COLOR.pink, 0.34] : [COLOR.faint, 0.58]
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
        plain += circle(x, y, CELL - 0.5)
        nuclei.push([x, y])
      }
    }
    const clipId = g === 0 ? 'igf2bp-clip-h' : 'igf2bp-clip-l'
    const cardX = g === 0 ? 14 : 288
    const isH = g === 0
    return (
      rbox(
        cardX,
        8,
        178,
        136,
        6,
        isH ? COLOR.pink : COLOR.faint,
        `fill-opacity="${isH ? '0.06' : '0.12'}" stroke="${isH ? COLOR.pink : COLOR.faint}" stroke-opacity="${isH ? '0.45' : '0.95'}" stroke-width="0.95"`
      ) +
      `<circle cx="${cx}" cy="${cy}" r="${VIEW.r}" fill="${COLOR.bg}" fill-opacity="0.65"/>` +
      `<g clip-path="url(#${clipId})">` +
      area(plain, fill, `fill-opacity="${opacity}"`) +
      line(plain, isH ? COLOR.pink : COLOR.dim, 0.9, `opacity="${isH ? '0.75' : '0.86'}"`) +
      dots(nuclei, 2.2, isH ? COLOR.pink : COLOR.dim, 'opacity="0.82"') +
      active
        .filter(({ p, q }) => inView(p, -CELL) || inView(q, -CELL))
        .map(({ p, q, turn }) => dividing(move(p), move(q), turn, fill, opacity))
        .join('') +
      tcell(immune) +
      `</g>` +
      line(circle(cx, cy, VIEW.r), isH ? COLOR.pink : COLOR.soft, 1.35, `opacity="${isH ? '0.78' : '0.72'}"`) +
      label(cx, 23, isH ? { en: 'IGF2BP-H (high)', ko: 'IGF2BP-H (높음)' } : { en: 'IGF2BP-L (low)', ko: 'IGF2BP-L (낮음)' }, {
        ...middle,
        color: isH ? COLOR.pink : COLOR.ink,
        extra: `style="font-size:11.5px;font-weight:700" ${HALO}`,
      }) +
      label(cardX + 8, 138, isH ? { en: 'Division ↑', ko: '분열 ↑' } : { en: 'Division ↓', ko: '분열 ↓' }, {
        color: isH ? COLOR.pink : COLOR.soft,
        extra: 'style="font-size:9px;font-weight:600"',
      }) +
      label(cardX + 170, 138, isH ? { en: 'T cells ↓', ko: 'T세포 ↓' } : { en: 'T cells ↑', ko: 'T세포 ↑' }, {
        anchor: 'end',
        color: isH ? COLOR.soft : COLOR.ink,
        extra: 'style="font-size:9px;font-weight:600"',
      })
    )
  }

  function legend(): string {
    return (
      rbox(198, 8, 84, 136, 6, COLOR.faint, `fill-opacity="0.12" stroke="${COLOR.faint}" stroke-width="0.85"`) +
      dividing([234, 34], [246, 34], 0, COLOR.faint, 0.6) +
      label(240, 55, { en: 'Dividing', ko: '분열하는' }, { ...middle, color: COLOR.ink, extra: 'style="font-size:9.8px;font-weight:600"' }) +
      label(240, 67, { en: 'tumor cell', ko: '종양 세포' }, { ...middle, color: COLOR.soft, extra: 'style="font-size:9px"' }) +
      line('M210 77H270', COLOR.faint, 0.85) +
      tcell([[240, 97]], 0.042) +
      label(240, 118, { en: 'CD8+ T cell', ko: 'CD8+ T세포' }, { ...middle, color: COLOR.ink, extra: 'style="font-size:9.8px;font-weight:600"' }) +
      label(240, 130, { en: 'kills cancer', ko: '암세포 공격' }, { ...middle, color: COLOR.soft, extra: 'style="font-size:9px"' })
    )
  }

  function chart(time: number): string {
    const rows: Array<{ title: Bilingual; sub: Bilingual; subColor: string }> = [
      { title: { en: 'Cell division', ko: '세포 분열' }, sub: { en: 'All 6 higher', ko: '6종 모두 높음' }, subColor: COLOR.pink },
      { title: { en: 'CD8+ T cells', ko: 'CD8+ T세포' }, sub: { en: '5 of 6 lower', ko: '5종에서 낮음' }, subColor: COLOR.soft },
    ]
    const grown = rows.map((_, r) => phaseOut(time, TISSUE + 1.6 + 3.0 * r, TISSUE + 3.4 + 3.0 * r))
    const uterusNote = phaseOut(time, TISSUE + 6.4, TISSUE + 7.1)

    const body = rows
      .map(({ title, sub, subColor }, r) => {
        const y = BARS.base[r]
        const labelIn = phaseOut(time, TISSUE + 1.2 + 3.0 * r, TISSUE + 1.7 + 3.0 * r)
        let rowBars = ''
        if (grown[r] > 0) {
          share.forEach((s, i) => {
            const h0 = Math.max(1.5, (grown[r] * BARS.height * (r ? s.tcells : s.divide)[0]) / most[r])
            const h1 = Math.max(1.5, (grown[r] * BARS.height * (r ? s.tcells : s.divide)[1]) / most[r])
            rowBars +=
              rbox(columnX(i) - 1.5 - BARS.width, y - h0, BARS.width, h0, 1.8, COLOR.pink) +
              rbox(columnX(i) + 1.5, y - h1, BARS.width, h1, 1.8, COLOR.soft)
          })
        }
        return (
          fade(
            labelIn,
            label(22, y - 16, title, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
              label(22, y - 4, sub, { color: subColor, extra: 'style="font-size:9px"' }) +
              line(`M110 ${y}H${columnX(5) + 22}`, COLOR.dim, 0.9, 'opacity="0.7"')
          ) + rowBars
        )
      })
      .join('')

    const uterusEqual = fade(
      uterusNote,
      rbox(columnX(UTERUS) - 18, 214, 36, 15, 7.5, COLOR.faint, `fill-opacity="0.35" stroke="${COLOR.dim}" stroke-opacity="0.55" stroke-width="0.8"`) +
        label(columnX(UTERUS), 224.5, { en: 'Similar', ko: '비슷함' }, { ...middle, color: COLOR.ink, extra: 'style="font-size:8.4px;font-weight:600"' })
    )

    const hlLegend = fade(
      phaseOut(time, TISSUE + 1.2, TISSUE + 1.7),
      rbox(16, 260, 8, 8, 2, COLOR.pink) +
        label(28, 267.5, 'IGF2BP-H', { color: COLOR.pink, extra: 'style="font-size:9.2px;font-weight:600"' }) +
        rbox(16, 273, 8, 8, 2, COLOR.soft) +
        label(28, 280.5, 'IGF2BP-L', { color: COLOR.soft, extra: 'style="font-size:9.2px;font-weight:600"' })
    )

    return (
      rbox(14, 150, 452, 104, 6, COLOR.faint, `fill-opacity="0.11" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      body +
      uterusEqual +
      hlLegend
    )
  }

  /** Act 5: Predicted immunotherapy resistance in lung cancers & survival across six cancers. */
  function clinical(time: number): string {
    const shown = phaseInOut(time, CLINICAL - 0.2, CLINICAL + 0.4)
    if (shown <= 0) return ''

    const immunoIn = phaseOut(time, CLINICAL + 0.5, CLINICAL + 2.6)
    const kmIn = phaseOut(time, CLINICAL + 2.2, CLINICAL + 5.4)
    const kmGapIn = phaseOut(time, CLINICAL + 4.3, CLINICAL + 5.6)
    const matrixIn = phaseOut(time, CLINICAL + 5.5, CLINICAL + 7.1)

    // Left card: computational immunotherapy response prediction in 2 lung cancers
    const trackX = 42
    const trackW = 166
    const stackedBar = (y: number, tag: string, nonRespShare: number, accent: string, progress: number) => {
      const nonW = Math.max(2, trackW * nonRespShare * progress)
      const respW = Math.max(0, trackW * progress - nonW - 2)
      return (
        label(24, y + 9.5, tag, { color: accent, extra: `style="${MONO};font-size:10px;font-weight:700"` }) +
        rbox(trackX, y, trackW, 12, 3, COLOR.faint, 'fill-opacity="0.24"') +
        (progress > 0.01 ? rbox(trackX, y, nonW, 12, 3, accent, 'fill-opacity="0.88"') : '') +
        (respW > 2 ? rbox(trackX + nonW + 2, y, respW, 12, 2.5, COLOR.faint, 'fill-opacity="0.72"') : '')
      )
    }

    const leftPanel =
      rbox(14, 36, 206, 228, 6, COLOR.faint, `fill-opacity="0.13" stroke="${COLOR.faint}" stroke-width="0.95"`) +
      label(24, 54, { en: 'Immunotherapy response', ko: '면역치료 반응 예측' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
      rbox(24, 61, 186, 17, 8.5, COLOR.faint, 'fill-opacity="0.32"') +
      label(117, 72.5, { en: 'Predicted in 2 lung cancers', ko: '폐암 2종 컴퓨터 예측 모델' }, { ...middle, color: COLOR.soft, extra: 'style="font-size:9.2px;font-weight:500"' }) +
      label(24, 96, { en: 'Lung squamous', ko: '폐 편평상피암' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
      stackedBar(103, 'H', 0.72, COLOR.pink, immunoIn) +
      stackedBar(120, 'L', 0.40, COLOR.soft, immunoIn) +
      fade(
        phaseOut(time, CLINICAL + 1.8, CLINICAL + 2.6),
        label(42, 145, { en: 'More H predicted non-responders', ko: 'H 그룹에 비반응 예측 종양 더 많음' }, { color: COLOR.pink, extra: 'style="font-size:9px;font-weight:500"' })
      ) +
      line('M24 155H210', COLOR.faint, 0.85) +
      label(24, 171, { en: 'Lung adeno', ko: '폐 선암' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
      stackedBar(178, 'H', 0.76, COLOR.pink, immunoIn) +
      stackedBar(195, 'L', 0.38, COLOR.soft, immunoIn) +
      rbox(24, 219, 8, 8, 2, COLOR.pink, 'fill-opacity="0.88"') +
      label(35, 226.5, { en: 'Non-responder', ko: '비반응 예측' }, { color: COLOR.ink, extra: 'style="font-size:9px"' }) +
      rbox(122, 219, 8, 8, 2, COLOR.faint, `fill-opacity="0.85" stroke="${COLOR.dim}" stroke-opacity="0.55" stroke-width="0.7"`) +
      label(133, 226.5, { en: 'Responder', ko: '반응 예측' }, { color: COLOR.soft, extra: 'style="font-size:9px"' }) +
      label(24, 244, { en: 'Computational prediction, not', ko: '컴퓨터 프로그램 예측 결과이며' }, { color: COLOR.dim, extra: 'style="font-size:8.8px"' }) +
      label(24, 255, { en: 'treated patient outcomes', ko: '실제 환자 치료 결과가 아님' }, { color: COLOR.dim, extra: 'style="font-size:8.8px"' })

    // Right card: Kaplan-Meier schematic survival curves (Kidney + Lung adeno) + 6-cancer overview
    const kmPlot = (bx: number, title: Bilingual, curveL: Point[], curveH: Point[]) => {
      const [x0, x1, y0, y1] = [bx + 15, bx + 98, 96, 141]
      const pathL = kmStepPath(curveL, x0, x1, y0, y1)
      const pathH = kmStepPath(curveH, x0, x1, y0, y1)
      const band = kmBandPath(curveL, curveH, x0, x1, y0, y1)
      const dashOff = n1(100 * (1 - kmIn))
      const endLY = mix(y1, y0, curveL[curveL.length - 1][1])
      const endHY = mix(y1, y0, curveH[curveH.length - 1][1])
      return (
        rbox(bx, 76, 107, 80, 5, COLOR.bg, `fill-opacity="0.45" stroke="${COLOR.faint}" stroke-width="0.85"`) +
        label(bx + 8, 89, title, { color: COLOR.ink, extra: 'style="font-size:9.8px;font-weight:600"' }) +
        line(`M${x0} ${y0}V${y1}H${x1}`, COLOR.dim, 0.85, 'opacity="0.75"') +
        label(x0 - 3, y0 + 3, '1', { anchor: 'end', color: COLOR.dim, extra: `style="${MONO};font-size:7.6px"` }) +
        label(x0 - 3, y1 + 1, '0', { anchor: 'end', color: COLOR.dim, extra: `style="${MONO};font-size:7.6px"` }) +
        fade(kmGapIn, area(band, 'url(#igf2bp-km-gap)')) +
        (kmIn > 0
          ? `<path d="${pathL}" pathLength="100" fill="none" stroke="${COLOR.soft}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="100" stroke-dashoffset="${dashOff}"/>` +
            `<path d="${pathH}" pathLength="100" fill="none" stroke="${COLOR.pink}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="100" stroke-dashoffset="${dashOff}"/>`
          : '') +
        fade(
          kmGapIn,
          label(x1 - 2, endLY - 4, 'L', { anchor: 'end', color: COLOR.soft, extra: `style="${MONO};font-size:8.5px;font-weight:700"` }) +
            label(x1 - 2, endHY + 10, 'H', { anchor: 'end', color: COLOR.pink, extra: `style="${MONO};font-size:8.5px;font-weight:700"` })
        ) +
        label((x0 + x1) / 2, 151.5, { en: 'Follow-up', ko: '추적 기간' }, { ...middle, color: COLOR.dim, extra: 'style="font-size:8.4px"' })
      )
    }

    const summaryOrder = [0, 3, 1, 2, 4, 5] // Shorter-survival cancers first on row 1, others on rows 2–3
    const matrixPills = summaryOrder
      .map((ci, k) => {
        const c = CANCERS[ci]
        const col = k % 2
        const row = Math.floor(k / 2)
        const px = col === 0 ? 238 : 351
        const py = 184 + row * 23
        const itemIn = phaseOut(time, CLINICAL + 5.4 + k * 0.16, CLINICAL + 6.0 + k * 0.16)
        return fade(
          itemIn * matrixIn,
          rbox(
            px,
            py,
            107,
            19,
            4.5,
            c.shorterSurvival ? COLOR.pink : COLOR.faint,
            `fill-opacity="${c.shorterSurvival ? '0.14' : '0.20'}" stroke="${c.shorterSurvival ? COLOR.pink : COLOR.dim}" stroke-opacity="${c.shorterSurvival ? '0.55' : '0.28'}" stroke-width="0.8"`
          ) +
            `<circle cx="${px + 7}" cy="${py + 9.5}" r="2.1" fill="${c.shorterSurvival ? COLOR.pink : COLOR.dim}"/>` +
            label(px + 12.5, py + 12.6, c.short, { color: c.shorterSurvival ? COLOR.ink : COLOR.soft, extra: 'style="font-size:8.8px;font-weight:500"' }) +
            label(px + 102, py + 12.6, c.shorterSurvival ? 'H < L' : { en: 'No diff.', ko: '차이 없음' }, {
              anchor: 'end',
              color: c.shorterSurvival ? COLOR.pink : COLOR.dim,
              extra: `style="${c.shorterSurvival ? `${MONO};font-weight:700;` : ''}font-size:8.2px"`,
            })
        )
      })
      .join('')

    const rightPanel =
      rbox(230, 36, 236, 228, 6, COLOR.faint, `fill-opacity="0.13" stroke="${COLOR.faint}" stroke-width="0.95"`) +
      label(238, 54, { en: 'Patient survival (H vs L)', ko: '환자 생존 기간 비교 (H vs L)' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
      label(238, 67, { en: 'Shorter survival in 2 of 6 cancers', ko: '6종 중 2종에서 H 그룹 생존 짧음' }, { color: COLOR.pink, role: 'meta' }) +
      kmPlot(238, { en: 'Kidney', ko: '신장암' }, KM_KIDNEY_L, KM_KIDNEY_H) +
      kmPlot(351, { en: 'Lung adeno', ko: '폐 선암' }, KM_LUAD_L, KM_LUAD_H) +
      fade(
        matrixIn,
        label(238, 176, { en: 'Survival summary across 6 cancers', ko: '6종 암 전체 생존 비교 요약' }, { color: COLOR.soft, extra: 'style="font-size:9.3px;font-weight:500"' })
      ) +
      matrixPills

    return fade(
      shown,
      label(14, 21, { en: 'Clinical implications of IGF2BP-H', ko: 'IGF2BP-H 그룹의 임상적 특징' }, { color: COLOR.ink, role: 'head' }) +
        label(466, 21, 'Ryu et al. (2025)', { anchor: 'end', color: COLOR.soft, role: 'meta' }) +
        `<rect x="14" y="28" width="452" height="1" rx="0.5" fill="url(#igf2bp-rail-fade)"/>` +
        leftPanel +
        rightPanel +
        label(14, 282, {
          en: 'Public tumor data (n = 1,060); multi-cancer experiments needed to confirm function',
          ko: '공개 종양 자료 분석(1,060명), 기능 확증을 위한 여러 암종의 후속 실험 필요',
        }, { role: 'meta', color: COLOR.dim })
    )
  }

  return {
    seconds: END,
    defs: DEFS,
    draw(time, includeDefs = true) {
      const act1Out = phaseInOut(time, COPIES - 0.4, COPIES + 0.15)
      const act2In = phaseInOut(time, COPIES - 0.2, COPIES + 0.35)
      const act2Out = phaseInOut(time, TUMORS - 0.4, TUMORS + 0.15)
      const act3In = phaseInOut(time, TUMORS - 0.2, TUMORS + 0.35)
      const toTissue = phaseInOut(time, TISSUE - 0.4, TISSUE + 0.15)
      const toClinical = phaseInOut(time, CLINICAL - 0.4, CLINICAL + 0.15)

      let out = includeDefs ? `<defs>${DEFS}</defs>` : ''
      if (act1Out < 1) out += fade(1 - act1Out, strand(time))
      if (time >= COPIES - 0.25 && act2Out < 1) out += fade(act2In * (1 - act2Out), decay(time))
      if (time >= TUMORS - 0.25 && toTissue < 1) out += fade(act3In * (1 - toTissue), groups(time))
      if (toTissue > 0 && toClinical < 1) {
        out += fade(toTissue * (1 - toClinical), view(0, time) + view(1, time) + legend() + chart(time))
      }
      if (time >= TUMORS - 0.25 && toClinical < 1) {
        out += fade(act3In * (1 - toClinical), cancerNames)
      }
      if (time >= CLINICAL - 0.25) out += clinical(time)
      return out
    },
    caption(time) {
      if (time < BIND) return { en: 'An m6A mark attaches to RNA; 25 genes regulate this mark', ko: 'RNA에 붙는 m6A 표시와 이를 조절하는 유전자 25개' }
      if (time < COPIES) return { en: 'IGF2BP1/2/3 bind the m6A mark and stabilize target RNA', ko: 'IGF2BP 단백질이 m6A가 붙은 RNA에 결합해 안정화' }
      if (time < REDUCE + 0.6) return { en: 'In HepG2 cells, IGF2BP binds m6A RNA of TOP2A, ANLN, TFRC', ko: '간암 세포에서 TOP2A, ANLN, TFRC RNA에 붙는 IGF2BP' }
      if (time < TUMORS) return { en: 'Reducing IGF2BP lowers all three cell-division RNAs', ko: 'IGF2BP를 줄이면 세 세포 분열 RNA의 양도 함께 감소' }
      if (time < NAMED) return { en: '1,060 tumors across 10 cancers: 6 split into three groups', ko: '암 10종 1,060명 분석: 6종에서 종양이 세 그룹으로 구분' }
      if (time < TISSUE) return { en: 'IGF2BP1/2/3 differ most, defining H, M, and L subgroups', ko: 'IGF2BP1, 2, 3 차이가 가장 커 H, M, L 그룹으로 명명' }
      if (time < TISSUE + 4.4) return { en: 'IGF2BP-H shows faster cell division across all six cancers', ko: 'IGF2BP-H 그룹은 6종 암 모두에서 세포 분열이 활발' }
      if (time < CLINICAL) return { en: 'Fewer CD8+ T cells in five cancers, but not uterine cancer', ko: '자궁내막암을 제외한 5종 암에서 CD8+ T세포가 적음' }
      if (time < CLINICAL + 3.0) return { en: 'Lung cancers: IGF2BP-H predicted to resist immunotherapy', ko: '폐암 2종에서 IGF2BP-H는 면역치료 비반응으로 예측' }
      if (time < CLINICAL + 6.2) return { en: 'Shorter survival in IGF2BP-H kidney and lung adeno cancers', ko: '신장암과 폐 선암에서는 IGF2BP-H의 생존 기간이 짧음' }
      return { en: 'Public-data links across cancers; experiments still needed', ko: '공개 자료에서 찾은 암종 공통 패턴, 실험 검증이 필요' }
    },
  }
}
