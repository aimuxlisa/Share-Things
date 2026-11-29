/** Ответ GET /auth/me (apps/api/src/modules/auth/service.ts → loadMe). */
export type Me = {
  id: string;
  email: string | null;
  name: string;
  avatarUrl: string | null;
  city: string | null;
  bio: string | null;
  phone: string | null;
  role: 'user' | 'admin';
  ratingAvg: number;
  ratingCount: number;
  dealsCount: number;
  trustScore: number;
  hasPassword: boolean;
  providers: ('password' | 'google' | 'telegram')[];
  verified: ('email' | 'telegram' | 'phone')[];
  notifyWeb: boolean;
  notifyTelegram: boolean;
  notifyEmail: boolean;
  plan: 'free' | 'premium';
  createdAt: string;
};

export type Session = { accessToken: string; user: Me };

/** Поля Telegram Login Widget. */
export type TelegramWidgetUser = {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  auth_date: number;
  hash: string;
};
