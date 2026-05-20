import { NextRequest, NextResponse } from 'next/server';
import redis from '@/lib/redis';
import { getUserFromRequest } from '@/lib/auth';

export async function POST(
  req: NextRequest,
  context: any
) {
  try {
    const userId = await getUserFromRequest(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const params = await Promise.resolve(context.params);
    const projectId = params.id;

    // Pastikan project ada
    const exists = await redis.exists(`project:${projectId}:info`);
    if (!exists) {
      return NextResponse.json({ error: 'Project tidak ditemukan' }, { status: 404 });
    }

    // Pastikan user belum join
    const isMember = await redis.sismember(`project:${projectId}:members`, userId);
    if (isMember) {
      return NextResponse.json({ error: 'Anda sudah bergabung di project ini' }, { status: 400 });
    }

    // Pastikan user belum melamar
    const isApplicant = await redis.sismember(`project:${projectId}:applicants`, userId);
    if (isApplicant) {
      return NextResponse.json({ error: 'Anda sudah mengirim permintaan bergabung ke project ini' }, { status: 400 });
    }

    // Tambahkan user ke set applicants project
    await redis.sadd(`project:${projectId}:applicants`, userId);

    // Ambil detail project untuk notifikasi
    const projectInfo = (await redis.hgetall(`project:${projectId}:info`)) as any;
    if (!projectInfo) {
      return NextResponse.json({ error: 'Project tidak ditemukan' }, { status: 404 });
    }
    const ownerId = projectInfo.owner_id;
    const joinerNama = await redis.hget(`user:${userId}:profile`, 'nama') || 'Seseorang';

    if (projectInfo.judul) {
      // 1. Notifikasi untuk owner project (jika yang join bukan owner sendiri)
      if (ownerId && ownerId !== userId) {
        const ownerNotif = {
          id: Math.random().toString(36).substring(2),
          type: 'join_request',
          message: `${joinerNama} ingin bergabung ke project "${projectInfo.judul}". Silakan cek tab Pendaftar untuk menyetujui.`,
          projectId,
          timestamp: Date.now(),
          read: false
        };
        await redis.lpush(`user:${ownerId}:notifications`, JSON.stringify(ownerNotif));
      }

      // 2. Notifikasi untuk user yang bergabung (sebagai konfirmasi)
      const memberNotif = {
        id: Math.random().toString(36).substring(2),
        type: 'join_pending',
        message: `Permintaan bergabung ke project "${projectInfo.judul}" berhasil dikirim. Menunggu persetujuan pemilik.`,
        projectId,
        timestamp: Date.now(),
        read: false
      };
      await redis.lpush(`user:${userId}:notifications`, JSON.stringify(memberNotif));
    }

    return NextResponse.json({ message: 'Permintaan bergabung berhasil dikirim' });
  } catch (error) {
    console.error('[Join Project Error]', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}
