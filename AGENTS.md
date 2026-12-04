# AGENTS.md

Guidance for AI coding agents (and humans) working in this repo. `CLAUDE.md` is a symlink to this file.
User-facing documentation lives in [README.md](README.md).

## What this is

CareBridge lets older people ask for help (food, medicine, transport, household, personal care) by
speaking in their own language. It is one Expo app with its backend in the same project as Expo Router
API routes (`src/app/api/**/+api.ts`):

- Auth: scrypt password hashes, opaque bearer session tokens (only their SHA-256 is stored).
- Speech: **on-device** Whisper via `whisper.rn` (`ggml-small-q5_1.bin`, ~190 MB, downloaded once on
  first launch). Audio never leaves the phone; the app sends English text + original transcript + language
  code to `POST /api/requests`.
- Classification: Jev via `@typesafe-ai/sdk` on the server. Without `TYPESAFE_API_KEY`, requests are
  stored as `unclassified` with a note shown to the user.
- Storage: SQLite through Node's built-in `node:sqlite`, with Drizzle (`sqlite-proxy` driver).

Priorities: the elderly user's experience first (warm friendly palette, large text and targets, plain
language, clear status), then privacy & honesty (on-device audio, never guess a category the classifier
didn't give), then simplicity (one codebase).

## Environment

- Bun for installs and scripts, Node 22.13+ for `expo serve` (`node:sqlite`).
- Expo SDK 58 with an Expo development build (`expo-dev-client`), required for `whisper.rn`. Add Expo
  packages with `bunx expo install <pkg>` so versions match the SDK.
- ESLint stays on v9: `eslint-plugin-react` (via `eslint-config-expo`) breaks on ESLint 10.
- `ios/` and `android/` are generated (CNG). Configure native behaviour in `app.json`.
- The SQLite database goes to `data/` (or `DATABASE_PATH`), git-ignored. Never commit databases, model
  weights, `ios/`, `android/` or `.env`.
- Keep the machine responsive: run one heavy process at a time (Metro, a simulator, or a native build).

## Commands

| Task | Command |
| --- | --- |
| Build & run iOS dev client | `bun run ios` |
| Dev server (app + API routes) | `bun start` |
| Type check | `bun run typecheck` |
| Lint | `bun run lint` |
| Unit tests (Vitest, max 2 workers) | `bun run test` |
| Pre-commit gate | `bun run check` |
| Real Jev test (opt-in, needs key) | `bun run test:jev` |
| Production bundle / serve | `bun run build` then `bun run serve` |
| E2E with curl against a server | `bun run e2e [base-url]` |
| New migration after schema change | `bun run db:generate` |

Run `bun run check` before every commit and do not commit if it fails.

## Architecture

```
src/app/                    Expo Router screens
  _layout.tsx               auth & onboarding gate (Stack.Protected), Nunito fonts, theme
  welcome.tsx               first-launch onboarding & resumable Whisper model download
  sign-in.tsx, sign-up.tsx
  (tabs)/index.tsx          Ask for help: pulsing record button, waveform, DEV sample clip
  (tabs)/history.tsx        requests grouped by status with step indicator
  (tabs)/account.tsx
  request/[id].tsx          one request: illustration, summary, mark done / cancel / reopen
  write.tsx                 typed request (modal)
  api/                      API routes (+api.ts): auth/{signup,login,logout}, me, requests,
                            requests/[id] (GET, PATCH status), health
src/lib/                    client code (never imports src/server/)
  palette.ts, theme.ts      warm light/dark palettes, WCAG contrast helper, Nunito type scale
  api.ts, auth.tsx          API client, auth context, onboarding context
  token-storage*.ts         SecureStore on native, localStorage on web
  speech/                   on-device speech: model.ts (resumable downloader), model-store*.ts,
                            engine*.ts (whisper.rn native / web stub), pipeline.ts, wav.ts,
                            speech-context.tsx
src/components/             ui.tsx primitives, recording.tsx (pulsing mic + waveform),
                            illustrations.tsx (category art), request-bits.tsx
src/server/                 server-only code, imported only from API routes
  http.ts                   route() wrapper: HttpError → { error: { code, message } }, readJson + zod
  auth.ts                   scrypt, sessions, requireUser
  requests.ts               create (classify + store), list, get, set status, toHelpRequest
  language.ts               language code display names
  classify/questions.ts     Jev questions + interpretAnswers (pure, unit-tested)
  classify/jev.ts           Jev client (injectable for tests), classifyRequest never throws
  db/schema.ts, db/client.ts
src/shared/                 imported by both sides: types, labels
drizzle/                    SQL migrations, applied automatically on first DB use
test/                       Vitest: api, classify, speech-pipeline, model-download, theme, jev.live
scripts/                    e2e.sh
.agents/skills/typesafe-ai  how to write Jev questions; read it before changing classify/
```

## Rules

- `src/server/**` must not be imported by screens or `src/lib/`. Shared code goes in `src/shared/` and must
  not import Node or native modules.
- Audio never leaves the phone. Speech recognition runs on-device via `whisper.rn` in `src/lib/speech/`;
  keep web builds working via `*.web.ts` stubs.
- Classification degrades, it never guesses: missing key or API failure → `unclassified` plus a note.
  Question wording and thresholds live only in `classify/questions.ts`; follow the TypeSafe skill.
- API errors are `{ error: { code, message } }`. `message` is shown to elderly users: plain words, no
  jargon, say what to do next.
- UI: keep body text at least 21pt and tap targets at least 64pt, use colours from `src/lib/palette.ts`
  (both palettes must pass `test/theme.test.ts` WCAG AA checks), and give every control an accessibility label.
- Schema changes: edit `src/server/db/schema.ts`, run `bun run db:generate`, commit the migration.
- Tests never call the real Jev API unless opted in (`RUN_JEV_TESTS=1`). Use `setJevClient` as in
  `test/api.test.ts`.
