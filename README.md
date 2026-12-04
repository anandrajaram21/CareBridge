<div align="center">

<img src="assets/images/icon.png" width="88" alt="CareBridge icon">

# CareBridge

**Older people ask for help by speaking, in their own language.**

One Expo app with its own API: speech is transcribed and translated **on the phone** with `whisper.rn`,<br>
then sorted into food, medicine, transport, household or personal care with Jev.

[![CI](https://github.com/anandrajaram21/CareBridge/actions/workflows/ci.yml/badge.svg)](https://github.com/anandrajaram21/CareBridge/actions/workflows/ci.yml)
[![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo)](https://docs.expo.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Bun](https://img.shields.io/badge/Bun-1.4-f9f1e1?logo=bun&logoColor=black)](https://bun.sh)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

<img src="docs/screenshots/ask-for-help.png" alt="Ask for help screen with a large warm record button" width="240">
<img src="docs/screenshots/history.png" alt="Request history with step indicators and original transcript" width="240">
<img src="docs/screenshots/request-dark.png" alt="A spoken Hindi request translated to English in warm dark mode" width="240">

</div>

---

## Quick start

Requires [Bun](https://bun.sh) 1.2+, Node 22.13+ (for `expo serve` / `node:sqlite`), and Xcode or
Android Studio for a development build. Because `whisper.rn` runs natively on the device, **Expo Go
cannot run speech recognition** — use a dev build (`bun run ios` or `bun run android`).

```sh
git clone https://github.com/anandrajaram21/CareBridge.git
cd CareBridge
bun install
cp .env.example .env     # optionally set TYPESAFE_API_KEY (see below)
bun run ios              # builds the dev client, starts Metro + API routes, opens the simulator
```

The dev server is both the app bundler and the API server, so there is nothing else to start. The SQLite
database is created and migrated at `data/carebridge.db` on the first request.

On first launch, the app downloads the on-device Whisper model (`ggml-small-q5_1.bin`, ~190 MB) once
with a resumable progress screen. After that, speech recognition works offline on the phone.

### Sorting requests with Jev (optional)

Requests are classified on the server by [Jev](https://docs.typesafe.ai) through the TypeSafe AI SDK.
Put your key in `.env` (Expo loads it for API routes only; it is never bundled into the app):

```sh
TYPESAFE_API_KEY=ts_...
```

Without a key everything still works: requests are saved as **Not sorted yet** (`unclassified`) and the app
shows a clear note saying automatic sorting is off. `GET /api/health` reports `"classification": "jev"` or `"off"`.

## Features

- **Private on-device speech.** `whisper.rn` runs Whisper small (5-bit quantized, ~190 MB) directly on the
  phone using the GPU/Neural Engine. Audio is never uploaded — only the English text and original-language
  transcript are sent to your server.
- **Sorted automatically.** One server-side Jev call answers five questions: is this a request for help,
  which category, does it fit any category, how urgent is it, and is it an emergency.
- **Emergency banner.** Requests describing a fall, chest pain and similar emergencies show a "Call 112" button.
- **Warm, accessible UI.** Cream, terracotta and sage palette (plus a deep warm-brown dark mode), Nunito
  typography, 21pt body text that scales with system settings, 64pt tap targets, a pulsing record button
  with live audio levels, friendly category illustrations, and WCAG AA contrast verified in tests.
- **Request history.** Every request with its category, step tracker (Sent → Seen → Done) and original
  transcript. People can mark requests done or cancel them themselves.
- **Type instead.** A text box for people who prefer typing, or when it's noisy (also works on web).

## How it works

```
iPhone / Android (whisper.rn, on-device)
  mic ──▶ 16 kHz mono WAV ──▶ Whisper small (q5_1) ──▶ language + transcript + English text
                                                          │ JSON only (no audio leaves phone)
                                                          ▼
                                            POST /api/requests ──▶ Jev (category, urgency, emergency)
                                                                       │
                                                                       ▼
                                                                    SQLite
```

| Path | What it does |
| --- | --- |
| [`src/app/`](src/app) | Screens (Expo Router): welcome/model download, sign in, sign up, ask for help, history, request detail, account, write |
| [`src/app/api/`](src/app/api) | API routes (`+api.ts`): auth, requests (text + on-device voice metadata), health |
| [`src/lib/speech/`](src/lib/speech) | On-device Whisper engine (`whisper.rn`), resumable model downloader, silence guard, speech context |
| [`src/lib/palette.ts`](src/lib/palette.ts) | Warm light/dark colour palettes and WCAG contrast helper |
| [`src/components/`](src/components) | Accessible UI primitives, pulsing record button & waveform, category illustrations, request cards |
| [`src/server/auth.ts`](src/server/auth.ts) | scrypt password hashing and opaque bearer session tokens |
| [`src/server/classify/`](src/server/classify) | Jev questions, pure answer interpreter, and graceful fallback client |
| [`src/server/db/`](src/server/db) | Drizzle schema and `node:sqlite` connection; migrations in [`drizzle/`](drizzle) |
| [`src/shared/`](src/shared) | Types and labels shared by app and server |
| [`test/`](test) | Vitest: API routes, classification, on-device speech pipeline, resumable downloader, WCAG contrast, opt-in live Jev |

**Auth.** Passwords are hashed with scrypt. Signing in returns a random 256-bit bearer token kept in the
iOS Keychain / Android Keystore (`expo-secure-store`); the database stores only its SHA-256, with a 30-day
expiry so sign-out revokes sessions immediately.

**Speech model.** Uses `whisper.cpp`'s `ggml-small-q5_1.bin` (~190 MB, pinned to a Hugging Face commit).
The downloader supports HTTP Range resume across restarts. Near-silent recordings are rejected before
running Whisper so the model doesn't hallucinate phrases on silence.

### Languages

Because the phone runs `whisper-small` directly:

- **English** transcribes accurately.
- **Hindi** transcribes and translates to English well (verified on-device with the bundled Hindi sample).
- **Tamil** transcribes well, though Whisper-small's direct Tamil-to-English translation can be unreliable.
- **Kannada** and lower-resource languages need a larger Whisper model than fits comfortably on a phone.

The original-language transcript is always saved alongside the English translation and shown under **You said**.

## Running a server

```sh
bun run build            # expo export: the web app plus a Node server bundle in dist/
bun run serve            # expo serve: serves dist/ including the API routes on port 8081
```

Export `TYPESAFE_API_KEY` (and any other settings from `.env.example`) in the shell running `expo serve`.
For a native build talking to a deployed server, set `EXPO_PUBLIC_API_URL`.

## Development

| Task | Command |
| --- | --- |
| Build & run iOS dev client | `bun run ios` |
| Build & run Android dev client | `bun run android` |
| Dev server (app + API) | `bun start` |
| Type check | `bun run typecheck` |
| Lint | `bun run lint` |
| Unit tests (Vitest, 2 workers) | `bun run test` |
| All of the above | `bun run check` |
| Real Jev test (needs `TYPESAFE_API_KEY`) | `bun run test:jev` |
| End-to-end against a running server | `bun run e2e [http://localhost:8081]` |
| New DB migration after schema change | `bun run db:generate` |

In development builds, the Ask for help screen includes a **Send sample recording (Hindi)** button that
runs the bundled Hindi clip through on-device Whisper, because simulator microphones are usually silent.
See [AGENTS.md](AGENTS.md) for codebase conventions.

## FAQ

<details>
<summary><b>Is any audio sent to a server or third party?</b></summary>

No. Speech recognition and translation happen entirely on the phone with `whisper.rn`. Audio never leaves
the device. Only the English text (and original-language transcript) is sent to your CareBridge server,
and to Jev for sorting when `TYPESAFE_API_KEY` is configured.
</details>

<details>
<summary><b>Why doesn't this work in Expo Go?</b></summary>

`whisper.rn` compiles `whisper.cpp` as a native module so it can use Apple's Metal GPU / Neural Engine
and Android's native acceleration. Expo Go only includes a fixed set of native modules, so CareBridge uses
an Expo development build (`bun run ios` / `bun run android`).
</details>

<details>
<summary><b>What happens when someone says nothing?</b></summary>

Near-silent recordings are rejected on the phone before Whisper runs, with a "We couldn't hear anything"
message. Whisper tends to invent sentences on silence.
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
