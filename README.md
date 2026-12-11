<p align="center">
  <img src="https://raw.githubusercontent.com/Shardul270106/ReadyRoute/main/public/favicon.svg" width="56" height="56" alt="ReadyRoute heart-pulse favicon" />
</p>

# ReadyRoute Frontend

A React and Vite single-page application for the ReadyRoute Mumbai 108 emergency-response demonstration. It contains the public SOS and first-aid experience plus role-based command, ambulance crew, hospital ER, and admin portals.

> **Demo and safety notice:** This is a simulated prototype, not an ambulance dispatch service. In a real emergency in India, call 108.

## Features

- Public SOS intake with incident type, patient count, triage answers, and map-selected or browser-provided location.
- Token-scoped emergency tracking with status, route, ambulance, and destination updates.
- First-aid guides in English, Hindi, and Marathi, with browser speech synthesis and an optional CPR beat.
- Role-specific staff portals for command, ambulance crew, hospital ER, and admin workflows.
- Leaflet maps with OpenStreetMap tiles and attribution.
- Staff state updates through authenticated Socket.IO. Public tracking uses a token-protected socket and REST polling as fallback.
- A service worker caches the app shell. Offline SOS reports are held in local storage for up to two hours and retried when the page is open and connectivity returns.

Capacity, fleet movement, and dispatch workflows are simulated. Offline queuing does not send while the browser is closed, and no SMS delivery provider is configured.

## Architecture

```mermaid
flowchart LR
  USERS["Public, command, crew, hospital, admin"] --> SPA["React 19 and React Router"]
  SPA -->|HTTPS JSON| API["ReadyRoute Express API"]
  SPA -->|Socket.IO| API
  SPA --> MAP["Leaflet and OpenStreetMap"]
  SPA --> LOCAL["Service worker and local report queue"]
  SPA --> TTS["Device speech voices"]
  API --> DB["MongoDB via Mongoose, when configured"]
  API --> ROUTE["OSRM or optional GraphHopper"]
```

`src/App.jsx` owns route registration, the shared API helper, demo staff session, bootstrap data, and authenticated Socket.IO updates. Portal pages call the shared API context. The backend is a separate repository and deployment.

## Technology

- React and React DOM for the portal UI; Vite for local development and production builds.
- React Router DOM for portal routes and lazy-loaded pages.
- Leaflet and React Leaflet for map views.
- Socket.IO client for staff and token-scoped tracking updates.
- Browser APIs for local storage, service-worker caching, geolocation, and speech synthesis.
- Lucide React for interface icons.

## Routes

| Route | Experience |
| --- | --- |
| `/` | Public landing page and SOS entry |
| `/report` | SOS intake wizard |
| `/first-aid` | First-aid guide |
| `/track/:id?token=...` | Token-protected emergency tracker |
| `/login` | Demo staff role selection |
| `/command` and `/command/emergencies/:id` | Command center and selected emergency detail |
| `/crew` | Ambulance crew portal |
| `/hospital` | Hospital ER portal |
| `/admin` | Admin and facility overview |

## Project structure

```text
src/
  App.jsx                 Routes, API context, sessions, Socket.IO
  pages/                  Public, command, crew, hospital, admin portals
  components/             Maps, first-aid coach, SMS simulator
  hooks/                  Token-scoped emergency tracking
  data/                   First-aid content and English/Hindi/Marathi strings
  App.css                 Portal component styles
  ReadyRouteTheme.css     Brand colors and theme overrides
  TrackingMap.css         Map and tracking styles
  main.jsx                React entry point and service-worker registration
public/
  favicon.svg             ReadyRoute heart-pulse favicon
  sw.js                   App-shell caching and offline asset fallback
```

## Local development

Requirements: Node.js and npm. Start the backend separately; see the [backend repository](https://github.com/Shardul270106/ReadyRoute-BE).

```bash
npm ci
```

Copy `.env.example` to `.env`. For a local backend, set:

```env
VITE_API_URL=http://localhost:4000
```

Start Vite:

```bash
npm run dev
```

Vite serves the app at `http://localhost:5173` by default. The backend must allow that exact origin through its `CLIENT_ORIGIN` setting.

## Environment configuration

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | Base URL for backend REST and Socket.IO. Example: `https://readyroute-be.onrender.com`. Vite embeds this value at build time. |

Do not put MongoDB URIs, JWT secrets, or other server secrets in frontend variables. The backend CORS configuration currently accepts one exact `CLIENT_ORIGIN`; use the Vercel origin for the deployed frontend, or `http://localhost:5173` for a local frontend/backend pairing.

## Production build and deployment

For Vercel, use this repository root, `npm run build` as the build command, and `dist` as the output directory. Set `VITE_API_URL` in the Vercel project environment to the deployed backend URL, then rebuild after changing it.

```bash
npm run build
npm run preview
```

The API deployment must allow the deployed Vercel origin through `CLIENT_ORIGIN`. The current production frontend uses `https://ready-route-teal.vercel.app` and the API is hosted at `https://readyroute-be.onrender.com`.

## Checks

```bash
npm run lint
npm run build
```

## Current integration boundaries

- Demo sign-in issues short-lived role tokens; it is not production identity management.
- Hospital capacity and fleet movement are synthetic. No live hospital capacity feed, CAD integration, or real dispatch connection is configured.
- The SMS interface is a simulator; no SMS gateway is connected.
- Maps and routing require their external providers to be reachable. The backend labels estimates that are simulated.
- Marathi speech depends on an installed Marathi voice exposed by the user device or browser.
- Facility reference data may use the bundled contact-redacted, unverified snapshot when CSV/KML files are unavailable.

## Related repository

- [ReadyRoute backend](https://github.com/Shardul270106/ReadyRoute-BE)
