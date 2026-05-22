# weCollab

Platform kolaborasi mahasiswa berbasis **Redis sebagai primary database**. Mahasiswa dapat menemukan rekan kolaborasi lintas jurusan berdasarkan kecocokan skill dan rumpun ilmu — dibangun dengan Next.js dan Upstash Redis, di-deploy di Vercel.


Deployment link = https://wecollab-taupe.vercel.app/login
---

## Tech Stack

| Layer | Teknologi |
|---|---|
| Framework | Next.js 16.2.5 (App Router) |
| Language | TypeScript 91.6% |
| Database | Upstash Redis (HTTP/REST) |
| Redis Client | `@upstash/redis` — serverless-compatible |
| Auth | JWT + bcryptjs + HttpOnly Cookie |
| Deploy | Vercel (Serverless Functions) |

---

## Mengapa Redis?

WeCollab menggunakan Redis sebagai **satu-satunya database** (bukan cache). Semua data — profil user, project, session, notifikasi — disimpan di Redis. Alasannya:

- **O(1) akses** — semua operasi utama langsung by key, tanpa scan
- **SINTER native** — skill matching lintas Set dalam satu perintah
- **TTL bawaan** — session & notifikasi expire otomatis tanpa cron job
- **Serverless-friendly** — `@upstash/redis` pakai HTTP, bukan TCP persistent

---

## Hasil test SQL (Having) vs NoSQL (Sinter) for key-value testing

<img width="1923" height="725" alt="image" src="https://github.com/user-attachments/assets/5663a485-216f-46d4-ac9b-b2ca2f968bb8" />

if you want to test it yourself, pull the main branch, run node test-benchmark.js on the directory terminal

---

## Skema Redis

```
Tipe          Key Pattern                      Fungsi
────────────────────────────────────────────────────────────────
STRING        session:{token}                  Auth session · TTL 24 jam
              email:{email}                    Lookup userId saat login · O(1)
              user:{id}:notif_unread           Counter notifikasi belum dibaca
              rl:apply:{userId}                Rate limit counter · TTL 60 detik
              rl:create_project:{userId}       Rate limit counter · TTL 60 detik

HASH          user:{id}:profile                id, nama, email, password_hash,
                                               jurusan, rumpun, bio,
                                               skills (comma-separated), avatar
              project:{id}:info                id, judul, deskripsi, bidang,
                                               kategori, rumpun, status, slots,
                                               cari_langsung, owner_id, created_at

SET           project:{id}:members             User yang sudah diterima
              project:{id}:applicants          User yang sedang melamar
              project:{id}:accepted            User yang pernah diterima
              project:{id}:invited             User yang diundang langsung
              project:{id}:skills_needed       Skill yang dibutuhkan proyek
              skill:{skill}:users              Index user per skill ← SINTER
              rumpun:{rumpun}:users            Index user per rumpun ← SINTER
              user:{id}:projects               Project yang diikuti user
              wecollab:emails                  Semua email terdaftar (cek duplikat)
              wecollab:users                   Semua userId terdaftar

SORTED SET    wecollab:active_projects         projectId · score = timestamp
                                               → urut otomatis terbaru di atas

LIST          user:{id}:notifications          Notifikasi · LPUSH + LTRIM(50)
                                               TTL 30 hari
```

---

## Skill Matching dengan SINTER

Untuk menemukan kandidat yang cocok, sistem menggunakan **Set Intersection (SINTER)** — terinspirasi dari cara Amazon memfilter produk berdasarkan multi-kategori.

```
Proyek butuh: JavaScript + UI/UX + rumpun Saintek

  skill:javascript:users  =  { Abyan, Pasha, Dani }
  skill:ui-ux:users       =  { Pasha, Abyan, Budi }
  rumpun:saintek:users    =  { Abyan, Pasha, Cika }

  SINTER → { Abyan, Pasha }

Kompleksitas: O(N) · N = jumlah anggota Set terkecil
```

Hasil diurutkan dengan prioritas: rumpun sama dengan pencari tampil lebih atas.

---

## API Endpoints (18 total)

### Auth
| Method | Endpoint | Deskripsi |
|---|---|---|
| `POST` | `/api/auth/register` | Registrasi + index skill & rumpun ke Redis |
| `POST` | `/api/auth/login` | Login · verifikasi bcrypt · buat session |
| `DELETE` | `/api/auth/logout` | Logout · hapus session dari Redis |
| `GET` | `/api/auth/me` | Ambil profil + projectIds milik user |
| `PUT` | `/api/auth/me` | Update profil · sync index skill & rumpun |

### Projects
| Method | Endpoint | Deskripsi |
|---|---|---|
| `GET` | `/api/projects` | List 20 project terbaru (ZRANGE rev) |
| `POST` | `/api/projects` | Buat project · **rate limit 2/menit** |
| `GET` | `/api/projects/[id]` | Detail project + status is_owner, is_member, is_applicant, is_accepted, show_owner_contact |
| `PUT` | `/api/projects/[id]` | Update project (owner only) |
| `DELETE` | `/api/projects/[id]` | Hapus project + notif ke semua member |

### Lamaran
| Method | Endpoint | Deskripsi |
|---|---|---|
| `POST` | `/api/projects/[id]/apply` | Lamar project · **rate limit 3/menit** · notif owner |
| `DELETE` | `/api/projects/[id]/apply` | Batalkan lamaran |
| `GET` | `/api/projects/[id]/applications` | Lihat pelamar (owner only) |
| `POST` | `/api/projects/[id]/applications` | Terima/tolak pelamar (`action: accept\|reject`) |

### Invite & Bergabung
| Method | Endpoint | Deskripsi |
|---|---|---|
| `POST` | `/api/projects/[id]/invite` | Owner undang user langsung + notif |
| `POST` | `/api/projects/[id]/invites/respond` | User terima/tolak undangan |
| `POST` | `/api/projects/[id]/join` | Request bergabung + notif owner & user |

### Member
| Method | Endpoint | Deskripsi |
|---|---|---|
| `DELETE` | `/api/projects/[id]/members/[userId]` | Owner kick anggota + notif |

### Users
| Method | Endpoint | Deskripsi |
|---|---|---|
| `GET` | `/api/users` | Search user by nama/email/skill/jurusan (`?q=`) |
| `GET` | `/api/users/[id]` | Profil user by ID |

### Notifikasi
| Method | Endpoint | Deskripsi |
|---|---|---|
| `GET` | `/api/notifications` | Ambil 30 notif terbaru + unread count |
| `POST` | `/api/notifications` | Mark semua notif sebagai sudah dibaca |

---

## Anti-Spam (Rate Limiting)

Menggunakan pola `INCR + EXPIRE` di Redis — atomic, tidak bisa di-cheat bahkan di concurrent requests.

```
Lamar project   → max 3x per menit per userId
Buat project    → max 2x per menit per userId

Cara kerja:
  Request ke-1: INCR rl:apply:{userId} → 1, SET EXPIRE 60 detik
  Request ke-2: INCR rl:apply:{userId} → 2
  Request ke-3: INCR rl:apply:{userId} → 3  ← batas
  Request ke-4: INCR rl:apply:{userId} → 4  ← blocked, HTTP 429
  60 detik berlalu → key expire → counter reset otomatis
```

---

## TTL (Time To Live)

| Key | TTL | Alasan |
|---|---|---|
| `session:{token}` | 24 jam | Keamanan — session otomatis expire |
| `rl:*` | 60 detik | Window rate limit reset setiap menit |
| `user:{id}:notifications` | 30 hari | Notifikasi lama tidak relevan |
| `project:{id}:*` | 90 hari setelah Closed | Hemat memori setelah project selesai |

---

## Setup & Development

### 1. Clone & Install

```bash
git clone https://github.com/mmarzaki/weCollab.git
cd weCollab
npm install
```

### 2. Environment Variables

Buat file `.env.local`:

```env
# Upstash Redis — dari https://console.upstash.com → REST API
UPSTASH_REDIS_REST_URL=https://xxxx.upstash.io
UPSTASH_REDIS_REST_TOKEN=AXxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Auth
JWT_SECRET=ganti-dengan-string-random-min-32-karakter
```

### 3. Jalankan Development Server

```bash
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000).

---

## Deploy ke Vercel

### Mengapa `@upstash/redis` bukan `ioredis`?

`ioredis` menggunakan koneksi TCP persisten yang tidak kompatibel dengan Vercel serverless functions. `@upstash/redis` menggunakan HTTP/REST — setiap request Redis adalah HTTP call biasa, cocok untuk serverless.

### Langkah Deploy

1. Push ke GitHub
2. Import repo di [vercel.com](https://vercel.com)
3. Tambahkan environment variables di Vercel Dashboard → Settings → Environment Variables:
   ```
   UPSTASH_REDIS_REST_URL
   UPSTASH_REDIS_REST_TOKEN
   JWT_SECRET
   ```
4. Deploy otomatis setiap push ke `main`

---

## Struktur Project

```
weCollab/
├── app/
│   ├── api/
│   │   ├── auth/
│   │   │   ├── login/route.ts
│   │   │   ├── logout/route.ts
│   │   │   ├── me/route.ts
│   │   │   └── register/route.ts
│   │   ├── notifications/route.ts
│   │   ├── projects/
│   │   │   ├── route.ts
│   │   │   └── [id]/
│   │   │       ├── route.ts
│   │   │       ├── apply/route.ts
│   │   │       ├── applications/route.ts
│   │   │       ├── invite/route.ts
│   │   │       ├── invites/respond/route.ts
│   │   │       ├── join/route.ts
│   │   │       └── members/[userId]/route.ts
│   │   └── users/
│   │       ├── route.ts
│   │       └── [id]/route.ts
│   ├── components/
│   │   ├── AppHeader.tsx    ← header bersama (notif + profile)
│   │   ├── Navbar.tsx
│   │   └── Toast.tsx
│   ├── dashboard/page.tsx
│   ├── profile/page.tsx
│   └── projects/
│       ├── page.tsx
│       ├── create/page.tsx
│       └── [id]/page.tsx
├── lib/
│   ├── redis.ts             ← Upstash Redis client
│   ├── auth.ts              ← JWT + session + bcrypt
│   ├── notifications.ts     ← helper notifikasi
│   └── ratelimit.ts         ← INCR + EXPIRE anti-spam
├── .env.example
└── next.config.ts
```
---
## Penggunaan AI dalam Proyek Ini

Dalam pengembangan proyek ini, Artificial Intelligence (AI) digunakan sebagai asisten pengembang untuk hal-hal berikut:
*   **Implementasi Frontend:** Membantu penulisan dan implementasi kode HTML/CSS, sementara konsep dan rancangan desain secara keseluruhan murni dibuat sendiri.
*   **Penyempurnaan Antarmuka (UI):** Membantu memberikan saran dan penyesuaian kode agar tampilan antarmuka (UI) menjadi lebih rapi, cantik, dan responsif.
*   **Troubleshooting:** Membantu mencari solusi, mendiagnosis *error*, dan memperbaiki *bug* yang muncul selama proses pengembangan.
*   **Membantu membuat Script**: Membantu kami untuk membuat script test SQL vs NoSQL 

---
## Kontirbusi anggota
- Abyan Ammar Zaki_2406421005 - Proposal, Frontend, Backend, PPT
- Pasha Ahmad Shidqi Pratama_2406412650 - Proposal, Frontend, Backend, PPT
- Muhammad Lutfi Setiadi_2206059805 - Proposal, PPT, Testing 
---
