import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { MulterError } from 'multer';
import { AppError } from '../utils/http';

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  let status = 500; let message = 'Something went wrong on our side'; let errors: { field: string; message: string }[] | undefined;
  if (err instanceof AppError) ({ status, message, errors } = err);
  else if (err instanceof ZodError || err?.name === 'ZodError') { status = 400; message = 'Validation failed'; errors = (err as ZodError).errors.map((e) => ({ field: e.path.join('.'), message: e.message })); }
  else if (err instanceof MulterError) { status = 400; message = err.code === 'LIMIT_FILE_SIZE' ? 'File must be 5 MB or smaller' : 'Upload failed'; }
  else if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') { status = 409; message = 'That already exists'; }
  else if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') { status = 404; message = 'Resource not found'; }
  else if (err?.type === 'entity.parse.failed') { status = 400; message = 'Malformed request body'; }
  else console.error(err);
  res.status(status).json({ success: false, message, ...(errors ? { errors } : {}) });
};
