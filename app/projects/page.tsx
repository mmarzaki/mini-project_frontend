'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AppHeader from '../components/AppHeader';
import SkillPicker from '../components/SkillPicker';
import { Toast, useToast, LoadingSpinner } from '../components/Toast';

interface Project {
  id: string; judul: string; deskripsi: string; bidang: string; kategori: string;
  rumpun: string; status: string; owner_id: string; owner_nama: string;
  skills_needed: string[]; member_count: number; applicant_count: number; created_at: string;
}

const S = { bg: '#FFF7EE', card: '#ede8e1', border: '1.5px solid #1a1a1a', radius: 12, shadow: '4px 4px 0 #1a1a1a', font: "'Helvetica Neue',Helvetica,Arial,sans-serif", serif: "'Neuton',Georgia,serif" };
const BIDANG = ['Lomba', 'Research', 'Proyek', 'Lainnya'];
const RUMPUN = ['Saintek', 'Soshum', 'Bahasa'];

const Chip = ({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) => (
  <button onClick={onClick} style={{ padding: '6px 16px', borderRadius: 6, fontSize: 12, fontWeight: 500, fontFamily: S.font, cursor: 'pointer', border: active ? '1.5px solid #1a1a1a' : '1px solid #ccc8c0', background: active ? '#1a1a1a' : S.card, color: active ? S.bg : '#555', textTransform: 'uppercase' as const, letterSpacing: '0.04em', transition: 'all 0.15s' }}>
    {label}
  </button>
);

const Tag = ({ label, color = '#555', bg = '#ede8e1' }: { label: string; color?: string; bg?: string }) => (
  <span style={{ background: bg, color, fontSize: 11, fontWeight: 600, padding: '2px 9px', borderRadius: 4, fontFamily: S.font, letterSpacing: '0.03em' }}>{label}</span>
);

export default function ProjectsPage() {
  const router = useRouter();
  const { toast, showToast, hideToast } = useToast();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('Semua');
  const [showCreate, setShowCreate] = useState(false);
  const [step, setStep] = useState(1);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ judul: '', deskripsi: '', bidang: '', rumpun: '', skills_needed: [] as string[], cari_langsung: false });

  useEffect(() => { fetchProjects(); }, []);

  const fetchProjects = async () => {
    setLoading(true);
    try { const r = await fetch('/api/projects'); const d = await r.json(); if (d.projects) setProjects(d.projects); }
    finally { setLoading(false); }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.judul || !form.bidang) { showToast('Judul dan bidang wajib diisi', 'error'); return; }
    setCreating(true);
    try {
      const res = await fetch('/api/projects', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, kategori: form.bidang }) });
      const data = await res.json();
      if (!res.ok) showToast(data.error || 'Gagal membuat project', 'error');
      else {
        showToast('Project berhasil dibuat! 🚀', 'success');
        setShowCreate(false); setStep(1);
        setForm({ judul: '', deskripsi: '', bidang: '', rumpun: '', skills_needed: [], cari_langsung: false });
        await fetchProjects();
        if (form.cari_langsung) router.push(`/match?skills=${form.skills_needed.join(',')}&rumpun=${form.rumpun}`);
      }
    } catch { showToast('Koneksi gagal', 'error'); }
    finally { setCreating(false); }
  };

  const filtered = filter === 'Semua' ? projects : projects.filter(p => p.bidang === filter || p.kategori === filter);

  const inp: React.CSSProperties = { width: '100%', padding: '10px 14px', border: '1px solid #ccc8c0', borderRadius: 6, fontSize: 14, fontFamily: S.font, color: '#1a1a1a', background: S.card, outline: 'none', boxSizing: 'border-box' };
  const lbl: React.CSSProperties = { fontSize: 11, fontWeight: 600, color: '#555', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6, display: 'block', fontFamily: S.font };

  return (
    <>
      {toast && <Toast message={toast.message} type={toast.type} onClose={hideToast} />}
      <AppHeader />

      {/* Modal Buat Project */}
      {showCreate && (
        <div onClick={e => { if (e.target === e.currentTarget) { setShowCreate(false); setStep(1); } }} style={{ position: 'fixed', inset: 0, background: 'rgba(26,26,26,0.55)', zIndex: 300, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <div style={{ background: S.bg, border: S.border, borderRadius: 12, width: '100%', maxWidth: 560, boxShadow: S.shadow, maxHeight: '90vh', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            {/* Modal header */}
            <div style={{ padding: '22px 28px 18px', borderBottom: S.border, background: S.card }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <h2 style={{ fontFamily: S.serif, fontSize: 24, fontWeight: 400, color: '#1a1a1a', letterSpacing: '-0.02em' }}>Buat Project</h2>
                <button onClick={() => { setShowCreate(false); setStep(1); }} style={{ background: 'none', border: '1px solid #ccc8c0', borderRadius: 6, width: 30, height: 30, cursor: 'pointer', fontSize: 16, color: '#555' }}>×</button>
              </div>
              {/* Step indicator */}
              <div style={{ display: 'flex', gap: 0, marginTop: 14, border: '1px solid #ccc8c0', borderRadius: 6, overflow: 'hidden' }}>
                {['Info Dasar', 'Detail & Skill'].map((s, i) => (
                  <div key={s} style={{ flex: 1, padding: '6px 0', textAlign: 'center', fontSize: 11, fontWeight: 600, fontFamily: S.font, textTransform: 'uppercase', letterSpacing: '0.06em', background: step === i + 1 ? '#1a1a1a' : 'transparent', color: step === i + 1 ? S.bg : '#888', borderRight: i === 0 ? '1px solid #ccc8c0' : 'none' }}>
                    {i + 1}. {s}
                  </div>
                ))}
              </div>
            </div>

            <form onSubmit={handleCreate} style={{ padding: '24px 28px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
              {step === 1 ? (
                <>
                  <div><label style={lbl}>Judul Project <span style={{ color: '#c0392b' }}>*</span></label><input style={inp} value={form.judul} onChange={e => setForm(p => ({ ...p, judul: e.target.value }))} placeholder="Nama projectmu..." /></div>
                  <div>
                    <label style={lbl}>Bidang <span style={{ color: '#c0392b' }}>*</span></label>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {BIDANG.map(b => <Chip key={b} label={b} active={form.bidang === b} onClick={() => setForm(p => ({ ...p, bidang: b }))} />)}
                    </div>
                  </div>
                  <div>
                    <label style={lbl}>Rumpun yang Dibutuhkan</label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      {[...RUMPUN, 'Semua'].map(r => <Chip key={r} label={r} active={r === 'Semua' ? !form.rumpun : form.rumpun === r} onClick={() => setForm(p => ({ ...p, rumpun: r === 'Semua' ? '' : r }))} />)}
                    </div>
                  </div>
                  <div><label style={lbl}>Deskripsi</label><textarea style={{ ...inp, resize: 'vertical', lineHeight: 1.5 }} rows={3} value={form.deskripsi} onChange={e => setForm(p => ({ ...p, deskripsi: e.target.value }))} placeholder="Ceritakan projectmu..." /></div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 4, borderTop: '1px solid rgba(26,26,26,0.1)' }}>
                    <button type="button" onClick={() => { setShowCreate(false); setStep(1); }} style={{ padding: '10px 20px', background: 'transparent', border: '1px solid #ccc8c0', borderRadius: 6, fontSize: 13, fontWeight: 500, cursor: 'pointer', color: '#555', fontFamily: S.font }}>Batal</button>
                    <button type="button" onClick={() => { if (!form.judul || !form.bidang) { showToast('Judul dan bidang wajib diisi', 'error'); return; } setStep(2); }} style={{ padding: '10px 24px', background: '#1a1a1a', color: S.bg, border: '1.5px solid #1a1a1a', borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: S.font }}>Lanjut →</button>
                  </div>
                </>
              ) : (
                <>
                  <SkillPicker selectedSkills={form.skills_needed} onChange={s => setForm(p => ({ ...p, skills_needed: s }))} label="Skills yang Dibutuhkan (opsional)" maxSkills={8} />
                  <div>
                    <label style={lbl}>Setelah Dibuat</label>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {[{ v: false, icon: '💾', label: 'Simpan & biarkan orang melamar', desc: 'Project tampil di daftar, orang bisa apply' }, { v: true, icon: '🔍', label: 'Langsung cari anggota', desc: 'Redirect ke halaman match dengan filter project ini' }].map(opt => (
                        <button key={String(opt.v)} type="button" onClick={() => setForm(p => ({ ...p, cari_langsung: opt.v }))} style={{ padding: '11px 14px', border: form.cari_langsung === opt.v ? S.border : '1px solid #ccc8c0', borderRadius: 8, background: form.cari_langsung === opt.v ? '#1a1a1a' : S.card, cursor: 'pointer', textAlign: 'left', fontFamily: S.font, transition: 'all 0.15s' }}>
                          <div style={{ fontWeight: 600, fontSize: 13, color: form.cari_langsung === opt.v ? S.bg : '#1a1a1a' }}>{opt.icon} {opt.label}</div>
                          <div style={{ fontSize: 11, color: form.cari_langsung === opt.v ? 'rgba(255,247,238,0.6)' : '#888', marginTop: 3 }}>{opt.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 4, borderTop: '1px solid rgba(26,26,26,0.1)' }}>
                    <button type="button" onClick={() => setStep(1)} style={{ padding: '10px 20px', background: 'transparent', border: '1px solid #ccc8c0', borderRadius: 6, fontSize: 13, fontWeight: 500, cursor: 'pointer', color: '#555', fontFamily: S.font }}>← Kembali</button>
                    <button type="submit" disabled={creating} style={{ padding: '10px 24px', background: '#1a1a1a', color: S.bg, border: '1.5px solid #1a1a1a', borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: creating ? 'not-allowed' : 'pointer', fontFamily: S.font, opacity: creating ? 0.6 : 1, display: 'flex', alignItems: 'center', gap: 8 }}>
                      {creating ? <LoadingSpinner size={14} /> : null} {creating ? 'Membuat...' : (form.cari_langsung ? '🔍 Buat & Cari' : '🚀 Publikasikan')}
                    </button>
                  </div>
                </>
              )}
            </form>
          </div>
        </div>
      )}

      <main style={{ paddingTop: 56, minHeight: '100vh', background: S.bg, fontFamily: S.font }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', padding: '0 28px' }}>

          {/* Page header */}
          <div style={{ padding: '32px 0 24px', borderBottom: S.border, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h1 style={{ fontFamily: S.serif, fontSize: 30, fontWeight: 400, color: '#1a1a1a', letterSpacing: '-0.02em', marginBottom: 4 }}>Browse Projects</h1>
              <p style={{ fontSize: 13, color: '#888' }}>{projects.length} project aktif</p>
            </div>
            <button onClick={() => setShowCreate(true)} style={{ padding: '10px 22px', background: '#1a1a1a', color: S.bg, border: '1.5px solid #1a1a1a', borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: S.font, transition: 'all 0.15s' }}>+ Buat Project</button>
          </div>

          {/* Filter row */}
          <div style={{ display: 'flex', gap: 8, padding: '20px 0 16px', flexWrap: 'wrap' }}>
            {['Semua', ...BIDANG].map(k => <Chip key={k} label={k} active={filter === k} onClick={() => setFilter(k)} />)}
          </div>

          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><LoadingSpinner size={30} /></div>
          ) : filtered.length === 0 ? (
            <div style={{ background: S.card, border: S.border, borderRadius: 12, padding: 60, textAlign: 'center' }}>
              <div style={{ fontSize: 40, marginBottom: 14 }}>📭</div>
              <h3 style={{ fontFamily: S.serif, fontSize: 22, fontWeight: 400, color: '#1a1a1a', marginBottom: 8 }}>Belum ada project</h3>
              <p style={{ fontSize: 13, color: '#888', marginBottom: 20 }}>Jadilah yang pertama membuat project!</p>
              <button onClick={() => setShowCreate(true)} style={{ padding: '10px 22px', background: '#1a1a1a', color: S.bg, border: '1.5px solid #1a1a1a', borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: S.font }}>+ Buat Project</button>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))', gap: 16, paddingBottom: 60 }}>
              {filtered.map(p => (
                <Link key={p.id} href={`/projects/${p.id}`} style={{ textDecoration: 'none' }}>
                  <div style={{ background: S.bg, border: S.border, borderRadius: 10, padding: 20, cursor: 'pointer', transition: 'box-shadow 0.15s, transform 0.15s', boxSizing: 'border-box' as const }}
                    onMouseEnter={e => { const el = e.currentTarget as HTMLElement; el.style.boxShadow = '3px 3px 0 #1a1a1a'; el.style.transform = 'translate(-1px,-1px)'; }}
                    onMouseLeave={e => { const el = e.currentTarget as HTMLElement; el.style.boxShadow = 'none'; el.style.transform = 'none'; }}>
                    <div style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
                      {p.bidang && <Tag label={p.bidang} />}
                      {p.rumpun && <Tag label={p.rumpun} color="#7627bb" bg="#f3e8ff" />}
                      <Tag label={p.status === 'open' ? 'Open' : 'Closed'} color={p.status === 'open' ? '#137333' : '#888'} bg={p.status === 'open' ? '#e6f4ea' : '#ede8e1'} />
                    </div>
                    <h3 style={{ fontFamily: S.serif, fontSize: 18, fontWeight: 400, color: '#1a1a1a', margin: '0 0 4px', letterSpacing: '-0.01em' }}>{p.judul}</h3>
                    <p style={{ fontSize: 12, color: '#888', margin: '0 0 10px' }}>oleh {p.owner_nama}</p>
                    {p.deskripsi && <p style={{ fontSize: 13, color: '#555', margin: '0 0 12px', lineHeight: 1.5, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{p.deskripsi}</p>}
                    {p.skills_needed.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 12 }}>
                        {p.skills_needed.slice(0, 4).map(s => <Tag key={s} label={s} color="#1a1a1a" bg="#e8e3dc" />)}
                        {p.skills_needed.length > 4 && <Tag label={`+${p.skills_needed.length - 4}`} color="#888" bg="#ede8e1" />}
                      </div>
                    )}
                    <div style={{ fontSize: 12, color: '#888', display: 'flex', justifyContent: 'space-between' }}>
                      <span>{p.member_count} anggota · {p.applicant_count || 0} pelamar</span>
                      <span style={{ fontWeight: 600, color: '#1a1a1a' }}>Lihat →</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>
    </>
  );
}