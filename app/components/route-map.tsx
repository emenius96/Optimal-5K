"use client";

import L, { LatLngExpression } from "leaflet";
import { useEffect } from "react";
import { CircleMarker, MapContainer, Polyline, TileLayer, useMap } from "react-leaflet";

type RoutePoint = {
  lat: number;
  lon: number;
};

type RouteMapProps = {
  center: RoutePoint;
  polyline: RoutePoint[];
};

function FitRouteBounds({ points }: { points: LatLngExpression[] }) {
  const map = useMap();

  useEffect(() => {
    if (points.length <= 1) {
      if (points.length === 1) {
        map.setView(points[0], 15);
      }
      return;
    }

    const bounds = L.latLngBounds(points as [number, number][]);
    map.fitBounds(bounds, {
      padding: [32, 32],
    });
  }, [map, points]);

  return null;
}

export default function RouteMap({ center, polyline }: RouteMapProps) {
  const points: [number, number][] = polyline.map((point) => [point.lat, point.lon]);
  const mapCenter: [number, number] = [center.lat, center.lon];

  return (
    <div className="h-[380px] overflow-hidden rounded-2xl border border-[#d4dbc9]">
      <MapContainer
        center={mapCenter}
        zoom={14}
        scrollWheelZoom
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitRouteBounds points={points} />
        <Polyline positions={points} pathOptions={{ color: "#c04f15", weight: 6 }} />
        <CircleMarker center={mapCenter} pathOptions={{ color: "#102316", fillColor: "#102316" }} radius={7} />
      </MapContainer>
    </div>
  );
}