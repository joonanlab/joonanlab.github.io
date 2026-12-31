/**
 * A USP15 variant in human brain organoids, after Park et al. (2026), Molecules and Cells.
 *
 * The picture is a C++ program (public/sims/usp15.wasm). This file writes the text on top of it, so the
 * times below are the times of that program.
 *
 * 1. USP15 removes ubiquitin tags from proteins. A protein that keeps its tags can be broken down.
 * 2. One stem cell line, edited only in USP15: no copy (WT), one copy (Het) or both copies (Hom) altered.
 *    The organoids have the areas of day 100 (5.9, 5.0 and 6.9 mm², Fig. 1B).
 * 3. The cells of day 107 (62,897 cells): progenitors 47, 29 and 57%, dividing progenitors 8, 2 and 2%
 *    (Fig. 2F).
 * 4. The order from progenitor to one type of neuron (CThPN). Medians 12.1, 19.5 and 7.69 (Fig. 3F).
 * 5. Spots along 200 µm of dendrite on day 100 (Fig. 1G): SYN1 about 52 in all three, PSD95 34, 20 and 23,
 *    both together 5, 3 and 3.
 */
import { COLOR, type Bilingual, type Scene } from './core'
import { act } from './text'

const GROW = 9
const TUBE = 17.6
const PATH = 26.4
const SYNAPSE = 36
const END = 46

const HEAD = { role: 'head', color: COLOR.ink } as const
const META = { role: 'meta' } as const
const INK = { color: COLOR.ink } as const
const PINK = { color: COLOR.pink } as const
const MIDDLE = { anchor: 'middle' } as const
const RIGHT = { anchor: 'end' } as const

const LINES: Array<{ name: string; copies: Bilingual; progenitors: number; dividing: number; median: string; psd95: number; both: number }> = [
  { name: 'WT', copies: { en: 'no variant', ko: '변이 없음' }, progenitors: 47, dividing: 8, median: '12.1', psd95: 34, both: 5 },
  { name: 'Het', copies: { en: 'variant in one copy', ko: '한 벌에 변이' }, progenitors: 29, dividing: 2, median: '19.5', psd95: 20, both: 3 },
  { name: 'Hom', copies: { en: 'variant in both', ko: '두 벌에 변이' }, progenitors: 57, dividing: 2, median: '7.7', psd95: 23, both: 3 },
]
const same = (text: string): Bilingual => ({ en: text, ko: text })

export function create(): Scene {
  function tags(t: number, at: ArrayLike<number>): string {
    const say = act(t, 0, GROW)
    return (
      say(0, 14, 24, { en: 'USP15 takes tags off proteins', ko: '단백질의 표시를 떼는 USP15' }, HEAD) +
      say(0.6, 14, 40, { en: 'tag: a small protein, ubiquitin', ko: '표시는 유비퀴틴이라는 작은 단백질' }, { ...META, ...PINK }) +
      say(2.4, at[4], at[5] - 6, { en: 'USP15', ko: 'USP15' }, { ...INK, ...MIDDLE }, 5.8) +
      say(5.8, at[0], at[1] + 18, { en: 'without tags: kept', ko: '표시가 없어진 단백질은 유지' }, { ...INK, ...MIDDLE }) +
      say(4.6, at[2], at[3] + 6, { en: 'with tags: broken down', ko: '표시가 남은 단백질은 분해' }, { ...INK, ...MIDDLE })
    )
  }

  function organoids(t: number, at: ArrayLike<number>): string {
    const say = act(t, GROW, TUBE)
    const day = Math.round(at[12] ?? 0)
    return (
      say(0.1, 14, 24, { en: 'One stem cell line, edited only in USP15', ko: 'USP15만 바꾼 한 줄기세포' }, HEAD) +
      say(2.3, 466, 24, { en: `day ${day}`, ko: `${day}일째` }, { ...PINK, ...RIGHT }) +
      LINES.map(
        ({ name, copies }, k) =>
          say(0.5, at[2 * k], at[2 * k + 1] + 14, same(name), { ...INK, ...MIDDLE }) +
          say(1.2, at[2 * k], at[2 * k + 1] + 29, copies, { ...META, ...MIDDLE })
      ).join('')
    )
  }

  function tubes(t: number, at: ArrayLike<number>): string {
    const say = act(t, TUBE, PATH)
    return (
      say(0.1, 14, 24, { en: 'What the organoids are made of', ko: '오가노이드를 이루는 세포' }, HEAD) +
      say(0.1, 14, 40, { en: '62,897 cells read on day 107', ko: '107일째에 읽은 세포 62,897개' }, META) +
      say(3.6, 466, 24, { en: 'progenitor cells', ko: '전구세포' }, { ...PINK, ...RIGHT }) +
      say(5.0, 466, 40, { en: 'bottom pairs: dividing', ko: '맨 아래 쌍은 분열하는 세포' }, { ...META, ...RIGHT }) +
      LINES.map(
        ({ name, progenitors, dividing }, k) =>
          say(0.1, at[2 * k], at[2 * k + 1] + 14, same(name), { ...INK, ...MIDDLE }) +
          say(3.9, at[6 + 2 * k], at[7 + 2 * k] + 4, same(`${progenitors}%`), PINK) +
          say(5.2, at[12 + 2 * k], at[13 + 2 * k] + 5, same(`${dividing}%`), INK)
      ).join('')
    )
  }

  function path(t: number, at: ArrayLike<number>): string {
    const say = act(t, PATH, SYNAPSE)
    return (
      say(0.1, 14, 24, { en: 'How far the cells are on the way to neurons', ko: '신경세포가 되는 길에서 세포들이 간 거리' }, HEAD) +
      say(5.2, 14, 40, { en: 'pin: the middle cell of each line', ko: '핀은 가운데 세포의 자리' }, { ...META, ...PINK }) +
      LINES.map(
        ({ name, median }, k) =>
          say(0.4, at[2 * k] - 8, at[2 * k + 1] - 4, same(name), { ...INK, ...RIGHT }) +
          say(5.5 + 0.35 * k, at[6 + 2 * k], at[7 + 2 * k] - 2, same(median), { ...INK, ...MIDDLE })
      ).join('') +
      say(0.8, at[12], at[13] + 14, { en: 'progenitors', ko: '전구세포' }, { ...META, ...PINK }) +
      say(0.8, at[14], at[15] + 26, { en: 'neurons (CThPN)', ko: '신경세포 (CThPN)' }, { ...META, ...INK, ...RIGHT })
    )
  }

  function synapses(t: number, at: ArrayLike<number>): string {
    const say = act(t, SYNAPSE, Infinity)
    return (
      say(0.1, 14, 24, { en: 'Synapses along 200 µm of a dendrite', ko: '수상돌기 200 µm에 있는 시냅스' }, HEAD) +
      say(1.6, 14, 288, { en: 'SYN1, sending side', ko: 'SYN1, 보내는 쪽' }, INK) +
      say(3.7, 160, 288, { en: 'PSD95, receiving side', ko: 'PSD95, 받는 쪽' }, PINK) +
      say(6.2, 466, 288, { en: 'ring: both meet', ko: '고리는 둘이 만난 곳' }, { ...INK, ...RIGHT }) +
      LINES.map(
        ({ name, psd95, both }, k) =>
          say(0.4 + 0.3 * k, 14, at[2 * k + 1] + 4, same(name), INK) +
          say(4.8, 466, at[7 + 2 * k] - 14, same(String(psd95)), { ...PINK, ...RIGHT }) +
          say(6.4, 466, at[7 + 2 * k] + 18, { en: `rings ${both}`, ko: `고리 ${both}` }, { ...META, ...INK, ...RIGHT })
      ).join('')
    )
  }

  return {
    seconds: END,
    draw(time, _includeDefs, at = []) {
      const t = Math.min(time, END)
      if (t < GROW) return tags(t, at)
      if (t < TUBE) return organoids(t, at)
      if (t < PATH) return tubes(t, at)
      return t < SYNAPSE ? path(t, at) : synapses(t, at)
    },
    caption(time) {
      if (time < 4.6) return { en: 'Genes that attach or remove this tag are linked to autism', ko: '자폐와 관련이 있다고 보고된 표시를 붙이거나 떼는 유전자' }
      if (time < GROW) return { en: 'A tag can mark a protein that is to be broken down', ko: '분해할 단백질을 가려내는 데에도 쓰는 표시' }
      if (time < TUBE) return { en: 'USP15 protein: less in Het, none in Hom', ko: 'Het에서 줄고 Hom에서 사라진 USP15 단백질' }
      if (time < TUBE + 4.6) return { en: 'Het organoids hold fewer progenitor cells', ko: 'Het에서 더 적은 전구세포' }
      if (time < PATH) return { en: 'Dividing progenitors are fewer in both Het and Hom', ko: 'Het와 Hom 모두에서 줄어든 분열하는 전구세포' }
      if (time < PATH + 5.5) return { en: 'Cells lined up by their RNA, from progenitor to neuron', ko: '전구세포에서 신경세포까지 RNA로 줄 세운 세포' }
      if (time < SYNAPSE) return { en: 'Het cells are further along, Hom cells less far', ko: '더 앞서간 Het의 세포, 덜 간 Hom의 세포' }
      if (time < SYNAPSE + 6) return { en: 'Fewer PSD95 spots in Het and Hom', ko: 'Het와 Hom에서 줄어든 PSD95 점' }
      return { en: 'Seen in organoids; not proof of a cause of autism', ko: '오가노이드에서 본 결과, 자폐의 원인이라는 증명은 아님' }
    },
  }
}
