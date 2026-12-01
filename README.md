# DisasterLens AI

An Agentic AI-powered Disaster Assessment and Emergency Response System built for the **PromptWars × TechSpark** hackathon.

- **Live Demo:** (https://disasterlens-ai-alpha.vercel.app/)
- **GitHub Repository:** [https://github.com/priyaramajayam2007-sys/disasterlens-ai](https://github.com/priyaramajayam2007-sys/disasterlens-ai)

## Architecture

DisasterLens AI runs a full-stack TypeScript architecture with a React + Tailwind CSS command center frontend and a Node.js + Express backend that orchestrates a 3-agent sequential Gemini pipeline:

1. **Damage Assessment Agent** (`server/agents/disasterPipeline.ts`): Inspects uploaded JPG/PNG disaster imagery with `@google/genai` (`gemini-4-hydrogen`) and outputs structured JSON detailing visible buildings, vehicles, people, flood-affected areas, damage indicators, and explicit observational uncertainty.
2. **Spatial Intelligence Agent**: Consumes Agent 1's JSON output alongside validated operator coordinates (or an explicit `unlocated` state—never fabricating GPS precision) to map hazard zones, access corridor status, and infrastructure exposure.
3. **Emergency Response Agent**: Synthesizes Agent 1 and Agent 2 structured outputs into prioritized, evidence-cited emergency actions and resource dispatch recommendations.

## Command Center Sections

- **Overview Dashboard**: Command summary, operational metrics, and incident ledger.
- **Disaster Image Analysis**: Validated JPG/PNG upload, manual latitude/longitude entry, simulated demonstration samples, live SSE agent progress, and visual detection breakdown.
- **AI Agent Workflow**: Visual 3-agent pipeline trace and interactive structured JSON handoff inspector.
- **Geospatial Intelligence Map**: Interactive Leaflet + OpenStreetMap map with severity/origin filters, hazard overlays, and click-to-pick coordinate selection.
- **Emergency Response Planner**: Phase-grouped response actions with interactive status updates (`Pending`, `Dispatched`, `Completed`) and evidence traces.
- **Assessment Reports & Downloads**: Searchable ledger with RFC 4180 CSV (formula-injection sanitized) and RFC 7946 GeoJSON exports.

## Local Development & Deployment

### Prerequisites

- Node.js `>= 22.14`
- A Gemini API key configured in `.env` (or AI Studio **Settings > Secrets**) as `GEMINI_API_KEY`

### Commands

```bash
npm install
npm run dev      # Starts Express + Vite dev server on http://localhost:3000
npm test         # Runs automated Vitest validation & export tests
npm run lint     # Runs TypeScript type checking
npm run build    # Builds production frontend bundle into dist/
npm start        # Runs production server (NODE_ENV=production node server.ts)
```

### Environment Variables

See `.env.example`:

- `GEMINI_API_KEY` — Server-side Gemini API key (never exposed to browser bundles).
- `PORT` — HTTP port (defaults to `3000`).

## Deployment

DisasterLens AI is hosted live on **Vercel**:

- **Live Demo:**-  [Open DisasterLens AI](https://disasterlens-ai-alpha.vercel.app/)
- **Platform:** Vercel
- **Framework:** Vite + React + Express API
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Required Environment Variable:** Configure `GEMINI_API_KEY` in Vercel Project Settings → Environment Variables (kept strictly server-side).

**GitHub Repository:** https://github.com/priyaramajayam2007-sys/disasterlens-ai
