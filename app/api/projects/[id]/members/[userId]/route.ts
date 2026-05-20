import { NextRequest, NextResponse } from 'next/server';
import redis from '@/lib/redis';
import { getUserFromRequest } from '@/lib/auth';
import { createNotification } from '@/lib/notifications';

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; userId: string }> }
) {
  try {
    const requesterId = await getUserFromRequest(req);
    if (!requesterId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { id: projectId, userId: targetUserId } = await params;

    const info = await redis.hgetall(`project:${projectId}:info`);
    if (!info?.id) return NextResponse.json({ error: 'Project tidak ditemukan' }, { status: 404 });

    // Only owner can kick members
    if (info.owner_id !== requesterId) {
      return NextResponse.json({ error: 'Hanya pemilik project yang dapat mengeluarkan anggota' }, { status: 403 });
    }

    // Cannot kick the owner
    if (info.owner_id === targetUserId) {
      return NextResponse.json({ error: 'Tidak dapat mengeluarkan pemilik project' }, { status: 400 });
    }

    const isMember = await redis.sismember(`project:${projectId}:members`, targetUserId);
    if (!isMember) {
      return NextResponse.json({ error: 'Pengguna bukan anggota project ini' }, { status: 404 });
    }

    // Remove member from project
    await redis.srem(`project:${projectId}:members`, targetUserId);
    await redis.srem(`user:${targetUserId}:projects`, projectId);

    // Create notification for the kicked user
    await createNotification(targetUserId, {
      type: 'kicked_from_project',
      message: `Kamu telah dikeluarkan dari project "${info.judul}"`,
      projectId: projectId,
      project_id: projectId,
      projectName: info.judul as string,
      project_judul: info.judul as string,
    });

    return NextResponse.json({ message: 'Anggota berhasil dikeluarkan' });
  } catch (error) {
    console.error('[Kick Member Error]', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}
