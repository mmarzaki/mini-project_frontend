'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import WorkspaceHeader from '../components/WorkspaceHeader';
import { Toast, useToast, LoadingSpinner } from '../components/Toast';

interface User {
  id: string;
  nama: string;
  email: string;
  projectIds?: string[];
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
  skills_needed: string[];
  member_count: number;
  applicant_count: number;
  created_at: string;
  slots: number;
}

// ── Components ───────────────────────────────────────────────────────────────
const Avatar = ({ name, color, size = 32 }: { name: string; color: string; size?: number }) => {
  const initials = name
    .split(" ")
    .map(w => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const isWhiteBg = color.startsWith('#fff') || color.startsWith('#FFF');

  return (
    <div style={{
      width: size,
      height: size,
      borderRadius: "50%",
      background: isWhiteBg ? '#ffffff' : color + "18",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: size * 0.36,
      fontWeight: 600,
      color: isWhiteBg ? '#1967d2' : color,
      flexShrink: 0,
      border: isWhiteBg ? 'none' : `1px solid ${color}20`
    }}>
      {initials || "?"}
    </div>
  );
};

const Tag = ({ label }: { label: string }) => (
  <span style={{ background: "#e8f0fe", color: "#1967d2", fontSize: 11, fontWeight: 500, padding: "3px 9px", borderRadius: 100 }}>
    {label}
  </span>
);

const getProjectColor = (name: string) => {
  const colors = ["#1967d2", "#137333", "#b06000", "#a50e0e", "#7627bb", "#0d652d"];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % colors.length;
  return colors[index];
};

export default function ProjectsPage() {
  const router = useRouter();
  const { toast, showToast, hideToast } = useToast();

  const [user, setUser] = useState<User | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("Semua");
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [joiningMap, setJoiningMap] = useState<Record<string, boolean>>({});
  const [popupDirection, setPopupDirection] = useState<'left' | 'right'>('right');

  useEffect(() => {
    fetchUser();
    fetchProjects();
  }, []);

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

  const fetchProjects = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/projects');
      if (res.ok) {
        const data = await res.json();
        if (data.projects) setProjects(data.projects);
      } else {
        showToast('Gagal memuat data project', 'error');
      }
    } catch {
      showToast('Koneksi server gagal', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Join Project
  const handleJoinProject = async (projId: string) => {
    setJoiningMap(prev => ({ ...prev, [projId]: true }));
    try {
      const res = await fetch(`/api/projects/${projId}/join`, { method: 'POST' });
      const d = await res.json();
      if (res.ok) {
        showToast('Permintaan bergabung telah dikirim. Menunggu persetujuan pemilik.', 'success');
        await fetchUser();
        await fetchProjects();
      } else {
        showToast(d.error || 'Gagal bergabung dengan project', 'error');
      }
    } catch {
      showToast('Kesalahan koneksi', 'error');
    } finally {
      setJoiningMap(prev => ({ ...prev, [projId]: false }));
    }
  };

  const filteredBrowseProjects = projects.filter(p => {
    // 1. Tab category filter
    const matchesTab = filter === 'Semua' || 
      p.bidang?.toLowerCase() === filter.toLowerCase() || 
      p.kategori?.toLowerCase() === filter.toLowerCase();
    
    // 2. Search query filter
    const matchesSearch = p.judul.toLowerCase().includes(search.toLowerCase()) ||
      p.skills_needed.some(t => t.toLowerCase().includes(search.toLowerCase()));

    const isFull = (p.member_count - 1) >= (p.slots || 2);

    // Jika tidak sedang mencari, sembunyikan project yang sudah penuh
    if (!search.trim() && isFull) {
      return false;
    }

    return matchesTab && matchesSearch;
  }).sort((a, b) => {
    // Jika sedang mencari, project penuh diletakkan di akhir
    if (search.trim()) {
      const aFull = (a.member_count - 1) >= (a.slots || 2);
      const bFull = (b.member_count - 1) >= (b.slots || 2);
      if (aFull && !bFull) return 1;
      if (!aFull && bFull) return -1;
    }
    return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
  });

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
      
      {/* Workspace Dark sticky Navigation Header */}
      <WorkspaceHeader activeTab="find" />

      {/* 2. Cari Project: top-left, behind navbar & elements, smallest circle deleted */}
      <div style={{
        position: "fixed",
        left: -60,
        top: -60,
        width: 380,
        height: 380,
        zIndex: 0,
        pointerEvents: "none",
        opacity: 0.12
      }}>
        <svg
          viewBox="0 0 320 320"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          style={{ width: "100%", height: "100%" }}
        >
          <circle cx="0" cy="0" r="280" stroke="#1a1a1a" strokeWidth="0.8" />
          <circle cx="0" cy="0" r="220" stroke="#1a1a1a" strokeWidth="0.8" />
          <circle cx="0" cy="0" r="160" stroke="#1a1a1a" strokeWidth="0.8" />
        </svg>
      </div>

      {/* ── Cari Project Art Image (cari_1.png) on the bottom-right ── */}
      <img
        src="/images/cari_1.png"
        alt="Cari Project Art"
        style={{
          position: "fixed",
          right: 40,
          bottom: 40,
          width: 500,
          objectFit: "contain",
          zIndex: filteredBrowseProjects.length === 0 ? 5 : 0, // elevated only for glass card, otherwise stays under cards
          pointerEvents: "none"
        }}
      />

      {/* Main Content Area */}
      <main style={{ position: "relative", zIndex: 1 }}>
        {loading && projects.length === 0 ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '100px' }}>
            <LoadingSpinner size={48} />
          </div>
        ) : (
          <div style={{ maxWidth: 1100, margin: "0 auto", padding: "32px 24px" }}>
            
            <div style={{ marginBottom: 28 }}>
              {/* Heading styled with serif font Neuton */}
              <h1 style={{
                fontFamily: "'Neuton', Georgia, serif",
                fontSize: 32,
                fontWeight: 700,
                color: "#202124",
                margin: "0 0 6px",
                letterSpacing: "-0.5px"
              }}>
                Cari Project
              </h1>
              <p style={{ fontSize: 14, color: "#5f6368", margin: "0 0 20px" }}>Temukan project yang sesuai dengan skill dan minat kamu.</p>
              
              <div style={{
                display: "flex",
                alignItems: "center",
                gap: 0,
                background: "#fff",
                border: "1px solid #dadce0",
                borderRadius: 24,
                padding: "0 16px",
                maxWidth: 520,
                boxShadow: "0 2px 8px rgba(0,0,0,0.05)"
              }}>
                <span style={{ color: "#80868b", fontSize: 18 }}>🔍</span>
                <input value={search} onChange={e => setSearch(e.target.value)}
                  placeholder="Cari judul atau skill..."
                  style={{
                    flex: 1,
                    border: "none",
                    outline: "none",
                    padding: "12px 10px",
                    fontSize: 14,
                    fontFamily: "inherit",
                    background: "transparent",
                    color: "#202124"
                  }} />
                {search && <button onClick={() => setSearch("")} style={{ background: "none", border: "none", color: "#80868b", cursor: "pointer", fontSize: 16 }}>×</button>}
              </div>

              {/* Category Filter Tabs under Search bar */}
              <div style={{ display: 'flex', gap: '8px', marginTop: '16px', overflowX: 'auto', paddingBottom: '4px' }}>
                {['Semua', 'Lomba', 'Research', 'Proyek', 'Lainnya'].map((k) => {
                  const isActive = filter === k;
                  return (
                    <button
                      key={k}
                      onClick={() => {
                        setFilter(k);
                        setSelectedProject(null); // clear detail panel on filter change
                      }}
                      style={{
                        padding: '8px 20px',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: '700',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        textTransform: 'uppercase',
                        transition: 'all 0.15s ease',
                        background: isActive ? '#1967d2' : '#ffffff',
                        border: isActive ? '1px solid #1967d2' : '1px solid #dadce0',
                        color: isActive ? '#ffffff' : '#5f6368',
                        fontFamily: 'inherit'
                      }}
                      onMouseEnter={(e) => {
                        if (!isActive) {
                          e.currentTarget.style.background = '#f8f9fa';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!isActive) {
                          e.currentTarget.style.background = '#ffffff';
                        }
                      }}
                    >
                      {k === 'Semua' ? 'SEMUA' : k.toUpperCase()}
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredBrowseProjects.length === 0 ? (
              /* High-fidelity borderless glassmorphism empty state box matching mockup */
              <div style={{
                background: "rgba(252, 215, 215, 0.65)",
                backdropFilter: "blur(12px)",
                WebkitBackdropFilter: "blur(12px)",
                borderRadius: "16px",
                border: "none",
                padding: "80px 40px",
                textAlign: "center",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: "12px",
                boxShadow: "0 8px 32px 0 rgba(0, 0, 0, 0.02)",
                marginTop: "16px",
                position: "relative",
                zIndex: 1 // transparent glass container stays under the high zIndex image
              }}>
                {/* Mailbox emoji deleted as requested */}
                <h3 style={{
                  fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif", // Changed to Helvetica
                  fontSize: "24px",
                  fontWeight: "bold",
                  margin: 0,
                  color: "#202124"
                }}>
                  Belum ada project
                </h3>
                <p style={{ fontSize: "14px", color: "#5f6368", margin: "0 0 16px" }}>
                  Jadilah yang pertama membuat project!
                </p>
                <button
                  onClick={() => router.push('/projects/create')}
                  style={{
                    background: "#1a1a1a",
                    color: "#ffffff",
                    border: "none",
                    borderRadius: "8px",
                    padding: "12px 28px",
                    fontWeight: "600",
                    fontSize: "14px",
                    cursor: "pointer",
                    fontFamily: "inherit",
                    boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                    transition: "background 0.15s ease"
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = "#333333"}
                  onMouseLeave={(e) => e.currentTarget.style.background = "#1a1a1a"}
                >
                  + Buat Project
                </button>
              </div>
            ) : (
              <div style={{ display: "flex", gap: 20, alignItems: "flex-start", position: "relative" }}>
                {/* CSS injection for mobile responsive details panel overlay */}
                <style dangerouslySetInnerHTML={{__html: `
                  @media (max-width: 767px) {
                    .project-details-popup {
                      position: fixed !important;
                      top: 50% !important;
                      left: 50% !important;
                      transform: translate(-50%, -50%) !important;
                      width: calc(100% - 32px) !important;
                      max-width: 380px !important;
                      right: auto !important;
                      box-shadow: 0 20px 48px rgba(0,0,0,0.25) !important;
                      zIndex: 200 !important;
                    }
                  }
                `}} />

                {/* Grid list of cards */}
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
                  gap: 16,
                  alignContent: "start",
                  flex: 1,
                  maxWidth: "100%",
                  position: "relative",
                  paddingBottom: selectedProject ? 360 : 80
                }}>
                  {filteredBrowseProjects.map((p, index) => {
                    const color = getProjectColor(p.judul);
                    const hasJoined = user?.projectIds?.includes(p.id) || p.owner_id === user?.id;

                    return (
                      <div key={p.id} style={{ position: "relative" }}>
                        <div onClick={(e) => {
                            setSelectedProject(selectedProject?.id === p.id ? null : p);
                            const rect = e.currentTarget.getBoundingClientRect();
                            const screenWidth = window.innerWidth;
                            const cardCenterX = rect.left + rect.width / 2;
                            if (cardCenterX > screenWidth / 2) {
                              setPopupDirection('left');
                            } else {
                              setPopupDirection('right');
                            }
                          }}
                          style={{
                            background: "#fff",
                            borderRadius: 12,
                            border: selectedProject?.id === p.id ? "2px solid #1967d2" : "1px solid #e8eaed",
                            padding: 20,
                            cursor: "pointer",
                            transition: "box-shadow 0.15s,border 0.15s",
                            boxShadow: selectedProject?.id === p.id ? "0 4px 12px rgba(25, 103, 210, 0.08)" : "0 1px 3px rgba(0,0,0,0.05)"
                          }}>
                          <div style={{ display: "flex", alignItems: "flex-start", gap: 10, marginBottom: 10 }}>
                            <Avatar name={p.judul} color={color} size={36} />
                            <div style={{ flex: 1 }}>
                              <div style={{ fontWeight: 600, fontSize: 14, color: "#202124", lineHeight: 1.3 }}>{p.judul}</div>
                              <div style={{ fontSize: 12, color: "#80868b", marginTop: 2 }}>
                                oleh {p.owner_nama} • {p.kategori || p.bidang}
                              </div>
                            </div>
                          </div>
                          
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginBottom: 12 }}>
                            {p.skills_needed.map(t => <Tag key={t} label={t} />)}
                          </div>
                          
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                            <span style={{ fontSize: 12, color: "#137333", fontWeight: 500 }}>🟢 {p.slots || 2} slot terbuka</span>
                            {hasJoined ? (
                              <span style={{ fontSize: 12, color: "#137333", fontWeight: 600 }}>✓ Bergabung</span>
                            ) : (p.member_count - 1) >= (p.slots || 2) ? (
                              <button disabled
                                style={{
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
                            ) : (
                              <button onClick={e => { e.stopPropagation(); handleJoinProject(p.id); }}
                                disabled={joiningMap[p.id]}
                                style={{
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
                                {joiningMap[p.id] ? "Processing" : "Gabung"}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Floating Pop-up Details Card */}
                        {selectedProject?.id === p.id && (
                          <div className="project-details-popup" style={{
                            position: "absolute",
                            top: 0,
                            left: popupDirection === 'right' ? "calc(100% + 16px)" : "auto",
                            right: popupDirection === 'left' ? "calc(100% + 16px)" : "auto",
                            width: "380px",
                            background: "#fff",
                            borderRadius: 12,
                            border: "2px solid #1967d2",
                            overflow: "hidden",
                            boxShadow: "0 8px 24px rgba(25, 103, 210, 0.12)",
                            zIndex: 100
                          }}>
                            <div style={{ background: "#1967d2", padding: "24px 20px" }}>
                              <Avatar name={selectedProject.judul} color="#fff" size={44} />
                              <h2 style={{ color: "#fff", fontWeight: 600, fontSize: 18, margin: "12px 0 4px", letterSpacing: "-0.3px" }}>{selectedProject.judul}</h2>
                              <p style={{ color: "rgba(255,255,255,0.75)", fontSize: 13, margin: 0 }}>
                                oleh {selectedProject.owner_nama} • {selectedProject.kategori || selectedProject.bidang}
                              </p>
                            </div>
                            <div style={{ padding: 20 }}>
                              <p style={{ fontSize: 14, color: "#5f6368", lineHeight: 1.6, marginBottom: 16 }}>{selectedProject.deskripsi}</p>
                              <div style={{ marginBottom: 16 }}>
                                <div style={{ fontSize: 10, fontWeight: 600, color: "#80868b", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>Skills dibutuhkan</div>
                                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                                  {selectedProject.skills_needed.map(t => <Tag key={t} label={t} />)}
                                </div>
                              </div>
                              <div style={{ background: "#f8f9fa", borderRadius: 8, padding: "12px 14px", marginBottom: 20, display: "flex", justifyContent: "space-between", border: "1px solid #e8eaed" }}>
                                <div style={{ textAlign: "center" }}>
                                  <div style={{ fontSize: 20, fontWeight: 700, color: "#137333" }}>{selectedProject.slots || 2}</div>
                                  <div style={{ fontSize: 10, color: "#80868b" }}>slot terbuka</div>
                                </div>
                                <div style={{ width: 1, background: "#e8eaed" }} />
                                <div style={{ textAlign: "center" }}>
                                  <div style={{ fontSize: 20, fontWeight: 700, color: "#1967d2" }}>{selectedProject.member_count}</div>
                                  <div style={{ fontSize: 10, color: "#80868b" }}>anggota</div>
                                </div>
                              </div>
                              
                              {user?.projectIds?.includes(selectedProject.id) || selectedProject.owner_id === user?.id ? (
                                <div style={{ background: "#e6f4ea", color: "#137333", borderRadius: 8, padding: "12px", textAlign: "center", fontWeight: 600, fontSize: 14 }}>
                                  ✓ Kamu sudah bergabung
                                </div>
                              ) : (selectedProject.member_count - 1) >= (selectedProject.slots || 2) ? (
                                <button disabled
                                  style={{
                                    width: "100%",
                                    background: "#ccc",
                                    color: "#fff",
                                    border: "none",
                                    borderRadius: 8,
                                    padding: "12px",
                                    fontSize: 14,
                                    fontWeight: 600,
                                    cursor: "not-allowed",
                                    fontFamily: "inherit"
                                  }}>
                                  Penuh
                                </button>
                              ) : (
                                <button onClick={() => handleJoinProject(selectedProject.id)}
                                  disabled={joiningMap[selectedProject.id]}
                                  style={{
                                    width: "100%",
                                    background: "#1967d2",
                                    color: "#fff",
                                    border: "none",
                                    borderRadius: 8,
                                    padding: "12px",
                                    fontSize: 14,
                                    fontWeight: 600,
                                    cursor: "pointer",
                                    fontFamily: "inherit"
                                  }}>
                                  {joiningMap[selectedProject.id] ? "Processing" : "Gabung Project"}
                                </button>
                              )}
                              <button onClick={() => setSelectedProject(null)} style={{ width: "100%", background: "none", border: "none", color: "#5f6368", fontSize: 13, cursor: "pointer", padding: "10px", fontFamily: "inherit", marginTop: 4 }}>
                                Tutup
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}