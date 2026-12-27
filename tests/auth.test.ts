import test from 'node:test'
import type { Account } from '../shared/types.ts'
import assert from 'node:assert/strict'
import { generateKeyPair, SignJWT } from 'jose'
import { account, authentication, authorize, session } from '../worker/auth.ts'
import { googleProvider } from '../worker/provider.ts'
import { demoAllowed, digest, guardWrite, safeOrigin } from '../worker/http.ts'
import { database, request, appOrigin, origin, now } from './db.ts'

test('demo route requires an explicitly local environment AND a loopback URL', async () => {
  const { env, db } = database(true)
  assert.equal(demoAllowed(env, new URL(origin)), false)
  assert.equal(safeOrigin({ ...env, ENVIRONMENT: 'local' }, new URL(appOrigin)), false)
  assert.equal(safeOrigin(env, new URL('https://localhost.example.invalid')), false)
  assert.equal(safeOrigin(env, new URL(appOrigin)), true)
  for (const url of [origin, appOrigin]) {
    await assert.rejects(
      authentication(
        request(env, '/api/auth/demo', 'POST', { role: 'admin', ageConfirmed: true }, {}, now, url),
      ),
      { status: 404 },
    )
  }
  assert.equal(db.prepare('SELECT count(*) AS n FROM sessions').get()?.n, 0)
})
test('demo age notice, secure opaque sessions, write protection, expiry and revocation', async () => {
  const { env, db } = database()
  await assert.rejects(authentication(request(env, '/api/auth/demo', 'POST', { role: 'user' })), {
    status: 400,
  })
  const login = await authentication(
    request(env, '/api/auth/demo', 'POST', { role: 'user', ageConfirmed: true }),
  )
  const header = login.headers.get('Set-Cookie')!
  assert.match(header, /HttpOnly; Secure; SameSite=Lax/)
  assert.match(header, /^__Host-/)
  const Cookie = header.split(';')[0]
  const saved = db.prepare('SELECT * FROM sessions').get()!
  const token = Cookie.split('=')[1]
  assert.notEqual(saved.tokenHash, token)
  assert.equal(saved.tokenHash, await digest(token))
  const me = await (await account(request(env, '/api/me', 'GET', null, { Cookie }))).json()
  assert.equal((me as Account).user?.role, 'user')
  assert.equal(
    await session(request(env, '/api/me', 'GET', null, { Cookie }, Number(saved.expiresAt))),
    null,
  )
  const bad = request(env, '/api/auth/logout', 'POST', null, { Cookie })
  await assert.rejects(authorize(bad), { status: 403 })
  await assert.rejects(authorize(bad, true), { status: 403 })
  for (const headers of [
    { Origin: appOrigin },
    { 'X-VT-Request': '' },
    { 'Sec-Fetch-Site': 'cross-site' },
    { 'Content-Type': 'text/plain' },
  ] as Record<string, string>[]) {
    assert.throws(() => guardWrite(request(env, '/api/me', 'PATCH', null, headers)))
  }
  const logout = await authentication(
    request(env, '/api/auth/logout', 'POST', null, { Cookie, 'X-VT-CSRF': (me as Account).csrf! }),
  )
  assert.match(logout.headers.get('Set-Cookie')!, /Max-Age=0/)
  assert.equal(await session(request(env, '/api/me', 'GET', null, { Cookie })), null)
})
test('offline Google flow verifies signature, nonce, subject, audience, issuer, state, PKCE and verified email', async () => {
  const { env, db } = database(true)
  const { publicKey, privateKey } = await generateKeyPair('RS256')
  const issued = now / 1000
  let claims: Record<string, unknown> = {}
  let exchanges = 0
  let challenge = ''
  const provider = googleProvider(
    async () => publicKey,
    async (input, init) => {
      exchanges++
      assert.equal(input, 'https://oauth2.googleapis.com/token')
      const form = init!.body as URLSearchParams
      assert.equal(form.get('redirect_uri'), appOrigin + '/api/auth/google/callback')
      assert.equal(await digest(form.get('code_verifier')!), challenge)
      const token = await new SignJWT(claims).setProtectedHeader({ alg: 'RS256' }).sign(privateKey)
      return Response.json({ id_token: token })
    },
  )
  const start = await authentication(
    request(env, '/api/auth/google', 'POST', { ageConfirmed: true }),
    provider,
  )
  const params = new URL(((await start.json()) as { url: string }).url).searchParams
  challenge = params.get('code_challenge')!
  assert.equal(params.get('scope'), 'openid email')
  assert.equal(params.get('code_challenge_method'), 'S256')
  const headers = { Cookie: start.headers.get('Set-Cookie')!.split(';')[0] }
  const callback = '/api/auth/google/callback?code=local-test&state='
  const path = callback + params.get('state')
  const good = {
    iat: issued,
    exp: issued + 600,
    iss: 'https://accounts.google.com',
    aud: 'test-client',
    sub: '1234',
    nonce: params.get('nonce'),
    email: 'fixture@example.invalid',
    email_verified: true,
  }
  await assert.rejects(provider.finish(request(env, callback + 'invalid', 'GET', null, headers)))
  assert.equal(exchanges, 0)
  for (const invalid of [
    { nonce: 'wrong' },
    { email_verified: false },
    { sub: '' },
    { iss: appOrigin },
    { aud: 'other' },
    { azp: 'other' },
    { exp: issued - 1 },
  ]) {
    claims = { ...good, ...invalid }
    await assert.rejects(provider.finish(request(env, path, 'GET', null, headers)))
  }
  claims = good
  const response = await authentication(request(env, path, 'GET', null, headers), provider)
  assert.equal(response.headers.get('Location'), '/?signin=ok')
  assert.equal(db.prepare('SELECT role FROM users').get()?.role, 'user')
  assert.equal(db.prepare('SELECT googleSub FROM users').get()?.googleSub, '1234')
  assert.equal(db.prepare('SELECT count(*) AS n FROM sessions').get()?.n, 1)
})
