/**
 * Learning how perturbed cells move, after AnnFlux (Choi et al., 2026).
 *
 * Cells are points on a map of cell states. They are measured only before and after a gene
 * is changed. A drift field for each gene starts at zero and is fitted by gradient descent
 * to paired start and end cells; after each round, control cells are carried through it by
 * Euler-Maruyama steps of dx = v(x) ds + sigma dW. The pair A + B has its own field and is
 * not part of the fit. Its end point differs from the sum of the two single effects, as for
 * the suppressor pair in Fig. 4e.
 */
import {
  COLOR, HALO, arrow, clamp, dots, label, line, mean, mix, n1, normal, phase, phaseInOut, phaseOut, range,
  type Bilingual, type Random, type Scene,
} from './core'

type Point = [number, number]
/** For x and y: the constant part of the drift and its change with the position on the map. */
type Field = [number[], number[]]

const CELLS = 42
const STEPS = 40
const SPREAD = 13
const SIGMA = 13
const CONTROL: Point = [112, 200]
const TARGET_A: Point = [140, 74]
const TARGET_B: Point = [368, 208]
const TARGET_AB: Point = [246, 142]
const SUM: Point = [TARGET_A[0] + TARGET_B[0] - CONTROL[0], TARGET_A[1] + TARGET_B[1] - CONTROL[1]]

/** Start times in seconds. */
const MEASURED_A = 1.4
const MEASURED_B = 2.8
const ROUND = 1.15
const MOVE = 0.85
const LEARN_A = 4.8
const LEARN_B = LEARN_A + 4 * ROUND + 0.3
const PAIR = LEARN_B + 4 * ROUND + 0.4
const PAIR_MOVE = 2.2
const COMPARE = PAIR + 3.4
const END = COMPARE + 2.6

/** Gradient steps finished at the start of each round. */
const KEPT = [0, 7, 18, 60]
const RATE = 0.08

const features = ([x, y]: Point) => [1, (x - 240) / 100, (y - 150) / 100]
const flow = (field: Field, p: Point): Point => {
  const f = features(p)
  return [0, 1].map((k) => f.reduce((s, v, i) => s + v * field[k][i], 0)) as Point
}

export function create(random: Random): Scene {
  /** A normal draw without the far tail, so that single cells do not cover the labels. */
  const near = (): number => {
    const v = normal(random)
    return Math.abs(v) < 2 ? v : near()
  }
  const cloud = (at: Point, spread: number) => range(CELLS).map((): Point => [at[0] + spread * near(), at[1] + spread * near()])
  const nudge = ([x, y]: Point): Point => [x + 10 * (random() - 0.5), y + 10 * (random() - 0.5)]
  const wide = Math.hypot(SPREAD, SIGMA)

  const control = cloud(CONTROL, SPREAD)
  const measuredA = cloud(nudge(TARGET_A), wide)
  const measuredB = cloud(nudge(TARGET_B), wide)
  const towards = nudge(TARGET_AB)
  const measuredAB = cloud(towards, wide)

  /** Least squares on the displacement of paired cells, at a random moment on the way. */
  function learn(target: Point[]): Field[] {
    const pairs = range(160).map(() => {
      const a = control[Math.floor(random() * CELLS)]
      const b = target[Math.floor(random() * CELLS)]
      const s = random()
      return { f: features([mix(a[0], b[0], s), mix(a[1], b[1], s)]), move: [b[0] - a[0], b[1] - a[1]] }
    })
    const field: Field = [[0, 0, 0], [0, 0, 0]]
    const kept: Field[] = []
    for (let step = 0; step <= KEPT[KEPT.length - 1]; step++) {
      if (KEPT.includes(step)) kept.push(field.map((w) => [...w]) as Field)
      field.forEach((w, k) => {
        const slope = [0, 0, 0]
        for (const { f, move } of pairs) {
          const miss = f.reduce((s, v, i) => s + v * w[i], 0) - move[k]
          f.forEach((v, i) => (slope[i] += (miss * v) / pairs.length))
        }
        slope.forEach((v, i) => (w[i] -= RATE * v))
      })
    }
    return kept
  }

  function carry(field: Field): Point[][] {
    const ds = 1 / STEPS
    return control.map((start) => {
      const path = [start]
      for (let i = 0; i < STEPS; i++) {
        const v = flow(field, path[i])
        path.push(path[i].map((p, k) => p + v[k] * ds + SIGMA * Math.sqrt(ds) * near()) as Point)
      }
      return path
    })
  }
  const run = (field: Field) => {
    const paths = carry(field)
    return { field, paths, middle: range(STEPS + 1).map((i): Point => [mean(paths.map((p) => p[i][0])), mean(paths.map((p) => p[i][1]))]) }
  }

  const roundsA = learn(measuredA).map(run)
  const roundsB = learn(measuredB).map(run)
  const pair = run([
    [towards[0] - CONTROL[0], -14, 10],
    [towards[1] - CONTROL[1], 12, -14],
  ])
  // The position terms bend the way; the constant part is set so that the cells still arrive.
  const offset = [0, 1].map((k) => towards[k] - pair.middle[STEPS][k])
  const together = run(pair.field.map((w, k) => [w[0] + offset[k], w[1], w[2]]) as Field)

  const grid = range(11).flatMap((i) => range(6).map((j): Point => [30 + i * 42, 48 + j * 40]))
  const at = (path: Point[], s: number): Point => {
    const f = clamp(s) * STEPS
    const i = Math.min(STEPS - 1, Math.floor(f))
    return [mix(path[i][0], path[i + 1][0], f - i), mix(path[i][1], path[i + 1][1], f - i)]
  }
  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

  /** The run on screen, the field before it, and how far its cells have moved. */
  function current(time: number) {
    if (time < LEARN_A) return null
    const [rounds, start] = time < LEARN_B ? [roundsA, LEARN_A] : [roundsB, LEARN_B]
    if (time < PAIR) {
      const k = Math.min(rounds.length - 1, Math.floor((time - start) / ROUND))
      const begin = start + k * ROUND
      return { ...rounds[k], before: k ? rounds[k - 1].field : null, turn: phase(time, begin, begin + 0.25), s: clamp((time - begin - 0.15) / MOVE) }
    }
    return { ...together, before: null, turn: phase(time, PAIR, PAIR + 0.6), s: clamp((time - PAIR - 0.6) / PAIR_MOVE) }
  }

  function arrows(time: number): string {
    const now = current(time)
    if (!now) return ''
    let d = ''
    for (const p of grid) {
      const v = flow(now.field, p)
      const u = now.before ? flow(now.before, p) : [0, 0]
      const w = [mix(u[0], v[0], now.turn), mix(u[1], v[1], now.turn)]
      const speed = Math.hypot(w[0], w[1])
      const size = clamp(speed / 200) * 22
      d += size < 1.5 ? `M${n1(p[0])} ${n1(p[1])}h.01` : arrow(p, [p[0] + (w[0] / speed) * size, p[1] + (w[1] / speed) * size], Math.min(4, size / 2))
    }
    return line(d, COLOR.ink, 1, 'opacity="0.4"')
  }

  const name = (x: number, y: number, first: Bilingual, second?: Bilingual, color: string = COLOR.ink) =>
    label(x, y, first, { anchor: 'middle', color, extra: HALO, role: second ? 'label' : 'head' }) +
    (second ? label(x, y + 16, second, { anchor: 'middle', color, extra: HALO }) : '')

  function draw(time: number): string {
    const now = current(time)
    const quiet = 1 - 0.55 * phaseInOut(time, PAIR, PAIR + 0.6)
    let out = `<rect x="16" y="30" width="448" height="242" rx="5" fill="${COLOR.faint}" fill-opacity="0.10" stroke="${COLOR.faint}" stroke-width="0.8"/>`
    out += arrows(time)
    out += dots(control, 2.6, COLOR.dim, `opacity="${phaseOut(time, 0.1, 0.8).toFixed(2)}"`)
    out += fade(phaseOut(time, MEASURED_A, MEASURED_A + 0.8) * quiet, dots(measuredA, 2.6, COLOR.ink, 'opacity="0.75"'))
    out += fade(phaseOut(time, MEASURED_B, MEASURED_B + 0.8) * quiet, dots(measuredB, 2.6, COLOR.ink, 'opacity="0.75"'))
    out += fade(phaseOut(time, COMPARE, COMPARE + 0.8), dots(measuredAB, 2.6, COLOR.ink, 'opacity="0.75"'))
    if (now) {
      const seen = now.middle.slice(0, Math.floor(now.s * STEPS) + 1).concat([at(now.middle, now.s)])
      out += line('M' + seen.map((p) => `${n1(p[0])} ${n1(p[1])}`).join('L'), COLOR.pink, 2.2, 'stroke-linejoin="round" opacity="0.85"')
      out += dots(now.paths.map((path) => at(path, now.s)), 2.6, COLOR.pink, 'opacity="0.85"')
    }
    const added = phaseOut(time, COMPARE - 0.9, COMPARE - 0.3)
    out += fade(
      added,
      `<circle cx="${SUM[0]}" cy="${SUM[1]}" r="6" fill="${COLOR.bg}" stroke="${COLOR.soft}" stroke-width="1.6"/>` +
        name(SUM[0], SUM[1] + 25, { en: 'The two effects', ko: '두 효과를' }, { en: 'simply added', ko: '단순히 더한 위치' }, COLOR.soft)
    )
    out += fade(phaseOut(time, 0.1, 0.8), name(CONTROL[0], CONTROL[1] + 53, { en: 'Before', ko: '변경 전' }, undefined, COLOR.soft))
    out += fade(phaseOut(time, MEASURED_A, MEASURED_A + 0.8), label(TARGET_A[0] + 50, TARGET_A[1] + 4, { en: 'Gene A altered', ko: '유전자 A 변경' }, { color: COLOR.ink, extra: HALO, role: 'head' }))
    out += fade(phaseOut(time, MEASURED_B, MEASURED_B + 0.8), name(TARGET_B[0], TARGET_B[1] + 55, { en: 'Gene B altered', ko: '유전자 B 변경' }))
    out += fade(phaseOut(time, PAIR + 0.2, PAIR + 0.8), name(TARGET_AB[0] + 6, TARGET_AB[1] + 55, { en: 'A and B altered', ko: '유전자 A와 B 변경' }))

    out += label(18, 20, { en: 'Map of cell states (closer: more alike)', ko: '세포 상태 지도 (가까울수록 비슷한 세포)' }, { role: 'meta' })
    out += dots([[23, 286]], 2.6, COLOR.ink, 'opacity="0.75"') + label(32, 290, { en: 'Measured', ko: '측정한 세포' }, { role: 'meta' })
    out += fade(
      phaseOut(time, LEARN_A, LEARN_A + 0.6),
      dots([[139, 286]], 2.6, COLOR.pink) +
        label(148, 290, { en: 'AI prediction', ko: 'AI의 예측' }, { role: 'meta' }) +
        line(arrow([262, 286], [280, 286], 4), COLOR.soft, 1.2) +
        label(288, 290, { en: 'Learned direction', ko: '학습한 이동 방향' }, { role: 'meta' })
    )
    return out
  }

  return {
    seconds: END,
    draw,
    caption(time) {
      if (time < LEARN_A) return { en: 'Cells measured only before and after a gene is altered', ko: '유전자를 바꾸기 전과 후만 측정한 세포' }
      if (time < LEARN_B) return { en: 'Learning how cells move when gene A is altered', ko: '유전자 A를 바꾼 세포가 움직이는 방향의 학습' }
      if (time < PAIR) return { en: 'Learning how cells move when gene B is altered', ko: '유전자 B를 바꾼 세포가 움직이는 방향의 학습' }
      if (time < COMPARE) return { en: 'Prediction for A and B together, a pair not used in training', ko: '학습에 쓰지 않은 A와 B 조합의 예측' }
      return { en: 'Prediction for the new pair, close to the measured cells', ko: '학습에 쓰지 않은 조합에서도 측정과 가까운 예측' }
    },
  }
}
