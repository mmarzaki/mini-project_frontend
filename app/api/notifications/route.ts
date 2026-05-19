import { NextRequest, NextResponse } from 'next/server';
import redis from '@/lib/redis';
import { getUserFromRequest } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const userId = await getUserFromRequest(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Ambil semua notifikasi dari Redis list
    const rawNotifications = await redis.lrange(`user:${userId}:notifications`, 0, 19);
    const notifications = rawNotifications.map(item => {
      try {
        return JSON.parse(item);
      } catch {
        return {
          id: Math.random().toString(),
          message: item,
          timestamp: Date.now(),
          read: false
        };
      }
    });

    return NextResponse.json({ notifications });
  } catch (error) {
    console.error('[Get Notifications Error]', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const userId = await getUserFromRequest(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Tandai semua notifikasi sebagai dibaca
    const rawNotifications = await redis.lrange(`user:${userId}:notifications`, 0, -1);
    await redis.del(`user:${userId}:notifications`);

    for (const raw of rawNotifications) {
      try {
        const notif = JSON.parse(raw);
        notif.read = true;
        await redis.rpush(`user:${userId}:notifications`, JSON.stringify(notif));
      } catch {
        await redis.rpush(`user:${userId}:notifications`, raw);
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[Mark Notifications Error]', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}
