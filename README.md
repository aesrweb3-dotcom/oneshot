# 🥊 OneShot Rumble Bot

A Discord bot for OneShot Inc that runs rumbles with X (Twitter) engagement verification.

## Features
- `/settweet [url]` — 1SHOT sets the active tweet
- `/startrumble` — Opens a rumble requiring X engagement
- `/startrumble-open` — Opens a rumble with no X requirement
- `/endrumble` — Ends rumble and picks a random winner
- `/rumblestatus` — Shows current entries
- X OAuth verification (follow, like, retweet, reply)
- Unlimited entries, all stored in SQLite

## Deploy to Railway

1. Push this repo to GitHub
2. Go to [railway.app](https://railway.app) → New Project → Deploy from GitHub
3. Add these environment variables in Railway settings:

```
DISCORD_BOT_TOKEN=
DISCORD_SERVER_ID=
DISCORD_RUMBLE_CHANNEL=
ONESHOT_USER_ID=
X_CLIENT_ID=
X_CLIENT_SECRET=
X_CALLBACK_URL=https://YOUR-RAILWAY-URL.up.railway.app/callback
PORT=3000
BASE_URL=https://YOUR-RAILWAY-URL.up.railway.app
```

4. Once deployed, copy your Railway URL and:
   - Update `X_CALLBACK_URL` in Railway env vars
   - Update the Callback URI in your X Developer Portal to match

5. Run slash command registration (one time only):
```bash
npm run deploy-commands
```

## Local Development

```bash
npm install
cp .env.example .env  # fill in your values
node src/deploy-commands.js  # register slash commands
npm start
```
