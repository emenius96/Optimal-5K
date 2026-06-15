# Jay's Optimal Running Route Generator

One-page app to generate loop-friendly running routes for:

- 5K
- 10K
- Half marathon

It accepts a location, requests a pedestrian loop route, and returns a path as close as possible to the selected distance.

## Stack

- Next.js 16 (App Router)
- React 19
- OpenRouteService Directions API (`foot-walking` with round-trip options)
- OpenStreetMap + React Leaflet for map rendering

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create your environment file:

```bash
cp .env.example .env.local
```

3. Add your OpenRouteService key in `.env.local`:

```bash
OPENROUTESERVICE_API_KEY=your_openrouteservice_api_key_here
```

4. Start development server:

```bash
npm run dev
```

5. Open `http://localhost:3000`

## Notes

- Route generation is handled in `app/api/generate-loop/route.ts`.
- Geocoding uses Nominatim (OpenStreetMap).
- If the key is missing, the API returns a clear setup error.
