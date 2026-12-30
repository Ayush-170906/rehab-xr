# DEPENDENCIES.md — approved packages only

Ranges are copied from each `package.json`; lockfiles pin exact versions. Install with `npm ci`.

## client/
| Package | Range | For |
|---|---|---|
| react, react-dom | ^18.3.1 | UI |
| @mediapipe/tasks-vision | ^0.10.22 | pose and hand tracking |
| three | ^0.172.0 | 3D |
| @react-three/fiber | ^8.17.10 | React renderer for three (v9 needs React 19; don't upgrade casually) |
| recharts | ^2.15.0 | charts |
| @fontsource/ibm-plex-sans | ^6.0.1 | bundled font, OFL-1.1 (approved 2026-12-30) |
| vite (dev) | ^6.0.7 | dev server, build |
| @vitejs/plugin-react (dev) | ^4.3.4 | React support |
| tailwindcss, postcss, autoprefixer (dev) | ^3.4.17, ^8.4.49, ^10.4.20 | CSS pipeline |

## server/
| Package | Range | For |
|---|---|---|
| express | ^4.21.2 | API |
| mongoose | ^9.13.7 | MongoDB |
| dotenv | ^16.4.7 | env file |

## Tracking model files (committed, `client/public/models/`)
Downloaded 2026-12-30 from `storage.googleapis.com/mediapipe-models`, approved by the owner. Apache-2.0, as stated on the model cards linked from Google's MediaPipe pages (`huggingface.co/litert-community`). Those cards rule out "life-critical decisions" and identity recognition.

| File | Bytes | SHA-256 |
|---|---|---|
| pose_landmarker_lite.task | 5,777,746 | `59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a` |
| hand_landmarker.task | 7,819,105 | `fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1` |

The tracking engine (WASM) is copied from the installed `@mediapipe/tasks-vision` into `client/public/wasm/` before each build.

## Demonstration figures (committed, `client/public/avatars/`)
`Male_Adult_01` and `Female_Adult_01` from [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), downloaded 2026-12-30 with the owner's approval. MIT licence, copy kept in `client/public/avatars/LICENSE-Rocketbox.md`. The FBX files are unchanged (521,472 and 609,152 bytes); the colour textures were shrunk from TGA to JPG/PNG. Loaded with `FBXLoader`, which is part of `three`.

## For documents only, not part of the app
`python-pptx` 1.0.2 builds `docs/slides/RehabXR-pitch.pptx` (approved with the Phase 8 plan; installed in a temporary environment).

## Built in, no install
Web Speech API, `node:assert`, `node:test`, `fetch`.

## Adding one
1. Check the platform or an existing package can't do it.
2. Confirm the exact name on npm: `npm view <name> name version repository`.
3. Get approval, install, add a row here and a reason in DECISIONS.md.

Not needed: PDF packages (print to PDF), `@react-three/xr` (Three.js has WebXR built in).
