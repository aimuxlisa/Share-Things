import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import type { Env } from '../../env';
import type { AuthProvider, PrismaClient, User } from '../../generated/prisma/client';
import { AppError, badRequest, conflict, notConfigured, unauthorized } from '../../lib/errors';
import { planOf } from '../../lib/plan';
import type { LoginLockout } from './lockout';
import { verifyInitData, verifyLoginWidget, type TelegramUser } from './telegram';
import { hashToken, newRefreshToken, REFRESH_TTL_MS, signAccess } from './tokens';

const BCRYPT_COST = 12;
/** Если тот же refresh пришёл повторно в течение этого окна — это гонка вкладок, а не кража. */
const REFRESH_RACE_MS = 30_000;

export type AuthDeps = { prisma: PrismaClient; env: Env; lockout: LoginLockout };

export type Session = { accessToken: string; refreshToken: string; user: Me };

export type Me = Awaited<ReturnType<typeof loadMe>>;

/** Данные текущего пользователя для клиента. BigInt и хэш пароля наружу не уходят. */
export async function loadMe(prisma: PrismaClient, userId: string) {
  const [u, plan] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { identities: { select: { provider: true } }, verifications: true },
    }),
    planOf(prisma, userId),
  ]);
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    avatarUrl: u.avatarUrl,
    city: u.city,
    bio: u.bio,
    phone: u.phone,
    role: u.role,
    ratingAvg: u.ratingAvg,
    ratingCount: u.ratingCount,
    dealsCount: u.dealsCount,
    trustScore: u.trustScore,
    hasPassword: !!u.passwordHash,
    providers: u.identities.map((i) => i.provider),
    verified: u.verifications.map((v) => v.type),
    notifyWeb: u.notifyWeb,
    notifyTelegram: u.notifyTelegram,
    notifyEmail: u.notifyEmail,
    plan,
    createdAt: u.createdAt.toISOString(),
  };
}

async function issueSession(
  { prisma, env }: AuthDeps,
  user: Pick<User, 'id' | 'role'>,
  userAgent?: string,
): Promise<Session> {
  const { token, hash } = newRefreshToken();
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hash,
      userAgent: userAgent?.slice(0, 200),
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    },
  });
  return {
    accessToken: await signAccess({ sub: user.id, role: user.role }, env.JWT_ACCESS_SECRET),
    refreshToken: token,
    user: await loadMe(prisma, user.id),
  };
}

function assertActive(user: User | null): asserts user is User {
  if (!user || user.deletedAt) throw unauthorized('Аккаунт не найден');
  if (user.isBlocked) throw new AppError(403, 'BLOCKED', 'Аккаунт заблокирован');
}

// ---------- Email + пароль ----------

export async function register(
  deps: AuthDeps,
  input: { name: string; email: string; password: string },
  userAgent?: string,
) {
  const exists = await deps.prisma.user.findUnique({ where: { email: input.email } });
  if (exists) throw conflict('EMAIL_TAKEN', 'Этот email уже зарегистрирован. Войдите.');
  const user = await deps.prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash: await bcrypt.hash(input.password, BCRYPT_COST),
      identities: { create: { provider: 'password', providerUserId: input.email } },
    },
  });
  return issueSession(deps, user, userAgent);
}

export async function login(
  deps: AuthDeps,
  input: { email: string; password: string },
  userAgent?: string,
) {
  const wait = deps.lockout.lockedFor(input.email);
  if (wait > 0) {
    throw new AppError(
      429,
      'LOCKED',
      `Слишком много попыток. Попробуйте через ${Math.ceil(wait / 60_000)} мин.`,
    );
  }
  const user = await deps.prisma.user.findUnique({ where: { email: input.email } });
  // Одинаковый ответ для «нет такого email» и «неверный пароль» — не раскрываем базу.
  const ok = !!user?.passwordHash && (await bcrypt.compare(input.password, user.passwordHash));
  if (!ok) {
    deps.lockout.fail(input.email);
    throw new AppError(401, 'BAD_CREDENTIALS', 'Неверный email или пароль');
  }
  assertActive(user);
  deps.lockout.reset(input.email);
  return issueSession(deps, user, userAgent);
}

export async function setPassword(
  { prisma }: AuthDeps,
  userId: string,
  input: { currentPassword?: string; newPassword: string },
) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.passwordHash) {
    const ok =
      !!input.currentPassword && (await bcrypt.compare(input.currentPassword, user.passwordHash));
    if (!ok) throw new AppError(400, 'BAD_PASSWORD', 'Текущий пароль неверный');
  } else if (!user.email) {
    throw badRequest('Сначала укажите email в профиле');
  }
  await prisma.user.update({
    where: { id: userId },
    data: {
      passwordHash: await bcrypt.hash(input.newPassword, BCRYPT_COST),
      identities: user.passwordHash
        ? undefined
        : { create: { provider: 'password', providerUserId: user.email! } },
    },
  });
  return loadMe(prisma, userId);
}

// ---------- Google ----------

type GoogleProfile = {
  sub: string;
  email?: string;
  emailVerified: boolean;
  name: string;
  picture?: string;
};

let googleClient: OAuth2Client | null = null;

async function verifyGoogle(env: Env, credential: string): Promise<GoogleProfile> {
  if (!env.GOOGLE_CLIENT_ID) throw notConfigured('Вход через Google');
  googleClient ??= new OAuth2Client();
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: env.GOOGLE_CLIENT_ID,
    });
    const p = ticket.getPayload();
    if (!p?.sub) throw new Error('empty payload');
    return {
      sub: p.sub,
      email: p.email?.toLowerCase(),
      emailVerified: p.email_verified === true,
      name: p.name ?? p.email?.split('@')[0] ?? 'Пользователь',
      picture: p.picture,
    };
  } catch {
    throw new AppError(401, 'GOOGLE_INVALID', 'Google не подтвердил вход, попробуйте снова');
  }
}

export async function loginWithGoogle(deps: AuthDeps, credential: string, userAgent?: string) {
  const g = await verifyGoogle(deps.env, credential);
  const { prisma } = deps;

  const identity = await prisma.authIdentity.findUnique({
    where: { provider_providerUserId: { provider: 'google', providerUserId: g.sub } },
    include: { user: true },
  });
  if (identity) {
    assertActive(identity.user);
    return issueSession(deps, identity.user, userAgent);
  }

  // Подтверждённый Google email совпал с существующим аккаунтом → привязываем (SPEC § 6).
  const byEmail =
    g.email && g.emailVerified ? await prisma.user.findUnique({ where: { email: g.email } }) : null;
  if (byEmail) {
    assertActive(byEmail);
    await prisma.authIdentity.create({
      data: { userId: byEmail.id, provider: 'google', providerUserId: g.sub },
    });
    await markVerified(prisma, byEmail.id, 'email');
    return issueSession(deps, byEmail, userAgent);
  }

  const user = await prisma.user.create({
    data: {
      name: g.name.slice(0, 60),
      email: g.emailVerified ? g.email : null,
      avatarUrl: g.picture,
      identities: { create: { provider: 'google', providerUserId: g.sub } },
      verifications: g.emailVerified ? { create: { type: 'email' } } : undefined,
    },
  });
  return issueSession(deps, user, userAgent);
}

// ---------- Telegram ----------

function verifyTelegram(env: Env, body: unknown): TelegramUser {
  if (!env.TELEGRAM_BOT_TOKEN) throw notConfigured('Вход через Telegram');
  const user =
    body && typeof body === 'object' && 'initData' in body
      ? verifyInitData(String((body as { initData: unknown }).initData), env.TELEGRAM_BOT_TOKEN)
      : verifyLoginWidget(body as Record<string, string | number>, env.TELEGRAM_BOT_TOKEN);
  if (!user) throw new AppError(401, 'TELEGRAM_INVALID', 'Telegram не подтвердил вход');
  return user;
}

export async function loginWithTelegram(deps: AuthDeps, body: unknown, userAgent?: string) {
  const tg = verifyTelegram(deps.env, body);
  const { prisma } = deps;
  const identity = await prisma.authIdentity.findUnique({
    where: { provider_providerUserId: { provider: 'telegram', providerUserId: String(tg.id) } },
    include: { user: true },
  });
  if (identity) {
    assertActive(identity.user);
    return issueSession(deps, identity.user, userAgent);
  }
  const user = await prisma.user.create({
    data: {
      name: [tg.first_name, tg.last_name].filter(Boolean).join(' ').slice(0, 60),
      avatarUrl: tg.photo_url,
      // Для личного чата с ботом chat_id = id пользователя — пригодится уведомлениям (этап 13).
      telegramChatId: BigInt(tg.id),
      identities: { create: { provider: 'telegram', providerUserId: String(tg.id) } },
      verifications: { create: { type: 'telegram' } },
    },
  });
  return issueSession(deps, user, userAgent);
}

// ---------- Связка способов входа (AC-01) ----------

export async function linkIdentity(
  deps: AuthDeps,
  userId: string,
  provider: Exclude<AuthProvider, 'password'>,
  body: unknown,
) {
  const { prisma } = deps;
  let providerUserId: string;
  let extra: { telegramChatId?: bigint; verify?: 'email' | 'telegram' } = {};
  if (provider === 'google') {
    const credential = (body as { credential?: unknown })?.credential;
    if (typeof credential !== 'string') throw badRequest('Нет credential');
    const g = await verifyGoogle(deps.env, credential);
    providerUserId = g.sub;
    if (g.emailVerified) extra = { verify: 'email' };
  } else {
    const tg = verifyTelegram(deps.env, body);
    providerUserId = String(tg.id);
    extra = { telegramChatId: BigInt(tg.id), verify: 'telegram' };
  }

  const taken = await prisma.authIdentity.findUnique({
    where: { provider_providerUserId: { provider, providerUserId } },
  });
  if (taken && taken.userId !== userId) {
    throw conflict('IDENTITY_TAKEN', 'Этот аккаунт уже привязан к другому пользователю');
  }
  if (!taken) {
    await prisma.authIdentity.create({ data: { userId, provider, providerUserId } });
  }
  if (extra.telegramChatId) {
    await prisma.user.update({
      where: { id: userId },
      data: { telegramChatId: extra.telegramChatId },
    });
  }
  if (extra.verify) await markVerified(prisma, userId, extra.verify);
  return loadMe(prisma, userId);
}

export async function unlinkIdentity({ prisma }: AuthDeps, userId: string, provider: AuthProvider) {
  const me = await loadMe(prisma, userId);
  if (!me.providers.includes(provider)) throw badRequest('Этот способ входа не подключён');
  if (me.providers.length <= 1) {
    throw conflict('LAST_METHOD', 'Нельзя отключить единственный способ входа');
  }
  await prisma.authIdentity.deleteMany({ where: { userId, provider } });
  if (provider === 'password') {
    await prisma.user.update({ where: { id: userId }, data: { passwordHash: null } });
  }
  return loadMe(prisma, userId);
}

async function markVerified(
  prisma: PrismaClient,
  userId: string,
  type: 'email' | 'telegram' | 'phone',
) {
  await prisma.verification.upsert({
    where: { userId_type: { userId, type } },
    create: { userId, type },
    update: {},
  });
}

// ---------- Сессии ----------

/** Ротация refresh-токена с обнаружением повторного использования (SPEC § 6). */
export async function refresh(deps: AuthDeps, token: string | undefined, userAgent?: string) {
  if (!token) throw unauthorized();
  const { prisma } = deps;
  const row = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (!row) throw unauthorized();

  if (row.revokedAt) {
    if (Date.now() - row.revokedAt.getTime() < REFRESH_RACE_MS) {
      throw new AppError(401, 'REFRESH_RACE', 'Сессия уже обновлена в другой вкладке');
    }
    // Старый токен снова пришёл после ротации — вероятно, украден: закрываем все сессии.
    await prisma.refreshToken.updateMany({
      where: { userId: row.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw new AppError(401, 'SESSION_REUSED', 'Сессия завершена из соображений безопасности');
  }
  if (row.expiresAt < new Date()) throw unauthorized('Сессия истекла, войдите снова');
  assertActive(row.user);

  await prisma.refreshToken.update({ where: { id: row.id }, data: { revokedAt: new Date() } });
  return issueSession(deps, row.user, userAgent);
}

export async function logout({ prisma }: AuthDeps, token: string | undefined) {
  if (!token) return;
  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashToken(token), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
