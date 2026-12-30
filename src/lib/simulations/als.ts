/**
 * Rare damaging variants in sporadic ALS, after Kwon et al. (2026), Genome Medicine.
 *
 * 1. Exome filtering & burden accumulation: rare protein-damaging variants from 1,141 Korean
 *    sporadic ALS patients and 19,850 East Asian controls (scaled per 1,000) accumulate across
 *    protein-coding genes (SOD1, TBK1, suggestive CDK15, and simulated background genes).
 * 2. Exome-wide gene burden test: 15,404 genes tested by two-sided Fisher's exact test with
 *    Bonferroni correction (p = 3.25e-6). SOD1 (9 cases, OR 22.19) and TBK1 (8 cases, OR 22.89)
 *    pass the exome-wide threshold; CDK15 rises above background as a suggestive candidate below
 *    the strict cutoff. Carriers of SOD1/TBK1 represent 1.5% (17 of 1,141) of patients.
 * 3. Three-tier variant novelty: the 16 distinct patient variants in SOD1 (8) and TBK1 (8) are
 *    checked against the largest European ALS exome study (5 shared, 11 absent) and then against
 *    disease variant databases (6 cataloged, 5 novel and predicted damaging in silico).
 * 4. Population genetic architecture (Zou et al. 2017): C9orf72 leads in Europe (5.1%) while
 *    SOD1 leads in Asia (1.5%), with C9orf72 at only 0.3% in Asia.
 * 5. Clinical interpretation consequence: a hypothetical new Korean patient carrying one of the
 *    Korean-only variants has no match in European data alone, but matches once Korean exome
 *    variants are included — a starting clue for variant interpretation.
 */
import {
  COLOR, HALO, clamp, label, line, mix, n1, phase, phaseInOut, phaseOut, placeMotif, range, shuffle,
  type Bilingual, type Random, type Scene,
} from './core'
import { MOTIF_PERSON_BUST } from './motifs/common'

const MONO = 'font-family:var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)'

const DEFS =
  MOTIF_PERSON_BUST +
  `<linearGradient id="als-rail-fade" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `<stop offset="14%" stop-color="${COLOR.faint}" stop-opacity="0.85"/>` +
  `<stop offset="86%" stop-color="${COLOR.faint}" stop-opacity="0.85"/>` +
  `<stop offset="100%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `</linearGradient>`

const PATIENTS = 1141
const CONTROLS = 19850
const TESTED = 15404
const BONF_LOGP = -Math.log10(0.05 / TESTED) // 5.489
const OUT_OF = 1000
const LETTERS = 'ACGT'

/** Exome-wide significant genes: carriers, published OR, distinct variants, European overlap, DB-novel count. */
const FOUND = [
  { name: 'TBK1', slot: 2, cases: 8, controls: 6, or: 22.89, variants: 8, shared: 2, novel: 3 },
  { name: 'SOD1', slot: 6, cases: 9, controls: 7, or: 22.19, variants: 8, shared: 3, novel: 2 },
]
const CDK15_SLOT = 4
const SLOTS = 9

/** Sporadic ALS mutation frequencies (%) by population (Zou et al. 2017), and rank in Asia. */
const COMMON = [
  { name: 'C9orf72', europe: 5.1, asia: 0.3, rank: 2 },
  { name: 'SOD1', europe: 1.2, asia: 1.5, rank: 0 },
  { name: 'TARDBP', europe: 0.8, asia: 0.2, rank: 3 },
  { name: 'FUS', europe: 0.3, asia: 0.9, rank: 1 },
]

const READER = { y: 45, middle: 240, step: 18, count: 25, speed: 4.2 }
const STREET = { left: 78, step: 43, up: 170, down: 196, tile: 13, pitch: 14.5 }
const PLOT = { x0: 52, x1: 290, y0: 72, y1: 222, minLogOR: Math.log10(0.5), maxLogOR: Math.log10(42), maxLogP: 9.5 }
const LEFT = { x: 14, right: 184, trackX: 68, trackW: 78, barH: 7.5 }
const CATALOG = {
  x: 200,
  y: 56,
  wEuro: 108,
  wFull: 266,
  h: 182,
  dividerX: 314,
  splitY: 139,
  rows: [93, 173],
  rowLabels: [73, 154],
  tile: 23,
  pitch: 28,
  euroCols: [240, 268],
  koCols: [353, 381, 409],
  initCols: [344, 372, 400, 428],
}
const MAKEUP = { europe: 89, asia: 187, row: 17, max: 6.0 }
const NEXT = { cardY: 246, cardH: 42, tileX: 446, tileY: 267, tile: 23 }

/** Timeline in seconds (~43.0s = 1.5x of original 28.6s, packed with substantive scientific stages). */
const READ = [0.3, 4.9]
const READING = [4.1, 2.7]
const FALL = 0.55
const BURDEN = 8.6
const TURN = 17.4
const VARIANTS = 18.1
const EUROPE = 19.6
const CHECK = 20.3
const NOVEL = 24.4
const DIFFER = 29.8
const PATIENT = 35.4
const WIDEN = 38.2
const END = 43.0

/** Two-sided Fisher's exact test. */
function fisher(cases: number, controls: number): number {
  const carriers = cases + controls
  const weights = [1]
  for (let k = 0; k < carriers; k++) {
    weights.push((weights[k] * ((PATIENTS - k) * (carriers - k))) / ((k + 1) * (CONTROLS - carriers + k + 1)))
  }
  const sum = weights.reduce((a, b) => a + b, 0)
  return weights.filter((w) => w <= weights[cases] * (1 + 1e-7)).reduce((a, b) => a + b, 0) / sum
}

/** Number of rare events (Knuth's Poisson draw). */
function count(expected: number, random: Random): number {
  const limit = Math.exp(-expected)
  let k = 0
  for (let p = random(); p > limit; p *= random()) k++
  return k
}

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

const plotX = (orVal: number) =>
  mix(PLOT.x0, PLOT.x1, clamp((Math.log10(orVal) - PLOT.minLogOR) / (PLOT.maxLogOR - PLOT.minLogOR)))

const plotY = (logP: number) =>
  mix(PLOT.y1, PLOT.y0, clamp(logP / PLOT.maxLogP))

export function create(random: Random): Scene {
  const letter = () => LETTERS[Math.floor(4 * random())]

  const genes = range(SLOTS).map((slot) => {
    const found = FOUND.find((gene) => gene.slot === slot)
    if (found) {
      const p = fisher(found.cases, found.controls)
      return {
        name: found.name,
        kind: 'sig' as const,
        people: [(found.cases / PATIENTS) * OUT_OF, (found.controls / CONTROLS) * OUT_OF],
        logP: -Math.log10(p),
        or: found.or,
      }
    }
    if (slot === CDK15_SLOT) {
      return {
        name: 'CDK15',
        kind: 'suggestive' as const,
        people: [4.2, 0.7],
        logP: 3.85,
        or: 7.2,
      }
    }
    let cases = 0
    let controls = 0
    for (;;) {
      const rate = mix(2, 4.6, random()) / OUT_OF
      cases = count(rate * PATIENTS, random)
      controls = count(rate * CONTROLS, random)
      const controlRate = (controls / CONTROLS) * OUT_OF
      if (cases > 1 && cases < 6 && controlRate < 5.5) break
    }
    return {
      name: undefined,
      kind: 'bg' as const,
      people: [(cases / PATIENTS) * OUT_OF, (controls / CONTROLS) * OUT_OF],
      logP: -Math.log10(fisher(cases, controls)),
      or: 1,
    }
  })

  // Simulated background cloud for the 15,404-gene exome-wide burden plot
  const bgCloud = range(155).map(() => {
    const u = random()
    const logP = -Math.log10(Math.max(0.0008, Math.pow(random(), 1.15)))
    const sign = random() < 0.52 ? 1 : -1
    const spread = 0.08 + 0.14 * Math.min(2.6, logP)
    const orVal = clamp(Math.pow(10, sign * Math.pow(u, 1.35) * spread), 0.54, 4.6)
    return {
      x: plotX(orVal),
      y: plotY(Math.min(3.15, logP)),
      delay: random() * 0.85,
    }
  })

  // When each rare damaging variant leaves the filter pipeline
  const falls = [0, 1].flatMap((group) => {
    const tiles = shuffle(
      genes.flatMap((gene, slot) => range(Math.round(gene.people[group])).map(() => slot)),
      random
    )
    const height = range(SLOTS).fill(0)
    return tiles.map((slot, i) => {
      const person = (i + 0.35 + 0.3 * random()) / tiles.length
      return {
        group,
        slot,
        level: height[slot]++,
        letter: letter(),
        start: READ[group] + READING[group] * Math.pow(person, 0.62),
      }
    })
  })

  const strip = range(420).map(letter)

  // The 16 distinct patient variants in SOD1 (8) and TBK1 (8):
  // - shared (5): in European ALS exome study
  // - dbKnown (6): absent from European study, present in disease variant DBs
  // - novel (5): absent from European study AND absent from disease variant DBs
  // Each variant gets a distinct exon-pin position instead of a made-up DNA letter.
  const next = { rank: random() < 0.5 ? 2 : 4, pin: 4.8 }
  const pinPool = [-5.2, -3.5, -1.8, -0.2, 1.5, 3.1, -4.4, 2.3]
  const variants = FOUND.map((gene) => {
    const orderIdx = shuffle(range(gene.variants), random)
    const sharedSet = new Set(orderIdx.slice(0, gene.shared))
    const novelSet = new Set(orderIdx.slice(gene.shared, gene.shared + gene.novel))
    const pins = shuffle(pinPool, random)
    return range(gene.variants).map((i) => {
      const shared = sharedSet.has(i)
      const novel = novelSet.has(i)
      const beforeShared = range(i).filter((j) => sharedSet.has(j)).length
      const rank = shared ? beforeShared : i - beforeShared
      const isMatch = gene.name === 'SOD1' && !shared && rank === next.rank
      return {
        shared,
        novel,
        rank,
        pin: isMatch ? next.pin : pins[i],
        isMatch,
      }
    })
  })

  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

  /** Small DNA tile used in Act 1 (exome reading & accumulation). */
  function streetTile(
    x: number,
    y: number,
    text: string,
    color: string,
    { fillOp = 0.20, strokeOp = 0.52, showLetter = 1 }: { fillOp?: number; strokeOp?: number; showLetter?: number } = {}
  ): string {
    const s = STREET.tile
    return (
      rbox(
        x - s / 2,
        y - s / 2,
        s,
        s,
        2.5,
        color,
        `fill-opacity="${fillOp.toFixed(2)}" stroke="${color}" stroke-opacity="${strokeOp.toFixed(2)}" stroke-width="0.85"`
      ) +
      fade(
        showLetter,
        label(x, y + 3.1, text, {
          anchor: 'middle',
          color,
          extra: `style="${MONO};font-size:8.8px;font-weight:600"`,
        })
      )
    )
  }

  /**
   * Genomic variant locus chip (Act 3–5): a miniature exon backbone with a vertical variant pin
   * at its locus position, plus an optional bright corner pip for DB-novel variants.
   */
  function variantChip(
    x: number,
    y: number,
    size: number,
    pinOffset: number,
    color: string,
    {
      fillOp = 0.16,
      strokeOp = 0.52,
      strokeW = 1,
      novelMark = 0,
      innerOp = 1,
    }: {
      fillOp?: number
      strokeOp?: number
      strokeW?: number
      novelMark?: number
      innerOp?: number
    } = {}
  ): string {
    const half = size / 2
    const barHalf = size * 0.31
    const baseY = y + size * 0.15
    const pinX = x + pinOffset * (size / 23)
    const pinTop = y - size * 0.18
    return (
      rbox(
        x - half,
        y - half,
        size,
        size,
        4,
        color,
        `fill-opacity="${fillOp.toFixed(2)}" stroke="${color}" stroke-opacity="${strokeOp.toFixed(2)}" stroke-width="${strokeW}"`
      ) +
      fade(
        innerOp,
        line(`M${n1(x - barHalf)} ${n1(baseY)}H${n1(x + barHalf)}`, color, 1.1, 'opacity="0.48"') +
          line(`M${n1(pinX)} ${n1(baseY)}V${n1(pinTop)}`, color, 1.4) +
          `<circle cx="${n1(pinX)}" cy="${n1(pinTop)}" r="2.1" fill="${color}"/>`
      ) +
      fade(
        novelMark,
        `<circle cx="${n1(x + half - 4.2)}" cy="${n1(y - half + 4.2)}" r="1.9" fill="${COLOR.ink}"/>`
      )
    )
  }

  const person = (x: number, y: number, color: string, scale = 0.076) =>
    placeMotif('m-person-bust', x, y, scale, { color })

  const slotX = (slot: number) => STREET.left + STREET.step * (slot + 0.5)

  /** Horizontal micro-bar with a full-width subtle scale rail. */
  function microBar(
    y: number,
    name: string | Bilingual,
    value: number,
    max: number,
    color: string,
    valueText: Bilingual,
    { grown = 1, labelOp = 1, nameColor = color, bold = false }: {
      grown?: number
      labelOp?: number
      nameColor?: string
      bold?: boolean
    } = {}
  ): string {
    const fillW = value > 0 ? Math.max(3, (value / max) * LEFT.trackW) * grown : 0
    return (
      fade(
        labelOp,
        label(LEFT.x, y, name, {
          color: nameColor,
          extra: bold ? 'style="font-size:11.5px;font-weight:600"' : 'style="font-size:11.5px"',
        })
      ) +
      rbox(LEFT.trackX, y - 7.5, LEFT.trackW, LEFT.barH, 2.4, COLOR.faint, 'fill-opacity="0.32"') +
      (fillW > 0.2 ? rbox(LEFT.trackX, y - 7.5, fillW, LEFT.barH, 2.4, color) : '') +
      fade(
        grown * labelOp,
        label(LEFT.right, y - 0.5, valueText, {
          anchor: 'end',
          color,
          role: 'meta',
          extra: bold ? 'style="font-weight:600"' : '',
        })
      )
    )
  }

  /** Act 1 top: exome reader track, optical scanner head, and 3-stage variant filter bar. */
  function reader(time: number): string {
    const shown = phase(time, 0, 0.35) * (1 - phaseInOut(time, BURDEN - 0.5, BURDEN + 0.1))
    if (shown <= 0) return ''
    const group = time < READ[1] - 0.35 ? 0 : 1
    const accent = group ? COLOR.soft : COLOR.pink
    const u = clamp((time - READ[group]) / READING[group])
    const people = Math.round(OUT_OF * Math.pow(u, 1 / 0.62))
    const moved = READER.speed * (time + 3 * Math.pow(u, 2))
    const first = Math.floor(moved)
    let letters = ''
    range(READER.count + 2).forEach((i) => {
      const x = READER.middle + READER.step * (i - (READER.count + 1) / 2 - (moved - first))
      const dist = Math.abs(x - READER.middle)
      const edge = clamp((224 - dist) / 44)
      if (edge <= 0) return
      const inWindow = dist < 10
      const baseColor = inWindow ? (group ? COLOR.ink : COLOR.pink) : COLOR.soft
      const weight = inWindow ? 700 : 400
      letters += label(x, READER.y + 5, strip[(first + i) % strip.length], {
        anchor: 'middle',
        color: baseColor,
        extra: `style="${MONO};font-size:14.5px;font-weight:${weight}" opacity="${(inWindow ? 1 : edge * 0.74).toFixed(2)}"`,
      })
    })
    const names: Bilingual[] = [
      { en: 'Korean ALS exomes (n = 1,141)', ko: '한국인 ALS 엑솜 분석 (1,141명)' },
      { en: 'East Asian controls (n = 19,850)', ko: '동아시아 대조군 비교 (19,850명)' },
    ]
    const n = people.toLocaleString('en-US')
    const rx0 = READER.middle - 12
    const rx1 = READER.middle + 12
    const ry0 = READER.y - 11
    const ry1 = READER.y + 11
    const c = 4.5
    const brackets =
      `M${rx0} ${ry0 + c}V${ry0}H${rx0 + c}` +
      `M${rx1 - c} ${ry0}H${rx1}V${ry0 + c}` +
      `M${rx0} ${ry1 - c}V${ry1}H${rx0 + c}` +
      `M${rx1 - c} ${ry1}H${rx1}V${ry1 - c}`

    // 3-step exome variant filtering pipeline centered cleanly under the reader
    const filterY = 67
    const filterPill = (cx: number, w: number, text: Bilingual, active: boolean) =>
      rbox(
        cx - w / 2,
        filterY,
        w,
        16,
        8,
        active ? accent : COLOR.faint,
        `fill-opacity="${active ? '0.16' : '0.24'}" stroke="${active ? accent : COLOR.dim}" stroke-opacity="${active ? '0.68' : '0.35'}" stroke-width="0.85"`
      ) +
      label(cx, filterY + 11.2, text, {
        anchor: 'middle',
        color: active ? COLOR.ink : COLOR.soft,
        extra: 'style="font-size:9.5px;font-weight:500"',
      })

    const filterRow =
      filterPill(140, 68, { en: 'Exome', ko: '엑솜 변이' }, false) +
      line('M177 75H193M190 72.5L193 75L190 77.5', COLOR.dim, 0.95) +
      filterPill(228, 64, { en: 'Rare', ko: '희귀 변이' }, false) +
      line('M263 75H279M276 72.5L279 75L276 77.5', COLOR.dim, 0.95) +
      filterPill(330, 96, { en: 'Protein-damaging', ko: '단백질 손상 예측' }, true)

    return fade(
      shown,
      person(21, 17, accent) +
        label(35, 21, names[group], { color: COLOR.ink, role: 'head' }) +
        label(466, 21, { en: `${n} per 1,000`, ko: `1,000명 중 ${n}명` }, {
          anchor: 'end',
          color: accent,
          role: 'meta',
        }) +
        `<rect x="14" y="${READER.y - 13}" width="452" height="1" fill="url(#als-rail-fade)"/>` +
        `<rect x="14" y="${READER.y + 12}" width="452" height="1" fill="url(#als-rail-fade)"/>` +
        rbox(rx0, ry0, 24, 22, 3, accent, 'fill-opacity="0.10"') +
        letters +
        line(brackets, COLOR.ink, 1.35) +
        line(`M${READER.middle} ${ry1 + 2}V${ry1 + 6}`, accent, 1.1, 'opacity="0.55"') +
        filterRow +
        line(`M330 ${filterY + 18}V${filterY + 23}`, accent, 1.1, 'opacity="0.65"')
    )
  }

  /** Act 1 body: rare damaging variants accumulating by gene above (ALS) and below (controls) the exon axis. */
  function street(time: number): string {
    const shown = phaseOut(time, 0.1, 0.55) * (1 - phaseInOut(time, BURDEN - 0.35, BURDEN + 0.25))
    if (shown <= 0) return ''
    const middle = (STREET.up + STREET.down) / 2
    let back = line(`M${STREET.left} ${middle}H${STREET.left + STREET.step * SLOTS}`, COLOR.faint, 1, 'opacity="0.65"')
    let front = ''

    genes.forEach(({ name }, slot) => {
      if (!name) back += rbox(slotX(slot) - 14, middle - 3, 28, 6, 3, COLOR.faint)
    })

    falls.forEach(({ group, slot, level, letter: text, start }) => {
      if (time < start) return
      const color = group ? COLOR.soft : COLOR.pink
      const down = phaseOut(time, start, start + FALL)
      const targetX = slotX(slot) + (level % 2 ? 0.5 : -0.5) * STREET.pitch
      const row = (Math.floor(level / 2) + 0.5) * STREET.pitch
      const targetY = group ? STREET.down + row : STREET.up - row
      // Arcs cleanly from the "Protein-damaging" filter output (330, 90) into each gene column
      const inv = 1 - down
      const x = inv * inv * 330 + 2 * inv * down * targetX + down * down * targetX
      const y = inv * inv * 90 + 2 * inv * down * 104 + down * down * targetY
      const drawn = fade(
        phase(down, 0, 0.14),
        streetTile(x, y, text, color, {
          fillOp: group ? 0.17 : 0.22,
          strokeOp: group ? 0.40 : 0.55,
          showLetter: phase(down, 0.55, 0.92),
        })
      )
      if (genes[slot].kind !== 'bg') front += drawn
      else back += drawn
    })

    genes.forEach(({ name, kind }, slot) => {
      if (!name) return
      const x = slotX(slot)
      const isSug = kind === 'suggestive'
      front +=
        rbox(
          x - 19,
          middle - 9,
          38,
          18,
          4,
          COLOR.bg,
          `stroke="${isSug ? COLOR.dim : COLOR.soft}" stroke-width="0.95"${isSug ? ' stroke-dasharray="2 2"' : ''}`
        ) +
        label(x, middle + 3.8, name, {
          anchor: 'middle',
          color: isSug ? COLOR.soft : COLOR.ink,
          extra: 'style="font-size:10px;font-weight:600;letter-spacing:0.01em"',
        })
    })

    return fade(
      shown,
      label(14, STREET.up - 22, { en: 'Patients', ko: 'ALS 환자' }, { color: COLOR.pink, extra: 'style="font-weight:600"' }) +
        label(14, STREET.up - 8, { en: 'per 1,000', ko: '1,000명당' }, { role: 'meta' }) +
        label(14, STREET.down + 16, { en: 'Controls', ko: '대조군' }, { color: COLOR.ink, extra: 'style="font-weight:600"' }) +
        label(14, STREET.down + 30, { en: 'per 1,000', ko: '1,000명당' }, { role: 'meta' }) +
        back +
        front +
        label(14, 270, { en: 'Tile: 1 carrier of a rare protein-damaging variant per 1,000', ko: '타일 하나: 1,000명당 희귀 단백질 손상 변이 보유자 1명' }, { role: 'meta' }) +
        label(14, 286, { en: 'Unnamed genes are simulated background examples.', ko: '이름이 없는 유전자는 배경 비교용 모의 예시' }, { role: 'meta', color: COLOR.dim })
    )
  }

  /** Act 2: Exome-wide gene burden landscape across 15,404 genes (Odds ratio vs -log10 P) + carrier share. */
  function burden(time: number): string {
    const shown = phaseInOut(time, BURDEN, BURDEN + 0.6) * (1 - phaseInOut(time, TURN - 0.15, TURN + 0.45))
    if (shown <= 0) return ''

    const bonfY = plotY(BONF_LOGP)
    const orOneX = plotX(1)
    const cloudIn = phaseOut(time, BURDEN + 0.35, BURDEN + 1.55)
    const threshIn = phaseOut(time, BURDEN + 1.0, BURDEN + 1.6)
    const cdkIn = phaseOut(time, BURDEN + 1.6, BURDEN + 2.35)
    const sigIn = phaseOut(time, BURDEN + 2.3, BURDEN + 3.1)
    const cardIn = phaseOut(time, BURDEN + 2.7, BURDEN + 3.4)
    const shareIn = phaseOut(time, BURDEN + 4.3, BURDEN + 5.1)

    let out =
      label(14, 25, { en: 'Exome-wide gene burden test', ko: '유전자 15,404개 전체 통계 검정' }, { color: COLOR.ink, role: 'head' }) +
      label(14, 42, { en: '15,404 genes, two-sided Fisher test with Bonferroni cutoff', ko: '양측 Fisher 정확 검정, 다중검정 보정(Bonferroni) 적용' }, { role: 'meta' })

    // Left scatter card
    out += rbox(14, 54, 290, 198, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`)

    // Subtle gridlines and axes
    ;[3, 6, 9].forEach((lp) => {
      const gy = plotY(lp)
      out +=
        line(`M${PLOT.x0} ${n1(gy)}H${PLOT.x1}`, COLOR.faint, 0.7, 'opacity="0.45"') +
        label(PLOT.x0 - 6, gy + 3.5, String(lp), { anchor: 'end', color: COLOR.dim, role: 'meta' })
    })
    out += label(PLOT.x0 - 6, PLOT.y1 + 3.5, '0', { anchor: 'end', color: COLOR.dim, role: 'meta' })
    out += label(24, 67, '-log10 P', { color: COLOR.dim, extra: 'style="font-size:9.5px"' })

    ;[1, 5, 20].forEach((ov) => {
      const gx = plotX(ov)
      out +=
        line(`M${n1(gx)} ${PLOT.y1}V${PLOT.y1 + 4}`, COLOR.dim, 0.9) +
        label(gx, PLOT.y1 + 14, `${ov}×`, { anchor: 'middle', color: COLOR.dim, role: 'meta' })
    })
    out +=
      line(`M${PLOT.x0} ${PLOT.y0}V${PLOT.y1}H${PLOT.x1}`, COLOR.dim, 0.9, 'opacity="0.7"') +
      line(`M${n1(orOneX)} ${PLOT.y0}V${PLOT.y1}`, COLOR.dim, 0.8, 'stroke-dasharray="2 3" opacity="0.45"') +
      label((PLOT.x0 + PLOT.x1) / 2, 246, { en: 'Odds ratio (enrichment in ALS)', ko: '오즈비 (환자군 위험 배수)' }, { anchor: 'middle', color: COLOR.soft, role: 'meta' })

    // Background 15,404-gene null cloud
    if (cloudIn > 0) {
      let dotsMarkup = ''
      bgCloud.forEach((pt) => {
        const u = phaseOut(time, BURDEN + 0.3 + pt.delay, BURDEN + 1.0 + pt.delay)
        if (u <= 0) return
        const cy = mix(PLOT.y1, pt.y, u)
        dotsMarkup += `<circle cx="${n1(pt.x)}" cy="${n1(cy)}" r="1.5" fill="${COLOR.dim}" opacity="${(0.58 * u).toFixed(2)}"/>`
      })
      out += dotsMarkup
    }

    // Bonferroni threshold line
    out += fade(
      threshIn,
      line(`M${PLOT.x0} ${n1(bonfY)}H${PLOT.x1}`, COLOR.pink, 1, 'stroke-dasharray="4 3" opacity="0.78"') +
        label(PLOT.x0 + 4, bonfY - 5, { en: 'Bonferroni cutoff (p = 3.25×10⁻⁶)', ko: '통계 기준 p = 3.25×10⁻⁶' }, { color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:500"' })
    )

    // Suggestive candidate CDK15 (below Bonferroni cutoff)
    const cdk = genes[CDK15_SLOT]
    const cdkX = plotX(cdk.or)
    const cdkY = mix(PLOT.y1, plotY(cdk.logP), cdkIn)
    out += fade(
      cdkIn,
      `<circle cx="${n1(cdkX)}" cy="${n1(cdkY)}" r="4.2" fill="${COLOR.bg}" stroke="${COLOR.ink}" stroke-width="1.5"/>` +
        label(cdkX + 8, cdkY - 1, 'CDK15', { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
        label(cdkX + 8, cdkY + 10.5, { en: 'Suggestive', ko: '후보 신호' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' })
    )

    // Exome-wide significant hits: TBK1 and SOD1
    const tbk = genes[FOUND[0].slot]
    const sod = genes[FOUND[1].slot]
    const hits = [
      { gene: sod, labelY: -4 },
      { gene: tbk, labelY: 9 },
    ]
    hits.forEach(({ gene, labelY }) => {
      const gx = plotX(gene.or)
      const gy = mix(PLOT.y1, plotY(gene.logP), sigIn)
      out += fade(
        sigIn,
        `<circle cx="${n1(gx)}" cy="${n1(gy)}" r="8" fill="${COLOR.pink}" fill-opacity="0.16"/>` +
          `<circle cx="${n1(gx)}" cy="${n1(gy)}" r="4.4" fill="${COLOR.pink}" stroke="${COLOR.ink}" stroke-width="1"/>` +
          label(gx - 10, gy + labelY, gene.name ?? '', {
            anchor: 'end',
            color: COLOR.ink,
            extra: `style="font-size:11px;font-weight:700" ${HALO}`,
          })
      )
    })

    // Right quantitative summary card (ORs, counts, CDK15 status, and cohort carrier share)
    const rx = 316
    const rw = 150
    const innerL = rx + 12
    const innerR = rx + rw - 12
    out += fade(
      cardIn,
      rbox(rx, 54, rw, 198, 6, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(innerL, 74, 'SOD1', { color: COLOR.pink, extra: 'style="font-size:12px;font-weight:700"' }) +
        label(innerR, 74, 'OR 22.2', { anchor: 'end', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' }) +
        label(innerL, 88, { en: '9 / 1,141 patients (0.8%)', ko: '환자 9명 (0.8%)' }, { role: 'meta', color: COLOR.soft }) +
        label(innerL, 112, 'TBK1', { color: COLOR.pink, extra: 'style="font-size:12px;font-weight:700"' }) +
        label(innerR, 112, 'OR 22.9', { anchor: 'end', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' }) +
        label(innerL, 126, { en: '8 / 1,141 patients (0.7%)', ko: '환자 8명 (0.7%)' }, { role: 'meta', color: COLOR.soft }) +
        line(`M${innerL} 138H${innerR}`, COLOR.faint, 0.85) +
        label(innerL, 155, 'CDK15', { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
        label(innerR, 155, { en: 'Below cut', ko: '기준 미만' }, { anchor: 'end', color: COLOR.dim, role: 'meta' }) +
        label(innerL, 169, { en: 'Needs replication', ko: '추가 검증 필요' }, { role: 'meta', color: COLOR.dim }) +
        line(`M${innerL} 182H${innerR}`, COLOR.faint, 0.85) +
        fade(
          shareIn,
          label(innerL, 198, { en: 'All 1,141 ALS patients', ko: '전체 환자 1,141명 중' }, { role: 'meta', color: COLOR.soft }) +
            rbox(innerL, 206, innerR - innerL, 9, 3, COLOR.faint, 'fill-opacity="0.55"') +
            rbox(innerL, 206, 5, 9, 2.5, COLOR.pink) +
            label(innerL, 229, { en: 'SOD1 or TBK1: 1.5% (17)', ko: 'SOD1, TBK1 보유: 1.5%' }, { role: 'meta', color: COLOR.pink }) +
            label(innerL, 242, { en: '98.5% carry neither gene', ko: '98.5%는 다른 유전 요인' }, { role: 'meta', color: COLOR.dim })
        )
    )

    out += label(14, 276, {
      en: 'Cohort: 1,141 Korean sporadic ALS patients vs 19,850 East Asian controls',
      ko: '비교 대상: 한국인 산발성 ALS 1,141명, 동아시아 대조군 19,850명',
    }, { role: 'meta', color: COLOR.dim })

    return fade(shown, out)
  }

  /** Act 3–5: 16 variants (3-tier novelty), population genetic make-up, and hypothetical next patient. */
  function table(time: number): string {
    const shown = phaseInOut(time, TURN + 0.1, TURN + 0.65)
    if (shown <= 0) return ''
    const europe = phaseOut(time, EUROPE, EUROPE + 0.55)
    const done = phaseOut(time, CHECK + 2.3, CHECK + 2.8)
    const novel = phaseOut(time, NOVEL, NOVEL + 0.7)
    const meaning = phaseInOut(time, DIFFER, DIFFER + 0.6)
    const wide = phaseInOut(time, WIDEN, WIDEN + 0.9)
    const askOp = Math.max(0, 1 - done * 2.2)
    const ansOp = Math.max(0, (done - 0.5) * 2.2)

    let out = ''

    // Right subzone dashed guide before catalog widens to absorb Korean-only variants
    out += fade(
      (1 - wide) * phaseOut(time, VARIANTS, VARIANTS + 0.45),
      rbox(
        320,
        CATALOG.y,
        146,
        CATALOG.h,
        6,
        COLOR.pink,
        `fill-opacity="0.03" stroke="${COLOR.pink}" stroke-opacity="0.24" stroke-width="0.9" stroke-dasharray="3 3"`
      )
    )

    // European reference catalog frame that expands smoothly to include Korean exome data
    const boxW = mix(CATALOG.wEuro, CATALOG.wFull, wide)
    out += fade(
      europe,
      rbox(
        CATALOG.x,
        CATALOG.y,
        boxW,
        CATALOG.h,
        6,
        COLOR.faint,
        `fill-opacity="${mix(0.24, 0.20, wide).toFixed(2)}" stroke="${COLOR.dim}" stroke-width="1"`
      ) +
        label(CATALOG.x, 26, { en: 'In European', ko: '유럽 연구에도' }, { color: COLOR.ink, role: 'head' }) +
        fade(askOp, label(CATALOG.x, 43, { en: 'ALS study?', ko: '있을까?' }, { color: COLOR.soft, role: 'meta' })) +
        fade(ansOp, label(CATALOG.x, 43, { en: 'study: 5', ko: '있음: 5개' }, { color: COLOR.ink, role: 'meta' }))
    )

    // Internal dashed separator inside widened catalog
    out += fade(
      wide * 0.65,
      line(`M${CATALOG.dividerX} ${CATALOG.y + 10}V${CATALOG.y + CATALOG.h - 24}`, COLOR.dim, 0.9, 'stroke-dasharray="2 3"')
    )

    // Clean segmented horizontal gene-row dividers
    out += fade(
      europe * 0.55,
      line(`M${CATALOG.x + 10} ${CATALOG.splitY}H${CATALOG.x + CATALOG.wEuro - 10}`, COLOR.faint, 0.9)
    )
    out += fade(
      phaseOut(time, VARIANTS, VARIANTS + 0.45) * 0.55,
      line(`M328 ${CATALOG.splitY}H${CATALOG.x + CATALOG.wFull - 10}`, COLOR.faint, 0.9)
    )

    // Right column header: 16 variants -> 11 not in European study -> 5 also novel to disease DBs
    out +=
      fade(
        1 - europe,
        label(320, 26, { en: 'Variants found', ko: '환자에게서 찾은' }, { color: COLOR.pink, role: 'head' }) +
          label(320, 43, { en: 'in patients: 16', ko: '고유 변이 16개' }, { color: COLOR.pink, role: 'meta' })
      ) +
      fade(
        ansOp * (1 - novel),
        label(320, 26, { en: 'Not in European', ko: '유럽 연구에' }, { color: COLOR.pink, role: 'head' }) +
          label(320, 43, { en: 'study: 11', ko: '없음: 11개' }, { color: COLOR.pink, role: 'meta' })
      ) +
      fade(
        novel,
        label(320, 26, { en: 'Not in Europe: 11', ko: '유럽 연구에 없음: 11개' }, { color: COLOR.pink, role: 'head' }) +
          `<circle cx="324" cy="39.5" r="2.2" fill="${COLOR.ink}"/>` +
          label(331, 43, { en: '5 also absent from DBs', ko: '질환 DB에도 없음: 5개' }, { color: COLOR.ink, role: 'meta' })
      )

    // Left panel (Act 3): SOD1 & TBK1 burden + live 3-tier variant novelty bar
    const barW = LEFT.right - LEFT.x
    const wEur = barW * (5 / 16)
    const wDb = barW * (6 / 16)
    const wNov = barW - wEur - wDb
    let left =
      label(LEFT.x, 26, { en: '16 distinct variants', ko: '두 유전자의 변이 16개' }, { color: COLOR.ink, role: 'head' }) +
      label(LEFT.x, 43, { en: 'carriers per 1,000 people', ko: '1,000명당 보유자 비교' }, { role: 'meta' }) +
      line(`M${LEFT.x} ${CATALOG.splitY}H${LEFT.right}`, COLOR.faint, 0.9, 'opacity="0.6"') +
      // Live 3-tier breakdown strip at bottom of left panel
      fade(
        done,
        label(LEFT.x, 232, { en: 'Novelty of the 16 variants', ko: '변이 16개의 기존 보고 여부' }, { role: 'meta', color: COLOR.soft }) +
          rbox(LEFT.x, 239, barW, 8, 2.5, COLOR.faint, 'fill-opacity="0.35"') +
          rbox(LEFT.x, 239, wEur, 8, 2.5, COLOR.ink, 'fill-opacity="0.58"') +
          rbox(LEFT.x + wEur + 1.5, 239, mix(wDb + wNov - 1.5, wDb - 1.5, novel), 8, 2, COLOR.pink, `fill-opacity="${mix(0.75, 0.42, novel).toFixed(2)}"`) +
          fade(novel, rbox(LEFT.x + wEur + wDb + 1.5, 239, wNov - 1.5, 8, 2.5, COLOR.pink)) +
          fade(
            1 - novel,
            label(LEFT.x, 260, { en: '5 in Europe, 11 Korean-only', ko: '유럽 공유 5개, 유럽 미보고 11개' }, { role: 'meta', color: COLOR.soft })
          ) +
          fade(
            novel,
            label(LEFT.x, 260, { en: '5 Europe, 6 DB, 5 novel', ko: '유럽 5개, DB 6개, 미보고 신규 5개' }, { role: 'meta', color: COLOR.ink }) +
              label(LEFT.x, 274, { en: 'Novel 5: in-silico damaging, untested', ko: '신규 5개: 계산 예측 유해, 실험 미검증' }, { role: 'meta', color: COLOR.dim })
          )
      ) +
      fade(
        1 - done,
        label(LEFT.x, 274, { en: 'Each tile: one distinct variant locus', ko: '타일 하나: 환자에서 찾은 고유 변이 하나' }, { role: 'meta', color: COLOR.dim })
      )

    const order = [1, 0] // SOD1 first, TBK1 second
    order.forEach((g, row) => {
      const { name, slot, or: geneOR } = FOUND[g]
      const [cases, controls] = genes[slot].people
      const bandTop = CATALOG.rowLabels[row]
      const rowBaseY = CATALOG.rows[row]

      out += fade(
        meaning,
        label(CATALOG.x + 12, bandTop, name, {
          color: COLOR.ink,
          extra: 'style="font-size:11.5px;font-weight:600;letter-spacing:0.02em"',
        })
      )

      left +=
        label(LEFT.x, bandTop + 1, name, {
          color: COLOR.ink,
          extra: 'style="font-size:13.5px;font-weight:600;letter-spacing:0.01em"',
        }) +
        label(LEFT.right, bandTop, `OR ${geneOR.toFixed(1)}`, {
          anchor: 'end',
          color: COLOR.pink,
          role: 'meta',
          extra: 'style="font-weight:600"',
        }) +
        microBar(rowBaseY + 3, { en: 'Patients', ko: 'ALS 환자' }, cases, 9, COLOR.pink, { en: `${Math.round(cases)}`, ko: `${Math.round(cases)}명` }, { bold: true }) +
        microBar(rowBaseY + 25, { en: 'Controls', ko: '대조군' }, controls, 9, COLOR.soft, { en: '< 1', ko: '1명 미만' })

      // 8 distinct variants per gene
      variants[g].forEach((variant, i) => {
        const seen = phaseOut(time, VARIANTS + 0.06 * (i + 8 * row), VARIANTS + 0.35 + 0.06 * (i + 8 * row))
        if (seen <= 0) return
        const looked = CHECK + 0.12 * (i + 8 * row)
        const at = phaseInOut(time, looked, looked + 0.48)
        const fromX = CATALOG.initCols[i % 4]
        const fromY = rowBaseY + CATALOG.pitch * Math.floor(i / 4)
        const toCols = variant.shared ? CATALOG.euroCols : CATALOG.koCols
        const cols = toCols.length
        const toX = toCols[variant.rank % cols]
        const toY = rowBaseY + CATALOG.pitch * Math.floor(variant.rank / cols)
        const lift = -6 * Math.sin(Math.PI * at)
        const isShared = variant.shared && at > 0.5
        const color = isShared ? COLOR.ink : COLOR.pink
        const novelActive = variant.novel ? novel : 0
        const fillOp = isShared ? 0.14 : mix(0.19, variant.novel ? 0.30 : 0.12, novel)
        const strokeOp = isShared ? 0.42 : mix(0.58, variant.novel ? 0.92 : 0.44, novel)
        const strokeW = variant.novel && novel > 0.4 ? 1.25 : 1
        out += fade(
          seen,
          variantChip(mix(fromX, toX, at), mix(fromY, toY, at) + lift, CATALOG.tile, variant.pin, color, {
            fillOp,
            strokeOp,
            strokeW,
            novelMark: novelActive,
          })
        )
      })
    })

    return fade(shown, out + fade(1 - meaning, left) + makeup(time) + patient(time))
  }

  /** Act 4: Population genetic architecture of sporadic ALS (Zou et al. 2017, percentages). */
  function makeup(time: number): string {
    const shown = phaseOut(time, DIFFER + 0.35, DIFFER + 0.85)
    if (shown <= 0) return ''
    const sorted = phaseInOut(time, DIFFER + 2.3, DIFFER + 3.2)
    let out =
      label(LEFT.x, 26, { en: 'Genetic make-up differs', ko: '인구집단별 유전 조성 차이' }, { color: COLOR.ink, role: 'head' }) +
      label(LEFT.x, 43, { en: '% of sporadic ALS patients', ko: '산발성 ALS 환자 중 비율' }, { role: 'meta' }) +
      label(LEFT.x, MAKEUP.europe - 18, { en: 'Europe', ko: '유럽' }, { color: COLOR.ink, extra: 'style="font-size:12px;font-weight:600"' }) +
      label(LEFT.x, MAKEUP.asia - 18, { en: 'Asia', ko: '아시아' }, { color: COLOR.ink, extra: 'style="font-size:12px;font-weight:600"' }) +
      line(`M${LEFT.x} ${CATALOG.splitY + 12}H${LEFT.right}`, COLOR.faint, 0.9, 'opacity="0.6"') +
      label(LEFT.x, 276, { en: 'Source: Zou et al. 2017', ko: '출처: Zou et al. 2017' }, { role: 'meta', color: COLOR.dim })

    const sortLabelOp = 1 - 0.82 * Math.sin(Math.PI * sorted)
    COMMON.forEach(({ name, europe, asia, rank }, i) => {
      out +=
        microBar(
          MAKEUP.europe + MAKEUP.row * i,
          name,
          europe,
          MAKEUP.max,
          i === 0 ? COLOR.pink : COLOR.soft,
          { en: `${europe.toFixed(1)}%`, ko: `${europe.toFixed(1)}%` },
          { grown: phaseOut(time, DIFFER + 0.7 + 0.12 * i, DIFFER + 1.3 + 0.12 * i), bold: i === 0 }
        ) +
        microBar(
          MAKEUP.asia + MAKEUP.row * mix(i, rank, sorted),
          name,
          asia,
          MAKEUP.max,
          rank === 0 ? COLOR.pink : COLOR.soft,
          { en: `${asia.toFixed(1)}%`, ko: `${asia.toFixed(1)}%` },
          { grown: phaseOut(time, DIFFER + 1.5 + 0.12 * i, DIFFER + 2.0 + 0.12 * i), labelOp: sortLabelOp, bold: rank === 0 }
        )
    })
    return fade(shown, out)
  }

  /** Act 5: Hypothetical new patient — missed in European data alone, matched once Korean exomes are added. */
  function patient(time: number): string {
    const shown = phaseOut(time, PATIENT, PATIENT + 0.45)
    if (shown <= 0) return ''
    const there = phaseInOut(time, PATIENT + 0.55, PATIENT + 1.25)
    const back = phaseInOut(time, PATIENT + 1.9, PATIENT + 2.4)
    const match = phaseInOut(time, WIDEN + 0.95, WIDEN + 1.75)
    const matched = phaseOut(time, WIDEN + 1.45, WIDEN + 1.95)

    const matchedVariant = variants[1].find((v) => v.isMatch)
    const targetX = CATALOG.koCols[next.rank % 3]
    const targetY = CATALOG.rows[0] + CATALOG.pitch * Math.floor(next.rank / 3)
    const away = there * (1 - back)
    const size = NEXT.tile
    const visitX = CATALOG.x + CATALOG.wEuro / 2
    const visitY = CATALOG.rows[1] + CATALOG.pitch
    const lift = -10 * Math.sin(Math.PI * away)
    const curX = mix(NEXT.tileX, visitX, away)
    const curY = mix(NEXT.tileY, visitY, away) + lift

    const startY = NEXT.tileY - (size + 4) / 2
    const endX = targetX + (CATALOG.tile + 5) / 2
    const cornerR = 8
    const route = `M${NEXT.tileX} ${n1(startY)}V${n1(targetY + cornerR)}Q${NEXT.tileX} ${n1(targetY)} ${n1(NEXT.tileX - cornerR)} ${n1(targetY)}H${n1(endX)}`

    const highlightRing = (x: number, y: number, s: number, stroke: string) =>
      rbox(x - s / 2, y - s / 2, s, s, 5.5, 'none', `stroke="${stroke}" stroke-width="1.5"`)

    return fade(
      shown,
      rbox(CATALOG.x, NEXT.cardY, CATALOG.wFull, NEXT.cardH, 6, COLOR.faint, `fill-opacity="0.18" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        person(CATALOG.x + 19, NEXT.cardY + NEXT.cardH / 2, COLOR.pink, 0.095) +
        label(CATALOG.x + 36, NEXT.cardY + 18, { en: 'Hypothetical new patient', ko: '신규 한국인 환자 예시' }, { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:500"' }) +
        label(CATALOG.x + 36, NEXT.cardY + 32, { en: 'Starting clue, not proof', ko: '변이 해석의 출발점' }, { color: COLOR.dim, role: 'meta' }) +
        fade(
          matched,
          rbox(382, NEXT.cardY + 12, 44, 18, 9, COLOR.pink, `fill-opacity="0.16" stroke="${COLOR.pink}" stroke-opacity="0.65" stroke-width="0.9"`) +
            label(404, NEXT.cardY + 24.5, { en: 'Match', ko: '일치' }, { anchor: 'middle', color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' })
        ) +
        rbox(NEXT.tileX - size / 2, NEXT.tileY - size / 2, size, size, 4, 'none', `stroke="${COLOR.dim}" stroke-width="1" stroke-dasharray="2 2"`) +
        variantChip(curX, curY, size, next.pin, COLOR.pink, {
          fillOp: matchedVariant?.novel ? 0.30 : 0.22,
          strokeOp: matchedVariant?.novel ? 0.92 : 0.72,
          strokeW: matchedVariant?.novel ? 1.25 : 1.05,
          novelMark: matchedVariant?.novel ? 1 : 0,
        }) +
        fade(matched, highlightRing(NEXT.tileX, NEXT.tileY, size + 4, COLOR.ink)) +
        fade(
          phaseOut(time, PATIENT + 1.2, PATIENT + 1.5) * (1 - back),
          label(visitX, CATALOG.y + CATALOG.h - 9, { en: 'No match', ko: '유럽 연구에 없음' }, { anchor: 'middle', color: COLOR.ink, role: 'meta' })
        ) +
        (match > 0
          ? `<path d="${route}" pathLength="100" fill="none" stroke="${COLOR.bg}" stroke-width="4" stroke-linecap="round" stroke-dasharray="100" stroke-dashoffset="${n1(100 * (1 - match))}"/>` +
            `<path d="${route}" pathLength="100" fill="none" stroke="${COLOR.ink}" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="100" stroke-dashoffset="${n1(100 * (1 - match))}"/>` +
            `<circle cx="${NEXT.tileX}" cy="${n1(startY)}" r="2.2" fill="${COLOR.ink}"/>` +
            fade(
              matched,
              `<circle cx="${n1(endX)}" cy="${n1(targetY)}" r="2.2" fill="${COLOR.ink}"/>` +
                highlightRing(targetX, targetY, CATALOG.tile + 5, COLOR.ink)
            )
          : '') +
        fade(
          phaseOut(time, WIDEN + 0.4, WIDEN + 0.9),
          label(CATALOG.x + CATALOG.wFull / 2, CATALOG.y + CATALOG.h - 9, {
            en: 'Reference catalog with Korean exome data',
            ko: '한국인 엑솜 자료를 더한 변이 목록',
          }, { anchor: 'middle', color: COLOR.ink, role: 'meta', extra: HALO })
        )
    )
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') + street(time) + reader(time) + burden(time) + table(time),
    caption(time) {
      if (time < READ[1] - 0.35) return { en: 'Filtering rare protein-damaging variants in 1,141 Korean ALS exomes', ko: '한국인 ALS 환자 1,141명의 엑솜에서 희귀 단백질 손상 변이 선별' }
      if (time < BURDEN) return { en: 'Comparing carrier rates against 19,850 East Asian controls', ko: '동아시아 대조군 19,850명과 유전자별 보유율 비교' }
      if (time < BURDEN + 4.3) return { en: 'Across 15,404 genes, SOD1 and TBK1 pass Bonferroni (OR > 22); CDK15 is suggestive', ko: '유전자 15,404개 검정에서 SOD1과 TBK1이 기준 통과(OR 22배 이상), CDK15는 후보 신호' }
      if (time < TURN) return { en: 'SOD1 and TBK1 explain 1.5% of patients; most sporadic ALS involves other factors', ko: '두 유전자 보유자는 전체 환자의 1.5%, 대부분은 다른 유전 요인이 관여' }
      if (time < CHECK + 2.3) return { en: 'Checking the 16 Korean SOD1 and TBK1 variants in European ALS exome data', ko: '한국인 환자의 SOD1, TBK1 변이 16개를 유럽 ALS 엑솜 연구와 대조' }
      if (time < NOVEL) return { en: 'Same two genes, yet 11 of 16 variants are absent from the European ALS study', ko: '같은 두 유전자이지만 16개 중 11개는 유럽 ALS 연구에 없음' }
      if (time < DIFFER + 0.3) return { en: 'Of those 11 variants, 5 are also absent from disease databases (in-silico damaging)', ko: '11개 중 5개는 질환 변이 데이터베이스에도 없는 신규 변이(계산 예측 유해)' }
      if (time < PATIENT) return { en: 'Sporadic ALS genetics differs by ancestry: C9orf72 in Europe, SOD1 in Asia', ko: '산발성 ALS 유전 조성의 차이: 유럽은 C9orf72, 아시아는 SOD1 중심' }
      if (time < WIDEN) return { en: 'A new patient variant missed when querying European data alone', ko: '유럽 자료만으로 조회하면 관찰 이력이 나오지 않는 신규 환자 변이' }
      return { en: 'Korean exome data widen variant interpretation: a starting clue, not causal proof', ko: '한국인 엑솜 자료로 넓어진 변이 해석의 출발점(원인 확정이 아닌 단서)' }
    },
  }
}
