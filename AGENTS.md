# AGENTS.md

Guidance for AI coding agents (and humans) working in this repo. `CLAUDE.md` is a symlink to this file.
User-facing documentation lives in [README.md](README.md).

## What this is

CareBridge lets older people ask for help (food, medicine, transport, household, personal care) by
speaking in their own language. It is one Expo app with its backend in the same project as Expo Router
API routes (`src/app/api/**/+api.ts`):

- Auth: scrypt password hashes, opaque bearer session tokens (only their SHA-256 is stored).
- Speech: Whisper (`@huggingface/transformers`, ONNX, runs locally on the server) detects the
  language, transcribes, and translates to English. Optional NLLB stage for Tamil, Kannada and others.
- Classification: Jev via `@typesafe-ai/sdk`. Without `TYPESAFE_API_KEY`, requests are stored as
  `unclassified` with a note shown to the user.
- Storage: SQLite through Node's built-in `node:sqlite`, with Drizzle (`sqlite-proxy` driver).

Priorities: the elderly user's experience first (large text and targets, plain language, clear status),
then honesty (never guess a category the classifier didn't give), then simplicity (one codebase).

## Environment

- Bun for installs and scripts, Node 22.13+ for the server runtime (`node:sqlite`).
- Expo SDK 58. Expo changes between SDKs: check the versioned docs
  (`https://docs.expo.dev/versions/v58.0.0/`) instead of relying on memory. Add Expo packages with
  `bunx expo install <pkg>` so versions match the SDK.
- ESLint stays on v9: `eslint-plugin-react` (via `eslint-config-expo`) breaks on ESLint 10.
- `ios/` and `android/` are generated (CNG). Configure native behaviour in `app.json`.
- Model weights go to `models/` (or `MODELS_DIR`), the database to `data/` (or `DATABASE_PATH`). Both are
  git-ignored. Never commit weights, databases or `.env`.
- Keep the machine responsive: run one heavy process at a time (Metro, a simulator, or model inference).

## Commands

| Task | Command |
| --- | --- |
| Dev server (app + API routes) | `bun start` (`bun run ios` opens the simulator) |
| Type check | `bun run typecheck` |
| Lint | `bun run lint` |
| Unit tests (Vitest, max 2 workers) | `bun run test` |
| Pre-commit gate | `bun run check` |
| Real Whisper test (opt-in, slow) | `bun run test:model` |
| Real Jev test (opt-in, needs key) | `bun run test:jev` |
| Download model weights | `bun run setup:model` |
| Production bundle / serve | `bun run build` then `bun run serve` |
| E2E with curl against a server | `bun run e2e [base-url]` |
| New migration after schema change | `bun run db:generate` |

Run `bun run check` before every commit and do not commit if it fails. Run `bun run test:model` (alone)
when touching `src/server/speech/`.

## Architecture

```
src/app/                    Expo Router screens
  _layout.tsx               auth gate (Stack.Protected), theme, header styles
  sign-in.tsx, sign-up.tsx
  (tabs)/index.tsx          Ask for help: record button, DEV-only "send sample" button
  (tabs)/history.tsx        requests grouped by status
  (tabs)/account.tsx
  request/[id].tsx          one request: summary, mark done / cancel / reopen
  write.tsx                 typed request (modal)
  api/                      API routes (+api.ts): auth/{signup,login,logout}, me, requests,
                            requests/[id] (GET, PATCH status), requests/voice (multipart or raw audio), health
src/server/                 server-only code, imported only from API routes
  http.ts                   route() wrapper: HttpError → { error: { code, message } }, readJson + zod
  auth.ts                   scrypt, sessions, requireUser
  requests.ts               create (classify + store), list, get, set status, toHelpRequest
  classify/questions.ts     Jev questions + interpretAnswers (pure, unit-tested)
  classify/jev.ts           Jev client (injectable for tests), classifyRequest never throws
  speech/decode.ts          upload → 16 kHz mono Float32 (WAV in TS; ffmpeg/afconvert otherwise)
  speech/whisper.ts         model loading, silence guard, language detection, transcribe/translate
  speech/translate.ts       optional NLLB translation (TRANSLATION_MODEL)
  db/schema.ts, db/client.ts
src/shared/                 imported by both sides: types, labels, WAV codec
src/lib/                    client: api client, auth context, theme, token storage (.web variants)
src/components/             ui.tsx primitives, request-bits.tsx (cards, badges, summary)
drizzle/                    SQL migrations, applied automatically on first DB use
test/                       Vitest; *.model.test.ts and *.live.test.ts are opt-in
scripts/                    setup-model.mjs, e2e.sh
.agents/skills/typesafe-ai  how to write Jev questions; read it before changing classify/
```

## Rules

- `src/server/**` must not be imported by screens or `src/lib/`. Shared code goes in `src/shared/` and must
  not import Node or native modules.
- `@huggingface/transformers` is loaded with `createRequire` at runtime so Metro doesn't bundle ONNX
  Runtime's native addon. Keep it that way; import it only as a type elsewhere.
- Classification degrades, it never guesses: missing key or API failure → `unclassified` plus a note.
  Question wording and thresholds live only in `classify/questions.ts`; follow the TypeSafe skill.
- The global `fetch` in the app is `expo/fetch`. It cannot upload React Native `{ uri, name, type }` form
  parts; upload files as `expo-file-system` `File` objects (see `src/lib/audio-form.ts`).
- API errors are `{ error: { code, message } }`. `message` is shown to elderly users: plain words, no
  jargon, say what to do next.
- UI: keep body text at least 21pt and tap targets at least 64pt, use colours from `src/lib/theme.ts` (both
  palettes), and give every control an accessibility label.
- Schema changes: edit `src/server/db/schema.ts`, run `bun run db:generate`, commit the migration.
- Tests never call the real Jev API or load Whisper unless opted in. Use `setJevClient` and `vi.mock` of
  `@/server/speech/whisper` as in `test/api.test.ts`.
