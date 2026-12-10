'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react';
import PosterCard from '@/components/PosterCard';
import styles from '../studioPages.module.css';

export default function PostersPage() {
  const router = useRouter();
  const [posters, setPosters] = useState([]);
  const [schools, setSchools] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState('');
  const [schoolId, setSchoolId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const fetchPosters = useCallback(async () => {
    const qs = new URLSearchParams({ page: String(page), limit: '12' });
    if (search.trim()) qs.set('search', search.trim());
    if (schoolId) qs.set('schoolId', schoolId);
    if (departmentId) qs.set('departmentId', departmentId);
    if (status) qs.set('status', status);

    const res = await fetch(`/api/posters?${qs.toString()}`);
    const data = await res.json();
    return { ok: res.ok, data };
  }, [page, search, schoolId, departmentId, status]);

  useEffect(() => {
    fetch('/api/schools')
      .then((r) => r.json())
      .then((d) => setSchools(d.schools || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!schoolId) return;
    let cancelled = false;
    fetch(`/api/departments?schoolId=${schoolId}`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) setDepartments(d.departments || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [schoolId]);

  useEffect(() => {
    let cancelled = false;
    fetchPosters()
      .then(({ ok, data }) => {
        if (!cancelled && ok) {
          setPosters(data.posters || []);
          setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchPosters]);

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>My Posters</h1>
          <p className={styles.pageSubtitle}>
            Manage drafts, saved institutional posters, duplicates, and version history.
          </p>
        </div>
        <Link href="/create" className="rixa-btn rixa-btn-creative">
          <Plus size={16} />
          New Poster
        </Link>
      </div>

      <div className={styles.toolbar}>
        <div style={{ flex: '1 1 240px', position: 'relative' }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: 12,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
            }}
          />
          <input
            type="search"
            className="rixa-input"
            style={{ paddingLeft: 36 }}
            placeholder="Search poster title..."
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
          />
        </div>

        <select
          className="rixa-select"
          style={{ width: 220 }}
          value={schoolId}
          onChange={(e) => {
            setPage(1);
            setDepartmentId('');
            if (!e.target.value) setDepartments([]);
            setSchoolId(e.target.value);
          }}
        >
          <option value="">All Schools</option>
          {schools.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <select
          className="rixa-select"
          style={{ width: 210 }}
          value={departmentId}
          disabled={!schoolId}
          onChange={(e) => {
            setPage(1);
            setDepartmentId(e.target.value);
          }}
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>

        <select
          className="rixa-select"
          style={{ width: 150 }}
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value);
          }}
        >
          <option value="">All Statuses</option>
          <option value="DRAFT">Drafts</option>
          <option value="SAVED">Saved</option>
        </select>
      </div>

      {loading ? (
        <div className={styles.emptyBox}>Loading posters...</div>
      ) : posters.length === 0 ? (
        <div className={styles.emptyBox}>
          <p style={{ margin: '0 0 12px 0', fontWeight: 600, color: 'var(--text-primary)' }}>
            No matching posters found
          </p>
          <Link href="/create" className="rixa-btn rixa-btn-primary">
            Create New Poster
          </Link>
        </div>
      ) : (
        <>
          <div className={styles.grid4}>
            {posters.map((poster) => (
              <PosterCard
                key={poster.id}
                poster={poster}
                onDuplicated={(copy) => router.push(`/editor/${copy.id}`)}
                onDeleted={(deletedId) =>
                  setPosters((prev) => prev.filter((p) => p.id !== deletedId))
                }
              />
            ))}
          </div>

          <div className={styles.pagination}>
            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft size={15} />
                Previous
              </button>
              <button
                type="button"
                className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
