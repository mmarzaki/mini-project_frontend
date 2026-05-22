/**
 * BENCHMARK: Redis SINTER (ioredis TCP)  vs  PostgreSQL HAVING
 * Skill Matching — key=skill, value=users dengan skill tsb
 * Jalankan: node test-benchmark.js
 */

const Redis  = require('ioredis');
const { Pool } = require('pg');
const fs     = require('fs');
const path   = require('path');

// Parse .env
const envFile = path.join(__dirname, '.env');
if (fs.existsSync(envFile)) {
  fs.readFileSync(envFile, 'utf8').split('\n').forEach(l => {
    const m = l.match(/^([^#=]+)=["']?(.+?)["']?\s*$/);
    if (m) process.env[m[1].trim()] = m[2].trim();
  });
}

// ─── ANSI ─────────────────────────────────────────────────────────────────────
const R='\x1b[0m', B='\x1b[1m', D='\x1b[2m';
const GRN='\x1b[32m', RED='\x1b[31m', CYN='\x1b[36m', YLW='\x1b[33m';
const bold  = s => `${B}${s}${R}`;
const dim   = s => `${D}${s}${R}`;
const green = s => `${GRN}${s}${R}`;
const red   = s => `${RED}${s}${R}`;
const cyan  = s => `${CYN}${s}${R}`;
const yellow= s => `${YLW}${s}${R}`;

// pad berdasarkan panjang VISUAL (tanpa ANSI escape codes)
const stripAnsi = s => s.replace(/\x1b\[[0-9;]*m/g, '');
const padR = (s, n) => s + ' '.repeat(Math.max(0, n - stripAnsi(s).length));
const padL = (s, n) => ' '.repeat(Math.max(0, n - stripAnsi(s).length)) + s;

const W  = 74;
const ln = (ch = '─') => ch.repeat(W);

// ─── CONFIG ───────────────────────────────────────────────────────────────────
const USERS      = 1000;
const MATCH_OPS  = 500;
const SKILL_POOL = [
  'python','javascript','react','node.js','sql',
  'machine-learning','docker','kotlin','swift','flutter',
  'php','laravel','go','typescript','redis',
];

const randSkills = (n = 3) =>
  [...SKILL_POOL].sort(() => Math.random() - 0.5).slice(0, n);

function calcStats(arr) {
  if (!arr.length) return { min: 0, avg: 0, p95: 0, max: 0 };
  arr.sort((a, b) => a - b);
  const sum = arr.reduce((a, b) => a + b, 0);
  return {
    min: arr[0],
    avg: sum / arr.length,
    p95: arr[Math.floor(arr.length * 0.95)],
    max: arr[arr.length - 1],
  };
}

function progressBar(done, total, colorFn, label) {
  const pct  = done / total;
  const fill = Math.round(pct * 30);
  const bar  = green('█'.repeat(fill)) + dim('░'.repeat(30 - fill));
  const pcts = `${(pct * 100).toFixed(0)}%`.padStart(4);
  process.stdout.write(
    `\r  ${colorFn(label.padEnd(20))} [${bar}] ${pcts}  ${String(done).padStart(4)}/${total}`
  );
}

// ─── KONEKSI ──────────────────────────────────────────────────────────────────
const redis = new Redis(process.env.REDIS_URL, {
  tls: {},
  maxRetriesPerRequest: 3,
  connectTimeout: 10000,
  lazyConnect: true,
});

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 10,
});

// ═══════════════════════════════════════════════════════════════════════════════
//  WARM-UP
// ═══════════════════════════════════════════════════════════════════════════════
async function warmupRedis() {
  await Promise.all(SKILL_POOL.map(sk => redis.del(`bench:skill:${sk}`))).catch(() => {});
  const BATCH = 50;
  for (let i = 0; i < USERS; i += BATCH) {
    const end = Math.min(i + BATCH, USERS);
    const pl  = redis.pipeline();
    for (let j = i; j < end; j++) {
      for (const sk of randSkills(3)) pl.sadd(`bench:skill:${sk}`, `u${j}`);
    }
    await pl.exec();
    progressBar(end, USERS, cyan, 'Redis warm-up');
  }
  const plExp = redis.pipeline();
  for (const sk of SKILL_POOL) plExp.expire(`bench:skill:${sk}`, 600);
  await plExp.exec();
  process.stdout.write('\n');
}

async function warmupSQL() {
  await pool.query(`DELETE FROM bench_user_skills WHERE user_id LIKE 'u%'`).catch(() => {});
  const BATCH = 100;
  for (let i = 0; i < USERS; i += BATCH) {
    const end = Math.min(i + BATCH, USERS);
    const vals = [], params = [];
    let p = 1;
    for (let j = i; j < end; j++) {
      for (const sk of randSkills(3)) {
        vals.push(`($${p++},$${p++})`);
        params.push(`u${j}`, sk);
      }
    }
    await pool.query(
      `INSERT INTO bench_user_skills(user_id,skill) VALUES ${vals.join(',')} ON CONFLICT DO NOTHING`,
      params
    );
    progressBar(end, USERS, yellow, 'SQL warm-up');
  }
  process.stdout.write('\n');
}

// ═══════════════════════════════════════════════════════════════════════════════
//  BENCHMARK
// ═══════════════════════════════════════════════════════════════════════════════
async function benchSinter() {
  const times = []; let succeeded = 0, failed = 0;
  for (let i = 0; i < MATCH_OPS; i++) {
    const keys = randSkills(2).map(sk => `bench:skill:${sk}`);
    const t0   = performance.now();
    try {
      await redis.sinter(...keys);
      times.push(performance.now() - t0); succeeded++;
    } catch { failed++; }
    if ((i + 1) % 10 === 0) progressBar(i + 1, MATCH_OPS, cyan, 'Redis SINTER');
  }
  progressBar(MATCH_OPS, MATCH_OPS, cyan, 'Redis SINTER');
  process.stdout.write('\n');
  return { ...calcStats(times), succeeded, failed };
}

async function benchHaving() {
  const times = []; let succeeded = 0, failed = 0;
  for (let i = 0; i < MATCH_OPS; i++) {
    const skills = randSkills(2);
    const t0     = performance.now();
    try {
      await pool.query(
        `SELECT user_id FROM bench_user_skills
         WHERE skill = ANY($1::text[])
         GROUP BY user_id HAVING count(DISTINCT skill) = $2`,
        [skills, skills.length]
      );
      times.push(performance.now() - t0); succeeded++;
    } catch { failed++; }
    if ((i + 1) % 10 === 0) progressBar(i + 1, MATCH_OPS, yellow, 'SQL HAVING');
  }
  progressBar(MATCH_OPS, MATCH_OPS, yellow, 'SQL HAVING');
  process.stdout.write('\n');
  return { ...calcStats(times), succeeded, failed };
}

// ═══════════════════════════════════════════════════════════════════════════════
//  TABEL
// ═══════════════════════════════════════════════════════════════════════════════
//  Lebar kolom (karakter visual, tidak termasuk ANSI):
//  OPERASI=14  SUCCEEDED=14  FAILED=8  MIN=9  AVG=9  p95=9  MAX=9
const COL = { op: 14, succ: 14, fail: 8, stat: 9 };

function tableTop() {
  return (
    `  ┌─${'─'.repeat(COL.op)}─┬─${'─'.repeat(COL.succ)}─┬─${'─'.repeat(COL.fail)}─` +
    `┬─${'─'.repeat(COL.stat)}─┬─${'─'.repeat(COL.stat)}─┬─${'─'.repeat(COL.stat)}─┬─${'─'.repeat(COL.stat)}─┐`
  );
}
function tableMid() { return tableTop().replace(/┌/g,'├').replace(/┐/g,'┤').replace(/┬/g,'┼'); }
function tableBot() { return tableTop().replace(/┌/g,'└').replace(/┐/g,'┘').replace(/┬/g,'┴'); }

function tableHeader() {
  const c0 = bold('OPERASI'.padEnd(COL.op));
  const c1 = bold(green('SUCCEEDED'.padStart(COL.succ)));
  const c2 = bold(red('FAILED'.padStart(COL.fail)));
  const c3 = bold('MIN'.padStart(COL.stat));
  const c4 = bold('AVG'.padStart(COL.stat));
  const c5 = bold(yellow('p95'.padStart(COL.stat)));
  const c6 = bold('MAX'.padStart(COL.stat));
  return `  │ ${c0} │ ${c1} │ ${c2} │ ${c3} │ ${c4} │ ${c5} │ ${c6} │`;
}

function tableRow(label, colorFn, res) {
  const ms   = v => `${Number(v).toFixed(2)} ms`;
  const tot  = res.succeeded + res.failed;
  const sp   = `${res.succeeded}/${tot} (${((res.succeeded / tot) * 100).toFixed(0)}%)`;
  const fp   = `${res.failed} (${((res.failed / tot) * 100).toFixed(0)}%)`;

  // Pad berdasarkan panjang visual
  const c0 = colorFn(bold(padR(label, COL.op)));
  const c1 = green(padL(sp, COL.succ));
  const c2 = red(padL(fp, COL.fail));
  const c3 = padL(ms(res.min), COL.stat);
  const c4 = bold(padL(ms(res.avg), COL.stat));
  const c5 = yellow(padL(ms(res.p95), COL.stat));
  const c6 = padL(ms(res.max), COL.stat);

  return `  │ ${c0} │ ${c1} │ ${c2} │ ${c3} │ ${c4} │ ${c5} │ ${c6} │`;
}

// ─── MAIN ──────────────────────────────────────────────────────────────────────
async function main() {
  // HEADER
  console.log();
  console.log(cyan(bold(`  ╔${'═'.repeat(W - 2)}╗`)));
  console.log(
    cyan(bold('  ║')) +
    bold('  BENCHMARK: Redis SINTER (ioredis)  vs  PostgreSQL HAVING'.padEnd(W - 2)) +
    cyan(bold('║'))
  );
  console.log(
    cyan(bold('  ║')) +
    dim(`  key=skill · value=users · ${USERS} warm-up · ${MATCH_OPS} operasi match`.padEnd(W - 2)) +
    cyan(bold('║'))
  );
  console.log(cyan(bold(`  ╚${'═'.repeat(W - 2)}╝`)));
  console.log();

  // KONEKSI
  process.stdout.write(dim('  Menghubungkan ke database...\n'));
  try {
    await redis.connect();
    await redis.ping();
    console.log(`  ${green('✔')} Redis (ioredis TCP TLS)   — terhubung`);
  } catch (e) {
    console.log(`  ${red('✘')} Redis gagal: ${e.message}`); process.exit(1);
  }
  try {
    await pool.query('SELECT 1');
    console.log(`  ${green('✔')} PostgreSQL (Neon)         — terhubung`);
  } catch (e) {
    console.log(`  ${red('✘')} PostgreSQL gagal: ${e.message}`); process.exit(1);
  }
  await pool.query(`
    CREATE TABLE IF NOT EXISTS bench_user_skills (
      user_id TEXT NOT NULL, skill TEXT NOT NULL,
      PRIMARY KEY (user_id, skill)
    );
    CREATE INDEX IF NOT EXISTS idx_bench_skill ON bench_user_skills(skill);
  `).catch(() => {});
  console.log(`  ${green('✔')} Tabel bench_user_skills   — siap`);

  // FASE 1: WARM-UP
  console.log();
  console.log(bold(`  ── FASE 1: WARM-UP ${'─'.repeat(W - 19)}`));
  console.log();
  await warmupRedis();
  await warmupSQL();
  const sample = await redis.scard('bench:skill:python');
  console.log();
  console.log(`  ${green('✔')} Cache Redis terisi  — bench:skill:python → ${green(bold(String(sample)))} users`);
  console.log(`  ${green('✔')} PostgreSQL terisi   — ${USERS.toLocaleString()} users dengan skill masing-masing`);

  // FASE 2: BENCHMARK
  console.log();
  console.log(bold(`  ── FASE 2: BENCHMARK ${'─'.repeat(W - 21)}`));
  console.log();
  const sinter = await benchSinter();
  await new Promise(res => setTimeout(res, 300));
  const having = await benchHaving();

  // TABEL HASIL
  console.log();
  console.log(bold(`  ── HASIL ${'─'.repeat(W - 9)}`));
  console.log();
  console.log(tableTop());
  console.log(tableHeader());
  console.log(tableMid());
  console.log(tableRow('Redis SINTER', cyan,   sinter));
  console.log(tableRow('SQL HAVING',   yellow, having));
  console.log(tableBot());

  // SUCCEEDED / FAILED BAR
  console.log();
  for (const [label, colorFn, res] of [
    ['Redis SINTER', cyan,   sinter],
    ['SQL HAVING',   yellow, having],
  ]) {
    const tot  = res.succeeded + res.failed;
    const fill = Math.round((res.succeeded / tot) * 28);
    const bar  = green('█'.repeat(fill)) +
                 (res.failed > 0 ? red('█'.repeat(28 - fill)) : dim('░'.repeat(28 - fill)));
    const sp   = green(`✔ ${res.succeeded}/${tot} (${((res.succeeded / tot) * 100).toFixed(1)}%)`);
    const fp   = red(`✘ ${res.failed} (${((res.failed / tot) * 100).toFixed(1)}%)`);
    console.log(`  ${colorFn(bold(label.padEnd(14)))} [${bar}]  ${sp}    ${fp}`);
  }

  // KESIMPULAN
  const ratio   = having.avg / sinter.avg;
  const speedX  = (ratio >= 1 ? ratio : 1 / ratio).toFixed(2);
  const selisih = Math.abs(having.avg - sinter.avg).toFixed(2);
  const ms      = v => `${Number(v).toFixed(2)} ms`;

  console.log();
  console.log(bold(`  ── KESIMPULAN ${'─'.repeat(W - 14)}`));
  console.log();
  if (ratio >= 1) {
    console.log(`  ${green('★')} ${cyan(bold('Redis SINTER'))} lebih cepat ${bold(speedX + 'x')} lipat dari ${dim('SQL HAVING')}`);
  } else {
    console.log(`  ${yellow('★')} ${yellow(bold('SQL HAVING'))} lebih cepat ${bold(speedX + 'x')} lipat dari ${dim('Redis SINTER')}`);
  }
  console.log(`  ${dim(`  Redis avg: ${ms(sinter.avg)}  ·  SQL avg: ${ms(having.avg)}  ·  selisih: ${selisih} ms`)}`);

  // CLEANUP
  console.log();
  process.stdout.write(dim('  Membersihkan data benchmark...'));
  try {
    await pool.query(`DELETE FROM bench_user_skills WHERE user_id LIKE 'u%'`);
    const pl = redis.pipeline();
    for (const sk of SKILL_POOL) pl.del(`bench:skill:${sk}`);
    await pl.exec();
    console.log(` ${green('✔')}`);
  } catch { console.log(` ${yellow('⚠ parsial')}`); }

  console.log();
  console.log(cyan(bold(`  ${'═'.repeat(W)}`)));
  console.log(cyan(bold(`    Selesai! ${(MATCH_OPS * 2).toLocaleString()} operasi match dieksekusi. Warm-up: ${USERS.toLocaleString()} users × 2 DB.`)));
  console.log(cyan(bold(`  ${'═'.repeat(W)}`)));
  console.log();

  redis.disconnect();
  await pool.end();
  process.exit(0);
}

main().catch(err => {
  console.error(`\n  ${RED}${B}FATAL ERROR:${R} ${err.message}\n`);
  process.exit(1);
});
