import crypto from 'node:crypto';
import { Router } from 'express';
import { hashOwnerToken } from '../actionCentre/caseManager.js';
import { config } from '../config.js';

function constantTimeEqual(a, b) {
  const s1 = String(a || '');
  const s2 = String(b || '');
  if (!s1 || s1.length !== s2.length) return false;
  return crypto.timingSafeEqual(Buffer.from(s1), Buffer.from(s2));
}

export function sanitizeReturnTo(raw) {
  const value = String(raw || '').trim();
  if (!value || value.startsWith('//') || !/^\/[a-zA-Z0-9/_-]*$/.test(value)) {
    return '/';
  }
  return value;
}

export function getGoogleOAuthConfig() {
  const clientId = (process.env.GOOGLE_CLIENT_ID || config.googleClientId || '').trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || config.googleClientSecret || '').trim();
  const sessionSecret = (
    process.env.AUTH_SESSION_SECRET ||
    process.env.HAQ_ADMIN_TOKEN ||
    config.authSessionSecret ||
    ''
  ).trim();
  return { clientId, clientSecret, sessionSecret };
}

export function signGoogleSessionToken(payloadObj, secret) {
  if (!secret) return '';
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
  return `${payloadB64}.${sig}`;
}

export function verifyGoogleSessionToken(token, secret) {
  if (!secret || !token || !token.includes('.')) return null;
  const [payloadB64, sig] = token.split('.');
  if (!payloadB64 || !sig) return null;
  const expected = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
  if (!constantTimeEqual(sig, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (data?.exp && Date.now() > Number(data.exp)) return null;
    return data;
  } catch {
    return null;
  }
}

function getCookieValue(req, name) {
  const raw = (req.get?.('cookie') || req.headers?.cookie || '').trim();
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return '';
      }
    }
  }
  return '';
}

export function getGoogleSessionFromReq(req, secretOverride) {
  const secret = (secretOverride ?? getGoogleOAuthConfig().sessionSecret ?? '').trim();
  if (!secret) return null;
  const cookieVal = getCookieValue(req, 'haq_session');
  if (!cookieVal) return null;
  return verifyGoogleSessionToken(cookieVal, secret);
}

function buildCookieString(name, value, { path = '/', maxAgeSeconds, isHttps }) {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    `Path=${path}`,
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

function resolveOrigin(req) {
  const forwardedProto = (req.get?.('x-forwarded-proto') || '').split(',')[0].trim();
  const proto = forwardedProto || req.protocol || 'http';
  const host = req.get?.('x-forwarded-host') || req.get?.('host') || '127.0.0.1:4000';
  return `${proto}://${host}`;
}

export function isCsrfOriginValid(req) {
  const method = String(req.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }

  const secFetchSite = String(req.get?.('sec-fetch-site') || '').trim().toLowerCase();
  if (secFetchSite === 'cross-site') {
    return false;
  }

  const allowed = new Set([resolveOrigin(req)]);
  const extra = String(process.env.CORS_ORIGIN || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const item of extra) allowed.add(item);

  const origin = String(req.get?.('origin') || '').trim();
  if (origin) {
    return allowed.has(origin);
  }

  const referer = String(req.get?.('referer') || '').trim();
  if (referer) {
    try {
      return allowed.has(new URL(referer).origin);
    } catch {
      return false;
    }
  }

  return true;
}

export function verifyCsrfOrigin(req, res, next) {
  if (!isCsrfOriginValid(req)) {
    return res.status(403).json({
      error: 'Cross-origin state-changing request blocked.',
      code: 'CSRF_ORIGIN_MISMATCH',
    });
  }
  return next();
}

export function createGoogleAuthRouter() {
  const router = Router();

  router.get('/me', (req, res) => {
    const { clientId, clientSecret, sessionSecret } = getGoogleOAuthConfig();
    const session = getGoogleSessionFromReq(req, sessionSecret);
    return res.json({
      authenticated: Boolean(session?.sub),
      googleConfigured: Boolean(clientId && clientSecret && sessionSecret),
      user: session?.sub
        ? {
            sub: session.sub,
            email: session.email || null,
            name: session.name || null,
            picture: session.picture || null,
          }
        : null,
    });
  });

  router.post('/logout', verifyCsrfOrigin, (req, res) => {
    const origin = resolveOrigin(req);
    const isHttps = origin.startsWith('https://');
    res.setHeader(
      'Set-Cookie',
      buildCookieString('haq_session', '', { path: '/', maxAgeSeconds: 0, isHttps }),
    );
    return res.json({ ok: true });
  });

  router.get('/google/start', (req, res) => {
    const { clientId, clientSecret, sessionSecret } = getGoogleOAuthConfig();
    if (!clientId || !clientSecret || !sessionSecret) {
      return res.status(503).json({
        error: 'Google OAuth is not configured yet. Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and AUTH_SESSION_SECRET.',
      });
    }

    const origin = resolveOrigin(req);
    const isHttps = origin.startsWith('https://');
    const returnTo = sanitizeReturnTo(req.query?.return_to);
    const mode = req.query?.mode === 'popup' ? 'popup' : 'redirect';
    const nonce = crypto.randomBytes(16).toString('hex');
    const redirectUri = `${origin}/api/v1/auth/google/callback`;
    const state = signGoogleSessionToken(
      { nonce, returnTo, mode, exp: Date.now() + 10 * 60 * 1000 },
      sessionSecret,
    );

    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authUrl.searchParams.set('client_id', clientId);
    authUrl.searchParams.set('redirect_uri', redirectUri);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', 'openid email profile');
    authUrl.searchParams.set('state', state);
    authUrl.searchParams.set('prompt', 'select_account');

    res.setHeader(
      'Set-Cookie',
      buildCookieString('haq_oauth_state', nonce, {
        path: '/api/v1/auth/google/callback',
        maxAgeSeconds: 600,
        isHttps,
      }),
    );
    return res.redirect(302, authUrl.toString());
  });

  router.get('/google/callback', async (req, res) => {
    const { clientId, clientSecret, sessionSecret } = getGoogleOAuthConfig();
    const origin = resolveOrigin(req);
    const isHttps = origin.startsWith('https://');
    const clearOauthCookie = buildCookieString('haq_oauth_state', '', {
      path: '/api/v1/auth/google/callback',
      maxAgeSeconds: 0,
      isHttps,
    });

    const code = String(req.query?.code || '');
    const state = String(req.query?.state || '');
    const cookieNonce = getCookieValue(req, 'haq_oauth_state');
    const verifiedState = verifyGoogleSessionToken(state, sessionSecret);
    const returnTo = sanitizeReturnTo(verifiedState?.returnTo);
    const mode = verifiedState?.mode === 'popup' ? 'popup' : 'redirect';
    const csrfOk = Boolean(
      verifiedState?.nonce && cookieNonce && constantTimeEqual(cookieNonce, verifiedState.nonce),
    );

    if (!clientId || !clientSecret || !sessionSecret || !code || !csrfOk) {
      res.setHeader('Set-Cookie', clearOauthCookie);
      return res.redirect(302, `${origin}${returnTo}?auth=error`);
    }

    try {
      const redirectUri = `${origin}/api/v1/auth/google/callback`;
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }),
      });
      if (!tokenRes.ok) {
        res.setHeader('Set-Cookie', clearOauthCookie);
        return res.redirect(302, `${origin}${returnTo}?auth=error`);
      }

      const tokenData = await tokenRes.json();
      const userRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      if (!userRes.ok) {
        res.setHeader('Set-Cookie', clearOauthCookie);
        return res.redirect(302, `${origin}${returnTo}?auth=error`);
      }

      const profile = await userRes.json();
      if (!profile?.sub) {
        res.setHeader('Set-Cookie', clearOauthCookie);
        return res.redirect(302, `${origin}${returnTo}?auth=error`);
      }

      const sessionToken = signGoogleSessionToken(
        {
          sub: profile.sub,
          email: profile.email || null,
          name: profile.name || null,
          picture: profile.picture || null,
          exp: Date.now() + 30 * 24 * 60 * 60 * 1000,
        },
        sessionSecret,
      );

      res.setHeader('Set-Cookie', [
        buildCookieString('haq_session', sessionToken, {
          path: '/',
          maxAgeSeconds: 30 * 24 * 60 * 60,
          isHttps,
        }),
        clearOauthCookie,
      ]);

      const successUrl = `${origin}${returnTo}?auth=success`;
      if (mode === 'popup') {
        const html = `<!doctype html><html><head><meta charset="utf-8"><title>Signed in</title></head><body><script>try{if(window.opener){window.opener.postMessage({type:'haq:google-auth-success'},window.location.origin);window.close();}else{window.location.replace(${JSON.stringify(successUrl)});}}catch(e){window.location.replace(${JSON.stringify(successUrl)});}</script><p>Signed in with Google. You may close this window.</p></body></html>`;
        return res.status(200).type('html').send(html);
      }
      return res.redirect(302, successUrl);
    } catch {
      res.setHeader('Set-Cookie', clearOauthCookie);
      return res.redirect(302, `${origin}${returnTo}?auth=error`);
    }
  });

  return router;
}

/**
 * Citizen identity middleware for Action Centre `/cases` routes.
 * Enforces verified Google OAuth `haq_session` cookie and CSRF origin checks.
 */
export function requireCitizenIdentity() {
  return (req, res, next) => {
    if (!isCsrfOriginValid(req)) {
      return res.status(403).json({
        error: 'Cross-origin state-changing request blocked.',
        code: 'CSRF_ORIGIN_MISMATCH',
      });
    }

    const googleSession = getGoogleSessionFromReq(req);
    if (!googleSession?.sub) {
      return res.status(401).json({
        error: 'Sign in with Google is required to access or save private cloud cases.',
        code: 'GOOGLE_AUTH_REQUIRED',
      });
    }

    req.citizenOwner = {
      mode: 'google-session',
      uid: googleSession.sub,
      authMethod: 'google-cookie',
    };
    req.citizenOwnerKey = hashOwnerToken(`google:${googleSession.sub}`);
    return next();
  };
}
