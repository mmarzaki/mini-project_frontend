import { NextRequest, NextResponse } from 'next/server';
import redis from '@/lib/redis';
import { getUserFromRequest } from '@/lib/auth';
import { createNotification } from '@/lib/notifications';
import pool from '@/lib/db';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!id) return NextResponse.json({ error: 'ID tidak valid' }, { status: 400 });

    const currentUserId = await getUserFromRequest(req);

    let info = (await redis.hgetall(`project:${id}:info`)) as any;
    let isArchived = false;
    let memberIds: string[] = [];
    let skillsNeeded: string[] = [];
    let ownerProfile: Record<string, string> | null = null;
    let applicantIds: string[] = [];
    let acceptedIds: string[] = [];
    let members: Array<{ id: string; nama: string; jurusan: string; avatar: string; skills: string[]; bio: any }> = [];

    const isRedisFound = info && Object.keys(info).length > 0 && info.id;

    if (!isRedisFound) {
      // 1. Fallback: Cari di PostgreSQL Neon jika data di Redis sudah kedaluwarsa (cache-miss)
      if (!pool) {
        return NextResponse.json({ error: 'Project tidak ditemukan' }, { status: 404 });
      }
      const dbRes = await pool.query('SELECT * FROM closed_projects WHERE id = $1', [id]);
      if (dbRes.rows.length === 0) {
        return NextResponse.json({ error: 'Project tidak ditemukan' }, { status: 404 });
      }
      const row = dbRes.rows[0];
      info = {
        id: row.id,
        judul: row.judul,
        deskripsi: row.deskripsi,
        bidang: row.bidang,
        kategori: row.kategori,
        rumpun: row.rumpun,
        status: row.status,
        owner_id: row.owner_id,
        created_at: row.created_at?.toString(),
        slots: row.slots?.toString(),
        cari_langsung: 'false'
      };
      isArchived = true;
      
      const dbSkills = Array.isArray(row.skills_needed) ? row.skills_needed : JSON.parse(row.skills_needed || '[]');
      skillsNeeded = dbSkills;
      
      const dbMembers = Array.isArray(row.members) ? row.members : JSON.parse(row.members || '[]');
      members = dbMembers.map((p: any) => ({
        id: p.id,
        nama: p.nama ?? '',
        jurusan: p.jurusan ?? '',
        avatar: p.avatar ?? '',
        skills: p.skills ? (Array.isArray(p.skills) ? p.skills : p.skills.split(',').filter(Boolean)) : [],
        bio: p.bio ?? null
      }));
    } else {
      // 2. Flow normal dari basis data Redis
      try { memberIds = await redis.smembers(`project:${id}:members`); } catch (_) {}
      try { skillsNeeded = await redis.smembers(`project:${id}:skills_needed`); } catch (_) {}
      try { applicantIds = await redis.smembers(`project:${id}:applicants`); } catch (_) {}
      try { acceptedIds = await redis.smembers(`project:${id}:accepted`); } catch (_) {}

      for (const memberId of memberIds) {
        try {
          const p = (await redis.hgetall(`user:${memberId}:profile`)) as any;
          if (p && p.id) {
            members.push({ 
              id: p.id, 
              nama: p.nama ?? '', 
              jurusan: p.jurusan ?? '', 
              avatar: p.avatar ?? '', 
              skills: p.skills ? p.skills.split(',').filter(Boolean) : [],
              bio: p.bio ?? null
            });
          }
        } catch (_) {}
      }
    }

    // Resolusi Profil Owner (selalu dinamis dari Redis jika ada agar up-to-date)
    try {
      if (info.owner_id) {
        ownerProfile = (await redis.hgetall(`user:${info.owner_id}:profile`)) as any;
      }
    } catch (_) {}

    const ownerNama = ownerProfile?.nama ?? 'Unknown';
    const owner = ownerProfile?.id
      ? { id: ownerProfile.id, nama: ownerProfile.nama ?? '', avatar: ownerProfile.avatar ?? '', email: ownerProfile.email ?? '', bio: ownerProfile.bio ?? null }
      : { id: info.owner_id ?? '', nama: 'Unknown', avatar: '', email: '', bio: null };

    const isOwner = !!currentUserId && currentUserId === info.owner_id;
    const isMember = !!currentUserId && (isArchived ? members.some(m => m.id === currentUserId) : memberIds.includes(currentUserId));
    const isApplicant = !!currentUserId && !isArchived && applicantIds.includes(currentUserId);
    const isAccepted = !!currentUserId && !isArchived && acceptedIds.includes(currentUserId);

    const hasAccessToContacts = isOwner || isMember || isAccepted;

    // Filter kontak data personal jika tidak memiliki akses anggota tim
    if (!hasAccessToContacts) {
      owner.bio = null;
      members.forEach(m => m.bio = null);
    }

    return NextResponse.json({
      project: {
        id: info.id,
        judul: info.judul ?? '',
        deskripsi: info.deskripsi ?? '',
        bidang: info.bidang ?? '',
        kategori: info.kategori ?? info.bidang ?? '',
        rumpun: info.rumpun ?? '',
        status: info.status ?? 'open',
        cari_langsung: info.cari_langsung === 'true',
        created_at: info.created_at ?? '',
        owner_id: info.owner_id ?? '',
        owner_nama: ownerNama,
        owner,
        members,
        member_count: members.length,
        applicant_count: applicantIds.length,
        slots: parseInt(info.slots) || 2,
        skills_needed: skillsNeeded,
        is_owner: isOwner,
        is_member: isMember,
        is_applicant: isApplicant,
        is_accepted: isAccepted,
        show_owner_contact: isAccepted || isOwner,
        is_archived: isArchived
      },
    });
  } catch (error) {
    console.error('[Get Project Detail Error]', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}

export async function DELETE(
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

    const members = await redis.smembers(`project:${projectId}:members`);
    await Promise.all([
      redis.del(`project:${projectId}:info`),
      redis.del(`project:${projectId}:members`),
      redis.del(`project:${projectId}:skills_needed`),
      redis.del(`project:${projectId}:applicants`),
      redis.del(`project:${projectId}:accepted`),
      redis.zrem('wecollab:active_projects', projectId),
    ]);
    for (const memberId of members) {
      await redis.srem(`user:${memberId}:projects`, projectId);
      if (memberId !== userId) {
        await createNotification(memberId, {
          type: 'project_deleted',
          message: `Project "${info.judul}" telah dihapus oleh pemiliknya`,
          projectId,
          project_id: projectId,
          projectName: info.judul,
          project_judul: info.judul,
        });
      }
    }

    return NextResponse.json({ message: 'Project berhasil dihapus' });
  } catch (error) {
    console.error('[Delete Project Error]', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}

export async function PUT(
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

    const { judul, deskripsi, bidang, kategori, rumpun, status, skills_needed, slots } = await req.json();
    const finalBidang = bidang || kategori || '';

    const updateFields: Record<string, string> = {};
    if (judul !== undefined) updateFields.judul = judul;
    if (deskripsi !== undefined) updateFields.deskripsi = deskripsi;
    if (finalBidang !== undefined) {
      updateFields.bidang = finalBidang;
      updateFields.kategori = finalBidang;
    }
    if (rumpun !== undefined) updateFields.rumpun = rumpun || '';
    if (status !== undefined) updateFields.status = status || 'open';
    if (slots !== undefined) updateFields.slots = slots.toString();

    if (Object.keys(updateFields).length > 0) {
      await redis.hset(`project:${projectId}:info`, updateFields);
    }

    if (skills_needed !== undefined && Array.isArray(skills_needed)) {
      await redis.del(`project:${projectId}:skills_needed`);
      for (const skill of skills_needed) {
        const ns = skill.trim();
        if (ns) await redis.sadd(`project:${projectId}:skills_needed`, ns);
      }
    }

    // ─── PENTING: Jika status proyek dirubah menjadi "Closed" ───
    if (status === 'Closed') {
      try {
        // 1. Ambil data terbaru dari Redis untuk disimpan ke PostgreSQL Neon
        const latestInfo = (await redis.hgetall(`project:${projectId}:info`)) as any;
        const members = await redis.smembers(`project:${projectId}:members`);
        const skills = await redis.smembers(`project:${projectId}:skills_needed`);
        
        // Kumpulkan profil lengkap anggota tim saat ini
        const memberProfiles = [];
        for (const mId of members) {
          const profile = await redis.hgetall(`user:${mId}:profile`);
          if (profile) memberProfiles.push(profile);
        }

        // 2. Simpan cadangan data beku ke closed_projects PostgreSQL Neon (Upsert)
        if (pool) {
          await pool.query(
          `INSERT INTO closed_projects (id, judul, deskripsi, bidang, kategori, rumpun, status, owner_id, created_at, slots, skills_needed, members)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
           ON CONFLICT (id) DO UPDATE SET
             judul = EXCLUDED.judul,
             deskripsi = EXCLUDED.deskripsi,
             bidang = EXCLUDED.bidang,
             kategori = EXCLUDED.kategori,
             rumpun = EXCLUDED.rumpun,
             status = EXCLUDED.status,
             owner_id = EXCLUDED.owner_id,
             created_at = EXCLUDED.created_at,
             slots = EXCLUDED.slots,
             skills_needed = EXCLUDED.skills_needed,
             members = EXCLUDED.members`,
          [
            projectId,
            latestInfo.judul || '',
            latestInfo.deskripsi || '',
            latestInfo.bidang || latestInfo.kategori || '',
            latestInfo.kategori || latestInfo.bidang || '',
            latestInfo.rumpun || '',
            'Closed',
            latestInfo.owner_id,
            latestInfo.created_at ? parseInt(latestInfo.created_at) : Date.now(),
            parseInt(latestInfo.slots) || 2,
            JSON.stringify(skills),
            JSON.stringify(memberProfiles)
          ]
        );
        }

        // 3. Set TTL di Redis selama 90 hari (90 * 24 * 3600 detik)
        const ttl = 90 * 24 * 3600;
        await Promise.all([
          redis.expire(`project:${projectId}:info`, ttl),
          redis.expire(`project:${projectId}:members`, ttl),
          redis.expire(`project:${projectId}:skills_needed`, ttl),
          redis.expire(`project:${projectId}:applicants`, ttl),
          redis.expire(`project:${projectId}:accepted`, ttl),
        ]);
        
        console.log(`Project ${projectId} closed successfully. Backup saved to PostgreSQL and Redis TTL set to 90 days.`);
      } catch (err) {
        console.error('Failed to back up closed project to PostgreSQL:', err);
      }
    }

    return NextResponse.json({ message: 'Project berhasil diperbarui' });
  } catch (error) {
    console.error('[Update Project Error]', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}