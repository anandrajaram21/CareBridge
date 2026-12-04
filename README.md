<div align="center">

<img src="assets/images/icon.png" width="88" alt="CareBridge icon">

# CareBridge

**Older people ask for help by speaking, in their own language.**

One Expo app with its own API: speech is transcribed and translated on the server with a local Whisper model,<br>
then sorted into food, medicine, transport, household or personal care with Jev.

[![CI](https://github.com/anandrajaram21/CareBridge/actions/workflows/ci.yml/badge.svg)](https://github.com/anandrajaram21/CareBridge/actions/workflows/ci.yml)
[![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo)](https://docs.expo.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Bun](https://img.shields.io/badge/Bun-1.4-f9f1e1?logo=bun&logoColor=black)](https://bun.sh)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

<img src="docs/screenshots/ask-for-help.png" alt="Ask for help screen with a large record button" width="240">
<img src="docs/screenshots/request-dark.png" alt="A request in Tamil, translated and sorted as food, in dark mode" width="240">
<img src="docs/screenshots/history.png" alt="Request history with statuses" width="240">

</div>

---

## Quick start

Requires [Bun](https://bun.sh) 1.2+, Node 22.13+ (the API uses the built-in `node:sqlite`), and Xcode or
Android Studio for a simulator, or the Expo Go app on a phone.

```sh
git clone https://github.com/anandrajaram21/CareBridge.git
cd CareBridge
bun install
bun run setup:model      # optional: downloads Whisper (~240 MB) now instead of on the first voice request
cp .env.example .env     # then set TYPESAFE_API_KEY (optional, see below)
bun run ios              # Metro serves the app and the API routes; opens the iOS simulator
```

The dev server is both the app bundler and the API server, so there is nothing else to start. The SQLite
database is created and migrated at `data/carebridge.db` on the first request.

### Sorting requests with Jev (optional)

Requests are classified by [Jev](https://docs.typesafe.ai) through the TypeSafe AI SDK. Put your key in
`.env` (Expo loads it for the API routes; it is never bundled into the app):

```sh
TYPESAFE_API_KEY=ts_...
```

Without a key everything still works: requests are saved as **Not sorted yet** (`unclassified`) and the app
shows a note saying automatic sorting is off. `GET /api/health` reports `"classification": "jev"` or `"off"`.

### Audio requirements

- The iOS app records 16 kHz mono WAV, which the server decodes in TypeScript. No extra tools needed.
- Other formats (m4a from Android, curl uploads) are converted with `ffmpeg` if it is on `PATH`, or
  macOS's built-in `afconvert`. On Linux, install ffmpeg (`apt install ffmpeg`) or set `FFMPEG_PATH`.
- The browser version converts its recording to WAV before uploading.

## Features

- **Speak in your own language.** Whisper detects the language, translates the request to English for
  volunteers and keeps the original words. See [Languages](#languages) for what works well.
- **Sorted automatically.** One Jev call answers five questions: is this a request for help, which
  category, does it fit any category, how urgent is it, and is it an emergency.
- **Emergency banner.** Requests that describe a fall, chest pain and so on show a "Call 112" button.
- **Built for older eyes and hands.** 21pt body text that scales with the system setting, 64pt tap
  targets, a 240pt record button, high-contrast colours in light and dark mode, and VoiceOver labels throughout.
- **Request history.** Every request with its category, urgency and status (waiting, done, cancelled).
  People mark requests done or cancel them themselves.
- **Type instead.** A text box for people who prefer typing, or when it's noisy.

## How it works

```
iPhone ──WAV──▶ POST /api/requests/voice ──▶ decode to 16 kHz mono ──▶ Whisper (local, ONNX)
                                                                         │ language + English translation
                                             SQLite ◀── store ◀── Jev: category, urgency, emergency
```

| Path | What it does |
| --- | --- |
| [`src/app/`](src/app) | Screens (Expo Router): sign in, sign up, ask for help, history, request detail, account |
| [`src/app/api/`](src/app/api) | API routes (`+api.ts`): auth, requests, voice upload, health |
| [`src/server/auth.ts`](src/server/auth.ts) | scrypt password hashing and session tokens |
| [`src/server/speech/whisper.ts`](src/server/speech/whisper.ts) | Whisper via `@huggingface/transformers`: language detection, translation, transcript |
| [`src/server/speech/decode.ts`](src/server/speech/decode.ts) | Upload to 16 kHz mono samples (WAV in TypeScript, others via ffmpeg/afconvert) |
| [`src/server/classify/questions.ts`](src/server/classify/questions.ts) | The questions Jev answers and how the answers become a category |
| [`src/server/classify/jev.ts`](src/server/classify/jev.ts) | The Jev client; degrades to `unclassified` without a key or on errors |
| [`src/server/db/`](src/server/db) | Drizzle schema and the `node:sqlite` connection; migrations in [`drizzle/`](drizzle) |
| [`src/shared/`](src/shared) | Types, labels and WAV helpers shared by app and server |
| [`test/`](test) | Vitest: API routes, classification, audio pipeline, opt-in model and Jev tests |

**Auth.** Passwords are hashed with scrypt. Signing in returns a random 256-bit bearer token that the app
keeps in the iOS Keychain (`expo-secure-store`); the database stores only its SHA-256, with a 30-day
expiry. The original backend used JWT access and refresh tokens. A single server with its own database
doesn't need stateless tokens, and opaque sessions can be revoked on sign-out.

**Speech model.** The default is `onnx-community/whisper-small` (8-bit, ~240 MB), the smallest Whisper
that handles Indian languages usably. Override it with `WHISPER_MODEL`. Weights download to `models/`
(git-ignored). The first voice request takes about 20 seconds on an M-series Mac while the model loads.
After that, a 5-second request takes a few seconds.

### Languages

Results from the test clips in this repo (synthesized speech, so real voices will vary):

| Language | `whisper-tiny` / `whisper-base` | `whisper-small` (default) | `whisper-small` + NLLB |
| --- | --- | --- | --- |
| English | correct | correct | (not used) |
| Hindi | wrong script or partly wrong | correct transcript, good translation | (not used: Whisper is better) |
| Tamil | rough transcript, unrelated translation | correct transcript, **unrelated translation** | correct translation |
| Kannada | detected as Bengali | garbled transcript | garbled (needs a better transcript) |

Whisper-small's own Tamil-to-English translation is unreliable. To fix that, set
`TRANSLATION_MODEL=Xenova/nllb-200-distilled-600M` (~880 MB, downloaded on first use or by
`bun run setup:model`). Non-English transcripts other than Hindi and Urdu are then translated by NLLB
instead. Either way, Jev also sees the original-language transcript, and the app shows it to the person
under "You said". Kannada needs a larger Whisper (`whisper-medium` or bigger) to transcribe properly.

## Running a server

```sh
bun run build            # expo export: the web app plus a Node server bundle in dist/
bun run serve            # expo serve: serves dist/ including the API routes on port 8081
```

`expo serve` reads configuration from the environment, so export `TYPESAFE_API_KEY` (and any other
settings from `.env.example`) in the shell that runs it.

For a native build that talks to a deployed server, set `EXPO_PUBLIC_API_URL`. Development builds don't
need it: they call the Metro dev server.

## Development

| Task | Command |
| --- | --- |
| Dev server (app + API) | `bun start` |
| Type check | `bun run typecheck` |
| Lint | `bun run lint` |
| Unit tests (Vitest, 2 workers) | `bun run test` |
| All of the above | `bun run check` |
| Real Whisper test (downloads the model) | `bun run test:model` |
| Real Jev test (needs `TYPESAFE_API_KEY`) | `bun run test:jev` |
| End-to-end against a running server | `bun run e2e [http://localhost:8081]` |
| New DB migration after editing the schema | `bun run db:generate` |

In development builds, the Ask for help screen has a **Send sample recording (Hindi)** button, because the
simulator microphone is usually silent. See [AGENTS.md](AGENTS.md) for codebase conventions.

## FAQ

<details>
<summary><b>Is any audio sent to a third party?</b></summary>

No. Audio goes only to your CareBridge server and is transcribed there. It isn't stored. Only the English
text (and the original-language transcript) is sent to Jev for sorting, and only when a key is set.
</details>

<details>
<summary><b>What happens when someone says nothing?</b></summary>

Recordings that are near-silent are rejected before Whisper runs, with a "We couldn't hear anything"
message. Whisper tends to invent sentences for silence. If Jev decides the words aren't a request for
help, the request is filed as "Other help" with a note asking the person to try again.
</details>

<details>
<summary><b>Where did the original CareBridge go?</b></summary>

See Credits. The 2023 app talked to a backend on Fly.io that no longer runs. This repo replaces the app,
the ML server and the backend with a single TypeScript project.
</details>

## Credits

CareBridge was built by **Team SlightScam** for the Yantra hackathon in 2023, on
the "Good health and well-being" track. This repo is a rewrite of these original projects:

- [anandrajaram21/CareBridgeApp](https://github.com/anandrajaram21/CareBridgeApp): the Expo / React Native app
- [anandrajaram21/CareBridgeML](https://github.com/anandrajaram21/CareBridgeML): the FastAPI Whisper + zero-shot classification service
- [Mr-Emerald-Wolf/yantra-backend](https://github.com/Mr-Emerald-Wolf/yantra-backend): the Go/Fiber backend (users, requests, auth)
- [HeavyScam/care-bridge-web](https://github.com/HeavyScam/care-bridge-web): the web frontend

The user and request model, the category labels and the request status flow come from those projects.

## License

[MIT](LICENSE)
