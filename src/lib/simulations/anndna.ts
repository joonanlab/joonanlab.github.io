/**
 * Teaching an AI to read DNA with known annotations, after annDNA (Sim et al., 2026).
 *
 * 1. Unpunctuated DNA & functional annotations: human DNA (~3 billion A/C/G/T letters) has no
 *    spaces or punctuation; genomic language models learn by guessing masked letters from context.
 *    Decades of experiments have mapped functional elements (enhancers, promoters, exons).
 * 2. Three-model training & knowledge distillation: synthetic DNA carries an enhancer, a promoter
 *    and two exons. Three small logistic models stand in for the language models of the paper:
 *    - annDNA-seq guesses a hidden letter from surrounding letters alone;
 *    - annDNA-full (teacher, 1x params) uses surrounding letters and annotations;
 *    - annDNA-distilled (student, 1/3 params) sees only letters and learns to match the teacher.
 *    A linear probe on each model outputs per-letter probability of lying in a functional part.
 * 3. Unseen DNA variant-effect test: 14 letters are substituted on new DNA (7 with effect, 7
 *    neutral). Without annotations at test time, the student picks more true effect changes than
 *    the sequence-only model and approaches the teacher (matching Table 2's ordering).
 * 4. Published benchmark accuracy: across four variant-effect benchmarks (50% = guessing), average
 *    accuracy rises from 64% (seq) to 72% (student) and 74% (teacher), with the largest student
 *    gains on disease-causing variants (63% to 76%) and gene-activity variants (72% to 78%), while
 *    complex-trait variants stay near chance (50-53%) for all models.
 * 5. Trade-offs & limits: student uses 1/3 parameters and needs no annotations once trained, yet
 *    sequence-only GROVER (~teacher size) still leads on single-gene diseases and complex traits.
 *    Models read 1,000 letters at a time (missing distal switches), lack cell-type annotations,
 *    cover only the human genome, and are research models not for clinical diagnosis.
 */
import {
  COLOR, HALO, area, arrow, box, clamp, label, line, mix, n1, normal, phase, phaseInOut, phaseOut,
  range, shuffle, type Bilingual, type Random, type Scene,
} from './core'
import { dot, fit, sigmoid, type Row } from './logistic'

const MONO = 'font-family:var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)'

const DEFS =
  `<linearGradient id="anndna-rail-fade" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `<stop offset="10%" stop-color="${COLOR.faint}" stop-opacity="0.85"/>` +
  `<stop offset="90%" stop-color="${COLOR.faint}" stop-opacity="0.85"/>` +
  `<stop offset="100%" stop-color="${COLOR.faint}" stop-opacity="0"/>` +
  `</linearGradient>`

const LETTERS = 'ACGT'
/** Functional class of each synthetic base: background or one of three working elements. */
const NONE = 0
const ENHANCER = 1
const PROMOTER = 2
const EXON = 3
const PARTS = [ENHANCER, PROMOTER, EXON]

/** For each element class, the base that most often follows A, C, G and T. */
const NEXT = [
  [0, 1, 2, 3], // runs of one letter
  [1, 3, 0, 2], // TGAC
  [3, 2, 1, 0], // AT and CG in turn
  [2, 0, 3, 1], // AGTC
]
const FOLLOW = 0.8

const LENGTH = 44
const REACH = 4
const FADE = 0.6
const LESSONS = 20
const CHANGES = 14
const PICKS = CHANGES / 2

const LEFT = 25
const STEP = 10
const LETTER_Y = 38.5
const MAP = { top: 50.5, h: 9.5, name: 71.5 }
const LANE = { first: 89, step: 64, header: 9, cardTop: 14, base: 45, h: 28 }

/** Timeline in seconds (38.0s = 1.56x of original 24.4s across five scientific acts). */
const MARKS = 2.8
const LEARN = [6.4, 9.8, 13.5]
const LESSON = [2.4, 2.5, 3.3]
const NEW = 17.8
const CHANGE = 19.0
const PICK = 20.8
const ANSWER = 23.2
const BENCH = 26.4
const COMPARE = 31.4
const LIMITS = 34.4
const END = 38.0

/** Gradient-descent checkpoints retained per model. */
const STOPS = [0, 1, 2, 3, 5, 7, 10, 14, 20, 28, 40]
const LAST = STOPS.length - 1

/** Published benchmark geometry (Act 4-5, left column). */
const BENCH_CARD = { x: 16, y: 48, w: 262, h: 228 }
const AXIS = { x0: 110, x1: 250, min: 47, max: 82, top: 75, bottom: 254 }
const RIGHT_CARD = { x: 288, w: 176, topY: 48, topH: 108, botY: 164, botH: 112 }

interface Dna {
  letters: number[]
  kinds: number[]
  runs: Array<[number, number, number]>
}

function rbox(x: number, y: number, w: number, h: number, rx: number, fill: string, extra = ''): string {
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(rx)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

function diamond(cx: number, cy: number, r: number, fill: string, extra = ''): string {
  const d = `M${n1(cx)} ${n1(cy - r)}L${n1(cx + r)} ${n1(cy)}L${n1(cx)} ${n1(cy + r)}L${n1(cx - r)} ${n1(cy)}Z`
  return `<path d="${d}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`
}

function dna(order: number[], random: Random): Dna {
  const size = [3, 6, 6, 6]
  const kinds: number[] = []
  const runs: Dna['runs'] = []
  order.forEach((kind, i) => {
    const last = i === order.length - 1
    const n = last ? LENGTH - kinds.length : size[kind] + (i ? 2 * Number(kind === NONE) : 0) + Math.floor(2 * random())
    runs.push([kind, kinds.length, kinds.length + n])
    kinds.push(...range(n).map(() => kind))
  })
  const letters: number[] = []
  kinds.forEach((kind, i) => letters.push(i && random() < FOLLOW ? NEXT[kind][letters[i - 1]] : Math.floor(4 * random())))
  return { letters, kinds, runs }
}
const GENE_LAST = [NONE, ENHANCER, NONE, PROMOTER, EXON, NONE, EXON, NONE]
const GENE_FIRST = [NONE, PROMOTER, EXON, NONE, EXON, NONE, ENHANCER, NONE]

/** Neighbouring letter pairs around a masked base; the base itself stays hidden. */
function around({ letters }: Dna, at: number): Row {
  const row = range(17).map((i) => (i ? 0 : 1))
  for (let i = Math.max(0, at - REACH); i < Math.min(LENGTH - 1, at + REACH); i++)
    if (i !== at && i + 1 !== at) row[1 + 4 * letters[i] + letters[i + 1]] += FADE ** (i < at ? at - i - 2 : i - at - 1)
  return row
}

/** Neighbouring letter pairs plus flanking functional annotations. */
function annotated(piece: Dna, at: number): Row {
  const side = [at - 1, at + 1].map((i) => piece.kinds[i] ?? NONE)
  return [...around(piece, at), ...PARTS.map((kind) => side.filter((k) => k === kind).length)]
}

/** Fit a model and its linear functional-element probe across gradient-descent checkpoints. */
function train(input: (piece: Dna, at: number) => Row, pieces: Dna[], targets: number[][], random: Random) {
  const rows = pieces.flatMap((piece) => range(LENGTH).map((at) => input(piece, at)))
  const inside = pieces.flatMap((piece) => piece.kinds.map((kind) => (kind === NONE ? 0 : 1)))
  const models = targets.map((y) => fit(rows, y, rows[0].map(() => 0.5 * normal(random)), STOPS, 4, 0.001))
  const output = (row: Row, stop: number) => models.map((kept) => sigmoid(dot(kept[stop], row)))
  const centred = (row: Row, stop: number) => [1, ...output(row, stop).map((v) => 4 * (v - 0.25))]
  const probe = fit(rows.map((row) => centred(row, LAST)), inside, range(targets.length + 1).map(() => 0), [150], 0.5, 0.001)[0]
  return {
    outputs: rows.map((row) => output(row, LAST)),
    bars: (piece: Dna, stop: number) => range(LENGTH).map((at) => sigmoid(dot(probe, centred(input(piece, at), stop)))),
  }
}

/** Pick 14 non-adjacent substitutions: 7 with effect (mostly inside functional parts), 7 neutral. */
function changes(piece: Dna, random: Random) {
  const taken: number[] = []
  const pick = (n: number, inside: boolean) => {
    const out: number[] = []
    for (const at of shuffle(range(LENGTH), random)) {
      if (out.length === n) break
      if ((piece.kinds[at] !== NONE) !== inside || taken.some((t) => Math.abs(t - at) < 2)) continue
      out.push(at)
      taken.push(at)
    }
    return out
  }
  const effect = [...pick(PICKS - 1, true), ...pick(1, false)]
  const none = [...pick(1, true), ...pick(PICKS - 1, false)]
  return { effect, all: [...effect, ...none].sort((a, b) => a - b) }
}

const axisX = (pct: number) => mix(AXIS.x0, AXIS.x1, clamp((pct - AXIS.min) / (AXIS.max - AXIS.min)))

export function create(random: Random): Scene {
  const pieces = range(LESSONS).map((i) => dna(i % 2 ? GENE_FIRST : GENE_LAST, random))
  const letters = pieces.flatMap((piece) => piece.letters)
  const kinds = pieces.flatMap((piece) => piece.kinds)
  const alone = train(around, pieces, range(4).map((b) => letters.map((l) => (l === b ? 1 : 0))), random)
  const teacher = train(annotated, pieces, PARTS.map((part) => kinds.map((k) => (k === part ? 1 : 0))), random)
  const student = train(around, pieces, PARTS.map((_, k) => teacher.outputs.map((out) => out[k])), random)
  const models = [alone, teacher, student]

  function exam() {
    const piece = dna(GENE_FIRST, random)
    const { effect, all } = changes(piece, random)
    const bars = models.map((model) => model.bars(piece, LAST))
    const picks = bars.map((bar) => [...all].sort((a, b) => bar[b] - bar[a]).slice(0, PICKS))
    const found = picks.map((list) => list.filter((at) => effect.includes(at)).length)
    const swap = all.map((at) => (piece.letters[at] + 1 + Math.floor(3 * random())) % 4)
    return { piece, effect, all, bars, picks, found, swap }
  }
  let test = exam()
  const ranked = ({ all, found }: typeof test) => all.length === CHANGES && found[0] <= 4 && found[2] > found[0] && found[1] > found[2]
  for (let i = 0; i < 300 && !ranked(test); i++) test = exam()

  const shown = dna(GENE_LAST, random)
  const lessons = models.map((model) => STOPS.map((_, stop) => model.bars(shown, stop)))

  const X = (at: number) => LEFT + at * STEP
  const fade = (opacity: number, markup: string) =>
    opacity <= 0 || !markup ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`

  const LETTER_STYLE = `style="${MONO};font-size:10.8px;font-weight:600"`
  const names: Record<number, Bilingual> = {
    [ENHANCER]: { en: 'Enhancer', ko: '인핸서' },
    [PROMOTER]: { en: 'Promoter', ko: '프로모터' },
    [EXON]: { en: 'Exon', ko: '엑손' },
  }

  /** Coordinate ruler ticks along the top genomic track. */
  function ruler(): string {
    let out = `<rect x="${LEFT - 5}" y="25" width="${X(LENGTH) - LEFT}" height="1" fill="url(#anndna-rail-fade)"/>`
    ;[0, 10, 20, 30, 40].forEach((pos) => {
      const tx = X(pos)
      out += line(`M${n1(tx)} 22V26`, COLOR.dim, 0.85, 'opacity="0.7"')
    })
    return out
  }

  /** Masked-token prediction indicator in Act 1 before annotations arrive. */
  function maskedProbe(time: number): string {
    const active = phase(time, 0.8, 1.15) * (1 - phase(time, MARKS - 0.35, MARKS))
    if (active <= 0) return ''
    const sweep = phaseInOut(time, 1.1, MARKS - 0.45)
    const idx = Math.round(mix(12, 31, sweep))
    const cx = X(idx)
    const leftX = X(Math.max(0, idx - 3))
    const rightX = X(Math.min(LENGTH - 1, idx + 3))
    return fade(
      active,
      rbox(cx - 5.4, LETTER_Y - 11.4, 10.8, 14.8, 2.5, COLOR.pink, `fill-opacity="0.22" stroke="${COLOR.pink}" stroke-width="1.15"`) +
        label(cx, LETTER_Y, '?', { anchor: 'middle', color: COLOR.pink, extra: `style="${MONO};font-size:10.8px;font-weight:700"` }) +
        line(`M${n1(leftX)} ${LETTER_Y + 8}Q${n1((leftX + cx) / 2)} ${LETTER_Y + 15} ${n1(cx - 3)} ${LETTER_Y + 8}`, COLOR.pink, 1, 'opacity="0.75"') +
        line(`M${n1(rightX)} ${LETTER_Y + 8}Q${n1((rightX + cx) / 2)} ${LETTER_Y + 15} ${n1(cx + 3)} ${LETTER_Y + 8}`, COLOR.pink, 1, 'opacity="0.75"') +
        label(cx, LETTER_Y + 26, { en: 'Guess masked letter from context', ko: '주변 글자를 보고 가려진 글자 맞히기' }, { anchor: 'middle', color: COLOR.pink, role: 'meta' })
    )
  }

  /** DNA letters + genome-browser annotation track (enhancer, promoter with TSS arrow, exons + intron). */
  function strand(piece: Dna, time: number, typed: number, marked: number, isMaskedPhase = false): string {
    let out = ruler()
    let bands = ''
    let track = ''
    let titles = ''
    const lanes = range(3).reduce((s, m) => s + phase(time, LEARN[m] - 0.35, LEARN[m] + 0.15), 0)
    const depth = Math.max(MAP.name + 6, LANE.first + LANE.base + (lanes - 1) * LANE.step + 2) - MAP.top

    for (const [kind, from, to] of piece.runs) {
      if (kind === NONE) continue
      const x = X(from) - STEP / 2 + 0.8
      const w = (to - from) * STEP - 1.6
      bands += box(x, MAP.top, w, depth)
      if (kind === EXON) {
        track += rbox(x, MAP.top, w, MAP.h, 2.5, COLOR.ink, 'fill-opacity="0.78"')
      } else if (kind === PROMOTER) {
        track +=
          rbox(x, MAP.top, w, MAP.h, 2.5, COLOR.soft, `fill-opacity="0.72" stroke="${COLOR.ink}" stroke-opacity="0.45" stroke-width="0.7"`) +
          line(`M${n1(x + w - 4)} ${MAP.top}V${MAP.top - 3.6}H${n1(x + w + 5)}M${n1(x + w + 2.8)} ${MAP.top - 5.4}L${n1(x + w + 5)} ${MAP.top - 3.6}L${n1(x + w + 2.8)} ${MAP.top - 1.8}`, COLOR.ink, 1.05)
      } else {
        track += rbox(x, MAP.top, w, MAP.h, 5, COLOR.soft, `fill-opacity="0.28" stroke="${COLOR.ink}" stroke-opacity="0.65" stroke-width="1"`)
      }
      titles += label(x + w / 2, MAP.name, names[kind], {
        anchor: 'middle',
        color: COLOR.ink,
        extra: 'style="font-size:10px;font-weight:600"',
      })
    }

    const exons = piece.runs.filter(([kind]) => kind === EXON)
    const ex0End = X(exons[0][2]) - STEP / 2
    const ex1Start = X(exons[1][1]) - STEP / 2
    const intronMidY = MAP.top + MAP.h / 2
    const intronMidX = (ex0End + ex1Start) / 2
    const intron = line(
      `M${n1(ex0End)} ${n1(intronMidY)}L${n1(intronMidX)} ${n1(intronMidY - 3.6)}L${n1(ex1Start)} ${n1(intronMidY)}`,
      COLOR.soft,
      1.2
    )
    out += fade(marked, area(bands, COLOR.faint, 'fill-opacity="0.30"') + intron + track + titles)

    const maskSweep = isMaskedPhase ? phaseInOut(time, 1.1, MARKS - 0.45) : -1
    const maskIdx = isMaskedPhase && time >= 0.8 && time < MARKS ? Math.round(mix(12, 31, maskSweep)) : -1

    piece.letters.forEach((l, i) => {
      if (i >= typed) return
      if (i === maskIdx) return
      const k = piece === test.piece ? test.all.indexOf(i) : -1
      const turn = k < 0 ? 0 : phaseOut(time, CHANGE + 0.065 * k, CHANGE + 0.065 * k + 0.38)
      const lit = piece.kinds[i] === NONE ? COLOR.soft : marked > 0.5 ? COLOR.ink : COLOR.soft
      const oldOp = Math.max(0, 1 - turn * 2.2)
      const newOp = Math.max(0, (turn - 0.45) * 1.9)
      if (oldOp > 0) out += fade(oldOp, label(X(i), LETTER_Y, LETTERS[l], { anchor: 'middle', color: lit, extra: LETTER_STYLE }))
      if (newOp > 0) {
        const told = test.effect.includes(i) ? phaseOut(time, ANSWER, ANSWER + 0.45) : 0
        out += fade(
          newOp,
          rbox(X(i) - 5.1, LETTER_Y - 10.8, 10.2, 13.8, 2.2, COLOR.bg, `stroke="${COLOR.ink}" stroke-width="1"`) +
            fade(told, rbox(X(i) - 5.1, LETTER_Y - 10.8, 10.2, 13.8, 2.2, COLOR.pink, `stroke="${COLOR.pink}" stroke-width="1"`)) +
            label(X(i), LETTER_Y, LETTERS[test.swap[k]], { anchor: 'middle', color: told > 0.5 ? COLOR.bg : COLOR.ink, extra: LETTER_STYLE })
        )
      }
    })
    return out
  }

  const laneTitles: Bilingual[] = [
    { en: 'annDNA-seq: letters only', ko: 'annDNA-seq: 글자만 학습' },
    { en: 'annDNA-full (teacher): letters + annotations', ko: 'annDNA-full (선생님): 글자와 주석 함께 학습' },
    { en: 'annDNA-distilled (student): letters only', ko: 'annDNA-distilled (학생): 글자만 봄' },
  ]

  const laneMeta: Bilingual[] = [
    { en: 'Baseline', ko: '비교 모델' },
    { en: '1× params', ko: '매개변수 1배' },
    { en: '1/3 params, no marks', ko: '1/3 크기, 주석 불필요' },
  ]

  function lane(m: number, time: number): string {
    const seen = phase(time, LEARN[m] - 0.35, LEARN[m] + 0.15)
    if (seen <= 0) return ''
    const y = LANE.first + m * LANE.step
    const headY = y + LANE.header
    const cardY = y + LANE.cardTop
    const base = y + LANE.base
    const f = clamp((time - LEARN[m] - 0.25) / LESSON[m]) * LAST
    const s = Math.min(LAST - 1, Math.floor(f))
    const renew = phaseInOut(time, NEW + 0.45, NEW + 1.25)
    const tested = phaseOut(time, CHANGE, CHANGE + 0.55)
    const ansReady = phaseOut(time, ANSWER + 0.35, ANSWER + 0.85)

    let plain = ''
    let changed = ''
    range(LENGTH).forEach((at) => {
      const v = mix(mix(lessons[m][s][at], lessons[m][s + 1][at], f - s), test.bars[m][at], renew)
      const h = Math.max(1.2, v * LANE.h)
      const rect = rbox(X(at) - 3.3, base - h, 6.6, h, 1, 'currentColor')
      if (test.all.includes(at)) changed += rect
      else plain += rect
    })

    const isStudent = m === 2
    const pillColor = isStudent ? COLOR.pink : COLOR.soft
    let out =
      rbox(LEFT - 5, cardY, X(LENGTH) - LEFT, base - cardY + 1, 3, COLOR.faint, `fill-opacity="0.16" stroke="${COLOR.faint}" stroke-opacity="0.48" stroke-width="0.75"`) +
      label(LEFT - 5, headY, laneTitles[m], { color: COLOR.ink, extra: 'style="font-size:11.5px;font-weight:600"' }) +
      fade(
        1 - ansReady,
        label(X(LENGTH) - 5, headY, laneMeta[m], { anchor: 'end', color: pillColor, role: 'meta', extra: isStudent ? 'style="font-weight:600"' : '' })
      ) +
      `<g color="${COLOR.soft}" opacity="${mix(0.92, 0.36, tested).toFixed(2)}">${plain}</g>` +
      `<g color="${tested > 0 ? COLOR.ink : COLOR.soft}">${changed}</g>` +
      line(`M${LEFT - 5} ${base + 0.5}H${X(LENGTH) - 5}`, COLOR.dim, 0.9)

    test.picks[m].forEach((at, k) => {
      const at0 = PICK + 0.25 + 0.16 * k
      const drop = phaseOut(time, at0, at0 + 0.28)
      if (drop <= 0) return
      const told = phaseOut(time, ANSWER, ANSWER + 0.45)
      const right = test.effect.includes(at)
      const cx = n1(X(at))
      const cy = n1(base + 7.5)
      out += fade(
        drop,
        `<circle cx="${cx}" cy="${cy}" r="3" fill="${told > 0 ? COLOR.bg : COLOR.ink}" stroke="${told > 0 && !right ? COLOR.soft : COLOR.ink}" stroke-width="1.15"/>` +
          (right ? fade(told, `<circle cx="${cx}" cy="${cy}" r="3.6" fill="${COLOR.pink}"/>`) : '')
      )
    })

    const n = test.found[m]
    out += fade(
      ansReady,
      rbox(X(LENGTH) - 77, headY - 10.5, 72, 13.5, 6.5, COLOR.pink, `fill-opacity="${m === 0 ? '0.08' : '0.16'}" stroke="${COLOR.pink}" stroke-opacity="${m === 0 ? '0.35' : '0.68'}" stroke-width="0.8"`) +
        label(X(LENGTH) - 41, headY - 0.5, { en: `${n} of ${PICKS} hits`, ko: `${PICKS}개 중 ${n}개` }, { anchor: 'middle', color: m === 0 ? COLOR.soft : COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' })
    )
    return fade(seen, out)
  }

  /** Teacher-to-student distillation transfer overlay on Lane 3. */
  function distillation(time: number): string {
    const active = phaseOut(time, LEARN[2], LEARN[2] + 0.45) * (1 - phase(time, NEW - 0.35, NEW + 0.05))
    if (active <= 0) return ''
    const teacherBase = LANE.first + LANE.step + LANE.base
    const studentBase = LANE.first + 2 * LANE.step + LANE.base
    const goal = lessons[1][LAST].map((v, at) => `${at ? 'L' : 'M'}${X(at) - 5} ${n1(studentBase - v * LANE.h)}h${STEP}`).join('')
    const ax = 342
    return fade(
      active,
      line(goal, COLOR.pink, 1.25, 'opacity="0.92"') +
        line(arrow([ax, teacherBase + 3], [ax, teacherBase + 25], 5.5), COLOR.pink, 1.8) +
        label(ax - 7, teacherBase + 16.5, { en: 'distills to', ko: '표현 전달' }, { anchor: 'end', color: COLOR.pink, role: 'meta', extra: `style="font-weight:600" ${HALO}` })
    )
  }

  /** Acts 1-3 combined wrapper (fades cleanly into Acts 4-5 benchmark view). */
  function syntheticStage(time: number): string {
    const stageVis = 1 - phaseInOut(time, BENCH - 0.5, BENCH + 0.1)
    if (stageVis <= 0) return ''
    const liftY = 74 * (1 - phaseInOut(time, LEARN[0] - 1.1, LEARN[0] - 0.35))
    const oldVis = 1 - phaseInOut(time, NEW, NEW + 0.5)
    const freshVis = phaseInOut(time, NEW + 0.28, NEW + 0.85)
    const marksVis = phaseOut(time, MARKS, MARKS + 0.75)
    const toldVis = phaseOut(time, ANSWER, ANSWER + 0.45)
    const yLeg = 292
    const key = (x: number, look: string, text: Bilingual) =>
      `<circle cx="${x}" cy="${yLeg - 3.6}" r="3.2" ${look}/>` + label(x + 8.5, yLeg, text, { role: 'meta' })

    const topMeta =
      fade(
        oldVis * (1 - marksVis),
        label(X(LENGTH) - 5, 16, { en: '~3B letters, no spaces', ko: '약 30억 글자, 띄어쓰기 없음' }, { anchor: 'end', color: COLOR.dim, role: 'meta' })
      ) +
      fade(
        oldVis * marksVis,
        label(X(LENGTH) - 5, 16, { en: 'Known functional annotations', ko: '실험으로 밝힌 기능 주석' }, { anchor: 'end', color: COLOR.soft, role: 'meta' })
      )

    const introFoot = fade(
      (1 - phase(time, LEARN[0] - 0.9, LEARN[0] - 0.35)) * marksVis,
      label(240, 178, { en: 'Exons stay in RNA; promoters start genes; enhancers boost activity', ko: '엑손은 RNA에 남고, 프로모터는 시작점, 인핸서는 활동을 높임' }, { anchor: 'middle', color: COLOR.soft, role: 'meta' })
    )

    const bottomLegend =
      fade(
        phaseOut(time, LEARN[0], LEARN[0] + 0.45),
        label(LEFT - 5, yLeg, { en: 'Bar height: functional-part score', ko: '막대 높이: 기능 부위 예측 점수' }, { role: 'meta' })
      ) +
      fade(
        phaseOut(time, PICK, PICK + 0.35) * (1 - phaseOut(time, ANSWER - 0.35, ANSWER)),
        key(356, `fill="${COLOR.ink}"`, { en: 'AI top-7 pick', ko: 'AI 상위 7개 선택' })
      ) +
      fade(
        toldVis,
        key(344, `fill="${COLOR.pink}"`, { en: 'Hit', ko: '적중' }) +
          key(400, `fill="${COLOR.bg}" stroke="${COLOR.soft}" stroke-width="1.15"`, { en: 'Miss', ko: '오탐' })
      )

    return fade(
      stageVis,
      `<g transform="translate(0 ${n1(liftY)})">` +
        fade(
          oldVis,
          strand(shown, time, time * 28, marksVis, true) +
            maskedProbe(time) +
            label(LEFT - 5, 16, { en: 'Human DNA letters', ko: 'DNA 서열 글자' }, { color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
            topMeta +
            introFoot
        ) +
        '</g>' +
        fade(
          freshVis,
          strand(test.piece, time, LENGTH, 1) +
            label(LEFT - 5, 16, { en: 'New DNA, 14 changed letters boxed', ko: '새로운 DNA, 네모는 바뀐 글자 14개' }, { color: COLOR.ink, role: 'meta', extra: 'style="font-weight:600"' }) +
            fade(1 - toldVis, label(X(LENGTH) - 5, 16, { en: '7 with effect, 7 neutral', ko: '7개는 영향 있음, 7개는 중립' }, { anchor: 'end', color: COLOR.soft, role: 'meta' }))
        ) +
        fade(
          toldVis,
          rbox(356, 7.2, 9.5, 10.5, 2, COLOR.pink) +
            label(370, 16, { en: 'True effect change', ko: '실제 영향 변이' }, { color: COLOR.pink, role: 'meta', extra: 'style="font-weight:600"' })
        ) +
        range(3).map((m) => lane(m, time)).join('') +
        distillation(time) +
        bottomLegend
    )
  }

  /** Acts 4-5: Quantitative 4-benchmark results, model efficiency vs GROVER, and scope/limits. */
  function benchmarksStage(time: number): string {
    const stageVis = phaseInOut(time, BENCH, BENCH + 0.55)
    if (stageVis <= 0) return ''

    const avgIn = phaseOut(time, BENCH + 0.45, BENCH + 1.35)
    const disIn = phaseOut(time, BENCH + 1.4, BENCH + 2.3)
    const actIn = phaseOut(time, BENCH + 2.3, BENCH + 3.2)
    const cmpIn = phaseOut(time, BENCH + 3.2, BENCH + 4.1)
    const rightTopIn = phaseOut(time, COMPARE, COMPARE + 0.8)
    const rightBotIn = phaseOut(time, LIMITS, LIMITS + 0.8)

    let out =
      label(16, 23, { en: 'Variant-effect benchmarks & limits', ko: '유전변이 예측 성능과 모델 한계' }, { color: COLOR.ink, role: 'head' }) +
      label(16, 38, { en: 'Pairwise accuracy: 1 effect vs 1 neutral change (50% = guessing)', ko: '영향 변이 1개와 중립 변이 1개 구별 (무작위 추측 50%)' }, { role: 'meta' })

    // Left panel: Quantitative benchmark dumbbell/dot chart
    out += rbox(BENCH_CARD.x, BENCH_CARD.y, BENCH_CARD.w, BENCH_CARD.h, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`)

    // Inline legend at top of left card
    const legY = 63
    out +=
      `<circle cx="28" cy="${legY - 3}" r="3.1" fill="${COLOR.bg}" stroke="${COLOR.soft}" stroke-width="1.35"/>` +
      label(35, legY, { en: 'seq', ko: '글자만' }, { color: COLOR.soft, extra: 'style="font-size:9.5px"' }) +
      `<circle cx="80" cy="${legY - 3}" r="3.4" fill="${COLOR.pink}"/>` +
      label(87, legY, { en: 'student (1/3×)', ko: '학생 (1/3)' }, { color: COLOR.pink, extra: 'style="font-size:9.5px;font-weight:600"' }) +
      diamond(174, legY - 3, 3.8, COLOR.ink) +
      label(182, legY, { en: 'teacher (1×)', ko: '선생님 (1배)' }, { color: COLOR.ink, extra: 'style="font-size:9.5px;font-weight:600"' })

    // Gridlines, 50% chance line, and bottom scale
    ;[50, 60, 70, 80].forEach((pct) => {
      const gx = axisX(pct)
      const isChance = pct === 50
      out +=
        line(
          `M${n1(gx)} ${AXIS.top}V${AXIS.bottom}`,
          isChance ? COLOR.soft : COLOR.faint,
          isChance ? 1 : 0.75,
          isChance ? 'stroke-dasharray="3 3" opacity="0.65"' : 'opacity="0.55"'
        ) +
        label(gx, AXIS.bottom + 13, `${pct}%`, {
          anchor: 'middle',
          color: isChance ? COLOR.soft : COLOR.dim,
          extra: `style="font-size:9.5px${isChance ? ';font-weight:600' : ''}"`,
        })
    })
    out +=
      line(`M${AXIS.x0} ${AXIS.bottom}H${AXIS.x1}`, COLOR.dim, 0.9, 'opacity="0.7"') +
      label(axisX(50) + 3, AXIS.top + 8, { en: '50% chance', ko: '50% 추측' }, { color: COLOR.dim, extra: 'style="font-size:8.5px"' })

    // Helper for a benchmark row with seq -> student dumbbell arrow
    const dumbbellRow = (
      y: number,
      title: Bilingual,
      sub: Bilingual,
      seqVal: number,
      stuVal: number,
      prog: number,
      { teacherVal, gainText, highlight = false, subColor = COLOR.dim }: {
        teacherVal?: number
        gainText?: string
        highlight?: boolean
        subColor?: string
      } = {}
    ) => {
      if (prog <= 0) return ''
      const xSeq = axisX(seqVal)
      const xStu = axisX(mix(seqVal, stuVal, prog))
      const barW = Math.max(0, xStu - xSeq)
      let rowOut = ''
      if (highlight) {
        rowOut += rbox(BENCH_CARD.x + 6, y - 16, BENCH_CARD.w - 12, 34, 4, COLOR.pink, 'fill-opacity="0.07"')
      }
      rowOut +=
        label(BENCH_CARD.x + 10, y - 1, title, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
        label(BENCH_CARD.x + 10, y + 11, sub, { color: subColor, extra: 'style="font-size:8.8px"' }) +
        line(`M${AXIS.x0} ${y}H${AXIS.x1}`, COLOR.faint, 0.8, 'opacity="0.5"') +
        (barW > 0.5 ? rbox(xSeq, y - 2.2, barW, 4.4, 2.2, COLOR.pink, 'fill-opacity="0.75"') : '') +
        `<circle cx="${n1(xSeq)}" cy="${y}" r="3.3" fill="${COLOR.bg}" stroke="${COLOR.soft}" stroke-width="1.35"/>` +
        `<circle cx="${n1(xStu)}" cy="${y}" r="3.6" fill="${COLOR.pink}" stroke="${COLOR.bg}" stroke-width="0.9"/>` +
        label(xSeq, y + 14.5, `${seqVal}%`, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:9.2px"' })

      if (teacherVal !== undefined) {
        const xTea = axisX(mix(stuVal, teacherVal, prog))
        rowOut +=
          diamond(xTea, y, 3.7, COLOR.ink, `stroke="${COLOR.bg}" stroke-width="0.7"`) +
          fade(
            phase(prog, 0.55, 1),
            label(xStu - 2, y - 8.5, `${stuVal}%`, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9.8px;font-weight:700"' }) +
              label(xTea + 7, y + 3.4, `${teacherVal}%`, { color: COLOR.ink, extra: 'style="font-size:9.8px;font-weight:700"' })
          )
      } else {
        rowOut += fade(
          phase(prog, 0.55, 1),
          label(xStu + 7, y + 3.4, `${stuVal}%`, { color: COLOR.pink, extra: 'style="font-size:9.8px;font-weight:700"' }) +
            (gainText
              ? label((xSeq + xStu) / 2, y - 7.5, gainText, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:9px;font-weight:600"' })
              : '')
        )
      }
      return fade(phase(prog, 0, 0.25), rowOut)
    }

    // 4 published rows from anndna.json
    out += dumbbellRow(
      102,
      { en: '4-test avg.', ko: '4개 시험 평균' },
      { en: 'all benchmarks', ko: '전체 종합' },
      64,
      72,
      avgIn,
      { teacherVal: 74, highlight: true }
    )
    out += dumbbellRow(
      147,
      { en: 'Disease', ko: '질환 원인' },
      { en: 'largest gain', ko: '가장 큰 향상' },
      63,
      76,
      disIn,
      { gainText: '+13%p', subColor: COLOR.pink }
    )
    out += dumbbellRow(
      192,
      { en: 'Gene activity', ko: '유전자 활동' },
      { en: 'regulatory', ko: '발현 조절' },
      72,
      78,
      actIn,
      { gainText: '+6%p' }
    )

    // Row 4: Complex traits (all models 50-53%, near guessing)
    if (cmpIn > 0) {
      const y4 = 233
      const x50 = axisX(50)
      const x53 = axisX(53)
      out += fade(
        cmpIn,
        label(BENCH_CARD.x + 10, y4 - 1, { en: 'Complex traits', ko: '복합 형질' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
          label(BENCH_CARD.x + 10, y4 + 11, { en: 'many genes', ko: '다유전자' }, { color: COLOR.dim, extra: 'style="font-size:8.8px"' }) +
          line(`M${AXIS.x0} ${y4}H${AXIS.x1}`, COLOR.faint, 0.8, 'opacity="0.5"') +
          rbox(x50 - 1, y4 - 4.5, x53 - x50 + 2, 9, 3, COLOR.soft, `fill-opacity="0.32" stroke="${COLOR.soft}" stroke-width="1.1"`) +
          label(x53 + 7, y4 + 3.4, { en: '50–53% (near chance)', ko: '50~53% (추측 수준)' }, { color: COLOR.soft, extra: 'style="font-size:9.3px"' })
      )
    }

    // Right Column Card A: Parameter efficiency & honest comparison with GROVER
    const rx = RIGHT_CARD.x
    const rw = RIGHT_CARD.w
    const tx = rx + 68
    const tw = 66
    const sizeRow = (y: number, name: Bilingual, frac: number, val: string, fill: string, fillOp: number, bold = false) =>
      label(rx + 10, y + 6.5, name, { color: bold ? COLOR.pink : COLOR.ink, extra: `style="font-size:9.8px${bold ? ';font-weight:600' : ''}"` }) +
      rbox(tx, y, tw, 7.5, 2.5, COLOR.faint, 'fill-opacity="0.35"') +
      rbox(tx, y, tw * frac * rightTopIn, 7.5, 2.5, fill, `fill-opacity="${fillOp}"`) +
      label(rx + rw - 10, y + 6.5, val, { anchor: 'end', color: bold ? COLOR.pink : COLOR.soft, extra: `style="font-size:9.5px${bold ? ';font-weight:700' : ''}"` })

    out += fade(
      rightTopIn,
      rbox(rx, RIGHT_CARD.topY, rw, RIGHT_CARD.topH, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(rx + 10, RIGHT_CARD.topY + 17, { en: 'Model size & comparison', ko: '모델 크기와 타 모델 비교' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
        sizeRow(RIGHT_CARD.topY + 28, { en: 'Teacher', ko: '선생님' }, 1, '1×', COLOR.ink, 0.72) +
        sizeRow(RIGHT_CARD.topY + 45, { en: 'Student', ko: '학생' }, 1 / 3, '1/3×', COLOR.pink, 0.95, true) +
        sizeRow(RIGHT_CARD.topY + 62, { en: 'GROVER', ko: 'GROVER' }, 1, '~1×', COLOR.soft, 0.65) +
        line(`M${rx + 10} ${RIGHT_CARD.topY + 78}H${rx + rw - 10}`, COLOR.faint, 0.85) +
        label(rx + 10, RIGHT_CARD.topY + 91, { en: 'GROVER leads single-gene', ko: '단일 유전자 질환과 복합 형질은' }, { color: COLOR.soft, extra: 'style="font-size:9px"' }) +
        label(rx + 10, RIGHT_CARD.topY + 102, { en: 'diseases & complex traits', ko: 'GROVER가 학생보다 우세' }, { color: COLOR.soft, extra: 'style="font-size:9px"' })
    )

    // Right Column Card B: 1,000 bp context window schematic & scope limits
    const by = RIGHT_CARD.botY
    const dnaY = by + 48
    out += fade(
      rightBotIn,
      rbox(rx, by, rw, RIGHT_CARD.botH, 6, COLOR.faint, `fill-opacity="0.14" stroke="${COLOR.faint}" stroke-width="0.9"`) +
        label(rx + 10, by + 17, { en: 'Reading window & limits', ko: '읽기 창과 적용 한계' }, { color: COLOR.ink, extra: 'style="font-size:10.5px;font-weight:600"' }) +
        line(`M${rx + 10} ${dnaY}H${rx + rw - 10}`, COLOR.dim, 1.1) +
        // Distal switch outside 1,000 bp window
        rbox(rx + 20, dnaY - 5, 22, 10, 3, COLOR.soft, `fill-opacity="0.20" stroke="${COLOR.soft}" stroke-dasharray="2 2" stroke-width="0.9"`) +
        // Broken long-range arc
        line(`M${rx + 31} ${dnaY - 7}Q${rx + 52} ${dnaY - 19} ${rx + 72} ${dnaY - 7}`, COLOR.dim, 1, 'stroke-dasharray="2.5 2.5"') +
        label(rx + 52, dnaY - 14, '×', { anchor: 'middle', color: COLOR.dim, extra: 'style="font-size:10px;font-weight:700"' }) +
        // 1,000 bp window frame enclosing local promoter + exon
        rbox(rx + 78, dnaY - 11, 86, 22, 3.5, COLOR.pink, `fill-opacity="0.11" stroke="${COLOR.pink}" stroke-opacity="0.72" stroke-width="1"`) +
        rbox(rx + 87, dnaY - 4.5, 16, 9, 2, COLOR.soft, 'fill-opacity="0.75"') +
        rbox(rx + 111, dnaY - 4.5, 19, 9, 2, COLOR.ink, 'fill-opacity="0.78"') +
        rbox(rx + 138, dnaY - 4.5, 18, 9, 2, COLOR.ink, 'fill-opacity="0.78"') +
        label(rx + 121, dnaY - 14.5, { en: '1,000 bp window', ko: '1,000자 읽기 창' }, { anchor: 'middle', color: COLOR.pink, extra: 'style="font-size:8.8px;font-weight:600"' }) +
        label(rx + 10, dnaY + 18, { en: 'Distal switch', ko: '원거리 스위치' }, { color: COLOR.dim, extra: 'style="font-size:8.5px"' }) +
        label(rx + 121, dnaY + 18, { en: 'Local gene', ko: '인접 유전자' }, { anchor: 'middle', color: COLOR.soft, extra: 'style="font-size:8.5px"' }) +
        line(`M${rx + 10} ${by + 74}H${rx + rw - 10}`, COLOR.faint, 0.85) +
        label(rx + 10, by + 88, { en: 'No cell-type marks; human only', ko: '세포 유형 정보 없음, 사람 한정' }, { color: COLOR.soft, extra: 'style="font-size:9px"' }) +
        label(rx + 10, by + 102, { en: 'Research only, not for diagnosis', ko: '연구용 모델, 임상 진단 사용 불가' }, { color: COLOR.ink, extra: 'style="font-size:9px;font-weight:600"' })
    )

    // Bottom footer
    out +=
      label(16, 292, { en: 'Trained student reads raw DNA without annotations', ko: '학습을 마친 학생 AI는 주석 없이 DNA 글자만 읽음' }, { role: 'meta', color: COLOR.dim }) +
      label(464, 292, 'annDNA (Sim et al., 2026)', { anchor: 'end', role: 'meta', color: COLOR.dim })

    return fade(stageVis, out)
  }

  return {
    seconds: END,
    defs: DEFS,
    draw: (time, includeDefs = true) =>
      (includeDefs ? `<defs>${DEFS}</defs>` : '') + syntheticStage(time) + benchmarksStage(time),
    caption(time) {
      if (time < MARKS) return { en: 'DNA has four letters with no spaces or punctuation', ko: '띄어쓰기도 문장 부호도 없이 이어지는 DNA 네 글자' }
      if (time < LEARN[0] - 0.35) return { en: 'Annotations mark known exons, promoters, and enhancers', ko: '실험으로 밝힌 엑손, 프로모터, 인핸서 위치를 주석으로 표시' }
      if (time < LEARN[1] - 0.35) return { en: 'Letters-only AI struggles to locate functional parts', ko: '글자만 학습한 AI는 기능 부위를 뚜렷하게 찾기 어려움' }
      if (time < LEARN[2] - 0.35) return { en: 'Teacher AI trained with annotations spots them clearly', ko: '주석을 함께 배운 선생님 AI는 기능 부위를 선명하게 포착' }
      if (time < NEW) return { en: 'Student (1/3 size) matches teacher seeing only DNA letters', ko: '매개변수 1/3인 학생 AI가 글자만 보고 선생님을 따라 학습' }
      if (time < PICK) return { en: 'New unseen DNA: 14 changed letters, only 7 have an effect', ko: '새로운 DNA에 바뀐 글자 14개, 그중 7개만 영향이 있음' }
      if (time < ANSWER) return { en: 'Each AI picks 7 top changes; student needs no annotations', ko: '각 AI가 영향 변이 7개를 선택, 학생은 주석 없이 예측' }
      if (time < BENCH) return { en: 'Student beats letters-only AI and nears the teacher', ko: '학생 AI가 글자만 배운 AI보다 더 많은 영향 변이를 찾음' }
      if (time < COMPARE) return { en: '4-test average: 64% to 72%; disease variants 63% to 76%', ko: '4개 시험 평균 64%에서 72%로, 질환 변이는 76%로 상승' }
      if (time < LIMITS) return { en: 'Complex traits stay near 50%; GROVER leads on some tasks', ko: '복합 형질은 50%대, 일부 과제는 GROVER가 더 높음' }
      return { en: '1,000-letter window, no cell-type marks, research use only', ko: '1,000자 창과 세포 정보 부재가 한계, 진단에는 사용 불가' }
    },
  }
}
