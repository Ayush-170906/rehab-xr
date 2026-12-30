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
| vite (dev) | ^6.0.7 | dev server, build |
| @vitejs/plugin-react (dev) | ^4.3.4 | React support |
| tailwindcss, postcss, autoprefixer (dev) | ^3.4.17, ^8.4.49, ^10.4.20 | CSS pipeline |

## server/
| Package | Range | For |
|---|---|---|
| express | ^4.21.2 | API |
| mongoose | ^9.13.7 | MongoDB |
| cors | ^2.8.5 | CORS |
| dotenv | ^16.4.7 | env file |

## Built in, no install
Web Speech API, `node:assert`, `node:test`, `fetch`.

## Adding one
1. Check the platform or an existing package can't do it.
2. Confirm the exact name on npm: `npm view <name> name version repository`.
3. Get approval, install, add a row here and a reason in DECISIONS.md.

## Proposed, not approved
| Package | For | Task |
|---|---|---|
| `@fontsource/ibm-plex-sans` (6.0.1, OFL-1.1) | Offline font | R-42 |

Not needed: PDF packages (print to PDF), `@react-three/xr` (Three.js has WebXR built in).
