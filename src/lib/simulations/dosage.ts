/**
 * Gene dosage and cell fate in the developing human brain, after Koh, Shin et al. (2026), bioRxiv.
 *
 * The picture is a C++ program (public/sims/dosage.wasm). This file writes the text on top of it, so the
 * times below are the times of that program.
 *
 * 1. Progenitor cells roll down a landscape into the neuron valley or the glia valley, or stay in a
 *    basin on the way.
 * 2. Less or more RNA from one gene tilts the landscape. The directions are those of the model in the
 *    paper (NFIA lowered: neurons, raised: glia; DLX2 lowered: glia; HES1 lowered: fewer progenitors),
 *    and the sizes are simulated.
 * 3. One bar for each of about 14,000 genes (simulated): genes of progenitors tend to matter more when
 *    lowered, genes of mature cells when raised (dosage dominance).
 * 4. Genes that matter more when lowered push cells towards glia. These are predictions of a model.
 */
import { COLOR, clamp, mix, n1, phase, type Bilingual, type Scene } from './core'
import { act } from './text'

const AT = [0, 7.5, 13.2, 18.9, 24.6, 39]
const GENOME = 30.3
const LAST = AT[5]
const END = 46
/** Seconds from the start of a run to the end of the rolling. */
const SETTLED = 5

const HEAD = { role: 'head', color: COLOR.ink } as const
const META = { role: 'meta' } as const
const INK = { color: COLOR.ink } as const
const PINK = { color: COLOR.pink } as const
const MIDDLE = { anchor: 'middle' } as const

const LOWERED: Bilingual = { en: 'lowered', ko: '줄임' }
const RAISED: Bilingual = { en: 'raised', ko: '늘림' }
const USUAL: Bilingual = { en: 'usual', ko: '원래' }

const RUNS: Array<{ title: Bilingual; dose: Bilingual }> = [
  { title: { en: 'Where a progenitor cell goes', ko: '전구세포가 가는 길' }, dose: USUAL },
  { title: { en: 'Less RNA from NFIA', ko: 'NFIA의 발현량을 줄이면' }, dose: LOWERED },
  { title: { en: 'More RNA from NFIA', ko: 'NFIA의 발현량을 늘리면' }, dose: RAISED },
  { title: { en: 'Less RNA from DLX2', ko: 'DLX2의 발현량을 줄이면' }, dose: LOWERED },
  { title: { en: 'Less RNA from HES1', ko: 'HES1의 발현량을 줄이면' }, dose: LOWERED },
  { title: { en: 'Less RNA from genes of progenitors', ko: '전구세포에서 많이 발현되는 유전자를 줄이면' }, dose: LOWERED },
]

const BAR = { x: [396, 436], w: 22, top: 74, h: 116 }

export function create(): Scene {
  /** Share of neurons, progenitors and glia as a standing bar. */
  function bar(x: number, share: number[], grown: number, opacity: number): string {
    let y = BAR.top + BAR.h
    const colors = [COLOR.ink, COLOR.dim, COLOR.pink]
    return `<g opacity="${opacity.toFixed(2)}">${share
      .map((part, k) => {
        const h = part * BAR.h * grown
        y -= h
        return h > 0.4 ? `<rect x="${x - BAR.w / 2}" y="${n1(y)}" width="${BAR.w}" height="${n1(h)}" fill="${colors[k]}"/>` : ''
      })
      .join('')}</g>`
  }

  function landscape(t: number, at: ArrayLike<number>): string {
    const run = AT.filter((from) => t >= from).length - 1
    const from = AT[run]
    const to = run === 5 ? Infinity : run === 4 ? GENOME : AT[run + 1]
    const say = act(t, from, to)
    const { title, dose } = RUNS[run]
    const grown = clamp((t - from - (run ? 2.2 : 1.8)) / 2.4)
    const leave = to === Infinity ? 1 : 1 - phase(t, to - 0.4, to)
    const share = (k: number) => [0, 1, 2].map((j) => at[k + j] ?? 0)
    const bars = run
      ? bar(BAR.x[0], share(10), 1, leave * phase(t, from, from + 0.5)) + bar(BAR.x[1], share(13), mix(0, 1, phase(grown, 0, 1)), leave)
      : bar(BAR.x[1], share(10), phase(grown, 0, 1), leave)
    const middle = (BAR.x[0] + BAR.x[1]) / 2
    return (
      say(run ? 0.1 : 0, 14, 24, title, HEAD) +
      (run ? '' : say(0, 14, 40, { en: 'one ball is one cell', ko: '공 하나가 세포 하나' }, META)) +
      (run && run < 5 ? say(0.4, 14, 48, { en: 'RNA', ko: 'RNA' }, { ...META, ...PINK }) : '') +
      (run === 0
        ? say(0.3, at[4] + 52, at[5] + 22, { en: 'progenitor cells', ko: '전구세포' }, INK)
        : '') +
      say(run ? 0.1 : 3.6, at[0] - 50, 268, { en: 'neurons', ko: '신경세포' }, { ...INK, anchor: 'end' }) +
      say(run ? 0.1 : 3.6, at[2] + 40, 268, { en: 'glia', ko: '교세포' }, PINK) +
      bars +
      say(run ? 0.1 : 1.8, run ? middle : BAR.x[1], BAR.top - 24, { en: 'share of cells', ko: '세포의 비율' }, { ...META, ...MIDDLE }) +
      say(run ? 0.1 : 1.8, run ? middle : BAR.x[1], BAR.top - 10, { en: 'simulated', ko: '모의 값' }, { ...META, ...MIDDLE, color: COLOR.dim }) +
      (run ? say(0.1, BAR.x[0], BAR.top + BAR.h + 15, USUAL, { ...META, ...MIDDLE }) : '') +
      (run ? say(1.2, BAR.x[1], BAR.top + BAR.h + 15, dose, { ...META, ...MIDDLE, ...INK }) : '') +
      (run === 5 ? say(SETTLED, 466, 288, { en: 'model prediction', ko: '모델의 예측' }, { ...META, anchor: 'end' }) : '')
    )
  }

  function genome(t: number, at: ArrayLike<number>): string {
    const say = act(t, GENOME, LAST)
    return (
      say(0.1, 14, 24, { en: 'About 14,000 genes, one bar for each', ko: '유전자 약 1만 4천 개, 막대 하나가 유전자 하나' }, HEAD) +
      say(0.1, 14, 40, { en: 'Longer: a larger change in cell fate', ko: '길수록 세포의 운명이 크게 달라짐' }, META) +
      say(3.0, 466, at[27] - 10, { en: 'more change when raised', ko: '늘릴 때 변화가 더 큼' }, { ...INK, anchor: 'end' }) +
      say(3.0, 14, 270, { en: 'more change when lowered', ko: '줄일 때 변화가 더 큼' }, PINK) +
      say(1.6, 14, 288, { en: 'expressed in progenitors', ko: '전구세포에서 많이 발현' }, META) +
      say(1.6, 466, 288, { en: 'expressed in mature cells', ko: '성숙한 세포에서 많이 발현' }, { ...META, anchor: 'end' }) +
      say(1.6, 240, 288, { en: 'simulated values', ko: '막대의 높이는 모의 값' }, { ...META, color: COLOR.dim, ...MIDDLE })
    )
  }

  return {
    seconds: END,
    draw(time, _includeDefs, at = []) {
      const t = Math.min(time, END)
      return t >= GENOME && t < LAST ? genome(t, at) : landscape(t, at)
    },
    caption(time) {
      if (time < 4) return { en: 'Progenitor cells become neurons or glia, or stay as they are', ko: '신경세포나 교세포가 되거나 그대로 남는 전구세포' }
      if (time < AT[1]) return { en: 'A model learned these paths from 390,000 brain cells', ko: '사람 뇌세포 약 39만 개로 이 과정을 배운 AI 모델' }
      if (time < AT[2]) return { en: 'NFIA lowered: more cells become neurons', ko: 'NFIA를 줄이면 신경세포 쪽으로 가는 세포가 증가' }
      if (time < AT[3]) return { en: 'NFIA raised: the same cells move towards glia', ko: 'NFIA를 늘리면 같은 세포들이 교세포 쪽으로 이동' }
      if (time < AT[4]) return { en: 'DLX2 lowered: towards glia, the opposite of NFIA', ko: 'DLX2를 줄이면 NFIA와 반대로 교세포 쪽으로 이동' }
      if (time < GENOME) return { en: 'HES1 lowered: far fewer cells stay as progenitors', ko: 'HES1을 줄이면 크게 줄어드는 전구세포' }
      if (time < LAST) return { en: 'Dosage dominance: which direction matters more', ko: 'dosage dominance: 줄일 때와 늘릴 때 가운데 큰 쪽' }
      return { en: 'Lowering early genes favours glia; to be tested in cells', ko: '교세포 쪽으로 기우는 운명, 세포 실험으로 확인할 예측' }
    },
  }
}
