'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';

interface User {
  id: string;
  nama: string;
  email: string;
}

interface WorkspaceHeaderProps {
  activeTab: 'dashboard' | 'find' | 'create';
}

export default function WorkspaceHeader({ activeTab }: WorkspaceHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [user, setUser] = useState<User | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchNotifications = async () => {
    try {
      const res = await fetch('/api/notifications');
      if (res.ok) {
        const d = await res.json();
        setNotifications(d.notifications || []);
        setUnreadCount(d.notifications.filter((n: any) => !n.read).length);
      }
    } catch (err) {
      console.error('Gagal mengambil notifikasi', err);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleRespondInvite = async (projectId: string, notifId: string, action: 'accept' | 'reject') => {
    try {
      const res = await fetch(`/api/projects/${projectId}/invites/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, notifId }),
      });
      if (res.ok) {
        setNotifications(prev => prev.filter(n => n.id !== notifId));
        // You might want to show a toast, but this component doesn't have useToast imported.
        // We will just update the UI silently or redirect.
        if (action === 'accept') {
          router.push(`/dashboard`);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    // Load Google Font: Neuton dynamically if not already loaded
    if (!document.getElementById('font-neuton')) {
      const link = document.createElement('link');
      link.id = 'font-neuton';
      link.href = 'https://fonts.googleapis.com/css2?family=Neuton:wght@400;700&display=swap';
      link.rel = 'stylesheet';
      document.head.appendChild(link);
    }
  }, []);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const res = await fetch('/api/auth/me');
        if (res.ok) {
          const data = await res.json();
          if (data.user) {
            setUser(data.user);
          }
        }
      } catch (err) {
        console.error('Gagal mengambil data user', err);
      }
    };
    fetchUser();
  }, []);

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Logout Handler
  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'DELETE' });
    router.push('/login');
  };

  const userInitials = user
    ? user.nama.split(" ").map(w => w[0]).slice(0, 2).join("").toUpperCase()
    : "JD";

  const navLinks = [
    { key: "dashboard", label: "Dashboard", href: "/dashboard" },
    { key: "find", label: "Cari Project", href: "/projects" },
    { key: "create", label: "Buat Project", href: "/projects/create" },
  ];

  return (
    <header style={{
      background: "#1a1a1a",
      borderBottom: "none",
      height: 56,
      display: "flex",
      alignItems: "center",
      padding: "0 24px",
      position: "sticky",
      top: 0,
      zIndex: 100,
      fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
    }}>
      {/* Logo and WeCollab text on the far left */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, position: "absolute", left: 24, top: 0, bottom: 0 }}>
        <img src="/images/Logo.png" alt="WC Logo" style={{ height: 32, objectFit: "contain" }}
          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
        <span style={{
          fontFamily: "'Neuton', Georgia, serif",
          fontWeight: 400,
          fontSize: 22,
          color: "#ffffff",
          letterSpacing: "-0.3px"
        }}>
          WeCollab
        </span>
      </div>

      {/* Centered navigation container */}
      <div style={{
        width: "100%",
        maxWidth: 1100,
        margin: "0 auto",
        padding: "0 24px",
        display: "flex",
        alignItems: "center",
        height: "100%"
      }}>
        <nav style={{ display: "flex", alignItems: "center", height: "100%", gap: 8 }}>
          {navLinks.map(t => {
            const isActive = activeTab === t.key;
            return (
              <Link key={t.key} href={t.href} style={{ textDecoration: "none" }}>
                <span
                  style={{
                    padding: "6px 16px",
                    borderRadius: 8,
                    background: isActive ? "#ffffff" : "transparent",
                    color: isActive ? "#1a1a1a" : "rgba(255, 255, 255, 0.8)",
                    fontWeight: isActive ? 600 : 500,
                    fontSize: 13,
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    height: 34
                  }}>
                  {t.label}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Right: user initials avatar dropdown on the far right */}
      <div style={{ position: "absolute", right: 24, top: 0, bottom: 0, display: "flex", alignItems: "center", gap: 16 }} ref={dropdownRef}>
        
        {/* Bell Notification Icon */}
        <div style={{ position: "relative" }}>
          <div onClick={async () => {
            setNotifOpen(!notifOpen);
            setDropdownOpen(false);
            if (!notifOpen) {
              setUnreadCount(0);
              try {
                await fetch('/api/notifications', { method: 'POST' });
              } catch (err) {
                console.error(err);
              }
            }
          }} style={{
            width: 32,
            height: 32,
            borderRadius: "50%",
            background: "#2a2a2a",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            fontSize: 15,
            color: "#f1c40f",
            border: "1px solid rgba(255, 255, 255, 0.1)",
            transition: "transform 0.1s"
          }}
          onMouseEnter={(e) => e.currentTarget.style.transform = "scale(1.05)"}
          onMouseLeave={(e) => e.currentTarget.style.transform = "scale(1)"}
          >
            🔔
            {unreadCount > 0 && (
              <span style={{
                position: "absolute",
                top: -4,
                right: -4,
                background: "#d93025",
                color: "#fff",
                borderRadius: "50%",
                width: 16,
                height: 16,
                fontSize: 10,
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                justifyContent: "center"
              }}>
                {unreadCount}
              </span>
            )}
          </div>

          {/* Notifications Dropdown */}
          {notifOpen && (
            <div style={{
              position: "absolute",
              top: "calc(100% + 8px)",
              right: 0,
              background: "#ffffff",
              border: "1px solid #e8eaed",
              borderRadius: 12,
              width: 320,
              overflow: "hidden",
              boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
              zIndex: 1000,
              fontFamily: "inherit"
            }}>
              <div style={{ padding: "12px 16px", borderBottom: "1px solid #e8eaed", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontWeight: 600, fontSize: 13, color: "#202124" }}>Notifikasi Proyek</span>
                <span style={{ fontSize: 11, color: "#1967d2", cursor: "pointer" }} onClick={() => { setNotifications([]); setUnreadCount(0); }}>Hapus Semua</span>
              </div>
              <div style={{ maxHeight: 280, overflowY: "auto" }}>
                {notifications.length === 0 ? (
                  <div style={{ padding: "24px 16px", textAlign: "center", fontSize: 12, color: "#80868b" }}>
                    Tidak ada notifikasi proyek baru.
                  </div>
                ) : (
                  notifications.map(n => (
                    <div key={n.id} style={{
                      padding: "12px 16px",
                      borderBottom: "1px solid #f1f3f4",
                      background: n.read ? "none" : "#f8f9fa",
                      fontSize: 12,
                      color: "#3c4043",
                      lineHeight: 1.4,
                      transition: "background 0.15s"
                    }}>
                      <div>{n.message}</div>
                      
                      {n.type === 'invite' && (
                        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                          <button onClick={() => handleRespondInvite(n.projectId, n.id, 'accept')} style={{ flex: 1, background: '#1967d2', color: '#fff', border: 'none', borderRadius: 4, padding: '4px 0', fontSize: 11, cursor: 'pointer', fontFamily: 'inherit' }}>Terima</button>
                          <button onClick={() => handleRespondInvite(n.projectId, n.id, 'reject')} style={{ flex: 1, background: '#fce8e6', color: '#a50e0e', border: 'none', borderRadius: 4, padding: '4px 0', fontSize: 11, cursor: 'pointer', fontFamily: 'inherit' }}>Tolak</button>
                        </div>
                      )}

                      <div style={{ fontSize: 10, color: "#80868b", marginTop: 6 }}>
                        {new Date(n.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User initials circle avatar */}
        <div style={{ position: "relative" }}>
          <div onClick={() => { setDropdownOpen(!dropdownOpen); setNotifOpen(false); }} style={{
            width: 36,
            height: 36,
            borderRadius: "50%",
            background: "#ffffff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 14,
            fontWeight: 600,
            color: "#1967d2",
            cursor: "pointer",
            border: "1px solid rgba(255, 255, 255, 0.4)"
          }}>
            {userInitials}
          </div>

          {/* Dropdown Options */}
          {dropdownOpen && (
            <div style={{
              position: "absolute",
              top: "calc(100% + 8px)",
              right: 0,
              background: "#ffffff",
              border: "1px solid #e8eaed",
              borderRadius: 12,
              minWidth: 200,
              overflow: "hidden",
              boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
              zIndex: 1000
            }}>
              {/* Header with bold name and email */}
              <div style={{ padding: "16px 16px 12px", borderBottom: "1px solid #e8eaed" }}>
                <div style={{ fontWeight: 600, fontSize: 14, color: "#202124", lineHeight: 1.2 }}>
                  {user?.nama || "User"}
                </div>
                <div style={{ fontSize: 12, color: "#5f6368", marginTop: 4, wordBreak: "break-all" }}>
                  {user?.email || "dummy@gmail.com"}
                </div>
              </div>

              {/* Menu items without emojis */}
              <Link href="/dashboard" style={{ textDecoration: "none" }}>
                <div onClick={() => setDropdownOpen(false)} 
                  style={dropdownItemStyle}
                  onMouseEnter={(e) => e.currentTarget.style.background = "#f8f9fa"}
                  onMouseLeave={(e) => e.currentTarget.style.background = "none"}
                >
                  Dashboard
                </div>
              </Link>
              <button onClick={handleLogout} 
                style={{
                  ...dropdownItemStyle,
                  color: "#d93025",
                  borderBottom: "none",
                  textAlign: "left"
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = "#fce8e6"}
                onMouseLeave={(e) => e.currentTarget.style.background = "none"}
              >
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

const dropdownItemStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  padding: "11px 16px",
  fontSize: 13,
  fontWeight: 500,
  color: "#1a1a1a",
  background: "none",
  border: "none",
  borderBottom: "1px solid #e8eaed",
  textAlign: "left",
  cursor: "pointer",
  fontFamily: "inherit",
  transition: "background 0.12s",
  boxSizing: "border-box"
};
