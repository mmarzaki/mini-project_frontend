import { NextRequest, NextResponse } from 'next/server';
import redis from '@/lib/redis';
import { getUserFromRequest } from '@/lib/auth';

// Re-export tipe agar komponen lain bisa import dari sini
export type { Notification, NotificationType } from '@/lib/notifications';

// GET — ambil notifikasi user yang sedang login
export async function GET(req: NextRequest) {
  try {
    const userId = await getUserFromRequest(req);
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const raw = await redis.lrange(`user:${userId}:notifications`, 0, 29);
    const notifications = raw
      .map((s) => { try { return JSON.parse(s); } catch { return null; } })
      .filter(Boolean);

    const unreadRaw = await redis.get(`user:${userId}:notif_unread`);
    const unread_count = parseInt(unreadRaw || '0', 10);

    return NextResponse.json({ notifications, unread_count });
  } catch (error) {
    console.error('[Get Notifications Error]', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}

// POST — tandai semua sudah dibaca (reset badge)
export async function POST(req: NextRequest) {
  try {
    const userId = await getUserFromRequest(req);
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    await redis.set(`user:${userId}:notif_unread`, '0');
    return NextResponse.json({ message: 'ok' });
  } catch (error) {
    console.error('[Mark Read Error]', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}