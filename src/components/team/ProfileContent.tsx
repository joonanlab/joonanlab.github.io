'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { L } from '@/components/site/L'
import { MemberInitials } from '@/components/site/MemberInitials'
import { ROLE_KO, hasRealPhoto } from '@/lib/people'
import type { MemberProfile, MemberPublication, AlumniMember, FundingItem, ActivitiesData, OutreachData } from '@/lib/data'

function SocialLink({ href, label, children }: { href: string; label: string; children: React.ReactNode }) {
  if (!href) return null
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="pill text-sm"
      aria-label={label}
    >
      {children}
    </a>
  )
}

export function ProfileContent({
  profile,
  nameKo,
  publications,
  alumniEntry,
  funding,
  activities,
  outreach,
}: {
  profile: MemberProfile
  nameKo?: string
  publications: MemberPublication[]
  alumniEntry: AlumniMember | null
  funding: FundingItem[] | null
  activities: ActivitiesData | null
  outreach: OutreachData | null
}) {
  return (
    <div>
      {/* Profile Header */}
      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 mb-8">
        <div className="w-36 shrink-0">
          <div className="member-photo">
            {hasRealPhoto(profile.photo) ? (
              <Image src={`/images/teampic/${profile.photo}`} alt={profile.name} width={144} height={144} />
            ) : (
              <MemberInitials name={profile.name} nameKo={nameKo} />
            )}
          </div>
        </div>
        <div>
          <h1 className="t-h1" style={{ fontSize: 'clamp(2rem, 1.5rem + 1.8vw, 2.75rem)' }}>
            <L en={profile.name} ko={nameKo || profile.name} />
            {nameKo && (
              <span className="ml-2 text-xl font-normal" style={{ color: 'var(--text-muted)' }}>
                <L en={nameKo} ko={profile.name} />
              </span>
            )}
          </h1>
          {profile.position && (
            <p className="mt-1" style={{ color: 'var(--text-secondary)' }}>
              <span className="en-only">{profile.position}</span>
              <span className="ko-only">
                {profile.position_ko || ROLE_KO[profile.position] || profile.position}
              </span>
            </p>
          )}

          {/* Alumni info */}
          {alumniEntry && (
            <div className="mt-2 space-y-1 text-base" style={{ color: 'var(--text-muted)' }}>
              {alumniEntry.thesis && (
                <p>
                  <span className="en-only">Thesis: </span>
                  <span className="ko-only">논문: </span>
                  <em>{alumniEntry.thesis}</em>
                </p>
              )}
              {alumniEntry.current && (
                <p>
                  <span className="en-only">Current: {alumniEntry.current}</span>
                  <span className="ko-only">현재: {alumniEntry.current_ko || alumniEntry.current}</span>
                </p>
              )}
            </div>
          )}

          {/* Note from PI */}
          {(profile.note || profile.note_ko) && (
            <div
              className="mt-3 text-base"
              style={{ color: 'var(--ink-2)' }}
            >
              {profile.note && <span className="en-only">{profile.note}</span>}
              {profile.note_ko && <span className="ko-only">{profile.note_ko}</span>}
            </div>
          )}

          {/* Social links */}
          <div className="flex flex-wrap gap-2 mt-4">
            {profile.email && (
              <SocialLink href={`mailto:${profile.email}`} label="Email">
                Email
              </SocialLink>
            )}
            {profile.scholar && (
              <SocialLink
                href={`https://scholar.google.com/citations?user=${profile.scholar}`}
                label="Google Scholar"
              >
                Scholar
              </SocialLink>
            )}
            {profile.orcid && (
              <SocialLink href={`https://orcid.org/${profile.orcid}`} label="ORCID">
                ORCID
              </SocialLink>
            )}
            {profile.github && (
              <SocialLink href={`https://github.com/${profile.github}`} label="GitHub">
                GitHub
              </SocialLink>
            )}
            {profile.twitter && (
              <SocialLink href={`https://twitter.com/${profile.twitter}`} label="Twitter">
                Twitter
              </SocialLink>
            )}
            {profile.linkedin && (
              <SocialLink
                href={`https://www.linkedin.com/in/${profile.linkedin}`}
                label="LinkedIn"
              >
                LinkedIn
              </SocialLink>
            )}
          </div>
        </div>
      </div>

      {profile.bio_html && (
        <div className="bio-content mb-6" dangerouslySetInnerHTML={{ __html: profile.bio_html }} />
      )}

      <MemberPublications publications={publications} />

      {profile.bio_after_html && (
        <div className="bio-content mb-6" dangerouslySetInnerHTML={{ __html: profile.bio_after_html }} />
      )}

      {/* Funding (PI only) — Summary + Link */}
      {funding && funding.length > 0 && (
        <section className="mb-10" style={{ paddingTop: '1.25rem', borderTop: '1px solid var(--line)' }}>
          <h2 className="t-h3 mb-3">
            <span className="en-only">Funding</span>
            <span className="ko-only">연구비 지원</span>
          </h2>
          <p className="mb-4" style={{ color: 'var(--text-secondary)' }}>
            <span className="en-only">
              {funding.filter(f => f.role === 'PI').length} grants as PI and {funding.filter(f => f.role !== 'PI').length} grants as CI (2018–present).
            </span>
            <span className="ko-only">
              PI {funding.filter(f => f.role === 'PI').length}건, CI {funding.filter(f => f.role !== 'PI').length}건 (2018–현재).
            </span>
          </p>
          <Link href="/team/joonan-funding" className="link-arrow">
            <span className="en-only">All funding</span>
            <span className="ko-only">연구비 전체</span>
          </Link>
        </section>
      )}

      {/* Outreach (PI only) — Summary + Link */}
      {outreach && (
        <section className="mb-10" style={{ paddingTop: '1.25rem', borderTop: '1px solid var(--line)' }}>
          <h2 className="t-h3 mb-3">
            <span className="en-only">Public Engagement &amp; Education Workshops</span>
            <span className="ko-only">대중 참여 &amp; 교육 워크숍</span>
          </h2>
          <p className="mb-4" style={{ color: 'var(--text-secondary)' }}>
            <span className="en-only">
              {outreach.outreach.length} public engagement activities and {outreach.workshops.length} education workshops (2019–present).
            </span>
            <span className="ko-only">
              대중 참여 {outreach.outreach.length}건, 교육 워크숍 {outreach.workshops.length}건 (2019–현재).
            </span>
          </p>
          <Link href="/team/joonan-outreach" className="link-arrow">
            <span className="en-only">All outreach and education</span>
            <span className="ko-only">대중 참여와 교육 전체</span>
          </Link>
        </section>
      )}

      {/* Activities (PI only) — Summary + Link */}
      {activities && (
        <section className="mb-10" style={{ paddingTop: '1.25rem', borderTop: '1px solid var(--line)' }}>
          <h2 className="t-h3 mb-3">
            <span className="en-only">Conference Talks &amp; Invited Seminars</span>
            <span className="ko-only">학회 발표 &amp; 초청 세미나</span>
          </h2>
          <p className="mb-4" style={{ color: 'var(--text-secondary)' }}>
            <span className="en-only">
              {activities.conferences.length} conference talks and {activities.seminars.length} invited seminars (2019–present).
            </span>
            <span className="ko-only">
              학회 발표 {activities.conferences.length}건, 초청 세미나 {activities.seminars.length}건 (2019–현재).
            </span>
          </p>
          <Link href="/team/joonan-activities" className="link-arrow">
            <span className="en-only">All talks and seminars</span>
            <span className="ko-only">발표와 세미나 전체</span>
          </Link>
        </section>
      )}
    </div>
  )
}

type PubFilter = 'all' | 'first' | 'co'

const PUB_FILTERS: { id: PubFilter; en: string; ko: string }[] = [
  { id: 'all', en: 'All', ko: '전체' },
  { id: 'first', en: 'First Author', ko: '1저자' },
  { id: 'co', en: 'Co-author', ko: '공저자' },
]

function PublicationEntry({ pub }: { pub: MemberPublication }) {
  const className = pub.firstAuthor ? 'first-author-item' : 'co-author-item'
  if (!pub.paper) {
    return <li className={className} dangerouslySetInnerHTML={{ __html: pub.html ?? '' }} />
  }
  const { before, self, after, title, url, venue } = pub.paper
  return (
    <li className={className}>
      {before}
      <strong>{self}</strong>
      {after},{' '}
      {url ? (
        <a href={url} target="_blank" rel="noopener noreferrer">
          {title}
        </a>
      ) : (
        title
      )}
      , {venue}
    </li>
  )
}

function MemberPublications({ publications }: { publications: MemberPublication[] }) {
  const [filter, setFilter] = useState<PubFilter>('all')
  if (publications.length === 0) return null

  const visible = publications.filter((pub) => filter === 'all' || pub.firstAuthor === (filter === 'first'))

  return (
    <div className="mb-6">
      <h3 className="t-h3" style={{ marginTop: '2.25rem', marginBottom: '0.75rem', paddingTop: '1.25rem', borderTop: '1px solid var(--line)' }}>
        <span className="en-only">Publications</span>
        <span className="ko-only">논문</span>
      </h3>

      <div className="flex gap-2 mb-4 flex-wrap">
        {PUB_FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            className={`pill ${filter === f.id ? 'active' : ''}`}
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
          >
            <span className="en-only">{f.en}</span>
            <span className="ko-only">{f.ko}</span>
          </button>
        ))}
      </div>

      <ul className="pub-list">
        {visible.map((pub) => (
          <PublicationEntry key={pub.paper?.title ?? pub.html} pub={pub} />
        ))}
      </ul>
    </div>
  )
}
