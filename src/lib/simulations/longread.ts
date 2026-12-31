/**
 * New variants found with long reads, after A2Denovo (Lee et al., 2026, Genome Medicine).
 *
 * The picture is a C++ program (public/sims/longread.wasm). This file writes the text on top of it, so
 * the times below are the times of that program. Lengths and places in the first three acts are schematic.
 *
 * 1. Short reads settle on both sides of a repeat, but inside it they fit in many places.
 * 2. Long reads reach past the repeat. Joined where they overlap (assembly), they give one genome, and
 *    the places that differ from the reference are candidates.
 * 3. Each candidate is checked in the long reads of father, mother and child.
 * 4. Published counts in seven children: 520 de novo SNVs and indels with short reads and 569 with long
 *    reads (455 shared, 114 only with long reads, 83 of these in regions that are hard to read), and 30
 *    more predicted by A2Denovo.
 */
import { COLOR, line, n1, phase, type Scene } from './core'
import { act } from './text'

const LONG = 9
const FAMILY = 19
const CHECK = FAMILY + 2.3
const EACH = 1.8
const COUNT = 29.5
const END = 39.5

const HEAD = { role: 'head', color: COLOR.ink } as const
const META = { role: 'meta' } as const
const INK = { color: COLOR.ink } as const
const PINK = { color: COLOR.pink } as const
const MIDDLE = { anchor: 'middle' } as const

const SCHEMATIC = { en: 'Lengths are not to scale.', ko: '조각의 길이는 실제 비율과 다름' }

export function create(): Scene {
  /** A line under the repeated part of the genome. */
  const repeat = (time: number, at: ArrayLike<number>, from: number, to: number) => {
    const opacity = phase(time, from, from + 0.5) * (1 - phase(time, to - 0.4, to))
    return opacity > 0
      ? line(`M${n1(at[0])} 238V244H${n1(at[2])}V238`, COLOR.ink, 1.2, `opacity="${opacity.toFixed(2)}"`)
      : ''
  }

  function shorts(t: number, at: ArrayLike<number>): string {
    const say = act(t, 0, LONG)
    return (
      say(0, 14, 24, { en: 'Reading DNA in short pieces', ko: 'DNA를 짧은 조각으로 읽기' }, HEAD) +
      say(0, 14, 40, { en: 'about 150 letters each', ko: '한 조각에 약 150글자' }, META) +
      repeat(t, at, 1.4, LONG) +
      say(1.4, (at[0] + at[2]) / 2, 260, { en: 'the same sequence, again and again', ko: '같은 서열이 되풀이되는 구간' }, { ...INK, ...MIDDLE }) +
      say(5.4, 466, 60, { en: 'These pieces fit in many places', ko: '여러 곳에 들어맞는 조각' }, { ...INK, anchor: 'end' }) +
      say(5.4, 466, 76, { en: 'and cannot be placed', ko: '제자리를 정할 수 없음' }, { ...META, anchor: 'end' }) +
      say(0, 14, 288, SCHEMATIC, META)
    )
  }

  function longs(t: number, at: ArrayLike<number>): string {
    const say = act(t, LONG, FAMILY)
    return (
      say(0.1, 14, 24, { en: 'Reading DNA in long pieces', ko: 'DNA를 긴 조각으로 읽기' }, HEAD, 5) +
      say(0.1, 14, 40, { en: 'about 14,000 to 18,000 letters each', ko: '한 조각에 약 1만 4천~1만 8천 글자' }, META, 5) +
      repeat(t, at, LONG + 0.2, LONG + 5) +
      say(0.2, (at[0] + at[2]) / 2, 260, { en: 'the same sequence, again and again', ko: '같은 서열이 되풀이되는 구간' }, { ...INK, ...MIDDLE }, 5) +
      say(5.2, 14, 24, { en: 'Assembly: joining the pieces', ko: '조립: 겹치는 조각을 하나로 잇기' }, HEAD) +
      say(5.2, 14, 40, { en: "the child's own genome", ko: '자녀 자신의 유전체' }, META) +
      say(7.6, at[42], at[43] - 24, { en: 'differs from the reference', ko: '표준 유전체와 다른 자리' }, { ...INK, ...MIDDLE }) +
      say(7.6, at[42], at[43] - 9, { en: 'candidates, some of them false', ko: '잘못 찾은 것도 섞인 후보' }, { ...META, ...MIDDLE }) +
      say(0.1, 14, 288, SCHEMATIC, META)
    )
  }

  function family(t: number, at: ArrayLike<number>): string {
    const say = act(t, FAMILY, COUNT)
    const told = (k: number) => CHECK - FAMILY + k * EACH + 1.2
    const under = (k: number) => [at[40 + k * 2], at[41 + k * 2] + 21] as const
    const people = [
      { en: 'Father', ko: '아버지' },
      { en: 'Mother', ko: '어머니' },
      { en: 'Child', ko: '자녀' },
    ]
    return (
      say(0.2, 14, 24, { en: 'A2Denovo checks each candidate in the family', ko: 'A2Denovo: 후보를 가족의 조각에서 하나씩 확인' }, HEAD) +
      people.map((name, p) => say(0.8 + 0.3 * p, 12, at[21 + p * 2] + 4, name, p === 2 ? INK : {})).join('') +
      say(told(0), ...under(0), { en: 'new', ko: '새 변이' }, { ...PINK, ...MIDDLE }) +
      say(told(1), ...under(1), { en: 'new', ko: '새 변이' }, { ...PINK, ...MIDDLE }) +
      say(told(2), ...under(2), { en: 'from the mother', ko: '어머니에게서' }, MIDDLE) +
      say(told(3), at[46], at[47] + 5, { en: 'false', ko: '잘못 찾음' }, { ...META, ...MIDDLE })
    )
  }

  function count(t: number, at: ArrayLike<number>): string {
    const say = act(t, COUNT)
    return (
      say(0.2, 14, 24, { en: 'New small changes in seven children', ko: '자녀 7명에게 새로 생긴 작은 변이' }, HEAD) +
      say(0.2, 14, 40, { en: 'one bead for each', ko: '구슬 하나가 변이 하나' }, META) +
      say(1.2, at[60], at[61] + 14, { en: 'Short reads', ko: '숏리드' }, { ...INK, ...MIDDLE }) +
      say(1.8, at[60], at[61] + 29, { en: '520', ko: '520개' }, MIDDLE) +
      say(2.4, at[62], at[63] + 14, { en: 'Long reads', ko: '롱리드' }, { ...INK, ...MIDDLE }) +
      say(3.0, at[62], at[63] + 29, { en: '569, about 9% more', ko: '569개, 약 9% 더 많음' }, MIDDLE) +
      say(3.6, at[66] + 2, at[67] + 18, { en: '114 only here', ko: '롱리드에만 114개' }, PINK) +
      say(5.2, at[66] + 2, at[67] + 34, { en: '83 in regions', ko: '그중 83개는' }, PINK) +
      say(5.2, at[66] + 2, at[67] + 50, { en: 'hard to read', ko: '읽기 어려운 구간' }, PINK) +
      say(8.0, at[64] + 2, at[65] - 2, { en: 'A2Denovo:', ko: 'A2Denovo' }, INK) +
      say(8.0, at[64] + 2, at[65] + 13, { en: '30 more predicted', ko: '30개 추가 예측' }, INK)
    )
  }

  return {
    seconds: END,
    draw(time, _includeDefs, at = []) {
      if (time < LONG) return shorts(time, at)
      if (time < FAMILY) return longs(time, at)
      if (time < COUNT) return family(time, at)
      return count(Math.min(time, END), at)
    },
    caption(time) {
      if (time < 5) return { en: 'Short pieces settle where the sequence is unique', ko: '서열이 하나뿐인 곳에는 제자리를 찾는 짧은 조각' }
      if (time < LONG) return { en: 'Inside a repeat, short pieces cannot find their place', ko: '반복 구간에서는 제자리를 찾지 못하는 짧은 조각' }
      if (time < LONG + 5) return { en: 'Long pieces reach past the repeat on both sides', ko: '반복 구간을 넘어 양옆까지 닿는 긴 조각' }
      if (time < FAMILY) return { en: 'Joined into one genome, they reveal candidate changes', ko: '하나로 이은 유전체에서 드러나는 변이 후보' }
      if (time < CHECK + EACH) return { en: 'A change seen only in the child is a new one', ko: '부모에게는 없고 자녀에게만 있는 새 변이' }
      if (time < CHECK + 2 * EACH) return { en: 'New changes turn up inside the repeat as well', ko: '반복 구간 안에서도 찾아낸 새 변이' }
      if (time < COUNT) return { en: 'Inherited changes and false calls are set aside', ko: '물려받은 변이와 잘못 찾은 후보는 제외' }
      if (time < COUNT + 4.6) return { en: 'Long reads found about 9% more new small changes', ko: '새로 생긴 작은 변이를 약 9% 더 찾은 롱리드' }
      if (time < COUNT + 7.6) return { en: '73% of the extra changes were in regions hard to read', ko: '롱리드로만 찾은 변이의 73%는 읽기 어려운 구간' }
      return { en: 'None is confirmed as a cause of autism yet', ko: '자폐의 원인으로 확인한 변이는 아직 없음' }
    },
  }
}
