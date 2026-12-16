import { mkdir, readFile, unlink, writeFile } from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env';
import { AppError } from './http';

if (env.cloudinary) cloudinary.config({ ...env.cloudinary, secure: true });

export const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } }).single('file');

/** Identifies the file from its leading bytes; the client's declared type is not trusted. */
export function sniff(buf: Buffer) {
  const hex = buf.subarray(0, 4).toString('hex');
  if (hex === '89504e47') return { mime: 'image/png', ext: 'png' };
  if (hex.startsWith('ffd8ff')) return { mime: 'image/jpeg', ext: 'jpg' };
  if (hex === '47494638') return { mime: 'image/gif', ext: 'gif' };
  if (hex === '25504446') return { mime: 'application/pdf', ext: 'pdf' };
  if (hex === '52494646' && buf.subarray(8, 12).toString() === 'WEBP') return { mime: 'image/webp', ext: 'webp' };
  return null;
}

export function inspect(file: Express.Multer.File | undefined, imagesOnly = false) {
  const type = file && sniff(file.buffer);
  if (!file || !type || (imagesOnly && !type.mime.startsWith('image/'))) {
    throw new AppError(400, imagesOnly ? 'Choose a PNG, JPG, WEBP or GIF image' : 'Choose a PNG, JPG, WEBP, GIF or PDF file');
  }
  return { file, ...type };
}

// Cloudinary when configured, otherwise the server's own disk (suited to local development).
export async function store(buffer: Buffer, ext: string, visibility: 'public' | 'private') {
  if (env.cloudinary) {
    const result = await new Promise<{ public_id: string; secure_url: string; format?: string }>((resolve, reject) => {
      cloudinary.uploader.upload_stream({ folder: 'thinknest', resource_type: 'image', type: visibility === 'private' ? 'authenticated' : 'upload' },
        (err, r) => (r ? resolve(r) : reject(err))).end(buffer);
    });
    return { key: `${result.public_id}.${ext}`, url: result.secure_url };
  }
  const key = `${visibility}/${randomUUID()}.${ext}`;
  await mkdir(path.join(env.uploadDir, visibility), { recursive: true });
  await writeFile(path.join(env.uploadDir, key), buffer);
  return { key, url: `/uploads/${key}` };
}

export async function fetchPrivate(key: string) {
  if (!env.cloudinary) return readFile(path.join(env.uploadDir, key));
  const dot = key.lastIndexOf('.');
  const url = cloudinary.url(key.slice(0, dot), { type: 'authenticated', sign_url: true, format: key.slice(dot + 1) });
  const res = await fetch(url);
  if (!res.ok) throw new AppError(502, 'File storage is unavailable');
  return Buffer.from(await res.arrayBuffer());
}

export async function discard(key: string) {
  try {
    if (env.cloudinary) await cloudinary.uploader.destroy(key.slice(0, key.lastIndexOf('.')), { type: 'authenticated' });
    else await unlink(path.join(env.uploadDir, key));
  } catch (err) { console.error('Could not delete stored file:', (err as Error).message); }
}
