# DEMO.md — submission and pitch

## Round 1, today (30 Dec 2026)
1. [ ] Open the organisers' page: what exactly must be submitted, and by what time?
2. [ ] Merge `gaurav` into `main`. **Until then the main page of the repo shows the older version, which can't save sessions.**
3. [ ] Check that the repo opens in a private browser window.
4. [ ] Start the app and run one mock session.
5. [ ] Record 60–90 seconds:
   - 10 s: the problem in one sentence
   - 20 s: therapist changes the target and saves it
   - 30 s: patient session, then the summary
   - 10 s: the chart
   - 10 s: what comes next (AR arc, safety limit, alerts)
6. [ ] Say plainly in the video which parts are mock mode or sample data.
7. [ ] Submit and save the confirmation.

**Honest wording for today:** "Working webcam prototype. Live tracking is being tuned; the AR overlay is next." Don't claim headset support, clinical accuracy or legal compliance.

## Slides
[docs/slides/RehabXR-pitch.pptx](docs/slides/RehabXR-pitch.pptx): 12 slides with speaker notes and timings. To change them for good, edit `docs/slides/build_deck.py` and run it (needs `python-pptx`). Add the team name on slide 1 if the rules ask for it.

## Final pitch, 5 minutes (adjust to the official limit)
| Time | On screen | Say |
|---|---|---|
| 0:00 | One sentence | "Between two physio visits, nobody knows whether the exercise was done, or done right." |
| 0:30 | Therapist list | "Dr. Priya opens her day. Meena needs attention, and here is why." |
| 1:00 | Ramesh, Plan tab | "Two exercises, in her order. Target 120°, never past 135°. Saved." |
| 1:20 | **A judge does 3 reps** | "The target is drawn around your own shoulder. Bend your elbow and see what happens." |
| 2:40 | Finish; **ask before ticking "Save movement replay"**; save | "Pain, reach and form. No video was stored." |
| 3:00 | Dashboard, Play, "Open report" | "Dr. Priya sees it now, and can replay the movement. These are joint positions; no video exists." |
| 3:20 | Plan tab, then the patient's Today | "Several exercises, days and a pause. The patient sees what is left today." |
| 3:40 | Slide 11, what we checked | The measured error if row D of TEST-PLAN is done; otherwise "not yet measured" |
| 4:10 | Business | "Clinics subscribe; patients use the laptop they already have." |
| 4:40 | Next step | "A pilot with one clinic, comparing against a goniometer." |

Ask the judge first: "Any shoulder or arm pain? Please stop whenever you like." If yes, a team member does the reps.

## Backup video, 90 seconds
Record the screen with sound (Windows: Win+Alt+R in the browser), 1920×1080, notifications off. Sample patients only; ask anyone who appears on camera first.

| Seconds | Show | Say |
|---|---|---|
| 0–10 | Slide 1 | "Physiotherapy at home that the therapist can see." |
| 10–20 | Therapist list | "Meena needs attention: pain rose, reach dropped." |
| 20–30 | Ramesh, Plan tab | "Two exercises. Target 120°, safe limit 135°." |
| 30–55 | Camera exercise with the demonstration beside it, 3 reps, then one with a bent elbow | "She shows it; the target is on my own shoulder." |
| 55–65 | Finish: pain, tick the replay box, save | "No video is stored." |
| 65–80 | Ramesh: Play, then Open report | "The therapist can replay and print it." |
| 80–90 | Hand exercise: open with one finger bent, then all of them | "It checks each finger while the hand opens." |

Copy the file to the laptop **and** a USB stick, and play it once from the stick.

## Likely questions
| Question | Answer |
|---|---|
| Is this really XR? | The arc, target and ghost arm are fixed to the patient's body in live video, so it is camera-based AR. Headsets are a later option |
| How accurate is it? | Give the measured number and how many readings. Name the limit: one camera, correct standing position |
| Can it hurt someone? | It never raises a target by itself, warns at the safe limit and asks about pain. It supports a therapist and doesn't replace one |
| What about privacy? | No video leaves the browser or is saved. Joint positions are saved only if the patient agrees |
| Why not YouTube or paper? | They can't see the patient or tell the therapist anything |
| Is this clinically validated? | No. That is the next step |

## Before the demo and between judges
Reset on the **morning of the demo**. The sample dates count back from the reset; two days later all three patients show "No session for 3 days".

```powershell
npm run reset
```
Puts Ramesh, Meena and Arjun back to their starting history. Then reload the page. It touches only those three, and also deletes the movement the last judge saved. If no judge agrees to a recording, play one of Meena's sample sessions and say it is a sample.

## Stage kit
- Laptop and charger, external webcam, tape for the standing spot, plain background
- Notifications off, Windows updates paused, browser zoom at 100%
- Double-click `start-demo.cmd`; the app opens at http://127.0.0.1:5000. Keep its window open
- Choose Female or Male under the demonstration for each sample patient beforehand
- Allow the camera **before** going on stage: the address is new, so the browser asks once
- Start each exercise once beforehand. Nothing is downloaded: Wi-Fi may be off
- If tracking fails for 10 seconds: switch to mock mode and say so. If the laptop fails: play the video from the USB stick
