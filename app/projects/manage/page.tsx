'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import WorkspaceHeader from '../../components/WorkspaceHeader';
import { Toast, useToast, LoadingSpinner } from '../../components/Toast';

interface User {
  id: string;
  nama: string;
  email: string;
}

interface Project {
  id: string;
  judul: string;
  deskripsi: string;
  owner_id: string;
  owner_nama: string;
  bidang: string;
  kategori: string;
  rumpun: string;
  status: string;
  member_count: number;
  applicant_count: number;
  slots: number;
}

const PRESET_SKILLS = ["JavaScript", "Go", "Rust", "Flutter", "Swift", "PostgreSQL", "Docker", "Kubernetes", "Machine Learning", "UI/UX", "Tailwind", "GraphQL"];

const Tag = ({ label }: { label: string }) => (
  <span style={{ background: "#e8f0fe", color: "#1967d2", fontSize: 11, fontWeight: 500, padding: "3px 9px", borderRadius: 100 }}>
    {label}
  </span>
);

const Avatar = ({ name, color, size = 32 }: { name: string; color: string; size?: number }) => {
  const initials = name.split(" ").map(w => w[0]).slice(0, 2).join("").toUpperCase();
  const isWhiteBg = color === '#fff' || color === '#ffffff';
  return (
    <div style={{
      width: size,
      height: size,
      borderRadius: "50%",
      background: color,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: size * 0.36,
      fontWeight: 600,
      color: isWhiteBg ? '#1967d2' : '#fff',
      flexShrink: 0,
      border: isWhiteBg ? 'none' : `1px solid ${color}20`
    }}>
      {initials || "?"}
    </div>
  );
};

const getProjectColor = (name: string) => {
  const colors = ["#1967d2", "#137333", "#b06000", "#a50e0e", "#7627bb", "#0d652d"];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % colors.length;
  return colors[index];
};

const StatusBadge = ({ status }: { status: string }) => {
  const map: Record<string, { bg: string; color: string }> = {
    Active: { bg: "#e6f4ea", color: "#137333" },
    open: { bg: "#e6f4ea", color: "#137333" },
    Draft: { bg: "#fef7e0", color: "#b06000" },
    Closed: { bg: "#fce8e6", color: "#a50e0e" }
  };
  const s = map[status] || { bg: "#fef7e0", color: "#b06000" };
  const displayText = status === 'Closed' ? 'Closed (Selesai)' : 'Active';
  return (
    <span style={{
      background: s.bg,
      color: s.color,
      fontSize: 11,
      fontWeight: 600,
      padding: "2px 8px",
      borderRadius: 100,
      textTransform: "capitalize"
    }}>
      {displayText}
    </span>
  );
};

function EditProjectContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const projectId = searchParams.get('id');
  const { toast, showToast, hideToast } = useToast();

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [applicants, setApplicants] = useState<any[]>([]);
  const [responding, setResponding] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [invitedUserIds, setInvitedUserIds] = useState<string[]>([]);

  const [editStep, setEditStep] = useState(1);
  const [editForm, setEditForm] = useState({
    id: "",
    title: "",
    desc: "",
    skills: [] as string[],
    slots: 2,
    rumpun: "",
    category: "",
    status: "open"
  });
  const [editSkillInput, setEditSkillInput] = useState("");

  useEffect(() => {
    fetchUser();
    if (projectId) {
      fetchProject(projectId);
    } else {
      router.push('/dashboard');
    }
  }, [projectId]);

  const fetchUser = async () => {
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const d = await res.json();
        if (d.user) setUser(d.user);
      }
    } catch (err) {
      console.error('Gagal mengambil data user', err);
    }
  };

  const fetchProject = async (id: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/projects/${id}`);
      if (res.ok) {
        const d = await res.json();
        if (d.project) {
          const p = d.project;
          setEditForm({
            id: p.id,
            title: p.judul,
            desc: p.deskripsi,
            skills: p.skills_needed || [],
            slots: p.slots || 2,
            rumpun: p.rumpun || "",
            category: p.kategori || p.bidang || "",
            status: p.status || "open"
          });
          try {
            const appRes = await fetch(`/api/projects/${id}/applications`);
            if (appRes.ok) {
              const appData = await appRes.json();
              setApplicants(appData.applicants || []);
            }
          } catch {}
        }
      } else {
        showToast('Project tidak ditemukan', 'error');
        router.push('/dashboard');
      }
    } catch {
      showToast('Koneksi server gagal', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Handle Applicant Action
  const handleRespond = async (applicantId: string, action: 'accept' | 'reject') => {
    setResponding(applicantId);
    try {
      const res = await fetch(`/api/projects/${editForm.id}/applications`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applicantId, action }),
      });
      const data = await res.json();
      if (!res.ok) showToast(data.error || 'Gagal', 'error');
      else {
        showToast(data.message, 'success');
        setApplicants(prev => prev.filter(a => a.id !== applicantId));
      }
    } catch { showToast('Koneksi gagal', 'error'); }
    finally { setResponding(null); }
  };

  // Handle Invite User
  const handleInviteUser = async (targetUserId: string) => {
    setInvitedUserIds(prev => [...prev, targetUserId]);
    try {
      const res = await fetch(`/api/projects/${editForm.id}/invite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetUserId }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Gagal mengirim undangan', 'error');
        setInvitedUserIds(prev => prev.filter(id => id !== targetUserId));
      } else {
        showToast(data.message, 'success');
      }
    } catch {
      showToast('Koneksi gagal', 'error');
      setInvitedUserIds(prev => prev.filter(id => id !== targetUserId));
    }
  };

  // Handle User Search
  const handleSearchUsers = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const res = await fetch(`/api/users?q=${encodeURIComponent(searchQuery)}`);
      if (res.ok) {
        const d = await res.json();
        setSearchResults(d.users || []);
      }
    } catch {
      showToast('Gagal mencari user', 'error');
    } finally {
      setSearching(false);
    }
  };

  // Update Project details
  const handleUpdateProjectSubmit = async () => {
    if (!editForm.title || !editForm.desc || !editForm.category) {
      showToast('Nama, kategori, dan deskripsi wajib diisi', 'error');
      return;
    }
    setUpdating(true);
    try {
      const res = await fetch(`/api/projects/${editForm.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          judul: editForm.title,
          deskripsi: editForm.desc,
          bidang: editForm.category,
          kategori: editForm.category,
          rumpun: editForm.rumpun,
          skills_needed: editForm.skills,
          status: editForm.status,
          slots: editForm.slots
        })
      });
      if (res.ok) {
        showToast('Project berhasil diperbarui! 🎉', 'success');
        router.push('/dashboard');
      } else {
        const d = await res.json();
        showToast(d.error || 'Gagal memperbarui project', 'error');
      }
    } catch {
      showToast('Koneksi server gagal', 'error');
    } finally {
      setUpdating(false);
    }
  };

  // Delete Project
  const handleDeleteProject = async () => {
    if (!window.confirm('Apakah Anda yakin ingin menghapus project ini secara permanen?')) return;
    setUpdating(true);
    try {
      const res = await fetch(`/api/projects/${editForm.id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        showToast('Project berhasil dihapus', 'success');
        router.push('/dashboard');
      } else {
        const d = await res.json();
        showToast(d.error || 'Gagal menghapus project', 'error');
      }
    } catch {
      showToast('Koneksi server gagal', 'error');
    } finally {
      setUpdating(false);
    }
  };

  // Toggle Pendaftaran (Tutup Project / Buka Project)
  const handleToggleProjectStatus = async () => {
    const nextStatus = editForm.status === 'Closed' ? 'open' : 'Closed';
    const msg = nextStatus === 'Closed'
      ? 'Apakah Anda yakin ingin menutup pendaftaran project ini (Selesai mencari kolaborator)?'
      : 'Apakah Anda yakin ingin membuka kembali pendaftaran project ini?';
    if (!window.confirm(msg)) return;
    
    setUpdating(true);
    try {
      const res = await fetch(`/api/projects/${editForm.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: nextStatus
        })
      });
      if (res.ok) {
        setEditForm(prev => ({ ...prev, status: nextStatus }));
        showToast(nextStatus === 'Closed' ? 'Pendaftaran project ditutup' : 'Pendaftaran dibuka kembali', 'success');
      } else {
        const d = await res.json();
        showToast(d.error || 'Gagal memperbarui status', 'error');
      }
    } catch {
      showToast('Koneksi server gagal', 'error');
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div style={{ maxWidth: 700, margin: "0 auto", padding: "32px 24px" }}>
      {toast && <Toast message={toast.message} type={toast.type} onClose={hideToast} />}
      
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
        <h1 style={{ fontFamily: "'Neuton', serif", fontSize: 32, fontWeight: 700, color: "#202124", margin: 0, letterSpacing: "-0.5px" }}>Manage Projects</h1>
        <button onClick={() => router.push('/dashboard')}
          style={{ background: "#fff", border: "1px solid #dadce0", borderRadius: 8, padding: "6px 14px", fontSize: 13, color: "#5f6368", cursor: "pointer", fontFamily: "inherit" }}>
          Kembali
        </button>
      </div>
      <p style={{ fontSize: 14, color: "#5f6368", margin: "0 0 28px" }}>Perbarui informasi project atau sesuaikan status pendaftaran kolaborasi.</p>

      {/* Step indicator */}
      <div style={{ display: "flex", alignItems: "center", gap: 0, marginBottom: 28 }}>
        {[1, 2, 3].map((s, i) => (
          <div key={s} style={{ display: "flex", alignItems: "center" }}>
            <div style={{
              width: 28,
              height: 28,
              borderRadius: "50%",
              background: editStep >= s ? "#1967d2" : "#e8eaed",
              color: editStep >= s ? "#fff" : "#80868b",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 13,
              fontWeight: 600,
              transition: "all 0.2s",
              border: editStep >= s ? "1px solid rgba(25, 103, 210, 0.25)" : "1px solid #dadce0"
            }}>{s}</div>
            <span style={{ marginLeft: 8, fontSize: 13, fontWeight: editStep === s ? 600 : 400, color: editStep >= s ? "#202124" : "#80868b" }}>
              {["Informasi Project", "Skills & Detail", "Pendaftar"][i]}
            </span>
            {i < 2 && <div style={{ width: 40, height: 1.5, background: editStep > s ? "#1967d2" : "#e8eaed", margin: "0 12px" }} />}
          </div>
        ))}
      </div>

      {/* Form Card */}
      <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #e8eaed", padding: 28, boxShadow: "0 4px 16px rgba(0,0,0,0.05)" }}>
        {editStep === 1 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div>
              <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#202124", marginBottom: 6 }}>Nama Project *</label>
              <input value={editForm.title} onChange={e => setEditForm({ ...editForm, title: e.target.value })}
                placeholder="Misal: AI Resume Builder"
                style={{ width: "100%", boxSizing: "border-box", border: "1px solid #dadce0", borderRadius: 8, padding: "10px 14px", fontSize: 14, fontFamily: "inherit", outline: "none", color: "#202124" }} />
            </div>
            <div>
              <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#202124", marginBottom: 6 }}>Kategori</label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {["Lomba", "Research", "Proyek", "Lainnya"].map(c => (
                  <button key={c} type="button" onClick={() => setEditForm({ ...editForm, category: c })}
                    style={{
                      padding: "8px 20px",
                      borderRadius: 100,
                      border: editForm.category === c ? "1.5px solid #1a1a1a" : "1px solid #dadce0",
                      background: editForm.category === c ? "#1a1a1a" : "#fff",
                      color: editForm.category === c ? "#fff" : "#5f6368",
                      fontSize: 13,
                      cursor: "pointer",
                      fontFamily: "inherit",
                      fontWeight: editForm.category === c ? 500 : 400,
                      transition: "all 0.12s ease"
                    }}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#202124", marginBottom: 6 }}>Deskripsi Project *</label>
              <textarea value={editForm.desc} onChange={e => setEditForm({ ...editForm, desc: e.target.value })}
                placeholder="Ceritakan projectmu kepada calon kolaborator..." rows={4}
                style={{ width: "100%", boxSizing: "border-box", border: "1px solid #dadce0", borderRadius: 8, padding: "10px 14px", fontSize: 14, fontFamily: "inherit", outline: "none", color: "#202124", resize: "vertical" }} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
              <button type="button" onClick={handleDeleteProject} disabled={updating}
                style={{ background: "#fce8e6", color: "#a50e0e", border: "none", borderRadius: 8, padding: "10px 20px", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
                🗑️ Hapus Project
              </button>
              <button type="button" onClick={() => { if (editForm.title && editForm.desc) setEditStep(2); }}
                style={{ background: "#1967d2", color: "#fff", border: "none", borderRadius: 8, padding: "10px 24px", fontSize: 14, fontWeight: 500, cursor: "pointer", fontFamily: "inherit" }}>
                Lanjut →
              </button>
            </div>
          </div>
        ) : editStep === 2 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div>
              <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#202124", marginBottom: 6 }}>Rumpun Ilmu</label>
              <div style={{ display: "flex", gap: 8 }}>
                {["Saintek", "Soshum", "Bahasa"].map(r => (
                  <button key={r} type="button" onClick={() => setEditForm({ ...editForm, rumpun: r })}
                    style={{ flex: 1, padding: "9px", borderRadius: 8, border: editForm.rumpun === r ? "2px solid #1967d2" : "1px solid #dadce0", background: editForm.rumpun === r ? "#e8f0fe" : "#fff", color: editForm.rumpun === r ? "#1967d2" : "#5f6368", fontSize: 13, cursor: "pointer", fontFamily: "inherit", fontWeight: editForm.rumpun === r ? 600 : 400 }}>
                    {editForm.rumpun === r ? "✓ " : ""}{r}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#202124", marginBottom: 6 }}>Skills Dibutuhkan ({editForm.skills.length}/10)</label>
              {editForm.skills.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
                  {editForm.skills.map(s => (
                    <span key={s} style={{ display: "inline-flex", alignItems: "center", gap: 4, background: "#e8f0fe", color: "#1967d2", fontSize: 12, fontWeight: 500, padding: "4px 10px", borderRadius: 100 }}>
                      {s}
                      <button type="button" onClick={() => setEditForm({ ...editForm, skills: editForm.skills.filter(x => x !== s) })}
                        style={{ background: "none", border: "none", color: "#1967d2", cursor: "pointer", fontSize: 13, padding: 0, opacity: 0.7 }}>×</button>
                    </span>
                  ))}
                </div>
              )}
              <div style={{ display: "flex", gap: 8 }}>
                <input value={editSkillInput} onChange={e => setEditSkillInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (editSkillInput.trim() && !editForm.skills.includes(editSkillInput.trim())) {
                        setEditForm({ ...editForm, skills: [...editForm.skills, editSkillInput.trim()] });
                        setEditSkillInput("");
                      }
                    }
                  }}
                  placeholder="Tekan Enter untuk menambah..."
                  style={{ flex: 1, border: "1px solid #dadce0", borderRadius: 8, padding: "9px 12px", fontSize: 13, fontFamily: "inherit", outline: "none", color: "#202124" }}
                  disabled={editForm.skills.length >= 10} />
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                {PRESET_SKILLS.filter(s => !editForm.skills.includes(s)).slice(0, 8).map(s => (
                  <button key={s} type="button" onClick={() => {
                    if (editForm.skills.length < 10) setEditForm({ ...editForm, skills: [...editForm.skills, s] });
                  }}
                    style={{ background: "#f1f3f4", border: "none", borderRadius: 100, padding: "4px 10px", fontSize: 12, color: "#5f6368", cursor: "pointer", fontFamily: "inherit" }}
                    disabled={editForm.skills.length >= 10}>+ {s}</button>
                ))}
              </div>
            </div>
            <div>
              <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#202124", marginBottom: 8 }}>Status Kolaborasi</label>
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <StatusBadge status={editForm.status} />
                <button type="button" onClick={handleToggleProjectStatus} disabled={updating}
                  style={{
                    background: editForm.status === 'Closed' ? "#e6f4ea" : "#fce8e6",
                    color: editForm.status === 'Closed' ? "#137333" : "#a50e0e",
                    border: "none",
                    borderRadius: 8,
                    padding: "8px 16px",
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: "pointer",
                    fontFamily: "inherit"
                  }}>
                  {editForm.status === 'Closed' ? "🔓 Buka Kembali Pendaftaran" : "🔒 Tutup Project (Selesai mencari)"}
                </button>
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
              <button type="button" onClick={() => setEditStep(1)}
                style={{ background: "#fff", color: "#5f6368", border: "1px solid #dadce0", borderRadius: 8, padding: "10px 20px", fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>
                ← Kembali
              </button>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" onClick={() => router.push('/dashboard')}
                  style={{ background: "#fff", color: "#5f6368", border: "1px solid #dadce0", borderRadius: 8, padding: "10px 20px", fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>
                  Batal
                </button>
                <button type="button" onClick={handleUpdateProjectSubmit} disabled={updating}
                  style={{ background: "#fff", color: "#1967d2", border: "1px solid #1967d2", borderRadius: 8, padding: "10px 24px", fontSize: 14, fontWeight: 500, cursor: "pointer", fontFamily: "inherit" }}>
                  {updating ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
                <button type="button" onClick={() => setEditStep(3)}
                  style={{ background: "#1967d2", color: "#fff", border: "none", borderRadius: 8, padding: "10px 24px", fontSize: 14, fontWeight: 500, cursor: "pointer", fontFamily: "inherit" }}>
                  Lanjut →
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#202124" }}>Daftar Pendaftar ({applicants.length})</label>
              {applicants.length === 0 ? (
                <div style={{ padding: "30px", textAlign: "center", color: "#80868b", fontSize: 13, background: "#f8f9fa", borderRadius: 8, border: "1px dashed #dadce0" }}>
                  Belum ada yang melamar project ini.
                </div>
              ) : (
                applicants.map(app => (
                  <div key={app.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px", border: "1px solid #e8eaed", borderRadius: 8 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <Avatar name={app.nama || "?"} size={36} color="#1967d2" />
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 600, color: "#202124" }}>{app.nama}</div>
                        <div style={{ fontSize: 12, color: "#5f6368" }}>{app.email}</div>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button onClick={() => handleRespond(app.id, 'reject')} disabled={responding === app.id} style={{ background: "#fce8e6", color: "#a50e0e", border: "none", borderRadius: 6, padding: "6px 12px", fontSize: 12, fontWeight: 500, cursor: "pointer", fontFamily: "inherit" }}>Tolak</button>
                      <button onClick={() => handleRespond(app.id, 'accept')} disabled={responding === app.id} style={{ background: "#e6f4ea", color: "#137333", border: "none", borderRadius: 6, padding: "6px 12px", fontSize: 12, fontWeight: 500, cursor: "pointer", fontFamily: "inherit" }}>Terima</button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div style={{ marginTop: 24, paddingTop: 24, borderTop: "1px solid #e8eaed" }}>
              <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#202124", marginBottom: 12 }}>Cari Kolaborator Secara Langsung</label>
              <form onSubmit={handleSearchUsers} style={{ display: "flex", gap: 8, marginBottom: 16 }}>
                <input 
                  value={searchQuery} 
                  onChange={e => setSearchQuery(e.target.value)} 
                  placeholder="Cari berdasarkan nama, email, skills..." 
                  style={{ flex: 1, boxSizing: "border-box", border: "1px solid #dadce0", borderRadius: 8, padding: "10px 14px", fontSize: 14, fontFamily: "inherit", outline: "none", color: "#202124" }} 
                />
                <button type="submit" disabled={searching} style={{ background: "#f1f3f4", color: "#5f6368", border: "1px solid #dadce0", borderRadius: 8, padding: "0 20px", fontSize: 14, fontWeight: 500, cursor: "pointer", fontFamily: "inherit" }}>
                  {searching ? "Mencari..." : "Cari"}
                </button>
              </form>
              
              {searchResults.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {searchResults.map(u => (
                    <div key={u.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px", border: "1px solid #e8eaed", borderRadius: 8, background: "#fcfbfa" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <Avatar name={u.nama || "?"} size={36} color="#7627bb" />
                        <div>
                          <div style={{ fontSize: 14, fontWeight: 600, color: "#202124" }}>{u.nama}</div>
                          <div style={{ fontSize: 12, color: "#5f6368" }}>{u.email} {u.jurusan ? `· ${u.jurusan}` : ""}</div>
                          {u.skills && u.skills.length > 0 && (
                            <div style={{ fontSize: 11, color: "#1967d2", marginTop: 4 }}>{u.skills.slice(0, 3).join(", ")} {u.skills.length > 3 ? `+${u.skills.length - 3}` : ""}</div>
                          )}
                        </div>
                      </div>
                      <button type="button" onClick={() => handleInviteUser(u.id)} disabled={invitedUserIds.includes(u.id)} style={{ background: invitedUserIds.includes(u.id) ? "#f1f3f4" : "#fff", color: invitedUserIds.includes(u.id) ? "#80868b" : "#1967d2", border: invitedUserIds.includes(u.id) ? "1px solid #dadce0" : "1px solid #1967d2", borderRadius: 6, padding: "6px 12px", fontSize: 12, fontWeight: 500, cursor: invitedUserIds.includes(u.id) ? "default" : "pointer", fontFamily: "inherit" }}>
                        {invitedUserIds.includes(u.id) ? "Diundang" : "Undang"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12 }}>
              <button type="button" onClick={() => setEditStep(2)} style={{ background: "#fff", color: "#5f6368", border: "1px solid #dadce0", borderRadius: 8, padding: "10px 20px", fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>← Kembali</button>
              <button type="button" onClick={() => router.push('/dashboard')} style={{ background: "#1967d2", color: "#fff", border: "none", borderRadius: 8, padding: "10px 24px", fontSize: 14, fontWeight: 500, cursor: "pointer", fontFamily: "inherit" }}>Selesai</button>
            </div>
          </div>
        )}
      </div>

      {/* Preview card */}
      {editForm.title && (
        <div style={{ marginTop: 20, background: "#f8f9fa", borderRadius: 12, border: "1px solid #e8eaed", padding: 20 }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: "#80868b", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 12, textAlign: "center" }}>Preview Card (Real-time)</div>
          <div style={{
            background: "#fff",
            borderRadius: 12,
            border: "1px solid #e8eaed",
            padding: 20,
            boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
            maxWidth: 340,
            margin: "0 auto"
          }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 10, marginBottom: 10 }}>
              <Avatar name={editForm.title} color={getProjectColor(editForm.title)} size={36} />
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div style={{ fontWeight: 600, fontSize: 14, color: "#202124", lineHeight: 1.3 }}>{editForm.title}</div>
                  <StatusBadge status={editForm.status} />
                </div>
                <div style={{ fontSize: 12, color: "#80868b", marginTop: 2 }}>
                  oleh {user?.nama || "Kamu"} • {editForm.category || "Kategori"}
                </div>
              </div>
            </div>
            
            {editForm.skills.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginBottom: 12 }}>
                {editForm.skills.map(s => <Tag key={s} label={s} />)}
              </div>
            )}
            
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 10 }}>
              <span style={{ fontSize: 12, color: "#137333", fontWeight: 500 }}>🟢 {editForm.slots} slot terbuka</span>
              <button type="button" disabled style={{
                background: "#ccc",
                color: "#fff",
                border: "none",
                borderRadius: 8,
                padding: "6px 14px",
                fontSize: 12,
                fontWeight: 500,
                cursor: "not-allowed",
                fontFamily: "inherit"
              }}>
                Penuh
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function EditProjectPage() {
  return (
    <div style={{
      fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
      background: "#FFF7EE",
      minHeight: "100vh",
      color: "#202124",
      position: "relative"
    }}>
      <WorkspaceHeader activeTab="dashboard" />
      <Suspense fallback={
        <div style={{ display: 'flex', justifyContent: 'center', padding: '100px' }}>
          <LoadingSpinner size={48} />
        </div>
      }>
        <EditProjectContent />
      </Suspense>
    </div>
  );
}
