# ROLLBACK.md — undo safely

Look before undoing:
```powershell
git status --short
```
```powershell
git log --oneline -10
```

## Save work first (always safe)
Shelve everything, including new files:
```powershell
git stash push -u -m "before rollback"
```
Bring it back:
```powershell
git stash pop
```

## One file rewritten badly, not committed
Discards your edits to that file:
```powershell
git restore -- client/src/components/PoseTracker.jsx
```
Or take it from a known good commit:
```powershell
git restore --source=ee40e2c -- client/src/components/PoseTracker.jsx
```

## Bad commit (pushed or not)
Adds a new commit that undoes it; history stays:
```powershell
git revert <hash>
```

## Bad merged pull request
```powershell
git revert -m 1 <merge-hash>
```

## Try an old version without touching your branch
```powershell
git switch -c check-old ee40e2c
```

## Lost a commit
```powershell
git reflog
```

## Needs explicit approval
`git reset --hard`, `git clean -fd`, `git push --force`. They can destroy your work or your teammate's.
