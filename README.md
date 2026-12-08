# Visual Breakdown Studio

Visual Breakdown Studio turns video scripts and reference screenshots into annotated step-by-step breakdowns, reusable design rules, and Claude-ready Skill packages.

## Requirements

- Node.js 20.19+ (or 22.12+)
- npm
- A Google Gemini API key for AI features

## Run locally

1. Install dependencies:

   ```sh
   npm ci
   ```

2. Copy `.env.example` to `.env` in the project root and replace the placeholder with your Gemini API key:

   ```dotenv
   GEMINI_API_KEY=your_gemini_api_key
   ```

   Keep this key server-side. Do not add it to client-side code or commit `.env`.

3. Start the development server:

   ```sh
   npm run dev
   ```

   Open the local URL printed in the terminal (usually `http://localhost:3000`).

## Production build and deployment

Deploy this as a Node.js web service; it is not a static-only site because the Express server handles the API, uploads, and saved projects.

- **Install command:** `npm ci`
- **Build command:** `npm run build`
- **Start command:** `npm run start`
- **Runtime:** Node.js 20.19+ (or 22.12+)
- **Environment:** Set `NODE_ENV=production` and `GEMINI_API_KEY` in the hosting provider's environment/secrets settings. The server listens on `PORT` (defaults to `3000`) and binds to `0.0.0.0`.

The start command serves the built `dist/` app and API from the same service. Build the app before starting it.

### Persistent data

Projects and uploaded images are stored on disk in the `data/` directory. On hosts with an ephemeral filesystem, this data can be lost when the service restarts or is redeployed. Mount durable, writable storage at the app's `data/` directory before relying on saved projects or uploads. The current JSON-file storage is intended for a single running instance; use a database and object storage for multi-instance deployments.

## Available commands

- `npm run dev` — start the development server
- `npm run build` — create the production frontend in `dist/`
- `npm run start` — start the production server
- `npm run lint` — run the TypeScript check
- `npm run preview` — preview the Vite build locally
