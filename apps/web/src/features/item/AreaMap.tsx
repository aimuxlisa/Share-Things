'use client';

import 'leaflet/dist/leaflet.css';
import { Circle, MapContainer, TileLayer } from 'react-leaflet';

/** Район вещи без точного адреса (TASKS 7.7): только круг 500 м по округлённой точке (D-35). */
export default function AreaMap({ lat, lng }: { lat: number; lng: number }) {
  return (
    <MapContainer
      attributionControl={false}
      center={[lat, lng]}
      zoom={14}
      scrollWheelZoom={false}
      dragging
      className="location-map h-full w-full"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Circle
        center={[lat, lng]}
        radius={500}
        pathOptions={{ color: '#ff5fa2', fillColor: '#ff5fa2', fillOpacity: 0.18, weight: 2 }}
      />
    </MapContainer>
  );
}
