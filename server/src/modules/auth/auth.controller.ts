import type { Request, Response } from 'express';
import { env } from '../../config/env';
import { AppError, handle, ok, uid } from '../../utils/http';
import { prisma } from '../../config/db';
import * as service from './auth.service';
import { REFRESH_DAYS } from './tokens';

const COOKIE = 'tn_refresh';
const cookieOptions = { httpOnly: true, secure: env.production || env.sameSite === 'none', sameSite: env.sameSite, path: '/api/v1/auth' } as const;

function sendSession(res: Response, result: Awaited<ReturnType<typeof service.login>>, message: string, status = 200) {
  const { refreshToken, remember, ...data } = result;
  res.cookie(COOKIE, refreshToken, { ...cookieOptions, ...(remember ? { maxAge: REFRESH_DAYS.remember * 864e5 } : {}) });
  return ok(res, data, message, status);
}
const cookieToken = (req: Request) => String(req.cookies?.[COOKIE] ?? '');

export const register = handle(async (req, res) => sendSession(res, await service.register(req.body), 'Account created', 201));
export const login = handle(async (req, res) => sendSession(res, await service.login(req.body), 'Welcome back'));
export const refresh = handle(async (req, res) => {
  if (!cookieToken(req)) throw new AppError(401, 'Not signed in');
  try { sendSession(res, await service.refresh(cookieToken(req)), 'Session refreshed'); }
  catch (err) { res.clearCookie(COOKIE, cookieOptions); throw err; }
});
export const logout = handle(async (req, res) => {
  await service.logout(cookieToken(req));
  res.clearCookie(COOKIE, cookieOptions);
  res.status(204).end();
});
export const me = handle(async (req, res) => ok(res, service.selfView(await prisma.user.findUniqueOrThrow({ where: { id: uid(req) } }))));
export const forgot = handle(async (req, res) => {
  await service.forgotPassword(req.body.email);
  ok(res, null, 'If that email has an account, a reset link is on its way');
});
export const checkReset = handle(async (req, res) => { await service.findToken(req.params.token, 'PASSWORD_RESET'); ok(res, null); });
export const reset = handle(async (req, res) => { await service.resetPassword(req.body.token, req.body.password); res.clearCookie(COOKIE, cookieOptions); ok(res, null, 'Password updated. Please log in.'); });
export const verifyEmail = handle(async (req, res) => { await service.verifyEmail(String(req.body.token ?? '')); ok(res, null, 'Email updated'); });
