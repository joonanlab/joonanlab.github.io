import type { Publication } from '@/lib/data'

export type Topic =
  | 'Autism'
  | 'VirtualCell'
  | 'NeuralCircuit'
  | 'BrainDisorder'
  | 'Genomics'
  | 'Cancer'
  | 'Review'
  | 'Other'

export const TOPIC_ORDER: Topic[] = [
  'Autism',
  'VirtualCell',
  'NeuralCircuit',
  'BrainDisorder',
  'Genomics',
  'Cancer',
  'Review',
]

export const TOPIC_LABEL: Record<Topic, { en: string; ko: string }> = {
  Autism: { en: 'Autism', ko: '자폐' },
  VirtualCell: { en: 'Virtual cell', ko: '가상세포' },
  NeuralCircuit: { en: 'Neural circuit', ko: '신경회로' },
  BrainDisorder: { en: 'Brain disorders', ko: '뇌질환' },
  Genomics: { en: 'Genomics', ko: '유전체' },
  Cancer: { en: 'Cancer', ko: '암' },
  Review: { en: 'Review', ko: '리뷰' },
  Other: { en: 'Other', ko: '기타' },
}

function normalizeTopicTag(tag: string): Topic | null {
  const normalized = tag.trim().toLowerCase().replace(/[\s_-]+/g, '')
  if (normalized === 'autism' || normalized === '자폐') return 'Autism'
  if (normalized === 'virtualcell' || normalized === '가상세포') return 'VirtualCell'
  if (normalized === 'genomics' || normalized === '유전체') return 'Genomics'
  if (normalized === 'cancer' || normalized === '암') return 'Cancer'
  if (normalized === 'braindisorder' || normalized === 'braindisorders' || normalized === '뇌질환') return 'BrainDisorder'
  if (normalized === 'neuralcircuit' || normalized === 'neuralcircuits' || normalized === '신경회로') return 'NeuralCircuit'
  if (normalized === 'review' || normalized === '리뷰') return 'Review'
  return null
}

/** Topics come only from the tags in publications.json; reviews are also recognised by type. */
export function topicsOf(pub: Pick<Publication, 'tags' | 'type'>): Topic[] {
  const topics = (pub.tags ?? []).map(normalizeTopicTag).filter((t): t is Topic => t !== null)
  if (pub.type === 'review') topics.push('Review')
  return topics.length > 0 ? [...new Set(topics)] : ['Other']
}
