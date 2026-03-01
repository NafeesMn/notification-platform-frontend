# Notification Platform Frontend

Operations dashboard frontend for multi-tenant campaigns:

- Campaign List with live polling and filters
- Create Campaign with CSV preview validation and upload progress
- Campaign Detail with metrics charts and retry failures action
- API mode toggle (`MOCK` / `REAL`) for local development resilience

## Tech Stack

- React + TypeScript + Vite
- TailwindCSS + shadcn-style component primitives
- TanStack Query for server state + polling
- React Router
- React Hook Form + Zod
- Axios
- PapaParse
- TanStack Table
- Recharts
- Framer Motion
- Sonner toasts

## Environment Variables

Create `.env` from `.env.example`:

```bash
VITE_API_BASE_URL=http://localhost:8080
VITE_USE_MOCKS=true
VITE_POLL_INTERVAL_MS=4000
VITE_DEFAULT_TENANT_KEY=tenant-1
VITE_REAL_METRICS_ENDPOINT_ENABLED=false
```

## Run

Install dependencies:

```bash
npm install
```

Development:

```bash
npm run dev
```

Build:

```bash
npm run build
```

Lint:

```bash
npm run lint
```

## MOCK Mode

Set:

```bash
VITE_USE_MOCKS=true
```

You can still switch between `MOCK` and `REAL` at runtime using the mode toggle in the top navbar.

## REAL Mode

Set:

```bash
VITE_USE_MOCKS=false
VITE_API_BASE_URL=http://localhost:8080
VITE_DEFAULT_TENANT_KEY=tenant-1
VITE_REAL_METRICS_ENDPOINT_ENABLED=false
```

`X-Tenant-Key` is required by the backend for `/campaigns` routes. In REAL mode, the frontend sends this header from:

- current form/filter `tenantId` (when provided)
- otherwise the last-used tenant stored in browser localStorage
- otherwise `VITE_DEFAULT_TENANT_KEY`

By default REAL mode assumes backend does not implement `GET /campaigns/{id}/metrics` yet and derives metrics from campaign detail in-app.
Set `VITE_REAL_METRICS_ENDPOINT_ENABLED=true` once backend metrics endpoint is available.

The frontend calls:

- `POST /campaigns`
- `GET /campaigns`
- `GET /campaigns/{id}`
- `POST /campaigns/{id}/retry-failures`

## Sample CSV

Quick-test file is available at:

- `public/sample-recipients.csv`
