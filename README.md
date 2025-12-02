## Airtable OAuth Form Builder

Minimal full-stack demo that lets users log in with Airtable, build forms from Airtable fields with conditional logic, submit responses that are written to both Airtable and MongoDB, list responses, and keep them in sync via Airtable webhooks.

### Tech stack

- **Backend**: Node.js, Express, MongoDB (Mongoose)
- **Frontend**: React + Vite + React Router

### High-level features

- **Login with Airtable OAuth**
- **Form builder** using Airtable bases/tables/fields
- **Conditional question visibility** based on previous answers
- **Form viewer** that evaluates conditional rules in real time
- **Response saving** to Airtable and MongoDB
- **Responses listing** from MongoDB only
- **Webhook endpoint** to mark DB responses as updated/deleted when Airtable changes

---

### 1. Setup

#### Prerequisites

- Node.js 18+
- MongoDB instance (local or hosted)
- Airtable account and OAuth integration

#### Clone & install

```bash
git clone <your-repo-url>
cd airtable-form-sync-monorepo

# root dev dependencies (concurrently)
npm install

# backend
cd backend
npm install

# frontend
cd ../frontend
npm install
```

> You can also run `npm install` once at the **root** if you keep workspaces enabled; then install inside `backend/` and `frontend/` only if needed.

---

### 2. Environment variables

Create a `.env` file in `backend/` using this template:

```bash
PORT=4000
MONGODB_URI=mongodb://127.0.0.1:27017/airtable_forms
FRONTEND_URL=http://localhost:5173

JWT_SECRET=replace-with-strong-secret

AIRTABLE_CLIENT_ID=your-airtable-client-id
AIRTABLE_CLIENT_SECRET=your-airtable-client-secret
AIRTABLE_REDIRECT_URI=http://localhost:4000/auth/airtable/callback
AIRTABLE_SCOPES=data.records:read data.records:write schema.bases:read
```

You can also add a `frontend/.env` file (optional) to point to a deployed backend:

```bash
VITE_BACKEND_URL=http://localhost:4000
```

---

### 3. Airtable OAuth setup

1. Go to Airtable Developer Hub and create a new **OAuth integration**.
2. Set the **redirect URI** to:
   - `http://localhost:4000/auth/airtable/callback` for local dev
   - Your deployed backend URL + `/auth/airtable/callback` in production.
3. Copy the **Client ID** and **Client Secret** into the backend `.env` (`AIRTABLE_CLIENT_ID`, `AIRTABLE_CLIENT_SECRET`).
4. Set scopes to at least:
   - `data.records:read`
   - `data.records:write`
   - `schema.bases:read`

#### OAuth flow

- Frontend calls `getAuthUrl()` and redirects the browser to `/auth/airtable`.
- Backend (`/auth/airtable`) redirects to Airtable’s authorize URL.
- Airtable redirects back to `/auth/airtable/callback` with a `code`.
- Backend exchanges the code for access + refresh tokens, calls Airtable `/meta/whoami` to get the user profile, stores it in `User`, and issues a JWT, saved in an httpOnly cookie `auth_token`.
- Frontend then calls authenticated endpoints using `credentials: 'include'`.

---

### 4. Data model overview

#### User (`backend/src/models/User.js`)

- `airtableUserId` – Airtable user id (unique)
- `email`, `name`
- `accessToken`, `refreshToken`, `tokenExpiresAt`
- `lastLoginAt`

#### Form (`backend/src/models/Form.js`)

- `owner` – ref to `User`
- `name`
- `airtableBaseId`
- `airtableTableId`
- `questions: Question[]`

`Question`:

- `questionKey` – internal key used in answers
- `airtableFieldId` – Airtable field id
- `label` – shown to the end user
- `type` – `"shortText" | "longText" | "singleSelect" | "multiSelect" | "attachment"`
- `required` – boolean
- `options` – array of option strings (for selects)
- `conditionalRules: ConditionalRules | null`

`ConditionalRules`:

- `logic: "AND" | "OR"`
- `conditions: Condition[]`

`Condition`:

- `questionKey`
- `operator: "equals" | "notEquals" | "contains"`
- `value: any`

#### Response (`backend/src/models/Response.js`)

- `formId` – ref to `Form`
- `airtableRecordId`
- `answers` – raw JSON `{ [questionKey]: value }`
- `status` – `"active" | "updated" | "deletedInAirtable"`
- timestamps: `createdAt`, `updatedAt`

---

### 5. Conditional logic

The core function (pure and reusable) is implemented both in backend and frontend:

- Backend: `backend/src/utils/conditionalLogic.js`
- Frontend: `frontend/src/utils/conditionalLogic.js`

Signature:

```ts
function shouldShowQuestion(
  rules: ConditionalRules | null,
  answersSoFar: Record<string, any>
): boolean;
```

Rules:

- If `rules === null`, always returns `true`.
- Evaluates each condition (`equals`, `notEquals`, `contains`).
- Combines with `AND`/`OR`.
- Missing values or bad data never crash the evaluation; they just return `false` for that condition.

The **form viewer** calls this for every question whenever `answers` change to decide whether to render that question.

---

### 6. Backend endpoints

Base URL: `http://localhost:4000`

- **Auth**

  - `GET /auth/airtable` – redirect to Airtable OAuth.
  - `GET /auth/airtable/callback` – OAuth callback, stores user + tokens, sets `auth_token` cookie, redirects to frontend.

- **Airtable metadata for form builder** (all require auth cookie/JWT):

  - `GET /forms/airtable/bases` – list bases for current user.
  - `GET /forms/airtable/bases/:baseId/tables` – list tables for a base.
  - `GET /forms/airtable/bases/:baseId/tables/:tableId/fields` – list supported fields for a table (`short text`, `long text`, `single select`, `multi select`, `attachment`).

- **Forms**

  - `GET /forms` – list forms owned by current user.
  - `POST /forms` – create form:
    - body includes `name`, `airtableBaseId`, `airtableTableId`, `questions`.
  - `GET /forms/:formId` – fetch form definition.

- **Submissions**

  - `POST /forms/:formId/submit`
    - Validates against the form definition:
      - required fields present
      - single-select values are in `options`
      - multi-select values are arrays whose entries are in `options`
    - Writes a record to Airtable (`fields` mapped by `airtableFieldId`).
    - Saves a `Response` in MongoDB.

- **Responses**

  - `GET /forms/:formId/responses` – list responses for a form from MongoDB only.

- **Webhooks**
  - `POST /webhooks/airtable`
    - Expects a payload with `records: [{ id, fields, action }]`.
    - `action === "delete"` → mark matching `Response` docs as `status = "deletedInAirtable"`.
    - `action === "update"` → update `answers` + `status = "updated"`.

---

### 7. Airtable webhooks configuration

1. In Airtable, configure a webhook (via API or UI) to send record changes for your base/table to:
   - `https://<your-backend-host>/webhooks/airtable`
2. Point it at the same base/table that your forms use for writes.
3. Ensure it includes record `id`, `fields`, and some indication of the action (`update`/`delete`).

Whenever a record is edited or deleted in Airtable:

- The webhook hits `/webhooks/airtable`.
- The backend updates existing `Response` rows accordingly.

---

### 8. Frontend pages & behavior

Routes (in `frontend/src/App.jsx`):

- `/` (**Dashboard**)

  - Button: **“Log in with Airtable”** (redirects browser to `/auth/airtable`).
  - Lists existing forms via `GET /forms`.
  - Links:
    - `/form/:formId` – view/fill the form.
    - `/forms/:formId/responses` – view saved responses.

- `/forms/new` (**Form Builder**)

  - Select an Airtable base (`GET /forms/airtable/bases`).
  - Select a table (`GET /forms/airtable/bases/:baseId/tables`).
  - Fetch allowed fields (`GET /forms/airtable/bases/:baseId/tables/:tableId/fields`).
  - Checkboxes to choose which fields belong to the form.
  - Creates a `Form` on backend via `POST /forms`.
  - Redirects to the viewer page for the new form.
  - Note: The minimal UI doesn’t yet expose a graphical UI for editing conditional rules; the schema is ready for it.

- `/form/:formId` (**Form Viewer**)

  - Fetches form via `GET /forms/:formId`.
  - Renders fields based on `type`:
    - `shortText` – single-line `<input>`
    - `longText` – `<textarea>`
    - `singleSelect` – `<select>`
    - `multiSelect` – multiple checkboxes
    - `attachment` – simple URL input (for demo, not full file upload pipeline)
  - Uses the **frontend `shouldShowQuestion`** to hide/show questions dynamically as the user types.
  - On submit:
    - Calls `POST /forms/:formId/submit`.
    - Displays success or error message.

- `/forms/:formId/responses` (**Responses List**)
  - Calls `GET /forms/:formId/responses`.
  - Shows submission id, timestamp, status, and a compact JSON preview of `answers`.

---

### 9. Running locally

#### Backend

```bash
cd backend
npm run dev
# http://localhost:4000
```

#### Frontend

```bash
cd frontend
npm run dev
# http://localhost:5173
```

Or from the **root** (if you want to use concurrently):

```bash
npm run dev:backend
npm run dev:frontend
```

---

### 10. Deployment notes

- **Frontend**: deploy `frontend/` to Vercel/Netlify as a standard Vite React app.
  - Set `VITE_BACKEND_URL` to your deployed backend URL.
- **Backend**: deploy `backend/` to Render/Railway (or similar).
  - Ensure `.env` is configured with production Airtable OAuth redirect URL and MongoDB URI.
  - Expose `/auth/*`, `/forms*`, `/webhooks/airtable` routes publicly.

Once deployed, you’ll have:

- Live **frontend** URL (user-facing).
- Live **backend** URL (API + OAuth callback + webhooks).
