import assert from 'node:assert/strict'

import { assertLocalSupabaseUrl } from './lib/local-target.mjs'

const accepted = [
  'http://localhost:54321',
  'http://127.0.0.1:54321',
  'http://[::1]:54321',
  'https://localhost:54321',
]

const rejected = [
  'https://example.supabase.co',
  'https://abcdefghijklmnop.supabase.co',
  'http://192.168.1.10:54321',
  'http://0.0.0.0:54321',
  'http://localhost.evil.example:54321',
  'http://127.0.0.1.evil.example:54321',
  'ftp://localhost:54321',
  'not-a-url',
  '',
]

for (const url of accepted) {
  assert.doesNotThrow(() => assertLocalSupabaseUrl(url), `Debe aceptar ${url}`)
}

for (const url of rejected) {
  assert.throws(() => assertLocalSupabaseUrl(url), `Debe rechazar ${url}`)
}

console.log(`Guard local EV-01: ${accepted.length + rejected.length} casos correctos.`)
