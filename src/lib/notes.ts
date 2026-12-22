import { getAllNoteSlugs } from './data'

/** The same note in the other language: "{slug}" is Korean, "{slug}-en" is English. */
export function getCounterpartSlug(slug: string): string | null {
  const candidate = slug.endsWith('-en') ? slug.slice(0, -3) : `${slug}-en`
  return getAllNoteSlugs().includes(candidate) ? candidate : null
}

/** Paths of both language versions, or null when the note exists in one language only. */
export function getNoteLanguages(slug: string): { ko: string; en: string } | null {
  const counterpart = getCounterpartSlug(slug)
  if (!counterpart) return null
  const [ko, en] = slug.endsWith('-en') ? [counterpart, slug] : [slug, counterpart]
  return { ko: `/notes/${ko}`, en: `/notes/${en}` }
}
