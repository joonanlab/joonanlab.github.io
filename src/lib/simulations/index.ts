import { seeded, type Scene } from './core'
import { create as alzheimer } from './alzheimer'
import { create as anndna } from './anndna'
import { create as annflux } from './annflux'
import { create as annq } from './annq'
import { create as autism } from './autism'
import { create as brainatlas } from './brainatlas'
import { create as brainvar } from './brainvar'
import { create as cerebellum } from './cerebellum'
import { create as cwas } from './cwas'
import { create as disordernetwork } from './disordernetwork'
import { create as dosage } from './dosage'
import { create as doubling } from './doubling'
import { create as familial } from './familial'
import { create as genepairs } from './genepairs'
import { create as heparaft } from './heparaft'
import { create as idap } from './idap'
import { create as igf2bp } from './igf2bp'
import { create as longread } from './longread'
import { create as lungcancer } from './lungcancer'
import { create as multiomics } from './multiomics'
import { create as nocap } from './nocap'
import { create as noncoding } from './noncoding'
import { create as promoterrisk } from './promoterrisk'
import { create as regulators } from './regulators'
import { create as regvariants } from './regvariants'
import { create as reportprofile } from './reportprofile'
import { create as sexdiff } from './sexdiff'
import { create as tandemrepeat } from './tandemrepeat'
import { create as als } from './als'
import { create as usp15 } from './usp15'
import { create as virtualcell } from './virtual-cell'
import { create as vpa } from './vpa'
import { create as ythdf } from './ythdf'
import { create as wgsframework } from './wgsframework'
import { create as exomepathways } from './exomepathways'

/** The four research areas (keys are their ids) and the scenes made for single papers. */
const SIMULATIONS = {
  virtualcell,
  noncoding,
  autism,
  multiomics,
  nocap,
  longread,
  annflux,
  dosage,
  annq,
  familial,
  alzheimer,
  sexdiff,
  lungcancer,
  regulators,
  doubling,
  brainatlas,
  tandemrepeat,
  cwas,
  anndna,
  vpa,
  genepairs,
  igf2bp,
  ythdf,
  brainvar,
  regvariants,
  promoterrisk,
  wgsframework,
  exomepathways,
  disordernetwork,
  als,
  usp15,
  heparaft,
  reportprofile,
  idap,
  cerebellum,
}

export type SceneId = keyof typeof SIMULATIONS

/** A new scene. The same seed always gives the same scene. */
export function createScene(id: SceneId, seed: number): Scene {
  return SIMULATIONS[id](seeded(seed))
}
