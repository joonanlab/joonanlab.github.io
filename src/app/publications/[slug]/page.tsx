import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { getPaperPages, getPublications } from '@/lib/data'
import { createScene } from '@/lib/simulations'
import { getSolid } from '@/lib/solid-files'
import { Authors } from '@/components/home/PubRow'
import { SimulationFigure } from '@/components/research/SimulationFigure'
import { L } from '@/components/site/L'

/** Seed of the finished picture that the page shows before the animation starts. */
const STILL_SEED = 7

type Props = { params: Promise<{ slug: string }> }

export const dynamicParams = false

export function generateStaticParams() {
  return getPaperPages().map(({ slug }) => ({ slug }))
}

function find(slug: string) {
  const page = getPaperPages().find((p) => p.slug === slug)
  const paper = page && getPublications().find((p) => (p.doi || p.link.url) === page.doi)
  return page && paper ? { page, paper } : null
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const found = find(slug)
  if (!found) return { title: 'Not Found' }
  return {
    title: found.page.title,
    description: found.page.question,
    alternates: { canonical: `/publications/${slug}` },
  }
}

export default async function PaperPage({ params }: Props) {
  const { slug } = await params
  const found = find(slug)
  if (!found) notFound()
  const { page, paper } = found
  const still = createScene(page.scene, STILL_SEED)
  const solid = getSolid(page.scene)

  return (
    <div className="doc-page">
      <article className="container-text paper-page">
        <header style={{ display: 'grid', gap: 16 }}>
          <p className="t-meta">
            <Link href="/publications" className="text-link" style={{ textDecoration: 'none' }}>
              <L en="Publications" ko="논문" />
            </Link>
          </p>
          <h1 className="t-h1">
            <L en={page.title} ko={page.title_ko} />
          </h1>
          <p className="t-lead">
            <L en={page.question} ko={page.question_ko} />
          </p>
        </header>

        <SimulationFigure
          id={page.scene}
          still={still.draw(Infinity, true, solid?.at)}
          solid={solid?.files}
          stillCaption={still.caption(Infinity)}
          alt={`Animated simulation: ${still.caption(Infinity).en}`}
        >
          <L
            en="Simulation with synthetic data that follows the method of the paper"
            ko="논문의 방법을 따라 만든 모의 데이터 시뮬레이션"
          />
        </SimulationFigure>

        <div className="note-content">
          {page.body.map((text, i) => (
            <p key={i}>
              <L en={text} ko={page.body_ko[i]} />
            </p>
          ))}
        </div>

        <footer className="paper-source">
          <p className="pub-title">{paper.title}</p>
          <p className="pub-authors">
            <Authors authors={paper.authors} />
          </p>
          <p className="t-meta">
            {paper.journal}, {paper.year}
            {paper.type === 'preprint' && (
              <L en=" (preprint, not yet peer reviewed)" ko=" (동료평가 전 프리프린트)" />
            )}
          </p>
          <p>
            <a href={paper.link.url} target="_blank" rel="noopener noreferrer" className="text-link">
              <L en="Read the original paper ↗" ko="논문 원문 ↗" />
            </a>
          </p>
        </footer>
      </article>
    </div>
  )
}
