import { NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import redis from '@/lib/redis';
import pool from '@/lib/db';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const db = searchParams.get('db'); // 'sql' or 'nosql'
  const action = searchParams.get('action'); // 'read' or 'write'

  if (!db || !action) {
    return NextResponse.json(
      { error: 'Missing parameters. Use ?db=[sql|nosql]&action=[read|write]' },
      { status: 400 }
    );
  }

  const benchmarkUserId = 'benchmark_user';
  const redisKey = `user:${benchmarkUserId}:notifications`;

  try {
    const startTime = performance.now();

    if (db === 'nosql') {
      if (action === 'write') {
        const id = uuidv4();
        const notif = {
          id,
          timestamp: Date.now(),
          read: false,
          title: 'Benchmark Notification',
          message: 'This is a test notification for benchmarking k6',
        };

        // Simpan ke Redis list
        await redis.lpush(redisKey, JSON.stringify(notif));
        // Batasi ukuran list menjadi 10 item (seperti capping asli di app)
        await redis.ltrim(redisKey, 0, 9);

        const duration = performance.now() - startTime;
        return NextResponse.json({ success: true, db, action, duration, id });
      } else if (action === 'read') {
        // Ambil 10 notifikasi teratas dari Redis
        const notifs = await redis.lrange(redisKey, 0, 9);

        const duration = performance.now() - startTime;
        return NextResponse.json({ success: true, db, action, duration, count: notifs.length });
      }
    } else if (db === 'sql') {
      if (!pool) {
        return NextResponse.json({ error: 'PostgreSQL database pool not initialized' }, { status: 500 });
      }

      if (action === 'write') {
        const id = uuidv4();
        const notif = {
          id,
          timestamp: Date.now(),
          read: false,
          title: 'Benchmark Notification',
          message: 'This is a test notification for benchmarking k6',
        };

        // Simpan ke Neon PostgreSQL
        await pool.query(
          `INSERT INTO archived_notifications (id, user_id, data, timestamp)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (id) DO NOTHING`,
          [id, benchmarkUserId, JSON.stringify(notif), notif.timestamp]
        );

        const duration = performance.now() - startTime;
        return NextResponse.json({ success: true, db, action, duration, id });
      } else if (action === 'read') {
        // Ambil 10 notifikasi teratas dari Neon PostgreSQL
        const result = await pool.query(
          `SELECT * FROM archived_notifications 
           WHERE user_id = $1 
           ORDER BY timestamp DESC 
           LIMIT 10`,
          [benchmarkUserId]
        );

        const duration = performance.now() - startTime;
        return NextResponse.json({ success: true, db, action, duration, count: result.rows.length });
      }
    }

    return NextResponse.json({ error: 'Invalid db or action parameter' }, { status: 400 });
  } catch (error: any) {
    console.error(`Benchmark error for db=${db} action=${action}:`, error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
