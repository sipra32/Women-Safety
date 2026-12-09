# SafeHer — Women Safety & Emergency Assistance Platform

A full-stack, real-time Women Safety & Emergency Assistance web platform featuring 1-click SOS dispatch, live GPS tracking, verified volunteer/support team coordination, nearby safe zones mapping, encrypted safety profiles, and an Admin KPI & governance dashboard.

## Features Implemented
- **Woman / User Dashboard**: 1-click panic-friendly SOS button, silent alert mode, live GPS sharing, shareable public live-tracking URL (`/#track/<token>`), trusted emergency contacts CRUD, AES-256-GCM encrypted safety profile, interactive Safe Map + Radar Grid, and alert history timeline.
- **Volunteer / Support Team Dashboard**: Verification-gated access, availability toggle (`available`, `busy`, `offline`), proximity-sorted live SOS queue via SSE, atomic Accept/Decline dispatch, responder GPS updates, and status workflow (`dispatched` → `en_route` → `arrived` → `assisting` → `resolved`).
- **Admin Coordinator Dashboard**: Real-time KPIs (Registered Users, Alerts Triggered, Avg Response Time, Assistance Rate, Volunteer Response Rate, Monthly Active Users), live coordination map, volunteer verification approval/rejection, user account governance, Safe Zones CRUD, and CSV/JSON report export.

## Quick Start
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000`

### Production Build
```bash
npm run build
npm start
```

### Run Automated Tests
```bash
npm test
```

## Demo Accounts (Password: `SafeHer@123`)
| Role | Email | Notes |
| :--- | :--- | :--- |
| Woman User | `ananya@safeher.app` | Pre-configured contacts, encrypted profile, alert history |
| Verified Support Team | `kavya.responder@safeher.app` | Verified responder ready to accept SOS alerts |
| Pending Volunteer | `neha.pending@safeher.app` | Pending Admin approval (test verification workflow) |
| Admin Coordinator | `admin@safeher.app` | Full KPI dashboard, verification, and safe zone management |

## Documentation
- [PRD.md](./PRD.md)
- [TECHNICAL_DOCUMENTATION.md](./TECHNICAL_DOCUMENTATION.md)
