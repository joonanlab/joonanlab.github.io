import type { Publication, ResearchArea } from './data'

/**
 * The paper behind the simulation of each research area (src/lib/simulations)
 * and a few key papers. Papers are resolved from data/publications.json by DOI
 * (or by link URL when a paper has no DOI), so titles and venues stay in sync
 * with that file.
 */
const AREA_SOURCE: Record<ResearchArea['id'], string> = {
  virtualcell: '10.64898/2026.09.01.748703', // AnnFlux, Fig. 1a
  noncoding: '10.1101/2024.04.15.24305828', // CWAS-Plus
  autism: '10.1186/s13073-025-01532-7', // WFSD
  multiomics: '10.1038/s41467-024-54434-4', // NMF subtypes of lung cancer
}

const AREA_PAPERS: Record<ResearchArea['id'], string[]> = {
  virtualcell: ['10.64898/2026.08.22.746387', '10.64898/2026.09.01.748703', '10.3350/cmh.2026.0820'],
  noncoding: ['10.1101/2024.04.15.24305828', '10.1126/science.aat6576', 'https://openreview.net/forum?id=vmpP5SzOFK'],
  autism: ['10.1186/s13073-025-01532-7', '10.1186/s13073-024-01385-6', '10.1016/j.cell.2019.12.036'],
  multiomics: ['10.1038/s41467-024-54434-4', '10.1038/s41467-025-59949-y'],
}

function findPaper(key: string, publications: Publication[]): Publication {
  const pub = publications.find((p) => p.doi === key || p.link.url === key)
  if (!pub) throw new Error(`research-figures.ts: no paper in publications.json has the DOI or URL "${key}"`)
  return pub
}

export function getAreaSource(id: ResearchArea['id'], publications: Publication[]): Publication {
  return findPaper(AREA_SOURCE[id], publications)
}

export function getAreaPapers(id: ResearchArea['id'], publications: Publication[]): Publication[] {
  return AREA_PAPERS[id].map((key) => findPaper(key, publications))
}
