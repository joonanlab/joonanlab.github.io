import fs from 'fs'
import path from 'path'
import matter from 'gray-matter'
import { remark } from 'remark'
import html from 'remark-html'
import type { SceneId } from './simulations'

// ===== Types =====

export interface TeamMember {
  name: string
  name_ko: string
  photo: string
  info: string
  url: string
  group: 0 | 1 | 2 | 3
  tags?: string[]
}

export interface AlumniMember {
  name: string
  name_ko: string
  photo: string
  info: string
  info_ko: string
  url: string
  group: number
  year: number
  thesis: string | null
  current: string | null
  current_ko: string | null
}

export interface MemberProfile {
  name: string
  name_ko?: string
  position?: string
  position_ko?: string
  photo: string
  handle: string
  email?: string
  twitter?: string
  github?: string
  scholar?: string
  orcid?: string
  scopus?: string
  linkedin?: string
  /** Biography, education and training; shown above the publication list. */
  bio_html: string
  /** Papers that are not in publications.json, such as work before joining the lab. */
  other_publications?: OtherPublication[]
  /** Awards and other sections shown below the publication list. */
  bio_after_html?: string
  note?: string
  note_ko?: string
  year?: number
  thesis?: string | null
  current?: string | null
}

export interface OtherPublication {
  year: number
  first_author: boolean
  html: string
}

export interface Publication {
  status?: 'Accepted'
  title: string
  image?: string
  /** Comma-separated names. ∗ marks a first or co-first author, † a corresponding author. */
  authors: string
  authors_full: string
  /** Lab members among the authors: profile slug -> 1-based position in `authors`. */
  members: Record<string, number>
  journal: string
  year: number
  date?: string
  vol: number | null
  issue: number | null
  page: string
  doi?: string
  link: {
    url: string
    display: string
    display_full?: string
  }
  tags?: string[]
  highlight: 0 | 1
  corresponding: 0 | 1
  type: 'article' | 'preprint' | 'review' | 'conference'
}

/** A page that explains one paper to the general public: data/papers/<slug>.json. */
export interface PaperPage {
  slug: string
  /** The paper in publications.json: its DOI, or its link URL when it has no DOI. */
  doi: string
  /** The animation in src/lib/simulations. */
  scene: SceneId
  title: string
  title_ko: string
  question: string
  question_ko: string
  /** Paragraphs. */
  body: string[]
  body_ko: string[]
}

export interface NewsItem {
  date: string
  headline: string
  headline_ko: string
}

export interface FundingItem {
  years: string
  role: 'PI' | 'CI'
  title_en: string
  source_en: string
  title_ko: string
  source_ko: string
}

export interface Activity {
  date: string
  event: string
  title: string
}

export interface ActivitiesData {
  conferences: Activity[]
  seminars: Activity[]
}

export interface OutreachData {
  outreach: Activity[]
  workshops: Activity[]
}

export interface ResearchArea {
  id: 'noncoding' | 'virtualcell' | 'autism' | 'multiomics'
  short: string
  shortKo: string
  en: string
  ko: string
  descEn: string
  descKo: string
  lede: string
  ledeKo: string
  body: string
  bodyKo: string
  methods: string[]
}

export interface NotePost {
  slug: string
  title: string
  date: string
  summary: string
  tags: string[]
  lang: 'en' | 'ko' | 'both'
  category: 'Genomics + AI' | 'Essay' | 'Lab Notes'
  content: string // HTML string
}

// ===== Data Loading =====

const dataDir = path.join(process.cwd(), 'data')

function readJSON<T>(filename: string): T {
  const filePath = path.join(dataDir, filename)
  const raw = fs.readFileSync(filePath, 'utf-8')
  return JSON.parse(raw) as T
}

export function getTeam(): TeamMember[] {
  return readJSON<TeamMember[]>('team.json')
}

export function getAlumni(): AlumniMember[] {
  return readJSON<AlumniMember[]>('alumni.json')
}

export function getPublications(): Publication[] {
  return readJSON<Publication[]>('publications.json')
}

export function getPaperPages(): PaperPage[] {
  return fs
    .readdirSync(path.join(dataDir, 'papers'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => ({ ...readJSON<Omit<PaperPage, 'slug'>>(`papers/${f}`), slug: f.replace('.json', '') }))
}

export function getNews(): NewsItem[] {
  return readJSON<NewsItem[]>('news.json')
}

export function getFunding(): FundingItem[] {
  return readJSON<FundingItem[]>('joonan-funding.json')
}

export function getActivities(): ActivitiesData {
  return readJSON<ActivitiesData>('joonan-activities.json')
}

export function getOutreach(): OutreachData {
  return readJSON<OutreachData>('joonan-outreach.json')
}

export function getResearchAreas(): ResearchArea[] {
  return readJSON<ResearchArea[]>('research-areas.json')
}

export function getMemberProfile(slug: string): MemberProfile | null {
  const filePath = path.join(dataDir, 'members', `${slug}.json`)
  if (!fs.existsSync(filePath)) return null
  const raw = fs.readFileSync(filePath, 'utf-8')
  return JSON.parse(raw) as MemberProfile
}

/** One line of a member's publication list. */
export interface MemberPublication {
  year: number
  firstAuthor: boolean
  /** Set for papers outside publications.json. */
  html?: string
  paper?: {
    /** Author string split around the member's own name. */
    before: string
    self: string
    after: string
    title: string
    url: string
    venue: string
  }
}

function toMemberPublication(pub: Publication, slug: string): MemberPublication {
  const names = pub.authors.split(',').map((name) => name.trim())
  const index = pub.members[slug] - 1
  let self = names[index]
  let before = names.slice(0, index).map((name) => `${name}, `).join('')
  let after = names.slice(index + 1).map((name) => `, ${name}`).join('')

  // "WGSPD Consortium (including An JY)": emphasise the person, not the consortium.
  const viaConsortium = self.match(/^(.*\(including )(.+)(\))$/)
  if (viaConsortium) {
    before += viaConsortium[1]
    self = viaConsortium[2]
    after = viaConsortium[3] + after
  }

  return {
    year: pub.year,
    firstAuthor: !viaConsortium && (index === 0 || self.includes('∗')),
    paper: {
      before,
      self,
      after,
      title: pub.title,
      url: pub.link.url,
      venue: `${pub.journal}, ${pub.year}${pub.status ? ` (${pub.status})` : ''}`,
    },
  }
}

/** Lab papers from publications.json plus the member's other papers, newest year first. */
export function getMemberPublications(slug: string, profile: MemberProfile): MemberPublication[] {
  const lab = getPublications()
    .filter((pub) => slug in pub.members)
    .map((pub) => toMemberPublication(pub, slug))
  const other = (profile.other_publications ?? []).map((pub) => ({
    year: pub.year,
    firstAuthor: pub.first_author,
    html: pub.html,
  }))
  return [...lab, ...other].sort((a, b) => b.year - a.year)
}

export function getAllMemberSlugs(): string[] {
  const membersDir = path.join(dataDir, 'members')
  return fs
    .readdirSync(membersDir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.replace('.json', ''))
}

// ===== Notes (Blog) =====

const notesDir = path.join(dataDir, 'notes')

export function getNotes(): Omit<NotePost, 'content'>[] {
  if (!fs.existsSync(notesDir)) return []
  const files = fs.readdirSync(notesDir).filter((f) => f.endsWith('.md'))
  const notes = files.map((filename) => {
    const slug = filename.replace('.md', '')
    const raw = fs.readFileSync(path.join(notesDir, filename), 'utf-8')
    const { data } = matter(raw)
    return {
      slug,
      title: (data.title as string) || slug,
      date: (data.date as string) || '',
      summary: (data.summary as string) || '',
      tags: (data.tags as string[]) || [],
      lang: (data.lang as 'en' | 'ko' | 'both') || 'both',
      category: (data.category as NotePost['category']) || 'Lab Notes',
    }
  })
  return notes.sort((a, b) => (a.date > b.date ? -1 : 1))
}

export async function getNoteBySlug(slug: string): Promise<NotePost | null> {
  const filePath = path.join(notesDir, `${slug}.md`)
  if (!fs.existsSync(filePath)) return null
  const raw = fs.readFileSync(filePath, 'utf-8')
  const { data, content } = matter(raw)
  const result = await remark().use(html).process(content)
  return {
    slug,
    title: (data.title as string) || slug,
    date: (data.date as string) || '',
    summary: (data.summary as string) || '',
    tags: (data.tags as string[]) || [],
    lang: (data.lang as 'en' | 'ko' | 'both') || 'both',
    category: (data.category as NotePost['category']) || 'Lab Notes',
    content: result.toString(),
  }
}

export function getAllNoteSlugs(): string[] {
  if (!fs.existsSync(notesDir)) return []
  return fs
    .readdirSync(notesDir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => f.replace('.md', ''))
}
