# VoltGuard AI — Premium Web App

A modern, premium, **light-mode**, mobile-first SaaS experience for AI-powered
electricity theft and non-technical loss detection. Designed in the style of a
high-end fintech/parking app (Stripe × Linear × Revolut × Apple).

Built with **Next.js 15 · TypeScript · TailwindCSS · Framer Motion · Recharts · Lucide**.

## Screens

1. **AI Risk Monitoring Dashboard** (`/`) — hero KPIs, interactive Albania heatmap, top risk areas.
2. **Customer Investigation Profile** (`/customer`) — circular risk gauge, 12-month consumption chart with anomaly, AI explanation cards.
3. **Theft Heatmap Intelligence** (`/map`) — full cluster map with floating intelligence cards.
4. **Field Inspector Assistant** (`/inspector`) — mission card, interactive checklist, AI recommendation.
5. **Financial Loss Predictor** (`/finance`) — estimated loss, recovery forecast, loss breakdown donut.
6. **AI Network Analysis** (`/network`) — transformer/customer graph with suspicious-node detection.

## Run

```bash
cd webapp
npm install
npm run dev      # http://localhost:3000
```

Production: `npm run build && npm run start`.

## Design system — "Eco-tech" (Upstream-inspired)

- Soft environmental gradient backdrop: cool blue-gray `#DCE8F4` → light neutral `#E8F1EC` → organic green `#9BB95F`.
- Primary accent teal `#0B8B82` (hover `#08786F`, active `#06665E`); text `#25302B` / `#69746D` / `#98A19B`; surfaces `#FFFFFF` / `#F7F8F6` / `#EEF1EC`.
- Pastel status logic (soft green / amber / coral), never saturated.
- Large rounded cards (28px), panels (36px), very soft shadows (`0 6px 20px rgba(0,0,0,0.04)`), Inter typography (500–800).
- Light mode only, mobile-first phone-frame layout with a floating glass bottom navigation. Framer Motion micro-interactions (≤250ms, `cubic-bezier(0.2,0,0,1)`).

## Notes

- The Albania map and network graph are custom lightweight SVG visualizations (no API key needed). Swap in **Mapbox GL** for `/map` by replacing `components/RiskMap.tsx` and adding `NEXT_PUBLIC_MAPBOX_TOKEN`.
- Data lives in `lib/data.ts` as a typed mock layer; wire it to the FastAPI backend (`/api/*`) for live data.
