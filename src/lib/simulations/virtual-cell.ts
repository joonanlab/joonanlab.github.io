/**
 * Virtual cell, after AnnFlux Fig. 1a (Choi et al., 2026).
 *
 * Control cells move through a drift field that depends on the perturbing object.
 * Each path is an Euler-Maruyama solution of dx = v(x, s, object) ds + sigma dW.
 * Gene A and Drug B have a measured population (dashed ring); C+D has none.
 */
import { COLOR, HALO, WIDTH, arrow, clamp, label, line, mean, mix, n1, normal, phase, range, type Random, type Scene } from './core'

type Point = [number, number]

const CELLS = 34
const STEPS = 60
const SIGMA = 27
const CONTROL: Point = [78, 146]
/** The pull towards the target grows as 1 / (1 + SLACK - s) and leaves this share of the way. */
const SLACK = 0.25
const LEFT = SLACK / (1 + SLACK)

const TURN = 3.1 // seconds for one object
const MOVE = 2.5

const OBJECTS = [
  {
    name: 'Gene A',
    color: COLOR.pink,
    measured: true,
    caption: { en: 'Movement of control cells under perturbation of Gene A', ko: 'Gene A 교란에 따른 대조군 세포의 이동' },
  },
  {
    name: 'Drug B',
    color: COLOR.orange,
    measured: true,
    caption: { en: 'Movement of control cells under Drug B', ko: 'Drug B 처리에 따른 대조군 세포의 이동' },
  },
  {
    name: 'C + D',
    color: COLOR.ink,
    measured: false,
    caption: {
      en: 'Predicted cell state for C + D, a combination absent from training',
      ko: '학습에 없던 조합 C + D의 세포 상태 예측',
    },
  },
]

export function create(random: Random): Scene {
  const control = range(CELLS).map((): Point => [CONTROL[0] + 14 * normal(random), CONTROL[1] + 14 * normal(random)])
  const rows = [56, 146, 236]

  const objects = OBJECTS.map((object, k) => {
    const target: Point = [368 + 8 * (random() - 0.5), rows[k] + 10 * (random() - 0.5)]
    const aim = target.map((v, i) => CONTROL[i] + (v - CONTROL[i]) / (1 - LEFT)) as Point
    const waves = range(2).map(() => ({
      kx: mix(0.012, 0.024, random()),
      ky: mix(0.012, 0.026, random()),
      shift: 2 * Math.PI * random(),
      size: (random() < 0.5 ? -1 : 1) * mix(55, 105, random()),
    }))
    const drift = ([x, y]: Point, s: number): Point => {
      const pull = 1 / (1 + SLACK - s)
      let vx = (aim[0] - x) * pull
      let vy = (aim[1] - y) * pull
      for (const w of waves) {
        const c = w.size * (1 - s) * Math.cos(w.kx * x + w.ky * y + w.shift)
        vx += 0.4 * c
        vy -= c
      }
      return [vx, vy]
    }

    const ds = 1 / STEPS
    const paths = control.map((start) => {
      const path = [start]
      for (let i = 0; i < STEPS; i++) {
        const [x, y] = path[i]
        const v = drift(path[i], i * ds)
        path.push([
          x + v[0] * ds + SIGMA * Math.sqrt(ds) * normal(random),
          y + v[1] * ds + SIGMA * Math.sqrt(ds) * normal(random),
        ])
      }
      return path
    })
    const middle = range(STEPS + 1).map((i): Point => [mean(paths.map((p) => p[i][0])), mean(paths.map((p) => p[i][1]))])
    return { ...object, drift, paths, middle, end: middle[STEPS] }
  })

  const grid = range(13).flatMap((i) => range(8).map((j): Point => [22 + i * 36, 24 + j * 36]))
  const at = (path: Point[], s: number): Point => {
    const f = clamp(s) * STEPS
    const i = Math.min(STEPS - 1, Math.floor(f))
    return [mix(path[i][0], path[i + 1][0], f - i), mix(path[i][1], path[i + 1][1], f - i)]
  }
  const progress = (time: number, k: number) => clamp((time - k * TURN - 0.4) / MOVE)

  function field(time: number): string {
    const now = Math.min(objects.length - 1, Math.max(0, Math.floor(time / TURN)))
    const turned = now ? phase(time, now * TURN, now * TURN + 0.5) : 1
    const flow = (k: number, p: Point) => objects[k].drift(p, 0.6 * progress(time, k))
    let d = ''
    for (const p of grid) {
      const v = flow(now, p)
      const u = turned < 1 ? flow(now - 1, p) : v
      const w: Point = [mix(u[0], v[0], turned), mix(u[1], v[1], turned)]
      const speed = Math.hypot(w[0], w[1])
      const size = clamp(speed / 330, 0.12, 1) * 19
      d += arrow(p, [p[0] + (w[0] / speed) * size, p[1] + (w[1] / speed) * size], 3.6)
    }
    return line(d, COLOR.ink, 0.9, 'opacity="0.24"')
  }

  const cell = ([x, y]: Point, color: string) =>
    `<circle cx="${n1(x)}" cy="${n1(y)}" r="4.1" fill="${color}" fill-opacity="0.82" stroke="${COLOR.bg}" stroke-width="0.9"/>`

  return {
    seconds: TURN * objects.length,
    draw(time) {
      let out = field(time)
      for (const o of objects) {
        if (o.measured) {
          out += `<circle cx="${n1(o.end[0])}" cy="${n1(o.end[1])}" r="30" fill="none" stroke="${o.color}" stroke-opacity="0.75" stroke-dasharray="3 4"/>`
        }
      }
      out += control.map((p) => cell(p, COLOR.dim)).join('')
      objects.forEach((o, k) => {
        const s = progress(time, k)
        if (s > 0) {
          const f = s * STEPS
          const seen = o.middle.slice(0, Math.floor(f) + 1).concat([at(o.middle, s)])
          out += line('M' + seen.map((p) => `${n1(p[0])} ${n1(p[1])}`).join('L'), o.color, 2, 'stroke-linejoin="round" opacity="0.7"')
          out += o.paths.map((path) => cell(at(path, s), o.color)).join('')
        }
        out += label(o.end[0] + 38, o.end[1] + 5, o.name, { color: s > 0 ? o.color : COLOR.dim, extra: HALO })
      })
      out += label(CONTROL[0], CONTROL[1] + 58, { en: 'Control cells', ko: '대조군 세포' }, { anchor: 'middle', extra: HALO })
      out += line('M20 287h22', COLOR.soft, 1, 'stroke-dasharray="3 4"')
      out += label(50, 291, { en: 'Measured population', ko: '측정한 세포 집단' })
      out += label(WIDTH - 12, 291, { en: 'Arrows: drift field', ko: '화살표: drift field' }, { anchor: 'end' })
      return out
    },
    caption: (time) => objects[Math.min(objects.length - 1, Math.max(0, Math.floor(time / TURN)))].caption,
  }
}
