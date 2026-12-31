/**
 * Predicting liver injury by looking up similar drugs, after Hepa-RAFT (Choi and An, 2026).
 *
 * The picture is a C++ program (public/sims/heparaft.wasm). This file writes the text on top of it, so the
 * times below are the times of that program.
 *
 * 1. 165 reference drugs, one capsule each: 118 linked to liver injury (pink), 47 not linked (white).
 * 2. The model predicts from the structure of a new drug how 5,000 liver cell genes respond, one bar each.
 * 3. The first search finds 7 drugs with similar predicted responses. Their errors correct the prediction:
 *    the correlation over the 20 genes that respond most rises from 0.48 to 0.63.
 * 4. The second search averages four kinds of evidence, finds 10 drugs and lets them vote.
 * 5. Two outside sets (893 and 1,077 drugs): 71 and 64 for Hepa-RAFT, 60 and 61 for an AI that learned
 *    only the structures of the same 165 drugs. GATNN (68, 79) and DILIPredictor (74, 82) learned from
 *    more drugs and were tested on other drugs. The columns start at 50, which is guessing.
 */
import { COLOR, clamp, mix, type Bilingual, type Scene } from './core'
import { act } from './text'

const GENES = 7
const NEAR = 14.6
const FIX = 19.4
const SECOND = 25.4
const TEST = 34.4
const END = 43

const HEAD = { role: 'head', color: COLOR.ink } as const
const META = { role: 'meta' } as const
const INK = { color: COLOR.ink } as const
const PINK = { color: COLOR.pink } as const
const MIDDLE = { anchor: 'middle' } as const
const RIGHT = { anchor: 'end' } as const

const EVIDENCE: Bilingual[] = [
  { en: 'chemical structure', ko: '화학 구조' },
  { en: 'predicted response', ko: '예측한 반응' },
  { en: 'uptake and clearance', ko: '흡수와 배출' },
  { en: 'target proteins', ko: '표적 단백질' },
]
const SETS: Array<{ name: Bilingual; right: number[] }> = [
  { name: { en: '893 drugs', ko: '약물 893개' }, right: [60, 71, 68, 74] },
  { name: { en: '1,077 drugs', ko: '약물 1,077개' }, right: [61, 64, 79, 82] },
]

export function create(): Scene {
  function library(t: number): string {
    const say = act(t, 0, GENES)
    return (
      say(0, 14, 24, { en: '165 drugs with a known record', ko: '기록이 있는 기준 약물 165개' }, HEAD) +
      say(0, 14, 40, { en: 'liver cell response already measured', ko: '간세포의 반응을 이미 측정한 약물' }, META) +
      say(1.6, 14, 264, { en: '118 linked to liver injury', ko: '간 손상과 관련 있음 118개' }, PINK) +
      say(2.1, 466, 264, { en: '47 not linked', ko: '관련 없음 47개' }, { ...INK, ...RIGHT }) +
      say(4.0, 466, 40, { en: 'a new drug arrives', ko: '새 약물의 등장' }, { ...META, ...INK, ...RIGHT })
    )
  }

  function genes(t: number): string {
    const say = act(t, GENES, NEAR)
    return (
      say(0.1, 14, 24, { en: 'The predicted response of 5,000 genes', ko: '유전자 5,000개의 반응 예측' }, HEAD) +
      say(0.1, 14, 40, { en: 'one bar: one gene in liver cells', ko: '막대 하나가 간세포의 유전자 하나' }, META) +
      say(3.6, 14, 286, { en: 'more active', ko: '활동 증가' }, PINK) +
      say(3.9, 466, 286, { en: 'less active', ko: '활동 감소' }, { ...INK, ...RIGHT })
    )
  }

  function near(t: number): string {
    const say = act(t, NEAR, FIX)
    return (
      say(0.1, 14, 24, { en: 'First search: 7 similar drugs', ko: '첫 번째 검색: 비슷한 약물 7개' }, HEAD) +
      say(0.1, 14, 40, { en: 'closest in predicted response', ko: '예측한 반응이 가장 가까운 약물' }, META)
    )
  }

  function repair(t: number): string {
    const say = act(t, FIX, SECOND)
    const r = mix(0.48, 0.63, clamp((t - FIX - 2.3) / 1.4)).toFixed(2)
    return (
      say(0.1, 14, 24, { en: 'Errors on the 7 drugs correct the prediction', ko: '약물 7개의 오차로 고친 예측' }, HEAD) +
      say(0.1, 14, 40, { en: 'the 20 genes that respond most', ko: '가장 크게 반응한 유전자 20개' }, META) +
      say(0.4, 14, 264, { en: 'measured', ko: '측정값' }, INK) +
      say(1.1, 84, 264, { en: 'predicted', ko: '예측값' }, PINK) +
      say(1.7, 466, 264, { en: `correlation ${r}`, ko: `상관계수 ${r}` }, { ...PINK, ...RIGHT })
    )
  }

  function second(t: number, at: ArrayLike<number>): string {
    const say = act(t, SECOND, TEST)
    const vote = 4.8
    return (
      say(0.1, 14, 24, { en: 'Second search: 10 similar drugs', ko: '두 번째 검색: 비슷한 약물 10개' }, HEAD, vote) +
      say(0.1, 14, 40, { en: 'average of four kinds of evidence', ko: '네 가지 근거의 평균' }, META, vote) +
      EVIDENCE.map((name, k) =>
        say(0.5 + 0.4 * k, k % 2 ? 466 : 14, k < 2 ? 250 : 266, name, { ...META, ...(k === 1 ? PINK : INK), ...(k % 2 ? RIGHT : {}) }, vote)
      ).join('') +
      say(5.6, 14, 24, { en: 'The 10 drugs vote', ko: '약물 10개의 투표' }, HEAD) +
      say(5.6, 14, 40, { en: 'more similar drugs count for more', ko: '비슷할수록 더 큰 표' }, META) +
      say(7.2, at[2], at[3] + 6, { en: 'liver injury score', ko: '간 손상 점수' }, { ...PINK, ...MIDDLE })
    )
  }

  function test(t: number, at: ArrayLike<number>): string {
    const say = act(t, TEST, Infinity)
    return (
      say(0.1, 14, 24, { en: 'Drugs outside the 165', ko: '기준 약물 165개에 없는 약물로 시험' }, HEAD) +
      say(0.1, 14, 40, { en: 'how often the linked drug scores higher, from 50% (guessing)', ko: '관련 있는 약물의 점수가 더 높은 비율, 50%(아무렇게나)에서 시작' }, META) +
      SETS.map(
        ({ name, right }, k) =>
          say(0.4 + 0.2 * k, at[2 * k], at[2 * k + 1] + 16, name, { ...INK, ...MIDDLE }) +
          right
            .map((value, m) => {
              const i = 4 + (4 * k + m) * 2
              const look = m === 1 ? PINK : m === 0 ? INK : META
              return say(2.0 + 0.7 * m + 0.12 * k, at[i], at[i + 1] - 3, { en: `${value}%`, ko: `${value}%` }, { ...look, ...MIDDLE })
            })
            .join('')
      ).join('') +
      say(0.9, 14, 270, { en: 'structure only', ko: '구조만 배운 AI' }, { ...META, ...INK }) +
      say(1.6, 110, 270, { en: 'Hepa-RAFT', ko: 'Hepa-RAFT' }, { ...META, ...PINK }) +
      say(2.3, 466, 270, { en: 'two AIs with more training, other test drugs', ko: '더 많은 약물로 배운 두 AI, 시험 약물도 다름' }, { ...META, ...RIGHT })
    )
  }

  return {
    seconds: END,
    draw(time, _includeDefs, at = []) {
      const t = Math.min(time, END)
      if (t < GENES) return library(t)
      if (t < NEAR) return genes(t)
      if (t < FIX) return near(t)
      if (t < SECOND) return repair(t)
      return t < TEST ? second(t, at) : test(t, at)
    },
    caption(time) {
      if (time < 3.8) return { en: 'Each capsule is one drug whose effect on the liver is known', ko: '알약 하나가 간에 미치는 영향이 알려진 약물 하나' }
      if (time < GENES) return { en: 'Can its structure alone tell whether a new drug harms the liver?', ko: '화학 구조만으로 새 약물의 간 손상을 예측할 수 있을까' }
      if (time < NEAR) return { en: 'An AI predicts the liver cell response from the structure', ko: '화학 구조로 간세포의 반응을 예측하는 AI' }
      if (time < FIX) return { en: 'For these drugs, the size of the prediction error is known', ko: '예측이 얼마나 빗나갔는지 아는 약물들' }
      if (time < SECOND) return { en: 'After the correction, prediction and measurement agree better', ko: '보정한 뒤 측정값에 더 가까워진 예측' }
      if (time < SECOND + 4.8) return { en: 'This time structure, response, uptake and targets all count', ko: '이번에는 네 가지 근거를 함께 비교' }
      if (time < TEST) return { en: 'Votes from similar drugs become the liver injury score', ko: '비슷한 약물의 표를 모아 만든 간 손상 점수' }
      if (time < TEST + 4.6) return { en: 'Better than an AI that learned only the same structures', ko: '같은 약물의 구조만 배운 AI보다 높은 정확도' }
      return { en: 'Immune-driven injury is not covered; experiments are still needed', ko: '면역 반응 때문에 생기는 손상은 제외, 안전성은 실험으로 확인' }
    },
  }
}
