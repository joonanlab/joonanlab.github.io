/**
 * Teaching an AI to read DNA with known annotations, after annDNA (Sim et al., 2026).
 *
 * Synthetic DNA holds an enhancer, a promoter and exons. All of it uses the four letters equally
 * often; only the order of neighbouring letters differs between the parts. Three small logistic
 * models are fitted by gradient descent, as stand-ins for the language models of the paper:
 * - annDNA-seq guesses a hidden letter from the letters around it;
 * - annDNA-full guesses the hidden annotation from the letters and annotations around it;
 * - annDNA-distilled sees the same letters as annDNA-seq and is fitted to the output of
 *   annDNA-full (the paper matches the last hidden states and also keeps the guessing task).
 * A second logistic regression on the output of each model (the linear probe of the paper) gives
 * the bars: how likely a letter is to lie in a working part. On new DNA each model picks the
 * changed letters with the tallest bars. Most changes with an effect lie in a working part, but
 * not all, so annDNA-full misses some too. Over 300 scenes without any selection the models found
 * 3.6 (seq), 5.4 (full) and 4.7 (distilled) of 7, the order of the average over the four
 * benchmarks in Table 2. One short piece of DNA can differ from that by chance, so new DNA is
 * drawn again until the picture shows this order.
 */
import {
  COLOR, arrow, area, box, clamp, label, line, mix, n1, normal, phase, phaseInOut, phaseOut, range, shuffle,
  type Bilingual, type Random, type Scene,
} from './core'
import { dot, fit, sigmoid, type Row } from './logistic'

const LETTERS = 'ACGT'
/** What a letter belongs to: nothing known, or one of three kinds of working part. */
const NONE = 0
const ENHANCER = 1
const PROMOTER = 2
const EXON = 3
const PARTS = [ENHANCER, PROMOTER, EXON]

/** For each kind, the letter that most often follows A, C, G and T. */
const NEXT = [
  [0, 1, 2, 3], // runs of one letter
  [1, 3, 0, 2], // TGAC
  [3, 2, 1, 0], // AT and CG in turn
  [2, 0, 3, 1], // AGTC
]
const FOLLOW = 0.8

const LENGTH = 44
/** Letters seen on each side, and how much less each further pair counts. */
const REACH = 4
const FADE = 0.6
const LESSONS = 20
const CHANGES = 14
const PICKS = CHANGES / 2

const LEFT = 25
const STEP = 10
const LETTER_Y = 38
const MAP = { top: 45, h: 11, name: 71 }
const LANE = { first: 98, step: 64, base: 37, h: 31, pick: 45 }

/** Start times in seconds. */
const MARKS = 2.2
const LEARN = [5, 7.8, 10.8]
const LESSON = [2, 2, 3]
const NEW = 14.6
const CHANGE = 16.2
const PICK = 18.4
const ANSWER = 21
const END = 24.4

/** Steps of gradient descent at which a model is kept. */
const STOPS = [0, 1, 2, 3, 5, 7, 10, 14, 20, 28, 40]
const LAST = STOPS.length - 1

interface Dna {
  letters: number[]
  kinds: number[]
  /** Runs of letters of one kind: kind, first letter and end. */
  runs: Array<[number, number, number]>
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

/** The pairs of letters around a place. The letter at the place itself stays hidden. */
function around({ letters }: Dna, at: number): Row {
  const row = range(17).map((i) => (i ? 0 : 1))
  for (let i = Math.max(0, at - REACH); i < Math.min(LENGTH - 1, at + REACH); i++)
    if (i !== at && i + 1 !== at) row[1 + 4 * letters[i] + letters[i + 1]] += FADE ** (i < at ? at - i - 2 : i - at - 1)
  return row
}
/** The same with the annotations of the letters on both sides. */
function annotated(piece: Dna, at: number): Row {
  const side = [at - 1, at + 1].map((i) => piece.kinds[i] ?? NONE)
  return [...around(piece, at), ...PARTS.map((kind) => side.filter((k) => k === kind).length)]
}

/** A model with its probe, kept at every stop of the training: the bars for a piece of DNA. */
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

/** Changed letters, no two side by side: half of them have an effect, mostly in working parts. */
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
  const SMALL = 'style="font-size:11.5px;font-weight:600"'
  const names: Record<number, Bilingual> = {
    [ENHANCER]: { en: 'Enhancer', ko: '인핸서' },
    [PROMOTER]: { en: 'Promoter', ko: '프로모터' },
    [EXON]: { en: 'Exon', ko: '엑손' },
  }

  /** The letters, and under them the known parts as in a genome browser. */
  function strand(piece: Dna, time: number, typed: number, marked: number): string {
    let out = ''
    let bands = ''
    let boxes = ''
    let titles = ''
    const lanes = range(3).reduce((s, m) => s + phase(time, LEARN[m] - 0.4, LEARN[m] + 0.1), 0)
    const depth = Math.max(MAP.name + 6, LANE.first + LANE.base + (lanes - 1) * LANE.step) - MAP.top
    for (const [kind, from, to] of piece.runs) {
      if (kind === NONE) continue
      const x = X(from) - STEP / 2 + 0.7
      const w = (to - from) * STEP - 1.4
      bands += box(x, MAP.top, w, depth)
      boxes += box(x, MAP.top, w, MAP.h)
      titles += label(x + w / 2, MAP.name, names[kind], { anchor: 'middle', color: COLOR.ink })
    }
    const exons = piece.runs.filter(([kind]) => kind === EXON)
    const intron = line(`M${n1(X(exons[0][2]) - 5)} ${MAP.top + MAP.h / 2}H${n1(X(exons[1][1]) - 5)}`, COLOR.soft, 1.2)
    out += fade(marked, area(bands, COLOR.faint, 'fill-opacity="0.5"') + intron + area(boxes, COLOR.soft) + titles)
    piece.letters.forEach((l, i) => {
      if (i >= typed) return
      const k = piece === test.piece ? test.all.indexOf(i) : -1
      const turn = k < 0 ? 0 : phaseOut(time, CHANGE + 0.07 * k, CHANGE + 0.07 * k + 0.4)
      const lit = piece.kinds[i] === NONE ? COLOR.soft : marked > 0.5 ? COLOR.ink : COLOR.soft
      const oldOp = Math.max(0, 1 - turn * 2.2)
      const newOp = Math.max(0, (turn - 0.45) * 1.9)
      if (oldOp > 0) out += fade(oldOp, label(X(i), LETTER_Y, LETTERS[l], { anchor: 'middle', color: lit, extra: SMALL }))
      if (newOp > 0) {
        const told = test.effect.includes(i) ? phaseOut(time, ANSWER, ANSWER + 0.5) : 0
        const tile = box(X(i) - 5.2, LETTER_Y - 11.7, 10.4, 15)
        out += fade(
          newOp,
          area(tile, COLOR.bg, `stroke="${COLOR.ink}" stroke-width="1"`) +
            fade(told, area(tile, COLOR.pink, `stroke="${COLOR.pink}" stroke-width="1"`)) +
            label(X(i), LETTER_Y, LETTERS[test.swap[k]], { anchor: 'middle', color: told > 0.5 ? COLOR.bg : COLOR.ink, extra: SMALL })
        )
      }
    })
    return out
  }

  const titles: Bilingual[] = [
    { en: 'annDNA-seq: letters only', ko: 'annDNA-seq: 글자만 학습' },
    { en: 'annDNA-full (teacher): letters + annotation', ko: 'annDNA-full (선생님): 글자와 기능 표시를 학습' },
    { en: 'annDNA-distilled (student): letters only', ko: 'annDNA-distilled (학생): 글자만 봄' },
  ]

  function lane(m: number, time: number): string {
    const seen = phase(time, LEARN[m] - 0.4, LEARN[m] + 0.1)
    if (seen <= 0) return ''
    const y = LANE.first + m * LANE.step
    const base = y + LANE.base
    const f = clamp((time - LEARN[m] - 0.3) / LESSON[m]) * LAST
    const s = Math.min(LAST - 1, Math.floor(f))
    const renew = phase(time, NEW + 0.5, NEW + 1.3)
    const tested = phase(time, CHANGE, CHANGE + 0.6)
    let plain = ''
    let changed = ''
    range(LENGTH).forEach((at) => {
      const v = mix(mix(lessons[m][s][at], lessons[m][s + 1][at], f - s), test.bars[m][at], renew)
      const h = Math.max(0.8, v * LANE.h)
      const bar = box(X(at) - 3.4, base - h, 6.8, h)
      if (test.all.includes(at)) changed += bar
      else plain += bar
    })
    let out =
      `<rect x="${LEFT - 5}" y="${y + 4}" width="${X(LENGTH) - LEFT}" height="${LANE.base - 3}" rx="2" fill="${COLOR.faint}" fill-opacity="0.12"/>` +
      label(LEFT - 5, y, titles[m], { color: COLOR.ink, role: 'head' }) +
      area(plain, COLOR.soft, `opacity="${mix(1, 0.4, tested).toFixed(2)}"`) +
      area(changed, tested > 0 ? COLOR.ink : COLOR.soft) +
      line(`M${LEFT - 5} ${base + 0.5}H${X(LENGTH) - 5}`, COLOR.dim)
    test.picks[m].forEach((at, k) => {
      const at0 = PICK + 0.3 + 0.16 * k
      const drop = phase(time, at0, at0 + 0.3)
      if (drop <= 0) return
      const told = phase(time, ANSWER, ANSWER + 0.5)
      const right = test.effect.includes(at)
      const where = `cx="${n1(X(at))}" cy="${n1(base + 7.5)}"`
      out += fade(
        drop,
        `<circle ${where} r="3" fill="${told > 0 ? COLOR.bg : COLOR.ink}" stroke="${told > 0 && !right ? COLOR.soft : COLOR.ink}" stroke-width="1.1"/>` +
          (right ? fade(told, `<circle ${where} r="3.6" fill="${COLOR.pink}"/>`) : '')
      )
    })
    const n = test.found[m]
    out += fade(
      phase(time, ANSWER + 0.5, ANSWER + 1),
      label(X(LENGTH) - 5, y, { en: `${n} of ${PICKS} found`, ko: `${PICKS}개 중 ${n}개 찾음` }, { anchor: 'end', color: COLOR.pink, extra: 'style="font-weight:600"' })
    )
    return fade(seen, out)
  }

  /** The bars of the teacher as an outline over those of the student. */
  function lesson(time: number): string {
    const x = X(LENGTH) - 14
    const y = LANE.first + LANE.step + LANE.base
    const goal = lessons[1][LAST].map((v, at) => `${at ? 'L' : 'M'}${X(at) - 5} ${n1(y + LANE.step - v * LANE.h)}h${STEP}`).join('')
    return fade(
      phase(time, LEARN[2], LEARN[2] + 0.4) * (1 - phase(time, NEW - 0.4, NEW)),
      line(goal, COLOR.pink, 1.2) +
      line(arrow([x, y + 6], [x, y + 24], 6), COLOR.pink, 2) + label(x - 9, y + 20, { en: 'teaches', ko: '가르침' }, { anchor: 'end', color: COLOR.pink })
    )
  }

  function legend(time: number): string {
    const y = 292
    const told = phaseOut(time, ANSWER, ANSWER + 0.5)
    const key = (x: number, look: string, text: Bilingual) => `<circle cx="${x}" cy="${y - 4}" r="3.2" ${look}/>` + label(x + 9, y, text, { role: 'meta' })
    return (
      fade(phaseOut(time, LEARN[0], LEARN[0] + 0.5), label(LEFT - 5, y, { en: 'Tall bar: seen as a working part', ko: '높은 막대: AI가 기능 부위로 본 글자' }, { role: 'meta' })) +
      fade(phaseOut(time, PICK, PICK + 0.4) * (1 - phaseOut(time, ANSWER - 0.4, ANSWER)), key(346, `fill="${COLOR.ink}"`, { en: 'AI pick', ko: 'AI의 선택' })) +
      fade(told, key(346, `fill="${COLOR.pink}"`, { en: 'Right', ko: '맞음' }) + key(406, `fill="none" stroke="${COLOR.soft}" stroke-width="1.1"`, { en: 'Wrong', ko: '틀림' }))
    )
  }

  return {
    seconds: END,
    draw(time) {
      const old = 1 - phaseInOut(time, NEW, NEW + 0.55)
      const fresh = phaseInOut(time, NEW + 0.3, NEW + 0.9)
      const told = phaseOut(time, ANSWER, ANSWER + 0.5)
      return (
        `<g transform="translate(0 ${n1(88 * (1 - phaseInOut(time, LEARN[0] - 1, LEARN[0] - 0.3)))})">` +
        fade(old, strand(shown, time, time * 26, phaseOut(time, MARKS, MARKS + 0.8)) + label(LEFT - 5, 17, { en: 'DNA letters', ko: 'DNA 글자' }, { role: 'meta' })) +
        '</g>' +
        fade(fresh, strand(test.piece, time, LENGTH, 1)) +
        fade(fresh, label(LEFT - 5, 17, { en: 'New DNA, changed letters boxed', ko: '새로운 DNA, 네모는 바뀐 글자' }, { role: 'meta' })) +
        fade(told, area(box(346, 7.5, 10, 11), COLOR.pink) + label(361, 17, { en: 'Has an effect', ko: '영향이 있는 변화' }, { color: COLOR.pink, role: 'meta' })) +
        range(3).map((m) => lane(m, time)).join('') +
        lesson(time) +
        legend(time)
      )
    },
    caption(time) {
      if (time < MARKS) return { en: 'DNA: four letters in a row, without spaces or punctuation', ko: '띄어쓰기도 문장 부호도 없이 이어지는 DNA의 네 글자' }
      if (time < LEARN[0] - 0.4) return { en: 'Annotation: known working parts marked on each letter', ko: '글자마다 붙인 기능 표시(주석): 이미 알려진 기능 부위' }
      if (time < LEARN[1] - 0.4) return { en: 'An AI trained on letters alone: working parts hard to see', ko: '글자만 학습한 AI: 잘 드러나지 않는 기능 부위' }
      if (time < LEARN[2] - 0.4) return { en: 'An AI trained with the annotation: working parts stand out', ko: '기능 표시도 함께 학습한 AI: 뚜렷하게 드러나는 기능 부위' }
      if (time < NEW) return { en: 'A student AI that sees only letters, learning from the teacher', ko: '글자만 보면서 선생님 AI를 따라 배우는 학생 AI' }
      if (time < PICK) return { en: 'New DNA with 14 changed letters, only half with an effect', ko: '글자 14개가 바뀐 새로운 DNA, 그중 절반만 영향이 있는 변화' }
      if (time < ANSWER) return { en: 'Seven changes picked by each AI as likely to have an effect', ko: 'AI마다 영향이 있을 것으로 고른 변화 7개' }
      return { en: 'More found by the student than by the AI trained on letters alone', ko: '글자만 학습한 AI보다 영향이 있는 변화를 더 많이 찾은 학생 AI' }
    },
  }
}
