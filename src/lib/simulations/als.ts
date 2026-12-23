/**
 * Rare damaging variants in sporadic ALS, after Kwon et al. (2026), Genome Medicine.
 *
 * A motor neuron sends signals to a muscle while its proteins move about, get damaged now and
 * then and are cleared away. Three cells run on the same random numbers and differ in one
 * rate each. With a SOD1 variant proteins are damaged more often and clump; with a TBK1 variant
 * the cell clears them more slowly (autophagy). These are the mechanisms that the paper cites from
 * earlier work. Clumps wear the cell down, its signals stop short and the muscle gets thinner.
 * The changed DNA letters are drawn at random in the public reference sequence of each gene.
 *
 * The last picture adds the result of the paper. Carriers are drawn in 1,141 simulated patients
 * and 19,850 simulated controls at rates near the published odds ratios (30.27 for SOD1, 23.85
 * for TBK1, 13.81 for CDK15), and each gene gets a two-sided Fisher's exact test against the
 * Bonferroni threshold for 15,122 genes. A draw that would change the verdict of the paper is
 * drawn again: SOD1 and TBK1 pass, CDK15 stays just below. Every person here is simulated.
 */
import {
  COLOR, area, arrow, box, clamp, dots, label, line, mix, n1, normal, phase, range, type Bilingual, type Random, type Scene,
} from './core'

const PATIENTS = 1141
const CONTROLS = 19850
const GENES = 15122
const CUTOFF = -Math.log10(0.05 / GENES)
/** Carriers are shown as a number out of this many people. */
const OUT_OF = 1000

/** Expected carriers, and whether the gene passes the threshold in the paper. */
const HITS = [
  { cases: 9, controls: 5, passes: true },
  { cases: 8, controls: 6, passes: true },
  { cases: 7, controls: 9, passes: false },
]

/** The cells: codons 4 to 6 of the gene, and how fast proteins are damaged and cleared. */
const CELLS = [
  { codons: [], damage: 0.09, clearing: 5 },
  { codons: ['AAG', 'GCC', 'GTG'], damage: 0.5, clearing: 5 },
  { codons: ['ACT', 'TCT', 'AAT'], damage: 0.09, clearing: 0.03 },
]
const BASES = 'TCAG'
const AMINO = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG'
const translate = (codon: string) => AMINO[codon.split('').reduce((sum, base) => 4 * sum + BASES.indexOf(base), 0)]

const PROTEINS = 30
/** Steps per second of the cell. */
const RATE = 20
/** Size of a protein and of the space it moves in. */
const SIZE = 2.5
const ROOM = 22

/** The neuron in its own units: cell body at 0, axon and muscle to the right. */
const NEURON = { body: 27, axon: [27, 158], muscle: [160, 222], half: 15 }
const ROW = { x: 56, tops: [2, 100, 198], middle: 52, title: 102 }
const BIG = { x: 98, y: 142, scale: 1.62 }
const SIDE = { left: 306, letter: 17.5, icon: 14 }

/** Start times in seconds. */
const SMALL = 6.2
const STARTS = [0, 7.6, 12.8]
const CHANGE = 0.9
const RESULT = 20.6
const COUNTED = [21.6, 22.5, 23.4]
const END = 26
/** The longest that a cell is on screen, and how long a damaged protein stays before it is cleared. */
const LIFE = RESULT + 1
const DELAY = 0.5

/** Logarithms of the factorials, for the exact test. */
const FACTORIAL = [0]
function chance(k: number, carriers: number): number {
  for (let i = FACTORIAL.length; i <= PATIENTS + CONTROLS; i++) FACTORIAL.push(FACTORIAL[i - 1] + Math.log(i))
  const choose = (n: number, r: number) => FACTORIAL[n] - FACTORIAL[r] - FACTORIAL[n - r]
  return Math.exp(choose(PATIENTS, k) + choose(CONTROLS, carriers - k) - choose(PATIENTS + CONTROLS, carriers))
}

/** Two-sided Fisher's exact test, as -log10(P). */
function evidence(cases: number, controls: number): number {
  const carriers = cases + controls
  const seen = chance(cases, carriers) * (1 + 1e-7)
  let p = 0
  for (let k = 0; k <= carriers; k++) {
    const one = chance(k, carriers)
    if (one <= seen) p += one
  }
  return Math.max(0, -Math.log10(p))
}

/** Number of successes in n tries, each with the same small chance (Knuth's Poisson draw). */
function count(expected: number, random: Random): number {
  const limit = Math.exp(-expected)
  let k = 0
  for (let p = random(); p > limit; p *= random()) k++
  return k
}

type Cell = { x: Float32Array; y: Float32Array; bad: Uint8Array; health: Float32Array; cleared: Array<{ step: number; x: number; y: number }> }

/** One cell. The noise and the dice are shared, so that only the rates make a difference. */
function live(rates: { damage: number; clearing: number }, wait: number, noise: number[], dice: number[]): Cell {
  const steps = Math.floor(LIFE * RATE)
  const x = new Float32Array((steps + 1) * PROTEINS)
  const y = new Float32Array((steps + 1) * PROTEINS)
  const bad = new Uint8Array((steps + 1) * PROTEINS)
  const health = new Float32Array(steps + 1).fill(1)
  const cleared: Cell['cleared'] = []
  const at = range(PROTEINS).map((i) => {
    const angle = 2.4 * i
    const far = ROOM * Math.sqrt((i + 0.5) / PROTEINS)
    return { x: far * Math.cos(angle), y: far * Math.sin(angle), bad: false, since: 0 }
  })
  let clear = 0
  for (let step = 0; step <= steps; step++) {
    const from = step * PROTEINS
    at.forEach((p, i) => {
      x[from + i] = p.x
      y[from + i] = p.y
      bad[from + i] = p.bad ? 1 : 0
    })
    if (step === steps) break
    const damaged = at.filter((p) => p.bad)
    health[step + 1] = Math.max(0.12, health[step] - (0.8 / RATE) * Math.max(0, damaged.length / PROTEINS - 0.2))
    const variant = step >= wait * RATE
    const now = variant ? rates : CELLS[0]
    at.forEach((p, i) => {
      if (!p.bad && dice[from + i] < now.damage / RATE) [p.bad, p.since] = [true, step]
      const jump = p.bad ? 0.18 : 0.75
      p.x += jump * noise[2 * (from + i)]
      p.y += jump * noise[2 * (from + i) + 1]
      if (p.bad) {
        // Damaged proteins stick: each drifts to the nearest others.
        const near = damaged.filter((q) => q !== p).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)).slice(0, 4)
        near.forEach((q) => {
          p.x += 0.022 * (q.x - p.x)
          p.y += 0.022 * (q.y - p.y)
        })
      }
    })
    for (let i = 0; i < PROTEINS; i++)
      for (let j = i + 1; j < PROTEINS; j++) {
        const [dx, dy] = [at[j].x - at[i].x, at[j].y - at[i].y]
        const gap = Math.hypot(dx, dy) || 1
        const push = Math.max(0, 1.75 * SIZE - gap) / gap / 2
        at[i].x -= push * dx
        at[i].y -= push * dy
        at[j].x += push * dx
        at[j].y += push * dy
      }
    at.forEach((p) => {
      const far = Math.hypot(p.x, p.y)
      if (far > ROOM) [p.x, p.y] = [(p.x * ROOM) / far, (p.y * ROOM) / far]
    })
    // Clearing takes one damaged protein at a time, and the cell makes a new one in its place.
    const ready = damaged.filter((p) => step - p.since >= DELAY * RATE).sort((a, b) => a.since - b.since)
    clear = ready.length ? clear + now.clearing / RATE : 0
    if (clear >= 1) {
      const [gone] = ready
      cleared.push({ step: step + 1, x: gone.x, y: gone.y })
      gone.bad = false
      clear = 0
    }
  }
  return { x, y, bad, health, cleared }
}

export function create(random: Random): Scene {
  const total = (Math.floor(LIFE * RATE) + 1) * PROTEINS
  const noise = range(2 * total).map(() => normal(random))
  const dice = range(total).map(() => random())
  const cells = CELLS.map((rates) => live(rates, rates.codons.length ? CHANGE + 0.6 : 0, noise, dice))

  // In each gene, a letter that changes the amino acid and does not stop the protein.
  const variants = CELLS.map(({ codons }) => {
    const options = codons.flatMap((codon, c) =>
      range(3).flatMap((i) =>
        BASES.split('').flatMap((base) => {
          const amino = translate(codon.slice(0, i) + base + codon.slice(i + 1))
          return amino !== '*' && amino !== translate(codon) ? [{ letter: 3 * c + i, base }] : []
        })
      )
    )
    return options[Math.floor(random() * options.length)]
  })

  const hits = HITS.map((gene) => {
    for (;;) {
      const cases = count(gene.cases, random)
      const controls = count(gene.controls, random)
      const strength = evidence(cases, controls)
      const close = Math.abs(cases - gene.cases) <= 2 && Math.abs(controls - gene.controls) <= 3
      if (close && (gene.passes ? strength > CUTOFF : strength > 4.5 && strength < CUTOFF))
        return { solid: strength > CUTOFF, people: Math.round((OUT_OF * cases) / PATIENTS) }
    }
  })

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

  const [axonFrom, axonTo] = NEURON.axon
  const [muscleFrom, muscleTo] = NEURON.muscle
  /** The cell body with its branches, open where the axon leaves, and the thin ends of the branches. */
  const { body, tips } = (() => {
    const r = NEURON.body
    const point = (angle: number, far: number) => `${n1(far * Math.cos((angle * Math.PI) / 180))} ${n1(far * Math.sin((angle * Math.PI) / 180))}`
    const branches = [[108, 34], [146, 41], [180, 39], [214, 41], [252, 34]]
    let d = `M${point(9, r + 3)}Q${point(14, r)} ${point(24, r)}`
    let ends = ''
    branches.forEach(([angle, far]) => {
      d += `A${r} ${r} 0 0 1 ${point(angle - 12, r)}Q${point(angle - 4, r + 2)} ${point(angle - 2, far)}L${point(angle + 2, far)}Q${point(angle + 4, r + 2)} ${point(angle + 12, r)}`
      ends += `M${point(angle - 1, far)}Q${point(angle - 2, far + 4)} ${point(angle - 11, far + 9)}M${point(angle + 1, far)}Q${point(angle + 2, far + 4)} ${point(angle + 11, far + 9)}`
    })
    return { body: `${d}A${r} ${r} 0 0 1 ${point(336, r)}Q${point(346, r)} ${point(351, r + 3)}`, tips: ends }
  })()

  /** The muscle, `half` thick and drawn shorter while it contracts. */
  function muscle(half: number, squeeze: number): { outline: string; bands: string } {
    const from = muscleFrom
    const to = mix(muscleTo, muscleTo - 9, squeeze)
    const h = half * (1 + 0.22 * squeeze)
    // A spindle of two equal curves; the control points lie a third higher than the curve.
    const [a, b] = [mix(from, to, 0.2), mix(from, to, 0.8)]
    const side = (up: number) => `C${n1(up < 0 ? a : b)} ${n1((up * h * 4) / 3)} ${n1(up < 0 ? b : a)} ${n1((up * h * 4) / 3)} ${n1(up < 0 ? to : from)} 0`
    const outline = `M${n1(from)} 0${side(-1)}${side(1)}z`
    const bands = range(7)
      .map((i) => {
        const t = 0.14 + 0.12 * i
        const x = (1 - t) ** 3 * from + 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3 * to
        const tall = 4 * t * (1 - t) * h - 1.2
        return tall > 0 ? `M${n1(x)} ${n1(-tall)}V${n1(tall)}` : ''
      })
      .join('')
    return { outline, bands }
  }

  /** A neuron and its muscle in their own units. `age` is the time that the cell has lived. */
  function neuron(cell: Cell, age: number): string {
    const steps = Math.floor(LIFE * RATE)
    const f = clamp(age * RATE, 0, steps)
    const k = Math.min(steps - 1, Math.floor(f))
    const part = f - k
    const health = mix(cell.health[k], cell.health[k + 1], part)
    // A signal every 1.3 seconds. In a worn cell it fades out before it reaches the muscle.
    const beat = (age % 1.3) / 0.7
    const reach = clamp((health - 0.15) / 0.55)
    const squeeze = reach >= 1 ? Math.max(0, Math.sin(2 * Math.PI * clamp((age % 1.3) - 0.66, 0, 0.5))) : 0
    const { outline, bands } = muscle(NEURON.half * mix(0.3, 1, health), squeeze)
    const tint = health > 0.6 ? COLOR.soft : COLOR.dim

    const fine: Array<[number, number]> = []
    const damaged: Array<[number, number]> = []
    range(PROTEINS).forEach((i) => {
      const [a, b] = [k * PROTEINS + i, (k + 1) * PROTEINS + i]
      const at: [number, number] = [mix(cell.x[a], cell.x[b], part), mix(cell.y[a], cell.y[b], part)]
      ;(cell.bad[a] ? damaged : fine).push(at)
    })
    const rings = cell.cleared
      .map(({ step, x, y }) => ({ since: (f - step) / RATE, x, y }))
      .filter(({ since }) => since > -0.4 && since < 0.25)
      .map(({ since, x, y }) => `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(since < 0 ? 5.5 : 5.5 * (1 - since / 0.25))}" fill="none" stroke="${COLOR.ink}" stroke-width="1.1"/>`)
      .join('')
    const axon = `M${axonFrom + 2} -4.2C${axonFrom + 12} -2 ${axonFrom + 22} -2 ${axonFrom + 34} -2H${axonTo}M${axonFrom + 2} 4.2C${axonFrom + 12} 2 ${axonFrom + 22} 2 ${axonFrom + 34} 2H${axonTo}`
    const signal = beat < Math.max(0.15, Math.min(1, reach)) ? mix(axonFrom + 6, axonTo, beat) : 0
    return (
      (health < 0.9 ? line(muscle(NEURON.half, 0).outline, COLOR.dim, 0.8, 'stroke-dasharray="2 3"') : '') +
      area(body, COLOR.faint, 'fill-opacity="0.35"') +
      line(body, tint, 1.3) +
      line(tips, tint, 1.2) +
      line(axon, tint, 1.1, health < 0.5 ? 'stroke-dasharray="5 4"' : '') +
      area(outline, tint, `fill-opacity="0.28" stroke="${tint}" stroke-width="1.2"`) +
      line(bands, tint, 0.9, 'opacity="0.7"') +
      dots(fine, SIZE * 0.82, COLOR.soft) +
      dots(damaged, SIZE, COLOR.pink) +
      rings +
      (signal ? dots([[signal, 0]], 3.6, COLOR.ink) : '')
    )
  }

  const place = (x: number, y: number, scale: number, markup: string) =>
    `<g transform="translate(${n1(x)} ${n1(y)}) scale(${scale.toFixed(3)})">${markup}</g>`

  const rowTop = (row: number, time: number) => mix(ROW.tops[row], ROW.tops[Math.max(0, row - 1)], phase(time, RESULT, RESULT + 0.9))

  /** The healthy cell: large at first, then the top row. */
  function healthy(time: number): string {
    const small = phase(time, SMALL, SMALL + 1.1)
    const shown = phase(time, 0, 0.5) * (1 - phase(time, RESULT - 0.4, RESULT + 0.2))
    if (shown <= 0) return ''
    const near = 1 - phase(time, SMALL - 0.3, SMALL + 0.2)
    const [x, y] = [mix(BIG.x, ROW.x, small), mix(BIG.y, ROW.tops[0] + ROW.middle, small)]
    const scale = mix(BIG.scale, 1, small)
    const dot = (cx: number, cy: number, color: string) => dots([[cx, cy]], 4, color)
    return fade(
      shown,
      place(x, y, scale, neuron(cells[0], time)) +
        fade(
          near,
          label(20, 40, { en: 'Motor neuron', ko: '운동신경세포' }, { color: COLOR.ink }) +
            label(460, 40, { en: 'Muscle', ko: '근육' }, { anchor: 'end', color: COLOR.ink }) +
            label(250, 112, { en: 'Signal', ko: '신호' }, { anchor: 'middle' }) +
            line(arrow([225, 121], [277, 121], 5), COLOR.soft, 1.1) +
            fade(
              phase(time, 1.4, 1.9),
              dot(26, 236, COLOR.soft) + label(38, 240, { en: 'Protein', ko: '단백질' }) + dot(26, 258, COLOR.pink) + label(38, 262, { en: 'Damaged protein', ko: '망가진 단백질' }, { color: COLOR.pink })
            ) +
            fade(
              phase(time, 2.4, 2.9),
              `<circle cx="216" cy="258" r="5.5" fill="none" stroke="${COLOR.ink}" stroke-width="1.2"/>` + label(230, 262, { en: 'Cleared away by the cell', ko: '세포가 치우는 중' }, { color: COLOR.ink })
            )
        ) +
        fade(
          phase(time, SMALL + 0.9, SMALL + 1.4),
          label(ROW.title, ROW.tops[0] + 26, { en: 'No variant', ko: '변이 없음' }, { color: COLOR.ink }) +
            label(SIDE.left, ROW.tops[0] + ROW.middle + 4, { en: 'Damaged proteins cleared', ko: '망가진 단백질을 바로 치움' })
        )
    )
  }

  const TITLES: Bilingual[] = [
    { en: 'SOD1 variant: proteins clump', ko: 'SOD1 변이: 뭉치는 단백질' },
    { en: 'TBK1 variant: weak clean-up', ko: 'TBK1 변이: 느려진 청소' },
    { en: 'CDK15 variant: suggestive, role unknown', ko: 'CDK15 변이: 암시적 신호, 아직 모르는 역할' },
  ]

  /** The start of the gene, in which one letter changes. */
  function letters(row: number, since: number, y: number): string {
    const variant = variants[row]
    const turned = phase(since, CHANGE, CHANGE + 0.5)
    const size = 'style="font-size:17px"'
    return CELLS[row].codons
      .join('')
      .split('')
      .map((base, i) => {
        const x = SIDE.left + SIDE.letter * (i + 0.5)
        const text = (letter: string, color: string, dy = 0) => label(x, y + dy, letter, { anchor: 'middle', color, extra: size })
        if (i !== variant.letter) return text(base, COLOR.soft)
        return (
          fade(1 - turned, text(base, COLOR.soft)) +
          fade(turned, area(box(x - 8.5, y - 16, 17, 21), COLOR.pink, 'fill-opacity="0.22"') + text(variant.base, COLOR.pink, -10 * (1 - turned)))
        )
      })
      .join('')
  }

  function sick(row: number, time: number): string {
    const since = Math.min(time, END) - STARTS[row]
    if (since <= 0) return ''
    const top = rowTop(row, time)
    const middle = top + ROW.middle
    const notes: Bilingual[] = [
      { en: 'Unstable proteins stick', ko: '불안정한 단백질이' },
      { en: 'Damaged proteins', ko: '망가진 단백질이' },
    ]
    const rest: Bilingual[] = [
      { en: 'together', ko: '서로 달라붙음' },
      { en: 'pile up', ko: '치워지지 않고 쌓임' },
    ]
    return fade(
      phase(since, 0, 0.5),
      place(ROW.x, middle, 1, neuron(cells[row], since)) +
        label(ROW.title, top + 26, TITLES[row - 1], { color: COLOR.ink }) +
        fade(
          1 - phase(time, RESULT - 0.4, RESULT + 0.1),
          letters(row, since, middle - 14) +
            fade(phase(since, CHANGE + 0.8, CHANGE + 1.3), label(SIDE.left, middle + 14, notes[row - 1], { color: COLOR.pink }) + label(SIDE.left, middle + 31, rest[row - 1], { color: COLOR.pink }))
        )
    )
  }

  /** The neuron of CDK15: nobody knows yet what a variant does there. */
  function unknown(time: number): string {
    const shown = phase(time, COUNTED[2] - 0.7, COUNTED[2] - 0.2)
    if (shown <= 0) return ''
    const top = ROW.tops[2]
    const dashed = 'stroke-dasharray="3 4"'
    return fade(
      shown,
      place(
        ROW.x,
        top + ROW.middle,
        1,
        line(body + tips, COLOR.dim, 1.2, dashed) + line(`M${axonFrom + 4} 0H${axonTo}`, COLOR.dim, 1.2, dashed) + line(muscle(NEURON.half, 0).outline, COLOR.dim, 1.2, dashed)
      ) +
        label(ROW.x, top + ROW.middle + 9, '?', { anchor: 'middle', color: COLOR.ink, extra: 'style="font-size:26px"' }) +
        label(ROW.title, top + 26, TITLES[2], { color: COLOR.ink })
    )
  }

  const person = (x: number, y: number, style: string) =>
    `<g transform="translate(${n1(x)} ${n1(y)}) scale(0.92)" ${style}><circle cy="-4.5" r="3.6"/><path d="M-6.5 7a6.5 6.5 0 0 1 13 0z"/></g>`

  function people(time: number): string {
    let out = fade(
      phase(time, RESULT + 0.3, RESULT + 0.8),
      label(SIDE.left, 20, { en: 'With a rare damaging', ko: '해로운 rare variant가' }) + label(SIDE.left, 36, { en: 'variant, per 1,000', ko: '있는 사람(1,000명당)' })
    )
    hits.forEach(({ solid, people: n }, g) => {
      const start = COUNTED[g]
      if (time < start) return
      const y = ROW.tops[g] + ROW.middle
      const seen = range(n).filter((i) => time >= start + 0.08 * i)
      const style = solid ? `fill="${COLOR.pink}"` : `fill="none" stroke="${COLOR.pink}" stroke-width="1.3"`
      out +=
        label(SIDE.left, y, { en: `ALS patients: ${seen.length}`, ko: `ALS 환자 ${seen.length}명` }, { color: COLOR.pink }) +
        seen.map((i) => person(SIDE.left + SIDE.icon * (i + 0.5), y + 15, style)).join('') +
        fade(phase(time, start + 0.7, start + 1.1), label(SIDE.left, y + 38, { en: 'Controls: fewer than 1', ko: '대조군 1명 미만' }))
    })
    return out
  }

  return {
    seconds: END,
    draw: (time) => healthy(time) + sick(1, time) + sick(2, time) + unknown(time) + people(time),
    caption(time) {
      if (time < STARTS[1] - 0.2) return { en: 'A motor neuron moves a muscle and clears damaged proteins', ko: '근육을 움직이고 망가진 단백질을 치우는 운동신경세포' }
      if (time < STARTS[2]) return { en: 'SOD1 variant: clumps wear the cell down and the signal fades', ko: 'SOD1 변이: 뭉친 단백질이 쌓이면서 약해지는 신호' }
      if (time < RESULT) return { en: 'TBK1 variant: slower clean-up, and proteins pile up', ko: 'TBK1 변이: 청소가 느려지면서 쌓이는 단백질' }
      return { en: 'SOD1 and TBK1 variants: more frequent in people with ALS', ko: 'ALS 환자에게 더 많은 SOD1과 TBK1의 rare variant' }
    },
  }
}
