'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { signOut } from 'next-auth/react';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  FilePlus2,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Settings,
  UserCircle,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import RixaLogo from '@/components/RixaLogo';
import styles from './StudioShell.module.css';

const REQUESTER_NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/requests/new', label: 'New Poster Request', icon: FilePlus2 },
  { href: '/requests', label: 'My Requests', icon: ClipboardList },
  { href: '/requests/completed', label: 'Completed Posters', icon: CheckCircle2 },
  { href: '/profile', label: 'Profile', icon: UserCircle },
];

const ADMIN_NAV = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/requests', label: 'All Requests', icon: ClipboardList },
  { href: '/admin/requests?status=SUBMITTED', label: 'New Requests', icon: Inbox },
  { href: '/admin/requests?status=IN_PROGRESS_GROUP', label: 'In Progress', icon: Clock },
  { href: '/admin/requests?status=REVISION_REQUESTED', label: 'Revision Requests', icon: RefreshCw },
  { href: '/admin/requests?status=COMPLETED', label: 'Completed Requests', icon: CheckCircle2 },
  { href: '/admin/users', label: 'User Management', icon: UserCog },
  { href: '/admin/team', label: 'Team Management', icon: Users },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
];

const ROLE_LABELS = {
  STAFF: 'Staff',
  HOD: 'HOD',
  DEAN: 'Dean',
  ADMIN: 'RIXA Admin',
};

function NavItems({ items, onNavigate }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentStatus = searchParams?.get('status') || '';

  return (
    <div className={styles.navList}>
      {items.map((item) => {
        const Icon = item.icon;
        const [itemPath, itemQuery] = item.href.split('?');
        const itemStatus = itemQuery ? new URLSearchParams(itemQuery).get('status') || '' : '';

        let active = false;
        if (itemQuery) {
          active = pathname === itemPath && currentStatus === itemStatus;
        } else if (itemPath === '/requests') {
          active =
            pathname === '/requests' ||
            (pathname?.startsWith('/requests/') &&
              pathname !== '/requests/new' &&
              pathname !== '/requests/completed');
        } else if (itemPath === '/admin/requests') {
          active =
            (pathname === '/admin/requests' && !currentStatus) ||
            pathname?.startsWith('/admin/requests/');
        } else {
          active = pathname === itemPath || (itemPath !== '/dashboard' && itemPath !== '/admin' && pathname?.startsWith(itemPath));
        }

        return (
          <Link
            key={item.href}
            href={item.href}
            className={`${styles.navLink} ${active ? styles.navLinkActive : ''}`}
            onClick={onNavigate}
          >
            {active && <span className={styles.activePill} />}
            <Icon size={18} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </div>
  );
}

export default function StudioShell({ user, children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isAdmin = user?.role === 'ADMIN';

  return (
    <div className={styles.shell}>
      {mobileOpen && (
        <div className={styles.overlay} onClick={() => setMobileOpen(false)} aria-hidden="true" />
      )}

      <aside className={`${styles.sidebar} ${mobileOpen ? styles.sidebarOpen : ''}`}>
        <div className={styles.sidebarHeader}>
          <Link href={isAdmin ? '/admin' : '/dashboard'} onClick={() => setMobileOpen(false)}>
            <RixaLogo size={32} dark subtitle="Poster Request Portal" />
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
          {isAdmin ? (
            <>
              <div>
                <div className={styles.navGroupLabel}>RIXA Design Desk</div>
                <Suspense fallback={null}>
                  <NavItems items={ADMIN_NAV} onNavigate={() => setMobileOpen(false)} />
                </Suspense>
              </div>
              <div>
                <div className={styles.navGroupLabel}>Requester View</div>
                <Suspense fallback={null}>
                  <NavItems items={REQUESTER_NAV} onNavigate={() => setMobileOpen(false)} />
                </Suspense>
              </div>
            </>
          ) : (
            <div>
              <div className={styles.navGroupLabel}>Poster Portal</div>
              <Suspense fallback={null}>
                <NavItems items={REQUESTER_NAV} onNavigate={() => setMobileOpen(false)} />
              </Suspense>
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
                : 'RIXA Posters • Institutional Design Request Desk'}
            </span>
          </div>

          <div className={styles.topbarRight}>
            <span className="rixa-badge rixa-badge-blue">
              {ROLE_LABELS[user?.role] || user?.role}
            </span>
            <Link href="/requests/new" className="rixa-btn rixa-btn-primary rixa-btn-sm">
              <Plus size={16} />
              Create New Poster Request
            </Link>
          </div>
        </header>

        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
