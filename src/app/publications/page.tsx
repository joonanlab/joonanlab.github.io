import type { Metadata } from 'next'
import { getPaperPages, getPublications } from '@/lib/data'
import { L } from '@/components/site/L'
import { PageHeader } from '@/components/site/PageHeader'
import { PublicationList } from '@/components/publications/PublicationList'

export const metadata: Metadata = {
  title: 'Publications',
  description:
    'Research publications from AN Lab at Korea University — autism genetics, noncoding genome, multi-omics, and methods.',
}

export default function PublicationsPage() {
  const publications = getPublications()
  const pages = new Map(getPaperPages().map((page) => [page.doi, page.slug]))
  // Newest first; preserve input order within a year as the json source defines it.
  const sorted = [...publications]
    .sort((a, b) => b.year - a.year)
    .map(({ title, authors, journal, year, status, type, tags, highlight, corresponding, link, doi }) => ({
      title,
      authors,
      journal,
      year,
      status,
      type,
      tags,
      highlight,
      corresponding,
      link: { url: link.url },
      page: pages.get(doi || link.url),
    }))

  return (
    <>
      <PageHeader
        title={<L en="Publications" ko="논문" />}
      />
      <PublicationList publications={sorted} />
    </>
  )
}
