import { useMemo, useState } from 'react';
import { aggregatePolicies } from '../api';
import { Alert, DataTable, formatDate } from './ui';

const PAGE_SIZE = 10;

const COLUMNS = [
  { key: 'user', label: 'User' },
  { key: 'email', label: 'Email' },
  { key: 'total', label: 'Total policies' },
  { key: 'policyNumber', label: 'Policy number' },
  { key: 'companyName', label: 'Carrier' },
  { key: 'categoryName', label: 'Category' },
  { key: 'start', label: 'Start date' },
  { key: 'end', label: 'End date' },
];

export function AggregateSection() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [rows, setRows] = useState(null);
  const [page, setPage] = useState(1);

  const flatRows = useMemo(() => flatten(rows || []), [rows]);
  const pageCount = Math.max(1, Math.ceil(flatRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * PAGE_SIZE;
  const visible = flatRows.slice(start, start + PAGE_SIZE);

  async function load() {
    setLoading(true);
    setError('');
    try {
      setRows(await aggregatePolicies());
      setPage(1);
    } catch (err) {
      setRows(null);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card">
      <h2>Policies by user</h2>
      <p className="hint">User, email, total policies, policy number, carrier, category, and dates.</p>
      <button type="button" className="section-action" onClick={load} disabled={loading}>
        {loading ? 'Loading…' : 'Load aggregation'}
      </button>
      {loading ? <p className="loading">Building the summary…</p> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}
      {rows && flatRows.length === 0 ? <p className="empty">No policies have been imported yet.</p> : null}
      {flatRows.length > 0 ? (
        <>
          <p className="hint">
            Showing {start + 1}–{Math.min(start + PAGE_SIZE, flatRows.length)} of {flatRows.length}
          </p>
          <DataTable columns={COLUMNS} rows={visible} empty="No policies on this page." />
          <div className="pager">
            <button type="button" className="ghost" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>
              Previous
            </button>
            <span>Page {currentPage} of {pageCount}</span>
            <button type="button" className="ghost" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>
              Next
            </button>
          </div>
        </>
      ) : null}
    </section>
  );
}

/**
 * @param {object[] | null} entries
 */
function flatten(entries) {
  return entries.flatMap((entry) => entry.policies.map((policy) => ({
    id: `${entry.user.id}-${policy.policyNumber}`,
    user: entry.user.firstName,
    email: entry.user.email,
    total: entry.policyCount,
    policyNumber: policy.policyNumber,
    companyName: policy.companyName,
    categoryName: policy.categoryName,
    start: formatDate(policy.policyStartDate),
    end: formatDate(policy.policyEndDate),
  })));
}
