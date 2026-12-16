'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Eye, Search } from 'lucide-react';
import { POSTER_CATEGORIES, REQUEST_STATUSES } from '@/lib/request-config';
import StatusBadge from '@/components/StatusBadge';
import styles from '../../studioPages.module.css';

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function AdminRequestsClient({
  initialStatus = '',
  schools = [],
  allDepartments = [],
}) {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });

  const [search, setSearch] = useState('');
  const [schoolId, setSchoolId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [categorySlug, setCategorySlug] = useState('');
  const [status, setStatus] = useState(initialStatus);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('submittedAt_desc');

  const departments = schoolId
    ? allDepartments.filter((d) => d.schoolId === schoolId)
    : [];

  const fetchRequests = useCallback(async () => {
    const qs = new URLSearchParams({
      scope: 'all',
      page: String(page),
      limit: '15',
      sortBy,
    });
    if (search.trim()) qs.set('search', search.trim());
    if (schoolId) qs.set('schoolId', schoolId);
    if (departmentId) qs.set('departmentId', departmentId);
    if (categorySlug) qs.set('categorySlug', categorySlug);
    if (status) qs.set('status', status);
    if (dateFrom) qs.set('dateFrom', dateFrom);
    if (dateTo) qs.set('dateTo', dateTo);

    const res = await fetch(`/api/requests?${qs.toString()}`);
    const data = await res.json();
    return { ok: res.ok, data };
  }, [page, sortBy, search, schoolId, departmentId, categorySlug, status, dateFrom, dateTo]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      fetchRequests()
        .then(({ ok, data }) => {
          if (!cancelled && ok) {
            setRequests(data.requests || []);
            setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, search ? 240 : 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [fetchRequests, search]);

  function resetFilters() {
    setSearch('');
    setSchoolId('');
    setDepartmentId('');
    setCategorySlug('');
    setStatus('');
    setDateFrom('');
    setDateTo('');
    setSortBy('submittedAt_desc');
    setPage(1);
  }

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Poster Request Queue</h1>
          <p className={styles.pageSubtitle}>
            Search, filter, assign designers, and deliver final posters across all college
            departments.
          </p>
        </div>
        <button type="button" onClick={resetFilters} className="rixa-btn rixa-btn-secondary rixa-btn-sm">
          Reset Filters
        </button>
      </div>

      <div className={styles.toolbar} style={{ display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ flex: '2 1 260px', position: 'relative' }}>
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
              placeholder="Search Request ID, requester name, or poster title..."
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
            />
          </div>

          <select
            className="rixa-select"
            style={{ flex: '1 1 180px' }}
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
          >
            <option value="">All Statuses</option>
            <option value="IN_PROGRESS_GROUP">In Progress (Active Queue)</option>
            {REQUEST_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>

          <select
            className="rixa-select"
            style={{ flex: '1 1 190px' }}
            value={categorySlug}
            onChange={(e) => {
              setPage(1);
              setCategorySlug(e.target.value);
            }}
          >
            <option value="">All Poster Categories</option>
            {POSTER_CATEGORIES.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            className="rixa-select"
            style={{ flex: '1 1 190px' }}
            value={sortBy}
            onChange={(e) => {
              setPage(1);
              setSortBy(e.target.value);
            }}
          >
            <option value="submittedAt_desc">Sort: Newest Submitted</option>
            <option value="submittedAt_asc">Sort: Oldest Submitted</option>
            <option value="eventDate_asc">Sort: Event Date (Soonest)</option>
            <option value="eventDate_desc">Sort: Event Date (Latest)</option>
          </select>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <select
            className="rixa-select"
            style={{ flex: '1 1 200px' }}
            value={schoolId}
            onChange={(e) => {
              setPage(1);
              setSchoolId(e.target.value);
              setDepartmentId('');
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
            style={{ flex: '1 1 200px' }}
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

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '1 1 220px' }}>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
              Submitted From:
            </span>
            <input
              type="date"
              className="rixa-input"
              value={dateFrom}
              onChange={(e) => {
                setPage(1);
                setDateFrom(e.target.value);
              }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '1 1 200px' }}>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
              To:
            </span>
            <input
              type="date"
              className="rixa-input"
              value={dateTo}
              onChange={(e) => {
                setPage(1);
                setDateTo(e.target.value);
              }}
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="rixa-skeleton" style={{ height: 280 }} />
      ) : requests.length === 0 ? (
        <div className={styles.emptyBox}>
          <p style={{ margin: 0, fontWeight: 600, color: 'var(--text-primary)' }}>
            No poster requests match the current filters.
          </p>
        </div>
      ) : (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Request ID</th>
                  <th>Requester Name</th>
                  <th>Department</th>
                  <th>Poster Category</th>
                  <th>Poster Title</th>
                  <th>Event Date</th>
                  <th>Submitted Date</th>
                  <th>Assigned Designer</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((req) => (
                  <tr key={req.id}>
                    <td>
                      <strong style={{ color: 'var(--rixa-navy)', fontSize: 13 }}>
                        {req.requestNumber}
                      </strong>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{req.requester?.name}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {req.requester?.role}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontSize: 13 }}>{req.department?.name}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {req.school?.name}
                      </div>
                    </td>
                    <td style={{ fontSize: 13 }}>{req.category}</td>
                    <td style={{ fontWeight: 600 }}>{req.posterTitle}</td>
                    <td style={{ fontSize: 13, whiteSpace: 'nowrap' }}>
                      {formatDate(req.eventDate)}
                    </td>
                    <td style={{ fontSize: 13, whiteSpace: 'nowrap' }}>
                      {formatDate(req.submittedAt)}
                    </td>
                    <td style={{ fontSize: 13 }}>
                      {req.assignedDesigner?.name || (
                        <span style={{ color: 'var(--text-muted)' }}>Unassigned</span>
                      )}
                    </td>
                    <td>
                      <StatusBadge status={req.status} />
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <Link
                        href={`/admin/requests/${req.id}`}
                        className="rixa-btn rixa-btn-primary rixa-btn-sm"
                      >
                        <Eye size={14} />
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={styles.pagination}>
            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total requests)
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
