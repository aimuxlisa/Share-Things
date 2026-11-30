'use client';

import 'leaflet/dist/leaflet.css';
import 'react-leaflet-cluster/dist/assets/MarkerCluster.css';
import L from 'leaflet';
import { useEffect, useMemo, useRef } from 'react';
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';

export type MapPoint = {
  id: string;
  title: string;
  lat: number;
  lng: number;
  pricePerDay: number;
  instantBook: boolean;
};

const CENTER: [number, number] = [41.311, 69.279];
const rub = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });

/** Ценник вместо стандартной иконки-булавки: цена видна прямо на карте. */
function priceIcon(p: MapPoint, active: boolean) {
  return L.divIcon({
    className: 'price-pin-wrap',
    html: `<span class="price-pin${active ? ' is-active' : ''}">${rub.format(p.pricePerDay / 100)} сум</span>`,
    iconSize: undefined,
    iconAnchor: [0, 0],
  });
}

function clusterIcon(cluster: { getChildCount: () => number }) {
  return L.divIcon({
    className: 'price-pin-wrap',
    html: `<span class="cluster-pin">${cluster.getChildCount()}</span>`,
    iconSize: undefined,
  });
}

const bboxOf = (m: L.Map) => {
  const b = m.getBounds();
  return [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].map((v) => v.toFixed(4)).join(',');
};

function BoundsWatcher({ onBounds }: { onBounds: (bbox: string) => void }) {
  const map = useMapEvents({ moveend: () => onBounds(bboxOf(map)) });
  // Первая область — сразу после монтирования карты.
  const sent = useRef(false);
  useEffect(() => {
    if (!sent.current) {
      sent.current = true;
      onBounds(bboxOf(map));
    }
  }, [map, onBounds]);
  return null;
}

/**
 * Карта каталога (TASKS 6.4): ценники, кластеры, поиск по видимой области.
 * Точки округлены до ≈ 500 м на стороне API (D-35).
 */
export default function CatalogMap({
  points,
  activeId,
  onBounds,
  onSelect,
}: {
  points: MapPoint[];
  activeId?: string | null;
  onBounds: (bbox: string) => void;
  onSelect: (id: string) => void;
}) {
  const markers = useMemo(
    () =>
      points.map((p) => (
        <Marker
          key={p.id}
          position={[p.lat, p.lng]}
          icon={priceIcon(p, p.id === activeId)}
          title={p.title}
          zIndexOffset={p.id === activeId ? 1000 : 0}
          eventHandlers={{ click: () => onSelect(p.id) }}
        />
      )),
    [points, activeId, onSelect],
  );

  return (
    <MapContainer
      attributionControl={false}
      center={CENTER}
      zoom={12}
      scrollWheelZoom
      className="location-map h-full w-full"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <BoundsWatcher onBounds={onBounds} />
      <MarkerClusterGroup
        chunkedLoading
        iconCreateFunction={clusterIcon}
        showCoverageOnHover={false}
      >
        {markers}
      </MarkerClusterGroup>
    </MapContainer>
  );
}
