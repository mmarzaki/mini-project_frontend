import { Pool } from 'pg';

let pool: Pool | null = null;

if (process.env.DATABASE_URL) {
  if (process.env.NODE_ENV === 'production') {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: {
        rejectUnauthorized: false
      }
    });
  } else {
    // Prevent multiple pools in development
    if (!(global as any).pgPool) {
      (global as any).pgPool = new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: {
          rejectUnauthorized: false
        }
      });
    }
    pool = (global as any).pgPool;
  }

  // Automatic tables initialization
  if (pool) {
    pool.query(`
      CREATE TABLE IF NOT EXISTS archived_notifications (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        data JSONB NOT NULL,
        timestamp BIGINT NOT NULL
      );
      
      CREATE TABLE IF NOT EXISTS closed_projects (
        id VARCHAR(255) PRIMARY KEY,
        judul TEXT NOT NULL,
        deskripsi TEXT,
        bidang VARCHAR(255),
        kategori VARCHAR(255),
        rumpun VARCHAR(255),
        status VARCHAR(50) DEFAULT 'Closed',
        owner_id VARCHAR(255) NOT NULL,
        created_at BIGINT,
        slots INT DEFAULT 2,
        skills_needed JSONB DEFAULT '[]',
        members JSONB DEFAULT '[]',
        saved_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `)
    .then(() => console.log('PostgreSQL Neon tables verified/created successfully.'))
    .catch(err => console.error('Failed to initialize PostgreSQL Neon tables:', err));
  }
} else {
  console.warn('⚠️ WARNING: DATABASE_URL is not set in environment variables. PostgreSQL Neon features are disabled.');
}

export default pool;
