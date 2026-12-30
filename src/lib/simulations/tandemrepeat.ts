/**
 * Rare tandem repeat expansions in autism, after Kim et al. (2024), Psychiatry and Clinical
 * Neurosciences (doi:10.1111/pcn.13676).
 *
 * 1. Repeat instability and expansion: at one locus, short 1-6 letter units (illustrated by CAG)
 *    are repeated across both strands of DNA. Extra units drop into one person's strand, then the
 *    view pulls back to compare unit counts across representative individuals.
 * 2. Whole-genome scan of 634 Korean families (12,929 expanded repeat loci): DBSCAN runs per locus
 *    to flag rare outlier expansions. Crucially, unaffected family members carry them too (~14 per
 *    person on average).
 * 3. Autistic children (555) vs unaffected siblings (195) and cortical layer 2/3 enrichment: rare
 *    expansions show a modest excess in protein-coding genes (OR 1.09) and a clearer enrichment in
 *    genes active early in brain development in upper-layer (L2/3) cortical neurons (OR 1.23).
 * 4. Layer 4 neuron DNA switch and clinical score distributions: autistic children carrying a rare
 *    expansion in a regulatory switch active in middle-layer (L4) neurons show higher mean social
 *    difficulties (SRS 76.5 vs 71.9) and lower mean everyday living skills (VABS 62.7 vs 68.0),
 *    with wide individual overlap that precludes individual prediction.
 * 5. Honest limits, statistical power, and ancestry replication: effects are small, 0 single loci
 *    could be confirmed (pinpointing one locus may require >=10,000 people), and European ancestry
 *    data showed only a weak signal in a different cortical layer. Every person here is simulated.
 */
import {
  COLOR, HALO, area, arrow, box, clamp, dots, label, line, mean, mix, n1, normal, phase, phaseInOut, phaseOut,
  placeMotif, range, shuffle, type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_PERSON_BUST, MOTIF_PYRAMIDAL_MINI } from './motifs/common'

const MONO = 'font-family:var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)'

const DEFS = MOTIF_PERSON_BUST + MOTIF_PYRAMIDAL_MINI

const PEOPLE = 80
const PLACES = 8
/** People drawn one by one at the first locus. */
const SHOWN = 8
/** Carrier with a long repeat at the first locus, and a neighbour with a typical count. */
const CARRIER = 5
const NEIGHBOUR = 4
const UNIT = 'CAG'
const PAIR: Record<string, string> = { A: 'T', T: 'A', C: 'G', G: 'C' }
const FLANK = ['GAT', 'TCA']
const USUAL = 4
const ADDED = 5
/** Nucleotide close-up layout: two rows of double-stranded DNA. */
const STRAND = { left: 14, right: 466, top: [92, 196], step: 13.4, h: 36 }

/** Cohort bar layout (Act 1 pullback). */
const COUNT = { left: 96, right: 462, max: 46 }
const PERSON = { top: 66, row: 24, h: 11 }

/** Genome-wide locus scan layout (Act 2). */
const SCAN_CARD = { x: 14, y: 50, w: 310, h: 206 }
const SCAN_TRACK = { left: 68, right: 312, top: 82, row: 21 }
const STAT_CARD = { x: 334, y: 50, w: 132, h: 206 }

/** Case-sibling burden layout (Act 3). */
const CHILDREN = 4000
const DRAWN = 25
const GENES = [
  { rate: 4, ratio: 1.09, orText: 'OR 1.09', pct: '+9%' },
  { rate: 1.6, ratio: 1.23, orText: 'OR 1.23', pct: '+23%' },
]
const BAR = { left: 242, step: 4.8, lines: 3 }
const CARD_TOP = [50, 158]
const GROUP_Y = [
  [88, 116],
  [196, 224],
]

/** Layer 4 DNA switch clinical score distributions (Act 4). */
const SCORES = [
  {
    means: [71.9, 76.5],
    delta: '+4.6',
    sd: 10,
    from: 40,
    to: 108,
    cardX: 14,
    left: 26,
    right: 222,
    title: { en: 'Social difficulties (SRS)', ko: '사회적 어려움 (SRS)' },
    dir: { en: 'Higher: more →', ko: '높을수록 어려움 →' },
  },
  {
    means: [68.0, 62.7],
    delta: '−5.3',
    sd: 15,
    from: 17,
    to: 119,
    cardX: 246,
    left: 258,
    right: 454,
    title: { en: 'Everyday living skills (VABS)', ko: '일상생활 능력 (VABS)' },
    dir: { en: 'Higher: stronger →', ko: '높을수록 높음 →' },
  },
]
const GROUPS = [90, 50]
const BASE = [171, 238]
const BIN = 4.8
const SHARE = 20

/** Timeline in seconds (46.0s = ~1.5x original 31s, 5 substantive scientific acts). */
const SECOND = 2.4
const ADD = 3.2
const ADD_STEP = 0.56
const ZOOM = 6.5
const FAR = 7.7
const GATHER = 10.6
const SCAN = 13.4
const BASELINE = 15.2
const COMPARE = 19.6
const LAYER = 23.6
const PHENOTYPE = 28.6
const SCORES_IN = 30.2
const SUMMARY = 38.6
const LIMITS = 40.2
const ANCESTRY = 42.4
const END = 46.0

const X_BAR = (count: number) => mix(COUNT.left, COUNT.right, count / COUNT.max)
const X_SCAN = (count: number) => mix(SCAN_TRACK.left, SCAN_TRACK.right, count / COUNT.max)

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

/** DBSCAN on one locus: true for values that belong to no core cluster. */
function outliers(values: number[]): boolean[] {
  const center = mean(values)
  const eps = 4 * Math.sqrt(mean(values.map((v) => (v - center) ** 2)))
  const near = values.map((v) => values.filter((w) => Math.abs(v - w) <= eps).length)
  const cores = values.filter((_, i) => near[i] >= Math.log2(values.length))
  return values.map((v) => cores.every((c) => Math.abs(c - v) > eps))
}

/** Number of rare events in one child (Knuth). */
function poisson(rate: number, random: Random): number {
  const limit = Math.exp(-rate)
  let count = 0
  for (let p = random(); p > limit; p *= random()) count++
  return count
}

/** Stratified standard normal draws keeping the published mean and spread. */
function spread(n: number, random: Random): number[] {
  const many = range(n * SHARE).map(() => normal(random)).sort((a, b) => a - b)
  return range(n).map((i) => clamp(many[i * SHARE + Math.floor(random() * SHARE)], -2.3, 2.3))
}

/** Dots stacked over a horizontal axis by discrete bin. */
function stack(values: number[], x: (v: number) => number): Array<[number, number]> {
  const used = new Map<number, number>()
  return values.map((v) => {
    const bin = Math.round(x(v) / BIN)
    const level = used.get(bin) ?? 0
    used.set(bin, level + 1)
    return [bin * BIN, level]
  })
}

export function create(random: Random): Scene {
  const carriers = [1, ...shuffle([0, 1, 1, 1, 2, 2, 1], random)]
  const places = range(PLACES).map((place) => {
    const usual = place ? 6 + 6 * random() : USUAL + 0.6
    const width = 0.7 + 0.5 * random()
    const counts = range(PEOPLE).map((i) => {
      if (place === 0 && i === NEIGHBOUR) return USUAL
      const carrier = place === 0 ? i === CARRIER : i < carriers[place]
      return Math.max(2, Math.round(usual + (carrier ? 23 + 10 * random() : width * clamp(normal(random), -2.4, 2.4))))
    })
    return { counts, rare: outliers(counts), lift: counts.map(() => random() - 0.5) }
  })

  const burden = GENES.map(({ rate, ratio }) =>
    [rate, rate * ratio].map((r) => Math.round(DRAWN * mean(range(CHILDREN).map(() => poisson(r, random)))))
  )

  const scores = SCORES.map((cfg) => {
    const x = (v: number) => mix(cfg.left, cfg.right, (v - cfg.from) / (cfg.to - cfg.from))
    const groups = GROUPS.map((n, g) => {
      const values = spread(n, random).map((z) => cfg.means[g] + cfg.sd * z)
      return { points: stack(shuffle(values, random), x), mean: x(mean(values)), labelMean: cfg.means[g] }
    })
    return { ...cfg, groups }
  })

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`
  const window = (time: number, from: number, to: number) =>
    phaseInOut(time, from - 0.25, from + 0.35) * (1 - phaseInOut(time, to - 0.45, to + 0.15))

  /** A run of repeat unit tiles, the final tile possibly fractional. */
  function boxes(x: number, y: number, step: number, h: number, shown: number): string {
    let d = ''
    for (let i = 0; i < shown; i++) d += box(x + i * step, y, Math.max(0.5, (step - 1.5) * Math.min(1, shown - i)), h)
    return d
  }

  const rowY = (person: number) => PERSON.top + person * PERSON.row
  const placeY = (place: number) => SCAN_TRACK.top + place * SCAN_TRACK.row

  const person = (x: number, y: number, color: string = COLOR.soft, scale = 0.07) =>
    placeMotif('m-person-bust', x, y, scale, { color })

  const [first] = places

  /** Act 1 close-up and smooth zoom-out of two DNA strands into unit-count bars. */
  function strands(time: number): string {
    const far = phaseInOut(time, ZOOM, FAR)
    const near = 1 - phase(time, ZOOM, ZOOM + 0.55)
    const step = mix(3 * STRAND.step, (COUNT.right - COUNT.left) / COUNT.max, far)
    const letter = step / 3
    const left = mix(STRAND.left + 3 * STRAND.step, COUNT.left, far)
    const h = mix(STRAND.h, PERSON.h, far)
    const size = `style="${MONO};font-size:${n1(1.12 * letter)}px;font-weight:600"`

    const units = range(USUAL + ADDED).map((k) => {
      const start = ADD + ADD_STEP * (k - USUAL)
      return k < USUAL
        ? { gap: 1, in: 1 }
        : { gap: phaseOut(time, start, start + 0.28), in: phaseOut(time, start + 0.14, start + 0.48) }
    })

    const pairs = (text: string, x: number, y: number, top: string, bottom: string) =>
      text
        .split('')
        .map((base, i) => {
          const at = x + (i + 0.5) * letter
          return (
            label(at, y + 0.39 * h, base, { anchor: 'middle', color: top, extra: size }) +
            label(at, y + 0.92 * h, PAIR[base], { anchor: 'middle', color: bottom, extra: size }) +
            line(`M${n1(at)} ${n1(y + 0.46 * h)}v${n1(0.09 * h)}`, COLOR.dim, 0.9)
          )
        })
        .join('')

    const names: Bilingual[] = [
      { en: 'Most people', ko: '대부분의 사람' },
      { en: 'One person', ko: '한 사람' },
    ]

    const strand = (row: number) => {
      const y = mix(STRAND.top[row], rowY(row ? CARRIER : NEIGHBOUR), far)
      const more = row ? Math.min(first.counts[CARRIER] - USUAL - ADDED, 26 * Math.max(0, time - FAR + 0.15)) : 0
      let tiles = ''
      let text = ''
      let x = left
      units.slice(0, row ? USUAL + ADDED : USUAL).forEach((unit, k) => {
        const isNew = k >= USUAL
        const lit = row ? 1 : phaseOut(time, 0.45 + 0.24 * k, 0.78 + 0.24 * k)
        const top = y - 0.75 * h * (1 - unit.in)
        const at = x - 0.5 * step * (1 - unit.gap)
        if (unit.in > 0) {
          tiles += area(
            box(at, top, step - 1.5, h),
            isNew ? COLOR.pink : COLOR.soft,
            `opacity="${(unit.in * lit * mix(0.22, 1, far)).toFixed(2)}"`
          )
          if (near > 0) {
            text += fade(unit.in, pairs(UNIT, at - 0.7, top, isNew ? COLOR.pink : COLOR.ink, isNew ? COLOR.pink : COLOR.soft))
          }
        }
        x += step * unit.gap
      })
      const count = row
        ? units.filter((u) => u.in > 0.5).length
        : range(USUAL).filter((k) => time > 0.6 + 0.24 * k).length
      const end = x + 3 * letter
      const rails = `M${STRAND.left} ${n1(y - 3)}H${n1(end)}M${STRAND.left} ${n1(y + h + 3)}H${n1(end)}`
      return (
        person(mix(STRAND.left + 8, 68, far), mix(y - 22, y + PERSON.h / 2, far), row && count > USUAL ? COLOR.pink : COLOR.soft, mix(0.078, 0.068, far)) +
        tiles +
        (more > 0 ? area(boxes(x, y, step, h, more), COLOR.pink) : '') +
        fade(
          near,
          line(rails, COLOR.dim, 1) +
            pairs(FLANK[0], STRAND.left, y, COLOR.dim, COLOR.dim) +
            text +
            pairs(FLANK[1], x, y, COLOR.dim, COLOR.dim) +
            fade(1 - phase(time, ZOOM, ZOOM + 0.25), label(STRAND.left + 23, y - 16, names[row], { color: COLOR.ink, extra: 'style="font-weight:500"' })) +
            (count
              ? label(STRAND.right, y - 16, `${UNIT} × ${count}`, {
                  anchor: 'end',
                  color: count > USUAL ? COLOR.pink : COLOR.ink,
                  extra: `style="${MONO};font-size:15px;font-weight:600"`,
                })
              : '')
        )
      )
    }

    const addedDone = phaseOut(time, ADD + ADD_STEP * 1.2, ADD + ADD_STEP * 2.4) * near
    return (
      strand(0) +
      fade(phaseOut(time, SECOND, SECOND + 0.55), strand(1)) +
      fade(
        addedDone,
        rbox(STRAND.left, 252, 196, 20, 10, COLOR.pink, `fill-opacity="0.12" stroke="${COLOR.pink}" stroke-opacity="0.45" stroke-width="0.9"`) +
          label(STRAND.left + 12, 265.5, { en: 'Extra CAG units expand the repeat', ko: 'CAG 단위가 더해져 반복서열 확장' }, { color: COLOR.pink, role: 'meta' })
      )
    )
  }

  /** Act 1 wrapper: nucleotide close-up pulling back to 8 individuals at one locus. */
  function people(time: number): string {
    const gone = phaseInOut(time, GATHER - 0.15, GATHER + 0.45)
    if (gone >= 1) return ''
    const step = (COUNT.right - COUNT.left) / COUNT.max
    let bars = ''
    let icons = ''
    range(SHOWN).forEach((i) => {
      if (i === CARRIER || i === NEIGHBOUR) return
      const y = rowY(i)
      bars += boxes(COUNT.left, y, step, PERSON.h, Math.min(first.counts[i], 20 * Math.max(0, time - FAR - 0.07 * i)))
      icons += person(68, y + PERSON.h / 2, COLOR.soft, 0.068)
    })

    const near = 1 - phase(time, ZOOM, ZOOM + 0.45)
    const seen = phaseOut(time, FAR - 0.15, FAR + 0.35)
    const known = phaseOut(time, FAR + 1.0, FAR + 1.55)

    // Repeat-count scale axis at bottom during pulled-back view
    let axis = line(`M${COUNT.left} 258H${COUNT.right}`, COLOR.faint, 0.9)
    ;[0, 10, 20, 30, 40].forEach((v) => {
      const tx = X_BAR(v)
      axis +=
        line(`M${n1(tx)} 258v4`, COLOR.dim, 0.9) +
        label(tx, 271, String(v), { anchor: 'middle', color: COLOR.dim, role: 'meta' })
    })

    return fade(
      1 - gone,
      label(14, 24, { en: 'Tandem repeat expansion', ko: 'DNA 반복서열 확장' }, { color: COLOR.ink, role: 'head' }) +
        label(14, 39, {
          en: 'Short 1-6 letter units repeat and vary in count across people',
          ko: '1~6글자 짧은 단위가 되풀이되며 사람마다 횟수가 다름',
        }, { role: 'meta', color: COLOR.soft }) +
        fade(near, label(466, 24, { en: 'Example: CAG motif', ko: '예시 단위: CAG' }, { anchor: 'end', role: 'meta', color: COLOR.dim })) +
        fade(
          seen,
          icons +
            label(52, rowY(NEIGHBOUR) + 9, { en: 'Typical', ko: '보통' }, { anchor: 'end', role: 'meta', color: COLOR.dim }) +
            label(52, rowY(CARRIER) + 9, { en: 'Carrier', ko: '확장' }, { anchor: 'end', role: 'meta', color: COLOR.pink }) +
            area(box(COUNT.left, 50, 6.5, 9), COLOR.soft) +
            label(COUNT.left + 12, 58, { en: '= 1 CAG unit', ko: '= CAG 단위 1개' }, { role: 'meta', color: COLOR.soft }) +
            axis +
            label(462, 286, { en: 'Repeat units at one locus →', ko: '한 자리에서의 반복 횟수 →' }, { anchor: 'end', role: 'meta', color: COLOR.soft })
        ) +
        area(bars, COLOR.soft) +
        strands(time) +
        fade(
          known,
          label(COUNT.right, rowY(CARRIER) - 6, { en: 'Far longer than in others', ko: '다른 사람보다 훨씬 긴 반복' }, {
            anchor: 'end',
            color: COLOR.pink,
            extra: 'style="font-size:11px;font-weight:600"',
          })
        )
    )
  }

  /** Act 2: Whole-genome scan across 634 Korean families (12,929 loci), DBSCAN rare outliers, and ~14/person baseline. */
  function genome(time: number): string {
    const shown = phaseInOut(time, GATHER - 0.1, GATHER + 0.35) * (1 - phaseInOut(time, COMPARE - 0.45, COMPARE + 0.15))
    if (time < GATHER - 0.1 || shown <= 0) return ''

    const usual: Array<[number, number]> = []
    const rare: Array<[number, number]> = []
    let rows = ''

    places.forEach(({ counts, rare: noise, lift }, p) => {
      const start = p ? GATHER + 0.75 + 0.14 * p : GATHER
      const seen = phaseOut(time, start, start + 0.45)
      if (seen <= 0) return
      const y = placeY(p)
      rows += fade(
        seen,
        line(`M${SCAN_TRACK.left} ${n1(y)}H${SCAN_TRACK.right}`, COLOR.faint, 0.9) +
          label(60, y + 3.5, { en: `Locus ${p + 1}`, ko: `자리 ${p + 1}` }, { anchor: 'end', role: 'meta', color: COLOR.soft })
      )
      const scanned = time >= SCAN + 0.3 * p + 0.22
      counts.forEach((count, i) => {
        const fromX = p === 0 && i < SHOWN ? X_BAR(count) : X_SCAN(count + 0.65 * lift[i])
        const fromY = p === 0 && i < SHOWN ? rowY(i) + PERSON.h / 2 : y
        const tMove = phaseInOut(time, start, start + 0.85)
        const at: [number, number] = [
          mix(fromX, X_SCAN(count + 0.65 * lift[i]), tMove),
          mix(fromY, y + 7.5 * lift[(i + 7) % PEOPLE], tMove),
        ]
        if (seen >= 0.4 || (p === 0 && i < SHOWN)) (scanned && noise[i] ? rare : usual).push(at)
      })
      const looking = clamp((time - SCAN - 0.3 * p) / 0.36)
      if (looking > 0 && looking < 1) {
        const sweepW = (SCAN_TRACK.right - SCAN_TRACK.left) * looking
        rows += area(box(SCAN_TRACK.left, y - 8, sweepW, 16), COLOR.ink, 'fill-opacity="0.11"')
      }
    })

    // Ticks along bottom of left scatter card
    let ticks = ''
    ;[10, 20, 30, 40].forEach((v) => {
      const tx = X_SCAN(v)
      ticks +=
        line(`M${n1(tx)} 238v4`, COLOR.dim, 0.85) +
        label(tx, 250, String(v), { anchor: 'middle', color: COLOR.dim, role: 'meta' })
    })

    const scanDone = phaseOut(time, SCAN + 0.7, SCAN + 1.3)
    const baseIn = phaseOut(time, BASELINE, BASELINE + 0.7)
    const rx = STAT_CARD.x + 11
    const rw = STAT_CARD.w - 22

    const statPanel =
      rbox(STAT_CARD.x, STAT_CARD.y, STAT_CARD.w, STAT_CARD.h, 6, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(rx, 68, { en: 'Korean WGS cohort', ko: '한국인 전장유전체' }, { role: 'meta', color: COLOR.soft }) +
      label(rx, 86, { en: '634 families', ko: '한국인 634가족' }, { color: COLOR.ink, extra: 'style="font-size:12px;font-weight:700"' }) +
      label(rx, 103, { en: '12,929 repeat loci', ko: '반복 자리 12,929곳' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
      line(`M${rx} 114H${rx + rw}`, COLOR.faint, 0.85) +
      fade(
        scanDone,
        `<circle cx="${rx + 4}" cy="129.5" r="3.4" fill="${COLOR.pink}"/>` +
          label(rx + 12, 133, { en: 'Rare expansion', ko: '드문 확장' }, { color: COLOR.pink, extra: 'style="font-size:11px;font-weight:600"' }) +
          label(rx, 148, { en: 'DBSCAN outlier', ko: 'DBSCAN 이상치 선별' }, { role: 'meta', color: COLOR.soft })
      ) +
      fade(
        baseIn,
        line(`M${rx} 159H${rx + rw}`, COLOR.faint, 0.85) +
          label(rx, 176, { en: '~14 per person', ko: '1인당 평균 14개' }, { color: COLOR.pink, extra: 'style="font-size:12px;font-weight:700"' }) +
          label(rx, 191, { en: 'Also in unaffected', ko: '자폐가 없는 가족도' }, { role: 'meta', color: COLOR.ink }) +
          label(rx, 203, { en: 'family members', ko: '마찬가지로 보유' }, { role: 'meta', color: COLOR.ink }) +
          // Two matched baseline bars showing ~14 rare expansions in both unaffected and autistic individuals
          person(rx + 6, 223, COLOR.soft, 0.056) +
          rbox(rx + 16, 219, 64, 6.5, 2, COLOR.soft, 'fill-opacity="0.72"') +
          label(rx + rw, 225.5, '~14', { anchor: 'end', role: 'meta', color: COLOR.soft }) +
          person(rx + 6, 241, COLOR.pink, 0.056) +
          rbox(rx + 16, 237, 68, 6.5, 2, COLOR.pink, 'fill-opacity="0.88"') +
          label(rx + rw, 243.5, '~14', { anchor: 'end', role: 'meta', color: COLOR.pink })
      )

    const rareHalos = rare.map(([x, y]) => `<circle cx="${n1(x)}" cy="${n1(y)}" r="6.4" fill="${COLOR.pink}" fill-opacity="0.16"/>`).join('')

    return fade(
      shown,
      label(14, 24, { en: '634 Korean families: 12,929 repeat loci', ko: '한국인 634가족: 길어진 자리 12,929곳' }, { color: COLOR.ink, role: 'head' }) +
        label(14, 39, {
          en: 'DBSCAN flags outliers far longer than the typical cluster',
          ko: '대부분의 분포에서 크게 벗어난 이상치를 드문 확장으로 선별',
        }, { role: 'meta', color: COLOR.soft }) +
        rbox(SCAN_CARD.x, SCAN_CARD.y, SCAN_CARD.w, SCAN_CARD.h, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(SCAN_TRACK.left, 66, { en: 'Each dot: 1 person', ko: '점 하나: 1명' }, { role: 'meta', color: COLOR.soft }) +
        label(SCAN_TRACK.right, 66, { en: 'More repeats →', ko: '반복 횟수 증가 →' }, { anchor: 'end', role: 'meta', color: COLOR.soft }) +
        rows +
        ticks +
        dots(usual, 1.8, COLOR.soft, 'opacity="0.72"') +
        rareHalos +
        dots(rare, 3.4, COLOR.pink) +
        statPanel +
        label(14, 276, {
          en: 'Simulated repeat distributions across 8 example loci',
          ko: '8개 예시 자리에서의 개인별 반복 횟수 모의 분포',
        }, { role: 'meta', color: COLOR.dim })
    )
  }

  /** Pyramidal neurons arranged across 3 laminar bands of the cerebral cortex. */
  const neurons = [0, 1, 2].map((layer) =>
    range(2).flatMap((row) =>
      range(4).map((k): [number, number] => [
        34 + 25.5 * k + 3.5 * (random() - 0.5) + (row % 2) * 7,
        101 + 52 * layer + 16 * row + 2.5 * (random() - 0.5),
      ])
    )
  )

  /** Act 3 left panel: anatomical cortical column (L2/3 upper, L4 middle, L5/6 deep). */
  function cortex(time: number): string {
    const lit = phaseOut(time, LAYER, LAYER + 0.65)
    const cells = (layer: number, color: string, opacity = 1) =>
      neurons[layer].map(([x, y]) => placeMotif('m-pyramidal-mini', x, y, 0.072, { color, opacity })).join('')

    const bands = [
      { code: 'L2/3', name: { en: 'Upper', ko: '위쪽 층' }, y: 74 },
      { code: 'L4', name: { en: 'Middle', ko: '가운데층' }, y: 126 },
      { code: 'L5/6', name: { en: 'Deep', ko: '아래층' }, y: 178 },
    ]

    let bandLabels = ''
    bands.forEach((b, idx) => {
      const active = idx === 0 ? lit : 0
      bandLabels +=
        label(28, b.y + 13, b.code, {
          color: active > 0.5 ? COLOR.pink : COLOR.soft,
          extra: `style="${MONO};font-size:9.5px;font-weight:700"`,
        }) +
        label(134, b.y + 13, b.name, {
          anchor: 'end',
          color: active > 0.5 ? COLOR.ink : COLOR.dim,
          extra: 'style="font-size:9.5px"',
        })
    })

    return (
      rbox(14, 50, 134, 204, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
      label(24, 66, { en: 'Cortex layers', ko: '대뇌피질 층' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
      rbox(24, 74, 114, 156, 4, COLOR.bg, `fill-opacity="0.55" stroke="${COLOR.faint}" stroke-width="0.85"`) +
      fade(lit, rbox(24, 74, 114, 52, 4, COLOR.pink, `fill-opacity="0.13" stroke="${COLOR.pink}" stroke-opacity="0.55" stroke-width="0.95"`)) +
      line('M24 126H138M24 178H138', COLOR.faint, 0.9, 'stroke-dasharray="3 3"') +
      cells(0, COLOR.dim, 0.8) +
      fade(lit, cells(0, COLOR.ink, 0.95)) +
      cells(1, COLOR.dim, 0.7) +
      cells(2, COLOR.dim, 0.7) +
      bandLabels +
      fade(
        lit,
        line('M148 100H155V206H162', COLOR.pink, 1.3) +
          `<circle cx="162" cy="206" r="2.2" fill="${COLOR.pink}"/>` +
          rbox(24, 238, 8, 8, 2, COLOR.pink) +
          label(36, 246, { en: 'Early-active L2/3', ko: '발달 초기 위쪽 층' }, { color: COLOR.pink, role: 'meta' })
      )
    )
  }

  /** Act 3: 555 autistic children vs 195 siblings — protein-coding genes (OR 1.09) vs early L2/3 genes (OR 1.23). */
  function compare(time: number): string {
    const shown = window(time, COMPARE, PHENOTYPE)
    if (shown <= 0) return ''
    const heads: Bilingual[] = [
      { en: 'All protein-coding genes', ko: '단백질 암호화 유전자 전체' },
      { en: 'Early-active L2/3 neuron genes', ko: '발달 초기 2/3층 신경세포 유전자' },
    ]
    const names: Bilingual[] = [
      { en: 'Siblings', ko: '형제자매' },
      { en: 'Autistic', ko: '자폐인 자녀' },
    ]

    let out =
      label(14, 24, { en: '555 autistic children vs 195 siblings', ko: '자폐인 자녀 555명 vs 형제자매 195명' }, { color: COLOR.ink, role: 'head' }) +
      label(14, 39, {
        en: 'Comparing rare expansion burden inside genes (per 25 children)',
        ko: '유전자 안 드문 확장의 빈도 비교 (집단당 25명 기준)',
      }, { role: 'meta', color: COLOR.soft }) +
      cortex(time)

    burden.forEach((counts, k) => {
      const start = k ? LAYER + 0.35 : COMPARE + 0.35
      const seen = phaseOut(time, start, start + 0.5)
      if (seen <= 0) return
      const cardY = CARD_TOP[k]
      const accent = k ? COLOR.pink : COLOR.soft

      let part =
        rbox(162, cardY, 304, 96, 6, COLOR.faint, `fill-opacity="0.14" stroke="${k ? COLOR.pink : COLOR.faint}" stroke-opacity="${k ? '0.45' : '1'}" stroke-width="0.9"`) +
        label(174, cardY + 19, heads[k], { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
        rbox(400, cardY + 7, 56, 17, 8.5, k ? COLOR.pink : COLOR.faint, `fill-opacity="${k ? '0.18' : '0.45'}" stroke="${accent}" stroke-opacity="0.65" stroke-width="0.85"`) +
        label(428, cardY + 18.8, GENES[k].orText, {
          anchor: 'middle',
          color: k ? COLOR.pink : COLOR.ink,
          extra: `style="${MONO};font-size:10px;font-weight:700"`,
        })

      counts.forEach((count, g) => {
        const y = GROUP_Y[k][g]
        const drawn = Math.round(count * clamp((time - start - 0.25) / 1.5))
        const at = range(drawn).map((i): [number, number] => [
          BAR.left + Math.floor(i / BAR.lines) * BAR.step,
          y + (i % BAR.lines) * BAR.step,
        ])
        part +=
          label(234, y + 8.5, names[g], {
            anchor: 'end',
            color: g ? COLOR.ink : COLOR.soft,
            extra: g ? 'style="font-size:11px;font-weight:600"' : 'style="font-size:11px"',
          }) + dots(at, 1.85, g ? COLOR.pink : COLOR.soft, g ? '' : 'opacity="0.72"')
      })

      const edge = BAR.left + Math.ceil(counts[0] / BAR.lines) * BAR.step - BAR.step / 2 + 0.5
      const endAut = BAR.left + Math.ceil(counts[1] / BAR.lines) * BAR.step
      const refIn = phaseOut(time, start + 1.85, start + 2.3)
      part += fade(
        refIn,
        line(`M${n1(edge)} ${GROUP_Y[k][0] - 5}V${GROUP_Y[k][1] + 15}`, COLOR.ink, 1, 'stroke-dasharray="2 3"') +
          label(Math.min(430, endAut + 8), GROUP_Y[k][1] + 9, GENES[k].pct, {
            color: COLOR.pink,
            extra: `style="${MONO};font-size:10.5px;font-weight:700"`,
          })
      )
      out += fade(seen, part)
    })

    return fade(
      shown,
      out +
        label(14, 276, {
          en: 'Simulated counts from published odds ratios; matched group sizes',
          ko: '논문 오즈비(OR)를 적용해 같은 인원수로 환산한 모의 비교',
        }, { role: 'meta', color: COLOR.dim })
    )
  }

  /** Act 4: Layer 4 neuron DNA switch schematic + SRS & VABS distributions showing mean shifts & large overlap. */
  function phenotype(time: number): string {
    const shown = window(time, PHENOTYPE, SUMMARY)
    if (shown <= 0) return ''

    const bannerIn = phaseOut(time, PHENOTYPE + 0.15, PHENOTYPE + 0.7)
    const switchLit = phaseOut(time, PHENOTYPE + 0.65, PHENOTYPE + 1.35)

    // Compact L4 DNA switch mechanism + legend banner (y = 28..72)
    const banner = fade(
      bannerIn,
      rbox(14, 28, 452, 44, 6, COLOR.faint, `fill-opacity="0.15" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        // Mini 3-layer cortex badge highlighting L4 middle layer
        rbox(22, 35, 24, 30, 3, COLOR.bg, `stroke="${COLOR.dim}" stroke-width="0.85"`) +
        rbox(23, 45, 22, 10, 1.5, COLOR.pink, 'fill-opacity="0.82"') +
        line('M22 45H46M22 55H46', COLOR.faint, 0.7) +
        label(52, 53.5, 'L4', { color: COLOR.pink, extra: `style="${MONO};font-size:10.5px;font-weight:700"` }) +
        line(arrow([70, 50], [88, 50], 3.5), COLOR.soft, 1.1) +
        // DNA locus with L4 regulatory switch carrying rare repeat expansion
        line('M94 48H294', COLOR.dim, 1.2) +
        rbox(102, 40, 86, 16, 3.5, COLOR.bg, `stroke="${COLOR.pink}" stroke-opacity="0.78" stroke-width="1"`) +
        fade(switchLit, area(boxes(114, 43, 10.6, 10, 6), COLOR.pink)) +
        label(145, 67, { en: 'L4 DNA switch + expansion', ko: '4층 DNA 스위치 + 확장' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9.3px;font-weight:500"' }) +
        // Regulatory arc from switch to target gene
        fade(switchLit, line('M170 39Q206 31 242 39', COLOR.soft, 1, 'stroke-dasharray="2.5 2"') + line('M239 36.5L242.5 39.2L238.5 41', COLOR.soft, 1)) +
        rbox(242, 41, 46, 14, 3, COLOR.soft, `fill-opacity="0.22" stroke="${COLOR.soft}" stroke-width="0.9"`) +
        label(265, 67, { en: 'Gene', ko: '유전자' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9.3px"' }) +
        // Vertical separator + group legend
        line('M304 34V66', COLOR.faint, 0.9) +
        label(314, 40.5, { en: 'Among autistic children', ko: '자폐인 자녀 중 비교' }, { color: COLOR.dim, extra: 'style="font-size:9.2px"' }) +
        `<circle cx="318" cy="51.5" r="2.7" fill="${COLOR.soft}"/>` +
        label(326, 54.5, { en: 'No L4 switch expansion', ko: '4층 스위치 확장 없음' }, { color: COLOR.soft, extra: 'style="font-size:9.8px"' }) +
        `<circle cx="318" cy="63.5" r="2.7" fill="${COLOR.pink}"/>` +
        label(326, 66.5, { en: 'With L4 switch expansion', ko: '4층 스위치 확장 있음' }, { color: COLOR.pink, extra: 'style="font-size:9.8px;font-weight:500"' })
    )

    let panels = ''
    scores.forEach((panel) => {
      const { cardX, left, right, groups, title, dir, delta } = panel
      panels +=
        rbox(cardX, 80, 220, 188, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(cardX + 10, 97, title, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
        label(cardX + 210, 263, dir, { anchor: 'end', color: COLOR.dim, extra: 'style="font-size:9.2px"' })

      GROUPS.forEach((n, g) => {
        const y = BASE[g]
        const color = g ? COLOR.pink : COLOR.soft
        const { points, mean: center, labelMean } = groups[g]
        const start = SCORES_IN + 1.8 * g
        const at = points
          .filter((_, i) => time >= start + (1.3 * i) / n)
          .map(([x, level]): [number, number] => [x, y - 4 - level * BIN])

        const rowLabel: Bilingual = g
          ? { en: 'With expansion', ko: '확장 있음' }
          : { en: 'No expansion', ko: '확장 없음' }

        panels +=
          label(left, y - 56, rowLabel, { color: g ? COLOR.pink : COLOR.soft, extra: 'style="font-size:9.5px"' }) +
          line(`M${left} ${y}H${right}`, COLOR.dim, 0.95) +
          dots(at, 2.0, color, g ? '' : 'opacity="0.78"')

        const marked = phaseOut(time, start + 1.35, start + 1.8)
        const meanLineTop = y - 44
        panels += fade(
          marked,
          line(`M${n1(center)} ${y + 4}V${meanLineTop}`, COLOR.ink, 1.8) +
            label(center, meanLineTop - 4, labelMean.toFixed(1), {
              anchor: 'middle',
              color: g ? COLOR.pink : COLOR.ink,
              extra: `style="${MONO};font-size:10px;font-weight:700" ${HALO}`,
            })
        )

        if (g) {
          const usual = groups[0].mean
          const midX = (usual + center) / 2
          const shiftRight = center > usual
          panels += fade(
            marked,
            line(`M${n1(usual)} ${meanLineTop}V${y + 4}`, COLOR.soft, 1, 'stroke-dasharray="2 3"') +
              line(arrow([usual, y + 9], [center, y + 9], 3.8), COLOR.ink, 1.35) +
              label(shiftRight ? center + 6 : center - 6, y + 12.5, delta, {
                anchor: shiftRight ? 'start' : 'end',
                color: COLOR.pink,
                extra: `style="${MONO};font-size:9.5px;font-weight:700"`,
              })
          )
          // Subtle connecting tick showing mean shift direction
          if (Math.abs(center - usual) > 8) {
            panels += fade(marked * 0.4, line(`M${n1(midX)} ${y + 9}h.01`, COLOR.ink, 0.5))
          }
        }
      })
    })

    return fade(
      shown,
      label(14, 21, { en: 'Layer 4 neuron DNA switch and clinical scores', ko: '대뇌피질 4층 신경세포 DNA 스위치와 임상 점수' }, { color: COLOR.ink, role: 'head' }) +
        banner +
        panels +
        label(14, 284, { en: 'Line: group mean', ko: '세로선: 집단 평균' }, { role: 'meta', color: COLOR.soft }) +
        label(466, 284, { en: 'Large overlap: cannot predict one person', ko: '큰 겹침: 확장 유무로 개인 예측 불가' }, {
          anchor: 'end',
          role: 'meta',
          color: COLOR.ink,
        })
    )
  }

  /** Act 5 (and Infinity still): Synthesis of group signals, honest limits (0 single loci, >=10,000 needed), and ancestry check. */
  function summary(time: number): string {
    const shown = phaseInOut(time, SUMMARY - 0.15, SUMMARY + 0.45)
    if (shown <= 0) return ''

    const leftIn = phaseOut(time, SUMMARY + 0.1, SUMMARY + 0.75)
    const barsGrow = phaseOut(time, SUMMARY + 0.5, SUMMARY + 1.35)
    const limitsIn = phaseOut(time, LIMITS, LIMITS + 0.65)
    const powerGrow = phaseInOut(time, LIMITS + 0.55, LIMITS + 1.8)
    const ancIn = phaseOut(time, ANCESTRY, ANCESTRY + 0.75)

    // Left card: observed group-level signals (x = 14..234, y = 50..260)
    const lx = 24
    const lr = 224
    const trackW = 198
    const orScale = (orVal: number) => clamp((orVal - 1.0) / 0.35) * trackW

    const leftCard = fade(
      leftIn,
      rbox(14, 50, 220, 210, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(lx, 68, { en: 'Observed signals (group averages)', ko: '관찰된 신호 (집단 평균)' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
        // Gene burden OR bars
        label(lx, 88, { en: 'Protein-coding genes', ko: '단백질 암호화 유전자' }, { role: 'meta', color: COLOR.soft }) +
        label(lr, 88, 'OR 1.09', { anchor: 'end', color: COLOR.soft, extra: `style="${MONO};font-size:10px;font-weight:600"` }) +
        rbox(lx, 93, trackW, 7.5, 2.5, COLOR.faint, 'fill-opacity="0.4"') +
        rbox(lx, 93, Math.max(4, orScale(1.09) * barsGrow), 7.5, 2.5, COLOR.soft) +
        label(lx, 117, { en: 'Early L2/3 neuron genes', ko: '발달 초기 2/3층 유전자' }, { role: 'meta', color: COLOR.ink }) +
        label(lr, 117, 'OR 1.23', { anchor: 'end', color: COLOR.pink, extra: `style="${MONO};font-size:10px;font-weight:700"` }) +
        rbox(lx, 122, trackW, 7.5, 2.5, COLOR.faint, 'fill-opacity="0.4"') +
        rbox(lx, 122, Math.max(4, orScale(1.23) * barsGrow), 7.5, 2.5, COLOR.pink) +
        line(`M${lx} 141H${lr}`, COLOR.faint, 0.85) +
        // L4 switch phenotype shifts
        label(lx, 158, { en: 'L4 switch carriers (autistic)', ko: '4층 스위치 확장 보유자' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
        label(lx, 177, { en: 'Social difficulties (SRS)', ko: '사회적 어려움 (SRS)' }, { role: 'meta', color: COLOR.soft }) +
        label(lx, 191, '71.9 → 76.5', { color: COLOR.pink, extra: `style="${MONO};font-size:10.5px;font-weight:700"` }) +
        label(lr, 191, { en: '+4.6 mean', ko: '평균 +4.6' }, { anchor: 'end', role: 'meta', color: COLOR.soft }) +
        label(lx, 212, { en: 'Everyday living (VABS)', ko: '일상생활 능력 (VABS)' }, { role: 'meta', color: COLOR.soft }) +
        label(lx, 226, '68.0 → 62.7', { color: COLOR.pink, extra: `style="${MONO};font-size:10.5px;font-weight:700"` }) +
        label(lr, 226, { en: '−5.3 mean', ko: '평균 −5.3' }, { anchor: 'end', role: 'meta', color: COLOR.soft }) +
        label(lx, 249, { en: 'Wide individual overlap; ~14/person baseline', ko: '개인별 겹침 큼, 비자폐 포함 1인당 평균 14개' }, { color: COLOR.dim, extra: 'style="font-size:9.3px"' })
    )

    // Right card: honest limits, sample size scale (555 vs >=10,000), and European ancestry check (x = 246..466, y = 50..260)
    const rx = 256
    const rr = 456
    const pBarX = 322
    const pBarW = 134
    const studyW = pBarW * (555 / 10000) // ~7.4px: visceral scale!

    const rightCard = fade(
      limitsIn,
      rbox(246, 50, 220, 210, 6, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(rx, 68, { en: 'Limits and confirmation needed', ko: '한계와 후속 검증의 조건' }, { color: COLOR.ink, extra: 'style="font-size:11px;font-weight:600"' }) +
        // Single-locus confirmation stat box
        rbox(rx, 78, 200, 28, 4, COLOR.bg, `fill-opacity="0.55" stroke="${COLOR.faint}" stroke-width="0.85"`) +
        label(rx + 9, 95.5, { en: 'Single loci linked', ko: '확정된 단일 자리' }, { role: 'meta', color: COLOR.soft }) +
        label(rr - 9, 96, '0 / 12,929', { anchor: 'end', color: COLOR.ink, extra: `style="${MONO};font-size:11.5px;font-weight:700"` }) +
        // Sample-size power comparison: 555 vs >=10,000
        label(rx, 124, { en: 'Scale to pinpoint one locus', ko: '단일 자리 확정에 필요한 규모' }, { role: 'meta', color: COLOR.ink }) +
        label(rx, 142.5, { en: 'This study', ko: '이번 연구' }, { role: 'meta', color: COLOR.soft }) +
        rbox(pBarX, 132.5, pBarW, 13.5, 2.8, COLOR.faint, 'fill-opacity="0.32"') +
        rbox(pBarX, 132.5, Math.max(3, studyW * powerGrow), 13.5, 2.8, COLOR.pink) +
        label(pBarX + studyW + 6, 142.5, '555', { color: COLOR.pink, extra: `style="${MONO};font-size:10px;font-weight:700"` }) +
        label(rx, 163, { en: 'Needed', ko: '필요 규모' }, { role: 'meta', color: COLOR.soft }) +
        rbox(
          pBarX,
          153,
          Math.max(8, pBarW * powerGrow),
          13.5,
          2.8,
          COLOR.ink,
          `fill-opacity="0.14" stroke="${COLOR.ink}" stroke-opacity="0.65" stroke-width="0.9" stroke-dasharray="3 2"`
        ) +
        fade(
          phaseOut(time, LIMITS + 1.2, LIMITS + 1.8),
          label(rr - 6, 163, { en: '≥10,000', ko: '1만 명 이상' }, { anchor: 'end', color: COLOR.ink, extra: 'style="font-size:9.8px;font-weight:700;font-variant-numeric:tabular-nums"' })
        ) +
        line(`M${rx} 177H${rr}`, COLOR.faint, 0.85) +
        // Cross-ancestry cortical layer comparison
        fade(
          ancIn,
          label(rx, 194, { en: 'Cross-ancestry check', ko: '유럽계 자료와 비교' }, { role: 'meta', color: COLOR.ink }) +
            // Korean mini 3-layer cortex (L2/3 lit)
            rbox(rx, 203, 16, 27, 2.5, COLOR.bg, `stroke="${COLOR.dim}" stroke-width="0.8"`) +
            rbox(rx + 1, 204, 14, 8.5, 1.5, COLOR.pink, 'fill-opacity="0.85"') +
            line(`M${rx} 212.5H${rx + 16}M${rx} 221.5H${rx + 16}`, COLOR.faint, 0.65) +
            label(rx + 22, 214, { en: 'Korean', ko: '한국인' }, { color: COLOR.ink, extra: 'style="font-size:10px;font-weight:600"' }) +
            label(rx + 22, 227, { en: 'L2/3 signal', ko: '위쪽 층 신호' }, { color: COLOR.pink, extra: 'style="font-size:9.4px"' }) +
            // European mini 3-layer cortex (weak signal in a different layer)
            rbox(356, 203, 16, 27, 2.5, COLOR.bg, `stroke="${COLOR.dim}" stroke-width="0.8"`) +
            rbox(357, 221.5, 14, 7.5, 1.5, COLOR.soft, 'fill-opacity="0.45"') +
            line('M356 212.5H372M356 221.5H372', COLOR.faint, 0.65) +
            label(378, 214, { en: 'European', ko: '유럽계' }, { color: COLOR.ink, extra: 'style="font-size:10px;font-weight:600"' }) +
            label(378, 227, { en: 'Weak, other', ko: '다른 층 약함' }, { color: COLOR.soft, extra: 'style="font-size:9.4px"' }) +
            label(rx, 249, { en: 'Needs confirmation in larger studies', ko: '더 큰 연구로 다시 확인 필요' }, { color: COLOR.dim, extra: 'style="font-size:9.3px"' })
        )
    )

    return fade(
      shown,
      label(14, 24, { en: 'Small effects and what confirmation requires', ko: '작은 효과 크기와 후속 검증의 조건' }, { color: COLOR.ink, role: 'head' }) +
        label(14, 39, {
          en: '634 Korean families (555 autistic, 195 siblings), 12,929 repeat loci',
          ko: '한국인 634가족(자폐 555명, 형제자매 195명), 반복 자리 12,929곳',
        }, { role: 'meta', color: COLOR.soft }) +
        leftCard +
        rightCard +
        label(14, 279, 'Kim et al. (2024), Psychiatry and Clinical Neurosciences', { role: 'meta', color: COLOR.dim })
    )
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') +
      people(time) +
      genome(time) +
      compare(time) +
      phenotype(time) +
      summary(time),
    caption(time) {
      if (time < ADD - 0.3) return { en: 'Short 1-6 letter DNA repeats vary in count across people', ko: '1~6글자 짧은 DNA 반복서열은 사람마다 횟수가 다름' }
      if (time < ZOOM + 0.5) return { en: 'Rarely, extra repeat units expand the DNA far longer', ko: '드물게 반복 단위가 더해져 유난히 길어지는 확장 발생' }
      if (time < GATHER) return { en: 'At one locus, one carrier far exceeds typical counts', ko: '한 자리에서 비교하면 한 사람의 반복이 훨씬 길어짐' }
      if (time < SCAN + 0.5) return { en: '634 Korean families: 12,929 expanded repeat loci mapped', ko: '한국인 634가족 유전체에서 길어진 자리 12,929곳 탐색' }
      if (time < COMPARE) return { en: 'DBSCAN flags rare outliers (~14/person, even unaffected)', ko: '드문 확장 선별: 비자폐 가족 포함 1인당 평균 14개' }
      if (time < LAYER) return { en: '555 autistic vs 195 siblings: slight gene excess (OR 1.09)', ko: '자폐 555명 vs 형제자매 195명: 유전자 안 소폭 증가' }
      if (time < PHENOTYPE) return { en: 'Clearer signal in early upper-layer cortex genes (OR 1.23)', ko: '발달 초기 대뇌피질 위쪽 층 유전자에서 더 뚜렷한 차이' }
      if (time < PHENOTYPE + 3.2) return { en: 'Rare expansion in a middle-layer (L4) neuron DNA switch', ko: '대뇌피질 가운데층 신경세포의 DNA 스위치 속 드문 확장' }
      if (time < SUMMARY) return { en: 'L4 switch carriers: shifted means, large individual overlap', ko: '4층 스위치 확장: 평균 차이는 있으나 개인 점수 겹침 큼' }
      if (time < ANCESTRY) return { en: 'Effects are small: no single locus linked, 10,000+ needed', ko: '효과는 작아 단일 자리 미확정, 최소 1만 명 자료 필요' }
      return { en: 'Weak signal in another layer in Europe; needs replication', ko: '유럽계는 다른 층에서 약한 신호, 더 큰 연구로 검증 필요' }
    },
  }
}
