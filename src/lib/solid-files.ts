import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import type { SolidFiles } from '@/lib/simulations/solid'

const DIR = path.join(process.cwd(), 'public', 'sims')

/** The C++ picture of a scene, if it has one. The version in the address changes with the file. */
export function getSolid(scene: string): { files: SolidFiles; at: number[] } | null {
  const wasm = path.join(DIR, `${scene}.wasm`)
  if (!fs.existsSync(wasm)) return null
  const version = createHash('sha256').update(fs.readFileSync(wasm)).digest('hex').slice(0, 8)
  return {
    files: { wasm: `/sims/${scene}.wasm?v=${version}`, still: `/sims/${scene}.png?v=${version}` },
    at: JSON.parse(fs.readFileSync(path.join(DIR, `${scene}.json`), 'utf8')),
  }
}
