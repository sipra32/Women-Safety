# Technical Documentation
## SafeHer — Women Safety & Emergency Assistance Platform

### 1. System Architecture
SafeHer uses a decoupled client-server architecture packaged in a single deployable repository:
- **Frontend (`client/`)**: React 19, Vite, Tailwind CSS v4, Lucide Icons, and Leaflet (OpenStreetMap + offline Radar Grid fallback).
- **Backend (`server/`)**: Node.js + Express.js REST APIs + Server-Sent Events (SSE) real-time notification bus.
- **Database (`server/src/db.js`)**: Relational SQLite via Node's built-in `node:sqlite` (`DatabaseSync`) with WAL mode and foreign key enforcement.

### 2. Core Data Entities & Schema
| Table | Purpose |
| :--- | :--- |
| `users` | Registered accounts (`woman`, `volunteer`, `admin`), status, city, home coordinates |
| `safety_profiles` | AES-256-GCM encrypted medical notes, home address, cancel PIN, silent mode |
| `emergency_contacts` | Trusted contacts per user with notification priority |
| `volunteers` | Responder badge, organization, verification status, availability, live GPS |
| `alerts` | SOS incidents, share token, lifecycle status, coordinates, assigned volunteer, timestamps |
| `locations` | Time-series GPS breadcrumb trail for active alerts and responders |
| `safety_resources` | Safe zones, women help desks, hospitals, support hubs with radius and hours |
| `alert_events` | Immutable audit timeline for each incident |
| `volunteer_declines` | Tracks declined alerts per volunteer for rerouting |

### 3. Security & Non-Functional Controls
- **Password Hashing**: Salted `crypto.scryptSync` with constant-time `crypto.timingSafeEqual` verification.
- **Session Tokens**: HMAC-SHA256 signed JWT tokens with expiration.
- **At-Rest Encryption**: Sensitive safety profile fields (`medical_notes_enc`, `home_address_enc`, `cancel_pin_enc`) encrypted using `AES-256-GCM` with per-record random 12-byte IVs and authentication tags.
- **Role-Based Access Control (RBAC)**: Enforced via `requireAuth` and `requireRole(...)` middleware across all sensitive routes; unverified volunteers cannot access SOS details or accept requests.
- **Real-Time Performance**: SSE stream (`/api/events/stream`) delivers `alert:created`, `alert:updated`, `alert:location`, `volunteer:verified`, and `resource:updated` events within milliseconds.

### 4. REST API Reference
- `GET /api/health` — Service health check
- `POST /api/auth/register` — Register woman or volunteer account
- `POST /api/auth/login` — Authenticate and receive JWT
- `GET /api/auth/me` — Hydrate current user profile
- `GET / PUT /api/profile` — Read/update encrypted safety profile
- `GET / POST / DELETE /api/contacts` — Manage emergency contacts
- `GET / POST /api/alerts` — List role-scoped alerts / Trigger 1-Click SOS
- `GET /api/alerts/track/:shareToken` — Public live-tracking feed for shared links
- `POST /api/alerts/:id/location` — Push real-time GPS coordinate update
- `POST /api/alerts/:id/accept` — Atomic responder dispatch acceptance
- `POST /api/alerts/:id/decline` — Decline and reroute alert
- `PATCH /api/alerts/:id/status` — Update incident lifecycle status
- `GET / PATCH /api/volunteers/me`, `GET /api/volunteers/nearby` — Responder status & nearby verified responders
- `GET / POST / PATCH / DELETE /api/resources` — Safe zones & safety resources
- `GET /api/admin/kpis`, `GET /api/admin/users`, `PATCH /api/admin/users/:id/status`, `GET /api/admin/volunteers`, `PATCH /api/admin/volunteers/:id/verify`, `GET /api/admin/reports/export` — Admin governance & KPI reporting
- `GET /api/events/stream` — Real-time SSE channel

### 5. Running & Deployment
1. Configure environment variables from `.env.example`.
2. Development: `npm run dev` (runs Express on `:4000` and Vite on `:5173`).
3. Production Build: `npm run build` followed by `npm start` (Express serves the compiled `client/dist` bundle).
4. Automated Tests: `npm test` runs the Node integration test suite against an in-memory/isolated database.
