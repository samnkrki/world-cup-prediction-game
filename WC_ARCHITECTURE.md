# WC Predictor — Backend Architecture

Backend lives in `personal-site-front` (Remix v2 + Vite, deployed Vercel).
All WC routes follow existing `api.[domain].[resource].ts` convention.
Frontend (Vite + React SPA) calls `https://yoursite.com/api/wc/*` with CORS.

---

## User Flows

### Create a room

```text
/create page
  → enter: room name, your username, your email
  → POST /api/wc/rooms  (creates room + membership, sends PIN)
  → redirect to /auth/verify?roomId=X
  → enter PIN
  → JWT saved to localStorage
  → redirect to /room/:id (leaderboard)
  → share link: site.com/room/:id
```

### Join a room (via shared link)

```text
visit site.com/room/:id
  → public leaderboard shown (no auth needed)
  → "Join Room" button
  → enter: username, email
  → POST /api/wc/auth/request-pin  { email, roomId }
  → redirect to /auth/verify?roomId=X
  → enter PIN
  → JWT saved to localStorage
  → redirect back to /room/:id  (now shows predict tab too)
```

### Return visit (token valid, ≤7 days)

```text
visit site.com/room/:id
  → token in localStorage → auto-authenticated
  → no PIN needed
```

### Identity rules

- **Email** = global identity (same person across rooms)
- **Username** = display name, unique per room only
- **No global accounts** — email+PIN is the only auth

---

## Prisma Models (add to `schema.prisma`)

```prisma
// ---- WC Predictor ----

enum WcMatchStage {
  GROUP
  R32
  R16
  QF
  SF
  THIRD
  FINAL
}

enum WcMatchStatus {
  SCHEDULED
  COMPLETED
}

enum WcOutcome {
  HOME
  AWAY
  DRAW
}

model WcRoom {
  id          String         @id @default(auto()) @map("_id") @db.ObjectId
  name        String
  inviteCode  String         @unique
  createdBy   String         // email of creator
  isPublic    Boolean        @default(true)
  memberCount Int            @default(0)
  verified    Boolean        @default(false) // false until creator verifies PIN
  createdAt   DateTime       @default(now())
  updatedAt   DateTime       @updatedAt
  deletedAt   DateTime?
  memberships WcMembership[]

  @@index([isPublic, memberCount(sort: Desc)])
  @@index([name])
}

model WcMembership {
  id          String   @id @default(auto()) @map("_id") @db.ObjectId
  roomId      String   @db.ObjectId
  room        WcRoom   @relation(fields: [roomId], references: [id], onDelete: NoAction, onUpdate: NoAction)
  email       String
  displayName String
  totalPoints Int      @default(0)
  joinedAt    DateTime @default(now())
  updatedAt   DateTime @updatedAt

  @@unique([roomId, email])
  @@index([roomId, totalPoints(sort: Desc)])
  @@index([email])
}

model WcMatch {
  id          String        @id @default(auto()) @map("_id") @db.ObjectId
  matchNumber Int           @unique
  stage       WcMatchStage
  homeTeam    String?       // null for KO until bracket resolves
  awayTeam    String?
  kickoffTime DateTime
  venue       String
  group       String?       // "A"-"L" for group stage, null for KO
  status      WcMatchStatus @default(SCHEDULED)
  homeGoals   Int?
  awayGoals   Int?
  outcome     WcOutcome?    // set when result recorded
  pointsValue Int           // 5 / 10 / 15 / 20 / 30
  createdAt   DateTime      @default(now())
  updatedAt   DateTime      @updatedAt
  predictions WcPrediction[]

  @@index([kickoffTime(sort: Asc)])
  @@index([status, kickoffTime(sort: Asc)])
}

model WcPrediction {
  id               String    @id @default(auto()) @map("_id") @db.ObjectId
  email            String
  matchId          String    @db.ObjectId
  match            WcMatch   @relation(fields: [matchId], references: [id], onDelete: NoAction, onUpdate: NoAction)
  predictedOutcome WcOutcome
  pointsAwarded    Int?      // null until result recorded; 0 = wrong/no entry counted
  submittedAt      DateTime  @default(now())
  updatedAt        DateTime  @updatedAt

  @@unique([email, matchId])          // one prediction per user per match — GLOBAL
  @@index([matchId, pointsAwarded])   // result cascade query
  @@index([email])
}
```

**No `deletedAt` on WcMembership/WcPrediction** — these are append-only or upsert records. WcRoom follows existing soft-delete convention.

---

## Route Files

```
app/routes/
  api.wc.auth.request-pin.ts          POST
  api.wc.auth.verify-pin.ts           POST
  api.wc.rooms.ts                     GET (search), POST (create)
  api.wc.rooms.$roomId.ts             GET (detail)
  api.wc.rooms.$roomId.join.ts        POST
  api.wc.rooms.$roomId.leaderboard.ts GET (public, cached)
  api.wc.matches.ts                   GET (all matches + lock status)
  api.wc.matches.$matchId.result.ts   POST (admin only)
  api.wc.matches.$matchId.ts          PATCH (admin: update teams for KO stage)
  api.wc.predictions.ts               GET (mine), POST (upsert)
  api.wc.leaderboard.ts               GET (global, public, cached)
```

All `.ts` (no JSX). Thin routes — all logic in service layer.

---

## Service Layer

```
app/services/wc/
  auth.server.ts          HMAC PIN generation + JWT sign/verify
  rooms.server.ts         create room, join, invite code gen
  matches.server.ts       seed/query matches, record result, points cascade
  predictions.server.ts   upsert prediction, fetch mine
  leaderboard.server.ts   room leaderboard, global leaderboard
  schemas.server.ts       all Zod schemas
```

---

## Auth Design

### WC-specific JWT (independent of SysUser / Google OAuth)

```ts
// app/services/wc/auth.server.ts

import { createHmac, timingSafeEqual } from "crypto"
import { SignJWT, jwtVerify } from "jose"

// PIN generation — deterministic HMAC
export function generateWcPin(email: string, roomId: string): string {
  const secret = process.env.WC_HMAC_SECRET!
  const hmac = createHmac("sha256", secret)
  hmac.update(email.toLowerCase() + roomId)
  const hex = hmac.digest("hex")
  const num = parseInt(hex.slice(0, 8), 16) % 100000
  return num.toString().padStart(5, "0")
}

// Constant-time compare
export function verifyWcPin(provided: string, expected: string): boolean {
  const a = Buffer.from(provided.padStart(5, "0"))
  const b = Buffer.from(expected.padStart(5, "0"))
  return a.length === b.length && timingSafeEqual(a, b)
}

// JWT payload: { email, roomId, type: "wc" }
const WC_SECRET = new TextEncoder().encode(process.env.WC_JWT_SECRET!)

export async function signWcToken(email: string, roomId: string) {
  return new SignJWT({ email, roomId, type: "wc" })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("7d")
    .sign(WC_SECRET)
}

export async function verifyWcToken(token: string) {
  const { payload } = await jwtVerify(token, WC_SECRET)
  if (payload.type !== "wc") throw new Error("Invalid token type")
  return payload as { email: string; roomId: string }
}
```

### `requireWcAuth` helper

```ts
// app/utils/wc-auth.server.ts
export async function requireWcAuth(request: Request) {
  const auth = request.headers.get("Authorization")
  if (!auth?.startsWith("Bearer ")) throw new Response("Unauthorized", { status: 401 })
  const token = auth.slice(7)
  return verifyWcToken(token)  // throws → 401 handled by try/catch in route
}
```

### Admin auth (simple)

```ts
export function requireWcAdmin(request: Request) {
  const auth = request.headers.get("Authorization")
  if (auth !== `Bearer ${process.env.WC_ADMIN_TOKEN}`) {
    throw new Response("Forbidden", { status: 403 })
  }
}
```

---

## CORS

WC API routes are called from a different origin (Vite SPA on Netlify/Vercel).
Add CORS headers to all `api.wc.*` route responses.

Shared helper:

```ts
// app/utils/cors.server.ts
export const WC_CORS_HEADERS = {
  "Access-Control-Allow-Origin": process.env.WC_FRONTEND_URL ?? "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
}
```

Each route's `loader`/`action` spreads this into the response headers.
Also export an `OPTIONS` loader that returns 204 for preflight.

---

## Redis Keys

Using existing `redisClient` from `~/db.server`.

| Key | Purpose | TTL |
|---|---|---|
| `wc:pin:{email}:{roomId}` | Issued PIN (invalidatable) | 600s |
| `wc:ratelimit:{email}:{roomId}` | PIN request counter | 3600s |
| `wc:lb:room:{roomId}:{page}` | Room leaderboard cache | 60s |
| `wc:lb:global:{page}` | Global leaderboard cache | 30s |
| `wc:result:lock:{matchId}` | Distributed lock, prevent double-scoring | 30s |

---

## Points Cascade (result recording)

```ts
// app/services/wc/matches.server.ts — recordResult()

async function recordResult(matchId: string, homeGoals: number, awayGoals: number) {
  // 1. Redis SET NX — distributed lock
  const lock = await redisClient.set(
    `wc:result:lock:${matchId}`, "1", "EX", 30, "NX"
  )
  if (!lock) throw new CustomException({ message: "Result already being processed", errorCode: "WC_LOCK" })

  try {
    // 2. Compute outcome
    const outcome: WcOutcome =
      homeGoals > awayGoals ? "HOME" : awayGoals > homeGoals ? "AWAY" : "DRAW"

    // 3. Update match
    const match = await db.wcMatch.update({
      where: { id: matchId },
      data: { homeGoals, awayGoals, outcome, status: "COMPLETED" },
    })

    // 4. Find all unscored predictions for this match
    const predictions = await db.wcPrediction.findMany({
      where: { matchId, pointsAwarded: null },
    })

    // 5. Group by correctness
    const correct = predictions.filter(p => p.predictedOutcome === outcome)
    const wrong   = predictions.filter(p => p.predictedOutcome !== outcome)

    // 6. Bulk update predictions
    await Promise.all([
      db.wcPrediction.updateMany({
        where: { id: { in: correct.map(p => p.id) } },
        data: { pointsAwarded: match.pointsValue },
      }),
      db.wcPrediction.updateMany({
        where: { id: { in: wrong.map(p => p.id) } },
        data: { pointsAwarded: 0 },
      }),
    ])

    // 7. Increment membership totalPoints for correct predictors
    // Group correct predictions by email — one user can be in N rooms
    const correctEmails = correct.map(p => p.email)
    await db.wcMembership.updateMany({
      where: { email: { in: correctEmails } },
      data: { totalPoints: { increment: match.pointsValue } },
    })

    // 8. Bust leaderboard caches
    const affectedRooms = await db.wcMembership.findMany({
      where: { email: { in: predictions.map(p => p.email) } },
      select: { roomId: true },
      distinct: ["roomId"],
    })
    const busts = affectedRooms.map(r => `wc:lb:room:${r.roomId}:*`)
    busts.push("wc:lb:global:*")
    // Redis pattern delete via SCAN (redisClient helper or loop)
    for (const pattern of busts) {
      const keys = await redisClient.keys(pattern)
      if (keys.length) await redisClient.del(...keys)
    }

    return { updatedPredictions: predictions.length }
  } finally {
    await redisClient.del(`wc:result:lock:${matchId}`)
  }
}
```

---

## Points Table

```ts
// app/services/wc/matches.server.ts
export const POINTS_BY_STAGE: Record<WcMatchStage, number> = {
  GROUP: 5,
  R32:   8,
  R16:   10,
  QF:    15,
  SF:    20,
  THIRD: 20,
  FINAL: 30,
}
```

---

## Invite Code Generation

```ts
// app/services/wc/rooms.server.ts
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789" // no 0/O/1/I

function generateInviteCode(): string {
  return Array.from({ length: 6 }, () =>
    ALPHABET[Math.floor(Math.random() * ALPHABET.length)]
  ).join("")
}

// On room create: retry up to 5x on unique constraint error
```

---

## New Environment Variables

```bash
# add to .env and Vercel env vars
WC_HMAC_SECRET=        # 32+ random bytes hex — rotate to invalidate all PINs
WC_JWT_SECRET=         # 32+ random bytes hex — separate from JWT_SECRET
WC_ADMIN_TOKEN=        # random string — for recording match results
WC_FRONTEND_URL=       # e.g. https://wc.yoursite.com — for CORS Allow-Origin
```

---

## Lock Cutoff

Predictions close **1 hour before kickoff**. Enforced server-side:

```ts
const lockTime = new Date(match.kickoffTime.getTime() - 60 * 60 * 1000)
if (new Date() >= lockTime) {
  throw new CustomException({ message: "Predictions locked", errorCode: "WC_LOCKED" })
}
```

`isLocked` computed field returned on `GET /api/wc/matches`:
```ts
isLocked: new Date() >= new Date(match.kickoffTime.getTime() - 3600_000)
```

---

## Full Route List with Request/Response Shapes

### `POST /api/wc/auth/request-pin`
```
Body:    { email: string, roomId: string }
- validate room exists + verified
- Redis INCR ratelimit key, reject if > 5
- compute HMAC PIN, store in Redis 600s
- send email via Resend
Returns: { message: "PIN sent" }  201
```

### `POST /api/wc/auth/verify-pin`
```
Body:    { email: string, roomId: string, pin: string }
- fetch PIN from Redis (or recompute HMAC fallback)
- timingSafeEqual compare
- signWcToken(email, roomId)
- ensure WcMembership exists for email+roomId
Returns: { token: string }  200
```

### `GET /api/wc/rooms?search=&page=`
```
- full text search on WcRoom.name where isPublic+verified
Returns: { rooms: [{ id, name, inviteCode, memberCount }], hasMore }
```

### `POST /api/wc/rooms`
```
Body:    { name: string, email: string, displayName: string, isPublic: boolean }
- generate inviteCode (unique, retry on collision)
- create WcRoom (verified: false)
- create WcMembership for creator
- trigger PIN flow (same as request-pin)
Returns: { roomId, inviteCode }  201
```

### `GET /api/wc/rooms/:roomId`
```
Returns: { id, name, inviteCode, memberCount, isPublic }
```

### `POST /api/wc/rooms/:roomId/join`
```
Body:    { inviteCode: string, displayName: string }
Auth:    requireWcAuth (email from JWT, ANY roomId — joining new room)
- verify inviteCode matches room
- upsert WcMembership (email from JWT + new roomId)
- increment WcRoom.memberCount
Returns: { membership }  201

Note: JWT roomId ≠ new roomId here. User may be joining a second room.
The JWT just proves they verified an email. Consider issuing email-only JWT
(no roomId) that allows joining any room. See Auth Note below.
```

### `GET /api/wc/rooms/:roomId/leaderboard?page=`
```
- Redis cache 60s
- findMany WcMembership where roomId, sort totalPoints DESC, paginate
Returns: [{ rank, displayName, email (masked), totalPoints }]
```

### `GET /api/wc/matches?stage=&status=`
```
- optional filters
- compute isLocked per match
Returns: [{ id, matchNumber, stage, homeTeam, awayTeam, kickoffTime,
            venue, group, status, result, pointsValue, isLocked }]
```

### `PATCH /api/wc/matches/:matchId`
```
Auth:    requireWcAdmin
Body:    { homeTeam?: string, awayTeam?: string, kickoffTime?: string }
- update KO stage teams once bracket resolves
Returns: { match }
```

### `POST /api/wc/matches/:matchId/result`
```
Auth:    requireWcAdmin
Body:    { homeGoals: number, awayGoals: number }
- recordResult() — lock, update, cascade, bust cache
Returns: { updatedPredictions: number }
```

### `GET /api/wc/predictions`
```
Auth:    requireWcAuth
- fetch WcPrediction where email = JWT.email
Returns: [{ matchId, predictedOutcome, pointsAwarded, isLocked }]
```

### `POST /api/wc/predictions`
```
Auth:    requireWcAuth
Body:    { matchId: string, predictedOutcome: "HOME"|"AWAY"|"DRAW" }
- load match, check lock cutoff
- upsert WcPrediction (email + matchId unique)
Returns: { prediction }  201
```

### `GET /api/wc/leaderboard?page=&search=`
```
- Redis cache 30s
- findMany WcMembership grouped by email? 
  No — WcMembership.totalPoints is already global (same points in all rooms).
  Query: find distinct emails with max totalPoints.
  
  Implementation: aggregate via Prisma groupBy email, sum/max totalPoints.
  Mask email in response.
Returns: [{ rank, displayName, email (masked), totalPoints }]
```

---

## Auth Note: JWT Scope

Current design: JWT payload = `{ email, roomId }`.
Problem: user needs a new JWT per room to join additional rooms.

**Better: email-scoped JWT** — payload = `{ email, type: "wc" }` (no roomId).

- Auth routes issue email-scoped JWT
- Protected routes extract email from JWT, use request body/params for roomId
- Membership check per operation (confirm email is member of requested roomId)
- One JWT per email works across all rooms

This is cleaner. Update `signWcToken(email)` and `requireWcAuth` accordingly.

---

## Leaderboard Global — Implementation Detail

`WcMembership.totalPoints` is updated by the cascade when a result is recorded.
Since predictions are global (one per email+match), a user in 3 rooms gets:
- All 3 `WcMembership` rows incremented by same amount

Global leaderboard query = deduplicate by email, pick max totalPoints:

```ts
// Prisma MongoDB doesn't support groupBy with aggregate well.
// Use raw aggregation:
const global = await db.$runCommandRaw({
  aggregate: "WcMembership",
  pipeline: [
    { $group: {
      _id: "$email",
      totalPoints: { $max: "$totalPoints" },
      displayName: { $first: "$displayName" }
    }},
    { $sort: { totalPoints: -1 } },
    { $skip: (page - 1) * 50 },
    { $limit: 50 },
  ],
  cursor: {}
})
```

Or simpler: since all rooms get same increment, points will be equal across rooms. Just pick `findFirst` per email sorted by totalPoints desc. Cache aggressively.

---

## Seed Data

Source: `https://raw.githubusercontent.com/openfootball/worldcup.json/master/2026/worldcup.json`

Fetch at seed time (or bundle as static JSON). Map fields:

```ts
// source field → WcMatch field
team1        → homeTeam   (null if "W74" style — store as null)
team2        → awayTeam
date + time  → kickoffTime  (parse "2026-06-11" + "20:00 CDT" → UTC DateTime)
round        → stage       (see mapping below)
group        → group       ("Group A" → "A", null for KO)
ground       → venue
num          → matchNumber (KO only; group matches: generate 1–72 sequentially)
```

Stage mapping from `round` string:

```ts
const STAGE_MAP: Record<string, WcMatchStage> = {
  "Matchday 1":       "GROUP",  // all matchday strings → GROUP
  "Round of 32":      "R32",
  "Round of 16":      "R16",
  "Quarter-finals":   "QF",
  "Semi-finals":      "SF",
  "Third-place":      "THIRD",
  "Final":            "FINAL",
}
// group stage rounds match /^Matchday \d+$/
```

KO teams like `"W74"` → store as `null` in DB. Admin updates via `PATCH /api/wc/matches/:id` once bracket resolves.

Seed script: `app/routes/api.wc.admin.seed.ts` — idempotent upsert by matchNumber, admin-auth protected.

---

## File Creation Order

1. `prisma/schema.prisma` — add WC models, run `npx prisma generate`
2. `app/services/wc/schemas.server.ts` — Zod schemas
3. `app/services/wc/auth.server.ts` — HMAC PIN + JWT
4. `app/utils/wc-auth.server.ts` — requireWcAuth helper
5. `app/utils/cors.server.ts` — WC_CORS_HEADERS
6. `app/services/wc/rooms.server.ts`
7. `app/services/wc/matches.server.ts` — includes recordResult + points cascade
8. `app/services/wc/predictions.server.ts`
9. `app/services/wc/leaderboard.server.ts`
10. Route files (thin wrappers calling services)
11. Tests in `app/__tests__/routes/` and `app/__tests__/services/`

---

## Bracket Mode

### Prisma Model

```prisma
model WcBracketPick {
  id            String           @id @default(auto()) @map("_id") @db.ObjectId
  email         String           @unique   // one bracket per email
  groupPicks    Json             // GroupStagePick[] — { group, winner, runnerUp }[]
  r32Picks      String[]         // team names advancing from R32 (max 16)
  r16Picks      String[]         // team names advancing from R16 (max 8)
  qfPicks       String[]         // team names advancing from QF (max 4)
  sfPicks       String[]         // finalists (max 2)
  finalPick     String           // champion
  thirdPick     String           // third place
  submittedAt   DateTime         @default(now())
  updatedAt     DateTime         @updatedAt
  isLocked      Boolean          @default(false)  // true once tournament starts
  pointsAwarded Int?             // null until scored
}
```

### Bracket Points (server-side constants)

```ts
// app/services/wc/bracket.server.ts
export const BRACKET_POINTS = {
  groupWinner:   3,
  groupRunnerUp: 2,
  r32Advance:    3,
  r16Advance:    5,
  qfAdvance:     8,
  sfAdvance:     12,
  thirdPlace:    10,
  champion:      25,
} as const
```

### New Routes

```text
api.wc.bracket.ts     GET (mine),  POST (save/upsert)
api.wc.admin.bracket-score.ts   POST (admin: score all brackets after tournament)
```

### Route Shapes

#### `GET /api/wc/bracket`

```text
Auth:    requireWcAuth
Returns: { bracket: WcBracketPick | null }
```

#### `POST /api/wc/bracket`

```text
Auth:    requireWcAuth
Body:    { groupPicks, r32Picks, r16Picks, qfPicks, sfPicks, finalPick, thirdPick }
- reject if bracket.isLocked
- lock cutoff = tournament start (first GROUP match kickoffTime - 1hr)
- upsert WcBracketPick by email
Returns: { bracket: WcBracketPick }  201
```

#### `POST /api/wc/admin/bracket-score` (admin)

```text
- fetch all WcBracketPick where pointsAwarded IS NULL
- fetch actual group results from completed WcMatch records
- for each bracket:
  - compare groupPicks winner/runnerUp vs actual top 2 per group
  - compare KO advances vs teams that actually advanced each round
  - compare finalPick vs FINAL match winner
  - compare thirdPick vs THIRD match winner
  - sum points, update pointsAwarded + WcMembership.totalPoints
- bust leaderboard caches
Returns: { scored: number }
```

### Bracket Scoring Logic

```ts
// app/services/wc/bracket.server.ts

async function scoreBracket(bracket: WcBracketPick, results: TournamentResults) {
  let points = 0

  // Group stage
  for (const pick of bracket.groupPicks as GroupStagePick[]) {
    const actual = results.groupWinners[pick.group]
    if (actual?.winner === pick.winner)   points += BRACKET_POINTS.groupWinner
    if (actual?.runnerUp === pick.runnerUp) points += BRACKET_POINTS.groupRunnerUp
  }

  // KO rounds — check which picks actually advanced
  for (const team of bracket.r32Picks) {
    if (results.r16Qualifiers.includes(team)) points += BRACKET_POINTS.r32Advance
  }
  for (const team of bracket.r16Picks) {
    if (results.qfQualifiers.includes(team)) points += BRACKET_POINTS.r16Advance
  }
  for (const team of bracket.qfPicks) {
    if (results.sfQualifiers.includes(team)) points += BRACKET_POINTS.qfAdvance
  }
  for (const team of bracket.sfPicks) {
    if (results.finalists.includes(team))    points += BRACKET_POINTS.sfAdvance
  }

  if (bracket.thirdPick === results.thirdPlace) points += BRACKET_POINTS.thirdPlace
  if (bracket.finalPick === results.champion)   points += BRACKET_POINTS.champion

  return points
}
```

### `TournamentResults` shape (derived from completed WcMatch records)

```ts
type TournamentResults = {
  groupWinners: Record<string, { winner: string; runnerUp: string }>  // keyed by group letter
  r16Qualifiers: string[]   // teams that entered R16
  qfQualifiers: string[]    // teams that entered QF
  sfQualifiers: string[]    // teams that entered SF
  finalists: string[]       // teams that entered FINAL
  thirdPlace: string        // winner of THIRD match
  champion: string          // winner of FINAL match
}
```

Derive by querying completed KO matches: `homeTeam` + `awayTeam` of each round = qualifiers of previous round.

### Lock Cutoff for Bracket

Bracket locks when the **first GROUP stage match kicks off minus 1 hour**. Once locked, `POST /api/wc/bracket` returns 409.

```ts
// app/services/wc/bracket.server.ts
export async function getBracketLockTime(): Promise<Date> {
  const first = await db.wcMatch.findFirst({
    where: { stage: "GROUP" },
    orderBy: { kickoffTime: "asc" },
    select: { kickoffTime: true },
  })
  if (!first) throw new Error("No matches found")
  return new Date(first.kickoffTime.getTime() - 3600_000)
}
```

---

## Testing Notes (TDD required per CLAUDE.md)

- Mock `~/db.server` (Prisma `db` + `redisClient`)
- Test `recordResult` cascade logic with mocked predictions
- Test PIN generation determinism + timingSafeEqual
- Test lock cutoff boundary (1hr before kickoff)
- Test invite code collision retry
- Route tests: call loader/action with `new Request(...)`, assert response status + body
