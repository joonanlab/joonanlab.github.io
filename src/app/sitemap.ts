import type { MetadataRoute } from 'next'
import { getAllMemberSlugs, getNotes, getPaperPages } from '@/lib/data'
import { getNoteLanguages } from '@/lib/notes'
import { SITE_URL } from '@/lib/site'

export const dynamic = 'force-static'

const PAGES = [
  '',
  '/research',
  '/team',
  '/team/joonan-activities',
  '/team/joonan-funding',
  '/team/joonan-outreach',
  '/alumni',
  '/publications',
  '/tools',
  '/notes',
  '/news',
  '/join',
  '/contact',
  '/karc',
  '/privacy',
]

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = [
    ...PAGES,
    ...getAllMemberSlugs().map((slug) => `/team/${slug}`),
    ...getPaperPages().map((page) => `/publications/${page.slug}`),
  ].map((path) => ({ url: `${SITE_URL}${path}` }))
  const notes = getNotes().map((note) => {
    const languages = getNoteLanguages(note.slug)
    return {
      url: `${SITE_URL}/notes/${note.slug}`,
      ...(languages && {
        alternates: { languages: { ko: `${SITE_URL}${languages.ko}`, en: `${SITE_URL}${languages.en}` } },
      }),
    }
  })
  return [...pages, ...notes]
}
