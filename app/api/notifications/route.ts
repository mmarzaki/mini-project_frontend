// app/api/notifications/route.ts
// Fix: Upstash auto-parse JSON pada lrange → tidak perlu JSON.parse lagi

import { NextRequest, NextResponse } from 'next/server';
import redis from '@/lib/redis';
import { getUserFromRequest } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const userId = await getUserFromRequest(req);
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const raw = await redis.lrange(`user:${userId}:notifications`, 0, 29);

    const notifications = raw
      .map((item) => {
        // Upstash sudah auto-parse JSON → item langsung object
        if (item && typeof item === 'object') return item;
        // Fallback: masih string (ioredis / env lokal)
        if (typeof item === 'string') {
          try { return JSON.parse(item); } catch { return null; }
        }
        return null;
      })
      .filter(Boolean);

    const unreadRaw = await redis.get(`user:${userId}:notif_unread`);
    // Upstash mungkin return number atau string — aman dengan Number()
    const unread_count = Number(unreadRaw || 0);

    return NextResponse.json({ notifications, unread_count });
  } catch (error) {
    console.error('[Get Notifications Error]', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const userId = await getUserFromRequest(req);
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    await redis.set(`user:${userId}:notif_unread`, 0);
    return NextResponse.json({ message: 'ok' });
  } catch (error) {
    console.error('[Mark Read Error]', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}