# CLAUDE.md — android-ios (LegalX mobile)

The **client-only** mobile app for legalxonline.com. Expo SDK 57 / React Native
0.86 / expo-router, Agora native for voice+video. Material 3 Expressive over a
warm cream (`#FDF9F2`) + gold (`#D4A91F`) palette, **light theme only**.

> **CLIENT ONLY.** Lawyers and admins who sign in see `PortalNoticeScreen`, not
> a dashboard — their portals live on the website. Keep it that way.

---

## Non-negotiable rules (shared platform rules)

- **No business logic here.** The app authenticates against Supabase, then sends
  that token as a **Bearer** credential to the backend, which owns every rule:
  what a consultation costs, whether credit covers it, who may read a document.
- **Money is decided by the server.** The app displays the rate; it never
  computes a total. One LX coin = ₹1, billed per minute for time actually used.
- **Wallet:** one total, with a line for its buckets (`walletText.ts`): purchased (never
  expires), welcome (₹100, 3 months from signup), bonus (30 days). Spent welcome, bonus,
  purchased. One-way: coins are never paid out to a bank or card.
- **Refund = what was paid less the ₹7 fee**, no bonus. Paid from the wallet: back to the
  same buckets, without asking. Paid by card: ask wallet (instant) or bank (5–7 days).
- **Extra work:** accept (pay) or decline with a reason of 10+ characters. No counter-offer.
  Two revisions are free; past them the lawyer does it free or quotes once.
- **Old builds are stopped at launch** (`UpdateGate`, `GET /api/app/version`). Raise
  `version` in `app.json` with every release; the server's minimum is compared with it.
- **Clients never touch Supabase tables directly** — `supabase-js` is for auth
  only; all data goes through the backend API via `services/`.
- **No `fetch` in screens.** Everything goes through `services/`, the only place
  that talks to the network (attaches the Bearer token, turns failures into
  messages worth showing).
- **Nothing is a fixture.** Every screen reads the API; where an endpoint does
  not exist yet, show an honest empty state, never invented rows.
- Style: comments say WHY, small functions, no secrets in code, no `console.log`
  with PII. Reuse existing components/services/helpers — no parallel versions.
- When `docs/` (01–26) disagree with code, **CODE WINS** — flag the drift.
- **Bar Council of India:** lawyer profiles are informational listings — no
  "best lawyer" ranking, no outcome guarantees in copy.

## Ask Prince before

Adding a paid service, changing a price/money rule, deleting data, changing
auth, or anything irreversible. One feature at a time:
plan → implement → typecheck → test → commit. Feature branch; never push `main`
without his OK.

---

## Stack & commands

- Node ≥ 22.13 (SDK 57 requires it). TypeScript `~6.0.3`. React 19.2, RN 0.86.3.
- expo-router, `react-native-agora` (native), reanimated 4, gesture-handler,
  safe-area-context, `@supabase/supabase-js`, expo-notifications (web push).

```bash
npm install
cp .env.example .env            # fill the three EXPO_PUBLIC_ values
npx expo start                  # chat/docs/knowledge run in preview; calls do NOT
npx tsc --noEmit                # typecheck
npx expo lint                   # lint
npx eas build --platform android --profile preview   # needed for Agora calls
```

**Env** (inlined at build time; no runtime config on device):
`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` (publishable, safe to
ship), `EXPO_PUBLIC_API_URL`. For EAS builds these live in `eas.json` per profile.

## Structure

```
src/
  app/          expo-router routes; a file here is a screen
  features/     one folder per area — auth, home, documentation, knowledge,
                lawyer, consultation, billing, profile
  services/     the ONLY place that talks to the network
  shared/       components, hooks, utilities used across features
  theme/        Material 3 Expressive design tokens over the LegalX palette
modules/        autolinked native modules (expo.autolinking.nativeModulesDir)
plugins/        config plugins, e.g. withAbiFilters.js (trims Agora .so files)
docs/           numbered design docs 01–26 (code wins on conflict)
metro.config.js react-native-agora resolved to nothing on web
```

## Things worth knowing before changing them

- **Native modules break the web bundle.** `react-native-agora` resolves to
  nothing on web in `metro.config.js`; Metro resolves `require` statically, so a
  runtime platform check is not enough. Calls need a dev/preview build.
- **The APK is trimmed deliberately** (`plugins/withAbiFilters.js`): one ABI,
  eleven Agora extensions dropped (106 MB → 37 MB). Removing the wrong `.so`
  breaks calls at **runtime**, not build time — check the built artifact.
- **Safe-area insets are a reservation, not a gap.** Bottom controls add padding
  *to* the inset (take whichever is larger), so the control sits inside the band.
- **The clock** comes from `started_at`, stamped when the advocate accepts — a
  client waiting in an unanswered room is charged nothing; both sides agree.

## Known gaps / limits

- Payment is in **demo mode** in the app: an order is recorded and the team
  notified, no money moves. Razorpay is wired on the **web**, not yet here.
- **No scheduling** a consultation for later — an advocate is available now or
  not.
- **Saved lawyers, saved articles, orders, support tickets** have endpoints now
  on the backend (`/api/account/*`) but the app may still show empty states
  where screens are not yet wired — verify per screen; show honest empty states.
- Lawyers/admins signing in get `PortalNoticeScreen` by design.

---

## Platform decision (2026-12-04): web repos & the new lawyer app

- **Live website = `legalx-web-live`** (github.com/jpdevhub/LegalX-web, `main`):
  public site, client area, Agora web calls, admin, and the **existing lawyer
  PWA** (`app/lawyer-dashboard`, `app/onboarding/lawyer`). The old `LegalX-Web`
  is outdated — ignore it.
- **The NEW thing = a native lawyer Android app** in `Legalx-lawyer-app`
  (github.com/LegalXOnline/Legalx-lawyer-app): Expo, **same stack as this repo**,
  **reusing this app's Agora call-service module and `services/` pattern**.
  Lawyer role only, Bearer auth, dark theme (black `#0F1115` / charcoal
  `#1F232B` / gold `#D4AF37`). Keep those modules clean enough to port.
- **ONE backend** (`legalX-backend`) serves everything.

## Repo → commit rules (never mix repos; each change in its own repo)

- Backend changes → `legalX-backend`
- Client app changes → **`android-ios`** (this repo)
- Website / admin / lawyer PWA changes → `legalx-web-live`
- New native lawyer Android app → `Legalx-lawyer-app`
