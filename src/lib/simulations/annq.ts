/**
 * Clues in cells that are hard to name, after AnnQ (Lee, Byeon et al., 2026).
 *
 * The picture is a C++ program (public/sims/annq.wasm). This file writes the text on top of it, so the times
 * below are the times of that program.
 *
 * 1. Two cells with their probabilities for three types. Both get the name SCPN and the rest is discarded.
 * 2. A landscape over the three probabilities: the height is 1 minus the normalized entropy, so clear cells sit
 *    on the peaks. Of 100 cells, 20 have no clear type with one copy of Fezf2 missing and 42 with both missing
 *    (20.4% and 41.8% in the paper).
 * 3. The score is the distance from normal cells. Among CThPN, 11% and 47% have a score above 1.
 * 4. Breast cancer cells of one patient get the name of a normal cell. The share without a clear type in the
 *    picture is made up.
 */
import { COLOR, type Bilingual, type Scene } from './core'
import { act } from './text'

const LAND = 9
const SCORE = 20
const CANCER = 28
const END = 39

const HEAD = { role: 'head', color: COLOR.ink } as const
const META = { role: 'meta' } as const
const INK = { color: COLOR.ink } as const
const PINK = { color: COLOR.pink } as const
const MIDDLE = { anchor: 'middle' } as const
const RIGHT = { anchor: 'end' } as const

const TYPES = ['SCPN', 'CThPN', 'CPN']
const same = (text: string): Bilingual => ({ en: text, ko: text })
const MICE: Bilingual[] = [
  { en: 'one copy of Fezf2 missing', ko: 'Fezf2 한 쌍 중 하나 없음' },
  { en: 'both copies missing', ko: 'Fezf2 둘 다 없음' },
]

export function create(): Scene {
  function name(t: number, at: ArrayLike<number>): string {
    const say = act(t, 0, LAND)
    return (
      say(0, 14, 24, { en: 'Which type is this cell?', ko: '이 세포는 어느 종류일까' }, HEAD) +
      say(0, 14, 40, { en: 'column: probability of each type', ko: '기둥은 각 종류일 확률' }, META) +
      [0, 1].map((w) => TYPES.map((type, k) => say(1.4 + 0.5 * w, at[(w * 3 + k) * 2], at[(w * 3 + k) * 2 + 1] + 14, same(type), { ...META, ...(k === 0 ? INK : {}), ...MIDDLE })).join('')).join('') +
      [0, 1].map((w) => say(4.2 + 0.4 * w, at[12 + 2 * w] + 38, at[13 + 2 * w] + 32, { en: 'name: SCPN', ko: '이름: SCPN' }, INK)).join('') +
      say(6.0, 466, 286, { en: 'the other probabilities are discarded', ko: '버려지는 나머지 확률' }, { ...PINK, ...RIGHT })
    )
  }

  function land(t: number, at: ArrayLike<number>): string {
    const say = act(t, LAND, SCORE)
    return (
      say(0.1, 14, 24, { en: 'A landscape of the three probabilities', ko: '세 종류의 확률로 만든 지형' }, HEAD) +
      say(0.1, 14, 40, { en: 'peak: one clear type, valley: several about as likely', ko: '봉우리는 한 종류가 분명한 자리, 골짜기는 여러 종류가 비슷한 자리' }, META) +
      [0, 1].map((w) => TYPES.map((type, k) => say(1.6, Math.min(450, Math.max(30, at[(w * 3 + k) * 2] + [0, 12, -8][k])), at[(w * 3 + k) * 2 + 1] - 4, same(type), { ...META, ...INK, ...MIDDLE })).join('')).join('') +
      [0, 1].map((w) => say(2.4, at[12 + 2 * w], 266, MICE[w], { ...INK, ...MIDDLE })).join('') +
      [20, 42].map((n, w) => say(8.0, at[12 + 2 * w], 283, { en: `${n} of 100 without a clear type`, ko: `분명하지 않은 세포 100개 중 ${n}개` }, { ...PINK, ...MIDDLE })).join('')
    )
  }

  function score(t: number, at: ArrayLike<number>): string {
    const say = act(t, SCORE, CANCER)
    return (
      say(0.1, 14, 24, { en: 'The score: how far from normal cells', ko: '점수: 정상 세포와 다른 정도' }, HEAD) +
      say(0.1, 14, 40, { en: '100 CThPN cells on each side, sphere: score of 1', ko: 'CThPN 세포 100개씩, 구의 경계는 점수 1' }, META) +
      [0, 1].map((w) => say(0.6, at[2 * w], 266, MICE[w], { ...INK, ...MIDDLE })).join('') +
      [11, 47].map((n, w) => say(4.4, at[2 * w], 283, { en: `${n} beyond the sphere`, ko: `구 밖의 세포 ${n}개` }, { ...PINK, ...MIDDLE })).join('')
    )
  }

  function cancer(t: number): string {
    const say = act(t, CANCER, Infinity)
    return (
      say(0.1, 14, 24, { en: 'Breast cancer cells from one patient', ko: '유방암 환자 한 명의 암세포' }, HEAD) +
      say(0.8, 14, 40, { en: 'all named luminal cell, a normal breast cell', ko: '모두 정상 유방 세포인 luminal cell의 이름이 붙음' }, META) +
      say(3.4, 14, 286, { en: 'cells without a clear type', ko: '종류가 분명하지 않은 세포' }, PINK) +
      say(5.6, 466, 270, { en: 'fewer normal features', ko: '줄어든 정상 세포의 특징' }, { ...INK, ...RIGHT }) +
      say(6.4, 466, 286, { en: 'movement and stress genes more active', ko: '더 활발한 이동과 스트레스 유전자' }, { ...INK, ...RIGHT })
    )
  }

  return {
    seconds: END,
    draw(time, _includeDefs, at = []) {
      const t = Math.min(time, END)
      if (t < LAND) return name(t, at)
      if (t < SCORE) return land(t, at)
      return t < CANCER ? score(t, at) : cancer(t)
    },
    caption(time) {
      if (time < 5) return { en: 'A computer compares each cell with cells of known types', ko: '이미 아는 세포와 비교해 이름을 붙이는 컴퓨터' }
      if (time < LAND) return { en: 'Two very different cells end up with the same name', ko: '확률은 전혀 다른데 이름은 같은 두 세포' }
      if (time < LAND + 4.3) return { en: 'Each ball is one brain cell of a developing mouse', ko: '공 하나가 발달 중인 생쥐 뇌의 세포 하나' }
      if (time < SCORE) return { en: 'Without the gene, more cells lose a clear type', ko: '유전자가 없으면 늘어나는 분명하지 않은 세포' }
      if (time < CANCER) return { en: 'AnnQ uses the discarded probabilities as a measurement', ko: '버려지던 확률로 세포의 변화를 재는 AnnQ' }
      if (time < CANCER + 6) return { en: 'The atlas held no cancer cells, so the name says too little', ko: '지도에 암세포가 없어서 이름만으로는 알 수 없는 변화' }
      return { en: 'A high score shows a difference; the reason needs more study', ko: '점수는 다르다는 표시, 이유는 더 연구할 문제' }
    },
  }
}
