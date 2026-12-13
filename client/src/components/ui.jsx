/**
 * @param {unknown} value
 */
export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString();
}

/**
 * @param {unknown} value
 */
export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString();
}

/**
 * @param {{ text?: string }} props
 */
export function FieldError({ text }) {
  if (!text) return null;
  return <small className="field-error">{text}</small>;
}

/**
 * @param {{ tone: 'ok' | 'error', children: import('react').ReactNode }} props
 */
export function Alert({ tone, children }) {
  if (!children) return null;
  return <p className={`alert ${tone}`} role="status">{children}</p>;
}

/**
 * @param {unknown} value
 */
function displayCell(value) {
  if (value === undefined || value === null || value === '') return '—';
  return value;
}

/**
 * @param {{ columns: { key: string, label: string }[], rows: object[], empty: string }} props
 */
export function DataTable({ columns, rows, empty }) {
  if (!rows || rows.length === 0) {
    return <p className="empty">{empty}</p>;
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {columns.map((column) => <th key={column.key}>{column.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              {columns.map((column) => <td key={column.key}>{displayCell(row[column.key])}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
