/**
 * Autism candidate genes from an AI virtual cell, after NOCAP-AI (Koh et al., 2026, bioRxiv).
 *
 * The picture is a C++ program (public/sims/nocap.wasm). This file writes the text on top of it, so the
 * times below are the times of that program.
 *
 * 1. Brain organoids of 40 published studies, about 3.6 million cells. One is cut open: progenitor cells
 *    line the hollow spaces, nerve cells lie outside.
 * 2. One gene is altered and the activity of the other genes changes. The model learns from the measured
 *    changes (68 altered genes) and its prediction comes closer.
 * 3. One ball for each of the 19,424 genes. Genes with similar predicted responses gather in 12 groups. The
 *    sizes of C9 (924) and C10 (662) are those of the paper; the other sizes are simulated.
 * 4. Known autism genes are most frequent in C9 and C10. Their places are simulated.
 * 5. New truncating changes in autistic people relative to siblings, in the genes least tolerant of loss:
 *    4.61 times in C9 and 8.15 times in C10.
 * 6. 343 candidate genes, 146 of them in C9 and 21 in C10. They are to be tested next.
 */
import { COLOR, clamp, type Scene } from './core'
import { act } from './text'

const WAVE = 7.6
const MAP = 16.4
const KNOWN = 25.2
const FAMILY = 31
const LIST = 37.6
const END = 45

const HEAD = { role: 'head', color: COLOR.ink } as const
const META = { role: 'meta' } as const
const INK = { color: COLOR.ink } as const
const PINK = { color: COLOR.pink } as const
const MIDDLE = { anchor: 'middle' } as const
const RIGHT = { anchor: 'end' } as const

export function create(): Scene {
  function organoids(t: number): string {
    const say = act(t, 0, WAVE)
    return (
      say(0, 14, 24, { en: 'Brain organoids from 40 studies', ko: '연구 40편의 뇌 오가노이드' }, HEAD) +
      say(0, 14, 40, { en: 'about 3.6 million cells', ko: '세포 약 360만 개' }, META) +
      say(5.6, 14, 150, { en: 'progenitor cells', ko: '전구세포' }, PINK) +
      say(5.6, 14, 166, { en: 'line the hollow spaces', ko: '빈 공간을 둘러싼 층' }, META) +
      say(4.6, 14, 206, { en: 'nerve cells', ko: '신경세포' }, INK) +
      say(4.6, 14, 222, { en: 'lie outside', ko: '바깥쪽' }, META)
    )
  }

  function wave(t: number, at: ArrayLike<number>): string {
    const say = act(t, WAVE, MAP)
    const round = Math.min(3, (at[8] ?? 0) + 1)
    return (
      say(0.1, 14, 24, { en: 'Altering one gene changes many others', ko: '유전자 하나를 바꾸면 달라지는 다른 유전자들' }, HEAD) +
      say(0.1, 14, 40, { en: 'one bar: the activity of one gene', ko: '막대 하나가 유전자 하나의 활동' }, META) +
      say(1.0, at[4], at[5], { en: 'altered gene', ko: '바꾼 유전자' }, { ...META, ...PINK, ...MIDDLE }) +
      say(0.3, at[0], at[1] + 22, { en: 'measured', ko: '측정값' }, { ...INK, ...MIDDLE }) +
      say(0.3, at[0], at[1] + 38, { en: '68 genes altered in organoids', ko: '오가노이드에서 바꾼 유전자 68개' }, { ...META, ...MIDDLE }) +
      say(0.3, at[2], at[3] + 14, { en: 'predicted by the model', ko: '모델의 예측' }, { ...PINK, ...MIDDLE }) +
      say(0.3, at[2], at[3] + 30, { en: `training round ${round}`, ko: `학습 ${round}회` }, { ...META, ...MIDDLE })
    )
  }

  function map(t: number, at: ArrayLike<number>): string {
    const say = act(t, MAP, KNOWN)
    const done = Math.round(19424 * clamp((t - MAP - 0.6) / 2.8)).toLocaleString('en-US')
    return (
      say(0.1, 14, 24, { en: 'One ball for each of 19,424 genes', ko: '유전자 19,424개, 공 하나가 유전자 하나' }, HEAD) +
      say(0.1, 14, 40, { en: `response predicted: ${done}`, ko: `반응을 예측한 유전자: ${done}개` }, META, 4.4) +
      say(4.6, 14, 40, { en: 'similar responses gather in 12 groups', ko: '반응이 비슷한 유전자끼리 모인 그룹 12개' }, META) +
      say(7.4, at[0], at[1] + 8, { en: 'C9', ko: 'C9' }, { ...INK, ...MIDDLE }) +
      say(7.4, at[2], at[3] + 8, { en: 'C10', ko: 'C10' }, { ...INK, ...MIDDLE })
    )
  }

  function known(t: number, at: ArrayLike<number>): string {
    const say = act(t, KNOWN, FAMILY)
    return (
      say(0.1, 14, 24, { en: 'Where the known autism genes fall', ko: '알려진 자폐 유전자가 모인 곳' }, HEAD) +
      say(0.3, 14, 40, { en: 'pin: a known autism gene (simulated)', ko: '핀 하나가 알려진 자폐 유전자 (모의 값)' }, { ...META, ...PINK }) +
      say(3.2, at[0], at[1] + 10, { en: 'C9: 924 genes', ko: 'C9: 유전자 924개' }, { ...INK, ...MIDDLE }) +
      say(3.2, at[0], at[1] + 26, { en: 'signals at synapses', ko: '시냅스 신호 전달' }, { ...META, ...MIDDLE }) +
      say(3.2, at[2], at[3] + 10, { en: 'C10: 662 genes', ko: 'C10: 유전자 662개' }, { ...INK, ...MIDDLE }) +
      say(3.2, at[2], at[3] + 26, { en: 'progenitors, ubiquitin', ko: '전구세포, 유비퀴틴' }, { ...META, ...MIDDLE })
    )
  }

  function family(t: number, at: ArrayLike<number>): string {
    const say = act(t, FAMILY, LIST)
    const group = (k: number, name: string) => {
      const a = 30 + 6 * k
      const times = (at[a + 4] ?? 1).toFixed(2)
      return (
        say(1.2 + 0.5 * k, at[a + 2], at[a + 3] - 4, { en: `${times} times`, ko: `${times}배` }, { ...PINK, ...MIDDLE }) +
        say(0.1, at[2 * k], at[2 * k + 1] + 10, { en: name, ko: name }, { ...INK, ...MIDDLE }) +
        say(0.9, at[2 * k], at[2 * k + 1] + 26, { en: 'siblings, autistic', ko: '형제자매, 자폐인' }, { ...META, ...MIDDLE })
      )
    }
    return (
      say(0.1, 14, 24, { en: 'New gene-breaking changes in families', ko: '가족에게서 찾은 새 절단 변이' }, HEAD) +
      say(0.1, 14, 40, { en: '27,852 autistic people, 11,666 siblings', ko: '자폐인 27,852명, 형제자매 11,666명' }, META) +
      group(0, 'C9') +
      group(1, 'C10') +
      say(2.6, 240, 288, { en: 'in genes least tolerant of loss', ko: '손상에 가장 취약한 유전자에서 비교' }, { ...META, ...MIDDLE })
    )
  }

  function list(t: number, at: ArrayLike<number>): string {
    const say = act(t, LIST, Infinity)
    return (
      say(0.1, 14, 24, { en: '343 candidate genes to test next', ko: '다음에 실험할 후보 유전자 343개' }, HEAD) +
      say(0.6, 14, 40, { en: 'their responses resemble those of known autism genes', ko: '알려진 자폐 유전자와 예측 반응이 비슷한 유전자' }, META) +
      say(2.6, at[20], at[21] - 2, { en: 'NBEA', ko: 'NBEA' }, { ...PINK, ...MIDDLE }) +
      say(2.6, at[22], at[23] - 2, { en: 'KLHDC10', ko: 'KLHDC10' }, { ...PINK, ...MIDDLE }) +
      say(3.0, at[0], at[1] + 8, { en: 'C9: 146', ko: 'C9: 146개' }, { ...INK, ...MIDDLE }) +
      say(3.0, at[2], at[3] + 8, { en: 'C10: 21', ko: 'C10: 21개' }, { ...INK, ...MIDDLE })
    )
  }

  return {
    seconds: END,
    draw(time, _includeDefs, at = []) {
      const t = Math.min(time, END)
      if (t < WAVE) return organoids(t)
      if (t < MAP) return wave(t, at)
      if (t < KNOWN) return map(t, at)
      if (t < FAMILY) return known(t, at)
      return t < LIST ? family(t, at) : list(t, at)
    },
    caption(time) {
      if (time < WAVE) return { en: 'Small clusters of human brain cells, grown from stem cells', ko: '사람의 줄기세포를 길러 만든 작은 뇌세포 덩어리' }
      if (time < MAP) return { en: 'An AI model learns the changes measured in organoid cells', ko: '오가노이드 세포에서 측정한 변화를 배우는 AI 모델' }
      if (time < MAP + 4.4) return { en: 'It then predicts what happens when each gene is altered', ko: '유전자를 하나씩 바꾸었을 때의 반응 예측' }
      if (time < KNOWN) return { en: 'Genes with similar predicted responses move together', ko: '예측한 반응이 비슷한 유전자끼리 모이는 과정' }
      if (time < FAMILY) return { en: 'Known autism genes are most frequent in two groups', ko: '알려진 자폐 유전자의 비율이 가장 높은 두 그룹' }
      if (time < LIST) return { en: 'In both groups, autistic people carry more of these changes', ko: '두 그룹 모두 자폐인에게 더 많은 새 변이' }
      return { en: 'Experiments must test each one; not for diagnosis', ko: '하나씩 실험으로 확인할 목록, 진단에는 쓸 수 없음' }
    },
  }
}
