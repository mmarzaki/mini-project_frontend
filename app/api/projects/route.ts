// app/api/projects/route.ts
// Anti-spam POST: maks 2 project per userId per menit

import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import redis from '@/lib/redis';
import { getUserFromRequest } from '@/lib/auth';
import { checkRateLimit } from '@/lib/ratelimit';

export async function GET() {
  try {
    const projectIds = await redis.zrange<string[]>('wecollab:active_projects', 0, 19, { rev: true });
    if (projectIds.length === 0) return NextResponse.json({ projects: [] });

    const projects = [];
    for (const id of projectIds) {
      const info = await redis.hgetall(`project:${id}:info`);
      if (info && info.id) {
        const [skillsNeeded, memberCount, ownerProfile, applicantCount] = await Promise.all([
          redis.smembers(`project:${id}:skills_needed`),
          redis.scard(`project:${id}:members`),
          redis.hgetall(`user:${info.owner_id}:profile`),
          redis.scard(`project:${id}:applicants`),
        ]);
        projects.push({
          id: info.id,
          judul: info.judul,
          deskripsi: info.deskripsi,
          bidang: info.bidang || info.kategori || '',
          kategori: info.kategori || info.bidang || '',
          rumpun: info.rumpun || '',
          status: info.status || 'open',
          cari_langsung: info.cari_langsung === 'true',
          owner_id: info.owner_id,
          owner_nama: (ownerProfile as any)?.nama || 'Unknown',
          created_at: info.created_at,
          skills_needed: skillsNeeded,
          member_count: memberCount,
          applicant_count: applicantCount,
          slots: parseInt(info.slots as string) || 2,
        });
      }
    }
    return NextResponse.json({ projects });
  } catch (error) {
    console.error('[Get Projects Error]', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const userId = await getUserFromRequest(req);
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    // ── Rate limit: maks 2 project per userId per menit ───────────
    const { allowed, resetIn } = await checkRateLimit(userId, 'create_project', 2, 60);
    if (!allowed) {
      return NextResponse.json(
        { error: `Terlalu cepat membuat project. Tunggu ${resetIn} detik.` },
        { status: 429 }
      );
    }

    const { judul, deskripsi, bidang, kategori, rumpun, skills_needed, cari_langsung, slots, invitedUsers } = await req.json();
    const finalBidang = bidang || kategori || '';

    if (!judul || !deskripsi || !finalBidang)
      return NextResponse.json({ error: 'Judul, deskripsi, dan bidang wajib diisi' }, { status: 400 });

    const projectId = uuidv4();
    const timestamp = Date.now();

    await redis.hset(`project:${projectId}:info`, {
      id: projectId, judul, deskripsi,
      bidang: finalBidang, kategori: finalBidang,
      rumpun: rumpun || '', status: 'open',
      cari_langsung: cari_langsung ? 'true' : 'false',
      owner_id: userId,
      created_at: timestamp.toString(),
      slots: slots ? slots.toString() : '2',
    });

    const skillList: string[] = Array.isArray(skills_needed) ? skills_needed : [];
    for (const skill of skillList) {
      const ns = skill.toLowerCase().trim();
      if (ns) await redis.sadd(`project:${projectId}:skills_needed`, ns);
    }

    await redis.zadd('wecollab:active_projects', { score: timestamp, member: projectId });
    await redis.sadd(`project:${projectId}:members`, userId);
    await redis.sadd(`user:${userId}:projects`, projectId);

    // Send invites if any
    if (invitedUsers && Array.isArray(invitedUsers)) {
      for (const invitedId of invitedUsers) {
        await redis.sadd(`project:${projectId}:invited`, invitedId);
        const notif = {
          id: uuidv4(),
          type: 'invite',
          projectId,
          projectName: judul,
          message: `Kamu diundang untuk bergabung ke project ${judul}`,
          timestamp: Date.now(),
          read: false
        };
        await redis.lpush(`user:${invitedId}:notifications`, JSON.stringify(notif));
        await redis.incr(`user:${invitedId}:notif_unread`);
      }
    }

    return NextResponse.json({ message: 'Project berhasil dibuat', project_id: projectId }, { status: 201 });
  } catch (error) {
    console.error('[Create Project Error]', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}