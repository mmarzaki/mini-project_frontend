'use client';

import { Suspense, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import AppHeader from '../components/AppHeader';
import { Toast, useToast, LoadingSpinner } from '../components/Toast';

const S = { bg: '#FFF7EE', card: '#ede8e1', border: '1.5px solid #1a1a1a', font: "'Helvetica Neue',Helvetica,Arial,sans-serif", serif: "'Neuton',Georgia,serif" };
const RUMPUN = ['Saintek', 'Soshum', 'Bahasa'];
const SKILL_PRESETS = ['JavaScript','TypeScript','Python','React','Next.js','Node.js','UI/UX','Figma','Data Science','Machine Learning','Flutter','Java','Go','SQL','Docker','Git','Rust','Vue.js'];

const Chip = ({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) => (
  <button onClick={onClick} style={{ padding: '6px 14px', borderRadius: 6, fontSize: 12, fontWeight: 500, fontFamily: S.font, cursor: 'pointer', border: active ? '1.5px solid #1a1a1a' : '1px solid #ccc8c0', background: active ? '#1a1a1a' : S.card, color: active ? S.bg : '#555', textTransform: 'uppercase' as const, letterSpacing: '0.04em', transition: 'all 0.15s' }}>
    {label}
  </button>
);
const Tag = ({ label, color = '#555', bg = '#ede8e1' }: { label: string; color?: string; bg?: string }) => (
  <span style={{ background: bg, color, fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 4, fontFamily: S.font }}>{label}</span>
);
const Avatar = ({ name, size = 40 }: { name: string; size?: number }) => {
  const init = name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
  return <div style={{ width: size, height: size, borderRadius: '50%', background: '#1a1a1a18', border: '1px solid #1a1a1a20', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size * 0.36, fontWeight: 600, color: '#1a1a1a', flexShrink: 0, fontFamily: S.font }}>{init || '?'}</div>;
};

interface Candidate { id: string; nama: string; email: string; jurusan: string; rumpun: string; bio: string; skills: string[]; avatar: string; same_rumpun: boolean; }

function MatchContent() {
  const searchParams = useSearchParams();
  const { toast, showToast, hideToast } = useToast();

  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [selectedRumpun, setSelectedRumpun] = useState('');
  const [customSkill,    setCustomSkill]    = useState('');
  const [candidates,     setCandidates]     = useState<Candidate[]>([]);
  const [selected,       setSelected]       = useState<Candidate | null>(null);
  const [searchedSkills, setSearchedSkills] = useState<string[]>([]);
  const [loading,        setLoading]        = useState(false);
  const [hasSearched,    setHasSearched]    = useState(false);

  useEffect(() => {
    const sp = searchParams.get('skills'), rp = searchParams.get('rumpun');
    if (sp) setSelectedSkills(sp.split(',').filter(Boolean));
    if (rp) setSelectedRumpun(rp);
  }, [searchParams]);

  const toggleSkill = (s: string) => {
    const l = s.toLowerCase();
    setSelectedSkills(p => p.includes(l) ? p.filter(x => x !== l) : p.length < 6 ? [...p, l] : p);
  };
  const addCustom = () => {
    if (!customSkill.trim()) return;
    const l = customSkill.trim().toLowerCase();
    if (!selectedSkills.includes(l) && selectedSkills.length < 6) setSelectedSkills(p => [...p, l]);
    setCustomSkill('');
  };

  const handleSearch = async () => {
    if (selectedSkills.length === 0) { showToast('Pilih minimal 1 skill', 'error'); return; }
    setLoading(true); setHasSearched(true); setSelected(null);
    try {
      const r = await fetch('/api/match', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ skills: selectedSkills, rumpun: selectedRumpun || undefined }) });
      const d = await r.json();
      if (!r.ok) showToast(d.error || 'Pencarian gagal', 'error');
      else { setCandidates(d.candidates || []); setSearchedSkills(d.searched_skills || []); if (!(d.candidates?.length)) showToast('Tidak ada kandidat yang cocok', 'info'); else showToast(`Ditemukan ${d.candidates.length} kandidat 🎯`, 'success'); }
    } catch { showToast('Koneksi gagal', 'error'); }
    finally { setLoading(false); }
  };

  const inp: React.CSSProperties = { padding: '10px 14px', border: '1px solid #ccc8c0', borderRadius: 6, fontSize: 14, fontFamily: S.font, color: '#1a1a1a', background: S.card, outline: 'none' };
  const priorityCands = candidates.filter(c => !selectedRumpun || c.same_rumpun);
  const otherCands    = candidates.filter(c => selectedRumpun && !c.same_rumpun);

  return (
    <>
      {toast && <Toast message={toast.message} type={toast.type} onClose={hideToast} />}
      <AppHeader />
      <main style={{ paddingTop: 56, minHeight: '100vh', background: S.bg, fontFamily: S.font }}>
        <div style={{ maxWidth: 1000, margin: '0 auto', padding: '0 28px' }}>

          {/* Page header */}
          <div style={{ padding: '32px 0 24px', borderBottom: S.border }}>
            <h1 style={{ fontFamily: S.serif, fontSize: 30, fontWeight: 400, color: '#1a1a1a', letterSpacing: '-0.02em', marginBottom: 4 }}>Cari Rekan Kolaborasi</h1>
            <p style={{ fontSize: 13, color: '#888' }}>Cocokkan berdasarkan skill. Rumpun yang sama muncul lebih atas.</p>
          </div>

          {/* Search panel */}
          <div style={{ padding: '24px 0', borderBottom: S.border }}>
            {/* Rumpun */}
            <div style={{ marginBottom: 20 }}>
              <p style={{ fontSize: 11, fontWeight: 600, color: '#555', textTransform: 'uppercase' as const, letterSpacing: '0.08em', marginBottom: 10 }}>Filter Rumpun <span style={{ fontWeight: 400, color: '#aaa', textTransform: 'none' as const, letterSpacing: 0 }}>(opsional)</span></p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {['Semua', ...RUMPUN].map(r => <Chip key={r} label={r} active={r === 'Semua' ? !selectedRumpun : selectedRumpun === r} onClick={() => setSelectedRumpun(r === 'Semua' ? '' : r)} />)}
              </div>
            </div>

            {/* Skills */}
            <div style={{ marginBottom: 20 }}>
              <p style={{ fontSize: 11, fontWeight: 600, color: '#555', textTransform: 'uppercase' as const, letterSpacing: '0.08em', marginBottom: 10 }}>Skills yang Dicari ({selectedSkills.length}/6)</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                {SKILL_PRESETS.map(s => {
                  const sel = selectedSkills.includes(s.toLowerCase());
                  return <Chip key={s} label={s} active={sel} onClick={() => toggleSkill(s)} />;
                })}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input value={customSkill} onChange={e => setCustomSkill(e.target.value)} onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addCustom())} placeholder="Skill lainnya..." style={{ ...inp, flex: 1 }} />
                <button onClick={addCustom} style={{ padding: '10px 16px', background: S.card, border: '1px solid #ccc8c0', borderRadius: 6, fontSize: 13, fontWeight: 500, cursor: 'pointer', color: '#555', fontFamily: S.font }}>+ Tambah</button>
              </div>
              {selectedSkills.length > 0 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
                  {selectedSkills.map(s => (
                    <span key={s} style={{ background: '#1a1a1a', color: S.bg, fontSize: 12, fontWeight: 600, padding: '4px 10px', borderRadius: 100, display: 'flex', alignItems: 'center', gap: 6, fontFamily: S.font }}>
                      {s}
                      <button onClick={() => setSelectedSkills(p => p.filter(x => x !== s))} style={{ background: 'none', border: 'none', color: 'rgba(255,247,238,0.6)', cursor: 'pointer', fontSize: 14, lineHeight: 1, padding: 0 }}>×</button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <button onClick={handleSearch} disabled={loading || selectedSkills.length === 0} style={{ padding: '12px 32px', background: selectedSkills.length === 0 ? '#ccc8c0' : '#1a1a1a', color: S.bg, border: `1.5px solid ${selectedSkills.length === 0 ? '#ccc8c0' : '#1a1a1a'}`, borderRadius: 6, fontSize: 14, fontWeight: 600, cursor: loading || selectedSkills.length === 0 ? 'not-allowed' : 'pointer', fontFamily: S.font, display: 'flex', alignItems: 'center', gap: 10, transition: 'all 0.15s' }}>
              {loading ? <LoadingSpinner size={16} /> : '🎯'} {loading ? 'Mencari...' : 'Cari Kandidat'}
            </button>
          </div>

          {/* Kontak kandidat terpilih */}
          {selected && (
            <div style={{ margin: '20px 0', padding: 20, background: '#e6f4ea', border: '1.5px solid #137333', borderRadius: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <p style={{ fontWeight: 700, fontSize: 14, color: '#137333', margin: 0 }}>📬 Kontak Kandidat Terpilih</p>
                <button onClick={() => setSelected(null)} style={{ background: 'none', border: 'none', color: '#888', cursor: 'pointer', fontSize: 18 }}>×</button>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                <Avatar name={selected.nama} size={46} />
                <div>
                  <p style={{ fontWeight: 700, fontSize: 15, color: '#1a1a1a', marginBottom: 3 }}>{selected.nama}</p>
                  <p style={{ fontSize: 12, color: '#888', marginBottom: 8 }}>{selected.jurusan}{selected.rumpun ? ` · ${selected.rumpun}` : ''}</p>
                  <a href={`mailto:${selected.email}`} style={{ fontSize: 14, color: '#137333', textDecoration: 'none', fontWeight: 700 }}>📧 {selected.email}</a>
                </div>
              </div>
            </div>
          )}

          {/* Hasil */}
          {hasSearched && !loading && (
            <div style={{ padding: '24px 0 60px' }}>
              <p style={{ fontSize: 11, fontWeight: 600, color: '#555', textTransform: 'uppercase' as const, letterSpacing: '0.08em', marginBottom: 16 }}>{candidates.length} Kandidat Ditemukan {selectedRumpun && candidates.some(c => c.same_rumpun) ? `· Rumpun ${selectedRumpun} diprioritaskan` : ''}</p>

              {candidates.length === 0 ? (
                <div style={{ background: S.card, border: S.border, borderRadius: 12, padding: 60, textAlign: 'center' }}>
                  <div style={{ fontSize: 36, marginBottom: 14 }}>🔍</div>
                  <h3 style={{ fontFamily: S.serif, fontSize: 20, fontWeight: 400, color: '#1a1a1a', marginBottom: 8 }}>Tidak ada kandidat yang cocok</h3>
                  <p style={{ fontSize: 13, color: '#888', marginBottom: 20 }}>Coba kurangi jumlah skill atau ganti kombinasinya</p>
                  <button onClick={() => { setSelectedSkills([]); setHasSearched(false); }} style={{ padding: '10px 22px', background: 'transparent', border: '1px solid #ccc8c0', borderRadius: 6, fontSize: 13, fontWeight: 500, cursor: 'pointer', color: '#555', fontFamily: S.font }}>Reset Pencarian</button>
                </div>
              ) : (
                <>
                  {priorityCands.length > 0 && (
                    <>
                      {otherCands.length > 0 && <p style={{ fontSize: 11, color: '#888', marginBottom: 10, textTransform: 'uppercase' as const, letterSpacing: '0.06em', fontWeight: 600 }}>⭐ Rumpun {selectedRumpun} ({priorityCands.length})</p>}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))', gap: 14, marginBottom: otherCands.length > 0 ? 24 : 0 }}>
                        {priorityCands.map(c => <CandidateCard key={c.id} c={c} searchedSkills={searchedSkills} selected={selected} setSelected={setSelected} />)}
                      </div>
                    </>
                  )}
                  {otherCands.length > 0 && (
                    <>
                      <p style={{ fontSize: 11, color: '#888', marginBottom: 10, textTransform: 'uppercase' as const, letterSpacing: '0.06em', fontWeight: 600 }}>Rumpun lain ({otherCands.length})</p>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))', gap: 14, opacity: 0.85 }}>
                        {otherCands.map(c => <CandidateCard key={c.id} c={c} searchedSkills={searchedSkills} selected={selected} setSelected={setSelected} />)}
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          )}

          {!hasSearched && (
            <div style={{ padding: '60px 0', textAlign: 'center' }}>
              <div style={{ fontSize: 48, marginBottom: 16, opacity: 0.4 }}>🎯</div>
              <p style={{ fontSize: 14, color: '#888' }}>Pilih skill dan klik "Cari Kandidat" untuk memulai</p>
            </div>
          )}
        </div>
      </main>
    </>
  );
}

function CandidateCard({ c, searchedSkills, selected, setSelected }: { c: Candidate; searchedSkills: string[]; selected: Candidate | null; setSelected: (c: Candidate) => void }) {
  const S2 = { bg: '#FFF7EE', card: '#ede8e1', border: '1.5px solid #1a1a1a', font: "'Helvetica Neue',Helvetica,Arial,sans-serif" };
  const isSelected = selected?.id === c.id;
  return (
    <div onClick={() => setSelected(c)} style={{ background: S2.bg, border: isSelected ? '2px solid #137333' : '1.5px solid #1a1a1a', borderRadius: 10, padding: 18, cursor: 'pointer', transition: 'box-shadow 0.15s, transform 0.15s', fontFamily: S2.font }}
      onMouseEnter={e => { const el = e.currentTarget as HTMLElement; el.style.boxShadow = '3px 3px 0 #1a1a1a'; el.style.transform = 'translate(-1px,-1px)'; }}
      onMouseLeave={e => { const el = e.currentTarget as HTMLElement; el.style.boxShadow = 'none'; el.style.transform = 'none'; }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <div style={{ width: 38, height: 38, borderRadius: '50%', background: '#1a1a1a18', border: '1px solid #1a1a1a20', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 600, color: '#1a1a1a', flexShrink: 0 }}>
          {c.nama.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?'}
        </div>
        <div style={{ flex: 1 }}>
          <p style={{ fontWeight: 700, fontSize: 14, color: '#1a1a1a', margin: '0 0 2px' }}>{c.nama}</p>
          <p style={{ fontSize: 12, color: '#888', margin: 0 }}>{c.jurusan}{c.rumpun ? ` · ${c.rumpun}` : ''}</p>
        </div>
        {c.same_rumpun && <span style={{ fontSize: 10, fontWeight: 700, color: '#7627bb', background: '#f3e8ff', padding: '2px 7px', borderRadius: 4 }}>RUMPUN</span>}
      </div>
      {c.bio && <p style={{ fontSize: 12, color: '#555', margin: '0 0 10px', lineHeight: 1.4, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{c.bio}</p>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
        {c.skills.slice(0, 5).map(s => (
          <span key={s} style={{ background: searchedSkills.includes(s) ? '#1a1a1a' : '#e8e3dc', color: searchedSkills.includes(s) ? '#FFF7EE' : '#555', fontSize: 10, fontWeight: 600, padding: '2px 7px', borderRadius: 4, fontFamily: S2.font }}>{s}</span>
        ))}
      </div>
      <p style={{ fontSize: 11, color: '#888', margin: '10px 0 0', textAlign: 'right' }}>Klik untuk lihat kontak →</p>
    </div>
  );
}

export default function MatchPage() {
  return (
    <Suspense fallback={<><AppHeader /><div style={{ paddingTop: 56, display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', background: '#FFF7EE' }}><LoadingSpinner size={32} /></div></>}>
      <MatchContent />
    </Suspense>
  );
}