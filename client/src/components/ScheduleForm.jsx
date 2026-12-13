import { useEffect, useState } from 'react';
import { Form, Formik } from 'formik';
import { scheduleSchema } from '../schemas';
import { fetchMessages, scheduleMessage } from '../api';
import { TextField } from './TextField';
import { Alert, DataTable, formatDateTime } from './ui';

const COLUMNS = [
  { key: 'message', label: 'Message' },
  { key: 'day', label: 'Day' },
  { key: 'time', label: 'Time' },
  { key: 'when', label: 'Runs at' },
];

export function ScheduleForm() {
  const [lists, setLists] = useState({ pending: [], executed: [] });
  const [listError, setListError] = useState('');

  async function refresh() {
    try {
      setLists(await fetchMessages());
      setListError('');
    } catch (error) {
      setListError(error.message);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  useEffect(() => {
    if (lists.pending.length === 0) return undefined;

    const timer = setInterval(() => {
      refresh();
    }, 3000);

    return () => clearInterval(timer);
  }, [lists.pending.length]);

  return (
    <section className="card">
      <h2>Schedule a message</h2>
      <p className="hint">The message is stored as pending and marked complete at the chosen local date and time.</p>
      <Formik
        initialValues={{ message: '', day: '', time: '' }}
        validationSchema={scheduleSchema}
        onSubmit={async (values, helpers) => {
          helpers.setStatus(null);
          try {
            const data = await scheduleMessage({
              message: values.message.trim(),
              day: values.day,
              time: values.time,
            });
            helpers.setStatus({ ok: true, text: `Scheduled for ${formatDateTime(data.executeAt)}.` });
            helpers.resetForm();
            await refresh();
          } catch (error) {
            helpers.setStatus({ ok: false, text: error.message });
          } finally {
            helpers.setSubmitting(false);
          }
        }}
      >
        {({ isSubmitting, status }) => (
          <Form>
            <TextField name="message" label="Message" as="textarea" />
            <div className="split">
              <TextField name="day" label="Date" type="date" />
              <TextField name="time" label="Time" type="time" />
            </div>
            <button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Scheduling…' : 'Schedule'}
            </button>
            {isSubmitting ? <p className="loading">Saving the schedule…</p> : null}
            {status ? <Alert tone={status.ok ? 'ok' : 'error'}>{status.text}</Alert> : null}
          </Form>
        )}
      </Formik>
      {listError ? <Alert tone="error">{listError}</Alert> : null}
      <h3>Pending</h3>
      <DataTable columns={COLUMNS} rows={toRows(lists.pending)} empty="No pending messages." />
      <h3>Executed</h3>
      <DataTable columns={COLUMNS} rows={toRows(lists.executed)} empty="No executed messages." />
    </section>
  );
}

/**
 * @param {object[]} messages
 */
function toRows(messages) {
  return messages.map((item) => ({
    id: item._id,
    message: item.message,
    day: item.day,
    time: item.time,
    when: formatDateTime(item.executedAt || item.executeAt),
  }));
}
