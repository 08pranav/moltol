# Moltol

A farmer sends one photo and a quantity in a WhatsApp-style chat. Verified buyers and hub
agents nearby bid live for 20 minutes. The farmer sees the top bid as a plain message and
replies "Yes" to sell. Payment is released at the hub on weigh-in. Free for farmers.

Built for the Farm to Fair Price challenge. This is a demo prototype: no real payments, no
real phone numbers or people, and every rupee figure is demo data.

Live demo: https://moltol-jet.vercel.app (view-only)

## Run

```bash
npm install
npm run dev
```

Open the printed address. The home page is the demo: the farmer chat on the left, the buyer
dashboard on the right, both on one live lot. Press `D` to show or hide the demo panel
(Reset, Run scripted demo, speed, chat language).

| Address       | What it shows                   |
| ------------- | ------------------------------- |
| `/`           | Chat and dashboard side by side |
| `/chat`       | The farmer chat on its own      |
| `/styleguide` | Design tokens and components    |

Any other address returns a 404 page. There are no admin routes.

## Test

```bash
npm test          # unit and integration tests
npm run lint
npx tsc -b        # type check
npm run build
```

The tests include: the bidding engine rules, a check that no UI or network code leaks into
`src/engine`, a check that every string exists in Hindi and English, colour contrast (WCAG AA)
read from the CSS tokens, and a full scripted run played twice that must give identical bids.

## How the demo behaves

- A 20 minute bid window plays in 90 seconds (about 13.3x). The panel can change the speed.
- Competing buyers follow a seeded script (`src/data/script.ts`), so every run is identical.
- "Run scripted demo" plays the whole story in about 80 seconds: photo, quantity, post,
  bids, one bid from the dashboard, the farmer says yes, confirmation card.

## Folder map

```
src/engine        bidding engine, plain TypeScript, no UI or network code
src/channels/web  WhatsApp-style web chat, conversation logic, shared demo session
src/dashboard     buyer dashboard
src/demo          demo panel and the scripted run
src/data          seeded script for the competing buyers
src/i18n          typed Hindi and English string table
src/ui            shared components and design tokens
server            source of the WhatsApp webhook function (bundled into api/webhook.js)
src/channels/whatsapp  the WhatsApp channel: signature check, Graph client, flow
api               generated webhook function
```

## Architecture: two channels, one engine

All bidding rules live in `src/engine`: lot states, minimum bid step, the 30 second window
extension, what the farmer may see (top bid only) and what buyers may see. The engine takes
the time as an argument and never touches the network, the clock or the UI.

Two channels talk to it. The web chat in `src/channels/web` is the public demo and always
works on its own. The real WhatsApp Cloud API adapter (`src/channels/whatsapp`) calls the
same engine and the same conversation, so the rules cannot differ between channels. If the real channel is down, the
web chat is the fallback.

## Deploy

Import the repo in Vercel. The framework is detected as Vite; `vercel.json` sets the build and
sends every path to the app, which shows its own 404. Pushing to `main` redeploys. The web
demo needs no environment variables.

## Real WhatsApp channel (optional)

`api/webhook.js` is a serverless function that lets real phones use the same engine. It is
built from `server/webhook.ts` by `npm run build:api` (part of `npm run build`). The web demo
never depends on it. With `CHANNEL` unset the endpoint answers 404.

How it behaves:

- `GET /api/webhook` answers Meta's verification (`hub.mode`, `hub.verify_token`, `hub.challenge`).
- `POST /api/webhook` checks `X-Hub-Signature-256` over the raw body with the app secret, replies
  200 at once and handles the messages afterwards.
- A farmer sends a photo, picks the crop with a button, then types a quantity. Yes / Wait are
  reply buttons. The strings come from the same Hindi and English table as the web chat.
- A buyer sends `JOIN onion` (or tomato, potato) to get alerts, and bids with the "Bid" button or
  by typing `BID 1900`. `STOP` ends the alerts.
- Only numbers in `ALLOWED_NUMBERS` get a reply. Phone numbers are masked in logs.
- State is kept in Upstash Redis (add the integration from the Vercel Storage tab). Serverless
  functions keep nothing in memory.
- Serverless functions have no timers, so a bid window that has run out is closed the next time
  any message arrives.

Meta setup: in the WhatsApp product of your Meta app, set the callback URL to
`https://<your-domain>/api/webhook` and the verify token to the value of `WA_VERIFY_TOKEN`,
then subscribe to the `messages` field.

## Environment variables

Set these in the Vercel project settings, never in the repo. `.env.example` lists the names.

| Name                                   | Purpose                                           |
| -------------------------------------- | ------------------------------------------------- |
| `CHANNEL`                              | Set to `whatsapp` to turn the adapter on          |
| `WA_PHONE_NUMBER_ID`                   | Sending phone number id                           |
| `WA_TOKEN`                             | Cloud API access token                            |
| `WA_APP_SECRET`                        | Checks webhook signatures                         |
| `WA_VERIFY_TOKEN`                      | Webhook verification string you choose            |
| `ALLOWED_NUMBERS`                      | Comma-separated test numbers that may use the bot |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Upstash Redis, set by the Vercel integration      |
| `WINDOW_MINUTES`                       | Optional. Bid window length, default 20           |
| `WA_GRAPH_VERSION`                     | Optional. Graph API version, default `v27.0`      |
