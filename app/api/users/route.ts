import { NextRequest, NextResponse } from 'next/server';
import redis from '@/lib/redis';

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    const query = searchParams.get('q')?.toLowerCase() || '';
    
    // Fetch all users
    const userIds = await redis.smembers('wecollab:users');
    if (!userIds || userIds.length === 0) {
      return NextResponse.json({ users: [] }, { status: 200 });
    }

    const promises = userIds.map(id => redis.hgetall(`user:${id}:profile`));
    const results = await Promise.all(promises);
    
    let users = results.filter((data: any) => data && data.id); // Valid users

    if (query) {
      users = users.filter((u: any) => 
        (u.nama && u.nama.toLowerCase().includes(query)) ||
        (u.email && u.email.toLowerCase().includes(query)) ||
        (u.skills && u.skills.toLowerCase().includes(query)) ||
        (u.jurusan && u.jurusan.toLowerCase().includes(query))
      );
    }

    // Return limited fields to avoid exposing passwords, etc.
    const safeUsers = users.map((u: any) => ({
      id: u.id,
      nama: u.nama,
      email: u.email,
      jurusan: u.jurusan,
      skills: u.skills ? u.skills.split(',') : [],
      avatar: u.avatar
    }));

    return NextResponse.json({ users: safeUsers }, { status: 200 });

  } catch (error) {
    console.error('[Search Users Error]', error);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}
