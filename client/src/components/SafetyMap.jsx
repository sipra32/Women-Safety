import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { LocateFixed, Map as MapIcon, Radar } from 'lucide-react';

function createPinIcon(color, label, pulse = false) {
  return L.divIcon({
    className: 'safeher-custom-pin',
    html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;">
      ${pulse ? `<span style="position:absolute;width:34px;height:34px;border-radius:9999px;background:${color};opacity:0.35;animation:sosPulse 1.8s infinite;"></span>` : ''}
      <span style="width:26px;height:26px;border-radius:9999px;background:${color};color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.28);">${label}</span>
    </div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function RadarFallback({ center, markers, trail }) {
  const points = useMemo(() => {
    const scale = 2200;
    return markers.map((m) => {
      const dx = (m.lng - center.lng) * scale;
      const dy = (center.lat - m.lat) * scale;
      const clampedX = Math.max(8, Math.min(92, 50 + dx));
      const clampedY = Math.max(10, Math.min(90, 50 + dy));
      return { ...m, x: clampedX, y: clampedY };
    });
  }, [center, markers]);

  const trailPoints = useMemo(() => {
    if (!trail || trail.length < 2) return '';
    const scale = 2200;
    return trail
      .map((t) => {
        const x = Math.max(8, Math.min(92, 50 + (t.lng - center.lng) * scale));
        const y = Math.max(10, Math.min(90, 50 + (center.lat - t.lat) * scale));
        return `${x},${y}`;
      })
      .join(' ');
  }, [center, trail]);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl bg-slate-900 text-slate-100">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full">
        <defs>
          <radialGradient id="radarGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(225,29,72,0.16)" />
            <stop offset="100%" stopColor="rgba(15,23,42,0.95)" />
          </radialGradient>
        </defs>
        <rect width="100" height="100" fill="url(#radarGrad)" />
        <circle cx="50" cy="50" r="14" fill="none" stroke="rgba(148,163,184,0.22)" strokeWidth="0.4" />
        <circle cx="50" cy="50" r="28" fill="none" stroke="rgba(148,163,184,0.18)" strokeWidth="0.4" />
        <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(148,163,184,0.14)" strokeWidth="0.4" />
        <line x1="50" y1="0" x2="50" y2="100" stroke="rgba(148,163,184,0.12)" strokeWidth="0.3" />
        <line x1="0" y1="50" x2="100" y2="50" stroke="rgba(148,163,184,0.12)" strokeWidth="0.3" />
        {trailPoints && (
          <polyline fill="none" stroke="#fb7185" strokeWidth="0.8" strokeDasharray="1.5 1" points={trailPoints} />
        )}
      </svg>

      {points.map((p, idx) => (
        <div
          key={`${p.label}-${idx}`}
          style={{ left: `${p.x}%`, top: `${p.y}%` }}
          className="absolute -translate-x-1/2 -translate-y-1/2 group"
          title={`${p.title} (${p.subtitle || ''})`}
        >
          <div
            className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white text-[10px] font-bold text-white shadow-md"
            style={{ backgroundColor: p.color }}
          >
            {p.short}
          </div>
          <div className="pointer-events-none absolute left-1/2 top-7 z-20 hidden -translate-x-1/2 whitespace-nowrap rounded bg-slate-950/95 px-2 py-1 text-[11px] text-white shadow group-hover:block">
            {p.title}
          </div>
        </div>
      ))}

      <div className="absolute bottom-2 left-3 rounded bg-slate-950/75 px-2 py-1 text-[11px] text-slate-300">
        Tactical Radar Grid · Center {center.lat.toFixed(4)}, {center.lng.toFixed(4)}
      </div>
    </div>
  );
}

export default function SafetyMap({
  center = { lat: 12.9716, lng: 77.5946 },
  locationLabel = '',
  userCoords = null,
  activeAlert = null,
  responders = [],
  resources = [],
  trail = [],
  heightClass = 'h-80',
  onPickLocation = null,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const prevCenterRef = useRef(center);
  const onPickLocationRef = useRef(onPickLocation);
  onPickLocationRef.current = onPickLocation;
  const [viewMode, setViewMode] = useState('map');

  const markers = useMemo(() => {
    const items = [];
    if (userCoords) {
      items.push({
        lat: userCoords.lat,
        lng: userCoords.lng,
        color: '#2563eb',
        short: 'YOU',
        label: 'You',
        title: 'Your Current GPS Position',
        subtitle: `${userCoords.lat.toFixed(4)}, ${userCoords.lng.toFixed(4)}`,
        pulse: false,
      });
    }
    if (activeAlert) {
      items.push({
        lat: activeAlert.latestLat,
        lng: activeAlert.latestLng,
        color: '#e11d48',
        short: 'SOS',
        label: 'SOS',
        title: `SOS: ${activeAlert.category} (${activeAlert.status})`,
        subtitle: activeAlert.addressLabel,
        pulse: !['resolved', 'cancelled'].includes(activeAlert.status),
      });
      if (activeAlert.assignedVolunteer?.currentLat) {
        items.push({
          lat: activeAlert.assignedVolunteer.currentLat,
          lng: activeAlert.assignedVolunteer.currentLng,
          color: '#059669',
          short: 'RSP',
          label: 'Responder',
          title: `${activeAlert.assignedVolunteer.name} (${activeAlert.assignedVolunteer.badgeNumber})`,
          subtitle: `ETA ~${activeAlert.assignedVolunteer.etaMinutes ?? '?'} min`,
          pulse: false,
        });
      }
    }
    for (const r of responders) {
      items.push({
        lat: r.lat,
        lng: r.lng,
        color: r.availability === 'available' ? '#059669' : '#d97706',
        short: 'V',
        label: r.name,
        title: `${r.name} · ${r.organization}`,
        subtitle: `${r.availability} · ${r.distanceKm ?? '?'} km`,
        pulse: false,
      });
    }
    for (const s of resources) {
      items.push({
        lat: s.lat,
        lng: s.lng,
        color: '#4f46e5',
        short: 'SZ',
        label: s.name,
        title: s.name,
        subtitle: `${s.type.replace('_', ' ')} · ${s.hours}`,
        radiusM: s.radiusM,
        pulse: false,
      });
    }
    return items;
  }, [userCoords, activeAlert, responders, resources]);

  useEffect(() => {
    if (viewMode !== 'map' || !containerRef.current) return;

    if (!mapRef.current) {
      mapRef.current = L.map(containerRef.current, {
        center: [center.lat, center.lng],
        zoom: 13,
        zoomControl: true,
      });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap',
        maxZoom: 19,
      }).addTo(mapRef.current);
      layerRef.current = L.layerGroup().addTo(mapRef.current);
      if (onPickLocationRef.current) {
        mapRef.current.on('click', (e) => {
          onPickLocationRef.current?.(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
        });
      }
    }

    const map = mapRef.current;
    const layer = layerRef.current;
    layer.clearLayers();

    for (const m of markers) {
      if (m.radiusM) {
        L.circle([m.lat, m.lng], {
          radius: m.radiusM,
          color: '#6366f1',
          fillColor: '#6366f1',
          fillOpacity: 0.08,
          weight: 1,
        }).addTo(layer);
      }
      L.marker([m.lat, m.lng], { icon: createPinIcon(m.color, m.short, m.pulse) })
        .bindPopup(`<div style="font-size:12px"><strong>${m.title}</strong><br/><span>${m.subtitle || ''}</span></div>`)
        .addTo(layer);
    }

    if (trail && trail.length >= 2) {
      L.polyline(
        trail.map((p) => [p.lat, p.lng]),
        { color: '#e11d48', weight: 3, dashArray: '6 4' }
      ).addTo(layer);
    }

    const prev = prevCenterRef.current;
    const jumpedFar =
      Math.abs(prev.lat - center.lat) > 0.1 || Math.abs(prev.lng - center.lng) > 0.1;
    if (jumpedFar) {
      map.flyTo([center.lat, center.lng], 13, { duration: 0.9 });
    } else {
      map.setView([center.lat, center.lng], map.getZoom(), { animate: true });
    }
    prevCenterRef.current = center;

    return () => {};
  }, [viewMode, center.lat, center.lng, markers, trail]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [viewMode]);

  return (
    <div className="relative flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-600" /> SOS Alert
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> User
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Verified Responder
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" /> Safe Zone / Help Desk
          </span>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs">
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
              viewMode === 'map' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" /> Street Map
          </button>
          <button
            type="button"
            onClick={() => setViewMode('radar')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
              viewMode === 'radar' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Radar className="h-3.5 w-3.5" /> Radar Grid
          </button>
        </div>
      </div>

      <div className={`relative w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 ${heightClass}`}>
        {viewMode === 'map' ? (
          <div ref={containerRef} className="h-full w-full" />
        ) : (
          <RadarFallback center={center} markers={markers} trail={trail} />
        )}
        <div className="pointer-events-none absolute right-2 top-2 z-[400] flex max-w-[75%] items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-medium text-slate-700 shadow-sm backdrop-blur">
          <LocateFixed className="h-3 w-3 shrink-0 text-rose-600" />
          <span className="truncate">
            {locationLabel ? `${locationLabel} · ` : ''}
            {center.lat.toFixed(4)}, {center.lng.toFixed(4)}
          </span>
        </div>
      </div>
    </div>
  );
}
