# CHECKLIST.md — prove it before approving a diff

Paste real output in the pull request. "Looks right" is not evidence.

## 1. Every change
```powershell
git status --short
```
```powershell
git diff
```
- [ ] Only files the task needs; none from CONSTRAINTS.md
- [ ] No secrets, `console.log` of patient data, or new dependency missing from DEPENDENCIES.md

## 2. Build and API
```powershell
cd client; npm ci; npm test; npm run build
```
- [ ] Build succeeds (a warning about a chunk over 500 kB is expected)

```powershell
cd server; npm ci; npm start
```
In a second terminal:
```powershell
curl.exe -i http://localhost:5000/api/health
```
- [ ] 200 with `MONGO_URI` set, 503 `database-unavailable` without
- [ ] With no MongoDB, GET routes return labeled sample data; writes return 503

## 3. Patient view (`cd client; npm run dev`, open http://localhost:5173)
- [ ] No console errors
- [ ] Mock mode: rings move, reps count
- [ ] Camera: permission prompt, skeleton follows you, "Turn off camera" turns the camera light off
- [ ] Deny the camera: clear message, mock mode still works
- [ ] Voice cues speak and don't repeat nonstop

## 4. Therapist view
- [ ] Without the API: chart shows and says SAMPLE DATA
- [ ] With the API and DB: save a goal, reload, goal persists

## 5. By area
- [ ] **Angle or rep logic:** a `node:assert` check covers it; arm down near 0°, horizontal near 90°, overhead near 180°
- [ ] **API:** valid request succeeds; missing and wrong-type fields return 400
- [ ] **Data contract:** ARCHITECTURE.md updated
- [ ] **UI:** readable from 2 m and at phone width

Phones need HTTPS: the camera won't open over `http://<LAN IP>`.

## 6. Approve
- [ ] Unticked boxes are listed with the reason
- [ ] HANDOVER.md, DIFFS.md, ROADMAP.md updated
