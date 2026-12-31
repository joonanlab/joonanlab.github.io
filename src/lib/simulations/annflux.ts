/**
 * Learning how perturbed cells move, after AnnFlux (Choi et al., 2026, bioRxiv).
 *
 * The picture is a C++ program (public/sims/annflux.wasm). This file writes the text on top of it, so the
 * times below are the times of that program.
 *
 * 1. Measuring gene activity destroys the cell, so only the cells before and after are seen.
 * 2. AnnFlux learns a drift field: at every place, the direction in which a cell moves. The field starts at
 *    random and, over rounds of training, carries the first cells onto the measured ones. Another gene has
 *    another field.
 * 3. Lung cancer cells were measured at 0 h, 8 h, 1 day, 3 days and 7 days. Day 1 was left out of training
 *    and then predicted.
 * 4. A pair of genes that was not in training: CEBPE alone drifts towards the myeloid side, CNN1 alone
 *    towards the erythroid side, and the predicted pair ends in between (Fig. 4e).
 * 5. On such pairs, the spread of the predicted cells was closer to the measured spread than that of the
 *    other AI models. Positions and sizes are simulated.
 */
import { COLOR, type Scene } from './core'
import { act } from './text'

const LEARN = 7
const GENE_B = 13.4
const RIVER = 17.6
const PAIR = 27.6
const SPREAD = 36
const END = 43
/** Length of one round of training. */
const ROUND = 1.95

const HEAD = { role: 'head', color: COLOR.ink } as const
const META = { role: 'meta' } as const
const INK = { color: COLOR.ink } as const
const PINK = { color: COLOR.pink } as const
const MIDDLE = { anchor: 'middle' } as const
const RIGHT = { anchor: 'end' } as const

const TIMES = [
  { en: '0 h', ko: '0시간' },
  { en: '8 h', ko: '8시간' },
  { en: '1 day', ko: '1일' },
  { en: '3 days', ko: '3일' },
  { en: '7 days', ko: '7일' },
]

export function create(): Scene {
  function snapshots(t: number, at: ArrayLike<number>): string {
    const say = act(t, 0, LEARN)
    return (
      say(0, 14, 24, { en: 'Measuring a cell destroys it', ko: '측정하면 파괴되는 세포' }, HEAD) +
      say(0, 14, 40, { en: 'one ball is one cell', ko: '공 하나가 세포 하나' }, META) +
      say(3.9, at[0], at[1] + 12, { en: 'before', ko: '바꾸기 전' }, MIDDLE) +
      say(3.9, at[2], at[3] + 12, { en: 'after', ko: '바꾼 뒤' }, { ...INK, ...MIDDLE }) +
      say(5.8, at[4] - 10, at[5] - 14, { en: 'the path is not seen', ko: '볼 수 없는 길' }, { ...META, ...MIDDLE })
    )
  }

  function learn(t: number, at: ArrayLike<number>): string {
    const say = act(t, LEARN, RIVER)
    const round = Math.min(2, Math.floor(Math.max(0, t - LEARN - 0.4) / ROUND))
    const swap = GENE_B - LEARN
    return (
      say(0.1, 14, 24, { en: 'AnnFlux learns how cells drift', ko: '세포가 흘러가는 방향을 배우는 AnnFlux' }, HEAD) +
      say(0.1, 14, 40, { en: 'arrow: the way a cell moves at that place', ko: '화살표는 그 자리에서 세포가 움직이는 방향' }, META) +
      say(0.1, at[0], at[1] + 12, { en: 'before', ko: '바꾸기 전' }, MIDDLE) +
      say(0.1, at[2], at[3] + 12, { en: 'measured: gene A', ko: '측정값: 유전자 A' }, { ...INK, ...MIDDLE }, swap) +
      say(swap + 0.5, at[2], at[3] + 12, { en: 'measured: gene B', ko: '측정값: 유전자 B' }, { ...INK, ...MIDDLE }) +
      say(0.6, 466, 288, { en: `predicted, training round ${round + 1}`, ko: `예측, 학습 ${round + 1}회` }, { ...PINK, ...RIGHT }, swap) +
      say(swap + 0.5, 466, 288, { en: 'predicted, with the drift of gene B', ko: '유전자 B의 흐름으로 예측' }, { ...PINK, ...RIGHT })
    )
  }

  function river(t: number, at: ArrayLike<number>): string {
    const say = act(t, RIVER, PAIR)
    return (
      say(0.1, 14, 24, { en: 'Lung cancer cells over seven days', ko: '7일 동안 측정한 폐암 세포' }, HEAD) +
      say(1.4, 14, 40, { en: 'day 1 was left out of training', ko: '학습에서 뺀 1일째 측정값' }, { ...META, ...PINK }) +
      TIMES.map((name, k) => say(0.4 + 0.22 * k, at[20 + 2 * k], at[21 + 2 * k] - 4, name, { ...MIDDLE, ...(k === 2 ? PINK : {}) })).join('') +
      say(2.6, 14, 288, { en: 'predicted by AnnFlux', ko: 'AnnFlux의 예측' }, PINK) +
      say(6.8, 176, 288, { en: 'measured on day 1', ko: '1일째의 실제 측정값' }, INK)
    )
  }

  function pair(t: number, at: ArrayLike<number>): string {
    const say = act(t, PAIR, SPREAD)
    return (
      say(0.1, 14, 24, { en: 'Two genes at once', ko: '유전자 두 개를 함께 바꾸면' }, HEAD) +
      say(3.9, 14, 40, { en: 'this pair was not in training', ko: '학습에 없던 조합' }, { ...META, ...PINK }) +
      say(1.7, at[2], at[3] - 2, { en: 'CEBPE', ko: 'CEBPE' }, { ...INK, ...MIDDLE }) +
      say(1.7, at[2], at[3] + 118, { en: 'myeloid side', ko: '골수계 쪽' }, { ...META, ...MIDDLE }) +
      say(2.8, at[4], at[5] - 2, { en: 'CNN1', ko: 'CNN1' }, { ...INK, ...MIDDLE }) +
      say(2.8, at[4], at[5] + 118, { en: 'erythroid side', ko: '적혈구계 쪽' }, { ...META, ...MIDDLE }) +
      say(5.4, at[6], at[7] - 2, { en: 'CEBPE + CNN1', ko: 'CEBPE + CNN1' }, { ...PINK, ...MIDDLE }) +
      say(0.4, at[0], at[1] + 14, { en: 'before', ko: '바꾸기 전' }, MIDDLE)
    )
  }

  function spread(t: number, at: ArrayLike<number>): string {
    const say = act(t, SPREAD, Infinity)
    return (
      say(0.1, 14, 24, { en: 'How widely the cells are spread', ko: '세포들이 퍼진 정도' }, HEAD) +
      say(0.1, 14, 40, { en: 'gene pairs that were not in training', ko: '학습에 없던 유전자 조합' }, META) +
      say(1.0, at[0], at[1] + 16, { en: 'measured', ko: '실제 측정값' }, { ...INK, ...MIDDLE }) +
      say(1.9, at[2], at[3] + 16, { en: 'AnnFlux', ko: 'AnnFlux' }, { ...PINK, ...MIDDLE }) +
      say(2.8, at[4], at[5] + 16, { en: 'other AI models', ko: '다른 AI 모델' }, MIDDLE)
    )
  }

  return {
    seconds: END,
    draw(time, _includeDefs, at = []) {
      const t = Math.min(time, END)
      if (t < LEARN) return snapshots(t, at)
      if (t < RIVER) return learn(t, at)
      if (t < PAIR) return river(t, at)
      return t < SPREAD ? pair(t, at) : spread(t, at)
    },
    caption(time) {
      if (time < 3.3) return { en: 'Reading the genes of one cell breaks it open', ko: '유전자 활동을 읽는 순간 파괴되는 세포' }
      if (time < LEARN) return { en: 'We see the cells before and after, but not the way between', ko: '보이는 것은 처음과 나중의 세포, 보이지 않는 것은 그 사이의 길' }
      if (time < GENE_B) return { en: 'With each round, the predicted cells land closer', ko: '학습을 거듭할수록 측정값에 가까워지는 예측' }
      if (time < RIVER) return { en: 'Each gene or drug has a drift of its own', ko: '유전자나 약물마다 서로 다른 흐름' }
      if (time < RIVER + 6.6) return { en: 'The model carries the first cells through time', ko: '처음의 세포를 시간에 따라 흘려보내는 모델' }
      if (time < PAIR) return { en: 'The predicted cells of day 1 lie close to the measured ones', ko: '실제 측정값과 가까운 1일째의 예측' }
      if (time < PAIR + 3.9) return { en: 'Alone, the two genes push cells to opposite sides', ko: '따로 바꾸면 서로 반대쪽으로 가는 세포' }
      if (time < SPREAD) return { en: 'Together, the model predicts a place in between', ko: '함께 바꾸면 그 사이로 간다는 예측' }
      if (time < SPREAD + 4) return { en: 'The spread predicted by AnnFlux was the closest', ko: '실제와 가장 가까웠던 AnnFlux의 퍼진 정도' }
      return { en: 'Not the best on every test; experiments must confirm', ko: '모든 평가에서 1위는 아니며, 실험으로 확인할 예측' }
    },
  }
}
