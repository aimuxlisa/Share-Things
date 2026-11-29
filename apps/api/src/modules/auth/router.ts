import {
  googleAuthSchema,
  loginSchema,
  passwordSchema,
  registerSchema,
  telegramAuthSchema,
} from '@sharethings/shared';
import { Router, type CookieOptions, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { currentUser, requireAuth, requireCsrfHeader } from '../../lib/auth';
import { AppError, badRequest, parse } from '../../lib/errors';
import * as auth from './service';
import { REFRESH_TTL_MS } from './tokens';

export const REFRESH_COOKIE = 'st_refresh';

export function authRouter(deps: auth.AuthDeps) {
  const r = Router();
  const authed = requireAuth(deps.prisma, deps.env.JWT_ACCESS_SECRET);

  // Cookie живёт только на путях /auth: на другие запросы не уходит (SPEC § 6).
  const cookie: CookieOptions = {
    httpOnly: true,
    secure: deps.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/v1/auth',
    maxAge: REFRESH_TTL_MS,
  };

  const send = (res: Response, s: auth.Session, status = 200) => {
    res.cookie(REFRESH_COOKIE, s.refreshToken, cookie);
    res.status(status).json({ data: { accessToken: s.accessToken, user: s.user } });
  };

  // Вход и регистрация: 10 запросов в минуту с IP (SPEC § 11).
  const limiter = rateLimit({
    windowMs: 60_000,
    limit: deps.env.NODE_ENV === 'test' ? 1000 : 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) =>
      res.status(429).json({
        error: { code: 'RATE_LIMIT', message: 'Слишком много попыток, подождите минуту' },
      }),
  });

  r.post('/register', limiter, async (req, res) => {
    send(
      res,
      await auth.register(deps, parse(registerSchema, req.body), req.get('user-agent')),
      201,
    );
  });

  r.post('/login', limiter, async (req, res) => {
    send(res, await auth.login(deps, parse(loginSchema, req.body), req.get('user-agent')));
  });

  r.post('/google', limiter, async (req, res) => {
    const { credential } = parse(googleAuthSchema, req.body);
    send(res, await auth.loginWithGoogle(deps, credential, req.get('user-agent')));
  });

  r.post('/telegram', limiter, async (req, res) => {
    send(
      res,
      await auth.loginWithTelegram(
        deps,
        parse(telegramAuthSchema, req.body),
        req.get('user-agent'),
      ),
    );
  });

  r.post('/refresh', requireCsrfHeader, async (req, res) => {
    try {
      send(res, await auth.refresh(deps, req.cookies?.[REFRESH_COOKIE], req.get('user-agent')));
    } catch (e) {
      // При гонке вкладок соседний запрос уже выдал новую cookie — стирать её нельзя.
      if (!(e instanceof AppError && e.code === 'REFRESH_RACE')) {
        res.clearCookie(REFRESH_COOKIE, { ...cookie, maxAge: undefined });
      }
      throw e;
    }
  });

  r.post('/logout', requireCsrfHeader, async (req, res) => {
    await auth.logout(deps, req.cookies?.[REFRESH_COOKIE]);
    res.clearCookie(REFRESH_COOKIE, { ...cookie, maxAge: undefined });
    res.status(204).end();
  });

  r.get('/me', authed, async (req, res) => {
    res.json({ data: await auth.loadMe(deps.prisma, currentUser(req).id) });
  });

  r.post('/link/:provider', authed, async (req, res) => {
    const provider = req.params.provider;
    if (provider !== 'google' && provider !== 'telegram') throw badRequest('Неизвестный провайдер');
    const body =
      provider === 'google'
        ? parse(googleAuthSchema, req.body)
        : parse(telegramAuthSchema, req.body);
    res.json({ data: await auth.linkIdentity(deps, currentUser(req).id, provider, body) });
  });

  r.delete('/identities/:provider', authed, async (req, res) => {
    const provider = z.enum(['password', 'google', 'telegram']).parse(req.params.provider);
    res.json({ data: await auth.unlinkIdentity(deps, currentUser(req).id, provider) });
  });

  r.put('/password', authed, async (req, res) => {
    const input = parse(
      z.object({ currentPassword: z.string().max(128).optional(), newPassword: passwordSchema }),
      req.body,
    );
    res.json({ data: await auth.setPassword(deps, currentUser(req).id, input) });
  });

  return r;
}
