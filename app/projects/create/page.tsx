'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import WorkspaceHeader from '../../components/WorkspaceHeader';
import { Toast, useToast, LoadingSpinner } from '../../components/Toast';

interface User {
  id: string;
  nama: string;
}

const PRESET_SKILLS = ["Document", "UI/UX", "Design", "Communication", "Machine Learning", "Project Manager", "Problem Solving", "Language", "Literature"];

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

export default function CreateProjectPage() {
  const router = useRouter();
  const { toast, showToast, hideToast } = useToast();

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [createStep, setCreateStep] = useState(1);
  const [projForm, setProjForm] = useState({ title: "", desc: "", skills: [] as string[], slots: 2, rumpun: "", category: "", cariLangsung: false });
  const [skillInput, setSkillInput] = useState("");
  const [createDone, setCreateDone] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [invitedUsers, setInvitedUsers] = useState<string[]>([]);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const res = await fetch('/api/auth/me');
        if (res.ok) {
          const data = await res.json();
          if (data.user) {
            setUser(data.user);
          }
        } else {
          router.push('/login');
        }
      } catch {
        showToast('Koneksi gagal', 'error');
      } finally {
        setLoading(false);
      }
    };
    fetchUser();
  }, []);

  useEffect(() => {
    if (projForm.cariLangsung && !searchQuery.trim()) {
      const fetchRecommendedUsers = async () => {
        setSearching(true);
        try {
          const res = await fetch('/api/users');
          if (res.ok) {
            const data = await res.json();
            const allUsers = data.users || [];
            
            if (projForm.skills.length > 0) {
              const matched = allUsers.filter((u: any) => 
                (u.skills || []).some((s: string) => 
                  projForm.skills.some(ps => ps.toLowerCase() === s.toLowerCase())
                )
              );
              setSearchResults(matched);
            } else {
              setSearchResults(allUsers);
            }
          }
        } catch {
          showToast('Gagal memuat rekomendasi kolaborator', 'error');
        } finally {
          setSearching(false);
        }
      };
      fetchRecommendedUsers();
    }
  }, [projForm.cariLangsung, projForm.skills, searchQuery]);

  const handleSearchUsers = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      setSearching(true);
      try {
        const res = await fetch('/api/users');
        if (res.ok) {
          const d = await res.json();
          const allUsers = d.users || [];
          if (projForm.skills.length > 0) {
            const matched = allUsers.filter((u: any) => 
              (u.skills || []).some((s: string) => 
                projForm.skills.some(ps => ps.toLowerCase() === s.toLowerCase())
              )
            );
            setSearchResults(matched);
          } else {
            setSearchResults(allUsers);
          }
        }
      } catch {
        showToast('Gagal mencari user', 'error');
      } finally {
        setSearching(false);
      }
      return;
    }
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

  const handleCreateProjectSubmit = async () => {
    if (!projForm.title || !projForm.desc || !projForm.category) {
      showToast('Nama, kategori, dan deskripsi wajib diisi', 'error');
      return;
    }
    setCreating(true);
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          judul: projForm.title,
          deskripsi: projForm.desc,
          bidang: projForm.category,
          kategori: projForm.category,
          rumpun: projForm.rumpun,
          skills_needed: projForm.skills,
          cari_langsung: projForm.cariLangsung,
          slots: projForm.slots,
          invitedUsers: invitedUsers
        })
      });
      if (res.ok) {
        setCreateDone(true);
        showToast('Project berhasil dipublikasikan! 🚀', 'success');
      } else {
        const d = await res.json();
        showToast(d.error || 'Gagal mempublikasikan project', 'error');
      }
    } catch {
      showToast('Koneksi server gagal', 'error');
    } finally {
      setCreating(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: '#FFF7EE' }}>
        <LoadingSpinner size={48} />
      </div>
    );
  }

  return (
    <div style={{
      fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
      background: "#FFF7EE",
      minHeight: "100vh",
      color: "#202124",
      position: "relative",
      overflowX: "hidden"
    }}>
      {toast && <Toast message={toast.message} type={toast.type} onClose={hideToast} />}
      
      {/* Navigation header with "Buat Project" selected */}
      <WorkspaceHeader activeTab="create" />

      {/* Decorative concentric arches in bottom center */}
      <div style={{
        position: "fixed",
        bottom: -320,
        left: "50%",
        transform: "translateX(-50%)",
        width: 1200,
        height: 600,
        zIndex: 0,
        pointerEvents: "none",
        opacity: 0.12
      }}>
        <svg
          viewBox="0 0 1200 600"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          style={{ width: "100%", height: "100%" }}
        >
          <circle cx="600" cy="600" r="580" stroke="#1a1a1a" strokeWidth="1.8" />
          <circle cx="600" cy="600" r="480" stroke="#1a1a1a" strokeWidth="1.8" />
          <circle cx="600" cy="600" r="380" stroke="#1a1a1a" strokeWidth="1.8" />
          <circle cx="600" cy="600" r="280" stroke="#1a1a1a" strokeWidth="1.8" />
        </svg>
      </div>

      <main style={{ position: "relative", zIndex: 1, maxWidth: 700, margin: "0 auto", padding: "32px 24px" }}>
        <h1 style={{ fontFamily: "'Neuton', Georgia, serif", fontSize: 26, fontWeight: 600, color: "#202124", margin: "0 0 6px", letterSpacing: "-0.5px" }}>Buat Project</h1>
        <p style={{ fontSize: 14, color: "#5f6368", margin: "0 0 28px" }}>Cari kolaborator yang tepat untuk projectmu.</p>

        {/* Success screen */}
        {createDone ? (
          <div style={{ maxWidth: 500, margin: "40px auto", padding: 24, textAlign: "center", background: "#ffffff", borderRadius: 12, border: "1px solid #dadce0" }}>
            <div style={{ width: 64, height: 64, borderRadius: "50%", background: "#e6f4ea", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, margin: "0 auto 20px", border: "1px solid #e8eaed" }}>✓</div>
            <h2 style={{ fontSize: 22, fontWeight: 600, color: "#202124", marginBottom: 8 }}>Project berhasil dibuat!</h2>
            <p style={{ color: "#5f6368", fontSize: 14, marginBottom: 24 }}><strong>{projForm.title}</strong> sudah dipublikasikan dan siap menerima kolaborator.</p>
            <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
              <button onClick={() => router.push('/projects')}
                style={{ background: "#1a1a1a", color: "#fff", border: "none", borderRadius: 8, padding: "10px 24px", fontSize: 14, fontWeight: 500, cursor: "pointer", fontFamily: "inherit" }}>
                Lihat Semua Project
              </button>
              <button onClick={() => { setCreateDone(false); setCreateStep(1); setProjForm({ title: "", desc: "", skills: [], slots: 2, rumpun: "", category: "", cariLangsung: false }); setInvitedUsers([]); setSearchResults([]); setSearchQuery(""); }}
                style={{ background: "#fff", color: "#1a1a1a", border: "1px solid #dadce0", borderRadius: 8, padding: "10px 24px", fontSize: 14, fontWeight: 500, cursor: "pointer", fontFamily: "inherit" }}>
                Buat Lagi
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Step indicator */}
            <div style={{ display: "flex", alignItems: "center", gap: 0, marginBottom: 28 }}>
              {[1, 2].map((s, i) => (
                <div key={s} style={{ display: "flex", alignItems: "center" }}>
                  <div style={{
                    width: 28,
                    height: 28,
                    borderRadius: "50%",
                    background: createStep >= s ? "#1967d2" : "#e8eaed",
                    color: createStep >= s ? "#fff" : "#80868b",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 13,
                    fontWeight: 600,
                    transition: "all 0.2s",
                    border: createStep >= s ? "1px solid #1967d2" : "1px solid #dadce0"
                  }}>{s}</div>
                  <span style={{ marginLeft: 8, fontSize: 13, fontWeight: createStep === s ? 600 : 400, color: createStep >= s ? "#202124" : "#80868b" }}>
                    {["Informasi Project", "Skills & Detail"][i]}
                  </span>
                  {i < 1 && <div style={{ width: 40, height: 1.5, background: createStep > 1 ? "#1967d2" : "#e8eaed", margin: "0 12px" }} />}
                </div>
              ))}
            </div>

            {/* Form structure card */}
            <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #e8eaed", padding: 28, boxShadow: "0 4px 16px rgba(0,0,0,0.03)" }}>
              {createStep === 1 ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                  <div>
                    <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#202124", marginBottom: 6 }}>Nama Project *</label>
                    <input value={projForm.title} onChange={e => setProjForm({ ...projForm, title: e.target.value })}
                      placeholder="Misal: AI Resume Builder"
                      style={{ width: "100%", boxSizing: "border-box", border: "1px solid #dadce0", borderRadius: 8, padding: "10px 14px", fontSize: 14, fontFamily: "inherit", outline: "none", color: "#202124", background: "#ffffff" }} />
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#202124", marginBottom: 6 }}>Kategori</label>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      {["Lomba", "Research", "Proyek", "Lainnya"].map(c => (
                        <button key={c} type="button" onClick={() => setProjForm({ ...projForm, category: c })}
                          style={{
                            padding: "8px 20px",
                            borderRadius: 100,
                            border: projForm.category === c ? "1.5px solid #1a1a1a" : "1px solid #dadce0",
                            background: projForm.category === c ? "#1a1a1a" : "#fff",
                            color: projForm.category === c ? "#fff" : "#5f6368",
                            fontSize: 13,
                            cursor: "pointer",
                            fontFamily: "inherit",
                            fontWeight: projForm.category === c ? 500 : 400,
                            transition: "all 0.12s ease"
                          }}>
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#202124", marginBottom: 6 }}>Deskripsi Project *</label>
                    <textarea value={projForm.desc} onChange={e => setProjForm({ ...projForm, desc: e.target.value })}
                      placeholder="Ceritakan projectmu kepada calon kolaborator..." rows={4}
                      style={{ width: "100%", boxSizing: "border-box", border: "1px solid #dadce0", borderRadius: 8, padding: "10px 14px", fontSize: 14, fontFamily: "inherit", outline: "none", color: "#202124", resize: "vertical", background: "#ffffff" }} />
                  </div>
                  <button type="button" onClick={() => { if (projForm.title && projForm.desc) setCreateStep(2); }}
                    disabled={!projForm.title || !projForm.desc}
                    style={{ alignSelf: "flex-end", background: projForm.title && projForm.desc ? "#1967d2" : "#ccc", color: "#fff", border: "none", borderRadius: 8, padding: "10px 24px", fontSize: 14, fontWeight: 500, cursor: projForm.title && projForm.desc ? "pointer" : "not-allowed", fontFamily: "inherit" }}>
                    Lanjut →
                  </button>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                  <div>
                    <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#202124", marginBottom: 6 }}>Metode Rekrutmen *</label>
                    <div style={{ display: "flex", gap: 12 }}>
                      <button type="button" onClick={() => setProjForm({ ...projForm, cariLangsung: false })}
                        style={{ flex: 1, padding: "12px", borderRadius: 8, border: !projForm.cariLangsung ? "2px solid #1967d2" : "1px solid #dadce0", background: !projForm.cariLangsung ? "#e8f0fe" : "#fff", color: !projForm.cariLangsung ? "#1967d2" : "#5f6368", fontSize: 13, cursor: "pointer", fontFamily: "inherit", fontWeight: !projForm.cariLangsung ? 600 : 400, textAlign: "left" }}>
                        <div style={{ marginBottom: 4 }}>Buka Lamaran {(!projForm.cariLangsung) ? "✓" : ""}</div>
                        <div style={{ fontSize: 11, fontWeight: 400, opacity: 0.8 }}>Project publik, tunggu user apply.</div>
                      </button>
                      <button type="button" onClick={() => setProjForm({ ...projForm, cariLangsung: true })}
                        style={{ flex: 1, padding: "12px", borderRadius: 8, border: projForm.cariLangsung ? "2px solid #1967d2" : "1px solid #dadce0", background: projForm.cariLangsung ? "#e8f0fe" : "#fff", color: projForm.cariLangsung ? "#1967d2" : "#5f6368", fontSize: 13, cursor: "pointer", fontFamily: "inherit", fontWeight: projForm.cariLangsung ? 600 : 400, textAlign: "left" }}>
                        <div style={{ marginBottom: 4 }}>Cari Langsung {(projForm.cariLangsung) ? "✓" : ""}</div>
                        <div style={{ fontSize: 11, fontWeight: 400, opacity: 0.8 }}>Tertutup, cari dan undang manual.</div>
                      </button>
                    </div>
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#202124", marginBottom: 6 }}>Rumpun Ilmu</label>
                    <div style={{ display: "flex", gap: 8 }}>
                      {["Saintek", "Soshum", "Bahasa"].map(r => (
                        <button key={r} type="button" onClick={() => setProjForm({ ...projForm, rumpun: r })}
                          style={{ flex: 1, padding: "9px", borderRadius: 8, border: projForm.rumpun === r ? "2px solid #1967d2" : "1px solid #dadce0", background: projForm.rumpun === r ? "#e8f0fe" : "#fff", color: projForm.rumpun === r ? "#1967d2" : "#5f6368", fontSize: 13, cursor: "pointer", fontFamily: "inherit", fontWeight: projForm.rumpun === r ? 600 : 400 }}>
                          {projForm.rumpun === r ? "✓ " : ""}{r}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#202124", marginBottom: 6 }}>Skills Dibutuhkan ({projForm.skills.length}/10)</label>
                    {projForm.skills.length > 0 && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
                        {projForm.skills.map(s => (
                          <span key={s} style={{ display: "inline-flex", alignItems: "center", gap: 4, background: "#e8f0fe", color: "#1967d2", fontSize: 12, fontWeight: 500, padding: "4px 10px", borderRadius: 100 }}>
                            {s}
                            <button type="button" onClick={() => setProjForm({ ...projForm, skills: projForm.skills.filter(x => x !== s) })}
                              style={{ background: "none", border: "none", color: "#1967d2", cursor: "pointer", fontSize: 13, padding: 0, opacity: 0.7 }}>×</button>
                          </span>
                        ))}
                      </div>
                    )}
                    <div style={{ display: "flex", gap: 8 }}>
                      <input value={skillInput} onChange={e => setSkillInput(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            if (skillInput.trim() && !projForm.skills.includes(skillInput.trim())) {
                              setProjForm({ ...projForm, skills: [...projForm.skills, skillInput.trim()] });
                              setSkillInput("");
                            }
                          }
                        }}
                        placeholder="Tekan Enter untuk menambah..."
                        style={{ flex: 1, border: "1px solid #dadce0", borderRadius: 8, padding: "9px 12px", fontSize: 13, fontFamily: "inherit", outline: "none", color: "#202124", background: "#ffffff" }}
                        disabled={projForm.skills.length >= 10} />
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                      {PRESET_SKILLS.filter(s => !projForm.skills.includes(s)).slice(0, 8).map(s => (
                        <button key={s} type="button" onClick={() => {
                          if (projForm.skills.length < 10) setProjForm({ ...projForm, skills: [...projForm.skills, s] });
                        }}
                        style={{ background: "#f1f3f4", border: "none", borderRadius: 100, padding: "4px 10px", fontSize: 12, color: "#5f6368", cursor: "pointer", fontFamily: "inherit" }}
                        disabled={projForm.skills.length >= 10}>+ {s}</button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#202124", marginBottom: 8 }}>Jumlah Slot Terbuka</label>
                    <div style={{ display: "flex", gap: 8 }}>
                      {[1, 2, 3, 4, 5].map(n => (
                        <button key={n} type="button" onClick={() => setProjForm({ ...projForm, slots: n })}
                          style={{ width: 44, height: 44, borderRadius: 8, border: projForm.slots === n ? "2px solid #1967d2" : "1px solid #dadce0", background: projForm.slots === n ? "#e8f0fe" : "#fff", color: projForm.slots === n ? "#1967d2" : "#5f6368", fontSize: 16, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                  {projForm.cariLangsung && (
                    <div style={{ marginTop: 2, paddingTop: 16, borderTop: "1px solid #e8eaed" }}>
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
                      
                      {searchResults.length > 0 ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                          <div style={{ fontSize: 12, fontWeight: 600, color: "#1967d2", marginBottom: 2 }}>
                            {searchQuery.trim() ? "🔍 Hasil pencarian:" : projForm.skills.length > 0 ? "✨ Rekomendasi kolaborator dengan skill yang cocok:" : "👥 Semua Kolaborator:"}
                          </div>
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
                              <button type="button" onClick={() => {
                                if (!invitedUsers.includes(u.id)) setInvitedUsers([...invitedUsers, u.id]);
                              }} disabled={invitedUsers.includes(u.id)} style={{ background: invitedUsers.includes(u.id) ? "#f1f3f4" : "#fff", color: invitedUsers.includes(u.id) ? "#80868b" : "#1967d2", border: invitedUsers.includes(u.id) ? "1px solid #dadce0" : "1px solid #1967d2", borderRadius: 6, padding: "6px 12px", fontSize: 12, fontWeight: 500, cursor: invitedUsers.includes(u.id) ? "default" : "pointer", fontFamily: "inherit" }}>
                                {invitedUsers.includes(u.id) ? "Diundang" : "Undang"}
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        projForm.skills.length > 0 && !searchQuery.trim() && (
                          <div style={{ padding: "20px", textAlign: "center", color: "#80868b", fontSize: 13, border: "1px dashed #dadce0", borderRadius: 8, background: "#fcfbfa" }}>
                            Belum ada user dengan skill yang cocok ({projForm.skills.join(", ")}). Coba cari nama user secara manual di atas.
                          </div>
                        )
                      )}
                    </div>
                  )}
                  <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
                    <button type="button" onClick={() => setCreateStep(1)}
                       style={{ background: "#fff", color: "#5f6368", border: "1px solid #dadce0", borderRadius: 8, padding: "10px 20px", fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>
                      ← Kembali
                    </button>
                    <button type="button" onClick={handleCreateProjectSubmit} disabled={creating}
                      style={{ background: "#1967d2", color: "#fff", border: "none", borderRadius: 8, padding: "10px 24px", fontSize: 14, fontWeight: 500, cursor: "pointer", fontFamily: "inherit" }}>
                      {creating ? "Publikasi..." : "Publikasikan Project"}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Live preview */}
            {projForm.title && (
              <div style={{ marginTop: 20, background: "#f8f9fa", borderRadius: 12, border: "1px solid #e8eaed", padding: 20 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: "#80868b", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 12, textAlign: "center" }}>Preview Card</div>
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
                    <Avatar name={projForm.title} color={getProjectColor(projForm.title)} size={36} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 14, color: "#202124", lineHeight: 1.3 }}>{projForm.title}</div>
                      <div style={{ fontSize: 12, color: "#80868b", marginTop: 2 }}>
                        oleh {user?.nama || "Kamu"} • {projForm.category || "Kategori"}
                      </div>
                    </div>
                  </div>
                  
                  {projForm.skills.length > 0 && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginBottom: 12 }}>
                      {projForm.skills.map(s => <Tag key={s} label={s} />)}
                    </div>
                  )}
                  
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 10 }}>
                    <span style={{ fontSize: 12, color: "#137333", fontWeight: 500 }}>🟢 {projForm.slots} slot terbuka</span>
                    <button type="button" style={{
                      background: "#1967d2",
                      color: "#fff",
                      border: "none",
                      borderRadius: 8,
                      padding: "6px 14px",
                      fontSize: 12,
                      fontWeight: 500,
                      cursor: "pointer",
                      fontFamily: "inherit"
                    }}>
                      Gabung
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
