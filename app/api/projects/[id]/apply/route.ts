// app/api/projects/[id]/apply/route.ts
// Anti-spam: maks 3 lamaran per userId per menit

import { NextRequest, NextResponse } from 'next/server';
import redis from '@/lib/redis';
import { getUserFromRequest } from '@/lib/auth';
import { createNotification } from '@/lib/notifications';
import { checkRateLimit } from '@/lib/ratelimit';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await getUserFromRequest(req);
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    // ── Rate limit per userId: 3 lamaran per menit ────────────────
    const { allowed, resetIn } = await checkRateLimit(userId, 'apply', 3, 60);
    if (!allowed) {
      return NextResponse.json(
        { error: `Terlalu cepat melamar. Tunggu ${resetIn} detik sebelum mencoba lagi.` },
        { status: 429 }
      );
    }

    const { id: projectId } = await params;

    const [alreadyApplied, isMember] = await Promise.all([
      redis.sismember(`project:${projectId}:applicants`, userId),
      redis.sismember(`project:${projectId}:members`, userId),
    ]);

    if (alreadyApplied)
      return NextResponse.json({ error: 'Sudah melamar project ini' }, { status: 409 });
    if (isMember)
      return NextResponse.json({ error: 'Sudah menjadi anggota project ini' }, { status: 409 });

    const info = await redis.hgetall(`project:${projectId}:info`);
    if (!info?.id)
      return NextResponse.json({ error: 'Project tidak ditemukan' }, { status: 404 });
    if (info.status === 'Closed')
      return NextResponse.json({ error: 'Pendaftaran project ini sudah ditutup' }, { status: 400 });
    if (info.owner_id === userId)
      return NextResponse.json({ error: 'Tidak bisa melamar project sendiri' }, { status: 400 });

    await redis.sadd(`project:${projectId}:applicants`, userId);

    const userProfile = await redis.hgetall(`user:${userId}:profile`);
    await createNotification(info.owner_id as string, {
      type: 'new_applicant',
      message: `${userProfile?.nama || 'Seseorang'} melamar project "${info.judul}"`,
      project_id: projectId,
      project_judul: info.judul as string,
      actor_nama: userProfile?.nama as string || 'Unknown',
    });

    return NextResponse.json({ message: 'Lamaran berhasil dikirim' });
  } catch (error) {
    console.error('[Apply Error]', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await getUserFromRequest(req);
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { id: projectId } = await params;
    await redis.srem(`project:${projectId}:applicants`, userId);

    return NextResponse.json({ message: 'Lamaran dibatalkan' });
  } catch (error) {
    console.error('[Cancel Apply Error]', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}