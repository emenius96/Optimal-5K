"use client";

import dynamic from "next/dynamic";
import { FormEvent, useMemo, useState } from "react";

const RouteMap = dynamic(() => import("./components/route-map"), {
  ssr: false,
});

type RoutePoint = {
  lat: number;
  lon: number;
};

type LoopRouteResponse = {
  locationLabel: string;
  requestedDistanceKm: number;
  actualDistanceKm: number;
  deltaKm: number;
  center: RoutePoint;
  polyline: RoutePoint[];
};

const DISTANCE_OPTIONS = [
  { valueKm: 5, label: "5K" },
  { valueKm: 10, label: "10K" },
  { valueKm: 21.0975, label: "Half Marathon" },
];

export default function Home() {
  const [location, setLocation] = useState("");
  const [distanceKm, setDistanceKm] = useState<number>(5);
  const [route, setRoute] = useState<LoopRouteResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stats = useMemo(() => {
    if (!route) {
      return null;
    }

    return [
      { label: "Requested", value: `${route.requestedDistanceKm.toFixed(2)} km` },
      { label: "Generated", value: `${route.actualDistanceKm.toFixed(2)} km` },
      { label: "Difference", value: `${route.deltaKm >= 0 ? "+" : ""}${route.deltaKm.toFixed(2)} km` },
    ];
  }, [route]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const response = await fetch("/api/generate-loop", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          location: location.trim(),
          distanceKm,
        }),
      });

      const payload = (await response.json()) as LoopRouteResponse & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(payload.error ?? "Route generation failed. Please try again.");
      }

      setRoute(payload);
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : "Route generation failed. Please try again.";
      setRoute(null);
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="page-shell">
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-10 sm:px-8">
        <section className="rounded-3xl border border-white/60 bg-white/75 p-8 shadow-2xl shadow-orange-950/10 backdrop-blur md:p-10">
          <p className="mb-3 inline-flex rounded-full bg-[#203224] px-4 py-2 text-xs font-semibold uppercase tracking-[0.15em] text-[#f7f3e9]">
            Jay&apos;s Optimal Running Router Generator
          </p>
          <h1 className="mb-3 text-4xl font-black leading-tight text-[#102316] sm:text-5xl">
            Build a loop route that lands near your target race distance.
          </h1>
          <p className="max-w-2xl text-base text-[#30453a] sm:text-lg">
            Enter a starting location, choose a distance, and generate a practical runner-focused
            pedestrian loop with distance kept as close as possible.
          </p>
        </section>

        <section className="mt-8 grid gap-8 lg:grid-cols-[360px_1fr]">
          <article className="rounded-3xl border border-[#2d4a36]/15 bg-[#f9f7f2] p-6 shadow-xl shadow-orange-950/10">
            <h2 className="mb-4 text-xl font-bold text-[#182b20]">Route Setup</h2>
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div>
                <label htmlFor="location" className="mb-2 block text-sm font-semibold text-[#30453a]">
                  Starting Location
                </label>
                <input
                  id="location"
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                  placeholder="Example: Bristol Harbourside"
                  className="w-full rounded-xl border border-[#b3bcae] bg-white px-4 py-3 text-[#102316] outline-none ring-orange-500/40 transition focus:ring"
                  required
                />
              </div>

              <div>
                <label htmlFor="distance" className="mb-2 block text-sm font-semibold text-[#30453a]">
                  Distance Goal
                </label>
                <select
                  id="distance"
                  value={String(distanceKm)}
                  onChange={(event) => setDistanceKm(Number(event.target.value))}
                  className="w-full rounded-xl border border-[#b3bcae] bg-white px-4 py-3 text-[#102316] outline-none ring-orange-500/40 transition focus:ring"
                >
                  {DISTANCE_OPTIONS.map((option) => (
                    <option key={option.label} value={option.valueKm}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full rounded-xl bg-[#203224] px-5 py-3 font-semibold text-[#f7f3e9] transition hover:bg-[#132015] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isLoading ? "Generating route..." : "Generate Optimal Loop"}
              </button>
            </form>

            {error ? (
              <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </p>
            ) : null}

            {stats ? (
              <div className="mt-5 grid grid-cols-1 gap-3">
                {stats.map((item) => (
                  <div key={item.label} className="rounded-xl bg-white px-4 py-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#50735f]">
                      {item.label}
                    </p>
                    <p className="text-lg font-bold text-[#102316]">{item.value}</p>
                  </div>
                ))}
              </div>
            ) : null}
          </article>

          <article className="route-panel min-h-[440px] rounded-3xl border border-white/60 bg-white/80 p-4 shadow-xl shadow-orange-950/10 sm:p-6">
            <h2 className="mb-4 text-xl font-bold text-[#182b20]">Route Map</h2>
            {route ? (
              <>
                <p className="mb-4 text-sm text-[#30453a]">Generated around: {route.locationLabel}</p>
                <RouteMap center={route.center} polyline={route.polyline} />
              </>
            ) : (
              <div className="flex h-full min-h-[320px] items-center justify-center rounded-2xl border border-dashed border-[#aac5af] bg-[#f7f3e9] text-center text-[#50735f]">
                Fill in location and distance to generate your first loop route.
              </div>
            )}
          </article>
        </section>
      </main>

      <footer className="mx-auto mt-6 w-full max-w-6xl px-4 pb-10 sm:px-8">
        <div className="rounded-2xl border border-white/60 bg-white/70 p-4 text-sm text-[#30453a] backdrop-blur">
          <p>
            Built by Jay. GitHub: <a className="font-semibold underline" href="https://github.com/your-handle">github.com/your-handle</a>
          </p>
        </div>
      </footer>
    </div>
  );
}
