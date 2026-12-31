/**
 * Gene activity in the mouse cerebellum after fear conditioning, after Ji et al. (2026).
 *
 * The picture is a C++ program (public/sims/cerebellum.wasm). This file writes the text on top of it, so the
 * times below are the times of that program.
 *
 * 1. Day 1: a 30-second tone that ends with a 2-second foot stimulus, five times. Day 2: the tone alone in
 *    another chamber.
 * 2. A slice in 9,780 spots over three conditions, one mouse each. Fos rises only in the deep cerebellar
 *    nuclei (DCN), after learning and after recall. The heights are made up.
 * 3. Fos in the DCN of more mice (8 per group on day 1, 5 on day 2), relative to the home cage.
 * 4. One ball per changed gene: 2,106 in oligodendrocytes, 944 in inhibitory neurons, 728 in astrocytes.
 * 5. Inh-Kit 445 after learning and 330 after recall, Inh-Zfhx4 30 and 25.
 * 6. Grm5 is about 1.2 times higher in inhibitory neurons with Kit (50 dots become 60), with no clear
 *    difference in those without Kit.
 */
import { COLOR, type Bilingual, type Scene } from './core'
import { act } from './text'

const RECALL = 7.4
const MAP = 12.4
const CHECK = 21.4
const CELLS = 27.8
const KIT = 35.6
const GRM = 41.6
const END = 48

const HEAD = { role: 'head', color: COLOR.ink } as const
const META = { role: 'meta' } as const
const INK = { color: COLOR.ink } as const
const PINK = { color: COLOR.pink } as const
const MIDDLE = { anchor: 'middle' } as const
const RIGHT = { anchor: 'end' } as const

const same = (text: string): Bilingual => ({ en: text, ko: text })
const SLICES: Bilingual[] = [
  { en: 'home cage', ko: '사육장' },
  { en: 'after learning', ko: '학습 뒤' },
  { en: 'after recall', ko: '회상 뒤' },
]
const GROUPS: Bilingual[] = [
  { en: 'cage', ko: '사육장' },
  { en: 'stimulus', ko: '자극만' },
  { en: 'tone', ko: '소리만' },
  { en: 'both', ko: '둘 다' },
  { en: 'cage', ko: '사육장' },
  { en: 'old box', ko: '같은 방' },
  { en: 'new box', ko: '새 방' },
  { en: 'tone', ko: '소리' },
]
const COUNTS: Array<{ name: string; genes: string }> = [
  { name: 'oligodendrocyte', genes: '2,106' },
  { name: 'inhibitory neuron', genes: '944' },
  { name: 'astrocyte', genes: '728' },
]

export function create(): Scene {
  function learn(t: number, at: ArrayLike<number>): string {
    const say = act(t, 0, RECALL)
    return (
      say(0, 14, 24, { en: 'Day 1: a tone comes before a stimulus', ko: '첫째 날: 소리 끝에 오는 발 자극' }, HEAD) +
      say(0, 14, 40, { en: '30-second tone, foot stimulus in the last 2 seconds', ko: '30초 소리, 마지막 2초에 발 자극' }, META) +
      say(1.0, at[0], at[1] - 6, { en: 'tone', ko: '소리' }, { ...INK, ...MIDDLE }) +
      say(2.1, at[2], at[3] + 14, { en: 'five times', ko: '다섯 번' }, { ...PINK, ...MIDDLE })
    )
  }

  function recall(t: number, at: ArrayLike<number>): string {
    const say = act(t, RECALL, MAP)
    return (
      say(0.1, 14, 24, { en: 'Day 2: only the tone, in another chamber', ko: '둘째 날: 다른 방에서 소리만' }, HEAD) +
      say(0.1, 14, 40, { en: 'the mouse recalls what it learned', ko: '배운 것을 떠올리는 마우스' }, META) +
      say(1.2, at[0], at[1] - 6, { en: 'tone', ko: '소리' }, { ...INK, ...MIDDLE })
    )
  }

  function map(t: number, at: ArrayLike<number>): string {
    const say = act(t, MAP, CHECK)
    return (
      say(0.1, 14, 24, { en: 'The cerebellum in 9,780 spots', ko: '9,780개 지점으로 나눈 소뇌' }, HEAD) +
      say(0.1, 14, 40, { en: 'height: activity of the gene Fos', ko: '높이는 Fos 유전자의 활동' }, META) +
      say(0.8, at[0] + 112, at[1], SLICES[0], INK) +
      [1, 2].map((w) => say(0.8 + 0.35 * w, at[2 * w], at[2 * w + 1] + 14, SLICES[w], { ...INK, ...MIDDLE })).join('') +
      say(4.4, 466, 40, { en: 'deep cerebellar nuclei (DCN)', ko: '심부소뇌핵 (DCN)' }, { ...PINK, ...RIGHT })
    )
  }

  function check(t: number, at: ArrayLike<number>): string {
    const say = act(t, CHECK, CELLS)
    return (
      say(0.1, 14, 24, { en: 'Fos in the DCN of more mice', ko: '더 많은 마우스에서 잰 DCN의 Fos' }, HEAD) +
      say(0.1, 14, 40, { en: 'compared with mice in the home cage', ko: '사육장에만 있던 마우스와 비교' }, META) +
      GROUPS.map((name, k) => say(0.9 + 0.35 * (k % 4) + (k > 3 ? 1.2 : 0), at[2 * k], at[2 * k + 1] + 12, name, { ...META, ...(k % 4 === 3 ? PINK : INK), ...MIDDLE })).join('') +
      say(0.6, at[16], at[17] + 18, { en: 'day 1: 8 mice each', ko: '첫째 날, 8마리씩' }, { ...INK, ...MIDDLE }) +
      say(1.8, at[18], at[19] + 18, { en: 'day 2: 5 mice each', ko: '둘째 날, 5마리씩' }, { ...INK, ...MIDDLE })
    )
  }

  function cells(t: number, at: ArrayLike<number>): string {
    const say = act(t, CELLS, KIT)
    return (
      say(0.1, 14, 24, { en: 'Which cells of the DCN changed most?', ko: '가장 많이 달라진 DCN의 세포' }, HEAD) +
      say(0.1, 14, 40, { en: 'one ball: one gene with changed activity', ko: '공 하나가 활동이 달라진 유전자 하나' }, META) +
      COUNTS.map(({ name, genes }, k) => {
        const look = k === 1 ? PINK : INK
        return (
          say(0.5 + 0.9 * k, at[2 * k], at[2 * k + 1] + 14, same(name), { ...META, ...look, ...MIDDLE }) +
          say(2.4 + 0.9 * k, at[2 * k], at[2 * k + 1] + 31, { en: `${genes} genes`, ko: `${genes}개` }, { ...look, ...MIDDLE })
        )
      }).join('')
    )
  }

  function kit(t: number, at: ArrayLike<number>): string {
    const say = act(t, KIT, GRM)
    return (
      say(0.1, 14, 24, { en: 'Two types of inhibitory neurons', ko: 'Inhibitory neuron의 두 종류' }, HEAD) +
      say(0.1, 14, 40, { en: 'genes changed after learning and after recall', ko: '학습 뒤와 회상 뒤에 달라진 유전자' }, META) +
      [445, 330, 30, 25].map((n, k) => say(1.7 + 0.5 * k, at[8 + 2 * k], at[9 + 2 * k], same(String(n)), { ...(k < 2 ? PINK : INK), ...MIDDLE })).join('') +
      [0, 1, 2, 3].map((k) => say(0.4 + 0.5 * k, at[2 * k], at[2 * k + 1] + 12, k % 2 ? { en: 'recall', ko: '회상' } : { en: 'learning', ko: '학습' }, { ...META, ...MIDDLE })).join('') +
      say(0.6, at[16], at[17] + 16, same('Inh-Kit'), { ...PINK, ...MIDDLE }) +
      say(1.6, at[18], at[19] + 16, same('Inh-Zfhx4'), { ...INK, ...MIDDLE })
    )
  }

  function grm(t: number, at: ArrayLike<number>): string {
    const say = act(t, GRM, Infinity)
    return (
      say(0.1, 14, 24, { en: 'Grm5 in inhibitory neurons', ko: 'Inhibitory neuron의 Grm5' }, HEAD) +
      say(0.1, 14, 40, { en: 'its protein, mGluR5, helps connections change', ko: '연결의 세기가 변하는 데 관여하는 mGluR5를 만드는 유전자' }, META) +
      say(0.5, at[0], at[1] + 6, { en: 'with Kit', ko: 'Kit이 있는 세포' }, { ...INK, ...MIDDLE }) +
      say(0.7, at[2], at[3] + 6, { en: 'without Kit', ko: 'Kit이 없는 세포' }, { ...INK, ...MIDDLE }) +
      say(3.8, at[0], at[1] + 23, { en: 'about 1.2 times higher', ko: '약 1.2배로 증가' }, { ...PINK, ...MIDDLE }) +
      say(4.4, at[2], at[3] + 23, { en: 'no clear difference', ko: '뚜렷한 차이 없음' }, MIDDLE)
    )
  }

  return {
    seconds: END,
    draw(time, _includeDefs, at = []) {
      const t = Math.min(time, END)
      if (t < RECALL) return learn(t, at)
      if (t < MAP) return recall(t, at)
      if (t < CHECK) return map(t, at)
      if (t < CELLS) return check(t, at)
      if (t < KIT) return cells(t, at)
      return t < GRM ? kit(t, at) : grm(t, at)
    },
    caption(time) {
      if (time < RECALL) return { en: 'The mouse learns that the tone and the stimulus go together', ko: '소리와 자극이 짝이라는 것을 배우는 마우스' }
      if (time < MAP) return { en: 'Gene activity is measured after learning and after recall', ko: '학습 뒤와 회상 뒤에 측정하는 유전자 활동' }
      if (time < MAP + 4) return { en: 'One mouse for each condition, one column for each spot', ko: '조건마다 마우스 한 마리, 기둥 하나가 지점 하나' }
      if (time < CHECK) return { en: 'Fos rises only in the DCN, where signals leave the cerebellum', ko: '소뇌의 신호가 나가는 DCN에서만 늘어난 Fos' }
      if (time < CELLS) return { en: 'Highest after tone and stimulus together, and after the tone', ko: '소리와 자극을 짝지었을 때, 다음 날 소리를 들었을 때 가장 많음' }
      if (time < KIT) return { en: 'Cells that make myelin changed most, then inhibitory neurons', ko: '수초를 만드는 세포가 가장 많고 다음은 inhibitory neuron' }
      if (time < GRM) return { en: 'The changes gather in neurons with an active Kit gene', ko: 'Kit 유전자가 켜진 신경세포에 몰린 변화' }
      return { en: 'It shows where genes change, not what makes the memory', ko: '유전자가 달라지는 자리일 뿐, 기억을 만든다는 증명은 아님' }
    },
  }
}
