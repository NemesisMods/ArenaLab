import { type Entry, getList, type ListKey, newId, type Package, setList, subscribe } from '@nemesismods/workspace'
import { useEffect, useRef, useState } from 'react'
import { type Checked, check, EXTS, FIRST_STAGE, keyOf, MAX_ARENAS, missingAddons } from './arena'

export default function App() {
  const [arenas, setArenas] = useState<Entry[]>([])
  const [addons, setAddons] = useState<Entry[]>([])
  const [checked, setChecked] = useState<Record<string, Checked>>({})
  const [message, setMessage] = useState<string | null>(null)
  const [over, setOver] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const pending = useRef(new Set<string>())
  const room = MAX_ARENAS - arenas.length

  useEffect(() => {
    const watch = (key: ListKey, set: (e: Entry[]) => void) => {
      const load = () => void getList(key).then(set, (e) => setMessage(String(e)))
      load()
      return subscribe(key, load)
    }
    const stops = [watch('arenas', setArenas), watch('addons', setAddons)]
    return () => stops.forEach((s) => s())
  }, [])

  useEffect(() => {
    const todo = [...arenas, ...addons].filter((e) => !checked[e.id] && !pending.current.has(e.id))
    if (!todo.length) return
    todo.forEach((e) => pending.current.add(e.id))
    void Promise.all(todo.map(async (e) => [e.id, await check(e.source, e.bytes)] as const))
      .then((done) => setChecked((c) => ({ ...c, ...Object.fromEntries(done) })))
  }, [arenas, addons, checked])

  const pkg = (e: Entry): Package | null => { const c = checked[e.id]; return c?.ok ? c.package : null }
  const addonPkgs = addons.map(pkg).filter((p): p is Package => !!p)

  const save = (key: ListKey, set: (e: Entry[]) => void, next: Entry[]) => {
    set(next)
    setList(key, next).catch((e) => setMessage(String(e)))
  }
  const saveArenas = (next: Entry[]) => save('arenas', setArenas, next)
  const saveAddons = (next: Entry[]) => save('addons', setAddons, next)

  const add = async (files: File[]) => {
    const notes: string[] = []
    const newArenas: Entry[] = []
    const newAddons: Entry[] = []
    const keys = new Set([...arenas, ...addons].map(pkg).filter((p): p is Package => !!p).map((p) => `${p.format}:${keyOf(p)}`))
    const seen: Record<string, Checked> = {}
    for (const f of files) {
      const bytes = new Uint8Array(await f.arrayBuffer())
      const c = await check(f.name, bytes)
      if (!c.ok) { notes.push(`${f.name}: ${c.problems.join('; ')}.`); continue }
      const key = `${c.package.format}:${keyOf(c.package)}`
      if (keys.has(key)) { notes.push(`${f.name}: ${c.package.display_name} is already on the list.`); continue }
      const isArena = c.package.format === 'imperfectarena'
      if (isArena && newArenas.length >= room) { notes.push(`${f.name}: the list holds ${MAX_ARENAS} arenas.`); continue }
      keys.add(key)
      const entry = { id: newId(), name: c.package.display_name, source: f.name, bytes }
      seen[entry.id] = c;
      (isArena ? newArenas : newAddons).push(entry)
    }
    setChecked((c) => ({ ...c, ...seen }))
    if (newArenas.length) saveArenas([...arenas, ...newArenas])
    if (newAddons.length) saveAddons([...addons, ...newAddons])
    setMessage(notes.length ? notes.join(' ') : null)
  }

  const move = (i: number, d: number) => {
    const j = i + d
    if (j < 0 || j >= arenas.length) return
    const next = [...arenas];
    [next[i], next[j]] = [next[j], next[i]]
    saveArenas(next)
  }

  const details = (e: Entry) => {
    const c = checked[e.id]
    if (!c) return <span className="muted">checking...</span>
    if (!c.ok) return <span className="bad">{c.problems.join('; ')}</span>
    return <span className="muted">by {c.package.author}{c.package.description ? `: ${c.package.description}` : ''}</span>
  }
  const needs = (e: Entry) => {
    const p = pkg(e)
    if (!p) return null
    const missing = missingAddons(p, addonPkgs)
    return (
      <>
        <span className="muted">Turlin v{p.requires_turlin}</span>
        {p.format === 'imperfectarena' && p.addons.map((a) => (
          <span key={a} className={missing.includes(a) ? 'warn' : 'muted'} title={missing.includes(a) ? 'Add this add-on too' : undefined}>, {a}{missing.includes(a) ? ' (missing)' : ''}</span>
        ))}
      </>
    )
  }

  return (
    <main className="arena-lab">
      <header>
        <h1>Arena Lab</h1>
        <p className="muted">Ready-made arenas, in the order they take the stage slots after the 7 originals, and the add-ons they use. Lab Builder puts them into a port.</p>
      </header>
      <div
        className={`card drop ${over ? 'over' : ''}`}
        onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true) } }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void add([...e.dataTransfer.files]) }}
      >
        <p>Drop {EXTS.join(' or ')} files here, or</p>
        <button onClick={() => input.current?.click()}>Add files...</button>
        <input ref={input} type="file" accept={EXTS.join(',')} multiple hidden onChange={(e) => { void add([...(e.target.files ?? [])]); e.target.value = '' }} />
      </div>
      {message && <p className="bad">{message}</p>}
      <h2>Arenas <span className="muted">{arenas.length} of {MAX_ARENAS}</span></h2>
      {arenas.length === 0 ? <p className="muted">None yet.</p> : (
        <table>
          <thead><tr><th>Stage</th><th>Arena</th><th>Needs</th><th /></tr></thead>
          <tbody>
            {arenas.map((a, i) => (
              <tr key={a.id}>
                <td className="muted">{FIRST_STAGE + i}</td>
                <td>{a.name} <span className="muted">({a.source})</span><br /><small>{details(a)}</small></td>
                <td className="needs">{needs(a)}</td>
                <td className="actions">
                  <button aria-label="Move up" onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
                  <button aria-label="Move down" onClick={() => move(i, 1)} disabled={i === arenas.length - 1}>↓</button>
                  <button aria-label="Remove" onClick={() => saveArenas(arenas.filter((_, k) => k !== i))}>✕</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <h2>Add-ons <span className="muted">{addons.length}</span></h2>
      {addons.length === 0 ? <p className="muted">None yet.</p> : (
        <table>
          <thead><tr><th>Add-on</th><th>Needs</th><th /></tr></thead>
          <tbody>
            {addons.map((a, i) => (
              <tr key={a.id}>
                <td>{a.name} <span className="muted">({a.source})</span><br /><small>{details(a)}</small></td>
                <td className="needs">{needs(a)}</td>
                <td className="actions">
                  <button aria-label="Remove" onClick={() => saveAddons(addons.filter((_, k) => k !== i))}>✕</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  )
}