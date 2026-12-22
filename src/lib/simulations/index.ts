import type { ResearchArea } from '../data'
import { seeded, type Scene } from './core'
import { create as autism } from './autism'
import { create as multiomics } from './multiomics'
import { create as noncoding } from './noncoding'
import { create as virtualcell } from './virtual-cell'

const SIMULATIONS = { virtualcell, noncoding, autism, multiomics }

/** A new scene for a research area. The same seed always gives the same scene. */
export function createScene(id: ResearchArea['id'], seed: number): Scene {
  return SIMULATIONS[id](seeded(seed))
}
