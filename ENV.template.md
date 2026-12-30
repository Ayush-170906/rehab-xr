# ENV.template.md — settings and secrets

Only the server reads environment variables. The client has none, and no API keys are needed.

| Name | Required | Secret | What it is |
|---|---|---|---|
| `MONGO_URI` | No for the server; required by `npm run seed` | **Yes** if it contains a password | Address of the MongoDB database. Local: `mongodb://127.0.0.1:27017/rehabxr`. Atlas: copy the "Connect" string from the Atlas dashboard |
| `PORT` | No, defaults to 5000 | No | API port. If you change it, change the proxy in `client/vite.config.js` too |
| `CLIENT_URL` | No, defaults to `http://localhost:5173` | No | The single browser origin allowed to call the API |

## Setup
```powershell
cd server; Copy-Item .env.example .env
```
This overwrites an existing `.env`, so run it only once. Then edit `.env`.

## Rules
- `.env` is git-ignored. Never commit it or paste it into a chat.
- Put new variables in `server/.env.example` (placeholder value) and in this table.
- If a password leaks, change it in Atlas.
