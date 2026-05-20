import { NextRequest, NextResponse } from 'next/server';
import redis from '@/lib/redis';
import { getUserFromRequest } from '@/lib/auth';
import { v4 as uuidv4 } from 'uuid';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await getUserFromRequest(req);
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { id: projectId } = await context.params;
    const info = (await redis.hgetall(`project:${projectId}:info`)) as any;
    
    if (!info || !info.id) return NextResponse.json({ error: 'Project tidak ditemukan' }, { status: 404 });
    if (info.owner_id !== userId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { targetUserId } = await req.json();
    if (!targetUserId) return NextResponse.json({ error: 'Target user ID diperlukan' }, { status: 400 });

    // Check if already member
    const isMember = await redis.sismember(`project:${projectId}:members`, targetUserId);
    if (isMember) return NextResponse.json({ error: 'User sudah menjadi member' }, { status: 400 });

    // Mark as invited
    await redis.sadd(`project:${projectId}:invited`, targetUserId);

    // Send notification
    const notif = {
      id: uuidv4(),
      type: 'invite',
      projectId,
      projectName: info.judul,
      message: `Kamu diundang untuk bergabung ke project ${info.judul}`,
      timestamp: Date.now(),
      read: false
    };

    await redis.lpush(`user:${targetUserId}:notifications`, JSON.stringify(notif));
    await redis.incr(`user:${targetUserId}:notif_unread`);

    return NextResponse.json({ message: 'Undangan berhasil dikirim' }, { status: 200 });
  } catch (error) {
    console.error('[Invite User Error]', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}
