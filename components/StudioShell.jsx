'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { motion } from 'framer-motion';
import {
  LayoutDashboard,
  Sparkles,
  FileImage,
  LayoutTemplate,
  FolderOpen,
  Settings,
  Building2,
  GitBranch,
  Tags,
  Palette,
  Users,
  Sliders,
  LogOut,
  Menu,
  X,
  Plus,
} from 'lucide-react';
import RixaLogo from '@/components/RixaLogo';
import styles from './StudioShell.module.css';

const USER_NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/create', label: 'Create Poster', icon: Sparkles },
  { href: '/posters', label: 'My Posters', icon: FileImage },
  { href: '/templates', label: 'Templates', icon: LayoutTemplate },
  { href: '/assets', label: 'My Assets', icon: FolderOpen },
  { href: '/settings', label: 'Settings', icon: Settings },
];

const ADMIN_NAV = [
  { href: '/admin/schools', label: 'Institution Management', icon: Building2 },
  { href: '/admin/departments', label: 'Department Management', icon: GitBranch },
  { href: '/admin/purposes', label: 'Poster Categories', icon: Tags },
  { href: '/admin/branding', label: 'Branding & Templates', icon: Palette },
  { href: '/admin/users', label: 'User Management', icon: Users },
  { href: '/admin/system', label: 'System Configuration', icon: Sliders },
];

const ROLE_LABELS = {
  STAFF: 'Staff',
  HOD: 'HOD',
  DEAN: 'Dean',
  ADMIN: 'Admin (RIXA)',
};

export default function StudioShell({ user, children }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isEditorRoute = pathname?.startsWith('/editor/');

  return (
    <div className={styles.shell}>
      {mobileOpen && (
        <div className={styles.overlay} onClick={() => setMobileOpen(false)} aria-hidden="true" />
      )}

      <aside className={`${styles.sidebar} ${mobileOpen ? styles.sidebarOpen : ''}`}>
        <div className={styles.sidebarHeader}>
          <Link href="/dashboard" onClick={() => setMobileOpen(false)}>
            <RixaLogo size={32} dark subtitle="AI Poster Platform" />
          </Link>
          {mobileOpen && (
            <button
              type="button"
              className={styles.mobileMenuBtn}
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <nav className={styles.navScroll} aria-label="Primary Navigation">
          <div>
            <div className={styles.navGroupLabel}>Workspace</div>
            <div className={styles.navList}>
              {USER_NAV.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href ||
                  (item.href !== '/dashboard' && pathname?.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`${styles.navLink} ${active ? styles.navLinkActive : ''}`}
                    onClick={() => setMobileOpen(false)}
                  >
                    {active && (
                      <motion.span
                        layoutId="activeNavPill"
                        className={styles.activePill}
                        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      />
                    )}
                    <Icon size={18} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          {user?.role === 'ADMIN' && (
            <div>
              <div className={styles.navGroupLabel}>RIXA Administration</div>
              <div className={styles.navList}>
                {ADMIN_NAV.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href || pathname?.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`${styles.navLink} ${active ? styles.navLinkActive : ''}`}
                      onClick={() => setMobileOpen(false)}
                    >
                      {active && (
                        <motion.span
                          layoutId="activeNavPill"
                          className={styles.activePill}
                          transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                        />
                      )}
                      <Icon size={18} />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </nav>

        <div className={styles.sidebarFooter}>
          <div className={styles.userMeta}>
            <div className={styles.userName}>{user?.name || 'User'}</div>
            <div className={styles.userRole}>{ROLE_LABELS[user?.role] || user?.role}</div>
          </div>
          <button
            type="button"
            className={styles.logoutBtn}
            onClick={() => signOut({ callbackUrl: '/login' })}
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      <div className={styles.mainWrap}>
        {!isEditorRoute && (
          <header className={styles.topbar}>
            <div className={styles.topbarLeft}>
              <button
                type="button"
                className={styles.mobileMenuBtn}
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation"
              >
                <Menu size={18} />
              </button>
              <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 600 }}>
                {user?.school?.name
                  ? `${user.school.name}${user?.department?.name ? ` • ${user.department.name}` : ''}`
                  : 'Rixa Posters • Institutional Creative Ecosystem'}
              </span>
            </div>

            <div className={styles.topbarRight}>
              <span className="rixa-badge rixa-badge-blue">
                {ROLE_LABELS[user?.role] || user?.role}
              </span>
              <Link href="/create" className="rixa-btn rixa-btn-creative rixa-btn-sm">
                <Plus size={16} />
                Create Poster
              </Link>
            </div>
          </header>
        )}

        <main className={isEditorRoute ? '' : styles.content}>
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}
