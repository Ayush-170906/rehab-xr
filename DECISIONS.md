# DECISIONS.md — why, not just what

Add an entry when picking a library or pattern: what, why, what was rejected.

## Inherited (reasons taken from the PDF spec)
| ID | Decision | Why |
|---|---|---|
| D-001 | React + Vite | Fast iteration, team familiarity |
| D-002 | MediaPipe Tasks Vision in the browser | No video leaves the device; no server streaming delay |
| D-003 | Three.js via React Three Fiber | 3D targets with a path to WebXR |
| D-004 | Web Speech API | Voice guidance with no dependency |
| D-005 | Express + MongoDB | Small JSON API for protocols and session logs |
| D-006 | Recharts | Ready-made responsive charts |

## Inherited, reason not recorded (ask the author)
| ID | What |
|---|---|
| D-050 | A second model (HandLandmarker) runs next to pose tracking. It is not in the PDF and costs frame rate |
| D-051 | Protocol and sessions use query parameters, not `/:id` as in the PDF. Code and README agree; keep them |

## Made now
| ID | Date | Decision | Why |
|---|---|---|---|
| D-060 | 2026-12-30 | `AGENTS.md` holds the AI rules; `CLAUDE.md` imports it | One copy for Claude, Codex and Antigravity |
| D-061 | 2026-12-30 | Branch from `main`, pull request back into `main` | README mentions an integration branch, but none exists |

## Accuracy (proposed, both devs to confirm)
| ID | Decision | Why |
|---|---|---|
| D-101 | `accuracy` = share of active-movement frames (arm above 30°) with the elbow at 160° or straighter. `formErrors` = separate bent-elbow episodes | Simple, explainable, testable (`utils/sessionSummary.js`) |
| D-102 | Mock sessions are never saved | Fake data must not appear on the patient's chart |

## Product decisions, 2026-12-30
"Owner" = answered by the project owner. "Proposed" = suggested by the AI; change it if you disagree.

| ID | Decision | By | Why |
|---|---|---|---|
| D-201 | Cover frozen shoulder, stroke and post-surgery | Owner | Same settings serve all three; one sample patient each |
| D-202 | English only, no login, laptop only, sample patients | Owner | Less to build and fewer things to fail on stage |
| D-203 | No headset available, so AR over the webcam is the XR mode; WebXR is a stretch | Owner / Proposed | The demo must not depend on missing hardware |
| D-204 | Calm clinical look, no purple | Owner | Trust and readability |
| D-205 | Main idea: a goniometer arc on the patient's own joint. No arcade scoring | Proposed (owner left the choice open) | Clinically meaningful, memorable, doesn't reward rushing |
| D-206 | IBM Plex Sans, bundled | Proposed | Professional, clear figures, works offline |
| D-207 | 3D replay stores 8 joint positions, only with consent. This relaxes the earlier rule that landmarks never leave the browser | Owner chose replay / consent proposed | Replay is impossible without them; no video is stored |
| D-208 | Movement-to-screen target 150 ms, not the PDF's 50 ms | Proposed | Webcam delay and smoothing make 50 ms unrealistic |
| D-209 | One Euro filter to replace the fixed smoothing | Proposed | The current one adds about 160 ms |
| D-210 | Report through the browser's print, no PDF package | Proposed | No dependency, works offline |
| D-211 | Alert thresholds in PRD section 8 | Proposed | Starting values; need a physiotherapist's review |
| D-212 | +5° suggestion is accepted on the therapist's screen, not the patient's | Proposed | The patient shouldn't change the plan |

## Phase 1, 2026-12-30
| ID | Decision | By | Why |
|---|---|---|---|
| D-213 | Removed the hand model (recover from `47dabea` for hand grip) | Plan | No exercise used it and it shared the tracking loop |
| D-214 | Angles use the 2D picture, corrected for its shape; `?method=3d` compares | Proposed, **unmeasured** | Side-on, 2D reads correctly by calculation; confirm with a protractor |
| D-215 | While the patient stands wrong, 0° and the instruction are shown and nothing is recorded | Proposed | Wrong angles must not reach the saved session |
| D-216 | The position guide lost its averaging and hysteresis; each message settles in 1 s | Proposed | Simpler and testable |

## Phase 2, 2026-12-30
| ID | Decision | By | Why |
|---|---|---|---|
| D-217 | One exercise table, imported by browser and server | Plan | One set of rules and messages |
| D-218 | A plan without a safe limit gets target + 15° | Plan | Old plans keep working; a starting value, not guidance |
| D-219 | The patient gets the most recently saved plan; no `active` flag | Plan | Nothing extra to keep in step |
| D-220 | 3 readings in a row above the limit make an over-limit event; that rep earns nothing | Plan | One bad reading shouldn't raise an alarm |
| D-221 | A lean of up to 15° is allowed, measured against the person's own upright | Plan | Nobody stands perfectly straight |

## Phase 3, 2026-12-30
| ID | Decision | By | Why |
|---|---|---|---|
| D-222 | The target is drawn on the patient; the separate 3D panel is gone | Plan | The target has to be on the body |
| D-223 | The camera box takes the camera's own shape | Plan | The old box hid about a third of the picture |
| D-224 | Mock mode is a pretend patient on the camera path | Plan | The overlay can be tested and demoed without a camera |
| D-225 | Live angle, reps and Stop in the bottom corners; instruction under the picture | Proposed while building | They covered the arc or the hanging arm |
| D-226 | The personal-best mark ignores sessions that passed the safe limit | Plan | It must not reward an unsafe reach |

## Phase 4, 2026-12-30
| ID | Decision | By | Why |
|---|---|---|---|
| D-227 | IBM Plex Sans, bundled; colours as variables checked by a test | Owner approved the package | Same look offline; no purple |
| D-228 | `styles.css` was rewritten as a whole | Plan | Nearly every line changed |
| D-229 | Three sample patients, reset only by `npm run seed`, on a local database only | Owner chose a command | Nobody can press it by accident |
| D-230 | The owner's earlier sessions stay in the database, no longer shown | Owner | Proof of the first camera tests |
| D-231 | The camera starts only when Start is pressed | Plan | No surprise camera; voice is allowed after a click |

## Phase 5, 2026-12-30
| ID | Decision | By | Why |
|---|---|---|---|
| D-232 | "Not today" because of pain is saved and shown to the therapist | Owner | Otherwise nobody knows about the worst days |
| D-233 | Passing the safe limit once puts the patient under "Needs attention" | Owner | It matters most after surgery |
| D-234 | Alerts look at every record of the latest day | Plan | A later, easier exercise must not hide a bad one |
| D-235 | The "No session" reminder ignores skipped days | Proposed while building | A skip is not a session |
| D-236 | List order: red flags, couldn't load, reminders, on track | Proposed while building | A failed load must never read as "On track" |

## Phase 6, 2026-12-30
| ID | Decision | By | Why |
|---|---|---|---|
| D-237 | Sample sessions play a made-up movement, labelled "Sample movement, not a recording" | Owner | The replay can be shown before anyone has exercised |
| D-238 | The report is written for the therapist | Owner | Compact numbers and space for notes |
| D-239 | A replay also stores the angle and the form mark | Plan | An angle from 3D points would not match the saved reach |
| D-240 | Positions wait in memory until the patient ticks the box | Plan | The choice comes after the exercise; nothing is sent without it |
| D-241 | Lost tracking stays in the replay as empty time | Plan | Otherwise the movement would look faster than it was |
| D-242 | The skeleton has no head or hands | Plan | They are not recorded, so they are not drawn |

## Phase 7, 2026-12-30
| ID | Decision | By | Why |
|---|---|---|---|
| D-243 | WebXR is dropped | Owner | No headset; least demo value |
| D-244 | One opening scale for every patient, not each person's own flat hand | Plan | Otherwise everybody reaches 100% and progress is invisible |
| D-245 | Percent is stored in `maxAngle`; no `gripPercent` | Plan | One field, one path for charts and alerts |
| D-246 | No form score, safe limit, suggestion or replay for a hand | Plan | Nothing is judged, and finger positions must not be stored |
| D-247 | The range check is optional and saved with the session | Owner | The therapist sees it without slowing every demo turn |
| D-248 | Stopping during the range check saves what was reached | Proposed while building | Zeros would raise a false "reach dropped" alert |

## Phase 8, 2026-12-30
| ID | Decision | By | Why |
|---|---|---|---|
| D-249 | The model files are committed to the repo | Owner | Any clone works offline |
| D-250 | One process on `127.0.0.1:5000` serves app and API; CORS removed, other host names refused | Plan | One command, and nobody else can reach it |
| D-251 | Starting never resets the sample patients | Owner | A restart on demo day loses nothing |
| D-252 | Without `server/.env` the server uses the local database | Proposed while building | This laptop has no `.env`; the start command would have shown sample data only |
| D-253 | No figure for home-exercise adherence on the slides | Plan rule | The sources could not be opened |

## Five-finger overlay, 2026-12-30
| ID | Decision | By | Why |
|---|---|---|---|
| D-254 | Port the look of `main`'s hand overlay by hand, no merge; no second mirroring in code | Owner | `main` is the first commit; video and drawing share one CSS flip |
| D-255 | A tick per finger, shown live only; reps still count on the average | Owner / Plan | A lagging finger must not block a rep; no finger data is stored |
| D-256 | Overlay only in the hand exercise | Owner | Two models at once was a likely cause of the lag |
| D-257 | A new feature after "no new features" | Owner | To pitch large movements and fingers |

## Phase 9, 2026-12-30
| ID | Decision | By | Why |
|---|---|---|---|
| D-258 | Realistic male and female figures (Microsoft Rocketbox) instead of a stick figure | Owner | Easier to copy |
| D-259 | The body is chosen on screen, starting with female; never guessed from a name | Owner / Plan | A name does not say it |
| D-260 | The figure is on screen the whole exercise, hidden during a range check | Owner / Plan | A figure reaching the target would set a goal there |
| D-261 | No PIN or login | Owner | The app answers only this laptop |
| D-262 | Added patients are practice patients: sample, removable | Plan | No real people without login and consent |
| D-263 | A lower reach is never pointed out to the patient | Plan | That is for the therapist |

## Phase 10, 2026-12-30
| ID | Decision | By | Why |
|---|---|---|---|
| D-264 | Phone means phone-size screens on the laptop, not a real phone | Owner | No login or certificate to build before the final |
| D-265 | The patient's page has tabs: Overview, Plan, History, Notes | Owner | The one long page was 2,760 px on a phone |
| D-266 | A pause blocks exercising; a rest day only advises | Owner | A demo is never stuck on a rest day |
| D-267 | Pain is asked once first, then after each exercise | Owner | One question fewer per exercise |
| D-268 | The programme (order, days, pause) is on the patient record; settings stay in Protocol | Plan | No data to move |
| D-269 | Comments and messages are text, a change to "numbers only" in CONSTRAINTS | Owner | Asked for both directions |
| D-270 | A review clears the list only, never the report or the block on +5° | Plan | Seeing an alert doesn't make it safe |
| D-271 | A session with no reps leaves the exercise to do | Plan | Stopping at once is not doing it |
| D-272 | Two more exercises: Arm backwards and Thumb to fingertips | Owner | Completes the shoulder movements; fine finger control |
| D-273 | A backward reach is told from a forward one by the side of the body the elbow is on, using the nose for which way the person faces | Proposed while building | The angle alone is the same both ways |
| D-274 | One rep is one touch; fingers go index to little. Touching is 0.25 palm lengths or less, apart is 0.9 | Proposed while building | Starting values; adjust after camera checks |
| D-275 | Two more exercises: Hand to mouth and Shoulder shrug | Owner | An everyday movement, and the shoulder lift |
| D-276 | "At the mouth" is the wrist within 0.55 torso lengths of the nose; the elbow may rise 55° from the body | Proposed while building | Starting values |
| D-277 | A shrug is measured against the widest ear-to-shoulder gap seen; 30% less gap is 100% | Proposed while building | No calibration step, and it corrects itself. Starting values |
| D-278 | Hold at the top, body outline and before-and-after replay | Owner | Common in physiotherapy; the likeliest demo failure; shows progress at once |
| D-279 | A hold allows 5 degrees (or percent) of wobble, and the range check never asks for it | Proposed while building | Starting value |
| D-280 | The outline is drawn from the pretend patient | Proposed while building | A test proves the position check accepts that pose |
