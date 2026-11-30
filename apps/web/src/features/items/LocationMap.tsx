'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect } from 'react';
import { Circle, CircleMarker, MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet';

export type LatLng = { lat: number; lng: number };

/** Центр города демо-данных (D-23). */
export const DEFAULT_CENTER: LatLng = { lat: 41.311, lng: 69.279 };

function ClickHandler({ onPick }: { onPick: (p: LatLng) => void }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

function FlyTo({ point }: { point: LatLng | null }) {
  const map = useMap();
  useEffect(() => {
    if (point) map.flyTo(point, Math.max(map.getZoom(), 15), { duration: 0.6 });
  }, [map, point]);
  return null;
}

/**
 * Карта выбора точки (TASKS 5.4). Маркер — CircleMarker без картинок:
 * стандартные иконки Leaflet ломаются в сборщиках. Круг 500 м — то, что увидят другие (AC-07).
 */
export default function LocationMap({
  point,
  onPick,
}: {
  point: LatLng | null;
  onPick: (p: LatLng) => void;
}) {
  return (
    <MapContainer
      attributionControl={false}
      center={point ?? DEFAULT_CENTER}
      zoom={point ? 15 : 12}
      scrollWheelZoom
      className="location-map h-full w-full"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ClickHandler onPick={onPick} />
      <FlyTo point={point} />
      {point && (
        <>
          <Circle
            center={point}
            radius={500}
            pathOptions={{ color: '#ff5fa2', fillColor: '#ff5fa2', fillOpacity: 0.12, weight: 1 }}
          />
          <CircleMarker
            center={point}
            radius={9}
            pathOptions={{ color: '#141317', weight: 3, fillColor: '#ff5fa2', fillOpacity: 1 }}
          />
        </>
      )}
    </MapContainer>
  );
}
