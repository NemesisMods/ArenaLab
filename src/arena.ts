import { ADDON_EXT, ARENA_EXT, type Package, readPackage } from '@nemesismods/workspace'
import { unzipSync } from 'fflate'

export const EXTS = [ARENA_EXT, ADDON_EXT]
export const MAX_ARENAS = 17 // 2 x 12 venue grid, minus the 7 originals
export const FIRST_STAGE = 8

export type Checked = { ok: true; package: Package } | { ok: false; problems: string[] }

export async function check(file: string, data: Uint8Array): Promise<Checked> {
  const ext = EXTS.find((e) => file.toLowerCase().endsWith(e))
  if (!ext) return { ok: false, problems: [`only ${EXTS.join(' and ')} files can be added`] }
  let members
  try { members = unzipSync(data) } catch { return { ok: false, problems: ['not a zip file'] } }
  const r = await readPackage(members)
  if (!r.ok) return r
  const want = r.package.format === 'imperfectarena' ? ARENA_EXT : ADDON_EXT
  if (ext !== want) return { ok: false, problems: [`this is an ${r.package.format} package: rename it to end in ${want}`] }
  return r
}

export const keyOf = (p: Package) => (p.format === 'imperfectarena' ? p.internal_name : p.id)

// add-on ids an arena needs that aren't on the add-on list
export function missingAddons(arena: Package, addons: Package[]): string[] {
  if (arena.format !== 'imperfectarena') return []
  const have = new Set(addons.map(keyOf))
  return arena.addons.filter((a) => !have.has(a))
}