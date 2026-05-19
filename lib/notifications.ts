import redis from '@/lib/redis';
import { v4 as uuidv4 } from 'uuid';

export type NotificationType =
  | 'new_applicant'
  | 'application_accepted'
  | 'application_rejected';

export interface Notification {
  id: string;
  type: NotificationType;
  message: string;
  project_id: string;
  project_judul: string;
  actor_nama: string;
  created_at: number;
}

/**
 * Buat notifikasi baru untuk user tertentu.
 * Dipanggil dari route handler lain — letaknya di lib/ agar
 * tidak ada cross-import antar API route (Next.js tidak mengizinkan itu).
 */
export async function createNotification(
  targetUserId: string,
  data: Omit<Notification, 'id' | 'created_at'>
) {
  const notif: Notification = {
    id: uuidv4(),
    created_at: Date.now(),
    ...data,
  };

  // Simpan di list, potong maks 50 entri
  await redis.lpush(
    `user:${targetUserId}:notifications`,
    JSON.stringify(notif)
  );
  await redis.ltrim(`user:${targetUserId}:notifications`, 0, 49);

  // Tambah counter unread
  await redis.incr(`user:${targetUserId}:notif_unread`);
}