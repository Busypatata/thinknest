import type { NextFunction, Request, Response, RequestHandler } from 'express';

export class AppError extends Error {
  constructor(public status: number, message: string, public errors?: { field: string; message: string }[]) { super(message); }
}
export const notFound = (what = 'Resource') => new AppError(404, `${what} not found`);
export const forbidden = (message = 'You do not have permission to do that') => new AppError(403, message);
export const conflict = (message: string, field?: string) => new AppError(409, message, field ? [{ field, message }] : undefined);

export const handle = (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => { fn(req, res).catch(next); };

export const ok = (res: Response, data: unknown, message = 'OK', status = 200) =>
  res.status(status).json({ success: true, message, data });

export const uid = (req: Request) => req.user!.id;
export const pageOf = (req: Request, size = 12) => {
  const page = Math.max(1, Math.min(1000, Math.floor(Number(req.query.page)) || 1));
  return { page, size, skip: (page - 1) * size };
};
export const str = (v: unknown) => (typeof v === 'string' ? v : '');
