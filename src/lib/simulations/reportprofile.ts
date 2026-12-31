/**
 * A two-layer fingerprint of clinical reports, after Ryu et al. (2026).
 *
 * The picture is a C++ program (public/sims/reportprofile.wasm). This file writes the text on top of it, so
 * the times below are the times of that program.
 *
 * 1. 309 reports from one hospital, 248 of them (pink) about autistic people.
 * 2. A language model judges each important sentence five times; three equal answers are needed. A report
 *    becomes its shares of 18 domains.
 * 3. The 248 reports gather in four modes of 70, 23, 97 and 58 (Table 1). 51 of them (20.6%, pink) lie closer
 *    to another mode.
 * 4. The mode explains 25 of 100 parts of the differences (24.7%).
 * 5. The fingerprint: an inner ring with the probability of each mode (0.95 for the example in the paper) and
 *    18 outer bars with the difference from reports of the same mode.
 * 6. Almost all of the fourth mode are psychological assessment reports. Without the effect of the report
 *    type the modes do not come out consistently, while the differences between individuals remain.
 */
import { COLOR, type Bilingual, type Scene } from './core'
import { act } from './text'

const VOTE = 7
const MAP = 16.4
const SHARE = 27
const PRINT = 32.6
const TYPE = 41.6
const END = 50

const HEAD = { role: 'head', color: COLOR.ink } as const
const META = { role: 'meta' } as const
const INK = { color: COLOR.ink } as const
const PINK = { color: COLOR.pink } as const
const MIDDLE = { anchor: 'middle' } as const
const RIGHT = { anchor: 'end' } as const

const REPORTS = [70, 23, 97, 58]
const SHIFT = [0, 34, -56, 0]

export function create(): Scene {
  function library(t: number): string {
    const say = act(t, 0, VOTE)
    return (
      say(0, 14, 24, { en: '309 clinical reports', ko: '임상 보고서 309건' }, HEAD) +
      say(0, 14, 40, { en: 'one hospital, names and details removed', ko: '한 병원, 개인을 알아볼 정보는 삭제' }, META) +
      say(1.8, 14, 286, { en: '248 about autistic people', ko: '자폐인의 보고서 248건' }, PINK) +
      say(2.3, 466, 286, { en: '61 others', ko: '다른 보고서 61건' }, { ...INK, ...RIGHT })
    )
  }

  function vote(t: number, at: ArrayLike<number>): string {
    const say = act(t, VOTE, MAP)
    return (
      say(0.1, 14, 24, { en: 'Each sentence is judged five times', ko: '문장마다 다섯 번 판정' }, HEAD) +
      say(0.1, 14, 40, { en: 'by a language model run inside the lab', ko: '연구실 컴퓨터에서 돌린 언어모델' }, META) +
      say(1.6, at[0], at[1] + 14, { en: 'important sentences', ko: '중요한 문장' }, { ...PINK, ...MIDDLE }) +
      say(0.9, at[2], at[3] + 16, { en: '18 domains', ko: '18개 영역' }, { ...INK, ...MIDDLE }) +
      say(4.7, at[6] + 30, at[7] - 6, { en: '4 of 5 agree: kept', ko: '5번 중 4번 일치: 채택' }, { ...INK }, 6.2) +
      say(7.6, 466, 40, { en: 'share of each domain in one report', ko: '보고서 한 건에서 각 영역의 비율' }, { ...META, ...INK, ...RIGHT })
    )
  }

  const modeName = (m: number): Bilingual => ({ en: `mode ${m + 1}: ${REPORTS[m]}`, ko: `모드 ${m + 1}: ${REPORTS[m]}건` })

  function map(t: number, at: ArrayLike<number>): string {
    const say = act(t, MAP, SHARE)
    return (
      say(0.1, 14, 24, { en: '248 reports of autistic people', ko: '자폐인의 보고서 248건' }, HEAD) +
      say(0.1, 14, 40, { en: 'similar shares lie close together', ko: '영역의 비율이 비슷할수록 가까운 자리' }, META) +
      REPORTS.map((_, m) => say(3.6 + 0.2 * m, at[2 * m] + SHIFT[m], at[2 * m + 1] + 4, modeName(m), { ...INK, ...(m === 1 ? {} : m === 2 ? RIGHT : MIDDLE) })).join('') +
      say(6.6, 466, 286, { en: 'about 1 in 5 is closer to another mode', ko: '다섯 건 중 한 건 정도는 다른 모드에 더 가까움' }, { ...PINK, ...RIGHT })
    )
  }

  function share(t: number): string {
    const say = act(t, SHARE, PRINT)
    return (
      say(0.1, 14, 24, { en: 'All differences between reports: 100 parts', ko: '보고서 사이의 차이를 100으로 나누면' }, HEAD) +
      say(2.6, 14, 286, { en: '25: between the modes', ko: '모드 사이의 차이 25' }, INK) +
      say(2.9, 466, 286, { en: '75: within a mode', ko: '같은 모드 안의 차이 75' }, { ...PINK, ...RIGHT })
    )
  }

  function print(t: number, at: ArrayLike<number>): string {
    const say = act(t, PRINT, TYPE)
    return (
      say(0.1, 14, 24, { en: 'A fingerprint in two layers', ko: '두 층으로 적은 지문' }, HEAD) +
      say(0.4, 14, 40, { en: 'inner ring: probability of each mode', ko: '안쪽 고리는 네 모드에 속할 확률' }, { ...META, ...INK }) +
      say(1.9, 14, 55, { en: 'outer bars: difference from the same mode', ko: '바깥 막대는 같은 모드의 다른 보고서와의 차이' }, META) +
      say(2.9, at[2], at[3] - 3, { en: 'insistence on sameness', ko: '같은 것을 고집하는 특성' }, { ...PINK, ...MIDDLE }) +
      say(5.6, at[4], at[5] + 14, { en: 'one report', ko: '보고서 하나' }, { ...INK, ...MIDDLE }) +
      say(6.0, at[12], at[13] + 14, { en: 'another in the same mode', ko: '같은 모드의 다른 보고서' }, { ...INK, ...MIDDLE }) +
      say(7.2, (at[8] + at[10]) / 2, Math.min(at[9], at[11]) - 3, { en: 'other domains', ko: '다른 영역' }, { ...PINK, ...MIDDLE })
    )
  }

  function type(t: number): string {
    const say = act(t, TYPE, Infinity)
    return (
      say(0.1, 14, 24, { en: 'The modes are not kinds of autism', ko: '모드는 자폐의 종류가 아님' }, HEAD) +
      say(1.0, 466, 286, { en: 'mode 4: almost all psychological assessments', ko: '모드 4: 거의 모두 심리평가 보고서' }, { ...PINK, ...RIGHT }, 4.9) +
      say(5.6, 14, 40, { en: 'after removing the effect of the report type', ko: '보고서 종류의 영향을 뺀 뒤' }, META) +
      say(6.6, 14, 286, { en: 'no consistent modes', ko: '일정하게 나오지 않는 모드' }, INK) +
      say(7.0, 466, 286, { en: 'individual differences remain', ko: '그대로 남은 사람마다의 차이' }, { ...INK, ...RIGHT })
    )
  }

  return {
    seconds: END,
    draw(time, _includeDefs, at = []) {
      const t = Math.min(time, END)
      if (t < VOTE) return library(t)
      if (t < MAP) return vote(t, at)
      if (t < SHARE) return map(t, at)
      if (t < PRINT) return share(t)
      return t < TYPE ? print(t, at) : type(t)
    },
    caption(time) {
      if (time < VOTE) return { en: 'Reports keep details that questionnaire scores leave out', ko: '설문 점수에 담기지 않는 자세한 관찰이 남아 있는 보고서' }
      if (time < VOTE + 5.6) return { en: 'A domain counts only when three of the five answers agree', ko: '다섯 번 중 세 번 이상 같은 답이 나온 영역만 사용' }
      if (time < MAP) return { en: 'One report becomes its shares of 18 domains', ko: '보고서 한 건을 18개 영역의 비율로 표현' }
      if (time < MAP + 6) return { en: 'They gather most densely in four places, called modes', ko: '보고서가 많이 모인 네 자리, 모드' }
      if (time < SHARE) return { en: 'The borders between the modes are blurred', ko: '모드 사이의 흐릿한 경계' }
      if (time < PRINT) return { en: 'Most of the difference lies between people in the same mode', ko: '차이의 대부분은 같은 모드 안에서 나타남' }
      if (time < TYPE) return { en: 'The report gets a description, not the name of a type', ko: '유형의 이름 대신 보고서마다 적는 특징' }
      if (time < TYPE + 4.6) return { en: 'One mode may reflect how such reports are written', ko: '보고서를 쓰는 방식이 반영되었을 수 있는 모드 하나' }
      return { en: 'A summary for research, not for diagnosis or treatment', ko: '연구를 위한 요약, 진단과 치료 결정에는 쓸 수 없음' }
    },
  }
}
