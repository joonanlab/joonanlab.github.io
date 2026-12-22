import type { Publication } from '@/lib/data'

export type Topic =
  | 'Autism'
  | 'VirtualCell'
  | 'Noncoding'
  | 'Cancer'
  | 'Alzheimer'
  | 'NeuralCircuit'
  | 'GeneticDiagnosis'
  | 'Review'
  | 'Other'

export const TOPIC_ORDER: Topic[] = [
  'Autism',
  'VirtualCell',
  'NeuralCircuit',
  'Noncoding',
  'Cancer',
  'Alzheimer',
  'GeneticDiagnosis',
  'Review',
]

export const TOPIC_LABEL: Record<Topic, { en: string; ko: string }> = {
  Autism: { en: 'Autism', ko: '자폐' },
  VirtualCell: { en: 'Virtual cell', ko: '가상세포' },
  Noncoding: { en: 'Noncoding', ko: '비암호화' },
  Cancer: { en: 'Cancer', ko: '암' },
  Alzheimer: { en: 'Alzheimer', ko: '알츠하이머' },
  NeuralCircuit: { en: 'Neural circuit', ko: '신경회로' },
  GeneticDiagnosis: { en: 'Genetic diagnosis', ko: '유전진단' },
  Review: { en: 'Review', ko: '리뷰' },
  Other: { en: 'Other', ko: '기타' },
}

function normalizeTopicTag(tag: string): Topic | null {
  const normalized = tag.trim().toLowerCase().replace(/[\s_-]+/g, '')
  if (normalized === 'autism' || normalized === '자폐') return 'Autism'
  if (normalized === 'virtualcell' || normalized === '가상세포') return 'VirtualCell'
  if (normalized === 'noncoding' || normalized === '비암호화') return 'Noncoding'
  if (normalized === 'cancer' || normalized === '암') return 'Cancer'
  if (normalized === 'alzheimer' || normalized === 'alzheimers' || normalized === '알츠하이머') return 'Alzheimer'
  if (normalized === 'neuralcircuit' || normalized === 'neuralcircuits' || normalized === '신경회로') return 'NeuralCircuit'
  if (normalized === 'geneticdiagnosis' || normalized === '유전진단') return 'GeneticDiagnosis'
  if (normalized === 'review' || normalized === '리뷰') return 'Review'
  return null
}

/** Topics come only from the tags in publications.json; reviews are also recognised by type. */
export function topicsOf(pub: Pick<Publication, 'tags' | 'type'>): Topic[] {
  const topics = (pub.tags ?? []).map(normalizeTopicTag).filter((t): t is Topic => t !== null)
  if (pub.type === 'review') topics.push('Review')
  return topics.length > 0 ? [...new Set(topics)] : ['Other']
}
