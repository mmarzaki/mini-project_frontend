'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import AppHeader from '../../components/AppHeader';
import { Toast, useToast, PageLoading, LoadingSpinner } from '../../components/Toast';

const S = { bg: '#FFF7EE', card: '#ede8e1', border: '1.5px solid #1a1a1a', radius: 12, shadow: '4px 4px 0 #1a1a1a', font: "'Helvetica Neue',Helvetica,Arial,sans-serif", serif: "'Neuton',Georgia,serif" };

const Tag = ({ label, color = '#555', bg = '#ede8e1' }: { label: string; color?: string; bg?: string }) => (
  <span style={{ background: bg, color, fontSize: 11, fontWeight: 600, padding: '2px 9px', borderRadius: 4, fontFamily: S.font, letterSpacing: '0.03em' }}>{label}</span>
);
const Avatar = ({ name, size = 38 }: { name: string; size?: number }) => {
  const init = name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
  return <div style={{ width: size, height: size, borderRadius: '50%', background: '#1a1a1a18', border: '1px solid #1a1a1a20', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size * 0.36, fontWeight: 600, color: '#1a1a1a', flexShrink: 0, fontFamily: S.font }}>{init || '?'}</div>;
};

interface Member    { id: string; nama: string; jurusan: string; avatar: string; skills: string[]; }
interface Applicant { id: string; nama: string; email: string; jurusan: string; rumpun: string; bio: string; skills: string[]; avatar: string; }
interface Project {
  id: string; judul: string; deskripsi: string; bidang: string; kategori: string; rumpun: string;
  owner_id: string; owner_nama: string; owner: { id: string; nama: string; avatar: string; email: string };
  status: string; skills_needed: string[]; members: Member[]; member_count: number; applicant_count: number;
  created_at: string; is_owner: boolean; is_member: boolean; is_applicant: boolean; is_accepted: boolean; show_owner_contact: boolean;
}

export default function ProjectDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { toast, showToast, hideToast } = useToast();

  const [project,    setProject]    = useState<Project | null>(null);
  const [applicants, setApplicants] = useState<Applicant[]>([]);
  const [isOwner,    setIsOwner]    = useState(false);
  const [loading,    setLoading]    = useState(true);
  const [applying,   setApplying]   = useState(false);
  const [closing,    setClosing]    = useState(false);
  const [responding, setResponding] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const projectId = params.id as string;

  const loadProject = async () => { const r = await fetch(`/api/projects/${projectId}`); const d = await r.json(); if (d.project) setProject(d.project); return d.project ?? null; };
  const loadApplications = async () => {
    const r = await fetch(`/api/projects/${projectId}/applications`);
    if (r.ok) { const d = await r.json(); if (d.applicants) { setApplicants(d.applicants); setIsOwner(true); return true; } }
    return false;
  };

  useEffect(() => {
    const init = async () => { try { await Promise.all([loadProject(), loadApplications()]); } finally { setLoading(false); } };
    init();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const handleApply = async () => {
    setApplying(true);
    try { const r = await fetch(`/api/projects/${projectId}/apply`, { method: 'POST' }); const d = await r.json(); if (!r.ok) showToast(d.error || 'Gagal melamar', 'error'); else { showToast(d.message, 'success'); await loadProject(); } }
    catch { showToast('Koneksi gagal', 'error'); } finally { setApplying(false); }
  };
  const handleCancelApply = async () => {
    try { await fetch(`/api/projects/${projectId}/apply`, { method: 'DELETE' }); showToast('Lamaran dibatalkan', 'info'); await loadProject(); }
    catch { showToast('Koneksi gagal', 'error'); }
  };
  const handleRespond = async (applicantId: string, action: 'accept' | 'reject') => {
    setResponding(applicantId);
    try {
      const r = await fetch(`/api/projects/${projectId}/applications`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ applicantId, action }) });
      const d = await r.json();
      if (!r.ok) showToast(d.error || 'Gagal', 'error'); else { showToast(d.message, 'success'); await Promise.all([loadProject(), loadApplications()]); }
    } catch { showToast('Koneksi gagal', 'error'); } finally { setResponding(null); }
  };
  const handleClose = async () => {
    if (!confirm('Tutup project ini?')) return;
    setClosing(true);
    try { const r = await fetch(`/api/projects/${projectId}`, { method: 'DELETE' }); const d = await r.json(); if (!r.ok) showToast(d.error || 'Gagal', 'error'); else { showToast('Project ditutup', 'info'); setTimeout(() => router.push('/projects'), 800); } }
    catch { showToast('Koneksi gagal', 'error'); } finally { setClosing(false); }
  };

  if (loading) return <><AppHeader /><PageLoading /></>;
  if (!project) return (
    <><AppHeader />
      <main style={{ paddingTop: 56, minHeight: '100vh', background: S.bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center', fontFamily: S.font }}>
          <div style={{ fontSize: 40, marginBottom: 14 }}>😕</div>
          <h2 style={{ fontFamily: S.serif, fontSize: 24, fontWeight: 400, color: '#1a1a1a', marginBottom: 16 }}>Project tidak ditemukan</h2>
          <Link href="/projects"><button style={{ padding: '10px 22px', background: '#1a1a1a', color: S.bg, border: S.border, borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: S.font }}>← Kembali</button></Link>
        </div>
      </main>
    </>
  );

  const ownerView = isOwner || project.is_owner;
  const btnPrimary: React.CSSProperties = { padding: '10px 22px', background: '#1a1a1a', color: S.bg, border: '1.5px solid #1a1a1a', borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: S.font, display: 'flex', alignItems: 'center', gap: 8 };
  const btnSecondary: React.CSSProperties = { padding: '10px 18px', background: 'transparent', color: '#555', border: '1px solid #ccc8c0', borderRadius: 6, fontSize: 13, fontWeight: 500, cursor: 'pointer', fontFamily: S.font };

  return (
    <>
      {toast && <Toast message={toast.message} type={toast.type} onClose={hideToast} />}
      <AppHeader />
      <main style={{ paddingTop: 56, minHeight: '100vh', background: S.bg, fontFamily: S.font }}>
        <div style={{ maxWidth: 900, margin: '0 auto', padding: '0 28px' }}>

          <div style={{ padding: '20px 0 0' }}>
            <Link href="/projects" style={{ textDecoration: 'none', fontSize: 13, color: '#888', display: 'inline-flex', alignItems: 'center', gap: 6 }}>← Kembali ke Projects</Link>
          </div>

          {/* Header */}
          <div style={{ padding: '24px 0', borderBottom: S.border }}>
            <div style={{ display: 'flex', gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
              {project.bidang && <Tag label={project.bidang} />}
              {project.rumpun && <Tag label={project.rumpun} color="#7627bb" bg="#f3e8ff" />}
              <Tag label={project.status === 'open' ? 'Open Recruitment' : 'Closed'} color={project.status === 'open' ? '#137333' : '#888'} bg={project.status === 'open' ? '#e6f4ea' : '#ede8e1'} />
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
              <div>
                <h1 style={{ fontFamily: S.serif, fontSize: 32, fontWeight: 400, color: '#1a1a1a', letterSpacing: '-0.02em', marginBottom: 8 }}>{project.judul}</h1>
                <p style={{ fontSize: 13, color: '#888' }}>Dibuat oleh <strong style={{ color: '#1a1a1a' }}>{project.owner_nama}</strong> · {project.member_count} anggota · {project.applicant_count} pelamar</p>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {ownerView && project.status === 'open' && <button onClick={handleClose} disabled={closing} style={{ ...btnSecondary, color: '#c0392b', borderColor: '#c0392b', opacity: closing ? 0.6 : 1 }}>{closing ? <LoadingSpinner size={13} /> : '🔒'} Tutup Project</button>}
                {!ownerView && !project.is_member && !project.is_applicant && project.status === 'open' && (
                  <button onClick={handleApply} disabled={applying} style={{ ...btnPrimary, opacity: applying ? 0.6 : 1 }}>{applying ? <LoadingSpinner size={14} /> : '📝'} {applying ? 'Mengirim...' : 'Lamar Project'}</button>
                )}
                {project.is_applicant && !ownerView && (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <div style={{ padding: '10px 16px', background: '#fef7e0', border: '1px solid #f9ab00', color: '#b06000', borderRadius: 6, fontSize: 13, fontWeight: 600 }}>⏳ Menunggu Konfirmasi</div>
                    <button onClick={handleCancelApply} style={{ ...btnSecondary, color: '#c0392b', borderColor: '#c0392b' }}>Batalkan</button>
                  </div>
                )}
                {project.is_member && !ownerView && <div style={{ padding: '10px 16px', background: '#e6f4ea', border: '1px solid #34a853', color: '#137333', borderRadius: 6, fontSize: 13, fontWeight: 600 }}>✅ Kamu Anggota</div>}
              </div>
            </div>
            {project.deskripsi && <p style={{ fontSize: 14, color: '#555', lineHeight: 1.7, marginTop: 16 }}>{project.deskripsi}</p>}
          </div>

          {/* Kontak owner setelah diterima */}
          {project.show_owner_contact && !ownerView && (
            <div style={{ margin: '20px 0', padding: 20, background: '#e6f4ea', border: '1.5px solid #137333', borderRadius: 10 }}>
              <p style={{ fontSize: 13, fontWeight: 700, color: '#137333', marginBottom: 12 }}>🎉 Lamaranmu Diterima! Kontak pemilik project:</p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Avatar name={project.owner.nama} size={40} />
                <div>
                  <p style={{ fontWeight: 700, fontSize: 14, color: '#1a1a1a', marginBottom: 3 }}>{project.owner.nama}</p>
                  <a href={`mailto:${project.owner.email}`} style={{ fontSize: 13, color: '#137333', textDecoration: 'none', fontWeight: 600 }}>📧 {project.owner.email}</a>
                </div>
              </div>
            </div>
          )}

          {/* Skills */}
          {project.skills_needed.length > 0 && (
            <div style={{ padding: '20px 0', borderBottom: S.border }}>
              <p style={{ fontSize: 11, fontWeight: 600, color: '#555', textTransform: 'uppercase' as const, letterSpacing: '0.08em', marginBottom: 10 }}>Skills yang Dibutuhkan</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {project.skills_needed.map(s => <Tag key={s} label={s} color="#1a1a1a" bg="#e8e3dc" />)}
              </div>
            </div>
          )}

          {/* Panel Pelamar — owner */}
          {ownerView && (
            <div style={{ margin: '20px 0', background: S.bg, border: S.border, borderRadius: 10, overflow: 'hidden', boxShadow: '3px 3px 0 #1a1a1a' }}>
              <div style={{ padding: '16px 20px', background: S.card, borderBottom: S.border, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontFamily: S.serif, fontSize: 18, fontWeight: 400, color: '#1a1a1a' }}>📋 Daftar Pelamar</span>
                  <span style={{ background: applicants.length > 0 ? '#1a1a1a' : '#ccc8c0', color: applicants.length > 0 ? S.bg : '#888', fontSize: 12, fontWeight: 700, padding: '1px 8px', borderRadius: 100, fontFamily: S.font }}>{applicants.length}</span>
                </div>
                <button onClick={async () => { setRefreshing(true); await loadApplications(); setRefreshing(false); showToast('Diperbarui', 'success'); }} disabled={refreshing} style={{ ...btnSecondary, padding: '6px 12px', fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                  {refreshing ? <LoadingSpinner size={11} /> : '🔄'} Refresh
                </button>
              </div>

              <div style={{ padding: '16px 20px' }}>
                {applicants.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '28px 0', color: '#888', fontSize: 13 }}>
                    <div style={{ fontSize: 28, marginBottom: 8 }}>📭</div>
                    Belum ada pelamar. Klik Refresh jika baru ada yang mendaftar.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {applicants.map(applicant => (
                      <div key={applicant.id} style={{ background: S.card, border: '1px solid #ccc8c0', borderRadius: 8, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                        <Avatar name={applicant.nama} size={40} />
                        <div style={{ flex: 1, minWidth: 160 }}>
                          <p style={{ fontWeight: 700, fontSize: 14, color: '#1a1a1a', marginBottom: 2 }}>{applicant.nama}</p>
                          <p style={{ fontSize: 12, color: '#888', marginBottom: 2 }}>{applicant.jurusan}{applicant.rumpun ? ` · ${applicant.rumpun}` : ''}</p>
                          <a href={`mailto:${applicant.email}`} style={{ fontSize: 12, color: '#137333', textDecoration: 'none', fontWeight: 600 }}>📧 {applicant.email}</a>
                          {applicant.skills.length > 0 && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                              {applicant.skills.slice(0, 4).map(s => <Tag key={s} label={s} color="#1a1a1a" bg="#e8e3dc" />)}
                            </div>
                          )}
                        </div>
                        <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                          <button onClick={() => handleRespond(applicant.id, 'accept')} disabled={responding === applicant.id} style={{ ...btnPrimary, background: '#137333', borderColor: '#137333', minWidth: 90, justifyContent: 'center', opacity: responding === applicant.id ? 0.6 : 1 }}>
                            {responding === applicant.id ? <LoadingSpinner size={12} /> : '✓'} Terima
                          </button>
                          <button onClick={() => handleRespond(applicant.id, 'reject')} disabled={responding === applicant.id} style={{ ...btnSecondary, color: '#c0392b', borderColor: '#c0392b' }}>✕ Tolak</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Anggota */}
          <div style={{ padding: '20px 0 60px' }}>
            <p style={{ fontSize: 11, fontWeight: 600, color: '#555', textTransform: 'uppercase' as const, letterSpacing: '0.08em', marginBottom: 12 }}>Anggota ({project.member_count})</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))', gap: 10 }}>
              {project.members.map(m => (
                <div key={m.id} style={{ background: S.bg, border: m.id === project.owner_id ? S.border : '1px solid #ccc8c0', borderRadius: 8, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Avatar name={m.nama} size={34} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                      <p style={{ fontWeight: 600, fontSize: 13, color: '#1a1a1a', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.nama}</p>
                      {m.id === project.owner_id && <Tag label="Owner" color="#1a1a1a" bg="#ede8e1" />}
                    </div>
                    <p style={{ fontSize: 11, color: '#888', margin: 0 }}>{m.jurusan}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>
      </main>
    </>
  );
}