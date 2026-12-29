/**
 * A single-cell atlas of the human brain over a lifetime, after BTS (Kim, Lee et al., 2024).
 *
 * Eight synthetic studies measure cells of donors of different ages. Each study shifts its
 * cells by an unknown amount. The shift is estimated by matching every cell with the most
 * similar cell of the studies aligned before it, and is then removed. As in the paper, the
 * genes that are more active in each cell type are compared with lists of genes linked to
 * a condition (one-sided Fisher's exact test, Bonferroni correction), and the mean activity
 * per donor is smoothed over age by local regression. Only five of the paper's cell types
 * are drawn. The two genes at the end stand for an autism gene that is active early and for
 * one that rises in neurons before birth.
 */
import {
  COLOR, HALO, area, clamp, dots, label, line, mean, mix, n1, normal, phase, phaseInOut, phaseOut, placeMotif,
  range, shuffle, type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_BRAIN_ADULT, MOTIF_BRAIN_FETAL } from './motifs/brain'

const DEFS = MOTIF_BRAIN_FETAL + MOTIF_BRAIN_ADULT

/** Ages run from 0 (early pregnancy) over birth to 1 (old age); pregnancy is drawn wider than its length. */
const BIRTH = 0.42
const DONORS = 10
const CELLS = 7
/** Range of ages in each study. The first one covers all ages, and the others are aligned to it. */
const STUDIES = [[0, 1], [0, 0.3], [0.02, 0.4], [0.12, 0.42], [0.2, 0.9], [0.4, 1], [0.5, 1], [0.6, 1]]

const TYPES: Array<{ name: Bilingual; x: number; y: number }> = [
  { name: { en: 'Progenitors', ko: '전구세포' }, x: 0.13, y: 0.97 },
  { name: { en: 'Young neurons', ko: '어린 신경세포' }, x: 0.25, y: 0.2 },
  { name: { en: 'Neurons', ko: '신경세포' }, x: 0.78, y: 0.32 },
  { name: { en: 'Immune cells', ko: '면역세포' }, x: 0.84, y: 0.97 },
  { name: { en: 'Myelin cells', ko: '수초 세포' }, x: 0.5, y: 0.97 },
]

const LISTS: Array<{ name: Bilingual; target: number; size: number }> = [
  { name: { en: 'Autism genes', ko: '자폐 유전자' }, target: 2, size: 18 },
  { name: { en: "Alzheimer's genes", ko: '알츠하이머병 유전자' }, target: 3, size: 15 },
  { name: { en: "Parkinson's genes", ko: '파킨슨병 유전자' }, target: 4, size: 15 },
]
const GENES = 90

const WIDE = { x: 44, y: 22, w: 392, h: 150 }
const NARROW = { x: 14, w: 306 }
/** The map stands this much lower until the ages appear under it. */
const LOWER = 36
const PANEL = { x: 12, y: 14, w: 104, h: 100, stepX: 117.5, stepY: 134 }
const AXIS = { left: 16, right: 464, y: 262, top: 208 }
const SIDE = 338
const LEVELS = 6

/** Start times in seconds. */
const STACK = 1.9
const ALIGN = 4.2
const AGES = 6.6
const SWEEP = [7.4, 12.2]
const LINKED = 13
const EACH = 2.2
const WHEN = LINKED + 3 * EACH
const END = 24.2

const logistic = (v: number) => 1 / (1 + Math.exp(-v))

/** How common each cell type is at an age. */
const shares = (age: number) => [
  logistic((0.17 - age) / 0.025),
  1.1 * Math.exp(-(((age - 0.17) / 0.075) ** 2)),
  1.3 * logistic((age - 0.25) / 0.03),
  0.05 + 0.5 * logistic((age - 0.45) / 0.05),
  0.6 * logistic((age - 0.44) / 0.04),
]

function pick(weights: number[], random: Random): number {
  let left = random() * weights.reduce((a, b) => a + b, 0)
  return Math.max(0, weights.findIndex((w) => (left -= w) < 0))
}

function poisson(rate: number, random: Random): number {
  const limit = Math.exp(-rate)
  let count = 0
  for (let p = random(); p > limit; p *= random()) count++
  return count
}

/** Where a cell lies on the map. Neurons end in two arms, as excitatory and inhibitory neurons do. */
function place(type: number, random: Random): [number, number] {
  const near = () => clamp(normal(random), -2.2, 2.2)
  const spread = (x: number, y: number, sx: number, sy = sx): [number, number] => [x + sx * near(), y + sy * near()]
  if (type === 0) return spread(0.13, 0.72, 0.034, 0.075)
  if (type === 1) {
    const t = random()
    return spread(mix(0.22, 0.4, t), mix(0.5, 0.36, t), 0.02, 0.05)
  }
  if (type === 2) {
    const t = random()
    const upper = random() < 0.55
    return spread(mix(0.52, 0.86, t), upper ? mix(0.28, 0.11, t) : mix(0.4, 0.56, t), 0.018, 0.035)
  }
  return type === 3 ? spread(0.84, 0.83, 0.026, 0.05) : spread(0.5, 0.79, 0.045, 0.06)
}

/** Probability of at least `both` shared genes when `drawn` genes are drawn from `total`, of which `marked` are marked. */
function fisher(both: number, drawn: number, marked: number, total: number): number {
  const choose = (n: number, k: number) => range(k).reduce((s, i) => s + Math.log((n - i) / (i + 1)), 0)
  let p = 0
  for (let k = both; k <= Math.min(drawn, marked); k++)
    if (drawn - k <= total - marked) p += Math.exp(choose(marked, k) + choose(total - marked, drawn - k) - choose(total, drawn))
  return p
}

/** Local linear regression with tricube weights over the nearest `span` of the points. */
function smooth(points: Array<[number, number]>, at: number, span: number): number {
  const near = [...points].sort((a, b) => Math.abs(a[0] - at) - Math.abs(b[0] - at)).slice(0, Math.ceil(span * points.length))
  const reach = Math.abs(near[near.length - 1][0] - at) + 1e-6
  const w = near.map(([x]) => (1 - (Math.abs(x - at) / reach) ** 3) ** 3)
  const sum = (f: (x: number, y: number) => number) => near.reduce((s, [x, y], i) => s + w[i] * f(x - at, y), 0)
  const [s0, s1, s2, t0, t1] = [sum(() => 1), sum((x) => x), sum((x) => x * x), sum((_, y) => y), sum((x, y) => x * y)]
  return Math.max(0, (s2 * t0 - s1 * t1) / (s0 * s2 - s1 * s1 + 1e-9))
}

function simulate(random: Random) {
  // Genes: most have a home cell type where they are more active.
  const home = shuffle(range(GENES).map((g) => g % 6), random)
  const base = home.map(() => 0.35 + 0.7 * random())
  const lists = LISTS.map(({ target, size }) => {
    const inside = Math.round(0.6 * size)
    const own = shuffle(range(GENES).filter((g) => home[g] === target), random).slice(0, inside)
    return [...own, ...shuffle(range(GENES).filter((g) => home[g] !== target), random).slice(0, size - own.length)]
  })

  const turn = random() * 2 * Math.PI
  const shift = STUDIES.map((_, s): [number, number] => {
    if (!s) return [0, 0]
    const angle = turn + 2.4 * s
    const far = 0.8 + 0.2 * random()
    return [0.13 * far * Math.cos(angle), 0.13 * far * Math.sin(angle)]
  })
  const donors = STUDIES.flatMap(([from, to], study) =>
    range(DONORS).map((d) => ({ study, age: mix(from, to, clamp((d + 0.5 + 0.35 * normal(random)) / DONORS)) }))
  )
  const cells = donors.flatMap(({ study, age }) =>
    range(CELLS).map(() => {
      const type = pick(shares(age), random)
      const [x, y] = place(type, random)
      const counts = home.map((h, g) => Math.log1p(poisson(base[g] * (h === type ? 3.4 : h === 2 && type === 1 ? 1.5 : 1), random)))
      return { study, age, type, counts, x: x + shift[study][0], y: y + shift[study][1] }
    })
  )

  // Remove the shift of one study after another. Cells are matched within the type whose marker genes are most active.
  const kinds = cells.map((c) => {
    const totals = TYPES.map(() => 0)
    home.forEach((h, g) => {
      if (h < TYPES.length) totals[h] += c.counts[g]
    })
    return range(TYPES.length).reduce((a, b) => (totals[b] > totals[a] ? b : a))
  })
  const aligned = cells.map(({ x, y }): [number, number] => [x, y])
  STUDIES.forEach((_, study) => {
    if (!study) return
    const own = range(cells.length).filter((i) => cells[i].study === study)
    const done = TYPES.map((_, t) => range(cells.length).filter((i) => cells[i].study < study && kinds[i] === t))
    for (let step = 0; step < 10; step++) {
      let dx = 0
      let dy = 0
      for (const i of own) {
        const [x, y] = aligned[i]
        let best = i
        let least = Infinity
        for (const j of done[kinds[i]]) {
          const d = (x - aligned[j][0]) ** 2 + (y - aligned[j][1]) ** 2
          if (d < least) [best, least] = [j, d]
        }
        dx += (aligned[best][0] - x) / own.length
        dy += (aligned[best][1] - y) / own.length
      }
      for (const i of own) aligned[i] = [aligned[i][0] + dx, aligned[i][1] + dy]
      if (Math.hypot(dx, dy) < 0.001) break
    }
  })
  const left = STUDIES.map((_, s) => {
    const i = cells.findIndex((c) => c.study === s)
    return Math.hypot(aligned[i][0] - cells[i].x + shift[s][0], aligned[i][1] - cells[i].y + shift[s][1])
  })

  // Genes more active in each type than in all other cells, and their overlap with each list.
  const active = TYPES.map((_, t) => {
    const groups = [cells.filter((c) => c.type === t), cells.filter((c) => c.type !== t)]
    return range(GENES).filter((g) => {
      const [a, b] = groups.map((group) => {
        let sum = 0
        let squares = 0
        for (const c of group) {
          sum += c.counts[g]
          squares += c.counts[g] ** 2
        }
        const m = sum / group.length
        return { mean: m, error: (squares / group.length - m * m) / group.length }
      })
      return a.mean - b.mean > 0.2 && a.mean - b.mean > 3.5 * Math.sqrt(a.error + b.error)
    })
  })
  const tests = TYPES.length * LISTS.length
  const enriched = lists.map((list) =>
    active.map((genes) => fisher(genes.filter((g) => list.includes(g)).length, genes.length, list.length, GENES) * tests < 0.05)
  )

  // Mean activity of each list per cell, averaged with the cells close to it on the map.
  const near = aligned.map(([x, y]) =>
    range(cells.length).filter((j) => (x - aligned[j][0]) ** 2 + (y - aligned[j][1]) ** 2 < 0.045 ** 2)
  )
  const score = lists.map((list) => {
    const own = cells.map((c) => mean(list.map((g) => c.counts[g])))
    const even = near.map((group) => mean(group.map((j) => own[j])))
    const order = [...even].sort((a, b) => a - b)
    const [low, high] = [order[Math.floor(0.3 * order.length)], order[Math.floor(0.95 * order.length)]]
    return even.map((v) => clamp((v - low) / (high - low)))
  })

  // Two autism genes in the cells on the way to neurons: mean count per donor.
  const rates = [
    (age: number) => 0.25 + 2 * logistic((0.17 - age) / 0.035),
    (age: number) => 0.2 + 2.1 * logistic((age - 0.32) / 0.022),
  ]
  const donorMeans = rates.map((rate) =>
    donors.map(({ age }): [number, number] => [age, mean(range(24).map(() => poisson(rate(age), random)))])
  )

  const clear =
    left.every((d) => d < 0.055) &&
    TYPES.every((_, t) => cells.filter((c) => c.type === t).length >= 30) &&
    enriched.every((row, l) => row.every((yes, t) => yes === (t === LISTS[l].target)))
  return { donors, cells, aligned, enriched, score, donorMeans, clear }
}

export function create(random: Random): Scene {
  let sim = simulate(random)
  for (let i = 0; i < 60 && !sim.clear; i++) sim = simulate(random)
  const { donors, cells, aligned, enriched, score, donorMeans } = sim

  const ageX = (age: number) => mix(AXIS.left, AXIS.right, age)
  const curves = donorMeans.map((points) => range(91).map((k): [number, number] => [k / 90, smooth(points, k / 90, 0.2)]))
  const top = Math.max(...donorMeans.flat().map((p) => p[1]))
  const activityY = (v: number) => mix(AXIS.y - 5, AXIS.top, v / top)
  const appear = cells.map(() => random())

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

  const frame = (time: number) => {
    const s = phaseInOut(time, LINKED - 0.7, LINKED)
    return { x: mix(WIDE.x, NARROW.x, s), y: WIDE.y + LOWER * (1 - phaseInOut(time, AGES - 0.4, AGES + 0.3)), w: mix(WIDE.w, NARROW.w, s) }
  }
  const panel = (study: number) => ({ x: PANEL.x + (study % 4) * PANEL.stepX, y: PANEL.y + Math.floor(study / 4) * PANEL.stepY })

  /** The list shown at this time. The first one returns at the end. */
  const shownList = (time: number) => (time >= WHEN ? 0 : clamp(Math.floor((time - LINKED) / EACH), 0, LISTS.length - 1))

  function at(i: number, time: number): [number, number] {
    const { x, y, w } = frame(time)
    const align = phaseInOut(time, ALIGN, ALIGN + 1.5)
    const u = mix(cells[i].x, aligned[i][0], align)
    const v = mix(cells[i].y, aligned[i][1], align)
    const fly = phaseInOut(time, STACK + 0.06 * cells[i].study, STACK + 0.06 * cells[i].study + 1.1)
    const own = panel(cells[i].study)
    return [
      mix(own.x + PANEL.w * mix(0.1, 0.92, u), x + w * u, fly),
      mix(own.y + PANEL.h * mix(0.14, 0.86, v), y + WIDE.h * v, fly),
    ]
  }

  function map(time: number): string {
    const white = range(LEVELS + 1).map((): Array<[number, number]> => [])
    const pink = range(LEVELS + 1).map((): Array<[number, number]> => [])
    const age = mix(-0.08, 1.12, clamp((time - SWEEP[0]) / (SWEEP[1] - SWEEP[0])))
    const sweeping = phase(time, SWEEP[0] - 0.6, SWEEP[0]) * (1 - phase(time, SWEEP[1], SWEEP[1] + 0.5))
    const linked = phase(time, LINKED, LINKED + 0.5)
    const l = shownList(time)
    const start = time >= WHEN ? WHEN : LINKED + l * EACH
    const glow = time >= LINKED ? phase(time, start + 0.1, start + 0.6) * (time >= WHEN ? 1 : 1 - phase(time, start + EACH - 0.25, start + EACH)) : 0
    cells.forEach((c, i) => {
      if (time < 0.15 + 0.8 * appear[i]) return
      const p = at(i, time)
      const near = Math.exp(-(((c.age - age) / 0.055) ** 2))
      const light = mix(mix(0.62, mix(0.13, 1, near), sweeping), 0.24, linked)
      const s = glow * score[l][i]
      white[Math.round(LEVELS * light * (1 - s))].push(p)
      if (s > 0) pink[Math.round(LEVELS * s)].push(p)
    })
    const paint = (groups: Array<Array<[number, number]>>, color: string) =>
      groups.map((g, k) => (k ? dots(g, 1.9, color, `opacity="${(k / LEVELS).toFixed(2)}"`) : '')).join('')
    return paint(white, COLOR.ink) + paint(pink, COLOR.pink)
  }

  function studies(time: number): string {
    return STUDIES.map((_, s) => {
      const { x, y } = panel(s)
      const shown = phaseOut(time, 0, 0.4) * (1 - phaseOut(time, STACK + 0.06 * s, STACK + 0.06 * s + 0.4))
      return fade(
        shown,
        `<rect x="${n1(x)}" y="${n1(y)}" width="${PANEL.w}" height="${PANEL.h}" rx="4" fill="${COLOR.faint}" fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"/>` +
          label(x + PANEL.w / 2, y + PANEL.h + 15, { en: `Study ${s + 1}`, ko: `연구 ${s + 1}` }, { anchor: 'middle', role: 'meta' })
      )
    }).join('')
  }

  function names(time: number): string {
    const { x, y, w } = frame(time)
    const l = shownList(time)
    const found = time >= LINKED + 0.6 && (time >= WHEN || time < LINKED + (l + 1) * EACH - 0.1)
    return fade(
      phaseOut(time, ALIGN + 1.4, ALIGN + 1.9),
      TYPES.map((t, i) =>
        label(x + w * t.x, y + WIDE.h * t.y + 9, t.name, {
          anchor: 'middle', extra: HALO, color: found && enriched[l][i] ? COLOR.pink : COLOR.ink,
        })
      ).join('')
    )
  }

  /** Each list of genes with the cell type that passed the test. */
  function results(time: number): string {
    const divider = fade(phaseOut(time, LINKED - 0.2, LINKED + 0.3), line(`M${SIDE - 11} 24V176`, COLOR.faint, 0.9))
    return divider + LISTS.map(({ name }, l) => {
      const start = LINKED + l * EACH
      const y = 40 + 48 * l
      const on = l === shownList(time)
      const types = TYPES.filter((_, t) => enriched[l][t])
      const join = (key: 'en' | 'ko') => types.map((t) => t.name[key]).join(', ')
      return (
        fade(phaseOut(time, start, start + 0.4), label(SIDE, y, name, { color: on ? COLOR.ink : COLOR.soft, role: on ? 'head' : 'label' })) +
        fade(
          phaseOut(time, start + 0.6, start + 1),
          area(`M${SIDE + 1} ${y + 8}v5h7`, 'none', `stroke="${COLOR.dim}"`) +
            label(SIDE + 14, y + 18, { en: join('en'), ko: join('ko') }, { color: on ? COLOR.pink : COLOR.soft, role: 'meta' })
        )
      )
    }).join('')
  }

  function ages(time: number): string {
    const shown = phaseOut(time, AGES, AGES + 0.5)
    if (shown <= 0) return ''
    const age = (time - SWEEP[0]) / (SWEEP[1] - SWEEP[0])
    const birth = ageX(BIRTH)
    const marks = donors.map((d) => `M${n1(ageX(d.age))} ${AXIS.y - 4}v-8`).join('')
    const donor = 1 - phaseOut(time, WHEN - 0.3, WHEN + 0.1)
    let out =
      line(`M${AXIS.left} ${AXIS.y}H${AXIS.right}`, COLOR.dim) +
      line(`M${n1(birth)} ${AXIS.y - 3}v6`, COLOR.ink, 1.2) +
      placeMotif('m-brain-fetal', 26, 276, 0.052, { opacity: 0.72 }) +
      placeMotif('m-brain-adult', 454, 276, 0.052, { opacity: 0.72 }) +
      label(42, 279, { en: 'Early pregnancy', ko: '임신 초기' }, { role: 'meta' }) +
      label(birth, 279, { en: 'Birth', ko: '출생' }, { anchor: 'middle', color: COLOR.ink, role: 'meta' }) +
      label(438, 279, { en: 'Old age', ko: '노년' }, { anchor: 'end', role: 'meta' }) +
      fade(donor, line(marks, COLOR.soft, 1.1) + label(AXIS.left, 235, { en: 'Each mark: one donor', ko: '눈금 하나: 기증자 한 명' }, { role: 'meta' }))
    if (age > 0 && age < 1) {
      const x = n1(mix(AXIS.left, AXIS.right, age))
      out += line(`M${x} ${AXIS.y - 16}V${AXIS.y + 3}`, COLOR.pink, 1.8) + `<circle cx="${x}" cy="${AXIS.y - 16}" r="3" fill="${COLOR.pink}"/>`
    }
    return fade(shown, out)
  }

  /** Activity of the two autism genes over age. */
  function timing(time: number): string {
    if (time < WHEN) return ''
    const colors = [COLOR.ink, COLOR.pink]
    const birth = ageX(BIRTH)
    let out =
      `<rect x="${AXIS.left}" y="${AXIS.top - 2}" width="${AXIS.right - AXIS.left}" height="${AXIS.y - AXIS.top}" rx="3" fill="${COLOR.faint}" fill-opacity="0.12"/>` +
      line(`M${n1(birth)} ${AXIS.top}V${AXIS.y - 4}`, COLOR.dim, 1, 'stroke-dasharray="2 3"')
    colors.forEach((color, g) => {
      const start = WHEN + 0.5 + 1.6 * g
      const reach = phaseOut(time, start, start + 1.7)
      if (reach <= 0) return
      out += dots(donorMeans[g].filter(([age]) => age <= reach).map(([age, v]) => [ageX(age), activityY(v)]), 1.3, color, 'opacity="0.4"')
      out += line(
        curves[g].filter(([age]) => age <= reach).map(([age, v], k) => `${k ? 'L' : 'M'}${n1(ageX(age))} ${n1(activityY(v))}`).join(''),
        color, 2
      )
    })
    out += fade(phaseOut(time, WHEN + 1, WHEN + 1.5), label(AXIS.left, 200, { en: 'Autism gene active early', ko: '일찍 활발한 자폐 유전자' }, { color: COLOR.ink, role: 'meta' }))
    out += fade(
      phaseOut(time, WHEN + 2.6, WHEN + 3.1),
      label(AXIS.right, 200, { en: 'Autism gene rising before birth', ko: '출생 전에 활발해지는 자폐 유전자' }, { anchor: 'end', color: COLOR.pink, role: 'meta' })
    )
    return fade(phaseOut(time, WHEN, WHEN + 0.4), out)
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') + studies(time) + map(time) + names(time) + results(time) + ages(time) + timing(time),
    caption(time) {
      if (time < STACK) return { en: 'Brain cells measured in eight separate studies', ko: '여덟 편의 연구에서 따로 측정한 뇌세포' }
      if (time < ALIGN) return { en: 'The same types of cells, out of place from study to study', ko: '같은 종류여도 연구마다 위치가 어긋난 세포' }
      if (time < AGES) return { en: 'One map after correcting the differences between studies', ko: '연구 사이의 차이를 보정해 만든 하나의 지도' }
      if (time < LINKED - 0.3) return { en: 'Cells present at each age, from early pregnancy to old age', ko: '임신 초기부터 노년까지 시기마다 나타나는 세포' }
      if (time < WHEN) return { en: 'Cell types where the genes linked to each condition stand out', ko: '관련 유전자가 특히 활발한 세포의 종류' }
      return { en: 'Autism genes that are active at different ages', ko: '활발한 시기가 서로 다른 자폐 유전자' }
    },
  }
}
