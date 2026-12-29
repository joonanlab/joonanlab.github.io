/**
 * Candidate genes of four conditions in one protein network, after Cristino et al. (2014).
 *
 * 1. Each disorder has its own list of candidate genes. The proteins they make and the partner
 *    proteins those interact with form one network per disorder (Fig. 1c).
 * 2. A protein in two of the networks is the same protein. Laid over each other, the four
 *    networks become one.
 * 3. As many proteins are picked at random from the whole synthetic database, and the links
 *    among them are counted in the same way. The candidates sit in few groups, so they have more
 *    links. The paper made this comparison with four measures of the network (Table 1).
 * 4. Groups are found from the links alone by joining the pair that raises modularity most.
 *    Genes were drawn from the four lists with the shares of the pie charts in Fig. 2 (modules
 *    M2, M1, M11, M13 and M5), so a group shows which list contributes more to it.
 *
 * Only 5 of the 30 modules are shown. The links are synthetic, and no dot stands for a named gene.
 */
import {
  COLOR, HALO, box, clamp, dots, label, line, mix, n1, phaseInOut, phaseOut, range, shuffle, type Bilingual,
  type Random, type Scene,
} from './core'

type Spot = [number, number]
type Link = [number, number]
/** `lists` holds the disorders that a protein's gene is linked to. Partner proteins have none. */
interface Protein { lists: number[]; group: number }

const NAMES = ['ASD', 'ADHD', 'SZ', 'XLID']
const FULL: Bilingual[] = [
  { en: 'Autism spectrum disorder', ko: '자폐 스펙트럼 장애' },
  { en: 'Attention deficit', ko: '주의력결핍 과잉행동장애' },
  { en: 'Schizophrenia', ko: '조현병' },
  { en: 'X-linked intellectual disability', ko: 'X 염색체 연관 지적장애' },
]
/** Second line of the longest name. */
const REST: Bilingual = { en: 'hyperactivity disorder', ko: '' }
/** Genes from Supplementary Table S1. The first of each list is also on another list. */
const GENES = [['RPL10', 'SHANK3'], ['DRD5', 'SNAP25'], ['DRD5', 'NRG1'], ['RPL10', 'MECP2']]

/** The middle group, then the group in the corner of each disorder. */
const GROUPS: Array<{ name: Bilingual; share: number[]; at: Spot; r: Spot }> = [
  { name: { en: 'Synaptic transmission', ko: '시냅스 전달' }, share: [0.27, 0.22, 0.31, 0.2], at: [240, 150], r: [70, 60] },
  { name: { en: 'Regulation of transcription', ko: '전사 조절' }, share: [0.35, 0.17, 0.16, 0.32], at: [74, 106], r: [66, 43] },
  { name: { en: 'Vesicle transport', ko: '소포 수송' }, share: [0.18, 0.49, 0.21, 0.12], at: [406, 106], r: [66, 43] },
  { name: { en: 'Cell cycle', ko: '세포 주기' }, share: [0.15, 0, 0.56, 0.29], at: [74, 198], r: [66, 43] },
  { name: { en: 'Intracellular signalling', ko: '세포 안 신호 전달' }, share: [0.27, 0.19, 0.16, 0.38], at: [406, 198], r: [66, 43] },
]
/** Groups elsewhere in the database that hold no candidate. */
const OTHERS = 5
const DRAWN = { middle: 15, corner: 10 }
const PARTNERS = { middle: 8, corner: 6 }

const MIDDLE: Spot = [240, 152]
const CORNERS: Spot[] = [[120, 94], [360, 94], [120, 246], [360, 246]]
const SMALL = 0.42
const PANEL = { x: [12, 254], y: 62, w: 214, h: 186 }

/** Start times in seconds. */
const NET = 4.2
const MERGE = 7.8
const TEST = 12.4
const RANDOM = TEST + 1.4
const BACK = 18.8
const GROUP = BACK + 1.4
const SHARED = GROUP + 1.4
const MIXES = SHARED + 2.4
const END = MIXES + 4.4

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

/** Genes drawn from the four lists for one group. Some are on two lists. */
function draw(group: number, random: Random): Protein[] {
  const { share } = GROUPS[group]
  for (;;) {
    const count = [0, 0, 0, 0]
    range(group ? DRAWN.corner : DRAWN.middle).forEach(() => {
      let u = random()
      count[share.findIndex((s) => (u -= s) < 0) & 3]++
    })
    // The leading list of a corner leads in the drawing, and the middle has genes from all four.
    const most = Math.max(...count)
    if (group ? count.filter((c) => c === most).length > 1 || count[group - 1] !== most : Math.min(...count) < 3) continue
    const out: Protein[] = []
    for (const [a, b, chance] of [[0, 3, 0.45], [0, 2, 0.15], [1, 2, 0.15]]) {
      if (count[a] && count[b] && random() < chance) {
        count[a]--
        count[b]--
        out.push({ lists: [a, b], group })
      }
    }
    return [...out, ...count.flatMap((c, d) => range(c).map(() => ({ lists: [d], group })))]
  }
}

/** Interactions in the database: many inside a group, few between groups, most of those with the middle. */
function interactions(proteins: Protein[], core: boolean[], random: Random): Link[] {
  const links: Link[] = []
  proteins.forEach((p, i) => {
    const same = range(i).filter((j) => proteins[j].group === p.group && core[j])
    // Every protein meets one that came before it, so a group is in one piece.
    const first = same.length ? same[Math.floor(random() * same.length)] : -1
    range(i).forEach((j) => {
      const q = proteins[j]
      if (!core[i] && !core[j]) return
      const chance = q.group === p.group ? 0.2 : p.group < GROUPS.length && q.group < GROUPS.length && p.group * q.group === 0 ? 0.016 : 0.002
      if (j === first || random() < chance) links.push([j, i])
    })
  })
  return links
}

/** Joins groups of proteins as long as modularity rises. Returns a group number for each protein. */
function communities(n: number, links: Link[]): number[] {
  const of = range(n)
  const ends = new Array(n).fill(0)
  const between = range(n).map(() => new Array(n).fill(0))
  links.forEach(([a, b]) => {
    ends[a]++
    ends[b]++
    between[a][b]++
    between[b][a]++
  })
  const alive = new Set(range(n))
  for (;;) {
    let best = { gain: 0, a: -1, b: -1 }
    for (const a of alive)
      for (const b of alive) {
        const gain = b > a && between[a][b] ? between[a][b] - (ends[a] * ends[b]) / (2 * links.length) : 0
        if (gain > best.gain) best = { gain, a, b }
      }
    const { a, b } = best
    if (a < 0) return of
    alive.delete(b)
    ends[a] += ends[b]
    for (const c of alive) between[a][c] = between[c][a] = between[a][c] + between[b][c]
    of.forEach((c, i) => c === b && (of[i] = a))
  }
}

/** Linked proteins pull each other and all push apart, inside the area that `hold` allows. */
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
  range(240).forEach((step) => {
    links.forEach(([a, b]) => {
      const s = step < 160 ? 0.03 : 0.004
      const [x, y] = [(at[b][0] - at[a][0]) * s, (at[b][1] - at[a][1]) * s]
      at[a][0] += x
      at[a][1] += y
      at[b][0] -= x
      at[b][1] -= y
    })
    push(step < 160 ? 2.2 * gap : gap, step < 160 ? 0.05 : 0.3)
    at.forEach((p, i) => (at[i] = hold(p)))
  })
  return at
}

/** Circle, triangle, diamond, square. The open shapes leave room for a filled one inside. */
function shape(d: number, [x, y]: Spot, s: number, color: string, opacity = 1): string {
  const path =
    d === 0
      ? `M${n1(x - 0.8 * s)} ${n1(y)}a${n1(0.8 * s)} ${n1(0.8 * s)} 0 1 0 ${n1(1.6 * s)} 0a${n1(0.8 * s)} ${n1(0.8 * s)} 0 1 0 ${n1(-1.6 * s)} 0z`
      : d === 1
        ? `M${n1(x)} ${n1(y - s)}L${n1(x + s)} ${n1(y + 0.8 * s)}H${n1(x - s)}z`
        : d === 2
          ? `M${n1(x)} ${n1(y - 1.5 * s)}L${n1(x + 1.5 * s)} ${n1(y)}L${n1(x)} ${n1(y + 1.5 * s)}L${n1(x - 1.5 * s)} ${n1(y)}z`
          : box(x - 1.15 * s, y - 1.15 * s, 2.3 * s, 2.3 * s)
  const paint = d < 2 ? `fill="${color}"` : `fill="${COLOR.bg}" stroke="${color}" stroke-width="${n1(clamp(0.32 * s, 1.1, 1.7))}"`
  return opacity <= 0 ? '' : `<path d="${path}" ${paint}${opacity < 1 ? ` opacity="${opacity.toFixed(2)}"` : ''}/>`
}
/** Open shapes come first, so that a filled one stays visible inside. */
const LAYERS = [2, 3, 0, 1]

function build(random: Random) {
  for (;;) {
    const candidates = range(GROUPS.length).flatMap((g) => draw(g, random))
    const partners = GROUPS.flatMap((_, g) => range(g ? PARTNERS.corner : PARTNERS.middle).map((): Protein => ({ lists: [], group: g })))
    const rest = range(OTHERS).flatMap((g) => range(DRAWN.corner + PARTNERS.corner).map((): Protein => ({ lists: [], group: GROUPS.length + g })))
    const database = [...candidates, ...partners, ...rest]
    const shown = candidates.length + partners.length
    const all = interactions(database, database.map((_, i) => i < candidates.length || i >= shown), random)
    const links = all.filter(([, b]) => b < shown)

    const found = communities(shown, links)
    const same = database.slice(0, shown).every((p, i, list) => found[i] === found[list.findIndex((q) => q.group === p.group)])
    if (!same || new Set(found).size !== GROUPS.length) continue
    const touching = range(GROUPS.length).slice(1).every((g) => links.filter(([a, b]) => database[a].group * database[b].group === 0 && database[a].group + database[b].group === g).length >= 2)
    if (!touching) continue

    const picked = shuffle(range(database.length), random).slice(0, candidates.length)
    const inside = links.filter(([, b]) => b < candidates.length)
    const chance = all.flatMap(([a, b]): Link[] => {
      const [i, j] = [picked.indexOf(a), picked.indexOf(b)]
      return i < 0 || j < 0 ? [] : [[i, j]]
    })
    return { proteins: database.slice(0, shown), candidates: candidates.length, links, inside, chance }
  }
}

export function create(random: Random): Scene {
  const { proteins, candidates, links, inside, chance } = build(random)

  const start = proteins.map(({ group }): Spot => {
    const { at, r } = GROUPS[group]
    const [a, d] = [2 * Math.PI * random(), Math.sqrt(random())]
    return [at[0] + r[0] * d * Math.cos(a), at[1] + r[1] * d * Math.sin(a)]
  })
  const place: Spot[] = []
  GROUPS.forEach(({ at, r }, g) => {
    const own = range(proteins.length).filter((i) => proteins[i].group === g)
    const local = links.flatMap(([a, b]): Link[] => (own.includes(a) && own.includes(b) ? [[own.indexOf(a), own.indexOf(b)]] : []))
    const hold = (p: Spot): Spot => {
      const s = Math.min(1, 1 / Math.hypot((p[0] - at[0]) / (r[0] - 10), (p[1] - at[1]) / (r[1] - 9)))
      return [at[0] + (p[0] - at[0]) * s, at[1] + (p[1] - at[1]) * s]
    }
    settle(own.map((i) => start[i]), local, 21, hold).forEach((p, k) => (place[own[k]] = p))
  })
  /** The two sides of the comparison are laid out in the same way. */
  const panel = (side: number, list: Link[]) =>
    settle(
      range(candidates).map((): Spot => [PANEL.x[side] + PANEL.w * random(), PANEL.y + PANEL.h * random()]),
      list, 17,
      ([x, y]) => [clamp(x, PANEL.x[side] + 9, PANEL.x[side] + PANEL.w - 9), clamp(y, PANEL.y + 9, PANEL.y + PANEL.h - 9)]
    )
  const left = panel(0, inside)
  const right = panel(1, chance)

  /** The network of each disorder: its candidates, their partners and the links between them. */
  const own = NAMES.map((_, d) => {
    const list = links.filter(([a, b]) => [a, b].some((i) => proteins[i].lists.includes(d)))
    const members = range(candidates).filter((i) => proteins[i].lists.includes(d))
    return { list, members, others: [...new Set(list.flat())].filter((i) => !members.includes(i)) }
  })

  const strokes = (list: Link[], at: (i: number) => Spot) =>
    list.map(([a, b]) => `M${at(a).map(n1).join(' ')}L${at(b).map(n1).join(' ')}`).join('')

  function separate(time: number): string {
    if (time >= MERGE + 2) return ''
    const m = phaseInOut(time, MERGE, MERGE + 1.8)
    const scale = mix(SMALL, 1, m)
    const at = (d: number) => (i: number): Spot => [
      mix(CORNERS[d][0], MIDDLE[0], m) + (place[i][0] - MIDDLE[0]) * scale,
      mix(CORNERS[d][1], MIDDLE[1], m) + (place[i][1] - MIDDLE[1]) * scale,
    ]
    const linked = phaseOut(time, NET + 0.5, NET + 1.6)
    const size = mix(3.6, 5, m)
    const headerOp = 1 - phaseOut(time, MERGE - 0.1, MERGE + 0.4)
    return (
      fade(headerOp * 0.55, line('M240 6V294M8 152H472', COLOR.faint, 0.9)) +
      fade(linked, line(own.map(({ list }, d) => strokes(list, at(d))).join(''), COLOR.dim, mix(0.7, 0.9, m))) +
      fade(phaseOut(time, NET, NET + 0.8), dots(own.flatMap(({ others }, d) => others.map(at(d))), mix(1.5, 2.3, m), COLOR.soft)) +
      LAYERS.map((d) => own[d].members.map((i, k) => shape(d, at(d)(i), size, COLOR.ink, phaseOut(time, 0.5 + 0.3 * d + 0.08 * k, 0.8 + 0.3 * d + 0.08 * k))).join('')).join('') +
      fade(
        headerOp,
        NAMES.map((name, d) => {
          const x = d % 2 ? 254 : 12
          const y = d < 2 ? 15 : 167
          const shared = phaseOut(time, 2.6, 3.1)
          return (
            shape(d, [x + 5, y - 4], 4.6, COLOR.ink) +
            label(x + 17, y, name, { color: COLOR.ink, role: 'head' }) +
            label(x + 68, y, GENES[d][0], { color: shared > 0.5 ? COLOR.pink : COLOR.soft, role: 'meta' }) +
            label(x + 120, y, `${GENES[d][1]}, …`, { role: 'meta' }) +
            label(x, y + 17, FULL[d], { role: 'meta' }) +
            (d === 1 ? label(x, y + 32, REST, { role: 'meta' }) : '')
          )
        }).join('')
      )
    )
  }

  function together(time: number): string {
    if (time < MERGE + 2) return ''
    const apart = phaseInOut(time, TEST, TEST + 1.2) - phaseInOut(time, BACK, BACK + 1.2)
    const at = (i: number): Spot => (i < candidates ? [mix(place[i][0], left[i][0], apart), mix(place[i][1], left[i][1], apart)] : place[i])
    const grouped = phaseOut(time, GROUP, GROUP + 0.8)
    const pink = phaseOut(time, SHARED, SHARED + 0.6)
    const lead = (g: number) => phaseOut(time, MIXES + 0.6 * (g - 1), MIXES + 0.6 * g)
    const within = ([a, b]: Link) => proteins[a].group === 0 && proteins[b].group === 0
    const color = (i: number, d: number) => {
      const { group } = proteins[i]
      if (group === 0) return pink > 0.5 ? COLOR.pink : COLOR.ink
      return lead(group) > 0.5 && d !== group - 1 ? COLOR.dim : COLOR.ink
    }
    const rest = links.filter(([, b]) => b >= candidates)
    return (
      GROUPS.map(({ at: [x, y], r }, g) =>
        fade(
          grouped,
          `<ellipse cx="${x}" cy="${y}" rx="${r[0]}" ry="${r[1]}" fill="${g || !pink ? COLOR.faint : COLOR.pink}" fill-opacity="${g ? 0.35 : n1(mix(0.35, 0.2, pink))}" stroke="${g || pink < 0.5 ? COLOR.dim : COLOR.pink}" stroke-width="1.2"/>`
        )
      ).join('') +
      line(strokes(inside.filter((l) => !within(l)), at), COLOR.dim, 0.9) +
      line(strokes(inside.filter(within), at), pink > 0.5 ? COLOR.pink : COLOR.dim, 0.9, pink > 0.5 ? 'opacity="0.7"' : '') +
      fade(1 - apart * 1.6, line(strokes(rest, at), COLOR.dim, 0.9) + dots(place.slice(candidates), 2.3, COLOR.soft)) +
      LAYERS.map((d) => own[d].members.map((i) => shape(d, at(i), 5, color(i, d))).join('')).join('') +
      fade(
        pink,
        label(240, 64, GROUPS[0].name, { anchor: 'middle', color: COLOR.pink, extra: HALO, role: 'head' }) +
          label(240, 81, { en: 'genes from all four', ko: '네 목록의 유전자' }, { anchor: 'middle', color: COLOR.pink, extra: HALO, role: 'meta' })
      ) +
      GROUPS.slice(1).map(({ name }, d) => {
        const [x, anchor] = d % 2 ? [472, 'end' as const] : [8, 'start' as const]
        const y = d < 2 ? 39 : 256
        const most = { en: `${NAMES[d]}: largest share`, ko: `${NAMES[d]}의 비중이 가장 큼` }
        return fade(lead(d + 1), label(x, y, name, { anchor, color: COLOR.ink, extra: HALO }) + label(x, y + 16, most, { anchor, extra: HALO, role: 'meta' }))
      }).join('')
    )
  }

  function comparison(time: number): string {
    const seen = phaseOut(time, TEST + 0.6, TEST + 1.2) * (1 - phaseOut(time, BACK - 0.1, BACK + 0.4))
    if (seen <= 0) return ''
    const linked = phaseOut(time, RANDOM + 1, RANDOM + 1.8)
    const count = phaseOut(time, RANDOM + 1.8, RANDOM + 2.8)
    const most = Math.max(inside.length, chance.length)
    const bars = [inside, chance].map((list, side) => {
      const x = PANEL.x[side]
      const name = { en: 'Links', ko: '연결 수' }
      return label(x, 276, name, { role: 'meta' }) + line(`M${x + 54} 272h${n1(150 * count * (list.length / most) + 0.1)}`, side ? COLOR.soft : COLOR.pink, 7)
    })
    return fade(
      seen,
      `<rect x="${PANEL.x[0]}" y="${PANEL.y}" width="${PANEL.w}" height="${PANEL.h}" rx="5" fill="${COLOR.faint}" fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"/>` +
        `<rect x="${PANEL.x[1]}" y="${PANEL.y}" width="${PANEL.w}" height="${PANEL.h}" rx="5" fill="${COLOR.faint}" fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"/>` +
        label(PANEL.x[0], 48, { en: 'Proteins of candidate genes', ko: '후보 유전자의 단백질' }, { color: COLOR.ink, role: 'head' }) +
        fade(
          phaseOut(time, RANDOM, RANDOM + 0.6),
          label(PANEL.x[1], 48, { en: 'Same number at random', ko: '같은 수를 무작위로 고름' }, { color: COLOR.ink, role: 'head' }) +
            fade(linked, line(strokes(chance, (i) => right[i]), COLOR.dim, 0.9)) +
            dots(right, 3.8, COLOR.soft)
        ) +
        fade(phaseOut(time, RANDOM + 1.6, RANDOM + 2), bars.join(''))
    )
  }

  /** What the shapes, dots and lines are. */
  function key(time: number): string {
    const names = phaseOut(time, MERGE + 0.4, MERGE + 1)
    const plain = names * (1 - phaseOut(time, TEST, TEST + 0.5)) + phaseOut(time, BACK + 0.6, BACK + 1.2)
    return (
      fade(
        names,
        label(8, 15, { en: 'Linked to', ko: '관련 진단' }, { role: 'meta' }) +
          NAMES.map((name, d) => shape(d, [98 + 98 * d, 11], 4.6, COLOR.ink) + label(110 + 98 * d, 15, name, { color: COLOR.ink, role: 'meta' })).join('')
      ) +
      fade(
        plain,
        dots([[13, 290]], 2.3, COLOR.soft) + label(22, 294, { en: 'Other protein', ko: '그 밖의 단백질' }, { role: 'meta' }) +
          line('M138 290h22', COLOR.soft, 1.2) + label(167, 294, { en: 'They interact', ko: '서로 상호작용' }, { role: 'meta' }) +
          shape(3, [286, 290], 5, COLOR.ink) + shape(0, [286, 290], 5, COLOR.ink) + label(299, 294, { en: 'Gene on two lists', ko: '두 목록에 있는 유전자' }, { role: 'meta' })
      )
    )
  }

  return {
    seconds: END,
    draw: (time) => separate(time) + together(time) + comparison(time) + key(time),
    caption(time) {
      if (time < NET) return { en: 'Candidate gene lists for four conditions; some genes overlap', ko: '네 진단의 후보 유전자 목록, 두 목록에 함께 있는 유전자도 있음' }
      if (time < MERGE) return { en: 'Lines join proteins that interact: one network for each list', ko: '상호작용하는 단백질을 선으로 이은 목록별 연결망' }
      if (time < TEST) return { en: 'Laid over each other, the four networks become one', ko: '네 연결망을 겹쳐 얻은 하나의 연결망' }
      if (time < BACK) return { en: 'More links than among proteins picked at random', ko: '무작위로 고른 단백질보다 더 많은 연결' }
      if (time < SHARED) return { en: 'Inside it, groups of proteins that are closely linked', ko: '연결망 안에서 서로 촘촘히 이어진 단백질 무리' }
      if (time < MIXES) return { en: 'Signals between nerve cells: a group with genes from all four', ko: '신경세포 사이의 신호를 맡은 무리, 네 목록의 유전자가 모두 있음' }
      return { en: 'One network: synapse group holds all four, other mixes differ', ko: '하나의 연결망, 시냅스 무리에는 네 목록이 모두 있고 다른 무리는 비중이 다름' }
    },
  }
}
