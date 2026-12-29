import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { STORE_V2_FIXTURES } from './fixtures/storeV2Fixtures.js'
import { accountStateFromGuest } from './storeMigration.js'

// Use the real save logic with no network client or account credentials.
const compiled = await build({
  entryPoints: ['src/lib/sync.js'], bundle: true, write: false, format: 'esm', platform: 'node',
  define: { 'import.meta.env': '{}' },
  plugins: [{ name: 'offline-sync', setup(builder) {
    builder.onResolve({ filter: /\/supabase\.js$/ }, () => ({ path: 'client', namespace: 'fixture' }))
    builder.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({
      contents: 'export const supabase = globalThis.testClient, getAuthRedirectUrl = () => null',
    }))
  } }],
})
const writes = []
const user = { data: { user: { id: 'test' } } }
const client = {
  auth: { getUser: async () => user },
  from: () => ({ upsert: async () => ({}) }),
  async rpc(name, args) {
    if (name === 'save_tracker_changes') writes.push(args.changes)
    if (name === 'save_rules_result' && this.failRules) return { error: { message: 'Rules unavailable' }, status: 503 }
    return { data: {} }
  },
}
globalThis.testClient = client
const { pushToSupabase, mergeLoadedHistorySnapshot, clearSyncCache } =
  await import(`data:text/javascript;base64,${Buffer.from(compiled.outputFiles[0].text).toString('base64')}`)
delete globalThis.testClient

const initial = { answers: {}, dailyLogs: { '2025-06-08': { pain: 3 } }, periodLogs: {} }
const save = state => pushToSupabase('test', state)

for (const { name, state } of [...STORE_V2_FIXTURES, {
  name: 'current guest',
  state: {
    version: 3,
    dailyLogs: { '2026-12-05': { checkinCompleted: true, pain: 6, medicineTaken: false, safetyConcern: true } },
  },
}]) {
  test(`first account sync preserves observations without local pain scores for ${name}`, async () => {
    clearSyncCache()
    const account = accountStateFromGuest(state, 'test', 'guest@example.invalid')
    const localLogs = structuredClone(account.dailyLogs)
    await save(account)
    const sent = writes.at(-1).dailyLogs
    assert.deepEqual(account.dailyLogs, localLogs)
    assert.deepEqual(Object.keys(sent), Object.keys(state.dailyLogs))
    for (const [date, original] of Object.entries(state.dailyLogs)) {
      assert.equal(Object.hasOwn(sent[date], 'painNrs'), false)
      for (const [field, value] of Object.entries(original)) assert.deepEqual(sent[date][field], value)
    }

    // A freshly loaded account lacks the device-only score. Neither direction
    // of that difference should produce an edit or deletion.
    await save({ ...account, dailyLogs: sent })
    assert.deepEqual(writes.at(-1), {})
    await save(account)
    assert.deepEqual(writes.at(-1), {})
  })
}

test('a history page arriving during a write is never deleted or resubmitted', async () => {
  clearSyncCache()
  await save(initial)
  const next = { ...initial, dailyLogs: {} }
  const inFlight = save(next)
  const older = {
    dailyLogs: { '2023-12-15': { pain: 0 } },
    periodLogs: { '2023-12-15': { period: true, status: 'continued' } },
  }
  mergeLoadedHistorySnapshot('test', older)
  await inFlight
  assert.deepEqual(writes.at(-1), { dailyLogs: { '2025-06-08': null } })
  await save({ ...next, ...older })
  assert.deepEqual(writes.at(-1), {})
})

test('undo after the tracker committed still works when the subsequent rules write failed', async () => {
  clearSyncCache()
  await save(initial)
  client.failRules = true
  try {
    await assert.rejects(save({ ...initial, dailyLogs: {} }), /Rules unavailable/)
  } finally {
    client.failRules = false
  }
  await save(initial)
  assert.deepEqual(writes.at(-1), { dailyLogs: initial.dailyLogs })
})

test('a sign-out during the account check cancels the pending write', async () => {
  const before = writes.length
  const inFlight = save(initial)
  clearSyncCache()
  await assert.rejects(inFlight, /Sign in again/)
  assert.equal(writes.length, before)
})
