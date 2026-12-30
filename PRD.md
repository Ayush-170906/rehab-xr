# PRD.md — product requirements

RehabXR for Realms 2.0 (MED-01). Updated 2026-12-30 from the original PDF and the owner's answers. Where this differs from the PDF, this file wins; reasons are in [DECISIONS.md](DECISIONS.md).

Related: [TRD.md](TRD.md) (how), [UIUX.md](UIUX.md) (look and behaviour), [ROADMAP.md](ROADMAP.md) (when), [TEST-PLAN.md](TEST-PLAN.md) (proof), [DEMO.md](DEMO.md) (pitch).

## 1. Goal
**A laptop webcam becomes a guided arm-exercise coach for the patient and a progress record for the physiotherapist. No headset needed.**

The final is won if a judge can stand in front of the laptop, do three reps against a target drawn on their own body, and see the result on the therapist's screen within a minute.

## 2. Problem
- Home exercises are skipped or done badly, because nobody watches and progress is invisible.
- Physiotherapists see patients occasionally and rely on what patients report.
- XR rehab products usually assume a headset.

The PDF's figures (0.6 physiotherapists per 10,000 people, 50–71% non-adherence, market size) have **not been checked**. Find the source of each one before it goes on a slide (R-23).

## 3. Users
| User | Situation | Needs |
|---|---|---|
| **Frozen shoulder patient** (demo: Ramesh, 52) | Stiff, painful shoulder, slow progress | See small gains; never pushed past comfort |
| **Stroke recovery patient** (demo: Meena, 61) | One weaker arm, tires quickly | Choose the arm, low targets, simple words, easy stop |
| **Post-surgery patient** (demo: Arjun, 34) | Must not pass a set angle | A clear maximum safe angle |
| **Physiotherapist** (demo: Dr. Priya) | 25+ patients a day | Set a goal in seconds; see who needs attention |

One product serves all three through the same settings: arm, exercise, target, maximum safe angle, reps.

## 4. Scope
**In:** eight exercises (four at first; four more added by the owner, 30 Dec), target drawn over the live camera, form checks, pain and safe-angle checks, demo patients, dashboard, alerts, printable report, 3D replay, English voice and text, everything running on one laptop.

Phone-size screens (360–430 px) are in scope since Phase 10; the app still runs only on the laptop.

**Out for the final:** accounts and login, real patient data, hosting, use from a real phone, other languages, native headset apps, diagnosis or treatment advice.

**Stretch:** WebXR view, tested only in an emulator because no headset is available.

## 5. Core journey
1. The therapist picks a patient and sets exercise, arm, target, safe limit and reps.
2. The patient sees today's exercise and rates pain from 0 to 10.
3. The app shows where to stand and checks the whole arm is visible.
4. An angle arc appears around the patient's own joint. They follow the ghost arm to the target ring and return.
5. Bad form pauses the rep and says how to fix it. Passing the safe limit warns at once.
6. At the last rep, or when the patient stops, they rate pain again and save.
7. The therapist sees the new point, any alert, a replay and a printable report.

## 6. Requirements
Priority: **Must** = no final without it. **Should** = planned. **Could** = first to be cut.
Status: Done / Part / New.

### Patient
| ID | Requirement | Accepted when | Priority | Status |
|---|---|---|---|---|
| FR-01 | Smooth, correct tracking | Meets the targets in section 7 on the demo laptop | Must | Part: owner reports lag and wrong readings |
| FR-02 | Position guide per exercise | Tells the patient to face the camera or stand side-on, and starts only when the needed joints are visible | Must | Done, not camera-tested |
| FR-03 | Choose the arm | Only the chosen arm is measured, even if the other one moves | Must | Done, not camera-tested |
| FR-04 | Shoulder flexion, shoulder abduction, elbow flexion | Each has its own angle, form rule, limits and instructions | Must | Done, not camera-tested |
| FR-05 | Angle arc, target ring and ghost arm over the camera image | They stay attached to the joint while the patient moves | Must | Done, not camera-tested |
| FR-06 | Form check | Bent elbow or leaning marks the joint, says the fix and pauses the rep | Must | Done, not camera-tested |
| FR-07 | Rep counting and automatic finish | 10 correct reps count as 10; 5 bad reps count as 0 | Must | Done in mock mode |
| FR-08 | Stop at any time | One large button ends the session and offers to save what was done | Must | Done, not camera-tested |
| FR-09 | Pain check | 0–10 before and after; both are stored | Must | New |
| FR-10 | Maximum safe angle | Passing it gives an immediate red state and "Lower your arm"; the rep doesn't count and the event is stored | Must | Done, not camera-tested |
| FR-11 | Session summary and save | Shows reps, best reach, form accuracy, errors, time, pain | Must | Done |
| FR-12 | Quiet encouragement | Personal-best mark on the arc and completed-rep marks; no timer, combo or score race | Should | Done, not camera-tested |
| FR-13 | Starting-range check | Three comfortable reaches show today's best range; the therapist still sets the target | Should | Built (optional) |
| FR-14 | Hand grip | Counts open and close cycles and shows opening in percent | Could | Built; camera check needed |

### Therapist
| ID | Requirement | Accepted when | Priority | Status |
|---|---|---|---|---|
| FR-20 | Demo patient list | Three sample patients, one per condition, clearly marked as sample | Must | Done |
| FR-21 | Set the exercise plan | Exercise, arm, target, safe limit, reps; a target above the safe limit can't be saved | Must | Done |
| FR-22 | Progress chart and history | Best reach against target per session, plus a session table | Must | Part |
| FR-23 | Key numbers | Current reach, average form accuracy, sessions this week | Must | New |
| FR-24 | Red-flag alerts | Rules in section 8; each alert shows the numbers behind it | Must | New |
| FR-25 | +5° suggestion | After two sessions at 90% or better; never above the safe limit; a person accepts it | Should | Done, not camera-tested |
| FR-26 | Progress report | One click opens a one-page report to print or save as PDF | Should | Built |
| FR-27 | 3D replay | Plays a session as a moving skeleton with play, pause and scrub; no video exists | Should | Built |

### Whole product
| ID | Requirement | Accepted when | Priority | Status |
|---|---|---|---|---|
| FR-30 | Works with Wi-Fi off | Full camera session, save, dashboard and report with no network | Must | Built; Wi-Fi-off check by the owner still to do |
| FR-31 | Mock mode | Demo continues without a camera; mock results are never saved | Must | Done |
| FR-33 | Demonstration | A male or female figure shows the exercise beside the camera picture; it can be hidden; it does not watch the patient | Should | Built |
| FR-34 | Therapist notes | Saved per patient and printed on the report; never shown to the patient | Should | Built |
| FR-35 | Practice patients | Add and remove made-up patients for demonstrations; never real people | Could | Built |
| FR-36 | Patient progress | Two short sentences on the Today screen; a lower reach is not pointed out | Should | Built |
| FR-37 | Programme | Up to four exercises in the therapist's order, exercise days, pause; the patient sees today's list and is offered the next | Should | Built; owner's camera check passed |
| FR-38 | Pain between exercises | The score after one exercise is the score before the next; at 7 or more the app advises stopping | Should | Built |
| FR-39 | Reviewed alerts | "Mark as reviewed" clears the list until a newer session raises an alert; the report still shows the alert | Should | Built |
| FR-40 | Change history | Each plan, order, day and pause change with date, old and new value; not who, as there is no login | Could | Built |
| FR-41 | Message to the patient | Shown on Today; separate from the private notes | Should | Built |
| FR-42 | Comment after exercise | One optional line, shown in the therapist's history | Could | Built |
| FR-43 | My progress | The patient's own chart, last 7 days and past sessions; no alerts, no lower reach pointed out | Could | Built |
| FR-44 | Phone-size screens | No sideways scrolling and controls at least 44 px at 360 to 430 px | Should | Built |
| FR-45 | Arm backwards (shoulder extension) | Only a backward reach counts; target and safe limit from 30 to 60°; elbow straight, no leaning | Could | Built; owner's camera check passed |
| FR-46 | Thumb to fingertips | One rep per touch, index to little and round again; the next finger is named; no form score | Could | Built; owner's camera check passed |
| FR-47 | Hand to mouth | Elbow bend that reaches the target only with the hand at the mouth; safe limit; a raised elbow or leaning is poor form | Could | Built; owner's camera check passed |
| FR-48 | Shoulder shrug | Lift in percent of the patient's own relaxed shoulders; a tipped head counts nothing | Could | Built; owner's camera check passed |
| FR-49 | Hold at the top | 0 to 10 seconds per exercise; the rep counts only after the hold; a small wobble keeps it, dropping away restarts it | Should | Built; owner's camera check passed |
| FR-50 | Body outline | A faint body or hand over the picture until the patient is in place, then green and gone | Should | Built; owner's camera check passed |
| FR-51 | Before and after | Two sessions of the same exercise and arm side by side on one clock; only saved replays and labelled sample movement | Could | Built |
| FR-32 | WebXR view | Opens in an emulator without breaking webcam mode | Could | Dropped (owner, Phase 7) |

## 7. Quality targets
| Measure | Target | Note |
|---|---|---|
| Tracking rate | At least 25 poses per second | From the PDF |
| Movement to screen | 150 ms or less, filmed and counted | The PDF says 50 ms, which a normal webcam and smoothing can't reliably meet |
| Angle error | Within ±5° goal, within ±10° minimum | Measured with a protractor or goniometer; publish the measured number, not the goal |
| Rep counting | 95% or better over 40 reps | |
| Readability | Main numbers readable from 2 m | |
| Setup | First rep within 60 seconds of choosing a patient | |

The PDF's "adherence above 80%" can't be shown in a hackathon. Pitch it as something a pilot would test.

## 8. Safety rules
These thresholds are **starting values proposed by the team, not clinical guidance**. Ask the physiotherapist to review them (R-19).

| Rule | Value | Result |
|---|---|---|
| Pain before is high | 7 or more | Advise not to start; the patient can still leave or continue knowingly |
| Pain rises | By 3 or more, or 7 or more after | Red flag |
| Over safe limit | Above the maximum safe angle | Immediate warning, no credit, event stored |
| Range drops | Best reach 10° or more below the average of the previous 3 sessions | Red flag |
| Sessions missed | None on the last 3 exercise days; none while paused | Reminder flag |

The app can warn a person; it can't physically stop a movement. It also can't warn while the person stands the wrong way, because it can't measure then. Never describe the safe limit as protection. Keep the prototype notice visible.

How the alerts work (Phase 5, owner's decisions of 2026-12-30):
- A patient who chooses "Not today" because of pain is saved as a skipped day and shown under "Needs attention".
- Passing the safe limit even once puts the patient under "Needs attention".
- "Mark as reviewed" hides alerts from sessions already on screen, and restarts the missed count. It never unblocks the +5° suggestion.
- Alerts look at every record of the patient's latest day, so a later, easier exercise can't hide a bad one. Missing pain never raises an alert.
- Days are calendar days. A skipped day does not count as a session.
- No higher target is suggested while a red flag is open, and only sessions at the current target, exercise and arm count.

## 9. Privacy
- No video or images are stored or sent.
- The 3D replay stores joint positions only, for 8 upper-body points (with the angle and form mark shown at that moment), and only when "Save movement replay" is on. A saved replay stays until its patient is reset; there is no button yet to delete one.
- Comments and messages are free text typed about made-up people. Don't type a real person's details.
- Everything stays in the database on the laptop.
- Demo and sample people only. Real patients need login, consent, deletion and a legal review first. Don't claim "DPDP compliant".

## 10. Risks
| Risk | Response |
|---|---|
| One webcam can't judge depth well | Stand side-on for flexion, face the camera for abduction; compare methods in Phase 1 |
| One main builder | Strict phases and a fixed cut order in ROADMAP.md |
| Judges ask "where is the XR?" | Target and measuring arc are anchored to the real body, live; WebXR as a stretch |
| Camera fails on stage | Mock mode, a recorded video, and a rehearsed switch |
| No physiotherapist available | Protractor test and honest wording |
