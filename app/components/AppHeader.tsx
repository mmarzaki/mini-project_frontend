'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';

interface Notification {
  id?: string;
  type?: string;
  message?: string;
  created_at?: number | string;
  timestamp?: number;
  read?: boolean;
  [key: string]: unknown;
}

interface User {
  id: string;
  nama: string;
  email: string;
  rumpun: string;
}

export default function AppHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const dropdownRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const [user, setUser] = useState<User | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [fontLoaded, setFontLoaded] = useState(false);

  useEffect(() => {
    const link = document.createElement('link');
    link.href = 'https://fonts.googleapis.com/css2?family=Neuton:wght@400;700&display=swap';
    link.rel = 'stylesheet';
    document.head.appendChild(link);
    link.onload = () => setFontLoaded(true);
    return () => { try { document.head.removeChild(link); } catch {} };
  }, []);

  const fetchUser = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const d = await res.json();
        if (d.user) setUser(d.user);
      }
    } catch {}
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications');
      if (res.ok) {
        const d = await res.json();
        // Pastikan selalu array of object yang aman
        const notifs = Array.isArray(d.notifications) ? d.notifications : [];
        setNotifications(notifs);
        setUnreadCount(Number(d.unread_count) || 0);
      }
    } catch {}
  }, []);

  useEffect(() => {
    fetchUser();
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, [fetchUser, fetchNotifications]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setDropdownOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'DELETE' });
    router.push('/login');
  };

  const handleRespondInvite = async (projectId: string, notifId: string, action: 'accept' | 'reject') => {
    try {
      const res = await fetch(`/api/projects/${projectId}/invites/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, notifId }),
      });
      if (res.ok) {
        setNotifications(prev => prev.filter(n => n.id !== notifId));
        if (action === 'accept') {
          router.push(`/dashboard`);
          window.location.reload();
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleOpenNotif = async () => {
    setNotifOpen(!notifOpen);
    if (!notifOpen && unreadCount > 0) {
      await fetch('/api/notifications', { method: 'POST' });
      setUnreadCount(0);
    }
  };

  const userInitials = user
    ? user.nama.split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()
    : '..';

  // ← "Cari Match" dihapus sesuai permintaan
  const navLinks = [
    { href: '/dashboard',       label: 'Dashboard' },
    { href: '/projects',        label: 'Cari Project' },
    { href: '/projects/create', label: 'Buat Project' },
  ];

  const isActive = (href: string) => {
    if (href === '/dashboard')       return pathname === '/dashboard';
    if (href === '/projects')        return pathname === '/projects';
    if (href === '/projects/create') return pathname === '/projects/create';
    return pathname.startsWith(href);
  };

  // Ambil timestamp dari berbagai kemungkinan field name
  const getTimestamp = (n: Notification): number => {
    if (typeof n.created_at === 'number') return n.created_at;
    if (typeof n.timestamp === 'number')   return n.timestamp;
    if (typeof n.created_at === 'string')  return new Date(n.created_at).getTime();
    return 0;
  };

  const timeAgo = (ts: number): string => {
    if (!ts) return '';
    try {
      const diff = Date.now() - ts;
      const mins = Math.floor(diff / 60000);
      if (mins < 1)  return 'baru saja';
      if (mins < 60) return `${mins}m lalu`;
      const hrs = Math.floor(mins / 60);
      if (hrs < 24)  return `${hrs}j lalu`;
      return `${Math.floor(hrs / 24)}h lalu`;
    } catch { return ''; }
  };

  // Ambil message string dengan aman — tolak object/array
  const safeMessage = (n: Notification): string => {
    const msg = n.message;
    if (typeof msg === 'string') return msg;
    return 'Notifikasi baru';
  };

  return (
    <header style={{
      background: '#1a1a1a',
      height: 56,
      display: 'flex',
      alignItems: 'center',
      padding: '0 24px',
      position: 'sticky',
      top: 0,
      zIndex: 200,
      boxShadow: '0 1px 0 rgba(255,255,255,0.06)',
      fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
    }}>
      {/* Logo on the far left */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, position: 'absolute', left: 24, top: 0, bottom: 0 }}>
        <Link href="/dashboard" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}>
          <img src="/images/Logo.png" alt="WC Logo" style={{ height: 32, objectFit: 'contain' }}
            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
          <span style={{
            fontFamily: fontLoaded ? "'Neuton', Georgia, serif" : 'Georgia, serif',
            fontWeight: 400, fontSize: 22, color: '#ffffff', letterSpacing: '-0.3px'
          }}>WeCollab</span>
        </Link>
      </div>

      {/* Centered navigation container aligned to left of container */}
      <div style={{
        width: "100%",
        maxWidth: 1100,
        margin: "0 auto",
        padding: "0 24px",
        display: "flex",
        alignItems: "center",
        height: "100%"
      }}>
        <nav style={{ display: 'flex', alignItems: 'center', gap: 8, height: '100%' }}>
          {navLinks.map(link => {
            const active = isActive(link.href);
            return (
              <Link key={link.href} href={link.href} style={{ textDecoration: "none" }}>
                <span style={{
                  padding: '6px 16px', borderRadius: 8,
                  background: active ? '#ffffff' : 'transparent',
                  color: active ? '#1a1a1a' : 'rgba(255,255,255,0.8)',
                  fontWeight: active ? 600 : 500, fontSize: 13,
                  fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  height: 34, transition: 'all 0.15s ease', whiteSpace: 'nowrap',
                  cursor: 'pointer'
                }}>
                  {link.label}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Right controls on the far right */}
      <div style={{ position: "absolute", right: 24, top: 0, bottom: 0, display: 'flex', alignItems: 'center', gap: 12 }}>
        {/* Notification Bell */}
        <div ref={notifRef} style={{ position: 'relative' }}>
          <button onClick={handleOpenNotif} style={{
            width: 36, height: 36, borderRadius: '50%',
            background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)',
            color: '#ffffff', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 16, position: 'relative', transition: 'background 0.15s'
          }}
            onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.18)')}
            onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.1)')}
          >
            🔔
            {unreadCount > 0 && (
              <span style={{
                position: 'absolute', top: -2, right: -2,
                background: '#ea4335', color: '#fff', fontSize: 10, fontWeight: 700,
                width: 18, height: 18, borderRadius: '50%',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                border: '2px solid #1a1a1a'
              }}>
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div style={{
              position: 'absolute', top: 'calc(100% + 10px)', right: 0,
              background: '#ffffff', border: '1px solid #e8eaed',
              borderRadius: 12, width: 340,
              boxShadow: '0 8px 32px rgba(0,0,0,0.16)',
              overflow: 'hidden', zIndex: 300
            }}>
              <div style={{
                padding: '14px 16px', borderBottom: '1px solid #f1f3f4',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between'
              }}>
                <span style={{ fontWeight: 700, fontSize: 14, color: '#202124' }}>Notifikasi</span>
                <span style={{ fontSize: 11, color: '#80868b' }}>
                  {notifications.length > 0 ? `${notifications.length} item` : 'Kosong'}
                </span>
              </div>
              <div style={{ maxHeight: 360, overflowY: 'auto' }}>
                {notifications.length === 0 ? (
                  <div style={{ padding: 32, textAlign: 'center', color: '#80868b', fontSize: 13 }}>
                    <div style={{ fontSize: 28, marginBottom: 8 }}>🔔</div>
                    Belum ada notifikasi
                  </div>
                ) : (
                  notifications.map((n, i) => (
                    <div key={String(n.id ?? i)}
                      style={{
                        padding: '12px 16px',
                        borderBottom: i < notifications.length - 1 ? '1px solid #f1f3f4' : 'none',
                        cursor: 'pointer', transition: 'background 0.12s'
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = '#f8f9fa')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    >
                      {/* safeMessage() pastikan hanya string yang dirender */}
                      <div style={{ fontSize: 13, color: '#202124', lineHeight: 1.5, marginBottom: 4 }}>
                        {safeMessage(n)}
                      </div>
                      
                      {n.type === 'invite' && (
                        <div style={{ display: 'flex', gap: 8, marginTop: 8, marginBottom: 8 }}>
                          <button onClick={(e) => { e.stopPropagation(); handleRespondInvite(n.projectId as string, n.id as string, 'accept'); }} style={{ flex: 1, background: '#1967d2', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 0', fontSize: 12, fontWeight: 500, cursor: 'pointer', fontFamily: 'inherit' }}>Terima</button>
                          <button onClick={(e) => { e.stopPropagation(); handleRespondInvite(n.projectId as string, n.id as string, 'reject'); }} style={{ flex: 1, background: '#fce8e6', color: '#a50e0e', border: 'none', borderRadius: 6, padding: '6px 0', fontSize: 12, fontWeight: 500, cursor: 'pointer', fontFamily: 'inherit' }}>Tolak</button>
                        </div>
                      )}

                      {n.type === 'join_request' && (
                        <div style={{ display: 'flex', gap: 8, marginTop: 8, marginBottom: 8 }}>
                          <button onClick={(e) => { e.stopPropagation(); setNotifOpen(false); router.push(`/projects/manage?id=${n.projectId}`); }} style={{ flex: 1, background: '#f1f3f4', color: '#1967d2', border: '1px solid #dadce0', borderRadius: 6, padding: '6px 0', fontSize: 12, fontWeight: 500, cursor: 'pointer', fontFamily: 'inherit' }}>Lihat Pendaftar</button>
                        </div>
                      )}

                      <div style={{ fontSize: 11, color: '#80868b' }}>
                        {timeAgo(getTimestamp(n))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Profile Avatar Dropdown */}
        <div ref={dropdownRef} style={{ position: 'relative' }}>
          <button onClick={() => setDropdownOpen(!dropdownOpen)} style={{
            width: 36, height: 36, borderRadius: '50%',
            background: '#ffffff', border: '2px solid rgba(255,255,255,0.3)',
            color: '#1967d2', fontSize: 13, fontWeight: 700,
            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
            transition: 'transform 0.15s'
          }}
            onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.05)')}
            onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
          >
            {userInitials}
          </button>

          {dropdownOpen && (
            <div style={{
              position: 'absolute', top: 'calc(100% + 10px)', right: 0,
              background: '#ffffff', border: '1px solid #e8eaed',
              borderRadius: 12, minWidth: 200,
              boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
              overflow: 'hidden', zIndex: 300
            }}>
              <div style={{ padding: '14px 16px', borderBottom: '1px solid #f1f3f4', background: '#fcfbfa' }}>
                <div style={{ fontWeight: 600, fontSize: 14, color: '#202124' }}>{user?.nama || '...'}</div>
                <div style={{ fontSize: 12, color: '#80868b', marginTop: 2 }}>{user?.email || ''}</div>
              </div>
              {[
                { label: '📊 Dashboard',    href: '/dashboard' },
                { label: '👤 Profil Saya',  href: '/profile' },
                { label: '📁 Project Saya', href: '/projects' },
              ].map(item => (
                <Link key={item.href} href={item.href}
                  onClick={() => setDropdownOpen(false)}
                  style={{
                    display: 'block', padding: '11px 16px', fontSize: 13,
                    fontWeight: 500, color: '#202124', textDecoration: 'none',
                    borderBottom: '1px solid #f1f3f4', transition: 'background 0.12s'
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = '#f8f9fa')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  {item.label}
                </Link>
              ))}
              <button onClick={handleLogout} style={{
                display: 'block', width: '100%', padding: '11px 16px',
                fontSize: 13, fontWeight: 600, color: '#c0392b',
                background: 'none', border: 'none', textAlign: 'left',
                cursor: 'pointer', fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
                transition: 'background 0.12s'
              }}
                onMouseEnter={(e) => (e.currentTarget.style.background = '#fff5f5')}
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
              >
                🚪 Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}