/**
 * A two-layer fingerprint of clinical reports, after Ryu et al. (2026), ICML FM4LS Workshop.
 *
 * The six report sentences are made up. As in the paper, a language model weighs the sentences,
 * a second one puts each important sentence into one of 18 domains by at least three of five
 * votes, and a report becomes the share of each domain. The shares of all simulated reports go
 * through the isometric log-ratio transform and PCA, and a mixture of four Gaussians is fitted
 * by EM to the first three components. The map shows the first two. Shaded ellipses are the
 * fitted modes, and rings are reports with a negative silhouette, which lie closer on average to
 * the reports of another mode. Layer 1 is the probability of each mode. Layer 2 is the z-score of
 * each domain among the reports of the same mode. The paper also asks a permutation test whether
 * the domain is a signal of that mode; the domain that stands out here is the one it found for
 * M1. Reports are drawn again until about a fifth are rings and two reports of M1 have similar
 * probabilities but only one of them has a domain that stands out.
 */
import {
  COLOR, HALO, area, box, dots, label, line, mean, mix, n1, normal, phase, phaseInOut, phaseOut, range, type Bilingual,
  type Random, type Scene,
} from './core'

type Point = [number, number]

/** Domains in the order of the paper's Table 4: seven of the core of autism, nine others, two for format. */
const DOMAINS = 18
const [PLAY, SAMENESS, SENSORY] = [2, 4, 6]
const BASE = [1, 0.8, 0.7, 0.6, 0.5, 0.7, 0.5, 0, 0.1, 0, -0.2, 0.3, 0.7, -0.1, 0.1, 0, 0, 0.3]
/** Three directions in which reports differ most: physiological and adaptive, behaviour and mood, motor and executive. */
const DIRECTIONS = [
  [-1, -1, -0.8, -0.8, -0.6, -0.8, -0.5, 0, 0, 0, 1.8, 1.6, 1.2, 0.3, 0.3, 0, 0.8, 0],
  [-0.3, -0.3, 0, -0.4, -0.4, -0.3, 0, 1.8, 1.7, 0.6, -0.5, -0.3, -0.4, 0, -0.5, 0, 0, 0],
  [0, 0, 0.5, 0, -0.6, 0, 0, 0, 0, -0.7, 0, 0, 0, 1.4, 1.3, -1.2, 0, -0.7],
]
/** Four modes: number of reports, centre and spread along the three directions. */
const MODES = [
  { n: 45, at: [-0.9, -0.45, 0.25], sd: [0.3, 0.3, 0.28] },
  { n: 16, at: [-0.4, -0.55, -0.45], sd: [0.24, 0.22, 0.24] },
  { n: 62, at: [-0.15, 0.55, 0], sd: [0.5, 0.62, 0.42] },
  { n: 38, at: [1.25, -0.35, 0], sd: [0.55, 0.42, 0.36] },
]
const NOISE = 0.24
/** Reports of M1 that say far more about sameness than the others, the signal the paper found in that mode. */
const TAIL = 5
const USUAL = 2 // standard deviations of the grey band

const SENTENCES: Array<{ text: Bilingual; weight: number; votes?: number; domain?: number; name?: Bilingual }> = [
  { text: { en: 'Came with a caregiver', ko: '보호자와 함께 방문함' }, weight: 0.14 },
  {
    text: { en: 'Always wants the same route', ko: '늘 같은 길로 가려고 함' }, weight: 0.94, votes: 4, domain: SAMENESS,
    name: { en: 'Insistence on sameness', ko: '같은 것 고집' },
  },
  { text: { en: 'The visit took an hour', ko: '검사는 한 시간쯤 걸림' }, weight: 0.08 },
  {
    text: { en: 'Covers ears at loud sounds', ko: '큰 소리에 귀를 막음' }, weight: 0.8, votes: 5, domain: SENSORY,
    name: { en: 'Sensory processing', ko: '감각 처리' },
  },
  {
    text: { en: 'Likes to play alone', ko: '혼자 하는 놀이를 좋아함' }, weight: 0.7, votes: 3, domain: PLAY,
    name: { en: 'Relationships and play', ko: '관계와 놀이' },
  },
  { text: { en: 'Next visit arranged', ko: '다음 방문 날짜를 정함' }, weight: 0.11 },
]
const KEPT = SENTENCES.filter((s) => s.votes)

const ROW = { top: 66, step: 23, text: 10, bar: 208, barWidth: 32, votes: 264, name: 314 }
const SHARE = { left: 12, step: 25.6, width: 15, base: 284, height: 58 }
const MAP = { left: 12, right: 256, top: 34, bottom: 268, centred: 106 }
const PANEL = { left: 274, right: 470 }
/** Places of the mode names next to the centres. M1 takes the one farthest from the two example reports. */
const NAMES: Point[] = [[14, -30], [-26, -24], [0, 40], [0, -30]]
const FREE: Point[] = [[14, -30], [38, -14], [40, 8], [32, 28]]
const LAYER1 = { top: 32, step: 18, bar: 302 }
const LAYER2 = { title: 126, base: [176, 242], unit: 11, step: 10.5, width: 6.6 }

/** Start times in seconds. */
const VOTE = 3.4
const PROFILE = 7.4
const REPORTS = 10.8
const DENSE = 13.8
const BORDER = 15.6
const FIRST = 17.8
const SECOND = 21
const TWO = 24.2
const END = 27.4

function dot(a: number[], b: number[]): number {
  let sum = 0
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i]
  return sum
}
const unit = (v: number[]) => {
  const size = Math.sqrt(dot(v, v))
  return v.map((x) => x / size)
}
const directions = DIRECTIONS.map((d) => {
  const centre = mean(d)
  return unit(d.map((v) => v - centre)).map((v) => v * 3)
})

/** Isometric log-ratio coordinates on a Helmert basis: 18 shares become 17 free numbers. */
function ilr(shares: number[]): number[] {
  const logs = shares.map(Math.log)
  return range(DOMAINS - 1).map((k) => Math.sqrt((k + 1) / (k + 2)) * (mean(logs.slice(0, k + 1)) - logs[k + 1]))
}

/** The first three principal components, by power iteration. */
function principal(rows: number[][]): number[][] {
  const centre = rows[0].map((_, j) => mean(rows.map((r) => r[j])))
  const x = rows.map((r) => r.map((v, j) => v - centre[j]))
  const cov = centre.map(() => centre.map(() => 0))
  for (const r of x)
    for (let i = 0; i < r.length; i++) for (let j = 0; j < r.length; j++) cov[i][j] += (r[i] * r[j]) / x.length
  const axes = range(3).map((k) => {
    let v = unit(centre.map((_, i) => 1 + ((i * (k + 3)) % 5)))
    for (let step = 0; step < 30; step++) v = unit(cov.map((row) => dot(row, v)))
    const size = dot(v, cov.map((row) => dot(row, v)))
    cov.forEach((row, i) => row.forEach((_, j) => (row[j] -= size * v[i] * v[j])))
    return v
  })
  return x.map((r) => axes.map((axis) => dot(r, axis)))
}

interface Gaussian { weight: number; centre: number[]; cov: number[][] }

function density({ weight, centre, cov: [[a, b, c], [, d, e], [, , f]] }: Gaussian) {
  const inverse = [
    [d * f - e * e, c * e - b * f, b * e - c * d],
    [c * e - b * f, a * f - c * c, b * c - a * e],
    [b * e - c * d, b * c - a * e, a * d - b * b],
  ]
  const det = a * inverse[0][0] + b * inverse[0][1] + c * inverse[0][2]
  return (p: number[]) => {
    const off = p.map((v, i) => v - centre[i])
    return (weight / Math.sqrt(det)) * Math.exp(-dot(off, inverse.map((row) => dot(row, off))) / det / 2)
  }
}

/** EM for a mixture of Gaussians, started from the groups the reports were drawn from. */
function mixture(points: number[][], start: number[]) {
  let chance: number[][] = points.map((_, i) => MODES.map((_, m) => (start[i] === m ? 1 : 0)))
  let modes: Gaussian[] = []
  for (let step = 0; step < 12; step++) {
    modes = MODES.map((_, m) => {
      const total = chance.reduce((s, c) => s + c[m], 0)
      const centre = [0, 0, 0]
      const cov = [[1e-3, 0, 0], [0, 1e-3, 0], [0, 0, 1e-3]]
      points.forEach((p, n) => p.forEach((v, i) => (centre[i] += (chance[n][m] * v) / total)))
      points.forEach((p, n) => {
        for (let i = 0; i < 3; i++)
          for (let j = 0; j < 3; j++) cov[i][j] += (chance[n][m] * (p[i] - centre[i]) * (p[j] - centre[j])) / total
      })
      return { weight: total / points.length, centre, cov }
    })
    const at = modes.map(density)
    chance = points.map((p) => {
      const each = at.map((f) => f(p))
      const sum = each.reduce((a, b) => a + b, 0)
      return each.map((v) => v / sum)
    })
  }
  return { modes, chance }
}

function simulate(random: Random) {
  const reports = MODES.flatMap((mode, m) =>
    range(mode.n).map((i) => {
      const along = mode.at.map((v, k) => v + mode.sd[k] * normal(random))
      const logs = BASE.map((v, d) => v + along.reduce((s, a, k) => s + a * directions[k][d], 0) + NOISE * normal(random))
      // Some reports speak of one domain far more than the others do.
      if (m === 0 && i < TAIL) logs[SAMENESS] += 1
      else if (random() < 0.3) logs[Math.floor(random() * DOMAINS)] += 0.9
      const sum = logs.reduce((s, v) => s + Math.exp(v), 0)
      return { group: m, shares: logs.map((v) => Math.exp(v) / sum) }
    })
  )
  const points = principal(reports.map((r) => ilr(r.shares)))
  const { modes, chance } = mixture(points, reports.map((r) => r.group))
  const named = chance.map((c) => c.indexOf(Math.max(...c)))

  /** Whether a report lies closer on average to the reports of another mode than to those of its own. */
  const strays = points.map((p, i) => {
    const sum = MODES.map(() => 0)
    const count = MODES.map(() => 0)
    points.forEach((q, j) => {
      if (i === j) return
      sum[named[j]] += Math.sqrt((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2)
      count[named[j]]++
    })
    const far = sum.map((s, m) => (count[m] ? s / count[m] : Infinity))
    return far.some((v, m) => m !== named[i] && v < far[named[i]])
  })

  const members = range(points.length).filter((i) => named[i] === 0)
  const spread = range(DOMAINS).map((d) => {
    const v = members.map((i) => reports[i].shares[d])
    const centre = mean(v)
    return { centre, sd: Math.sqrt(mean(v.map((x) => (x - centre) ** 2))) }
  })
  const scores = (i: number) => reports[i].shares.map((v, d) => (v - spread[d].centre) / spread[d].sd)
  const largest = (z: number[], skip = -1) => Math.max(...z.map((v, d) => (d === skip ? 0 : Math.abs(v))))

  // The first report has one domain that stands out, the second has none.
  const calm = members.filter((i) => !strays[i] && chance[i][0] > 0.6 && chance[i][0] < 0.94)
  const first = calm.find((i) => {
    const z = scores(i)
    return z[SAMENESS] > 2.5 && z[SAMENESS] < 3.8 && largest(z, SAMENESS) < 2
  })
  const second = calm
    .filter((i) => first !== undefined && Math.hypot(points[i][0] - points[first][0], points[i][1] - points[first][1]) > 0.9)
    .find((i) => largest(scores(i)) < 1.8)
  const share = mean(strays.map(Number))
  const clear = first !== undefined && second !== undefined && share > 0.14 && share < 0.26
  const pair = [first ?? 0, second ?? 1]
  return { reports, points, modes, chance, strays, pair, scores: pair.map(scores), clear }
}

const fade = (opacity: number, markup: string) =>
  opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

export function create(random: Random): Scene {
  let sim = simulate(random)
  for (let i = 0; i < 600 && !sim.clear; i++) sim = simulate(random)
  const { reports, points, modes, chance, strays, pair, scores } = sim
  const shares = reports[pair[0]].shares

  // The map is turned so that M4 lies on the left and M3 at the bottom, as in the paper.
  const turn = [modes[3].centre[0] < modes[0].centre[0] ? 1 : -1, modes[2].centre[1] < modes[0].centre[1] ? -1 : 1]
  const flat = points.map((p): Point => [turn[0] * p[0], turn[1] * p[1]])
  const [xs, ys] = [0, 1].map((k) => flat.map((p) => p[k]))
  const low = [Math.min(...xs), Math.min(...ys)]
  const high = [Math.max(...xs), Math.max(...ys)]
  const scale = Math.min((MAP.right - MAP.left) / (high[0] - low[0]), (MAP.bottom - MAP.top) / (high[1] - low[1]))
  const place = ([x, y]: number[]): Point => [
    (MAP.left + MAP.right) / 2 + scale * (x - (low[0] + high[0]) / 2),
    (MAP.top + MAP.bottom) / 2 + scale * (y - (low[1] + high[1]) / 2),
  ]
  const spots = flat.map(place)
  const centres = modes.map((m) => place([turn[0] * m.centre[0], turn[1] * m.centre[1]]))
  const room = ([x, y]: Point) => Math.min(...pair.map((i) => Math.hypot(centres[0][0] + x - spots[i][0], centres[0][1] + y - 4 - spots[i][1])))
  const names = [[...FREE].sort((a, b) => room(b) - room(a))[0], ...NAMES.slice(1)]
  const enters = spots.map(() => REPORTS + 0.9 + 1.4 * random())

  const shade = modes
    .map((m, k) => {
      const [a, b, d] = [m.cov[0][0], turn[0] * turn[1] * m.cov[0][1], m.cov[1][1]]
      const middle = (a + d) / 2
      const gap = Math.hypot((a - d) / 2, b)
      const angle = (Math.atan2(2 * b, a - d) / 2) * (180 / Math.PI)
      return [0.5, 0.95, 1.4]
        .map((r) => {
          const [rx, ry] = [middle + gap, middle - gap].map((v) => n1(r * scale * Math.sqrt(v)))
          return `<ellipse rx="${rx}" ry="${ry}" transform="translate(${n1(centres[k][0])} ${n1(centres[k][1])}) rotate(${n1(angle)})" fill="${COLOR.ink}" fill-opacity="0.1"/>`
        })
        .join('')
    })
    .join('')

  const columnX = (d: number) => SHARE.left + SHARE.step * d
  const top = Math.max(...shares)

  /** The made-up report with the weight, the votes and the domain of each sentence. */
  function report(time: number): string {
    const kept = phaseOut(time, 2, 2.8)
    let out =
      `<rect x="4" y="4" width="472" height="190" rx="5" fill="${COLOR.faint}" fill-opacity="0.12" stroke="${COLOR.faint}" stroke-width="0.8"/>` +
      line('M10 49H470', COLOR.faint, 0.8) +
      label(ROW.text, 20, { en: 'Made-up report', ko: '지어낸 보고서' }, { color: COLOR.ink, role: 'head' }) +
      fade(phaseOut(time, 0.8, 1.2), label(ROW.bar, 42, { en: 'Weight', ko: '중요도' }, { role: 'meta' })) +
      fade(phaseOut(time, VOTE, VOTE + 0.4), label(ROW.votes - 4, 42, { en: '5 votes', ko: '판정 5번' }, { role: 'meta' })) +
      fade(phaseOut(time, VOTE + 0.9, VOTE + 1.3), label(ROW.name + 4, 42, { en: 'Domain', ko: '영역' }, { role: 'meta' }))
    SENTENCES.forEach((s, i) => {
      const y = ROW.top + i * ROW.step
      const grow = phaseOut(time, 0.9 + 0.12 * i, 1.6 + 0.12 * i)
      const row =
        label(ROW.text, y, s.text, { color: COLOR.ink }) +
        area(box(ROW.bar, y - 8, ROW.barWidth, 7), COLOR.faint) +
        (grow > 0 ? area(box(ROW.bar, y - 8, ROW.barWidth * s.weight * grow, 7), COLOR.ink) : '')
      out += s.votes ? row : fade(1 - 0.68 * kept, row)
      if (!s.votes || !s.name) return
      const start = VOTE + 0.4 + 0.7 * KEPT.indexOf(s)
      range(5).forEach((v) => {
        const shown = phaseOut(time, start + 0.14 * v, start + 0.14 * v + 0.2)
        const agrees = v !== 1 && v !== 3 ? true : s.votes === 5 || (v === 3 && s.votes === 4)
        out += fade(
          shown,
          `<circle cx="${ROW.votes + 9.4 * v}" cy="${y - 4.5}" r="3.4" fill="${agrees ? COLOR.ink : COLOR.bg}" stroke="${agrees ? COLOR.ink : COLOR.dim}" stroke-width="1.2"/>`
        )
      })
      out += fade(
        phaseOut(time, start + 0.8, start + 1.2),
        label(ROW.name + 4, y, s.name, { color: s.domain === SAMENESS ? COLOR.pink : COLOR.ink })
      )
    })
    return out
  }

  /** The share of each domain in the report. It shrinks into one dot of the map. */
  function profile(time: number): string {
    const away = phaseInOut(time, REPORTS, REPORTS + 0.9)
    if (time < PROFILE || away >= 1) return ''
    let bars = line(`M${SHARE.left - 2} ${SHARE.base}H${SHARE.left + 17 * SHARE.step + SHARE.width + 2}`, COLOR.dim)
    shares.forEach((v, d) => {
      const grow = phaseOut(time, PROFILE + 0.9 + 0.05 * d, PROFILE + 1.7 + 0.05 * d)
      const h = (SHARE.height * v * grow) / top
      if (h > 0.3) bars += area(box(columnX(d), SHARE.base - h, SHARE.width, h), d === SAMENESS ? COLOR.pink : COLOR.soft)
    })
    const spot = spots[pair[0]]
    const goal = [spot[0] + MAP.centred, spot[1]]
    const size = mix(1, 0.02, away)
    const from = [240, SHARE.base - 30]
    let out = `<g transform="translate(${n1(mix(from[0], goal[0], away))} ${n1(mix(from[1], goal[1], away))}) scale(${size.toFixed(3)}) translate(${-from[0]} ${-from[1]})">${bars}</g>`
    out += fade(
      phaseOut(time, PROFILE + 0.3, PROFILE + 0.8) * (1 - phaseOut(time, REPORTS, REPORTS + 0.3)),
      label(ROW.text, 212, { en: 'Share of each of the 18 domains in the report', ko: '보고서에서 18개 영역이 각각 차지하는 비율' }, { role: 'meta' })
    )
    KEPT.forEach((s, i) => {
      const go = phaseInOut(time, PROFILE + 0.1 + 0.15 * i, PROFILE + 1.1 + 0.15 * i)
      if (go <= 0 || go >= 1 || s.domain === undefined) return
      const y = ROW.top + SENTENCES.indexOf(s) * ROW.step - 4
      const at: Point = [mix(ROW.name, columnX(s.domain) + SHARE.width / 2, go), mix(y, SHARE.base - 4, go)]
      out += dots([at], 3.4, s.domain === SAMENESS ? COLOR.pink : COLOR.ink)
    })
    return out
  }

  function map(time: number): string {
    if (time < REPORTS) return ''
    const marked = phaseOut(time, BORDER, BORDER + 0.7)
    const linked = phaseOut(time, FIRST + 0.5, FIRST + 1.3)
    const two = phaseOut(time, TWO, TWO + 0.5)
    const full: Point[] = []
    const turning: Point[] = []
    spots.forEach((p, i) => {
      if (i === pair[0] || time < enters[i]) return
      ;(strays[i] ? turning : full).push(p)
    })
    const rings = turning
      .map(([x, y]) => `<circle cx="${n1(x)}" cy="${n1(y)}" r="2.5" fill="${COLOR.bg}" stroke="${COLOR.ink}" stroke-width="1.2"/>`)
      .join('')
    const [a, b] = pair.map((i) => spots[i])
    let out =
      `<rect x="${MAP.left - 4}" y="${MAP.top - 8}" width="${MAP.right - MAP.left + 8}" height="${MAP.bottom - MAP.top + 16}" rx="5" fill="${COLOR.faint}" fill-opacity="0.12" stroke="${COLOR.faint}" stroke-width="0.8"/>` +
      fade(phaseOut(time, DENSE, DENSE + 1), shade) + dots(full, 2.6, COLOR.soft)
    out += marked < 1 ? dots(turning, 2.6, COLOR.soft) : ''
    out += fade(marked, rings)
    if (linked > 0)
      out += fade(
        1 - phaseOut(time, SECOND - 0.4, SECOND),
        centres
          .map((c, m) => {
            const p = chance[pair[0]][m]
            return p < 0.005 ? '' : line(`M${n1(a[0])} ${n1(a[1])}L${n1(mix(a[0], c[0], linked))} ${n1(mix(a[1], c[1], linked))}`, COLOR.pink, 0.8 + 4 * p, 'opacity="0.75"')
          })
          .join('')
      )
    const big = (p: Point, color: string) =>
      `<circle cx="${n1(p[0])}" cy="${n1(p[1])}" r="5" fill="${color}" stroke="${COLOR.bg}" stroke-width="1.5"/>`
    out += fade(two, big(b, COLOR.ink)) + fade(phaseOut(time, REPORTS + 0.6, REPORTS + 0.9), big(a, COLOR.pink))
    out += fade(
      phaseOut(time, DENSE + 0.6, DENSE + 1.1),
      centres.map(([x, y], m) => label(x + names[m][0], y + names[m][1], `M${m + 1}`, { anchor: 'middle', color: COLOR.ink, extra: HALO })).join('')
    )
    out += fade(phaseOut(time, REPORTS + 0.6, REPORTS + 1), label(MAP.left - 2, 18, { en: 'Each dot is a report (closer: alike)', ko: '점 하나가 보고서 하나 (가까울수록 비슷)' }, { role: 'meta' }))
    out += fade(
      marked,
      `<circle cx="${MAP.left + 3}" cy="288" r="3" fill="${COLOR.bg}" stroke="${COLOR.ink}" stroke-width="1.2"/>` +
        label(MAP.left + 13, 292.5, { en: 'Closer to reports of another mode', ko: '다른 모드의 보고서와 더 가까움' }, { role: 'meta' })
    )
    const shift = MAP.centred * (1 - phaseInOut(time, FIRST - 0.5, FIRST + 0.3))
    return shift > 0 ? `<g transform="translate(${n1(shift)} 0)">${out}</g>` : out
  }

  /** The two layers of the first report, and later of the second one. */
  function fingerprint(time: number): string {
    if (time < FIRST) return ''
    const second = phaseOut(time, SECOND, SECOND + 0.5)
    const grown = [phaseOut(time, FIRST + 0.8, FIRST + 1.7), phaseOut(time, TWO + 0.3, TWO + 1.1)]
    const tint = [COLOR.pink, COLOR.ink]
    const width = PANEL.right - LAYER1.bar
    let out =
      line(`M${PANEL.left - 9} 12V292`, COLOR.faint, 0.9) +
      label(PANEL.left, 18, { en: 'Layer 1: mode probability', ko: '첫째 층: 모드별 확률' }, { color: COLOR.ink, role: 'head' })
    MODES.forEach((_, m) => {
      const y = LAYER1.top + m * LAYER1.step
      out += label(PANEL.left, y + 9.5, `M${m + 1}`, { role: 'meta' }) + area(box(LAYER1.bar, y, width, 11), COLOR.faint, 'fill-opacity="0.6"')
      pair.forEach((i, k) => {
        const w = width * chance[i][m] * grown[k]
        if (w > 0.4) out += area(box(LAYER1.bar, y + 0.5 + 5.2 * k, w, 4.8), tint[k])
      })
    })
    out = fade(phaseOut(time, FIRST + 0.2, FIRST + 0.7), out)

    const strip = (k: number, open: number) => {
      const base = LAYER2.base[k]
      const grow = k === 0 ? phaseOut(time, SECOND + 0.6, SECOND + 1.6) : phaseOut(time, TWO + 0.6, TWO + 1.6)
      const high = USUAL * LAYER2.unit
      let markup = area(box(PANEL.left, base - high, PANEL.right - PANEL.left, 2 * high), COLOR.faint, 'fill-opacity="0.6"')
      scores[k].forEach((z, d) => {
        const h = z * LAYER2.unit * grow
        if (Math.abs(h) < 0.2) return
        const usual = Math.abs(z) < USUAL
        markup += area(
          box(PANEL.left + 2 + d * LAYER2.step, h > 0 ? base - h : base, LAYER2.width, Math.abs(h)),
          tint[k], usual ? 'opacity="0.55"' : ''
        )
      })
      markup += line(`M${PANEL.left} ${base}H${PANEL.right}`, COLOR.soft, 0.8)
      if (k === 0)
        markup += fade(
          phaseOut(time, SECOND + 1.4, SECOND + 1.9),
          label(PANEL.left + 2 + (SAMENESS + 1) * LAYER2.step, base - high - 5, { en: 'Insistence on sameness', ko: '같은 것 고집' }, { color: COLOR.pink, role: 'meta' })
        )
      return fade(open, markup)
    }
    out += fade(
      second,
      label(PANEL.left, LAYER2.title, { en: 'Layer 2: vs the M1 average', ko: '둘째 층: M1 평균과의 차이' }, { color: COLOR.ink, role: 'head' }) +
        area(box(PANEL.left, 281, 14, 11), COLOR.faint, 'fill-opacity="0.9"') +
        label(PANEL.left + 20, 291, { en: 'Usual range in M1', ko: 'M1의 보통 범위' }, { role: 'meta' })
    )
    return out + strip(0, second) + strip(1, phaseOut(time, TWO + 0.2, TWO + 0.7))
  }

  return {
    seconds: END,
    draw: (time) => fade(1 - phase(time, REPORTS, REPORTS + 0.6), report(time)) + profile(time) + map(time) + fingerprint(time),
    caption(time) {
      if (time < VOTE) return { en: 'Important sentences picked out by a language model', ko: '언어모델이 고른 보고서의 중요한 문장' }
      if (time < PROFILE) return { en: 'The domain with at least three of five votes', ko: '다섯 번 가운데 세 번 이상 같은 판정이 나온 영역' }
      if (time < REPORTS) return { en: 'One report as the shares of 18 domains', ko: '18개 영역의 비율로 나타낸 보고서 한 건' }
      if (time < DENSE) return { en: 'Many reports, closer together when their shares are alike', ko: '영역의 비율이 비슷할수록 가까이 놓인 보고서들' }
      if (time < FIRST) return { en: 'Modes: four crowded places with blurred borders', ko: '모드: 보고서가 많이 모인 네 자리와 흐릿한 경계' }
      if (time < SECOND) return { en: 'Layer 1: how likely the report is to belong to each mode', ko: '첫째 층: 보고서가 각 모드에 속할 확률' }
      if (time < TWO) return { en: 'Layer 2: domains unlike other reports of the same mode', ko: '둘째 층: 같은 모드의 다른 보고서와 차이가 큰 영역' }
      return { en: 'Two reports of the same mode with different second layers', ko: '같은 모드에 속하지만 둘째 층이 다른 두 보고서' }
    },
  }
}

