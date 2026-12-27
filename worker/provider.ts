import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose'
import { email, requireThat } from '../shared/validate.ts'
import { cookie, digest, randomToken, setCookie, type Context } from './http.ts'

export type Identity =
  { kind: 'google'; subject: string; email: string } | { kind: 'demo'; role: 'user' | 'admin' }
export interface Provider {
  start(ctx: Context): Promise<{ url: string; cookie: string }>
  finish(ctx: Context): Promise<Identity>
}

const handshake = '__Host-vt-handshake'
export const endHandshake = () => setCookie(handshake, '', 0)
const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'), {
  cacheMaxAge: 10 * 60 * 1000,
})

function client({ env, demo }: Context) {
  requireThat(
    !demo &&
      env.ENVIRONMENT === 'production' &&
      env.GOOGLE_CLIENT_ID &&
      env.GOOGLE_CLIENT_SECRET &&
      env.APP_ORIGIN,
    'Google sign-in is unavailable. You can still browse.',
    503,
  )
  return {
    client_id: env.GOOGLE_CLIENT_ID,
    client_secret: env.GOOGLE_CLIENT_SECRET,
    redirect_uri: env.APP_ORIGIN + '/api/auth/google/callback',
  }
}

// Injectable keys and transport keep integration tests fully local.
export function googleProvider(
  keys: JWTVerifyGetKey = googleKeys,
  send: typeof fetch = fetch,
): Provider {
  return {
    async start(ctx) {
      const { client_id, redirect_uri } = client(ctx)
      const state = randomToken(),
        nonce = randomToken(),
        verifier = randomToken()
      const options = new URLSearchParams({
        client_id,
        redirect_uri,
        response_type: 'code',
        scope: 'openid email',
        state,
        nonce,
        code_challenge: await digest(verifier),
        code_challenge_method: 'S256',
        prompt: 'select_account',
      })
      return {
        url: 'https://accounts.google.com/o/oauth2/v2/auth?' + options,
        cookie: setCookie(handshake, [state, nonce, verifier].join('.'), 600),
      }
    },
    async finish(ctx) {
      const credentials = client(ctx)
      const { searchParams } = ctx.url
      const [state, nonce, verifier] = cookie(ctx.request, handshake).split('.')
      const code = searchParams.get('code')
      requireThat(
        state &&
          nonce &&
          verifier &&
          code &&
          state === searchParams.get('state') &&
          !searchParams.has('error'),
        'Restart sign-in.',
      )
      const exchange = await send('https://oauth2.googleapis.com/token', {
        method: 'POST',
        body: new URLSearchParams({
          ...credentials,
          code,
          code_verifier: verifier,
          grant_type: 'authorization_code',
        }),
        redirect: 'error',
      })
      requireThat(exchange.ok, 'Google declined sign-in.')
      const data = (await exchange.json()) as { id_token?: string }
      requireThat(data.id_token, 'Google could not verify the account.')
      const { payload } = await jwtVerify(data.id_token, keys, {
        algorithms: ['RS256'],
        issuer: ['https://accounts.google.com', 'accounts.google.com'],
        audience: credentials.client_id,
        requiredClaims: ['sub', 'exp', 'iat', 'nonce', 'email', 'email_verified'],
        maxTokenAge: '10m',
        currentDate: new Date(ctx.now),
      })
      requireThat(
        payload.nonce === nonce &&
          payload.sub &&
          payload.email_verified === true &&
          (!payload.azp || payload.azp === credentials.client_id) &&
          (!Array.isArray(payload.aud) ||
            payload.aud.length === 1 ||
            payload.azp === credentials.client_id),
        'Verification did not match this sign-in.',
      )
      return { kind: 'google', email: email(payload.email), subject: payload.sub }
    },
  }
}
