'use client';

import { useEffect, useState } from 'react';
import AppHeader from '../components/AppHeader';
import { Toast, useToast, LoadingSpinner } from '../components/Toast';
import SkillPicker from '../components/SkillPicker';

const S = { bg: '#FFF7EE', card: '#ede8e1', border: '1.5px solid #1a1a1a', shadow: '4px 4px 0 #1a1a1a', font: "'Helvetica Neue',Helvetica,Arial,sans-serif", serif: "'Neuton',Georgia,serif" };
const RUMPUN = ['Saintek', 'Soshum', 'Bahasa'];

const Tag = ({ label, color = '#555', bg = '#ede8e1' }: { label: string; color?: string; bg?: string }) => (
  <span style={{ background: bg, color, fontSize: 11, fontWeight: 600, padding: '2px 9px', borderRadius: 4, fontFamily: S.font }}>{label}</span>
);

interface User { id: string; nama: string; email: string; jurusan: string; rumpun: string; bio: string; skills: string[]; avatar: string; projectIds: string[]; }

export default function ProfilePage() {
  const { toast, showToast, hideToast } = useToast();
  const [user,    setUser]    = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving,  setSaving]  = useState(false);
  const [editForm, setEditForm] = useState({ nama: '', jurusan: '', rumpun: '', bio: '', skills: [] as string[] });

  useEffect(() => {
    const load = async () => {
      try {
        const r = await fetch('/api/auth/me'); const d = await r.json();
        if (d.user) { setUser(d.user); setEditForm({ nama: d.user.nama, jurusan: d.user.jurusan || '', rumpun: d.user.rumpun || '', bio: d.user.bio || '', skills: d.user.skills || [] }); }
      } finally { setLoading(false); }
    };
    load();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const r = await fetch('/api/auth/me', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(editForm) });
      const d = await r.json();
      if (!r.ok) showToast(d.error || 'Gagal menyimpan', 'error');
      else { setUser(prev => prev ? { ...prev, ...(d.user || {}) } : prev); setEditing(false); showToast('Profil berhasil diperbarui!', 'success'); }
    } catch { showToast('Koneksi gagal', 'error'); }
    finally { setSaving(false); }
  };

  const inp: React.CSSProperties = { width: '100%', padding: '10px 14px', border: '1px solid #ccc8c0', borderRadius: 6, fontSize: 14, fontFamily: S.font, color: '#1a1a1a', background: S.card, outline: 'none', boxSizing: 'border-box' };
  const lbl: React.CSSProperties = { fontSize: 11, fontWeight: 600, color: '#555', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6, display: 'block', fontFamily: S.font };

  if (loading) return (
    <><AppHeader /><main style={{ paddingTop: 56, minHeight: '100vh', background: S.bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><LoadingSpinner size={28} /></main></>
  );

  const Avatar = ({ name }: { name: string }) => {
    const init = name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
    return <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#1a1a1a', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, fontWeight: 600, color: S.bg, flexShrink: 0, fontFamily: S.font }}>{init || '?'}</div>;
  };

  return (
    <>
      {toast && <Toast message={toast.message} type={toast.type} onClose={hideToast} />}
      <AppHeader />
      <main style={{ paddingTop: 56, minHeight: '100vh', background: S.bg, fontFamily: S.font }}>
        <div style={{ maxWidth: 700, margin: '0 auto', padding: '0 28px' }}>

          {/* Page header */}
          <div style={{ padding: '32px 0 24px', borderBottom: S.border, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h1 style={{ fontFamily: S.serif, fontSize: 30, fontWeight: 400, color: '#1a1a1a', letterSpacing: '-0.02em' }}>Profil Saya</h1>
            {!editing && <button onClick={() => setEditing(true)} style={{ padding: '10px 20px', background: '#1a1a1a', color: S.bg, border: '1.5px solid #1a1a1a', borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: S.font }}>Edit Profil</button>}
          </div>

          {!editing ? (
            <>
              {/* Profile view */}
              <div style={{ padding: '28px 0', borderBottom: S.border }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 20 }}>
                  {user && <Avatar name={user.nama} />}
                  <div>
                    <h2 style={{ fontFamily: S.serif, fontSize: 26, fontWeight: 400, color: '#1a1a1a', letterSpacing: '-0.02em', marginBottom: 6 }}>{user?.nama}</h2>
                    <p style={{ fontSize: 13, color: '#888', marginBottom: 4 }}>🎓 {user?.jurusan || 'Belum diisi'}{user?.rumpun ? ` · ${user.rumpun}` : ''}</p>
                    <p style={{ fontSize: 12, color: '#aaa' }}>📧 {user?.email}</p>
                  </div>
                </div>
                {user?.bio && (
                  <div style={{ background: S.card, border: '1px solid #ccc8c0', borderRadius: 8, padding: '14px 18px' }}>
                    <p style={{ fontSize: 14, color: '#555', lineHeight: 1.6, margin: 0 }}>{user.bio}</p>
                  </div>
                )}
              </div>

              {/* Stats */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 0, border: S.border, borderRadius: 10, overflow: 'hidden', margin: '24px 0', boxShadow: '3px 3px 0 #1a1a1a' }}>
                {[
                  { label: 'Skills', value: user?.skills?.length || 0 },
                  { label: 'Project', value: user?.projectIds?.length || 0 },
                  { label: 'Rumpun', value: user?.rumpun || '—' },
                ].map((stat, i) => (
                  <div key={stat.label} style={{ background: S.card, padding: '20px', textAlign: 'center', borderRight: i < 2 ? S.border : 'none' }}>
                    <div style={{ fontFamily: S.serif, fontSize: 28, fontWeight: 400, color: '#1a1a1a', marginBottom: 4 }}>{stat.value}</div>
                    <div style={{ fontSize: 11, fontWeight: 600, color: '#888', textTransform: 'uppercase' as const, letterSpacing: '0.06em' }}>{stat.label}</div>
                  </div>
                ))}
              </div>

              {/* Skills */}
              {user?.skills && user.skills.length > 0 && (
                <div style={{ padding: '0 0 60px' }}>
                  <p style={{ fontSize: 11, fontWeight: 600, color: '#555', textTransform: 'uppercase' as const, letterSpacing: '0.08em', marginBottom: 12 }}>Skills</p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {user.skills.map(s => <Tag key={s} label={s} color="#1a1a1a" bg="#e8e3dc" />)}
                  </div>
                </div>
              )}
            </>
          ) : (
            /* Edit form */
            <div style={{ padding: '28px 0 60px' }}>
              <div style={{ background: S.bg, border: S.border, borderRadius: 12, overflow: 'hidden', boxShadow: S.shadow }}>
                <div style={{ padding: '20px 28px', background: S.card, borderBottom: S.border }}>
                  <h2 style={{ fontFamily: S.serif, fontSize: 22, fontWeight: 400, color: '#1a1a1a', letterSpacing: '-0.02em' }}>Edit Profil</h2>
                </div>
                <div style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 20 }}>
                  <div><label style={lbl}>Nama Lengkap</label><input style={inp} value={editForm.nama} onChange={e => setEditForm(p => ({ ...p, nama: e.target.value }))} /></div>
                  <div><label style={lbl}>Jurusan</label><input style={inp} value={editForm.jurusan} onChange={e => setEditForm(p => ({ ...p, jurusan: e.target.value }))} placeholder="contoh: Teknik Informatika" /></div>
                  <div>
                    <label style={lbl}>Rumpun Ilmu</label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      {RUMPUN.map(r => (
                        <button key={r} type="button" onClick={() => setEditForm(p => ({ ...p, rumpun: r }))} style={{ flex: 1, padding: '10px 8px', borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: 'pointer', border: editForm.rumpun === r ? S.border : '1px solid #ccc8c0', background: editForm.rumpun === r ? '#1a1a1a' : S.card, color: editForm.rumpun === r ? S.bg : '#555', fontFamily: S.font, transition: 'all 0.15s' }}>
                          {editForm.rumpun === r ? '✓ ' : ''}{r}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div><label style={lbl}>Bio</label><textarea style={{ ...inp, resize: 'vertical', lineHeight: 1.5 }} rows={3} value={editForm.bio} onChange={e => setEditForm(p => ({ ...p, bio: e.target.value }))} placeholder="Ceritakan tentang dirimu..." /></div>
                  <SkillPicker selectedSkills={editForm.skills} onChange={skills => setEditForm(p => ({ ...p, skills }))} label="Skills" maxSkills={10} />
                </div>
                <div style={{ padding: '16px 28px 24px', borderTop: '1px solid rgba(26,26,26,0.1)', display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                  <button onClick={() => setEditing(false)} style={{ padding: '10px 22px', background: 'transparent', border: '1px solid #ccc8c0', borderRadius: 6, fontSize: 13, fontWeight: 500, cursor: 'pointer', color: '#555', fontFamily: S.font }}>Batal</button>
                  <button id="save-profile-btn" onClick={handleSave} disabled={saving} style={{ padding: '10px 26px', background: '#1a1a1a', color: S.bg, border: '1.5px solid #1a1a1a', borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: saving ? 'not-allowed' : 'pointer', fontFamily: S.font, opacity: saving ? 0.6 : 1, display: 'flex', alignItems: 'center', gap: 8 }}>
                    {saving ? <LoadingSpinner size={14} /> : null} {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </>
  );
}