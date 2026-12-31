/**
 * Two rare variants meeting in one pathway, after Lee et al. (2026), Genome Biology
 * (doi:10.1186/s13059-026-04041-x).
 *
 * The picture is a C++ program (public/sims/genepairs.wasm). This file writes the text on top of it, so the
 * times below are the times of that program.
 *
 * 1. An example family: each parent carries one variant with a weak effect, the child inherits both, and the
 *    two genes work in the same pathway.
 * 2. European ancestry: variants in both genes of at least one pair in 6.0% of autistic people (30 of 500 in
 *    the picture) and 0.8% of people without autism (4 of 500).
 * 3. The 162 pairs: 156 in the European group, 6 in the East Asian group.
 * 4. Human eye cells: a cilium on 34.6% of untreated cells, 22.9% and 21.2% with one gene lowered, 9.0% with
 *    both lowered.
 */
import { COLOR, type Bilingual, type Scene } from './core'
import { act } from './text'

const COHORT = 10.4
const PAIRS = 17.6
const CILIA = 24.4
const END = 34

const HEAD = { role: 'head', color: COLOR.ink } as const
const META = { role: 'meta' } as const
const INK = { color: COLOR.ink } as const
const PINK = { color: COLOR.pink } as const
const MIDDLE = { anchor: 'middle' } as const
const RIGHT = { anchor: 'end' } as const

const FAMILY: Bilingual[] = [
  { en: 'mother', ko: '어머니' },
  { en: 'father', ko: '아버지' },
  { en: 'child', ko: '자녀' },
]
const DISHES: Array<{ name: Bilingual; share: string }> = [
  { name: { en: 'untreated', ko: '그대로 둔 세포' }, share: '34.6%' },
  { name: { en: 'gene A lowered', ko: '유전자 A를 낮춤' }, share: '22.9%' },
  { name: { en: 'gene B lowered', ko: '유전자 B를 낮춤' }, share: '21.2%' },
  { name: { en: 'both lowered', ko: '둘 다 낮춤' }, share: '9.0%' },
]

export function create(): Scene {
  function family(t: number, at: ArrayLike<number>): string {
    const say = act(t, 0, COHORT)
    return (
      say(0, 14, 24, { en: 'Two variants from two parents', ko: '두 부모에게서 하나씩 온 변이' }, HEAD) +
      say(0, 14, 40, { en: 'each parent carries one and is not autistic', ko: '변이를 하나씩 지녔지만 자폐가 아닌 부모' }, META) +
      FAMILY.map((name, k) => say(k === 2 ? 2.4 : 0.6 + 0.3 * k, at[2 * k], at[2 * k + 1] + 14, name, { ...INK, ...MIDDLE })).join('') +
      say(7.6, 466, 24, { en: 'two genes, one pathway', ko: '같은 경로의 두 유전자' }, { ...PINK, ...RIGHT }) +
      say(0.6, 466, 286, { en: 'example family', ko: '예로 든 가족' }, { ...META, ...RIGHT })
    )
  }

  function cohort(t: number, at: ArrayLike<number>): string {
    const say = act(t, COHORT, PAIRS)
    return (
      say(0.1, 14, 24, { en: 'Who has both variants of a pair?', ko: '한 쌍의 변이가 모두 있는 사람' }, HEAD) +
      say(0.1, 14, 40, { en: 'European ancestry, drawn as 500 people in each group', ko: '유럽계, 집단마다 500명으로 그린 그림' }, META) +
      say(0.6, at[0], at[1] + 16, { en: 'autistic people', ko: '자폐인' }, { ...INK, ...MIDDLE }) +
      say(1.0, at[2], at[3] + 16, { en: 'people without autism', ko: '자폐가 없는 사람' }, { ...INK, ...MIDDLE }) +
      say(3.6, at[0], at[1] + 34, { en: '6.0%', ko: '6.0%' }, { ...PINK, ...MIDDLE }) +
      say(3.6, at[2], at[3] + 34, { en: '0.8%', ko: '0.8%' }, { ...PINK, ...MIDDLE })
    )
  }

  function pairs(t: number): string {
    const say = act(t, PAIRS, CILIA)
    return (
      say(0.1, 14, 24, { en: '162 pairs of genes', ko: '유전자 쌍 162개' }, HEAD) +
      say(0.1, 14, 40, { en: 'one dumbbell: one pair', ko: '아령 하나가 유전자 쌍 하나' }, META) +
      say(1.4, 14, 270, { en: '156 pairs: European ancestry', ko: '유럽계에서 156쌍' }, PINK) +
      say(3.6, 14, 286, { en: '6 pairs: East Asian ancestry, a smaller group', ko: '사람 수가 더 적은 동아시아계에서 6쌍' }, INK)
    )
  }

  function cilia(t: number, at: ArrayLike<number>): string {
    const say = act(t, CILIA, Infinity)
    return (
      say(0.1, 14, 24, { en: 'One pair tested in human eye cells', ko: '사람의 눈 세포로 시험한 한 쌍' }, HEAD) +
      say(0.1, 14, 40, { en: 'pink hair: a cilium, which needs the cytoskeleton', ko: '분홍색 털은 세포골격이 있어야 생기는 섬모' }, META) +
      DISHES.map(({ name, share }, d) => {
        const side = d % 2 ? {} : RIGHT
        const [x, y] = [at[2 * d] + (d % 2 ? 6 : -6), at[2 * d + 1]]
        return (
          say(0.5 + 0.2 * d, x, y, name, { ...META, ...INK, ...side }) +
          say(2.6 + 0.9 * d, x, y + 17, { en: share, ko: share }, { ...PINK, ...side })
        )
      }).join('')
    )
  }

  return {
    seconds: END,
    draw(time, _includeDefs, at = []) {
      const t = Math.min(time, END)
      if (t < COHORT) return family(t, at)
      if (t < PAIRS) return cohort(t, at)
      return t < CILIA ? pairs(t) : cilia(t, at)
    },
    caption(time) {
      if (time < 3.4) return { en: 'One weak variant alone often leaves no visible trait', ko: '하나만으로는 특성이 드러나지 않을 때가 많은 약한 변이' }
      if (time < 7.4) return { en: 'The child inherits one variant from each parent', ko: '부모에게서 변이를 하나씩 물려받은 자녀' }
      if (time < COHORT) return { en: 'The idea: two weak effects add up in one pathway', ko: '한 경로에서 약한 영향 둘이 합쳐진다는 생각' }
      if (time < PAIRS) return { en: 'Some people without autism have both variants too', ko: '자폐가 없는 사람에게도 함께 있는 두 변이' }
      if (time < CILIA) return { en: 'Pairs seen together more often than chance in autistic people', ko: '자폐인에게서 우연보다 자주 함께 나타난 쌍' }
      if (time < CILIA + 6) return { en: 'Lowering both genes leaves the fewest cells with a cilium', ko: '두 유전자를 모두 낮출 때 가장 적은 섬모' }
      return { en: 'A link, not proof of a cause, and not a test for autism', ko: '원인의 증명이 아닌 연관이며, 진단에는 쓸 수 없음' }
    },
  }
}
