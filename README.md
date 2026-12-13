# Policy Management API

Node.js API and a small React client for the policy spreadsheet assessment. A workbook is split into separate MongoDB collections. Policies can be searched by username and aggregated per user. A message can be scheduled for a later local date and time.

## Architecture

```text
React (Formik + Yup) → Express routes → controllers → services → Mongoose
                                      ↘ worker thread for spreadsheet import
```

Routes validate the request and call a controller. Controllers only send the JSON response. Services hold the business rules. Models are schemas. The upload worker is the only place that parses a file and writes the six policy collections.

## Folder structure

```text
src/
├── config/         constants and Mongo connection
├── models/         Agent, User, Account, LOB, Carrier, Policy, Message
├── routes/
├── controllers/
├── services/
├── workers/        spreadsheet parse, validation, bulk upserts
├── validations/
├── middleware/     upload and error handler
├── scheduler/      timers for pending messages
├── monitoring/     CPU sample and process exit
├── utils/
├── app.js
└── server.js
client/             upload, search, aggregation, and schedule screens
```

## Setup

Requires Node.js 18 or newer and MongoDB listening on port 27017.

```bash
npm install
cp .env.example .env
npm start
```

In another terminal:

```bash
cd client
npm install
npm run dev
```

The client proxies `/api` to `http://127.0.0.1:3000`. Run the API under Nodemon or PM2 if you want it to come back after a CPU exit.

## Environment variables

| Variable | Purpose |
|---|---|
| `PORT` | HTTP port. Default `3000`. |
| `MONGO_URI` | MongoDB connection string. |
| `CPU_THRESHOLD` | Exit when process CPU stays at or above this percent. Default `70`. |
| `CPU_INTERVAL` | Sample interval in milliseconds. Default `2000`. |
| `UPLOAD_MAX_FILE_SIZE_MB` | Upload limit. Default `20`. |

## API

Success: `{ "success": true, "message": "", "data": {} }`.

Failure: `{ "success": false, "message": "" }`. Validation adds an `errors` array. Stack traces are not returned.

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/policies/upload` | Multipart field `file` (`.csv`, `.xlsx`, `.xls`) |
| `GET` | `/api/policies/search?username=` | Policies for that username |
| `GET` | `/api/policies/aggregate` | Policy count and list per user |
| `POST` | `/api/messages` | `{ message, day, time }` |
| `GET` | `/api/messages` | Pending and executed messages |

Required spreadsheet columns: `agent`, `firstname`, `email`, `account_name`, `category_name`, `company_name`, `policy_number`, `policy_start_date`, `policy_end_date`. Header matching ignores case, spaces, and underscores.

The upload response includes total rows, imported rows, failed rows, duplicate rows skipped, how many agents, users, policies, categories, and carriers were created, and `durationMs`.

## Worker thread

The main thread receives the file, stores it, starts `src/workers/upload.worker.js`, and returns the worker's message. Parsing, row validation, duplicate detection, and `bulkWrite` upserts happen in the worker. A worker thread has its own Mongo connection.

## CPU monitoring

Every `CPU_INTERVAL` milliseconds the process measures its share of the machine. After two samples at or above `CPU_THRESHOLD`, it logs `CPU threshold exceeded`, closes the HTTP server, and calls `process.exit(1)`. It does not start a replacement process. Nodemon or PM2 should start it again. The first 5 seconds of uptime are ignored.

## Scheduler

One `messages` document holds the text, day, time, `executeAt`, and status. The POST inserts it as `pending`. At `executeAt` the same document is marked `completed`. Pending rows are armed again when the process starts. `day` from the date picker is `YYYY-MM-DD`. `time` is `HH:mm` in the server's local timezone. A past calendar time is rejected.

## Assumptions

- Search is by username, as the assessment asks. The workbook column for that value is `firstname`, so the username stored for each user is that name. Email stays the unique key used when importing. If more than one user has the same username, every match is returned.
- Re-uploading a file updates existing records. `created` counts only new documents. Repeated policy numbers inside one file count as duplicates skipped.
- Account and agent are stored on the policy so those collections stay linked to a row.

## Future improvements

- Search by email as an optional second parameter.
- Page the aggregation when the workbook is large.
- Move scheduled delivery to a queue if more than one API instance is running.
