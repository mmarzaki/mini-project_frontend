import { v4 as uuidv4 } from 'uuid';
import redis from '@/lib/redis';

export async function createNotification(userId: string, data: any) {
  const notif = {
    id: uuidv4(),
    timestamp: Date.now(),
    read: false,
    ...data
  };
  await redis.lpush(`user:${userId}:notifications`, JSON.stringify(notif));
  await redis.incr(`user:${userId}:notif_unread`);
}
