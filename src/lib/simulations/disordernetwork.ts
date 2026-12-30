/**
 * Candidate genes for four conditions in one protein network, after Cristino et al. (2014),
 * Molecular Psychiatry (doi:10.1038/mp.2013.16).
 *
 * 1. Four psychiatric and neurodevelopmental diagnoses have separate candidate gene lists:
 *    700 unique genes total (ASD 361, ADHD 158, SZ 218, XLID 93). Of these, 125 appear on more
 *    than one list, concentrated mainly between ASD and XLID. Public PPI databases cover 534
 *    candidate genes and link each list's proteins to direct interacting partners.
 * 2. Overlapping proteins are the same protein across diagnoses. Laid over each other, the four
 *    disorder networks merge into one unified network of 3,946 proteins.
 * 3. Compared with the same number of proteins drawn at random from the database, candidate
 *    proteins have far more direct links and form a much larger connected core (Table 1).
 * 4. Modularity-based community detection finds 30 tightly linked protein modules. A central
 *    synaptic transmission module connects to 12 other modules and carries similar shares of all
 *    four lists, whereas 9 of the 13 largest modules are unevenly mixed (Fig. 2: modules M2, M1,
 *    M11, M13, and M5 shown as representative examples).
 * 5. Validation with genes from six independent studies matches each set best to its target
 *    diagnosis (6/6), while two of the six also match more than one condition. Proximity does
 *    not prove shared causation or individual risk; the network serves as a framework for
 *    prioritizing candidate genes to study next.
 *
 * 5 of the 30 modules are plotted explicitly; synthetic links illustrate network topology.
 */
import {
  COLOR, HALO, box, clamp, dots, label, line, mix, n1, phaseInOut, phaseOut, range, shuffle,
  type Bilingual, type Random, type Scene,
} from './core'

type Spot = [number, number]
type Link = [number, number]

/** `lists` holds the disorder indices linked to a protein's gene; partner proteins have none. */
interface Protein {
  lists: number[]
  group: number
}

const DEFS =
  `<radialGradient id="disordernetwork-hub-glow" cx="50%" cy="50%" r="50%">` +
  `<stop offset="0%" stop-color="${COLOR.pink}" stop-opacity="0.22"/>` +
  `<stop offset="68%" stop-color="${COLOR.pink}" stop-opacity="0.06"/>` +
  `<stop offset="100%" stop-color="${COLOR.pink}" stop-opacity="0"/>` +
  `</radialGradient>` +
  `<linearGradient id="disordernetwork-rail" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `<stop offset="12%" stop-color="${COLOR.faint}" stop-opacity="0.9"/>` +
  `<stop offset="88%" stop-color="${COLOR.faint}" stop-opacity="0.9"/>` +
  `<stop offset="100%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `</linearGradient>`

const NAMES = ['ASD', 'ADHD', 'SZ', 'XLID'] as const
const GENE_COUNTS = [361, 158, 218, 93] as const
const FULL: Bilingual[] = [
  { en: 'Autism spectrum disorder', ko: '자폐 스펙트럼 장애' },
  { en: 'Attention deficit hyperactivity', ko: '주의력결핍 과잉행동장애' },
  { en: 'Schizophrenia', ko: '조현병' },
  { en: 'X-linked intellectual disability', ko: 'X 염색체 연관 지적장애' },
]

/** Representative genes from Supplementary Table S1; the first of each pair is shared across lists. */
const GENES: Array<[string, string]> = [
  ['RPL10', 'SHANK3'],
  ['DRD5', 'SNAP25'],
  ['DRD5', 'NRG1'],
  ['RPL10', 'MECP2'],
]

/** Representative modules (M2 central hub + M1, M11, M13, M5 from Fig. 2). */
const GROUPS: Array<{
  name: Bilingual
  short: Bilingual
  share: [number, number, number, number]
  at: Spot
  r: Spot
}> = [
  {
    name: { en: 'Synaptic transmission', ko: '시냅스 전달' },
    short: { en: 'Synapse', ko: '시냅스' },
    share: [0.27, 0.22, 0.31, 0.20],
    at: [240, 162],
    r: [56, 36],
  },
  {
    name: { en: 'Regulation of transcription', ko: '전사 조절' },
    short: { en: 'Transcription', ko: '전사' },
    share: [0.35, 0.17, 0.16, 0.32],
    at: [86, 114],
    r: [54, 27],
  },
  {
    name: { en: 'Vesicle transport', ko: '소포 수송' },
    short: { en: 'Vesicle', ko: '소포' },
    share: [0.18, 0.49, 0.21, 0.12],
    at: [394, 114],
    r: [54, 27],
  },
  {
    name: { en: 'Cell cycle', ko: '세포 주기' },
    short: { en: 'Cell cycle', ko: '세포 주기' },
    share: [0.15, 0.00, 0.56, 0.29],
    at: [86, 204],
    r: [54, 27],
  },
  {
    name: { en: 'Intracellular signalling', ko: '세포 안 신호 전달' },
    short: { en: 'Signalling', ko: '신호 전달' },
    share: [0.27, 0.19, 0.16, 0.38],
    at: [394, 204],
    r: [54, 27],
  },
]

/** Six independent validation gene sets (all 6 match target best; 2 also match another condition). */
const VALIDATION: Array<{ target: number; cross: number | null }> = [
  { target: 0, cross: 3 },
  { target: 0, cross: null },
  { target: 1, cross: null },
  { target: 2, cross: 0 },
  { target: 2, cross: null },
  { target: 3, cross: null },
]

const OTHERS = 5
const DRAWN = { middle: 15, corner: 10 }
const PARTNERS = { middle: 8, corner: 6 }

const MIDDLE: Spot = [240, 160]
const CARDS = [
  { x: 14, y: 34, w: 220, h: 114, cx: 124, cy: 110 },
  { x: 246, y: 34, w: 220, h: 114, cx: 356, cy: 110 },
  { x: 14, y: 156, w: 220, h: 114, cx: 124, cy: 232 },
  { x: 246, y: 156, w: 220, h: 114, cx: 356, cy: 232 },
]
const CARD_SCALE = 0.36
const PANEL = { x: [14, 246], y: 60, w: 220, h: 156 }
const COMPACT = { x: 14, y: 46, w: 224, h: 226, cx: 126, cy: 162, sx: 0.47, sy: 0.56 }
const VAL_CARD = { x: 248, y: 46, w: 218, h: 152, cols: [338, 372, 406, 440], row0: 100, pitch: 14.5 }
const SCOPE_CARD = { x: 248, y: 206, w: 218, h: 66 }

/** Timeline in seconds (43.0s = 1.51x of original 28.4s). */
const OVERLAP = 2.4
const NET = 5.2
const MERGE = 9.2
const MERGED = 11.2
const TEST = 15.0
const RANDOM = 16.5
const METRICS = 18.2
const BACK = 21.8
const GROUP = 23.2
const HUB = 24.6
const SKEW = 28.4
const VALIDATE = 34.4
const VAL_ROWS = 35.6
const SCOPE = 39.2
const END = 43.0

/** Open shapes drawn before filled ones so dual-list nested markers remain visible. */
const LAYERS = [2, 3, 0, 1]

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

/** Genes drawn from the four lists for one module, including realistic multi-list overlaps. */
function draw(group: number, random: Random): Protein[] {
  const { share } = GROUPS[group]
  for (;;) {
    const count = [0, 0, 0, 0]
    range(group ? DRAWN.corner : DRAWN.middle).forEach(() => {
      let u = random()
      count[share.findIndex((s) => (u -= s) < 0) & 3]++
    })
    const most = Math.max(...count)
    if (group ? count.filter((c) => c === most).length > 1 || count[group - 1] !== most : Math.min(...count) < 3) continue
    const out: Protein[] = []
    for (const [a, b, chance] of [[0, 3, 0.48], [0, 2, 0.16], [1, 2, 0.15]] as const) {
      if (count[a] && count[b] && random() < chance) {
        count[a]--
        count[b]--
        out.push({ lists: [a, b], group })
      }
    }
    return [...out, ...count.flatMap((c, d) => range(c).map(() => ({ lists: [d], group })))]
  }
}

/** Synthetic PPI links: dense inside modules, sparse between modules, hub bridges to center. */
function interactions(proteins: Protein[], core: boolean[], random: Random): Link[] {
  const links: Link[] = []
  proteins.forEach((p, i) => {
    const same = range(i).filter((j) => proteins[j].group === p.group && core[j])
    const first = same.length ? same[Math.floor(random() * same.length)] : -1
    range(i).forEach((j) => {
      const q = proteins[j]
      if (!core[i] && !core[j]) return
      const chance =
        q.group === p.group
          ? 0.21
          : p.group < GROUPS.length && q.group < GROUPS.length && p.group * q.group === 0
            ? 0.018
            : 0.002
      if (j === first || random() < chance) links.push([j, i])
    })
  })
  return links
}

/** Greedy modularity agglomeration to recover module structure from links alone. */
function communities(n: number, links: Link[]): number[] {
  const of = range(n)
  const ends = new Array<number>(n).fill(0)
  const between = range(n).map(() => new Array<number>(n).fill(0))
  links.forEach(([a, b]) => {
    ends[a]++
    ends[b]++
    between[a][b]++
    between[b][a]++
  })
  const alive = new Set(range(n))
  for (;;) {
    let best = { gain: 0, a: -1, b: -1 }
    for (const a of alive) {
      for (const b of alive) {
        const gain = b > a && between[a][b] ? between[a][b] - (ends[a] * ends[b]) / (2 * links.length) : 0
        if (gain > best.gain) best = { gain, a, b }
      }
    }
    const { a, b } = best
    if (a < 0) return of
    alive.delete(b)
    ends[a] += ends[b]
    for (const c of alive) between[a][c] = between[c][a] = between[a][c] + between[b][c]
    of.forEach((c, i) => c === b && (of[i] = a))
  }
}

/** Size of largest connected component among nodes `0..n-1`. */
function largestComponent(n: number, links: Link[]): number {
  const adj = range(n).map(() => [] as number[])
  links.forEach(([a, b]) => {
    if (a < n && b < n) {
      adj[a].push(b)
      adj[b].push(a)
    }
  })
  const seen = new Uint8Array(n)
  let best = 0
  for (let i = 0; i < n; i++) {
    if (seen[i]) continue
    const stack = [i]
    seen[i] = 1
    let size = 0
    while (stack.length) {
      const u = stack.pop()!
      size++
      for (const v of adj[u]) {
        if (!seen[v]) {
          seen[v] = 1
          stack.push(v)
        }
      }
    }
    if (size > best) best = size
  }
  return best
}

/** Force-directed node relaxation inside a custom boundary `hold`. */
function settle(start: Spot[], links: Link[], gap: number, hold: (p: Spot) => Spot): Spot[] {
  const at = start.map((p): Spot => [...p])
  const push = (reach: number, force: number) =>
    at.forEach((p, i) => {
      for (let j = 0; j < i; j++) {
        const q = at[j]
        const d = Math.hypot(p[0] - q[0], p[1] - q[1]) || 0.1
        if (d >= reach) continue
        const s = (force * (reach - d)) / d
        const [x, y] = [(p[0] - q[0]) * s, (p[1] - q[1]) * s]
        p[0] += x
        p[1] += y
        q[0] -= x
        q[1] -= y
      }
    })
  range(220).forEach((step) => {
    links.forEach(([a, b]) => {
      const s = step < 150 ? 0.03 : 0.004
      const [x, y] = [(at[b][0] - at[a][0]) * s, (at[b][1] - at[a][1]) * s]
      at[a][0] += x
      at[a][1] += y
      at[b][0] -= x
      at[b][1] -= y
    })
    push(step < 150 ? 2.1 * gap : gap, step < 150 ? 0.05 : 0.3)
    at.forEach((p, i) => (at[i] = hold(p)))
  })
  return at
}

/** Four geometric markers: circle (ASD), triangle (ADHD), diamond (SZ), square (XLID). */
function shape(d: number, [x, y]: Spot, s: number, color: string, opacity = 1): string {
  if (opacity <= 0) return ''
  const path =
    d === 0
      ? `M${n1(x - 0.8 * s)} ${n1(y)}a${n1(0.8 * s)} ${n1(0.8 * s)} 0 1 0 ${n1(1.6 * s)} 0a${n1(0.8 * s)} ${n1(0.8 * s)} 0 1 0 ${n1(-1.6 * s)} 0z`
      : d === 1
        ? `M${n1(x)} ${n1(y - s)}L${n1(x + s)} ${n1(y + 0.8 * s)}H${n1(x - s)}z`
        : d === 2
          ? `M${n1(x)} ${n1(y - 1.48 * s)}L${n1(x + 1.48 * s)} ${n1(y)}L${n1(x)} ${n1(y + 1.48 * s)}L${n1(x - 1.48 * s)} ${n1(y)}z`
          : box(x - 1.12 * s, y - 1.12 * s, 2.24 * s, 2.24 * s)
  const paint =
    d < 2
      ? `fill="${color}"`
      : `fill="${COLOR.bg}" stroke="${color}" stroke-width="${n1(clamp(0.32 * s, 1.05, 1.65))}"`
  return `<path d="${path}" ${paint}${opacity < 1 ? ` opacity="${opacity.toFixed(2)}"` : ''}/>`
}

function build(random: Random) {
  for (;;) {
    const candidates = range(GROUPS.length).flatMap((g) => draw(g, random))
    const partners = GROUPS.flatMap((_, g) =>
      range(g ? PARTNERS.corner : PARTNERS.middle).map((): Protein => ({ lists: [], group: g }))
    )
    const rest = range(OTHERS).flatMap((g) =>
      range(DRAWN.corner + PARTNERS.corner).map((): Protein => ({ lists: [], group: GROUPS.length + g }))
    )
    const database = [...candidates, ...partners, ...rest]
    const shown = candidates.length + partners.length
    const all = interactions(
      database,
      database.map((_, i) => i < candidates.length || i >= shown),
      random
    )
    const links = all.filter(([, b]) => b < shown)

    const found = communities(shown, links)
    const same = database
      .slice(0, shown)
      .every((p, i, list) => found[i] === found[list.findIndex((q) => q.group === p.group)])
    if (!same || new Set(found).size !== GROUPS.length) continue
    const touching = range(GROUPS.length)
      .slice(1)
      .every(
        (g) =>
          links.filter(
            ([a, b]) => database[a].group * database[b].group === 0 && database[a].group + database[b].group === g
          ).length >= 2
      )
    if (!touching) continue

    const picked = shuffle(range(database.length), random).slice(0, candidates.length)
    const inside = links.filter(([, b]) => b < candidates.length)
    const chance = all.flatMap(([a, b]): Link[] => {
      const [i, j] = [picked.indexOf(a), picked.indexOf(b)]
      return i < 0 || j < 0 ? [] : [[i, j]]
    })
    if (inside.length < Math.max(24, chance.length * 2)) continue

    const candCorePct = Math.round((largestComponent(candidates.length, inside) / candidates.length) * 100)
    const randCorePct = Math.round((largestComponent(candidates.length, chance) / candidates.length) * 100)
    if (candCorePct < randCorePct + 35) continue

    return {
      proteins: database.slice(0, shown),
      candidates: candidates.length,
      links,
      inside,
      chance,
      candCorePct,
      randCorePct,
    }
  }
}

export function create(random: Random): Scene {
  const { proteins, candidates, links, inside, chance, candCorePct, randCorePct } = build(random)

  const start = proteins.map(({ group }): Spot => {
    const { at, r } = GROUPS[group]
    const [a, d] = [2 * Math.PI * random(), Math.sqrt(random())]
    return [at[0] + r[0] * d * Math.cos(a), at[1] + r[1] * d * Math.sin(a)]
  })
  const place: Spot[] = []
  GROUPS.forEach(({ at, r }, g) => {
    const ownIdx = range(proteins.length).filter((i) => proteins[i].group === g)
    const local = links.flatMap(([a, b]): Link[] =>
      ownIdx.includes(a) && ownIdx.includes(b) ? [[ownIdx.indexOf(a), ownIdx.indexOf(b)]] : []
    )
    const hold = (p: Spot): Spot => {
      const s = Math.min(1, 1 / Math.hypot((p[0] - at[0]) / (r[0] - 8), (p[1] - at[1]) / (r[1] - 7)))
      return [at[0] + (p[0] - at[0]) * s, at[1] + (p[1] - at[1]) * s]
    }
    settle(
      ownIdx.map((i) => start[i]),
      local,
      g === 0 ? 15.5 : 14.5,
      hold
    ).forEach((p, k) => (place[ownIdx[k]] = p))
  })

  const panelLayout = (side: number, list: Link[]) =>
    settle(
      range(candidates).map((): Spot => [PANEL.x[side] + PANEL.w * random(), PANEL.y + PANEL.h * random()]),
      list,
      15.5,
      ([x, y]) => [
        clamp(x, PANEL.x[side] + 10, PANEL.x[side] + PANEL.w - 10),
        clamp(y, PANEL.y + 10, PANEL.y + PANEL.h - 10),
      ]
    )
  const left = panelLayout(0, inside)
  const right = panelLayout(1, chance)

  const compactSpot = (p: Spot): Spot => [
    COMPACT.cx + (p[0] - MIDDLE[0]) * COMPACT.sx,
    COMPACT.cy + (p[1] - MIDDLE[1]) * COMPACT.sy,
  ]

  /** Per-disorder subnetworks: its candidate proteins, direct partners, and connecting edges. */
  const own = NAMES.map((_, d) => {
    const list = links.filter(([a, b]) => [a, b].some((i) => proteins[i].lists.includes(d)))
    const members = range(candidates).filter((i) => proteins[i].lists.includes(d))
    return { list, members, others: [...new Set(list.flat())].filter((i) => !members.includes(i)) }
  })

  const strokes = (list: Link[], at: (i: number) => Spot) =>
    list.map(([a, b]) => `M${at(a).map(n1).join(' ')}L${at(b).map(n1).join(' ')}`).join('')

  /** Compact 4-segment proportional bar illustrating a module's diagnosis shares. */
  function shareBar(
    x: number,
    y: number,
    w: number,
    shares: readonly number[],
    highlightIdx: number | null,
    grown: number
  ): string {
    if (grown <= 0) return ''
    const h = 5.5
    let cur = x
    let out = rbox(x, y, w, h, 2.5, COLOR.faint, 'fill-opacity="0.45"')
    const fills = [COLOR.ink, COLOR.soft, COLOR.dim, COLOR.faint]
    shares.forEach((s, idx) => {
      const segW = Math.max(0, s * w * grown - 1.2)
      if (segW > 0.6) {
        const isLead = highlightIdx === idx
        const fill = highlightIdx === null ? (idx % 2 === 0 ? COLOR.pink : COLOR.soft) : isLead ? COLOR.pink : fills[idx]
        const op = highlightIdx === null ? (idx === 0 || idx === 2 ? 0.85 : 0.52) : isLead ? 0.95 : 0.55
        out += rbox(cur, y, segW, h, 1.8, fill, `fill-opacity="${op.toFixed(2)}"`)
      }
      cur += s * w * grown
    })
    return out
  }

  /** Act 1 (0.0s – 11.2s): Four candidate gene lists, 125 overlapping genes, and per-list PPI networks. */
  function separate(time: number): string {
    if (time >= MERGED) return ''
    const m = phaseInOut(time, MERGE, MERGED)
    const scale = mix(CARD_SCALE, 1, m)
    const at = (d: number) => (i: number): Spot => [
      mix(CARDS[d].cx, MIDDLE[0], m) + (place[i][0] - MIDDLE[0]) * scale,
      mix(CARDS[d].cy, MIDDLE[1], m) + (place[i][1] - MIDDLE[1]) * scale,
    ]
    const overlap = phaseOut(time, OVERLAP, OVERLAP + 0.65)
    const netIn = phaseOut(time, NET, NET + 0.85)
    const linked = phaseOut(time, NET + 0.45, NET + 1.55)
    const cardOp = 1 - phaseOut(time, MERGE - 0.1, MERGE + 0.55)
    const size = mix(3.4, 4.6, m)

    const banner = fade(
      cardOp,
      fade(
        1 - netIn,
        label(14, 21, { en: 'Four candidate gene lists', ko: '네 진단의 후보 유전자 목록' }, { color: COLOR.ink, role: 'head' }) +
          fade(
            1 - overlap,
            label(466, 21, { en: '700 unique genes', ko: '고유 유전자 700개' }, { anchor: 'end', color: COLOR.soft, role: 'meta' })
          ) +
          fade(
            overlap,
            label(466, 21, { en: '125 genes on multiple lists', ko: '125개는 둘 이상 목록에 중복' }, {
              anchor: 'end',
              color: COLOR.pink,
              role: 'meta',
              extra: 'style="font-weight:600"',
            })
          )
      ) +
        fade(
          netIn,
          label(14, 21, { en: 'Protein interaction networks per list', ko: '목록별 단백질 상호작용 연결망' }, { color: COLOR.ink, role: 'head' }) +
            label(466, 21, { en: '534 candidates in PPI DB', ko: '공개 DB 등재 후보 534개' }, { anchor: 'end', color: COLOR.pink, role: 'meta' })
        )
    )

    const cards = fade(
      cardOp,
      CARDS.map((card, d) => {
        const isOverlapLead = overlap > 0.3 && (d === 0 || d === 3)
        const strokeCol = isOverlapLead && netIn < 0.5 ? COLOR.pink : COLOR.faint
        const strokeOp = isOverlapLead && netIn < 0.5 ? 0.55 : 0.95
        const sharedColor = overlap > 0.45 ? COLOR.pink : COLOR.soft
        return (
          rbox(
            card.x,
            card.y,
            card.w,
            card.h,
            6,
            COLOR.faint,
            `fill-opacity="0.14" stroke="${strokeCol}" stroke-opacity="${strokeOp.toFixed(2)}" stroke-width="0.95"`
          ) +
          shape(d, [card.x + 15, card.y + 15], 4.2, COLOR.ink) +
          label(card.x + 26, card.y + 19, NAMES[d], { color: COLOR.ink, role: 'head' }) +
          label(card.x + (d === 1 ? 76 : 71), card.y + 19, GENES[d][0], {
            color: sharedColor,
            role: 'meta',
            extra: overlap > 0.45 ? 'style="font-weight:600"' : '',
          }) +
          label(card.x + (d === 1 ? 117 : 114), card.y + 19, `${GENES[d][1]}`, { color: COLOR.dim, role: 'meta' }) +
          rbox(card.x + card.w - 48, card.y + 8, 40, 15, 7.5, COLOR.faint, 'fill-opacity="0.45"') +
          label(card.x + card.w - 28, card.y + 19, `${GENE_COUNTS[d]}`, {
            anchor: 'middle',
            color: COLOR.ink,
            extra: 'style="font-size:10px;font-weight:600"',
          }) +
          label(card.x + 10, card.y + 34, FULL[d], { color: COLOR.soft, role: 'meta' }) +
          line(`M${card.x + 10} ${card.y + 41}H${card.x + card.w - 10}`, COLOR.faint, 0.75, 'opacity="0.7"')
        )
      }).join('')
    )

    const footer = fade(
      cardOp,
      fade(
        1 - overlap,
        label(14, 290, {
          en: 'Candidate genes gathered from earlier studies (Cristino et al. 2014)',
          ko: '선행 연구에서 모은 후보 유전자 (Cristino et al. 2014)',
        }, { role: 'meta', color: COLOR.dim })
      ) +
        fade(
          overlap * (1 - netIn),
          label(14, 290, {
            en: 'Highlighted: shared genes across lists, mainly ASD and XLID (125 of 700)',
            ko: '강조 표시: 둘 이상 목록에 중복된 125개 유전자 (주로 ASD, XLID)',
          }, { role: 'meta', color: COLOR.pink })
        ) +
        fade(
          netIn,
          dots([[18, 286]], 2.1, COLOR.soft) +
            label(26, 290, { en: 'Direct partner protein', ko: '직접 상호작용 단백질' }, { role: 'meta', color: COLOR.soft }) +
            line('M162 286h18', COLOR.dim, 1.1) +
            label(186, 290, { en: 'Protein interaction', ko: '단백질 상호작용' }, { role: 'meta', color: COLOR.soft }) +
            label(466, 290, { en: 'Shared proteins overlap next', ko: '같은 단백질로 연결망이 이어짐' }, { anchor: 'end', role: 'meta', color: COLOR.dim })
        )
    )

    const nodes = LAYERS.map((d) =>
      own[d].members
        .map((i, k) => {
          const isShared = proteins[i].lists.length > 1
          const appear = phaseOut(time, 0.25 + 0.22 * d + 0.05 * k, 0.55 + 0.22 * d + 0.05 * k)
          const nodeColor = isShared && overlap > 0.35 ? COLOR.pink : COLOR.ink
          return shape(d, at(d)(i), size, nodeColor, appear)
        })
        .join('')
    ).join('')

    return (
      banner +
      fade(
        phaseOut(time, MERGE + 0.35, MERGE + 0.95),
        label(14, 20, { en: 'Unified protein interaction network', ko: '하나로 이어진 단백질 연결망' }, { color: COLOR.ink, role: 'head' }) +
          label(466, 20, { en: '3,946 proteins', ko: '단백질 3,946개' }, { anchor: 'end', color: COLOR.pink, role: 'head' }) +
          label(14, 35, { en: 'Shared proteins connect all four disorder networks', ko: '중복 단백질이 네 진단의 연결망을 하나로 연결' }, { color: COLOR.soft, role: 'meta' }) +
          label(466, 35, { en: '534 candidates + direct partners', ko: '후보 534개 + 직접 상호작용 단백질' }, { anchor: 'end', color: COLOR.dim, role: 'meta' }) +
          `<rect x="14" y="42" width="452" height="1" fill="url(#disordernetwork-rail)"/>`
      ) +
      cards +
      fade(linked, line(own.map(({ list }, d) => strokes(list, at(d))).join(''), COLOR.dim, mix(0.65, 0.85, m))) +
      fade(netIn, dots(own.flatMap(({ others }, d) => others.map(at(d))), mix(1.4, 2.1, m), COLOR.soft)) +
      nodes +
      footer
    )
  }

  /** Act 2, 4, and Act 5 left side: Unified network -> modules -> compact synthesis view. */
  function together(time: number): string {
    if (time < MERGED) return ''
    const apart = phaseInOut(time, TEST, TEST + 1.15) - phaseInOut(time, BACK, BACK + 1.15)
    const compact = phaseInOut(time, VALIDATE, VALIDATE + 1.1)
    const at = (i: number): Spot => {
      const p = place[i]
      if (compact > 0) {
        const c = compactSpot(p)
        return [mix(p[0], c[0], compact), mix(p[1], c[1], compact)]
      }
      if (i < candidates && apart > 0) {
        return [mix(p[0], left[i][0], apart), mix(p[1], left[i][1], apart)]
      }
      return p
    }

    const mergeHalo = (1 - phaseOut(time, TEST - 0.15, TEST + 0.35))
    const grouped = phaseOut(time, GROUP, GROUP + 0.75)
    const hub = phaseOut(time, HUB, HUB + 0.75)
    const skewOn = phaseOut(time, SKEW, SKEW + 0.5)
    const lead = (g: number) => phaseOut(time, SKEW + 0.3 + 0.85 * (g - 1), SKEW + 0.95 + 0.85 * (g - 1))
    const modHeaderOp = phaseOut(time, BACK + 0.65, BACK + 1.15) * (1 - phaseOut(time, VALIDATE - 0.1, VALIDATE + 0.45))

    const withinHub = ([a, b]: Link) => proteins[a].group === 0 && proteins[b].group === 0
    const touchesHub = ([a, b]: Link) =>
      (proteins[a].group === 0) !== (proteins[b].group === 0) &&
      proteins[a].group < GROUPS.length &&
      proteins[b].group < GROUPS.length

    const nodeColor = (i: number, d: number) => {
      const { group, lists } = proteins[i]
      if (mergeHalo > 0.25 && lists.length > 1) return COLOR.pink
      if (group === 0) return hub > 0.4 ? COLOR.pink : COLOR.ink
      if (compact > 0.5) return d === group - 1 ? COLOR.ink : COLOR.dim
      return lead(group) > 0.45 && d !== group - 1 ? COLOR.dim : COLOR.ink
    }

    const nodeSize = mix(4.6, 3.0, compact)
    const partnerR = mix(2.1, 1.4, compact)
    const partnerOp = (1 - apart * 1.65) * mix(1, 0.72, compact)
    const rest = links.filter(([, b]) => b >= candidates)

    // Top banner for Act 2 (Merged unified network)
    const act2Banner = fade(
      mergeHalo,
      label(14, 20, { en: 'Unified protein interaction network', ko: '하나로 이어진 단백질 연결망' }, { color: COLOR.ink, role: 'head' }) +
        label(466, 20, { en: '3,946 proteins', ko: '단백질 3,946개' }, {
          anchor: 'end',
          color: COLOR.pink,
          role: 'head',
        }) +
        label(14, 35, { en: 'Shared proteins connect all four disorder networks', ko: '중복 단백질이 네 진단의 연결망을 하나로 연결' }, { color: COLOR.soft, role: 'meta' }) +
        label(466, 35, { en: '534 candidates + direct partners', ko: '후보 534개 + 직접 상호작용 단백질' }, { anchor: 'end', color: COLOR.dim, role: 'meta' }) +
        `<rect x="14" y="42" width="452" height="1" fill="url(#disordernetwork-rail)"/>`
    )

    // Top banner for Act 4 (30 modules -> Hub -> Uneven mixes)
    const act4Banner = fade(
      modHeaderOp,
      fade(
        1 - skewOn,
        label(14, 20, { en: '30 tightly linked protein modules', ko: '30개의 촘촘한 단백질 무리' }, { color: COLOR.ink, role: 'head' }) +
          fade(
            1 - hub,
            label(466, 20, { en: '5 representative modules shown', ko: '대표 무리 5개 표시' }, { anchor: 'end', color: COLOR.soft, role: 'meta' })
          ) +
          fade(
            hub,
            label(466, 20, { en: 'Synaptic hub linked to 12 modules', ko: '시냅스 무리, 다른 12개와 연결' }, {
              anchor: 'end',
              color: COLOR.pink,
              role: 'meta',
              extra: 'style="font-weight:600"',
            })
          )
      ) +
        fade(
          skewOn,
          label(14, 20, { en: '9 of 13 largest modules are unevenly mixed', ko: '상위 13개 무리 중 9개는 비율이 다름' }, { color: COLOR.ink, role: 'head' }) +
            label(466, 20, { en: 'Leading list share (Fig. 2)', ko: '진단별 유전자 비중' }, { anchor: 'end', color: COLOR.soft, role: 'meta' })
        ) +
        `<rect x="14" y="29" width="452" height="1" fill="url(#disordernetwork-rail)"/>`
    )

    // Act 5 Left card frame containing the compact settled network
    const compactCard = fade(
      phaseOut(time, VALIDATE + 0.35, VALIDATE + 1.0),
      rbox(
        COMPACT.x,
        COMPACT.y,
        COMPACT.w,
        COMPACT.h,
        6,
        COLOR.faint,
        `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.95"`
      ) +
        label(COMPACT.x + 12, COMPACT.y + 18, { en: 'Unified network (3,946 proteins)', ko: '통합 연결망 (단백질 3,946개)' }, {
          color: COLOR.ink,
          extra: 'style="font-size:11px;font-weight:600"',
        }) +
        label(COMPACT.x + 12, COMPACT.y + 32, { en: '30 modules, synaptic hub linked to 12', ko: '무리 30개, 시냅스 무리 12개 연결' }, {
          color: COLOR.pink,
          extra: 'style="font-size:9.8px"',
        }) +
        line(`M${COMPACT.x + 10} ${COMPACT.y + 39}H${COMPACT.x + COMPACT.w - 10}`, COLOR.faint, 0.75, 'opacity="0.65"') +
        line(`M${COMPACT.x + 10} ${COMPACT.y + 186}H${COMPACT.x + COMPACT.w - 10}`, COLOR.faint, 0.75, 'opacity="0.65"') +
        label(COMPACT.x + 12, COMPACT.y + 201, { en: '700 candidates, 125 shared (ASD, XLID)', ko: '후보 700개, 125개 중복 (ASD, XLID 중심)' }, {
          color: COLOR.soft,
          extra: 'style="font-size:9.5px"',
        }) +
        label(COMPACT.x + 12, COMPACT.y + 216, { en: '9 of 13 largest modules unevenly mixed', ko: '상위 13개 중 9개 무리 구성 불균형' }, {
          color: COLOR.dim,
          extra: 'style="font-size:9.5px"',
        })
    )

    // Module enclosures (rounded <rect rx="..."> only)
    const hulls = GROUPS.map(({ at: [x, y], r }, g) => {
      const cx = mix(x, COMPACT.cx + (x - MIDDLE[0]) * COMPACT.sx, compact)
      const cy = mix(y, COMPACT.cy + (y - MIDDLE[1]) * COMPACT.sy, compact)
      const rx = mix(r[0], r[0] * COMPACT.sx, compact)
      const ry = mix(r[1], r[1] * COMPACT.sy, compact)
      const isHub = g === 0
      const glow = isHub
        ? fade(
            grouped * hub,
            `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="${n1(Math.max(rx, ry) * 1.18)}" fill="url(#disordernetwork-hub-glow)"/>`
          )
        : ''
      const rect = fade(
        grouped,
        rbox(
          cx - rx,
          cy - ry,
          rx * 2,
          ry * 2,
          Math.min(rx, ry) * 0.92,
          isHub && hub > 0.2 ? COLOR.pink : COLOR.faint,
          `fill-opacity="${isHub ? n1(mix(0.22, 0.14, hub)) : '0.24'}" stroke="${isHub && hub > 0.35 ? COLOR.pink : COLOR.dim}" stroke-opacity="${isHub && hub > 0.35 ? '0.82' : '0.55'}" stroke-width="${compact > 0.5 ? '0.9' : '1.1'}"`
        )
      )
      return glow + rect
    }).join('')

    // Act 4 module callouts (fade out cleanly as network compacts into Act 5 left card)
    const fullModOp = 1 - phaseOut(time, VALIDATE - 0.1, VALIDATE + 0.45)
    const hubCallout = fade(
      hub * fullModOp,
      label(240, 81, GROUPS[0].name, { anchor: 'middle', color: COLOR.pink, extra: HALO, role: 'head' }) +
        label(240, 95, { en: 'Balanced across 4 lists, 12 linked', ko: '네 목록 비율 고름, 12개 무리와 연결' }, {
          anchor: 'middle',
          color: COLOR.pink,
          extra: HALO,
          role: 'meta',
        }) +
        shareBar(188, 102, 104, GROUPS[0].share, null, hub)
    )

    const cornerCallouts = GROUPS.slice(1)
      .map(({ name, share }, d) => {
        const g = d + 1
        const isRight = d % 2 === 1
        const isBottom = d >= 2
        const [x, anchor] = isRight ? [466, 'end' as const] : [14, 'start' as const]
        const y = isBottom ? 246.5 : 48
        const pct = Math.round(share[d] * 100)
        const most: Bilingual = {
          en: `${NAMES[d]} leads (${pct}%)`,
          ko: `${NAMES[d]} 최다 (${pct}%)`,
        }
        const barX = isRight ? 466 - 108 : 14
        const barY = y + 18.5
        const lProg = lead(g)
        return fade(
          lProg * fullModOp,
          label(x, y, name, { anchor, color: COLOR.ink, extra: `style="font-size:11.5px;font-weight:600" ${HALO}` }) +
            label(x, y + 13.5, most, { anchor, color: COLOR.pink, extra: HALO, role: 'meta' }) +
            shareBar(barX, barY, 108, share, d, lProg)
        )
      })
      .join('')

    // Compact tags inside Act 5 left card
    const compactTags = fade(
      phaseOut(time, VALIDATE + 0.65, VALIDATE + 1.25),
      label(COMPACT.cx, COMPACT.cy - 24, GROUPS[0].short, {
        anchor: 'middle',
        color: COLOR.pink,
        extra: `style="font-size:9.8px;font-weight:700" ${HALO}`,
      }) +
        GROUPS.slice(1)
          .map(({ short, at: [, gy] }, d) => {
            const isRight = d % 2 === 1
            const isBottom = d >= 2
            const cy = COMPACT.cy + (gy - MIDDLE[1]) * COMPACT.sy
            const tx = isRight ? COMPACT.x + COMPACT.w - 10 : COMPACT.x + 10
            const ty = isBottom ? cy + 25 : cy - 20
            const anchor = isRight ? 'end' : 'start'
            const tag: Bilingual = { en: `${NAMES[d]}: ${short.en}`, ko: `${NAMES[d]}: ${short.ko}` }
            return label(tx, ty, tag, {
              anchor,
              color: COLOR.soft,
              extra: `style="font-size:9px;font-weight:500" ${HALO}`,
            })
          })
          .join('')
    )

    return (
      act2Banner +
      act4Banner +
      compactCard +
      hulls +
      line(strokes(inside.filter((l) => !withinHub(l) && !touchesHub(l)), at), COLOR.dim, compact > 0.5 ? 0.65 : 0.85) +
      line(
        strokes(inside.filter(touchesHub), at),
        hub > 0.35 ? COLOR.pink : COLOR.dim,
        hub > 0.35 ? (compact > 0.5 ? 0.8 : 1.05) : 0.85,
        hub > 0.35 ? 'opacity="0.58"' : ''
      ) +
      line(
        strokes(inside.filter(withinHub), at),
        hub > 0.35 ? COLOR.pink : COLOR.dim,
        compact > 0.5 ? 0.75 : 0.95,
        hub > 0.35 ? 'opacity="0.72"' : ''
      ) +
      fade(
        partnerOp,
        line(strokes(rest, at), COLOR.dim, compact > 0.5 ? 0.55 : 0.75, 'opacity="0.75"') +
          dots(range(proteins.length - candidates).map((k) => at(candidates + k)), partnerR, COLOR.soft)
      ) +
      LAYERS.map((d) =>
        own[d].members.map((i) => shape(d, at(i), nodeSize, nodeColor(i, d))).join('')
      ).join('') +
      hubCallout +
      cornerCallouts +
      compactTags
    )
  }

  /** Act 3 (15.0s – 21.8s): Candidate proteins vs equal-sized random database proteins. */
  function comparison(time: number): string {
    const seen = phaseOut(time, TEST + 0.45, TEST + 1.1) * (1 - phaseOut(time, BACK - 0.1, BACK + 0.45))
    if (seen <= 0) return ''
    const randIn = phaseOut(time, RANDOM, RANDOM + 0.65)
    const randLinks = phaseOut(time, RANDOM + 0.65, RANDOM + 1.45)
    const bars = phaseOut(time, METRICS, METRICS + 1.05)
    const maxLinks = Math.max(inside.length, chance.length, 1)
    const ratio = (inside.length / Math.max(1, chance.length)).toFixed(1)

    const metricBar = (
      x: number,
      y: number,
      title: Bilingual,
      value: number,
      max: number,
      valueText: Bilingual,
      color: string
    ) => {
      const barX = x + 98
      const barW = 82
      const fillW = Math.max(3, (value / max) * barW) * bars
      return (
        label(x, y, title, { color: COLOR.soft, role: 'meta' }) +
        rbox(barX, y - 7, barW, 7, 2.5, COLOR.faint, 'fill-opacity="0.45"') +
        (fillW > 0.4 ? rbox(barX, y - 7, fillW, 7, 2.5, color) : '') +
        fade(
          bars,
          label(x + 220, y, valueText, {
            anchor: 'end',
            color,
            role: 'meta',
            extra: color === COLOR.pink ? 'style="font-weight:600"' : '',
          })
        )
      )
    }

    return fade(
      seen,
      label(14, 20, { en: 'Tighter connectivity than chance', ko: '무작위 연결망보다 촘촘한 연결' }, { color: COLOR.ink, role: 'head' }) +
        fade(
          bars,
          label(466, 20, { en: `${ratio}× more direct links`, ko: `직접 연결 ${ratio}배` }, {
            anchor: 'end',
            color: COLOR.pink,
            role: 'head',
          })
        ) +
        label(14, 34, { en: 'Same number of proteins picked at random from PPI database', ko: '같은 수의 단백질을 공개 DB에서 무작위로 추출해 비교' }, { color: COLOR.soft, role: 'meta' }) +
        rbox(PANEL.x[0], PANEL.y, PANEL.w, PANEL.h, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.pink}" stroke-opacity="0.45" stroke-width="0.95"`) +
        rbox(PANEL.x[1], PANEL.y, PANEL.w, PANEL.h, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.95"`) +
        label(PANEL.x[0], PANEL.y - 6.5, { en: 'Candidate-gene proteins', ko: '후보 유전자 단백질' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
        fade(
          randIn,
          label(PANEL.x[1], PANEL.y - 6.5, { en: 'Same count at random', ko: '같은 수 무작위 추출' }, { color: COLOR.soft, extra: 'style="font-size:11px;font-weight:600"' }) +
            fade(randLinks, line(strokes(chance, (i) => right[i]), COLOR.dim, 0.85)) +
            dots(right, 3.4, COLOR.soft)
        ) +
        fade(
          phaseOut(time, METRICS - 0.2, METRICS + 0.3),
          metricBar(
            PANEL.x[0],
            238,
            { en: 'Direct links', ko: '직접 연결 수' },
            inside.length,
            maxLinks,
            { en: `${inside.length}`, ko: `${inside.length}개` },
            COLOR.pink
          ) +
            metricBar(
              PANEL.x[1],
              238,
              { en: 'Direct links', ko: '직접 연결 수' },
              chance.length,
              maxLinks,
              { en: `${chance.length}`, ko: `${chance.length}개` },
              COLOR.soft
            ) +
            metricBar(
              PANEL.x[0],
              258,
              { en: 'Largest cluster', ko: '최대 군집 비율' },
              candCorePct,
              100,
              { en: `${candCorePct}%`, ko: `${candCorePct}%` },
              COLOR.pink
            ) +
            metricBar(
              PANEL.x[1],
              258,
              { en: 'Largest cluster', ko: '최대 군집 비율' },
              randCorePct,
              100,
              { en: `${randCorePct}%`, ko: `${randCorePct}%` },
              COLOR.soft
            ) +
            label(14, 286, {
              en: 'Observed network is significantly denser than random sets (Table 1)',
              ko: '후보 단백질 연결망이 무작위 연결망보다 유의하게 촘촘함 (Table 1)',
            }, { color: COLOR.dim, role: 'meta' })
        )
    )
  }

  /** Act 5 Right side (34.4s – END & Infinity): 6 independent studies validation + framework scope. */
  function validation(time: number): string {
    const shown = phaseOut(time, VALIDATE + 0.3, VALIDATE + 0.95)
    if (shown <= 0) return ''
    const scopeIn = phaseOut(time, SCOPE, SCOPE + 0.8)

    const header =
      label(14, 20, { en: 'Validation and research framework', ko: '독립 연구 검증과 활용 틀' }, { color: COLOR.ink, role: 'head' }) +
      label(466, 20, 'Cristino et al. 2014', { anchor: 'end', color: COLOR.dim, role: 'meta' }) +
      label(14, 35, {
        en: '6 independent sets matched target diagnosis best; 2 matched multiple',
        ko: '독립 연구 6편 모두 조사한 진단과 최우선 일치, 2편은 복수 진단 일치',
      }, { color: COLOR.soft, role: 'meta' })

    const colHeads = NAMES.map((name, d) => {
      const cx = VAL_CARD.cols[d]
      return (
        shape(d, [cx, VAL_CARD.y + 24], 3.0, COLOR.ink) +
        label(cx, VAL_CARD.y + 38, name, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:8.8px;font-weight:600"' })
      )
    }).join('')

    const rows = VALIDATION.map(({ target, cross }, r) => {
      const rowIn = phaseOut(time, VAL_ROWS + r * 0.42, VAL_ROWS + 0.55 + r * 0.42)
      if (rowIn <= 0) return ''
      const ry = VAL_CARD.row0 + r * VAL_CARD.pitch
      const rowLabel: Bilingual = {
        en: `Set ${r + 1} (${NAMES[target]})`,
        ko: `연구 ${r + 1} (${NAMES[target]})`,
      }
      const cells = range(4)
        .map((c) => {
          const cx = VAL_CARD.cols[c]
          if (c === target) {
            return (
              `<circle cx="${n1(cx)}" cy="${n1(ry - 3)}" r="6.2" fill="${COLOR.pink}" fill-opacity="0.16"/>` +
              `<circle cx="${n1(cx)}" cy="${n1(ry - 3)}" r="3.8" fill="${COLOR.pink}"/>`
            )
          }
          if (c === cross) {
            return `<circle cx="${n1(cx)}" cy="${n1(ry - 3)}" r="3.6" fill="${COLOR.bg}" stroke="${COLOR.pink}" stroke-width="1.4"/>`
          }
          return `<circle cx="${n1(cx)}" cy="${n1(ry - 3)}" r="1.5" fill="${COLOR.faint}"/>`
        })
        .join('')
      return fade(
        rowIn,
        (r < VALIDATION.length - 1
          ? line(`M${VAL_CARD.x + 10} ${n1(ry + 4.4)}H${VAL_CARD.x + VAL_CARD.w - 10}`, COLOR.faint, 0.55, 'opacity="0.45"')
          : '') +
          label(VAL_CARD.x + 11, ry, rowLabel, { color: COLOR.ink, extra: 'style="font-size:9.6px"' }) +
          cells
      )
    }).join('')

    const valBox =
      rbox(
        VAL_CARD.x,
        VAL_CARD.y,
        VAL_CARD.w,
        VAL_CARD.h,
        6,
        COLOR.faint,
        `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.95"`
      ) +
      label(VAL_CARD.x + 11, VAL_CARD.y + 16, { en: '6 independent gene sets', ko: '독립 연구 6편 유전자 검증' }, {
        color: COLOR.ink,
        extra: 'style="font-size:11px;font-weight:600"',
      }) +
      label(VAL_CARD.x + 11, VAL_CARD.y + 38, { en: 'Study', ko: '검증군' }, {
        color: COLOR.dim,
        extra: 'style="font-size:9px"',
      }) +
      colHeads +
      line(`M${VAL_CARD.x + 10} ${VAL_CARD.y + 42.5}H${VAL_CARD.x + VAL_CARD.w - 10}`, COLOR.faint, 0.85) +
      rows +
      fade(
        phaseOut(time, VAL_ROWS + 2.2, VAL_ROWS + 2.8),
        line(`M${VAL_CARD.x + 10} ${VAL_CARD.y + 132}H${VAL_CARD.x + VAL_CARD.w - 10}`, COLOR.faint, 0.75, 'opacity="0.65"') +
          `<circle cx="${VAL_CARD.x + 15}" cy="${VAL_CARD.y + 142}" r="3.4" fill="${COLOR.pink}"/>` +
          label(VAL_CARD.x + 23, VAL_CARD.y + 145, { en: 'Best match (6/6)', ko: '최우선 일치 (6/6)' }, {
            color: COLOR.pink,
            extra: 'style="font-size:9.2px;font-weight:600"',
          }) +
          `<circle cx="${VAL_CARD.x + 123}" cy="${VAL_CARD.y + 142}" r="3.3" fill="${COLOR.bg}" stroke="${COLOR.pink}" stroke-width="1.35"/>` +
          label(VAL_CARD.x + 131, VAL_CARD.y + 145, { en: 'Cross (2/6)', ko: '복수 일치 (2/6)' }, {
            color: COLOR.soft,
            extra: 'style="font-size:9.2px"',
          })
      )

    const scopeBox = fade(
      scopeIn,
      rbox(
        SCOPE_CARD.x,
        SCOPE_CARD.y,
        SCOPE_CARD.w,
        SCOPE_CARD.h,
        6,
        COLOR.faint,
        `fill-opacity="0.16" stroke="${COLOR.dim}" stroke-opacity="0.45" stroke-width="0.9"`
      ) +
        label(SCOPE_CARD.x + 11, SCOPE_CARD.y + 17, { en: 'Research framework, not risk test', ko: '연구 틀 제안, 개인 위험 예측 아님' }, {
          color: COLOR.ink,
          extra: 'style="font-size:10.8px;font-weight:600"',
        }) +
        `<circle cx="${SCOPE_CARD.x + 14}" cy="${SCOPE_CARD.y + 33}" r="2.3" fill="${COLOR.pink}"/>` +
        label(SCOPE_CARD.x + 22, SCOPE_CARD.y + 36.5, { en: 'Prioritizes candidate genes to study', ko: '다음 연구 후보 유전자 선별에 활용' }, {
          color: COLOR.soft,
          extra: 'style="font-size:9.6px"',
        }) +
        `<circle cx="${SCOPE_CARD.x + 14}" cy="${SCOPE_CARD.y + 50}" r="2.3" fill="${COLOR.dim}"/>` +
        label(SCOPE_CARD.x + 22, SCOPE_CARD.y + 53.5, { en: 'Proximity does not prove cause or risk', ko: '가까워도 원인이나 발병 확률 아님' }, {
          color: COLOR.dim,
          extra: 'style="font-size:9.6px"',
        })
    )

    return fade(shown, header + valBox + scopeBox)
  }

  /** Bottom legend shown during unified network, module analysis, and final synthesis. */
  function key(time: number): string {
    const show =
      phaseOut(time, MERGE + 0.7, MERGED + 0.2) * (1 - phaseOut(time, TEST - 0.1, TEST + 0.45)) +
      phaseOut(time, BACK + 0.65, BACK + 1.15)
    if (show <= 0) return ''
    const xs = [16, 68, 128, 174]
    return fade(
      clamp(show),
      NAMES.map(
        (name, d) =>
          shape(d, [xs[d], 288], 3.7, COLOR.ink) +
          label(xs[d] + 9, 291.5, name, { color: COLOR.ink, extra: 'style="font-size:9.8px;font-weight:500"' })
      ).join('') +
        dots([[232, 288]], 2.0, COLOR.soft) +
        label(239, 291.5, { en: 'Partner', ko: '상호작용' }, { color: COLOR.soft, extra: 'style="font-size:9.8px"' }) +
        line('M298 288h14', COLOR.dim, 1.1) +
        label(317, 291.5, { en: 'PPI link', ko: '연결' }, { color: COLOR.soft, extra: 'style="font-size:9.8px"' }) +
        shape(3, [376, 288], 3.9, COLOR.ink) +
        shape(0, [376, 288], 3.9, COLOR.ink) +
        label(386, 291.5, { en: 'Two lists', ko: '두 목록 중복' }, { color: COLOR.soft, extra: 'style="font-size:9.8px"' })
    )
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') +
      separate(time) +
      together(time) +
      comparison(time) +
      validation(time) +
      key(time),
    caption(time) {
      if (time < OVERLAP) {
        return {
          en: '700 candidate genes gathered across four diagnoses',
          ko: '네 진단에서 모은 후보 유전자 700개의 목록',
        }
      }
      if (time < NET) {
        return {
          en: '125 of 700 genes overlap, mainly between ASD and XLID',
          ko: '700개 중 125개가 중복되며 ASD와 XLID 비중이 큼',
        }
      }
      if (time < MERGE) {
        return {
          en: '534 candidate proteins linked to direct partners per list',
          ko: '후보 534개와 직접 상호작용하는 단백질의 목록별 연결망',
        }
      }
      if (time < TEST) {
        return {
          en: 'Four networks merge into one system of 3,946 proteins',
          ko: '네 연결망이 겹쳐 단백질 3,946개의 하나의 연결망 형성',
        }
      }
      if (time < BACK) {
        return {
          en: 'Candidate proteins connect tighter than random sets',
          ko: '같은 수의 무작위 단백질보다 훨씬 촘촘하게 이어짐',
        }
      }
      if (time < HUB) {
        return {
          en: 'Community structure reveals 30 tightly linked modules',
          ko: '연결망 안에서 서로 촘촘히 뭉친 단백질 무리 30개 발견',
        }
      }
      if (time < SKEW) {
        return {
          en: 'Synaptic hub links 12 modules with all four lists',
          ko: '시냅스 무리는 다른 12개 무리와 이어지고 네 목록이 고름',
        }
      }
      if (time < VALIDATE) {
        return {
          en: '9 of 13 largest modules show disorder-skewed gene mixes',
          ko: '상위 13개 무리 중 9개는 진단별 유전자 비중이 다름',
        }
      }
      if (time < SCOPE) {
        return {
          en: '6 independent gene sets match their target diagnosis best',
          ko: '독립 연구 6편 모두 해당 진단과 가장 잘 일치, 2편은 복수 일치',
        }
      }
      return {
        en: 'A network framework to prioritize candidate genes to study',
        ko: '하나의 연결망, 다음 연구 유전자를 고르는 분석 틀 제안',
      }
    },
  }
}
