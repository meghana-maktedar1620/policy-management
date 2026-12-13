import { useState } from 'react';
import { Form, Formik } from 'formik';
import { uploadSchema } from '../schemas';
import { uploadPolicies } from '../api';
import { Alert, DataTable, FieldError } from './ui';

const STAT_COLUMNS = [
  { key: 'label', label: 'Result' },
  { key: 'value', label: 'Count' },
];

export function UploadForm() {
  const [progress, setProgress] = useState(0);

  return (
    <section className="card">
      <h2>Upload policies</h2>
      <p className="hint">CSV or Excel, up to 20MB. Parsing and database writes run on a worker thread.</p>
      <Formik
        initialValues={{ file: null }}
        validationSchema={uploadSchema}
        onSubmit={async (values, helpers) => {
          helpers.setStatus(null);
          setProgress(0);
          try {
            const data = await uploadPolicies(values.file, setProgress);
            helpers.setStatus({ ok: true, data });
          } catch (error) {
            helpers.setStatus({ ok: false, text: error.message });
          } finally {
            helpers.setSubmitting(false);
          }
        }}
      >
        {({ setFieldValue, setFieldTouched, errors, touched, isSubmitting, status }) => (
          <Form>
            <label>
              Spreadsheet
              <input
                name="file"
                type="file"
                accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                onChange={(event) => {
                  setFieldValue('file', event.currentTarget.files?.[0] || null);
                  setFieldTouched('file', true, false);
                }}
              />
            </label>
            <FieldError text={touched.file ? errors.file : ''} />
            {isSubmitting ? (
              <div className="loading">
                <progress max="100" value={progress} />
                <span>Uploading {progress}%</span>
              </div>
            ) : null}
            <button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Uploading…' : 'Upload'}
            </button>
            {status?.ok === false ? <Alert tone="error">{status.text}</Alert> : null}
            {status?.ok ? <UploadSummary data={status.data} /> : null}
          </Form>
        )}
      </Formik>
    </section>
  );
}

/**
 * @param {{ data: object }} props
 */
function UploadSummary({ data }) {
  const created = data.created || {};
  const rows = [
    ['Total rows', data.totalRows],
    ['Successfully imported', data.imported],
    ['Failed rows', data.failedRows],
    ['Duplicate rows skipped', data.duplicatesSkipped],
    ['Agents created', created.agents],
    ['Users created', created.users],
    ['Policies created', created.policies],
    ['Categories created', created.categories],
    ['Carriers created', created.carriers],
    ['Duration', `${(data.durationMs / 1000).toFixed(2)} s`],
  ].map(([label, value]) => ({ id: label, label, value: String(value ?? 0) }));

  return (
    <>
      <Alert tone="ok">Upload finished.</Alert>
      <DataTable columns={STAT_COLUMNS} rows={rows} empty="No upload result." />
      <DataTable
        columns={[
          { key: 'row', label: 'Row' },
          { key: 'reason', label: 'Reason' },
        ]}
        rows={(data.rejections || []).map((item) => ({ id: String(item.row), row: item.row, reason: item.reason }))}
        empty="No failed rows."
      />
    </>
  );
}
