/**
 * The combined effect of DNA variants in Alzheimer's disease, after Kim et al. (2025), Nature Communications
 * (doi:10.1038/s41467-025-59949-y).
 *
 * The picture is a C++ program (public/sims/alzheimer.wasm). This file writes the text on top of it, so the
 * times below are the times of that program.
 *
 * 1. A comparison: ice cubes are variants a person is born with, the line stands for the diagnosis. One large,
 *    a few medium or many small cubes lift the water over the line.
 * 2. The 1,559 people of the study, one ball each, drawn as DNA: 655 without decline, 590 with a milder
 *    decline, 314 with dementia.
 * 3. The whole genome as a ring of 22 chromosomes. With other Korean and Japanese data, two places pass the
 *    line for the diagnosis: APOE and APCDD1. The low pins are made up and the APOE tower is shortened.
 * 4. Average amyloid in four groups. The order follows the paper, the amounts are made up.
 * 5. High amyloid in 169 of 208 people with only ε4 and in 110 of 306 people with none of these variants.
 */
import { COLOR, type Bilingual, type Scene } from './core'
import { act } from './text'

const PEOPLE = 11.4
const SCAN = 18.4
const BRAIN = 25.6
const SEATS = 34
const END = 41.5

const HEAD = { role: 'head', color: COLOR.ink } as const
const META = { role: 'meta' } as const
const INK = { color: COLOR.ink } as const
const PINK = { color: COLOR.pink } as const
const MIDDLE = { anchor: 'middle' } as const
const RIGHT = { anchor: 'end' } as const

const same = (text: string): Bilingual => ({ en: text, ko: text })
const CUPS: Bilingual[] = [
  { en: 'one large', ko: '큰 변이 하나' },
  { en: 'a few medium', ko: '중간 변이 몇 개' },
  { en: 'many small', ko: '작은 변이 여럿' },
]
const PARTS: Array<{ name: Bilingual; people: Bilingual }> = [
  { name: { en: 'no decline', ko: '저하 없음' }, people: { en: '655 people', ko: '655명' } },
  { name: { en: 'milder decline', ko: '가벼운 저하' }, people: { en: '590 people', ko: '590명' } },
  { name: { en: 'dementia', ko: '치매' }, people: { en: '314 people', ko: '314명' } },
]
const BRAINS: Bilingual[] = [
  { en: 'one other kind, no ε4', ko: 'ε4 없이 다른 종류 하나' },
  { en: 'ε4 only', ko: 'ε4만' },
  { en: 'ε4 and many small variants', ko: 'ε4와 작은 변이 여럿' },
  { en: 'ε4 and a large change', ko: 'ε4와 큰 변이' },
]

export function create(): Scene {
  function cups(t: number, at: ArrayLike<number>): string {
    const say = act(t, 0, PEOPLE)
    return (
      say(0, 14, 24, { en: 'Different variants, the same line', ko: '서로 다른 변이, 같은 선' }, HEAD) +
      say(0, 14, 40, { en: 'ice: variants, water: everything else', ko: '얼음은 타고난 변이, 물은 그 밖의 요인' }, META) +
      say(2.0, 466, 24, { en: 'above the line: diagnosis', ko: '선을 넘으면 진단' }, { ...INK, ...RIGHT }) +
      CUPS.map((name, g) => say(3.0 + 1.3 * g, at[2 * g], at[2 * g + 1] + 18, name, { ...PINK, ...MIDDLE })).join('') +
      say(0.6, 466, 286, { en: 'a comparison, not a measurement', ko: '측정값이 아닌 비유' }, { ...META, ...RIGHT })
    )
  }

  function people(t: number, at: ArrayLike<number>): string {
    const say = act(t, PEOPLE, SCAN)
    return (
      say(0.1, 14, 24, { en: 'The whole genomes of 1,559 people in Korea', ko: '한국인 1,559명의 유전체 전체' }, HEAD) +
      say(0.1, 14, 40, { en: 'one ball: one person', ko: '공 하나가 한 사람' }, META) +
      PARTS.map(({ name, people }, k) => {
        const look = k === 2 ? PINK : INK
        return (
          say(0.9 + 0.8 * k, at[2 * k], at[2 * k + 1] + 16, name, { ...look, ...MIDDLE }) +
          say(0.9 + 0.8 * k, at[2 * k], at[2 * k + 1] + 32, people, { ...META, ...look, ...MIDDLE })
        )
      }).join('')
    )
  }

  function scan(t: number, at: ArrayLike<number>): string {
    const say = act(t, SCAN, BRAIN)
    return (
      say(0.1, 14, 24, { en: 'The genome as a ring of 22 chromosomes', ko: '염색체 22개를 고리로 이은 유전체' }, HEAD) +
      say(0.1, 14, 40, { en: 'pin height: strength of the link with the disease', ko: '핀의 높이는 병과 관련된 정도' }, META) +
      say(3.8, at[2] - 8, at[3] + 8, same('APOE'), { ...INK, ...RIGHT }) +
      say(4.5, at[0] + 8, at[1] + 4, same('APCDD1'), PINK) +
      say(4.8, 14, 286, { en: 'APCDD1: not reported before', ko: '앞서 보고되지 않은 APCDD1' }, PINK) +
      say(0.6, 466, 286, { en: 'low pins made up, APOE shortened', ko: '낮은 핀은 모의 값, APOE는 줄인 높이' }, { ...META, ...RIGHT })
    )
  }

  function brains(t: number, at: ArrayLike<number>): string {
    const say = act(t, BRAIN, SEATS)
    return (
      say(0.1, 14, 24, { en: 'Amyloid on average, by the variants carried', ko: '변이의 조합에 따른 아밀로이드의 평균' }, HEAD) +
      say(0.1, 14, 40, { en: 'pink: amyloid, a protein that builds up', ko: '분홍색은 뇌에 쌓이는 단백질 아밀로이드' }, META) +
      BRAINS.map((name, k) => say(0.4 + 0.2 * k, at[2 * k], at[2 * k + 1] + 9, name, { ...META, ...(k > 1 ? PINK : INK), ...MIDDLE })).join('') +
      say(0.6, 466, 24, { en: 'amounts are made up', ko: '양은 모의 값' }, { ...META, ...RIGHT })
    )
  }

  function hall(t: number, at: ArrayLike<number>): string {
    const say = act(t, SEATS, Infinity)
    return (
      say(0.1, 14, 24, { en: 'An average does not tell about one person', ko: '평균으로는 알 수 없는 한 사람' }, HEAD) +
      say(0.1, 14, 40, { en: 'pink: a person with high amyloid', ko: '분홍색은 아밀로이드가 많은 사람' }, META) +
      say(0.6, at[0], at[1] + 30, { en: '208 people with only ε4', ko: 'ε4만 있는 208명' }, { ...INK, ...MIDDLE }) +
      say(1.0, at[2], at[3] + 30, { en: '306 people with none', ko: '변이가 하나도 없는 306명' }, { ...INK, ...MIDDLE }) +
      say(3.6, at[0], at[1] + 47, { en: '39 without high amyloid', ko: '많지 않은 사람 39명' }, MIDDLE) +
      say(4.6, at[2], at[3] + 47, { en: '110 with high amyloid', ko: '많은 사람 110명' }, { ...PINK, ...MIDDLE })
    )
  }

  return {
    seconds: END,
    draw(time, _includeDefs, at = []) {
      const t = Math.min(time, END)
      if (t < PEOPLE) return cups(t, at)
      if (t < SCAN) return people(t, at)
      if (t < BRAIN) return scan(t, at)
      return t < SEATS ? brains(t, at) : hall(t, at)
    },
    caption(time) {
      if (time < 3) return { en: 'Think of variants as ice cubes in a glass of water', ko: '물컵에 넣는 얼음에 빗댄 유전변이' }
      if (time < PEOPLE) return { en: 'People with the same disease can carry different variants', ko: '같은 병이라도 사람마다 다를 수 있는 변이의 조합' }
      if (time < SCAN) return { en: 'Everyone also had a brain scan that measures amyloid', ko: '모두가 받은 아밀로이드 뇌 영상 검사' }
      if (time < BRAIN) return { en: 'Found together with other Korean and Japanese data', ko: '다른 한국인과 일본인 자료를 합쳐 찾은 자리' }
      if (time < SEATS) return { en: 'Added to ε4, other variants go with more amyloid', ko: 'ε4에 다른 변이가 더해지면 평균적으로 더 많은 아밀로이드' }
      return { en: 'A link between variants and disease, not proof of a cause', ko: '변이와 병의 관련성이며 원인의 증명은 아님' }
    },
  }
}
