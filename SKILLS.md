# SKILLS.md — skills for this project

These are Claude Code skills/plugins installed per machine, not part of the repo. If yours is missing, or you use Codex or Antigravity, follow the "Without the skill" column.

| When | Skill | Without the skill |
|---|---|---|
| Planning a feature with open design choices | `superpowers:brainstorming` | Agree on behaviour and contract before coding |
| Multi-step roadmap task | `superpowers:writing-plans` | Write the steps down first |
| Angle, rep or scoring logic | `superpowers:test-driven-development` | Write a failing `node:assert` check, then the code |
| Any bug or odd behaviour | `superpowers:systematic-debugging` | Reproduce, find the root cause, then fix |
| Writing code | `ponytail:ponytail` | Smallest complete change, no unrequested extras |
| Before saying "done" | `superpowers:verification-before-completion` | Run CHECKLIST.md and report real output |
| Reviewing a diff | `code-review`, `ponytail:ponytail-review` | Read the full diff and every caller |
| API, auth or patient data changes | `security-review` | Check validation, access control, data exposure |
| Running the app to check a change | `run` | Follow CHECKLIST.md section 3 |
| Patient or therapist UI work | `frontend-design:frontend-design`, `design-skills:accessibility-audit` | Follow the Styling section of AGENTS.md |
| "How does this codebase fit together?" | `graphify` | Read ARCHITECTURE.md and FLOW.md |

A skill never overrides CONSTRAINTS.md.
