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
```

## Architecture: two channels, one engine

All bidding rules live in `src/engine`: lot states, minimum bid step, the 30 second window
extension, what the farmer may see (top bid only) and what buyers may see. The engine takes
the time as an argument and never touches the network, the clock or the UI.

The web chats in `src/channels/web` (a farmer phone and a buyer phone, both WhatsApp look-alikes)
and the buyer dashboard all read the same engine through one shared demo session.

## Deploy

Import the repo in Vercel. The framework is detected as Vite; `vercel.json` sets the build and
sends every path to the app, which shows its own 404. Pushing to `main` redeploys. The web
demo needs no environment variables.

## No real WhatsApp

The chats are a look-alike WhatsApp UI built for the demo. Nothing talks to Meta, no phone numbers
are used, and no environment variables are needed.

## Photo credits

The crop photos in `public/photos` are real market photos from Wikimedia Commons (onion: Balablitz, CC BY-SA 3.0; tomato: Tom1cruz, CC0; potato: Timothy A. Gonsalves, CC BY-SA 4.0). Details in `public/photos/CREDITS.md`.
