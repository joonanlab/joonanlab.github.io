/**
 * Rare damaging variants in sporadic ALS, after Kwon et al. (2026), Genome Medicine.
 *
 * The picture is a C++ program (public/sims/als.wasm). This file writes the text on top of it, so the
 * times below are the times of that program.
 *
 * 1. One figure is one person: 1,141 Korean patients (17 carriers of a rare damaging variant in SOD1 or
 *    TBK1) and 19,850 East Asian controls. The number of carriers among the controls follows from the
 *    published odds ratios (22.19 and 22.89).
 * 2. One column is one gene of 15,404. SOD1, TBK1 and CDK15 have the published P values, and the other
 *    genes are simulated. The sheet is the Bonferroni threshold (P = 3.25e-6).
 * 3. The 16 variants in the two genes: 5 are also in the largest European exome study, 11 are not, and
 *    5 of these 11 are not in the disease variant databases either.
 * 4. Carriers per 1,000 sporadic patients (Zou et al. 2017): C9orf72 51 and SOD1 12 in Europe, 3 and 15
 *    in Asia.
 * 5. An example patient whose variant is only in the list that includes Korean patients.
 */
import { COLOR, HALO, label, phase, type Bilingual, type LabelRole, type Scene } from './core'

const GENES = 11
const VARIANTS = 20
const EUROPE = 22.4
const NOVEL = 26.4
const MAKEUP = 30.5
const MATCH = 37.5
const END = 43

type Anchor = 'start' | 'middle' | 'end'

export function create(): Scene {
  /** Text that appears at `from` and leaves just before `to`. */
  function say(
    time: number,
    from: number,
    to: number,
    x: number,
    y: number,
    text: string | Bilingual,
    { role = 'label', color = COLOR.soft, anchor = 'start' }: { role?: LabelRole; color?: string; anchor?: Anchor } = {}
  ): string {
    const opacity = (from <= 0 ? 1 : phase(time, from, from + 0.5)) * (1 - phase(time, to - 0.35, to))
    if (opacity <= 0) return ''
    return `<g opacity="${opacity.toFixed(2)}">${label(x, y, text, { role, color, anchor, extra: HALO })}</g>`
  }
  const ink = COLOR.ink
  const pink = COLOR.pink
  const middle = 'middle' as const

  function people(t: number, at: ArrayLike<number>): string {
    const to = GENES
    return (
      say(t, 0, 3.4, 14, 24, { en: '1,141 Korean patients with sporadic ALS', ko: '한국인 산발성 ALS 환자 1,141명' }, { role: 'head', color: ink }) +
      say(t, 0, 3.4, 14, 288, { en: 'One figure is one person.', ko: '모형 하나가 한 사람' }, { role: 'meta' }) +
      say(t, 3.8, to, 14, 40, { en: 'One figure is one person.', ko: '모형 하나가 한 사람' }, { role: 'meta' }) +
      say(t, 2.0, 3.4, 14, 42, { en: '17 carry a rare damaging variant in SOD1 or TBK1', ko: '17명이 SOD1이나 TBK1에 희귀 손상 변이 보유' }, { color: pink }) +
      say(t, 3.8, to, 14, 24, { en: 'Rare damaging variants in SOD1 or TBK1', ko: 'SOD1이나 TBK1의 희귀 손상 변이' }, { role: 'head', color: ink }) +
      say(t, 6, to, at[0], at[1] + 14, { en: 'Patients', ko: '환자' }, { color: ink, anchor: middle }) +
      say(t, 6, to, at[0], at[1] + 28, { en: '1,141', ko: '1,141명' }, { role: 'meta', anchor: middle }) +
      say(t, 6, to, at[2], at[3] + 14, { en: 'East Asian controls', ko: '동아시아 대조군' }, { color: ink, anchor: middle }) +
      say(t, 6, to, at[2], at[3] + 28, { en: '19,850', ko: '19,850명' }, { role: 'meta', anchor: middle }) +
      say(t, 7.4, to, at[0], at[9] - 30, { en: 'about 15', ko: '1,000명당' }, { color: pink, anchor: middle }) +
      say(t, 7.4, to, at[0], at[9] - 15, { en: 'per 1,000', ko: '약 15명' }, { color: pink, anchor: middle }) +
      say(t, 8.0, to, at[10], at[11] - 14, { en: 'fewer than 1 per 1,000', ko: '1,000명당 1명 미만' }, { color: ink, anchor: middle })
    )
  }

  function genes(t: number, at: ArrayLike<number>): string {
    const from = GENES + 0.2
    const to = VARIANTS
    return (
      say(t, from, to, 14, 24, { en: '15,404 genes tested, one column for each', ko: '유전자 15,404개 검정, 기둥 하나가 유전자 하나' }, { role: 'head', color: ink }) +
      say(t, from, to, 14, 40, { en: 'Taller: harder to explain by chance', ko: '높을수록 우연으로 설명하기 어려운 차이' }, { role: 'meta' }) +
      say(t, GENES + 4.2, to, at[26] + 8, at[27] - 7, { en: 'Threshold', ko: '통계 기준' }, { role: 'meta', color: pink }) +
      say(t, GENES + 4.6, to, at[20], at[21] - 9, 'SOD1', { color: pink, anchor: middle }) +
      say(t, GENES + 4.6, to, at[22], at[23] - 9, 'TBK1', { color: pink, anchor: middle }) +
      say(t, GENES + 5.8, to, at[24] + 7, at[25] + 9, 'CDK15', { color: ink }) +
      say(t, from, to, 14, 288, { en: 'Unlabelled genes have simulated values.', ko: '이름을 표시하지 않은 유전자의 높이는 모의 값' }, { role: 'meta' })
    )
  }

  const COLUMN = 344

  function helices(time: number, at: ArrayLike<number>): string {
    const t = Math.min(time, END)
    const last = t >= MATCH
    const from = last ? MATCH + 0.1 : VARIANTS + 0.1
    const to = last ? END + 9 : MAKEUP
    const names = say(t, from, to, 14, at[81] - 14, 'SOD1', { color: ink }) + say(t, from, to, 14, at[83] - 14, 'TBK1', { color: ink })
    if (last) {
      return (
        names +
        say(t, from, to, 14, 24, { en: 'When a new patient arrives', ko: '새 환자가 왔을 때' }, { role: 'head', color: ink }) +
        say(t, MATCH + 0.6, to, at[84] + 13, at[85] + 4, { en: 'New patient', ko: '새 환자' }, { color: pink }) +
        say(t, MATCH + 3.2, to, COLUMN, 104, { en: 'Same variant', ko: '같은 변이' }, { color: ink }) +
        say(t, MATCH + 3.2, to, COLUMN, 121, { en: 'in Korean patients', ko: '한국인 자료에 있음' }, { role: 'meta' }) +
        say(t, MATCH + 3.2, to, COLUMN, 136, { en: 'not in European data', ko: '유럽 자료에는 없음' }, { role: 'meta' }) +
        say(t, MATCH + 4.2, to, COLUMN, 176, { en: 'Not proof of a cause', ko: '원인의 증거는 아님' }, { role: 'meta' }) +
        say(t, from, to, 14, 288, { en: 'The order and spacing of the variants are not real.', ko: '변이의 순서와 간격은 실제와 다름' }, { role: 'meta' })
      )
    }
    return (
      names +
      say(t, from, to, 14, 24, { en: '16 variants in the two genes', ko: '두 유전자에서 찾은 변이 16개' }, { role: 'head', color: ink }) +
      say(t, EUROPE, to, COLUMN, 84, { en: 'European study', ko: '유럽 연구와 비교' }, { role: 'meta' }) +
      say(t, EUROPE + 2.2, to, COLUMN, 103, { en: '5 also there', ko: '5개는 있음' }, { color: ink }) +
      say(t, EUROPE + 2.2, to, COLUMN, 121, { en: '11 not there', ko: '11개는 없음' }, { color: pink }) +
      say(t, NOVEL, to, COLUMN, 164, { en: 'Disease databases', ko: '질환 변이 DB와 비교' }, { role: 'meta' }) +
      say(t, NOVEL + 0.5, to, COLUMN, 183, { en: '5 new missense', ko: '새 missense 변이' }, { color: pink }) +
      say(t, NOVEL + 0.5, to, COLUMN, 200, { en: 'variants not there', ko: '5개는 여기에도 없음' }, { color: pink }) +
      say(t, from, to, 14, 288, { en: 'The order and spacing of the variants are not real.', ko: '변이의 순서와 간격은 실제와 다름' }, { role: 'meta' })
    )
  }

  function makeup(t: number, at: ArrayLike<number>): string {
    const from = MAKEUP + 0.2
    const to = MATCH
    const c9 = MAKEUP + 2.0
    const sod = MAKEUP + 3.2
    const people = (n: number): Bilingual => ({ en: String(n), ko: `${n}명` })
    return (
      say(t, from, to, 14, 24, { en: 'Among 1,000 patients with sporadic ALS', ko: '산발성 ALS 환자 1,000명 가운데' }, { role: 'head', color: ink }) +
      say(t, from, to, at[100], at[101] + 16, { en: 'Europe', ko: '유럽' }, { color: ink, anchor: middle }) +
      say(t, from, to, at[102], at[103] + 16, { en: 'Asia', ko: '아시아' }, { color: ink, anchor: middle }) +
      say(t, c9, to, at[104], at[105] - 20, 'C9orf72', { color: ink, anchor: middle }) +
      say(t, c9, to, at[104], at[105] - 5, people(51), { color: ink, anchor: middle }) +
      say(t, c9, to, at[108], at[109] - 20, 'C9orf72', { color: ink, anchor: middle }) +
      say(t, c9, to, at[108], at[109] - 5, people(3), { color: ink, anchor: middle }) +
      say(t, sod, to, at[106], at[107] - 20, 'SOD1', { color: pink, anchor: middle }) +
      say(t, sod, to, at[106], at[107] - 5, people(12), { color: pink, anchor: middle }) +
      say(t, sod, to, at[110], at[111] - 20, 'SOD1', { color: pink, anchor: middle }) +
      say(t, sod, to, at[110], at[111] - 5, people(15), { color: pink, anchor: middle }) +
      say(t, from, to, 14, 288, { en: 'Numbers from Zou et al. (2017)', ko: '수치 출처: Zou et al. (2017)' }, { role: 'meta' })
    )
  }

  return {
    seconds: END,
    draw(time, _includeDefs, at = []) {
      if (time < GENES) return people(time, at)
      if (time < VARIANTS) return genes(time, at)
      if (time < MAKEUP) return helices(time, at)
      if (time < MATCH) return makeup(time, at)
      return helices(time, at)
    },
    caption(time) {
      if (time < 3.4) return { en: 'Rare damaging variants in 1,141 Korean ALS patients', ko: '한국인 ALS 환자 1,141명의 희귀 손상 변이' }
      if (time < 6) return { en: 'Comparing them with 19,850 East Asian controls', ko: '동아시아 대조군 19,850명과 비교' }
      if (time < GENES) return { en: 'Carriers are far more common among patients than controls', ko: '대조군보다 환자에게 훨씬 흔한 두 유전자의 변이' }
      if (time < GENES + 3.6) return { en: 'Comparing patients and controls gene by gene', ko: '유전자마다 환자와 대조군을 비교' }
      if (time < GENES + 5.8) return { en: 'Only SOD1 and TBK1 pass the strict threshold', ko: '엄격한 통계 기준을 넘은 유전자는 SOD1과 TBK1' }
      if (time < VARIANTS) return { en: 'CDK15 comes close but stays below: a suggestive signal', ko: '기준에 조금 못 미친 CDK15, 더 확인이 필요한 신호' }
      if (time < EUROPE) return { en: '16 different variants found in SOD1 and TBK1', ko: 'SOD1과 TBK1에서 찾은 서로 다른 변이 16개' }
      if (time < NOVEL) return { en: '11 of the 16 variants were not in the European study', ko: '같은 두 유전자지만 16개 중 11개는 유럽 연구에 없는 변이' }
      if (time < MAKEUP) return { en: '5 of the 11 are new: predicted harmful, not yet tested', ko: '11개 중 5개는 새 변이, 해롭다는 예측만 있고 실험 전' }
      if (time < MATCH) return { en: 'The leading gene differs: C9orf72 in Europe, SOD1 in Asia', ko: '가장 흔한 유전자는 유럽에서 C9orf72, 아시아에서 SOD1' }
      return { en: 'Korean data give a future patient a place to start', ko: '한국인 자료가 앞으로 올 환자에게 주는 해석의 출발점' }
    },
  }
}
