// lib/ratelimit.ts
// Anti-spam menggunakan Redis INCR + EXPIRE
// Bekerja dengan Upstash (HTTP) maupun ioredis (TCP)

import redis from './redis';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetIn: number;   // detik sampai window reset
}

/**
 * Cek rate limit untuk suatu aksi.
 *
 * @param identifier  - IP address atau userId (string unik per user)
 * @param action      - nama aksi, misal 'register', 'login', 'apply'
 * @param max         - maks request yang diizinkan dalam window
 * @param windowSec   - durasi window dalam detik
 *
 * Contoh:
 *   checkRateLimit('192.168.1.1', 'login', 5, 60)
 *   → max 5 login attempt per menit per IP
 */
export async function checkRateLimit(
  identifier: string,
  action: string,
  max: number,
  windowSec: number
): Promise<RateLimitResult> {
  const key = `rl:${action}:${identifier}`;

  // INCR atomic — jika key belum ada, Redis mulai dari 0 lalu increment ke 1
  const count = await redis.incr(key);

  // Set TTL hanya saat pertama kali agar window tidak bergeser
  if (count === 1) {
    await redis.expire(key, windowSec);
  }

  const ttl = await redis.ttl(key);

  return {
    allowed: count <= max,
    remaining: Math.max(0, max - count),
    resetIn: ttl > 0 ? ttl : windowSec,
  };
}

/**
 * Ambil IP dari request header.
 * Vercel menyertakan IP asli di x-forwarded-for.
 */
export function getIP(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') ?? 'unknown';
}