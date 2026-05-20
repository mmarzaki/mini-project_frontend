import { NextRequest, NextResponse } from 'next/server';
import redis from '@/lib/redis';
import { getUserFromRequest } from '@/lib/auth';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await getUserFromRequest(req);
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { id: projectId } = await context.params;
    const { action, notifId } = await req.json();

    if (!['accept', 'reject'].includes(action)) {
      return NextResponse.json({ error: 'Aksi tidak valid' }, { status: 400 });
    }

    const isInvited = await redis.sismember(`project:${projectId}:invited`, userId);
    if (!isInvited) {
      return NextResponse.json({ error: 'Undangan tidak ditemukan atau sudah kadaluarsa' }, { status: 404 });
    }

    if (action === 'accept') {
      // Check slots
      const [info, memberCount] = await Promise.all([
        redis.hgetall(`project:${projectId}:info`) as any,
        redis.scard(`project:${projectId}:members`)
      ]);
      const slots = parseInt(info.slots) || 2;
      if (memberCount - 1 >= slots) {
        return NextResponse.json({ error: 'Slot project sudah penuh' }, { status: 400 });
      }

      await redis.sadd(`project:${projectId}:members`, userId);
      await redis.sadd(`user:${userId}:projects`, projectId);
    }

    // Always remove from invited set
    await redis.srem(`project:${projectId}:invited`, userId);

    // Optionally mark notification as read or remove it entirely
    if (notifId) {
      const rawNotifs = await redis.lrange(`user:${userId}:notifications`, 0, -1);
      const updatedNotifs = rawNotifs.filter(n => {
        try {
          const parsed = typeof n === 'string' ? JSON.parse(n) : n;
          return parsed.id !== notifId;
        } catch { return true; }
      });
      
      await redis.del(`user:${userId}:notifications`);
      if (updatedNotifs.length > 0) {
        // Need to push in reverse order to maintain order
        const toPush = updatedNotifs.reverse().map(n => typeof n === 'string' ? n : JSON.stringify(n));
        await redis.lpush(`user:${userId}:notifications`, ...toPush);
      }
    }

    return NextResponse.json({ message: action === 'accept' ? 'Berhasil bergabung ke project' : 'Undangan ditolak' }, { status: 200 });
  } catch (error) {
    console.error('[Respond Invite Error]', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}
