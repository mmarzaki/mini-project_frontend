import { v4 as uuidv4 } from 'uuid';
import redis from '@/lib/redis';
import pool from '@/lib/db';

export async function createNotification(userId: string, data: any) {
  const notif = {
    id: uuidv4(),
    timestamp: Date.now(),
    read: false,
    ...data
  };
  
  const key = `user:${userId}:notifications`;
  
  // 1. Tambahkan ke Redis list (lpush)
  await redis.lpush(key, JSON.stringify(notif));
  await redis.incr(`user:${userId}:notif_unread`);
  
  // 2. Set TTL di Redis selama 30 hari (30 * 24 * 3600 detik)
  await redis.expire(key, 30 * 24 * 3600);
  
  // 3. Batasi hanya 10 notifikasi di Redis. Jika lebih, rpop yang paling lama dan simpan ke Neon Postgres
  try {
    const len = await redis.llen(key);
    if (len > 10) {
      const popped = await redis.rpop(key);
      if (popped && pool) {
        // Upstash terkadang mengembalikan object otomatis, mari kita antisipasi
        const poppedNotif = typeof popped === 'string' ? JSON.parse(popped) : popped;
        
        await pool.query(
          `INSERT INTO archived_notifications (id, user_id, data, timestamp)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (id) DO NOTHING`,
          [poppedNotif.id, userId, JSON.stringify(poppedNotif), poppedNotif.timestamp || Date.now()]
        );
      }
    }
  } catch (error) {
    console.error('Error capping notifications and saving to PostgreSQL:', error);
  }
}
