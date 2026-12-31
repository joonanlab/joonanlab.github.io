/**
 * Ranking candidate cancer drugs by evidence from several sources, after IDAP (Ryu et al., 2026).
 *
 * The picture is a C++ program (public/sims/idap.wasm). This file writes the text on top of it, so the times
 * below are the times of that program.
 *
 * 1. The variants of one tumor (made up). White pins: linked to a treatment with established evidence.
 * 2. The knowledge graph: 27,610 genes, 7,957 drugs and 17,079 diseases, one ball for about 30 of them.
 * 3. Eight drugs (made up). The three scores become percentiles, are added with the weights 0.5, 0.4 and 0.1,
 *    and get extra points for OncoKB, for a second source and for a registered trial.
 * 4. 50 patients, five cancers. 26 had no drug in OncoKB; IDAP found a median of 87 candidates for them.
 * 5. CIViC: 41 patients could be compared, 28 had a recorded treatment in the list and 13 in the top 10.
 *    With other weights the top candidate changed for 33 of the 50.
 */
import { COLOR, type Bilingual, type Scene } from './core'
import { act } from './text'

const GRAPH = 7
const RANK = 16.6
const PEOPLE = 27.6
const CHECK = 33.6
const WEIGHT = 38.6
const END = 43

const HEAD = { role: 'head', color: COLOR.ink } as const
const META = { role: 'meta' } as const
const INK = { color: COLOR.ink } as const
const PINK = { color: COLOR.pink } as const
const MIDDLE = { anchor: 'middle' } as const
const RIGHT = { anchor: 'end' } as const

const LAYERS: Array<{ name: Bilingual; y: number }> = [
  { name: { en: '17,079 diseases', ko: '질환 17,079개' }, y: 76 },
  { name: { en: '7,957 drugs', ko: '약 7,957개' }, y: 160 },
  { name: { en: '27,610 genes', ko: '유전자 27,610개' }, y: 242 },
]

export function create(): Scene {
  function tumor(t: number): string {
    const say = act(t, 0, GRAPH)
    return (
      say(0, 14, 24, { en: 'The variants in one tumor', ko: '종양 하나에서 찾은 변이' }, HEAD) +
      say(0, 14, 40, { en: 'dozens to hundreds', ko: '수십 개에서 수백 개' }, META) +
      say(2.4, 14, 286, { en: 'pin: one variant', ko: '핀 하나가 변이 하나' }, PINK) +
      say(4.5, 466, 286, { en: 'linked to a proven treatment', ko: '근거가 확립된 치료와 이어진 변이' }, { ...INK, ...RIGHT })
    )
  }

  function graph(t: number): string {
    const say = act(t, GRAPH, RANK)
    return (
      say(0.1, 14, 24, { en: 'A network of genes, drugs and diseases', ko: '유전자, 약, 질환을 이은 지식 그래프' }, HEAD) +
      LAYERS.map(({ name, y }, k) => say(1.5 - 0.35 * k, 14, y, name, { ...META, ...INK })).join('') +
      say(3.5, 14, 257, { en: 'altered in the tumor', ko: '종양에서 바뀐 유전자' }, { ...META, ...PINK }) +
      say(5.2, 466, 160, { en: 'candidates', ko: '후보 약' }, { ...INK, ...RIGHT }) +
      say(6.5, 466, 76, { en: "the patient's cancer", ko: '환자의 암' }, { ...PINK, ...RIGHT })
    )
  }

  function rank(t: number, at: ArrayLike<number>): string {
    const say = act(t, RANK, PEOPLE)
    return (
      say(0.1, 14, 24, { en: 'Scores on three different scales', ko: '단위가 서로 다른 세 점수' }, HEAD, 2.8) +
      say(3.0, 14, 24, { en: 'Turned into percentiles', ko: '백분위로 바꾼 점수' }, HEAD, 5.0) +
      say(5.2, 14, 24, { en: 'Added with set weights', ko: '정해 둔 비중에 따라 더한 점수' }, HEAD, 8.0) +
      say(8.2, 14, 24, { en: 'A ranked list of candidate drugs', ko: '순위가 매겨진 후보 약' }, HEAD) +
      say(0.1, 14, 40, { en: 'eight drugs, made-up scores', ko: '약 8개, 점수는 모의 값' }, META) +
      say(0.6, 14, 270, { en: 'graph', ko: '지식 그래프' }, PINK) +
      say(0.9, 104, 270, { en: 'papers in PubMed', ko: 'PubMed 논문' }, INK) +
      say(1.2, 234, 270, { en: 'experts: OncoKB', ko: '전문가 기록 OncoKB' }, {}) +
      say(6.8, 466, 270, { en: 'extra points', ko: '가산점' }, { ...PINK, ...RIGHT }) +
      say(7.0, 466, 286, { en: 'OncoKB, two sources, registered trial', ko: 'OncoKB 기록, 두 곳 이상의 근거, 등록된 임상시험' }, { ...META, ...RIGHT }) +
      say(9.5, at[6], at[7] - 2, { en: 'first', ko: '1위' }, { ...INK, ...MIDDLE })
    )
  }

  function people(t: number): string {
    const say = act(t, PEOPLE, CHECK)
    return (
      say(0.1, 14, 24, { en: '50 patients with five kinds of cancer', ko: '다섯 가지 암의 환자 50명' }, HEAD) +
      say(0.1, 14, 40, { en: 'breast, colon, glioblastoma, lung, pancreas', ko: '유방암, 대장암, 교모세포종, 폐암, 췌장암' }, META) +
      say(2.0, 14, 286, { en: '26 had no drug in OncoKB', ko: 'OncoKB에서 나온 약이 없던 26명' }, PINK) +
      say(3.4, 466, 286, { en: 'IDAP: a median of 87 candidates', ko: 'IDAP의 후보 약, 중앙값 87개' }, { ...INK, ...RIGHT })
    )
  }

  function check(t: number): string {
    const say = act(t, CHECK, WEIGHT)
    return (
      say(0.1, 14, 24, { en: 'Compared with CIViC, curated by experts', ko: '전문가가 정리한 CIViC과 비교' }, HEAD) +
      say(0.6, 14, 40, { en: '41 patients could be compared', ko: '비교할 수 있었던 환자 41명' }, META) +
      say(1.6, 14, 286, { en: '28: recorded treatment in the list', ko: '기록된 치료가 목록에 있던 28명' }, INK) +
      say(3.0, 466, 286, { en: '13 of them: in the top 10', ko: '그중 10위 안 13명' }, { ...PINK, ...RIGHT })
    )
  }

  function weight(t: number): string {
    const say = act(t, WEIGHT, Infinity)
    return (
      say(0.1, 14, 24, { en: 'With other weights, the top drug can change', ko: '비중을 바꾸면 달라지는 1위 후보' }, HEAD) +
      say(1.0, 14, 286, { en: 'changed for 33 of 50 patients', ko: '50명 중 33명에서 달라진 1위' }, PINK)
    )
  }

  return {
    seconds: END,
    draw(time, _includeDefs, at = []) {
      const t = Math.min(time, END)
      if (t < GRAPH) return tumor(t)
      if (t < RANK) return graph(t)
      if (t < PEOPLE) return rank(t, at)
      if (t < CHECK) return people(t)
      return t < WEIGHT ? check(t) : weight(t)
    },
    caption(time) {
      if (time < GRAPH) return { en: 'Only a few variants point to a treatment with solid evidence', ko: '근거가 확립된 치료로 이어지는 변이는 일부뿐' }
      if (time < GRAPH + 5) return { en: 'From the altered genes to the drugs that act on them', ko: '바뀐 유전자에서 그 유전자에 작용하는 약으로' }
      if (time < RANK) return { en: 'Drugs linked to the genes or to the cancer become candidates', ko: '유전자나 암과 이어진 약이 후보' }
      if (time < RANK + 5) return { en: 'A percentile shows where a drug stands among the candidates', ko: '후보들 가운데 어느 위치인지 나타내는 백분위' }
      if (time < PEOPLE) return { en: 'More sources of evidence lift a drug up the list', ko: '근거가 여러 곳에서 나올수록 올라가는 순위' }
      if (time < CHECK) return { en: 'Scattered evidence gives candidates where OncoKB has none', ko: 'OncoKB에 없던 환자에게도 나온 후보 약' }
      if (time < WEIGHT) return { en: 'Many recorded treatments were in the list, fewer near the top', ko: '목록에는 많았지만 위쪽에는 적었던 기록된 치료' }
      return { en: 'A list for experts to check; it does not choose the treatment', ko: '전문가가 살펴볼 순서일 뿐, 치료를 정해 주지는 않음' }
    },
  }
}
