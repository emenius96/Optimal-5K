type GenerateLoopRequest = {
  location: string;
  distanceKm: number;
};

type GeocodeResult = {
  lat: number;
  lon: number;
  displayName: string;
};

const ALLOWED_DISTANCES = new Set([5, 10, 21.0975]);

class RouteError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function toJsonError(message: string, status = 400): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      "Content-Type": "application/json",
    },
  });
}

function getErrorCode(cause: unknown): string | undefined {
  if (!cause || typeof cause !== "object") {
    return undefined;
  }

  const maybeCode = (cause as { code?: unknown }).code;
  return typeof maybeCode === "string" ? maybeCode : undefined;
}

function isTlsCertificateError(cause: unknown): boolean {
  const causeCode = getErrorCode(cause);
  if (!causeCode) {
    return false;
  }

  return [
    "SELF_SIGNED_CERT_IN_CHAIN",
    "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
    "CERT_HAS_EXPIRED",
    "DEPTH_ZERO_SELF_SIGNED_CERT",
  ].includes(causeCode);
}

async function geocodeLocation(query: string): Promise<GeocodeResult> {
  const searchParams = new URLSearchParams({
    q: query,
    format: "jsonv2",
    limit: "1",
  });

  const response = await fetch(
    `https://nominatim.openstreetmap.org/search?${searchParams.toString()}`,
    {
      headers: {
        "User-Agent": "optimal-5k/0.1",
      },
      cache: "no-store",
    },
  );

  if (!response.ok) {
    throw new RouteError("Could not geocode the requested location.", 502);
  }

  const data = (await response.json()) as Array<{
    lat: string;
    lon: string;
    display_name: string;
  }>;

  const firstResult = data[0];
  if (!firstResult) {
    throw new RouteError("Location not found. Try a more specific place name.", 404);
  }

  return {
    lat: Number(firstResult.lat),
    lon: Number(firstResult.lon),
    displayName: firstResult.display_name,
  };
}

export async function POST(request: Request) {
  let payload: GenerateLoopRequest;

  try {
    payload = (await request.json()) as GenerateLoopRequest;
  } catch {
    return toJsonError("Invalid request payload.");
  }

  const location = payload.location?.trim();
  const distanceKm = payload.distanceKm;

  if (!location) {
    return toJsonError("Location is required.");
  }

  if (!Number.isFinite(distanceKm) || !ALLOWED_DISTANCES.has(distanceKm)) {
    return toJsonError("Distance must be one of: 5K, 10K, or half marathon.");
  }

  const openRouteServiceApiKey = process.env.OPENROUTESERVICE_API_KEY;
  if (!openRouteServiceApiKey) {
    return toJsonError(
      "OPENROUTESERVICE_API_KEY is missing. Add it to your environment variables.",
      500,
    );
  }

  try {
    const geocode = await geocodeLocation(location);
    const requestedDistanceMeters = Math.round(distanceKm * 1000);

    const directionsResponse = await fetch(
      "https://api.openrouteservice.org/v2/directions/foot-walking/geojson",
      {
        method: "POST",
        headers: {
          Authorization: openRouteServiceApiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          coordinates: [[geocode.lon, geocode.lat]],
          options: {
            round_trip: {
              length: requestedDistanceMeters,
              points: 4,
            },
          },
          instructions: false,
        }),
        cache: "no-store",
      },
    );

    if (!directionsResponse.ok) {
      const errorPayload = (await directionsResponse.json().catch(() => null)) as
        | { error?: { message?: string } }
        | null;

      const serviceError = errorPayload?.error?.message ?? "Route generation failed.";
      throw new RouteError(serviceError, 502);
    }

    const data = (await directionsResponse.json()) as {
      features?: Array<{
        geometry?: {
          coordinates?: Array<[number, number]>;
        };
        properties?: {
          summary?: {
            distance?: number;
          };
        };
      }>;
    };

    const feature = data.features?.[0];
    const coordinates = feature?.geometry?.coordinates;

    if (!coordinates || coordinates.length === 0) {
      throw new RouteError("No route geometry returned for this location.", 502);
    }

    const routeDistanceMeters = feature?.properties?.summary?.distance ?? requestedDistanceMeters;
    const actualDistanceKm = routeDistanceMeters / 1000;

    return Response.json({
      locationLabel: geocode.displayName,
      requestedDistanceKm: distanceKm,
      actualDistanceKm,
      deltaKm: actualDistanceKm - distanceKm,
      center: { lat: geocode.lat, lon: geocode.lon },
      polyline: coordinates.map(([lon, lat]) => ({ lat, lon })),
    });
  } catch (cause: unknown) {
    if (cause instanceof RouteError) {
      return toJsonError(cause.message, cause.status);
    }

    if (cause instanceof TypeError && cause.message === "fetch failed") {
      const nestedCause = (cause as { cause?: unknown }).cause;
      if (isTlsCertificateError(nestedCause)) {
        return toJsonError(
          "Network TLS certificate trust issue while calling map providers. If you are on a corporate proxy, configure NODE_EXTRA_CA_CERTS with your organization's root certificate and restart Next.js.",
          503,
        );
      }

      return toJsonError(
        "Network error while contacting map providers. Check internet/proxy connectivity and try again.",
        503,
      );
    }

    const message =
      cause instanceof Error ? cause.message : "Unexpected error while generating route.";
    return toJsonError(message, 500);
  }
}