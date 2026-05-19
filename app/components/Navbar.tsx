'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';

interface User {
  id: string;
  nama: string;
  avatar: string;
  jurusan: string;
}

interface Notification {
  id: string;
  type: 'new_applicant' | 'application_accepted' | 'application_rejected';
  message: string;
  project_id: string;
  project_judul: string;
  actor_nama: string;
  created_at: number;
}

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const notifRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((data) => { if (data.user) setUser(data.user); })
      .catch(() => {});
  }, [pathname]);

  // Poll notifikasi setiap 30 detik
  useEffect(() => {
    const fetchNotifs = () => {
      fetch('/api/notifications')
        .then((r) => r.json())
        .then((data) => {
          if (data.notifications) setNotifications(data.notifications);
          if (typeof data.unread_count === 'number') setUnreadCount(data.unread_count);
        })
        .catch(() => {});
    };
    fetchNotifs();
    const interval = setInterval(fetchNotifs, 30000);
    return () => clearInterval(interval);
  }, [pathname]);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Tutup dropdown saat klik di luar
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleOpenNotif = async () => {
    setNotifOpen((prev) => !prev);
    if (!notifOpen && unreadCount > 0) {
      setUnreadCount(0);
      await fetch('/api/notifications', { method: 'POST' }).catch(() => {});
    }
  };

  const handleNotifClick = (notif: Notification) => {
    setNotifOpen(false);
    if (notif.project_id) router.push(`/projects/${notif.project_id}`);
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'DELETE' });
    setUser(null);
    router.push('/');
    router.refresh();
  };

  const navLinks = [
    { href: '/dashboard', label: 'Dashboard' },
    { href: '/projects', label: 'Projects' },
    { href: '/match', label: 'Cari Rekan' },
  ];

  const notifIcon: Record<string, string> = {
    new_applicant: '📋',
    application_accepted: '🎉',
    application_rejected: '❌',
  };

  const timeAgo = (ts: number) => {
    const diff = Date.now() - ts;
    const m = Math.floor(diff / 60000);
    if (m < 1) return 'Baru saja';
    if (m < 60) return `${m} menit lalu`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h} jam lalu`;
    return `${Math.floor(h / 24)} hari lalu`;
  };

  return (
    <nav
      style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100,
        padding: '0 24px', height: '64px', display: 'flex', alignItems: 'center',
        justifyContent: 'space-between',
        background: scrolled ? 'rgba(13,13,26,0.95)' : 'rgba(13,13,26,0.8)',
        backdropFilter: 'blur(20px)',
        borderBottom: scrolled ? '1px solid rgba(255,255,255,0.08)' : '1px solid transparent',
        transition: 'all 0.3s ease',
      }}
    >
      {/* Logo */}
      <Link href={user ? '/dashboard' : '/'} style={{ textDecoration: 'none' }}>
        <span style={{
          fontSize: '18px', fontWeight: '800',
          background: 'linear-gradient(135deg, #6c63ff, #00d4ff)',
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
        }}>
          weCollab
        </span>
      </Link>

      {/* Nav links */}
      {user && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          {navLinks.map((link) => (
            <Link key={link.href} href={link.href} style={{ textDecoration: 'none' }}>
              <span style={{
                padding: '8px 14px', borderRadius: '10px', fontSize: '14px', fontWeight: '500',
                color: pathname === link.href ? 'var(--text-primary)' : 'var(--text-secondary)',
                background: pathname === link.href ? 'rgba(108,99,255,0.15)' : 'transparent',
                transition: 'all 0.2s ease',
              }}>
                {link.label}
              </span>
            </Link>
          ))}
        </div>
      )}

      {/* Right side */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        {user && (
          <>
            {/* Bell notification */}
            <div ref={notifRef} style={{ position: 'relative' }}>
              <button
                onClick={handleOpenNotif}
                style={{
                  position: 'relative', background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px',
                  width: '40px', height: '40px', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '18px', transition: 'all 0.2s',
                }}
              >
                🔔
                {unreadCount > 0 && (
                  <span style={{
                    position: 'absolute', top: '-4px', right: '-4px',
                    background: 'linear-gradient(135deg, #ff6b9d, #ff4757)',
                    color: 'white', fontSize: '10px', fontWeight: '700',
                    minWidth: '18px', height: '18px', borderRadius: '999px',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    border: '2px solid #0d0d1a', padding: '0 3px',
                  }}>
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {/* Notification dropdown */}
              {notifOpen && (
                <div style={{
                  position: 'absolute', top: '48px', right: 0,
                  width: '360px', maxHeight: '480px', overflowY: 'auto',
                  background: '#1a1a2e', border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '16px', boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
                  zIndex: 200,
                }}>
                  <div style={{
                    padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.08)',
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  }}>
                    <h3 style={{ fontSize: '15px', fontWeight: '700', margin: 0 }}>🔔 Notifikasi</h3>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      {notifications.length} notifikasi
                    </span>
                  </div>

                  {notifications.length === 0 ? (
                    <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
                      <div style={{ fontSize: '32px', marginBottom: '8px' }}>🔕</div>
                      <p style={{ fontSize: '14px' }}>Belum ada notifikasi</p>
                    </div>
                  ) : (
                    notifications.map((notif) => (
                      <div
                        key={notif.id}
                        onClick={() => handleNotifClick(notif)}
                        style={{
                          padding: '14px 20px', cursor: 'pointer',
                          borderBottom: '1px solid rgba(255,255,255,0.05)',
                          transition: 'background 0.15s',
                          display: 'flex', gap: '12px', alignItems: 'flex-start',
                        }}
                        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.04)'; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
                      >
                        <div style={{
                          width: '36px', height: '36px', borderRadius: '10px', flexShrink: 0,
                          background: notif.type === 'application_accepted'
                            ? 'rgba(0,229,160,0.15)'
                            : notif.type === 'application_rejected'
                            ? 'rgba(255,107,157,0.15)'
                            : 'rgba(108,99,255,0.15)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px',
                        }}>
                          {notifIcon[notif.type] || '📬'}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{
                            fontSize: '13px', color: 'var(--text-primary)', lineHeight: '1.4',
                            marginBottom: '4px', margin: '0 0 4px',
                          }}>
                            {notif.message}
                          </p>
                          <p style={{ fontSize: '11px', color: 'var(--text-muted)', margin: 0 }}>
                            {timeAgo(notif.created_at)}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Avatar + menu */}
            <div ref={menuRef} style={{ position: 'relative' }}>
              <button
                onClick={() => setMenuOpen((prev) => !prev)}
                style={{
                  background: 'none', border: '2px solid rgba(108,99,255,0.3)',
                  borderRadius: '12px', cursor: 'pointer', padding: '2px',
                }}
              >
                <img
                  src={user.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.id}`}
                  alt={user.nama}
                  style={{ width: '36px', height: '36px', borderRadius: '9px', display: 'block' }}
                />
              </button>

              {menuOpen && (
                <div style={{
                  position: 'absolute', top: '48px', right: 0, width: '200px',
                  background: '#1a1a2e', border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '14px', boxShadow: '0 10px 40px rgba(0,0,0,0.4)',
                  overflow: 'hidden', zIndex: 200,
                }}>
                  <div style={{ padding: '14px 16px', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                    <p style={{ fontSize: '13px', fontWeight: '700', marginBottom: '2px' }}>{user.nama}</p>
                    <p style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{user.jurusan}</p>
                  </div>
                  {[
                    { href: '/profile', label: '👤 Profil Saya' },
                    { href: '/dashboard', label: '🏠 Dashboard' },
                  ].map((item) => (
                    <Link key={item.href} href={item.href} style={{ textDecoration: 'none' }} onClick={() => setMenuOpen(false)}>
                      <div style={{
                        padding: '11px 16px', fontSize: '13px', color: 'var(--text-secondary)',
                        cursor: 'pointer', transition: 'background 0.15s',
                      }}
                        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.05)'; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
                      >
                        {item.label}
                      </div>
                    </Link>
                  ))}
                  <button
                    onClick={handleLogout}
                    style={{
                      width: '100%', padding: '11px 16px', background: 'none', border: 'none',
                      borderTop: '1px solid rgba(255,255,255,0.06)', cursor: 'pointer',
                      fontSize: '13px', color: '#ff6b9d', textAlign: 'left', transition: 'background 0.15s',
                    }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = 'rgba(255,107,157,0.08)'; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
                  >
                    🚪 Keluar
                  </button>
                </div>
              )}
            </div>
          </>
        )}

        {!user && (
          <Link href="/login" style={{ textDecoration: 'none' }}>
            <button className="btn-primary" style={{ padding: '8px 20px', fontSize: '13px' }}>Masuk</button>
          </Link>
        )}
      </div>
    </nav>
  );
}