# Moltol

A farmer sends one photo and a quantity in a WhatsApp-style chat. Verified buyers and hub
agents nearby bid live for 20 minutes. The farmer sees the top bid as a plain message and
replies "Yes" to sell. Payment is released at the hub on weigh-in. Free for farmers.

Built for the Farm to Fair Price challenge. This is a demo prototype: no real payments, no
real phone numbers or people, and every rupee figure is demo data.

## Structure

- `src/engine`: bidding engine in plain TypeScript, no UI or network code
- `src/channels/web`: the WhatsApp-style web chat, the public demo
- `src/i18n`: typed Hindi and English string table (a test fails on any missing key)
- `src/ui`, `src/data`: shared components, sample data
- `api`: serverless functions for the real WhatsApp adapter (added later)

## Run

```bash
npm install
npm run dev
```

Pages: `/preview` (farmer chat and buyer dashboard on one live lot, the demo screen), `/chat` (chat alone), `/styleguide`.

The demo plays a 20 minute bid window in 90 seconds. Competing buyers follow a seeded script (`src/data/script.ts`), so every run is identical.

Other scripts: `npm run build`, `npm test`, `npm run lint`, `npm run format`.

## Deploy

Import the repo in Vercel. The framework is detected as Vite; `vercel.json` sets the build
and routing. No environment variables are needed for the web demo.

## Environment variables

Only the real WhatsApp adapter uses these. Set them in Vercel project settings; see
`.env.example` for the names. Never commit values.
