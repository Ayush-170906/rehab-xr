# TEST-PLAN.md — proof that it works

Write real numbers here, including bad ones. An empty cell means "not tested", never "fine".

**2026-12-30:** the Phase 1 code is built, but no camera row has been measured. The "Starting point" can still be measured by running commit `6beb4f9`.

## 0b. Before the final: the 30-minute list
Start with `start-demo.cmd` (http://127.0.0.1:5000). Healthy person only.

| # | Do | Pass | Result |
|---|---|---|---|
| A | Restart the laptop, Wi-Fi off, double-click `start-demo.cmd`, one full session, save, open the report | Everything works, and you hear the voice | |
| B | Rows 12, 14 and 15 below: pain alert, replay, report as PDF | As written there | |
| C | Rows 16 and 17 below: ten grips; hand ratio flat and fist | 10 counted | |
| D | Raise arm forward at 45°, 90°, 135° against a protractor or a phone angle app: add `?debug=1`, "Measure in 5 seconds" | Within 10° | |
| E | 10 good reps, then 2 past the safe limit | 10 counted, 2 warnings | |
| F | Ask someone "who needs you today?" on the therapist screen | Right answer within 5 seconds | |

## 0. Combined camera check (Phases 1 to 3, about 30 minutes)
Healthy person only, safe limit well inside their comfortable range. Run `npm run reset` first, choose a sample patient, press Start exercise. Afterwards: one session as each of the three patients. Laptop plugged in, Chrome or Edge, http://127.0.0.1:5000/?debug=1. Change exercise in the Therapist Dashboard and press "Save plan".

**Owner's try, 2026-12-30** (not a substitute for the rows below, which need numbers):

| Exercise | Reps | Best | Form accuracy | Form errors | Over limit |
|---|---|---|---|---|---|
| Raise arm forward | 8/8 | 132° | 94% | 19 | 0 |
| Raise arm forward | 8/8 | 134° | 97% | 7 | 0 |
| Bend elbow | 8/8 | 144° | 100% | 0 | 7 |

**Owner's hand try, 2026-12-30 18:46** (real camera, before the finger ticks): "Open and close hand", right hand, 8 of 8 reps, 100% open, 30 s.

| # | Do | Pass | Result |
|---|---|---|---|
| 1 | 30 s of slow raises side-on, press "Copy row" | 25 or more poses per second | |
| 2 | Phone slow-motion film of arm and screen | 150 ms or less | |
| 3 | Hold 45°, 90°, 135° (elbow: 45°, 90°, 120°) with a protractor, per exercise ("Measure in 5 seconds") | Within 10° | |
| 4 | 10 good reps of each exercise | 10 each | |
| 5 | 5 bad-form and 5 short reps of each | 0 each | |
| 6 | Limit 15° above target: 10 normal reps, then 2 past the limit | 0 false warnings, then 2 immediate ones | |
| 7 | Lean on purpose; stop after 5 of 8 | "Stand tall"; saved as 5 of 8 | |
| 8 | Hold still at rest, then move slowly for 1 minute | Arc stays on the joint; no visible shaking | |
| 9 | Reach the target in each exercise with each arm | Hand is inside the ring, on the correct side | |
| 10 | Walk out of the picture and back | Arc fades, then returns; no frozen target | |
| 11 | A person who has never seen the app does 3 reps, no help | Finished; note where they hesitated | |
| 12 | As Ramesh: pain 2 before, exercise, pain 6 after, save. Open Therapist | Ramesh is under "Needs attention" with "Pain rose from 2 to 6" | |
| 13 | Time someone who has not seen the therapist screen: "who needs you today?" | Right answer within 5 seconds | |
| 14 | Exercise as Ramesh, tick "Save movement replay", save. Open Therapist, Ramesh, press Play on the top row | The skeleton moves like you did, at the same speed; the highest angle matches the saved reach | |
| 15 | "Open report", then "Print or save as PDF" in Chrome | One A4 page, nothing cut off | |
| 16 | As Meena: therapist picks "Open and close hand", left. Do 10 slow grips | 10 counted | |
| 17 | Open `?debug=1`; note the hand ratio for a flat hand and a fist | Flat about 1.8 or more, fist about 1.0 or less | |
| 18 | Show the other hand, then the back of the hand | It asks for the right one and counts nothing | |
| 19 | "Check my range first" with an arm exercise | Best of 3 shown, then the exercise starts by itself | |
| 20 | Hand exercise, `?debug=1`: note the five finger numbers for a flat hand and a fist | Flat: about 1.2, 1.85, 1.95, 1.85, 1.55 or more; fist: about 0.5, 1.0, 1.0, 1.0, 1.0 or less | |
| 21 | Open the hand with one finger bent | That finger stays without a tick; the others tick | |
| 22 | Move the hand left, then right | The drawing moves with it and stays on the fingers | |

**Owner's check, 2026-12-30:** all four exercises and the finger ticks tried with a real camera and "work properly", judged by eye. No numbers were recorded, so every table cell below stays empty until measured. This was before the Phase 9 screens.

| # | Do (Phase 9) | Pass | Result |
|---|---|---|---|
| 23 | One arm exercise with the demonstration shown, then hidden | Feels equally quick | |
| 24 | Someone new copies the figure, arm and hand | Right arm, right way to stand, no explanation | |
| 25 | Two exercises in a row with a real camera: finish, save, press "Next" | The second starts with its own target and limit | Passed (owner, 30 Dec; no numbers recorded) |
| 26 | After row 25, open the therapist's list and that patient | "2 of 2 done today"; both sessions in History | Passed (owner, 30 Dec) |
| 27 | "Arm backwards", side-on: 8 reps back, then raise the arm forward | 8 counted going back, none going forward | Works (owner's report, 30 Dec; no numbers recorded) |
| 28 | "Thumb to fingertips": 8 touches, each hand | 8 counted, the next finger named each time | Works (owner's report, 30 Dec; no numbers recorded) |
| 29 | Slide the thumb from finger to finger without opening | Nothing counted | Works (owner's report, 30 Dec; no numbers recorded) |
| 30 | "Hand to mouth", side-on: 8 reps with the hand to the mouth | 8 counted | Works (owner's report, 30 Dec; no numbers recorded) |
| 31 | Bend the elbow fully with the hand away from the mouth | Nothing counted | Works (owner's report, 30 Dec; no numbers recorded) |
| 32 | "Shoulder shrug", facing: 8 full shrugs, near the camera and then 2 m away | 8 counted both times; the line sits where the shoulder goes | Works (owner's report, 30 Dec; no numbers recorded) |
| 33 | Nod, look down and turn the head without shrugging | Nothing counted | Works (owner's report, 30 Dec; no numbers recorded) |
| 34 | Set a 3 s hold, then reach and lower at once, 3 times | Nothing counted | Works (owner's report, 30 Dec; no numbers recorded) |
| 35 | The same with 3 s held at the top, 5 times | 5 counted; the countdown is shown and "Hold" spoken | Works (owner's report, 30 Dec; no numbers recorded) |
| 36 | Start each exercise standing wrong, then step into the outline | It turns green and goes; standing in it is accepted | Works (owner's report, 30 Dec; no numbers recorded) |
| 37 | The outline with the laptop at demo distance | It is where a person naturally stands | Works (owner's report, 30 Dec; no numbers recorded) |

## 1. Tracking speed (Phase 1)
Same laptop, plugged in, same room and light. 30 seconds each, from the developer panel (R-27).

| Date | Change | Resolution | Poses per second | Processing time (ms) | Movement to screen (ms) |
|---|---|---|---|---|---|
| | Starting point | | | | |
| | Hand model off (R-29) | | | | |
| | 640×480, one pose per frame (R-30) | | | | |
| | Fewer re-renders (R-31) | | | | |
| | One Euro filter (R-32) | | | | |

**Movement to screen:** film your arm and the laptop screen together in phone slow motion. Count frames between your arm starting and the drawn arm starting. At 240 fps, one frame is about 4 ms.

## 2. Angle accuracy (R-19)
A second person holds a protractor or goniometer at the joint. Hold each angle for 3 seconds; repeat 3 times and write the average.

| Exercise | Stand | True | 2D | 3D | Better error |
|---|---|---|---|---|---|
| Shoulder flexion | Side-on | 45° | | | |
| | | 90° | | | |
| | | 135° | | | |
| Shoulder abduction | Facing | 45° | | | |
| | | 90° | | | |
| | | 135° | | | |
| Elbow flexion | Side-on | 45° | | | |
| | | 90° | | | |
| | | 120° | | | |

Say in the pitch exactly what was measured: "average error of X° over N readings on one person".

## 3. Rep counting
| Exercise | 10 correct reps | 5 with bad form | 5 that stop short |
|---|---|---|---|
| Expected | 10 | 0 | 0 |
| Shoulder flexion | | | |
| Shoulder abduction | | | |
| Elbow flexion | | | |
| Hand grip | | n/a | |

## 4. Safety
Test on a healthy person, with a safe limit well inside their comfortable range.
Ticked rows were run on 2026-12-30 with a **pretend camera** (made-up body points): they prove the app's rules, not the camera's measuring. Voice was checked as a request to speak; nobody listened.

- [x] Passing the limit warns on screen and by voice, even right after another voice cue
- [x] No false warning in 8 reps at the target (10 real reps still to do: row E)
- [x] The rep over the limit gets no credit and is stored as an event
- [x] Pain of 7 or more shows the advice before starting
- [x] Stop works mid-rep and saves the finished reps
- [x] A target above the limit is refused by the form and by the API

## 5. Conditions
| Condition | Tracks? | Notes |
|---|---|---|
| Bright room | | |
| Dim room | | |
| Window behind the person | | |
| Loose or long sleeves | | |
| A second person walks past | | |
| 1.5 m away | | |
| 2.5 m away | | |

## 6. People (Phases 3 and 8)
3 to 5 healthy adults who have not seen the app. Don't help; write down where they stop.

| Person | Time to first rep | Finished without help? | Got stuck at |
|---|---|---|---|
| | | | |

Agree beforehand: they can stop at any time and no video is kept. Don't test on patients without a physiotherapist present.

## 7. Physiotherapist review (optional, R-50)
1. Are the stand positions and form rules right for each exercise?
2. Are the alert thresholds sensible: pain up by 3, reach down by 10°, 3 days missed?
3. Which number would you look at first?
4. What would stop you from using this with a patient?

## 8. Offline and recovery
Ticked rows: 2026-12-30, pretend camera.

- [ ] Wi-Fi off, laptop restarted: full session, save, dashboard, report (row A. With all outside addresses blocked in Chrome, both real models loaded and ran)
- [x] Camera unplugged or blocked: clear message, mock mode works (unplugging was imitated by ending the camera track)
- [x] Database not answering: the app still opens with labelled sample data, a failed save keeps the results, and it reconnects by itself (imitated; the MongoDB service was not stopped)
- [x] Page refreshed mid-session: the app returns to a usable screen
- [x] A stranger on the same Wi-Fi can't open the API (the laptop's own network addresses are refused; not tried from a second device)

## 9. Automatic tests
```powershell
cd client; npm test
```
Every new rule in `utils/` needs a test, including one that should fail the rule.
