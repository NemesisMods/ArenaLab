import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { manifestFiles, type Members } from '@nemesismods/workspace'
import { strToU8, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { check, missingAddons } from '../src/arena'

const STAGE = 'TEXT\tROOF\r\nPREVIEW\tRoof_p.big\r\nLOADPIC\tRoof_l.big\r\nTHUMB\tRoof_t.xtile\r\nMISSION\tMP_ROOF\tRoof\tRoof_MP\r\nLOADSCREEN\tRoof\r\nENDMISSION'

async function zip(format: string, head: string, meta: object, files: Members) {
  return zipSync({ 'manifest.json': strToU8(JSON.stringify({ format, version: 1, [head]: meta, files: await manifestFiles(files) })), ...files })
}
const arena = (addons: string[] = []) => zip('imperfectarena', 'arena', { internal_name: 'Roof', display_name: 'ROOFTOPS', author: 'A', requires_turlin: 190, addons }, {
  'Stages/Roof.stage': strToU8(STAGE), 'Stages/Roof_p.big': Uint8Array.of(1), 'Stages/Roof_l.big': Uint8Array.of(2), 'Stages/Roof_t.xtile': Uint8Array.of(3),
})
const addon = () => zip('imperfectaddon', 'addon', { id: 'chairs', display_name: 'Chairs', author: 'A', requires_turlin: 190 }, { 'turlin_chairkit.bin': Uint8Array.of(1) })

describe('package files', () => {
  it('reads arenas and add-ons', async () => {
    const a = await check('roof.imperfectarena', await arena())
    expect(a.ok && a.package.display_name).toBe('ROOFTOPS')
    const b = await check('Chairs.IMPERFECTADDON', await addon())
    expect(b.ok && b.package.format).toBe('imperfectaddon')
  })

  it('refuses other files, broken zips and the wrong extension', async () => {
    expect(await check('roof.zip', await arena())).toEqual({ ok: false, problems: ['only .imperfectarena and .imperfectaddon files can be added'] })
    expect(await check('broken.imperfectarena', Uint8Array.of(1, 2, 3))).toEqual({ ok: false, problems: ['not a zip file'] })
    expect(await check('chairs.imperfectarena', await addon())).toEqual({ ok: false, problems: ['this is an imperfectaddon package: rename it to end in .imperfectaddon'] })
    const bad = await check('old.imperfectarena', zipSync({ 'manifest.json': strToU8('{"display_name":"Docks"}') }))
    expect(bad.ok).toBe(false)
  })

  it('names the add-ons an arena needs that are not on the list', async () => {
    const a = await check('roof.imperfectarena', await arena(['chairs', 'blood']))
    const b = await check('chairs.imperfectaddon', await addon())
    if (!a.ok || !b.ok) throw new Error('packages did not read')
    expect(missingAddons(a.package, [b.package])).toEqual(['blood'])
    expect(missingAddons(b.package, [])).toEqual([])
  })

  const dir = process.env.ARENALAB_PACKAGES
  it.skipIf(!dir)('reads every package in ARENALAB_PACKAGES', async () => {
    const names = readdirSync(dir!).filter((f) => /\.imperfect(arena|addon)$/i.test(f))
    expect(names.length).toBeGreaterThan(0)
    for (const f of names) expect(await check(f, readFileSync(join(dir!, f))), f).toMatchObject({ ok: true })
  })
})