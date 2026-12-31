/**
 * Teaching an AI to read DNA with known annotations, after annDNA (Sim et al., 2026).
 *
 * The picture is a C++ program (public/sims/anndna.wasm). This file writes the text on top of it, so the
 * times below are the times of that program.
 *
 * 1. DNA runs on without spaces. Annotations mark parts that experiments have found: an enhancer, a
 *    promoter and exons.
 * 2. The teacher (12 layers) reads letters and annotations. The student (4 layers, one third of the
 *    parameters) reads letters alone and learns to match the teacher.
 * 3. 100 pairs of one change with an effect and one without. Mean of four tests: 64 right for the model
 *    trained on letters alone, 72 for the student, 74 for the teacher. Guessing gives 50.
 * 4. The four tests (Table 2): letters alone, student, teacher and GROVER, an earlier model that reads
 *    only letters and is about the size of the teacher.
 */
import { COLOR, type Bilingual, type Scene } from './core'
import { act } from './text'

const TEACH = 9
const PAIRS = 20.6
const TESTS = 29.4
const END = 38

const HEAD = { role: 'head', color: COLOR.ink } as const
const META = { role: 'meta' } as const
const INK = { color: COLOR.ink } as const
const PINK = { color: COLOR.pink } as const
const MIDDLE = { anchor: 'middle' } as const
const RIGHT = { anchor: 'end' } as const

const PARTS: Bilingual[] = [
  { en: 'enhancer', ko: '인핸서' },
  { en: 'promoter', ko: '프로모터' },
  { en: 'exon', ko: '엑손' },
  { en: 'exon', ko: '엑손' },
]
const MODELS: Array<{ name: Bilingual; right: number }> = [
  { name: { en: 'letters alone', ko: '글자만 배운 AI' }, right: 64 },
  { name: { en: 'student', ko: '학생 AI' }, right: 72 },
  { name: { en: 'teacher', ko: '선생님 AI' }, right: 74 },
]
const TASKS: Array<{ name: Bilingual; student: number }> = [
  { name: { en: 'disease cause', ko: '질환의 원인' }, student: 76 },
  { name: { en: 'gene activity', ko: '유전자 활동' }, student: 78 },
  { name: { en: 'one-gene disease', ko: '단일 유전자 질환' }, student: 81 },
  { name: { en: 'complex traits', ko: '복합 형질' }, student: 51 },
]

export function create(): Scene {
  function dna(t: number, at: ArrayLike<number>): string {
    const say = act(t, 0, TEACH)
    return (
      say(0, 14, 24, { en: 'DNA has no spaces or punctuation', ko: '띄어쓰기도 문장 부호도 없는 DNA' }, HEAD) +
      say(0, 14, 40, { en: 'four letters, about three billion in all', ko: '네 글자로 이어지는 약 30억 글자' }, META) +
      PARTS.map((name, k) => say(5.0 + 0.75 * k, at[2 * k], at[2 * k + 1], name, { ...PINK, ...MIDDLE })).join('') +
      say(5.4, at[8], at[9] + 34, { en: 'annotations: what experiments have found', ko: '주석: 실험으로 밝혀진 자리의 표시' }, { ...META, ...MIDDLE })
    )
  }

  function teach(t: number, at: ArrayLike<number>): string {
    const say = act(t, TEACH, PAIRS)
    return (
      say(0.1, 14, 24, { en: 'A teacher AI and a smaller student AI', ko: '선생님 AI와 더 작은 학생 AI' }, HEAD) +
      say(0.4, at[0], at[1] + 2, { en: 'teacher', ko: '선생님 AI' }, { ...INK, ...MIDDLE }) +
      say(0.6, at[4], at[5] + 16, { en: 'letters and annotations', ko: '글자와 주석' }, { ...META, ...PINK, ...MIDDLE }) +
      say(3.4, at[2], at[3] - 12, { en: 'student', ko: '학생 AI' }, { ...INK, ...MIDDLE }) +
      say(3.4, at[2], at[3] + 2, { en: 'one third the size', ko: '3분의 1 크기' }, { ...META, ...MIDDLE }) +
      say(3.6, at[6], at[7] + 16, { en: 'letters alone', ko: '글자만' }, { ...META, ...INK, ...MIDDLE })
    )
  }

  function pairs(t: number, at: ArrayLike<number>): string {
    const say = act(t, PAIRS, TESTS)
    return (
      say(0.1, 14, 24, { en: 'Which of two DNA changes has an effect?', ko: '두 유전변이 가운데 영향이 있는 쪽 고르기' }, HEAD) +
      say(0.1, 14, 40, { en: '100 questions, one ball each', ko: '질문 100개, 공 하나가 질문 하나' }, META) +
      say(0.9, 466, 40, { en: 'dashed line: guessing, 50 right', ko: '점선은 아무렇게나 고른 50개' }, { ...META, ...INK, ...RIGHT }) +
      MODELS.map(
        ({ name, right }, k) =>
          say(0.4, at[2 * k], at[2 * k + 1] + 16, name, { ...(k ? PINK : INK), ...MIDDLE }) +
          say(5.4 + 0.35 * k, at[6 + 2 * k], at[7 + 2 * k], { en: `${right} right`, ko: `${right}개 정답` }, { ...(k ? PINK : INK), ...MIDDLE })
      ).join('')
    )
  }

  function tests(t: number, at: ArrayLike<number>): string {
    const say = act(t, TESTS, Infinity)
    return (
      say(0.1, 14, 24, { en: 'The four tests, from 50 (guessing) up', ko: '네 가지 시험, 50(아무렇게나)에서 시작하는 기둥' }, HEAD) +
      TASKS.map(
        ({ name, student }, k) =>
          say(0.3 + 0.15 * k, at[2 * k], at[2 * k + 1] + 15, name, { ...META, ...INK, ...MIDDLE }) +
          say(2.4 + 0.12 * k, at[8 + 2 * k], at[9 + 2 * k] - 3, { en: String(student), ko: String(student) }, { ...PINK, ...MIDDLE })
      ).join('') +
      say(0.9, 14, 288, { en: 'letters alone', ko: '글자만' }, META) +
      say(1.5, 122, 288, { en: 'student', ko: '학생' }, { ...META, ...PINK }) +
      say(2.0, 196, 288, { en: 'teacher (dark pink)', ko: '선생님 (짙은 분홍)' }, { ...META, ...PINK }) +
      say(2.6, 466, 288, { en: 'GROVER, an earlier AI', ko: '먼저 나온 AI, GROVER' }, { ...META, ...RIGHT })
    )
  }

  return {
    seconds: END,
    draw(time, _includeDefs, at = []) {
      const t = Math.min(time, END)
      if (t < TEACH) return dna(t, at)
      if (t < PAIRS) return teach(t, at)
      return t < TESTS ? pairs(t, at) : tests(t, at)
    },
    caption(time) {
      if (time < 4.5) return { en: 'An AI that sees only letters must find the parts by itself', ko: '글자만 보는 AI는 어디가 무슨 일을 하는지 스스로 찾아야 함' }
      if (time < TEACH) return { en: 'Annotations mark the parts that are already known', ko: '이미 밝혀진 자리를 알려 주는 주석' }
      if (time < TEACH + 4.6) return { en: 'The teacher learns DNA together with its annotations', ko: '주석을 붙인 DNA로 배우는 선생님 AI' }
      if (time < PAIRS) return { en: 'The student learns to match what the teacher worked out', ko: '선생님 AI가 알아낸 내용을 따라 배우는 학생 AI' }
      if (time < TESTS) return { en: 'The student needs no annotations and comes close to the teacher', ko: '주석 없이도 선생님 AI에 가까워진 학생 AI' }
      if (time < TESTS + 4.6) return { en: 'The largest gain: changes classified as causes of disease', ko: '가장 많이 좋아진 시험은 질환의 원인으로 분류된 유전변이' }
      return { en: 'Complex traits stay near guessing; not for diagnosis', ko: '복합 형질은 아무렇게나 고른 것과 비슷, 진단에는 쓸 수 없음' }
    },
  }
}
