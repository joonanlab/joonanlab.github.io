/**
 * The effect of new DNA changes, measured within families, after Kim et al. (2025), Genome Medicine
 * (doi:10.1186/s13073-025-01532-7).
 *
 * The picture is a C++ program (public/sims/familial.wasm). This file writes the text on top of it, so the
 * times below are the times of that program.
 *
 * 1. Two autistic people with the same symptom score (73) and parents with different scores. Example values.
 * 2. Distance from the parents' average in standard deviations: 2,598 autistic people (mean +3.3) and 1,910
 *    siblings without autism (mean -0.21), one ball for ten people. The spread is made up.
 * 3. Fifty made-up families. A score of 76 or more counts as severe. When every family is moved so that its
 *    parents sit at 50, the same level means 2.6 standard deviations above the parents.
 * 4. The 38 genes found only with the distance: 20 in SFARI Gene, 18 not listed there.
 * 5. Eleven genes whose effects differ greatly between families. The pin heights are made up.
 */
import { COLOR, type Bilingual, type Scene } from './core'
import { act } from './text'

const CROWD = 8.8
const ALIGN = 15.6
const GENES = 24.6
const VARY = 30.4
const END = 36.5

const HEAD = { role: 'head', color: COLOR.ink } as const
const META = { role: 'meta' } as const
const INK = { color: COLOR.ink } as const
const PINK = { color: COLOR.pink } as const
const MIDDLE = { anchor: 'middle' } as const
const RIGHT = { anchor: 'end' } as const

const PARENTS: Bilingual[] = [
  { en: 'parents with low scores', ko: '점수가 낮은 부모' },
  { en: 'parents with high scores', ko: '점수가 높은 부모' },
]

export function create(): Scene {
  function two(t: number, at: ArrayLike<number>): string {
    const say = act(t, 0, CROWD)
    return (
      say(0, 14, 24, { en: 'Two autistic people, the same score', ko: '점수가 같은 두 자폐인' }, HEAD) +
      say(0, 14, 40, { en: 'column height: score for autism symptoms', ko: '기둥의 높이는 자폐 증상 점수' }, META) +
      PARENTS.map((name, f) => say(2.8 + 0.2 * f, at[4 + 2 * f], at[5 + 2 * f] + 20, name, { ...INK, ...MIDDLE })).join('') +
      say(6.0, at[8] + 4, at[9], { en: 'far', ko: '큰 차이' }, PINK) +
      say(6.3, at[10] + 4, at[11], { en: 'near', ko: '작은 차이' }, PINK) +
      say(0.6, 466, 286, { en: 'example families', ko: '예로 든 가족' }, { ...META, ...RIGHT })
    )
  }

  function crowd(t: number, at: ArrayLike<number>): string {
    const say = act(t, CROWD, ALIGN)
    return (
      say(0.1, 14, 24, { en: 'How far is each person from the parents?', ko: '부모와 벌어진 차이' }, HEAD) +
      say(0.1, 14, 40, { en: 'one ball: ten people', ko: '공 하나가 열 명' }, META) +
      say(1.0, at[4], at[5] - 8, { en: "parents' average", ko: '부모의 평균' }, { ...INK, ...MIDDLE }) +
      say(1.4, 14, 270, { en: '1,910 siblings without autism', ko: '자폐가 없는 형제자매 1,910명' }, INK) +
      say(3.0, 466, 270, { en: '2,598 autistic people', ko: '자폐인 2,598명' }, { ...PINK, ...RIGHT }) +
      say(4.2, 14, 286, { en: 'average distance −0.21', ko: '차이의 평균 −0.21' }, META) +
      say(4.2, 466, 286, { en: 'average distance +3.3 standard deviations', ko: '차이의 평균 +3.3 표준편차' }, { ...META, ...RIGHT })
    )
  }

  function align(t: number): string {
    const say = act(t, ALIGN, GENES)
    return (
      say(0.1, 14, 24, { en: 'Who has severe symptoms?', ko: '증상이 심한 사람은 누구일까' }, HEAD) +
      say(0.1, 14, 40, { en: "column: parents' average, ball: autistic person", ko: '기둥은 부모의 평균, 공은 자폐인' }, META) +
      say(2.0, 14, 286, { en: 'above the net: a high score', ko: '그물 위는 점수가 높은 사람' }, PINK, 4.0) +
      say(5.6, 14, 286, { en: 'above the net: far from the parents', ko: '그물 위는 부모와 차이가 큰 사람' }, PINK) +
      say(0.6, 466, 286, { en: '50 made-up families', ko: '모의 가족 50가족' }, { ...META, ...RIGHT })
    )
  }

  function genes(t: number, at: ArrayLike<number>): string {
    const say = act(t, GENES, VARY)
    return (
      say(0.1, 14, 24, { en: '38 genes the score alone did not show', ko: '점수만으로는 나오지 않던 유전자 38개' }, HEAD) +
      say(0.1, 14, 40, { en: 'one ball: one gene', ko: '공 하나가 유전자 하나' }, META) +
      say(2.6, at[0], at[1] + 18, { en: '20 in SFARI Gene, a list of autism genes', ko: '자폐 유전자 목록 SFARI Gene에 있던 20개' }, { ...INK, ...MIDDLE }) +
      say(3.4, at[2], at[3] + 18, { en: '18 not on the list', ko: '목록에 없던 18개' }, { ...PINK, ...MIDDLE })
    )
  }

  function vary(t: number, at: ArrayLike<number>): string {
    const say = act(t, VARY, Infinity)
    return (
      say(0.1, 14, 24, { en: '11 genes with different effects by family', ko: '가족마다 영향이 크게 다른 유전자 11개' }, HEAD) +
      say(0.1, 14, 40, { en: 'one bar: one gene, one pin: one family', ko: '막대 하나가 유전자, 핀 하나가 가족' }, META) +
      say(2.4, at[2], at[3] + 18, { en: 'in some, the place of the change seems to matter', ko: '일부는 변이가 생긴 자리에 따라 다른 것으로 보임' }, PINK) +
      say(0.6, 466, 286, { en: 'pin heights are made up', ko: '핀의 높이는 모의 값' }, { ...META, ...RIGHT })
    )
  }

  return {
    seconds: END,
    draw(time, _includeDefs, at = []) {
      const t = Math.min(time, END)
      if (t < CROWD) return two(t, at)
      if (t < ALIGN) return crowd(t, at)
      if (t < GENES) return align(t)
      return t < VARY ? genes(t, at) : vary(t, at)
    },
    caption(time) {
      if (time < 4.4) return { en: 'Scores differ from family to family', ko: '가족마다 다른 점수' }
      if (time < CROWD) return { en: 'The same score, but not the same distance from the parents', ko: '점수는 같아도 부모와의 차이는 다른 두 사람' }
      if (time < ALIGN) return { en: 'Autistic people score well above their parents', ko: '부모의 평균보다 훨씬 높은 자폐인의 점수' }
      if (time < ALIGN + 4) return { en: 'First, severe means a high score', ko: '먼저 점수로 정한 심한 증상' }
      if (time < GENES) return { en: 'Line up the parents, and different people cross the net', ko: '부모의 평균을 나란히 맞추면 달라지는 사람들' }
      if (time < VARY) return { en: 'The role of the 18 genes in autism needs further study', ko: '자폐에서 하는 역할은 더 연구해야 할 18개' }
      return { en: 'Families without every score may hide more genes', ko: '점수가 빠진 가족이 많아 놓친 유전자가 있을 수 있음' }
    },
  }
}
