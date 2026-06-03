# WC Predictor — Frontend

Vite + React 18 + TypeScript frontend for the World Cup 2026 predictor app.

## Stack

- **Vite** + React 18 + TypeScript
- **TanStack Query** — data fetching, infinite/cursor pagination
- **Tailwind CSS** + shadcn/ui (base-nova style)
- **Framer Motion** — animations
- **Sonner** — toast notifications

## Dev

```bash
npm install
cp .env.example .env   # set VITE_API_URL to backend URL
npm run dev            # http://localhost:5173
npm run build
```

## Environment

| Variable       | Description                                              |
| -------------- | -------------------------------------------------------- |
| `VITE_API_URL` | Backend base URL (e.g. `https://your-remix-app.fly.dev`) |

## Architecture

All API calls go through `src/lib/api.ts`. Auth token stored in `localStorage` via `src/lib/auth.ts`.

### Pages

| Route           | Page                    | Notes                                            |
| --------------- | ----------------------- | ------------------------------------------------ |
| `/`             | `LandingPage`           | Featured matches, stats, CTA                     |
| `/login`        | `LoginPage`             | Email → PIN flow (detects returning vs new user) |
| `/verify`       | `VerifyPinPage`         | PIN entry                                        |
| `/predict`      | `PredictPage`           | Match predictions (auth)                         |
| `/bracket`      | `BracketPage`           | Bracket picks with result overlay (auth)         |
| `/leaderboard`  | `GlobalLeaderboardPage` | Two tabs: Match Predictions + Bracket Picks      |
| `/not-an-admin` | `AdminPage`             | Admin tools (token-gated)                        |

### Auth

Email + PIN flow. Login page calls `checkEmail(email)` to detect returning vs new user — returning users skip display name, new users pick a username. `requestPin(email, displayName?)` → user enters 6-digit PIN → `verifyPin(email, pin)` → JWT stored in localStorage.

### Pagination

All list endpoints use cursor-based pagination. Frontend uses `useInfiniteQuery` with `getNextPageParam: (last) => last.nextCursor ?? undefined`.

### Admin Panel

Token-gated at `/not-an-admin`. Three tabs:

#### Matches tab

- Filter by stage
- Record result via outcome buttons (team name + flag, no HOME/AWAY labels)
- Reset match to SCHEDULED
- Update KO teams via dropdowns (populated from previous stage winners)

#### Users tab

- Cursor-paginated user list with search
- Expand user to see all predictions + correctness
- Remove user

#### Tools tab

- Seed matches from fixture data
- Populate R32 teams (from group standings)
- Populate KO teams: R16 / QF / SF / Final+3rd
- Score All Brackets (end of tournament)
- Reset Points / Reset + Matches (testing)
- Compute All (manual full recompute of all points)
- Sync Results / Sync Live (calls backend → football-data.org)

## Backend Repo

`personal-site-front` — Remix 2.9.2 app. See that repo's CLAUDE.md for backend architecture.
