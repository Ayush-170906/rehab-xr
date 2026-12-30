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

## Final pitch, 5 minutes (adjust to the official limit)
| Time | On screen | Say |
|---|---|---|
| 0:00 | One sentence | "Between two physio visits, nobody knows whether the exercise was done, or done right." |
| 0:30 | Therapist list | "Dr. Priya opens her day. Meena needs attention, and here is why." |
| 1:00 | Ramesh's plan | "Target 120°, never past 135°. Saved." |
| 1:20 | **A judge does 3 reps** | "The target is drawn around your own shoulder. Bend your elbow and see what happens." |
| 2:40 | Finish; **ask before ticking "Save movement replay"**; save | "Pain, reach and form. No video was stored." |
| 3:00 | Dashboard, Play, "Open report" | "Dr. Priya sees it now, and can replay the movement. These are joint positions; no video exists." |
| 3:40 | Accuracy table | "This is our measured error, on this laptop." |
| 4:10 | Business | "Clinics subscribe; patients use the laptop they already have." |
| 4:40 | Next step | "A pilot with one clinic, comparing against a goniometer." |

Ask the judge first: "Any shoulder or arm pain? Please stop whenever you like." If yes, a team member does the reps.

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
npm --prefix server run seed
```
Puts Ramesh, Meena and Arjun back to their starting history. Then reload the page. It touches only those three, and also deletes the movement the last judge saved. If no judge agrees to a recording, play one of Meena's sample sessions and say it is a sample.

## Stage kit
- Laptop and charger, external webcam, tape for the standing spot, plain background
- Notifications off, Windows updates paused, browser zoom at 100%
- App started and camera allowed **before** going on stage
- Start each exercise once beforehand, the hand one too: the models download on first use (the hand model took over a minute on a slow connection)
- If tracking fails for 10 seconds: switch to mock mode and say so. If the laptop fails: play the video from the USB stick
