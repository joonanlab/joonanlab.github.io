/**
 * One disease with different genetic make-ups, after the cumulative effects model of the Korean
 * Alzheimer's genome study (Kim et al., 2025).
 *
 * A glass of water is a person's liability. Ice cubes are the variants a person is born with, and
 * a larger cube is a larger effect. The cubes fall, float and push each other, and the water rises
 * by the volume under water. One large cube, a few medium ones or many small ones all lift it over
 * the line of diagnosis. Synthetic people then draw medium and small variants at random, and five of
 * those over the line join the first three glasses, in order from large cubes to small ones. At the
 * end the water fades and leaves the cubes: one disease, a different genetic make-up in each person.
 * The sizes and numbers of cubes are not estimates from the paper.
 */
import {
  COLOR, HALO, area, box, clamp, dots, label, line, mix, n1, phase, phaseInOut, phaseOut, placeMotif, range,
  type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_BRAIN_ADULT } from './motifs/brain'

const DEFS = MOTIF_BRAIN_ADULT

/** Inside of a glass, water at the start and the line of diagnosis, in the units of the cubes. */
const GLASS = { half: 42, height: 112, water: 60, line: 88 }
/** Side of a cube with a large, medium and small effect. */
const SIDE = { large: 56, medium: 33, small: 15.5 }
const DENSITY = 0.9
const GRAVITY = 520
const STEP = 1 / 60
/** Seconds of motion computed for each glass, long enough to come to rest. */
const REST = 3.3

/** Start times in seconds. */
const LARGE = 2.6
const MEDIUM = 5.6
const SMALL = 9
const CROWD = 14
const POUR = 15.2
const NAMED = 18.4
const MESSAGE = 20.6
const COHORT = 23.2
const END = 28.8

/** The three glasses on their own, and the places of all eight afterwards. */
const FIRST = { x: [76, 240, 404], y: 204, scale: 1.06 }
const LATER = { x: [122, 226, 330, 434], y: [132, 268], scale: 0.74 }
const SEATS = range(8).map((i) => [LATER.x[i % 4], LATER.y[Math.floor(i / 4)]])
const FIRST_SEATS = [0, 1, 7]
const MIXED_SEATS = [2, 3, 4, 5, 6]

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

interface Glass {
  sides: number[]
  /** Time at which each cube is let go. */
  drops: number[]
  /** For every computed step: water level, and x, height and angle of each cube. */
  steps: Array<{ level: number; cubes: Array<[number, number, number]> }>
  start: number
}

/** Drops the cubes one after another, `every` seconds apart, and follows them until they float. */
function pour(sides: number[], start: number, every: number, random: Random, from = 150): Glass {
  const drops = sides.map((_, i) => i * every)
  const cubes = sides.map((side) => {
    const room = GLASS.half - 0.62 * side
    return { side, r: 0.58 * side, x: mix(-room, room, 0.2 + 0.6 * random()), y: from, vx: 0, vy: 0, wet: 0, tilt: (random() - 0.5) * 0.9 }
  })
  const steps: Glass['steps'] = []
  const count = Math.ceil(((drops.at(-1) ?? 0) + REST) / STEP)
  for (let n = 0; n <= count; n++) {
    const time = n * STEP
    const level = GLASS.water + cubes.reduce((sum, c) => sum + c.wet * c.side ** 2, 0) / (2 * GLASS.half)
    const free = cubes.filter((_, i) => drops[i] <= time)
    const before = free.map((c) => [c.x, c.y])
    for (const c of free) {
      c.wet = clamp((level - c.y + c.side / 2) / c.side)
      const drag = Math.exp(-STEP * (0.2 + 5 * c.wet))
      // Small floating cubes draw together a little.
      c.vx = (c.vx - STEP * 4 * (SIDE.small / c.side) ** 2 * c.wet * c.x) * drag
      c.vy = (c.vy + STEP * GRAVITY * (c.wet / DENSITY - 1)) * drag
      c.x += c.vx * STEP
      c.y += c.vy * STEP
    }
    for (let pass = 0; pass < 8; pass++) {
      free.forEach((a, i) => {
        for (const b of free.slice(i + 1)) {
          const [dx, dy] = [b.x - a.x, b.y - a.y]
          const apart = Math.hypot(dx, dy) || 0.01
          const push = a.r + b.r - apart
          if (push <= 0) continue
          const share = b.side ** 2 / (a.side ** 2 + b.side ** 2)
          a.x -= (dx / apart) * push * share
          a.y -= (dy / apart) * push * share
          b.x += (dx / apart) * push * (1 - share)
          b.y += (dy / apart) * push * (1 - share)
        }
      })
      for (const c of free) {
        const reach = (c.side * (Math.cos(c.tilt) + Math.abs(Math.sin(c.tilt)))) / 2 + 0.5
        c.x = clamp(c.x, reach - GLASS.half, GLASS.half - reach)
        c.y = Math.max(c.y, reach)
      }
    }
    free.forEach((c, i) => {
      c.vx = clamp((c.x - before[i][0]) / STEP, -120, 120)
      c.vy = clamp((c.y - before[i][1]) / STEP, -400, 120)
    })
    steps.push({ level, cubes: cubes.map((c) => [c.x, c.y, c.tilt]) })
  }
  return { sides, drops, steps, start }
}

/** Variants of synthetic people whose water passes the line, from mostly medium to mostly small ones. */
function patients(random: Random): number[][] {
  const volume = (sides: number[]) => sides.reduce((sum, s) => sum + s * s, 0)
  const small = (sides: number[]) => volume(sides.filter((s) => s === SIDE.small)) / volume(sides)
  const found: number[][] = []
  while (found.length < 200) {
    const [some, many] = [random(), random()]
    const sides = [
      ...range(3).filter(() => random() < some).map(() => SIDE.medium),
      ...range(16).filter(() => random() < many).map(() => SIDE.small),
    ]
    const rise = (DENSITY * volume(sides)) / (2 * GLASS.half)
    if (rise > GLASS.line - GLASS.water + 5 && rise < GLASS.height - GLASS.water - 12) found.push(sides)
  }
  const nearest = (share: number) => found.reduce((a, b) => (Math.abs(small(b) - share) < Math.abs(small(a) - share) ? b : a))
  return [0.12, 0.25, 0.4, 0.6, 0.75].map(nearest)
}

/** An ice cube seen slightly from above: an outline and an inner face. */
function cube([x, y, angle]: [number, number, number], side: number, width: number, focus: number): string {
  const [c, s] = [Math.cos(angle), Math.sin(angle)]
  const at = (u: number, v: number) => `${n1(x + side * (u * c - v * s))} ${n1(-y + side * (u * s + v * c))}`
  const corners = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]
  const inner = corners.map(([u, v]) => [0.62 * u + 0.07, 0.62 * v + 0.07])
  const face = (p: number[][]) => p.map(([u, v], i) => (i ? 'L' : 'M') + at(u, v)).join('') + 'z'
  return (
    `<path d="${face(corners)}" fill="${COLOR.ink}" fill-opacity="${mix(0.2, 0.5, focus).toFixed(2)}" stroke="${COLOR.ink}" stroke-width="${n1(width)}" stroke-linejoin="round"/>` +
    line(face(inner) + corners.map(([u, v], i) => `M${at(u, v)}L${at(inner[i][0], inner[i][1])}`).join(''), COLOR.ink, 0.6 * width, 'opacity="0.55"')
  )
}

/** A glass standing at x, y (middle of its base) at `time`. `focus` fades the water behind the cubes. */
function glass(g: Glass, x: number, y: number, scale: number, time: number, focus: number): string {
  const now = time - g.start
  const { level, cubes } = g.steps[clamp(Math.floor(now / STEP), 0, g.steps.length - 1)]
  const { half, height } = GLASS
  const width = 1.4 / scale
  const over = phase(level, GLASS.line - 1, GLASS.line + 2)
  // Ripples start when a cube reaches the water.
  const hits = g.drops.map((d) => now - d - 0.55).filter((d) => d > 0)
  const wave = hits.length ? 2.4 * Math.exp(-2.2 * Math.min(...hits)) : 0
  const surface = range(15).map((k) => {
    const u = -half + (2 * half * k) / 14
    return `${k ? 'L' : 'M'}${n1(u)} ${n1(-level + wave * Math.sin(u / 8 + 9 * Math.min(now, 60)))}`
  }).join('')
  const water = `${surface}L${half} -5Q${half} 0 ${half - 5} 0H${5 - half}Q${-half} 0 ${-half} -5z`
  const ice = g.sides
    .map((side, i) => fade(clamp((now - g.drops[i]) / 0.15), now >= g.drops[i] ? cube(cubes[i], side, width, focus) : ''))
    .join('')
  const wall = half + 2.5
  return (
    `<g transform="translate(${n1(x)} ${n1(y)}) scale(${scale.toFixed(3)})">` +
    area(water, COLOR.dim, `fill-opacity="${mix(0.48, 0.1, focus).toFixed(2)}"`) +
    (over > 0 ? area(water, COLOR.pink, `fill-opacity="${(mix(0.58, 0.16, focus) * over).toFixed(2)}"`) : '') +
    ice +
    line(surface, over > 0.5 ? COLOR.pink : COLOR.soft, width) +
    line(`M${n1(-wall + 4.5)} ${n1(-height + 10)}V-14`, COLOR.ink, 0.8 * width, 'opacity="0.16"') +
    line(`M${-wall} ${-height}V-4Q${-wall} 3 ${4 - wall} 3H${wall - 4}Q${wall} 3 ${wall} -4V${-height}`, COLOR.soft, 1.5 * width) +
    `<ellipse cx="0" cy="${-height}" rx="${wall}" ry="3.2" fill="none" stroke="${COLOR.dim}" stroke-width="${n1(0.9 * width)}"/>` +
    '</g>'
  )
}

const KINDS: Bilingual[] = [
  { en: 'one large effect', ko: '효과가 큰 변이 하나' },
  { en: 'a few medium effects', ko: '중간 효과 몇 개' },
  { en: 'many small effects', ko: '작은 효과 여럿' },
]

export function create(random: Random): Scene {
  const kinds = [
    pour([SIDE.large], LARGE, 1, random),
    pour(range(3).map(() => SIDE.medium), MEDIUM, 0.75, random),
    pour(range(14).map(() => SIDE.small), SMALL, 0.17, random),
  ]
  const mixed = patients(random).map((sides) => pour(sides, POUR + 0.5 * random(), 1.6 / sides.length, random, 122))

  /** The line of diagnosis across a row of glasses, with its name at x. */
  const threshold = (y: number, x: number) =>
    line(`M12 ${n1(y)}H468`, COLOR.ink, 1.1, 'stroke-dasharray="1 5"') +
    label(x, y - 7, { en: 'diagnosis', ko: '진단 기준' }, { anchor: 'middle', color: COLOR.ink, extra: HALO })

  /** Empirical summary from the 1,559-person Korean WGS + amyloid scan cohort. */
  const amyloidSpots: Array<[number, number]> = range(18).map((i) => {
    const a = i * 2.39996
    const r = 24 * Math.sqrt((i + 0.5) / 18)
    return [74 + r * Math.cos(a) * 1.15, 134 + r * Math.sin(a) * 0.82]
  })
  const COHORT_ROWS: Array<{ name: Bilingual; note: Bilingual; bar: number; pink: boolean }> = [
    { name: { en: 'Without ε4 (one other type)', ko: 'ε4 없음 (다른 변이 하나)' }, note: { en: 'No clear change', ko: '뚜렷한 차이 없음' }, bar: 0.36, pink: false },
    { name: { en: 'APOE ε4 alone', ko: 'APOE ε4 단독' }, note: { en: 'Higher amyloid', ko: '아밀로이드 높음' }, bar: 0.64, pink: false },
    { name: { en: 'ε4 + many small variants', ko: 'ε4 + 작은 변이 다수' }, note: { en: 'More amyloid, lower memory', ko: '아밀로이드 더 높음, 기억력 낮음' }, bar: 0.92, pink: true },
    { name: { en: 'ε4 + large DNA change', ko: 'ε4 + 큰 유전변이' }, note: { en: 'More amyloid on average', ko: '평균 아밀로이드 더 높음' }, bar: 0.88, pink: true },
  ]

  function cohort(time: number): string {
    const shown = phaseInOut(time, COHORT - 0.25, COHORT + 0.4)
    if (shown <= 0) return ''
    const brainIn = phaseOut(time, COHORT + 0.2, COHORT + 0.8)
    const dotsIn = phaseOut(time, COHORT + 1.2, COHORT + 2.2)
    let out =
      label(14, 26, { en: '1,559 Korean whole genomes & amyloid scans', ko: '한국인 1,559명 전장유전체와 아밀로이드 영상' }, { color: COLOR.ink, role: 'head' }) +
      fade(
        brainIn,
        placeMotif('m-brain-adult', 74, 136, 0.265) +
          fade(dotsIn, dots(amyloidSpots, 2.2, COLOR.pink, 'opacity="0.82"')) +
          label(74, 196, { en: 'Brain amyloid', ko: '뇌 아밀로이드' }, { anchor: 'middle', color: COLOR.pink, role: 'meta' })
      )
    COHORT_ROWS.forEach((row, i) => {
      const y = 76 + 50 * i
      const g = phaseOut(time, COHORT + 0.5 + 0.35 * i, COHORT + 1.3 + 0.35 * i)
      const w = 138 * row.bar * g
      out += fade(
        phaseOut(time, COHORT + 0.4 + 0.3 * i, COHORT + 0.8 + 0.3 * i),
        label(148, y - 4, row.name, { color: row.pink ? COLOR.ink : COLOR.soft }) +
          area(box(148, y + 3, 138, 10), COLOR.faint, 'fill-opacity="0.45"') +
          area(box(148, y + 3, w, 10), row.pink ? COLOR.pink : COLOR.soft) +
          fade(g, label(294, y + 12, row.note, { color: row.pink ? COLOR.pink : COLOR.soft, role: 'meta' }))
      )
    })
    out += label(14, 286, { en: 'Group averages only: 39 of 208 with ε4 alone had low amyloid', ko: '집단 평균 비교: ε4 단독 208명 중 39명은 아밀로이드 낮음' }, { role: 'meta' })
    return fade(shown, out)
  }

  function draw(time: number, includeDefs = true): string {
    const move = phaseInOut(time, CROWD, CROWD + 1.1)
    const alone = 1 - phaseOut(time, CROWD, CROWD + 0.3)
    const crowd = phaseOut(time, CROWD + 0.7, CROWD + 1.2)
    const focus = phaseInOut(time, MESSAGE, MESSAGE + 1.1)
    const glassesOut = 1 - phaseInOut(time, COHORT - 0.5, COHORT + 0.15)
    const beat = 0.05 * Math.sin(Math.PI * clamp((time - NAMED) / 0.9))
    const small = LATER.scale + beat
    const left = -38 * focus // to the middle, once the name of the line is gone
    const text = { anchor: 'middle' as const, color: COLOR.ink }
    let out = ''
    if (glassesOut > 0) {
      let gOut = ''
      kinds.forEach((g, i) => {
        const seat = SEATS[FIRST_SEATS[i]]
        gOut += glass(g, mix(FIRST.x[i], seat[0], move) + left, mix(FIRST.y, seat[1], move), mix(FIRST.scale, small, move), time, focus)
        gOut += fade(Math.min(alone, phaseOut(time, g.start, g.start + 0.5)), label(FIRST.x[i], FIRST.y + 24, KINDS[i], text))
      })
      gOut += fade(alone, threshold(FIRST.y - GLASS.line * FIRST.scale, 158))
      gOut +=
        fade(
          crowd,
          mixed.map((g, i) => glass(g, SEATS[MIXED_SEATS[i]][0] + left, SEATS[MIXED_SEATS[i]][1], small, time, focus)).join('') +
            fade(1 - focus, LATER.y.map((y) => threshold(y - GLASS.line * LATER.scale, 46)).join(''))
        ) +
        fade(
          phaseOut(time, NAMED, NAMED + 0.6) * (1 - phaseOut(time, MESSAGE - 0.4, MESSAGE)),
          label(278, 28, { en: "Eight people with Alzheimer's disease", ko: '알츠하이머병이 있는 8명' }, { ...text, role: 'head' })
        ) +
        fade(
          phaseOut(time, MESSAGE + 0.2, MESSAGE + 1),
          label(240, 30, { en: 'One disease, a different genetic mix in each person', ko: '하나의 병, 사람마다 다른 유전적 조성' }, { ...text, extra: 'style="font-size:17px"' })
        )
      out += fade(glassesOut, gOut)
    }
    return (includeDefs ? `<defs>${DEFS}</defs>` : '') + out + cohort(time)
  }

  return {
    seconds: END,
    defs: DEFS,
    draw,
    caption(time): Bilingual {
      if (time < LARGE) return { en: 'Ice: variants a person is born with. Line: diagnosis', ko: '얼음은 타고난 유전변이, 점선은 병의 진단 기준' }
      if (time < MEDIUM) return { en: 'One variant with a large effect can be enough', ko: '효과가 큰 변이 하나로 선을 넘는 경우' }
      if (time < SMALL) return { en: 'A few variants with medium effects add up', ko: '중간 효과의 변이 몇 개가 쌓여 넘는 경우' }
      if (time < CROWD) return { en: 'Many variants with small effects add up', ko: '작은 효과의 변이 여럿이 쌓여 넘는 경우' }
      if (time < MESSAGE) return { en: 'Different mixes of variants, and all of them pass the line', ko: '변이의 조합은 달라도 모두 선을 넘은 사람들' }
      if (time < COHORT) return { en: 'Why the study read whole genomes and many kinds of variant', ko: '유전체 전체를 읽고 여러 종류의 변이를 함께 본 까닭' }
      return { en: 'In 1,559 Koreans, ε4 plus other variants linked to more amyloid', ko: '한국인 1,559명에서 ε4와 다른 변이가 겹칠수록 높았던 평균 아밀로이드' }
    },
  }
}
