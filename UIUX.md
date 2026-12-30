# UIUX.md — design specification

**Direction (owner's choice):** calm, clinical, professional. **No purple, violet, indigo or lilac anywhere.**

## 1. The idea
A physiotherapist measures movement with a **goniometer**, a protractor with two arms. RehabXR draws a living one around the patient's own joint. That arc is the one memorable element; everything around it stays quiet.

It is also the shared language: the arc on the patient's body, the chart on the dashboard and the drawing on the report use the same marks for target, best reach and safe limit.

**Principles**
1. One instruction at a time. The patient is moving, not reading.
2. Numbers big enough to read from 2 m.
3. Colour is never alone; every state also has words or a shape.
4. No rushing: no countdowns, combos or red numbers for a slow day.
5. The dashboard answers "who needs me today?" first.

## 2. Colour
Rule: no colour with a hue from 240° to 330°. Contrast ratios below are calculated.

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `--ink` | `#12262B` | Text, dark camera panels | 15.7 on white |
| `--muted` | `#4A5F66` | Secondary text | 6.7 on white |
| `--line` | `#7C9096` | Input borders, axis lines | 3.3 on white |
| `--page` | `#F4F7F7` | Page background | |
| `--surface` | `#FFFFFF` | Panels | |
| `--brand` | `#0F766E` | Buttons, links, chart line | 5.5 with white text |

**Status colours** come in two versions. The bright PDF colours are too weak as text on white (the green reaches only 2.5), so they are used only over the camera.

| State | On camera or dark | Text on white | Always paired with |
|---|---|---|---|
| Good | `#10B981` | `#047857` | Tick, "Good form" |
| Near target (within 15°) | `#F59E0B` | `#B45309` | "Almost there" |
| Fix form / over limit | `#EF4444`, shapes and thick lines only | `#B91C1C` | Cross at the joint and an instruction |

Text over the camera is white on an `--ink` panel. The colours now scattered through `styles.css` get replaced by these variables.

## 3. Type
**IBM Plex Sans** for everything, bundled so it works offline. It looks engineered and precise without being cold, and its numbers are clear. Use tabular figures (`font-variant-numeric: tabular-nums`) so live angles don't jump sideways.

| Role | Size / line | Weight |
|---|---|---|
| Live angle and rep count | 72 / 72 | 600 |
| Patient instruction | 32 / 40 | 500 |
| Page title | 32 / 40 | 600 |
| Section title | 20 / 28 | 600 |
| Body, inputs, tables | 16 / 24 | 400 |
| Small note (dashboard only) | 14 / 20 | 400 |

Sentence case everywhere. Remove today's small all-capitals labels above headings. Nothing below 14px; nothing below 20px on the exercise screen.

## 4. Layout and components
- Spacing in steps of 4, 8, 12, 16, 24, 32, 48.
- Radius: 6 for inputs and buttons, 12 for panels, none on the full-width camera.
- Separate areas with space and background first, a line second. No decorative shadows or gradients.
- Text is left-aligned; only the live angle is centred on its joint.
- Buttons: 48px high on every screen, 64px on the exercise screen. One primary button per screen.
- Visible focus ring: 3px `--brand` with a 2px gap.
- Design for 1366×768 and 1920×1080. It must still work at 768px wide, and at 360 to 430px (Phase 10): one column, controls at least 44px, history as cards, Start kept in reach once it can be pressed. Phone rules go in `@media screen`, so printing is unchanged.

## 5. Screens

### 5.1 Patient: today
```
RehabXR                         Patient | Therapist        Ramesh ▾
--------------------------------------------------------------------
Good morning, Ramesh

Shoulder raise, right arm                    [ drawing: where to
8 reps to 120°. Do not go past 135°.           stand, side-on ]

How much pain do you feel right now?
[0][1][2][3][4][5][6][7][8][9][10]
No pain                      Worst pain

[ Start exercise ]      [ Check my range first ]
```
- **Range check:** "Range check", "2 of 3 reaches", no target ring or ghost arm, the safe limit stays. Then "Your best today is 96°. Now the exercise." and it starts by itself.
- **Hand grip:** "6 reps to 80% open.", a drawn hand, and on the camera a cyan hand with five fingertips and a curve showing where the four fingers should reach. A fingertip that gets there turns green, grows and shows a tick. No safe limit anywhere.
- Start stays off until pain is chosen; helper text says "Choose a pain score to start." Mock mode needs no score.
- "Not today" saves the day, then says "Saved. Your therapist can see this. Rest today." If saving fails: "Not saved. Please contact your physiotherapist yourself."
- At 7 or more: "Your pain is high today. Consider resting and contacting your physiotherapist." Buttons: "Not today" (primary) and "Continue anyway".

### 5.2 Patient: exercise (camera fills the screen)
```
+------------------------------------------------------------------+
| Rep 4 of 8                                              [ Stop ] |
|                              ( ) target 120°                     |
|                          .·´  |  safe limit 135°                 |
|                 you    .·  arc                                   |
|                  O---.·                                          |
|                 /|   98°                                         |
|                  |                                               |
|                                                                  |
|            Raise your arm toward the ring                        |
+------------------------------------------------------------------+
```
- Arc: thin track from rest to safe limit, filled to the current angle. The ring sits on the target; a short thick bar marks the safe limit; a small notch marks the personal best.
- The ghost arm moves at a calm pace, about 3 seconds up and 3 down, and fades once the patient follows it.
- The instruction area holds one sentence. Priority: over limit, form, position, encouragement.

| State | Arc | Words on screen and spoken |
|---|---|---|
| Getting ready | Hidden | "Turn sideways with your right arm nearest the camera" |
| Moving | White | "Raise your arm toward the ring" |
| Within 15° | Amber | "Almost there" |
| Target reached | Green, ring closes | "Good. Now lower slowly" |
| Bad form | Red cross at the joint | "Straighten your elbow" / "Stand tall" |
| Over limit | Red beyond the bar | "Lower your arm" |
| Tracking lost | Faded | "Step back so I can see your arm" |

**Phase 4, as built:** the camera fills the window with the numbers in the empty side bands (below the picture on narrow windows); the header is hidden while exercising and on the finish screen, so unsaved results can't be lost by accident.

**Changes made while building:** the live angle is in the bottom-left corner beside the rep count, not next to the joint (a moving number is hard to read from 2 m); Stop is bottom-right and camera status top-left, so the top of the picture stays clear; the instruction sits directly under the picture, not on it; reps are spoken as "Rep 4"; "Almost there" and "Good" are shown but not spoken.

### 5.3 Patient: finish
Pain question first, then the result in one sentence: "You completed 8 of 8 reps and reached 124°." Below it: best reach drawn on the arc, form accuracy, time, and what to improve. A checkbox, "Save movement replay (joint positions, no video)", is off by default and hidden when nothing was recorded. Primary button: "Save session". Then "Session saved".

Stopping early uses the same screen with "You completed 5 of 8 reps". No blame.

### 5.4 Therapist: patients
```
Patients
Needs attention
  Meena, 61     Stroke            Pain rose from 3 to 7 yesterday      [Open]
On track
  Ramesh, 52    Frozen shoulder   124°, 9° more than last week         [Open]
  Arjun, 34     Post-surgery      88°, under his 90° limit             [Open]
Sample patients for demonstration
```
A list sorted by urgency, not a grid of cards. Each row gives the reason, not only a coloured dot.

### 5.5 Therapist: one patient
```
< Patients    Ramesh, 52, frozen shoulder            [ Open report ]

! Best reach dropped 12° compared with the last 3 sessions.

Best reach per session (large chart)         Exercise plan
  line = best reach                          Exercise  [Shoulder raise v]
  dashed = target                            Arm       (Left) (Right)
  thick edge = safe limit                    Target    [120]°
                                             Safe limit[135]°
Current reach 124°                           Reps      [8]
Average form 93%                             [ Save plan ]
Sessions this week 4                         Suggestion: 125°. [Use 125°]

Date      Exercise       Reach  Reps  Form  Pain   Replay
30 Dec    Shoulder raise 124°   8/8   95%   3 to 2  [Play]
```
- "Use 125°" fills the form; the therapist still presses "Save plan". The patient screen shows no button that changes the plan.
- The chart uses real dates and a 0–180° axis.

### 5.6 Report (one A4 page)
Name, condition, period; the plan; chart; table of the last 10 sessions; alerts; space for the therapist's notes. Footer: "Prototype measurements from a webcam. Not a clinical assessment." Sample patients are marked "Sample data". It always uses the saved plan, never values typed but not saved.

### 5.7 Replay
Skeleton on a plain background with play, pause, scrub and speed (0.5×, 1×). The angle and any form errors appear on the timeline. A slider turns the view. Form errors are triangles, passed limits squares. Label: "Joint positions only. No video was recorded.", or "Sample movement, not a recording." for sample sessions.

### 5.8 Phase 10: programme, tabs and progress
- **Therapist, one patient:** alerts and "Mark as reviewed" on top, then tabs Overview, Plan, History, Notes. Plan: exercises in order (Edit, Up, Down, Remove, Add), exercise days, Pause, changes. Notes: the message to the patient, marked "the patient sees this", above the private notes.
- **Patient, Today:** greeting and "My progress", the therapist's message, today's exercises as a row (✓ done, → now, ○ to do), then as before. Paused and rest days say so in words.
- **Finish:** an optional comment; after saving, "Next: <exercise>" unless pain is 7 or more.
- **My progress:** last 7 days, reach and target chart (no safe limit), past sessions.

## 6. Empty and error states
| Situation | Text | Action |
|---|---|---|
| No sessions | "No sessions yet. They appear here after the patient saves one." | |
| Camera blocked | "The browser is blocking the camera. Allow it from the camera icon in the address bar." | Try again / Use mock mode |
| Camera busy | "Another app is using the camera. Close it and try again." | Try again |
| Save failed | "Session not saved. Your results are still here." | Try again |
| Bad plan | "The target can't be higher than the safe limit." | Beside the field |

## 7. Voice
English and calm; cues during movement are five words or fewer. The same cue repeats no sooner than every 5 seconds. Safety cues must interrupt everything else; today `voiceCues.js` can hold one back for up to 2.5 seconds (B-013). A mute button is always visible, and every spoken cue also appears on screen.

## 8. Motion
Things move because the patient moves. The one set piece is the ring closing when the target is reached (400 ms). No page-load animation, bouncing or confetti. With `prefers-reduced-motion`, the ghost arm becomes a still outline and the ring changes colour without moving.

## 9. Accessibility checklist
- [ ] Everything works by keyboard; dialogs hold focus and return it
- [ ] Text contrast at least 4.5, shapes at least 3
- [ ] Every state is understandable in greyscale
- [ ] Pain scale is a labelled radio group
- [ ] Chart has a table with the same data
- [ ] Usable with one hand

## 10. Demonstration, notes and practice patients (Phase 9)
- **Exercise:** a person in the left column, labelled "Demonstration", "Go at your own pace.", Female / Male. "Hide demonstration" gives the camera its full width back.
- **Today:** one tinted line of progress under the plan.
- **Therapist:** a Notes box under the plan ("only for the therapist"); "Add practice patient" above the list; "Remove patient" asks once more, by name.
