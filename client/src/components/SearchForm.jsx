import { Form, Formik } from 'formik';
import { searchSchema } from '../schemas';
import { searchPolicies } from '../api';
import { TextField } from './TextField';
import { Alert, DataTable, formatDate } from './ui';

const USER_COLUMNS = [
  { key: 'label', label: 'Field' },
  { key: 'value', label: 'Value' },
];

const POLICY_COLUMNS = [
  { key: 'policyNumber', label: 'Policy number' },
  { key: 'companyName', label: 'Carrier' },
  { key: 'categoryName', label: 'Category' },
  { key: 'start', label: 'Start date' },
  { key: 'end', label: 'End date' },
  { key: 'agentName', label: 'Agent' },
  { key: 'accountName', label: 'Account' },
];

export function SearchForm() {
  return (
    <section className="card">
      <h2>Search by username</h2>
      <p className="hint">Enter a username. Every matching user is listed.</p>
      <Formik
        initialValues={{ username: '' }}
        validationSchema={searchSchema}
        onSubmit={async (values, helpers) => {
          helpers.setStatus(null);
          try {
            const data = await searchPolicies(values.username.trim());
            helpers.setStatus({ ok: true, data });
          } catch (error) {
            helpers.setStatus({ ok: false, text: error.message });
          } finally {
            helpers.setSubmitting(false);
          }
        }}
      >
        {({ isSubmitting, status }) => (
          <Form>
            <TextField name="username" label="Username" />
            <button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Searching…' : 'Search'}
            </button>
            {isSubmitting ? <p className="loading">Loading results…</p> : null}
            {status?.ok === false ? <Alert tone="error">{status.text}</Alert> : null}
            {status?.ok ? <SearchResults data={status.data} /> : null}
          </Form>
        )}
      </Formik>
    </section>
  );
}

/**
 * @param {{ data: { matchCount: number, results: object[] } }} props
 */
function SearchResults({ data }) {
  if (!data.results || data.results.length === 0) {
    return <p className="empty">No users matched that name.</p>;
  }

  return (
    <div className="stack">
      <Alert tone="ok">{data.matchCount} user{data.matchCount === 1 ? '' : 's'} matched.</Alert>
      {data.results.map((entry) => (
        <article key={entry.user.id} className="result">
          <h3>{entry.user.firstName}</h3>
          <DataTable columns={USER_COLUMNS} rows={userRows(entry.user)} empty="No user details." />
          <h4>Policies ({entry.policyCount})</h4>
          <DataTable
            columns={POLICY_COLUMNS}
            rows={entry.policies.map((policy) => ({
              id: policy.policyNumber,
              policyNumber: policy.policyNumber,
              companyName: policy.companyName,
              categoryName: policy.categoryName,
              start: formatDate(policy.policyStartDate),
              end: formatDate(policy.policyEndDate),
              agentName: policy.agentName,
              accountName: policy.accountName,
            }))}
            empty="This user has no policies."
          />
        </article>
      ))}
    </div>
  );
}

/**
 * @param {object} user
 */
function userRows(user) {
  return [
    ['Name', user.firstName],
    ['Email', user.email],
    ['Phone', user.phone],
    ['DOB', formatDate(user.dob)],
    ['Address', user.address],
    ['State', user.state],
    ['Gender', user.gender],
    ['User type', user.userType],
  ].map(([label, value]) => ({ id: label, label, value: value || '—' }));
}
