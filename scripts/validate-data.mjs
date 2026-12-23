/**
 * Checks data/ before every build (npm run build runs it through "prebuild").
 * Errors stop the build; warnings are only printed.
 * Usage: node scripts/validate-data.mjs [repository root]
 */
import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'

const root = path.resolve(process.argv[2] ?? '.')
const errors = []
const warnings = []
const error = (where, message) => errors.push(`${where}: ${message}`)
const warn = (where, message) => warnings.push(`${where}: ${message}`)

function readJSON(file) {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, 'data', file), 'utf-8'))
  } catch (e) {
    error(file, e.message)
    return null
  }
}

const exists = (publicPath) => fs.existsSync(path.join(root, 'public', publicPath))
const isPlaceholder = (photo) => ['blank.png', 'blank2.png', 'dummy.png'].includes(photo)
const isText = (value) => typeof value === 'string' && value.trim() !== ''
/** Letters only, without accents, so "Joon-Yong An" and "An Joon-Yong" can be compared. */
const letters = (s) => s.normalize('NFKD').replace(/[^A-Za-z]/g, '').toLowerCase()

function requireText(where, item, fields) {
  for (const field of fields) if (!isText(item[field])) error(where, `"${field}" is empty`)
}

function reportDuplicates(where, values) {
  const seen = new Set()
  for (const value of values) {
    if (seen.has(value)) error(where, `"${value}" appears more than once`)
    seen.add(value)
  }
}

// ----- People -----

const team = readJSON('team.json') ?? []
const alumni = readJSON('alumni.json') ?? []
const people = new Map()

for (const [file, list] of [['team.json', team], ['alumni.json', alumni]]) {
  for (const person of list) {
    const where = `${file} ${person.name}`
    requireText(where, person, ['name', 'name_ko', 'photo', 'info'])
    if (isText(person.photo) && !exists(`images/teampic/${person.photo}`)) error(where, `photo ${person.photo} does not exist`)
    if (person.url) {
      if (people.has(person.url)) error(where, `url "${person.url}" is already used`)
      people.set(person.url, person)
    } else if (person.info !== 'Administrative Staff') {
      error(where, '"url" is empty')
    }
  }
}

const profileSlugs = fs
  .readdirSync(path.join(root, 'data/members'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => f.slice(0, -5))

for (const slug of people.keys()) {
  if (!profileSlugs.includes(slug)) error(`data/members/${slug}.json`, 'profile file is missing')
}

for (const slug of profileSlugs) {
  const where = `members/${slug}.json`
  const profile = readJSON(where)
  if (!profile) continue
  requireText(where, profile, ['name', 'photo', 'bio_html'])
  const person = people.get(slug)
  if (!person) error(where, 'not listed in team.json or alumni.json')
  if (isText(profile.photo) && !exists(`images/teampic/${profile.photo}`)) error(where, `photo ${profile.photo} does not exist`)
  if (person && isPlaceholder(profile.photo) && !isPlaceholder(person.photo)) {
    error(where, `photo is a placeholder, but the member list uses ${person.photo}`)
  }
  if (/<h[23][^>]*>\s*(?:<span[^>]*>)?\s*(?:Publications|논문)\s*</i.test(`${profile.bio_html}${profile.bio_after_html ?? ''}`)) {
    error(where, 'publications belong in publications.json ("members") or "other_publications", not in the biography')
  }
  for (const pub of profile.other_publications ?? []) {
    if (!Number.isInteger(pub.year) || typeof pub.first_author !== 'boolean' || !isText(pub.html)) {
      error(where, 'other_publications entries need year, first_author and html')
    }
  }
}

// ----- Publications -----

const TOPIC_TAGS = ['Autism', 'VirtualCell', 'Noncoding', 'Cancer', 'Alzheimer', 'NeuralCircuit', 'GeneticDiagnosis', 'Review']
const TYPES = ['article', 'preprint', 'review', 'conference']
const publications = readJSON('publications.json') ?? []
const thisYear = new Date().getFullYear()

publications.forEach((pub, i) => {
  const where = `publications.json "${String(pub.title).slice(0, 60)}"`
  requireText(where, pub, ['title', 'authors', 'journal'])
  if (!Number.isInteger(pub.year) || pub.year < 1990 || pub.year > thisYear + 1) error(where, `year ${pub.year} is not valid`)
  if (i > 0 && pub.year > publications[i - 1].year) error(where, 'is out of order; newest year comes first')
  if (!TYPES.includes(pub.type)) error(where, `type "${pub.type}" is not one of ${TYPES.join(', ')}`)
  if (pub.doi && !/^10\.\d{4,9}\/\S*[^\s.]$/.test(pub.doi)) error(where, `doi "${pub.doi}" is not valid`)
  if (pub.status !== undefined && pub.status !== 'Accepted') error(where, `status "${pub.status}" is not "Accepted"`)
  if (typeof pub.link?.url !== 'string') error(where, 'link.url is missing')
  else if (pub.link.url === '' && pub.status !== 'Accepted') error(where, 'link.url is empty')
  else if (pub.link.url !== '' && !/^https?:\/\/\S+$/.test(pub.link.url)) error(where, `link.url "${pub.link.url}" is not valid`)
  if (pub.status === 'Accepted' && pub.doi) warn(where, 'has a DOI but is still marked "Accepted"')
  if (pub.image && !exists(`images/pubpic/${pub.image}`)) error(where, `image ${pub.image} does not exist`)
  for (const tag of pub.tags ?? []) if (!TOPIC_TAGS.includes(tag)) error(where, `tag "${tag}" is not one of ${TOPIC_TAGS.join(', ')}`)
  if (!pub.tags?.length && pub.type !== 'review') warn(where, 'has no topic tag, so it is only listed under "All"')

  if (!pub.members || typeof pub.members !== 'object') {
    error(where, '"members" is missing')
    return
  }
  const names = String(pub.authors).split(',').map((name) => name.trim())
  if (names.includes('')) error(where, 'has an empty author name')
  for (const [slug, position] of Object.entries(pub.members)) {
    const person = people.get(slug)
    if (!person) {
      error(where, `member "${slug}" has no entry in team.json or alumni.json`)
      continue
    }
    const author = Number.isInteger(position) ? names[position - 1] : undefined
    const surname = person.name.split(/\s+/).at(-1)
    if (!author) error(where, `member "${slug}" has position ${position}, but there are ${names.length} authors`)
    else if (!author.replace(/^.*\(including /, '').startsWith(`${surname} `)) {
      error(where, `member "${slug}" (${person.name}) points to author ${position}, "${author}"`)
    }
  }
  reportDuplicates(`${where} members`, Object.values(pub.members))
  if (!('joonan' in pub.members)) warn(where, 'does not list the PI ("joonan") in "members"')
})

reportDuplicates('publications.json title', publications.map((p) => letters(String(p.title))))
reportDuplicates('publications.json doi', publications.map((p) => p.doi?.toLowerCase()).filter(Boolean))
reportDuplicates('publications.json link', publications.map((p) => p.link?.url).filter(Boolean))

// ----- Paper pages -----

const paperPages = fs.readdirSync(path.join(root, 'data/papers')).filter((f) => f.endsWith('.json'))
const pageDois = paperPages.map((file) => {
  const where = `papers/${file}`
  const page = readJSON(where) ?? {}
  requireText(where, page, ['doi', 'scene', 'title', 'title_ko', 'question', 'question_ko'])
  if (!/^[a-z0-9-]+\.json$/.test(file)) error(where, 'the file name may hold only a-z, 0-9 and "-"')
  if (!publications.some((p) => p.link?.url && (p.doi || p.link.url) === page.doi)) error(where, `no linked paper in publications.json has the DOI (or, without a DOI, the link URL) "${page.doi}"`)
  if (!fs.existsSync(path.join(root, 'src/lib/simulations', `${page.scene}.ts`))) error(where, `scene "${page.scene}" does not exist`)
  for (const field of ['body', 'body_ko']) {
    if (!Array.isArray(page[field]) || !page[field].length || !page[field].every(isText)) error(where, `"${field}" must be a list of paragraphs`)
  }
  if (page.body?.length !== page.body_ko?.length) error(where, '"body" and "body_ko" have different numbers of paragraphs')
  return page.doi
})
reportDuplicates('papers doi', pageDois)

// ----- News -----

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
let previous = Infinity
for (const item of readJSON('news.json') ?? []) {
  const where = `news.json ${item.date}`
  requireText(where, item, ['headline', 'headline_ko'])
  const m = String(item.date).match(/^([A-Z][a-z]{2})[a-z]* (\d{1,2})(?:st|nd|rd|th)? (\d{4})$/)
  if (!m || !MONTHS.includes(m[1])) {
    error(where, 'date must look like "Dec 18th 2026"')
    continue
  }
  const time = Date.UTC(Number(m[3]), MONTHS.indexOf(m[1]), Number(m[2]))
  if (time > previous) warn(where, 'is newer than the item above it')
  previous = time
}

// ----- Notes -----

const CATEGORIES = ['Genomics + AI', 'Essay', 'Lab Notes']
for (const file of fs.readdirSync(path.join(root, 'data/notes')).filter((f) => f.endsWith('.md'))) {
  const where = `notes/${file}`
  let data
  try {
    data = matter(fs.readFileSync(path.join(root, 'data/notes', file), 'utf-8'), {}).data
  } catch (e) {
    error(where, e.message)
    continue
  }
  requireText(where, data, ['title', 'summary', 'date'])
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date) || Number.isNaN(Date.parse(data.date))) error(where, `date "${data.date}" must be YYYY-MM-DD`)
  if (!Array.isArray(data.tags)) error(where, '"tags" must be a list')
  if (!['ko', 'en', 'both'].includes(data.lang)) error(where, `lang "${data.lang}" must be ko, en or both`)
  if (!CATEGORIES.includes(data.category)) error(where, `category "${data.category}" is not one of ${CATEGORIES.join(', ')}`)
  if (file.endsWith('-en.md') && data.lang !== 'en') error(where, 'the file name ends in -en, but lang is not "en"')
  if (!file.endsWith('-en.md') && data.lang === 'en') error(where, 'an English note needs a file name that ends in -en')
}

// ----- Images named in the source and data -----

const IMAGE = /\/images\/[\w./-]+\.(?:png|jpe?g|webp|svg|gif|ico)/g
function* walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) yield* walk(full)
    else if (/\.(tsx?|json|md|css)$/.test(entry.name)) yield full
  }
}
for (const dir of ['src', 'data']) {
  for (const file of walk(path.join(root, dir))) {
    for (const [image] of fs.readFileSync(file, 'utf-8').matchAll(IMAGE)) {
      if (!exists(image)) error(path.relative(root, file), `${image} does not exist`)
    }
  }
}

for (const w of warnings) console.warn(`warning  ${w}`)
for (const e of errors) console.error(`error    ${e}`)
console.log(`Data check: ${errors.length} error(s), ${warnings.length} warning(s)`)
if (errors.length > 0) process.exit(1)
