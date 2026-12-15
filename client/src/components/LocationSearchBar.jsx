import { useEffect, useRef, useState } from 'react';
import { Loader2, MapPin, Navigation, Search, X } from 'lucide-react';
import { api } from '../lib/api.js';

const QUICK_CITIES = [
  { label: 'Bhubaneswar', query: 'Bhubaneswar' },
  { label: 'Rourkela', query: 'Rourkela' },
  { label: 'Jaipur', query: 'Jaipur' },
  { label: 'Guwahati', query: 'Guwahati' },
  { label: 'Kochi', query: 'Kochi' },
  { label: 'New Delhi', query: 'New Delhi' },
  { label: 'Mumbai', query: 'Mumbai' },
];

export default function LocationSearchBar({
  currentAddress,
  fullAddress = '',
  coords,
  onSelectLocation,
  onSyncGps,
  compact = false,
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const lastFetchedQueryRef = useRef('');

  useEffect(() => {
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.searchLocations(trimmed);
        if (!cancelled) {
          lastFetchedQueryRef.current = trimmed;
          setResults(res.results || []);
          setOpen(true);
        }
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 260);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  async function pickSuggestion(item) {
    setOpen(false);
    setQuery(item.shortLabel || item.label);
    await onSelectLocation(item);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    if (results.length > 0 && lastFetchedQueryRef.current === trimmed) {
      await pickSuggestion(results[0]);
      return;
    }
    setSearching(true);
    try {
      const res = await api.searchLocations(trimmed);
      const list = res.results || [];
      lastFetchedQueryRef.current = trimmed;
      setResults(list);
      if (list.length > 0) {
        await pickSuggestion(list[0]);
      } else {
        setOpen(true);
      }
    } finally {
      setSearching(false);
    }
  }

  async function handleQuickCity(cityQuery) {
    setQuery(cityQuery);
    setSearching(true);
    try {
      const res = await api.searchLocations(cityQuery);
      const list = res.results || [];
      if (list.length > 0) {
        await pickSuggestion(list[0]);
      }
    } finally {
      setSearching(false);
    }
  }

  return (
    <div ref={wrapRef} className="relative rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <form onSubmit={handleSubmit} className="relative flex flex-1 items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onFocus={() => results.length > 0 && setOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                lastFetchedQueryRef.current = '';
                setResults([]);
              }}
              placeholder="Search any city, town, landmark, street, or PIN code in India (e.g., Hawa Mahal Jaipur, 751024, Kochi...)"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-9 pr-8 text-sm text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-200"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setResults([]);
                  setOpen(false);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={searching}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            Update Location
          </button>

          {onSyncGps && (
            <button
              type="button"
              onClick={onSyncGps}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Navigation className="h-3.5 w-3.5 text-blue-600" />
              <span className="hidden sm:inline">Device GPS</span>
            </button>
          )}
        </form>

        {currentAddress && (
          <div
            title={fullAddress || currentAddress}
            className="flex max-w-md items-center gap-2 rounded-xl border border-indigo-100 bg-indigo-50/70 px-3 py-2 text-xs"
          >
            <MapPin className="h-4 w-4 shrink-0 text-rose-600" />
            <div className="min-w-0">
              <p className="truncate font-bold text-slate-900">{currentAddress}</p>
              {fullAddress && fullAddress !== currentAddress && (
                <p className="truncate text-[11px] text-slate-600">{fullAddress}</p>
              )}
              {coords && (
                <p className="font-mono text-[10px] text-slate-500">
                  {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {!compact && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="font-semibold text-slate-500">Quick Switch:</span>
          {QUICK_CITIES.map((c) => (
            <button
              key={c.query}
              type="button"
              onClick={() => handleQuickCity(c.query)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
            >
              {c.label}
            </button>
          ))}
        </div>
      )}

      {open && (
        <div className="absolute left-4 right-4 top-16 z-50 max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
          {results.length === 0 ? (
            <div className="px-4 py-3 text-xs text-slate-500">
              No matching addresses found. Try a city, landmark, college, street, PIN code, or "lat, lng" coordinates.
            </div>
          ) : (
            results.map((item, idx) => (
              <button
                key={`${item.lat}-${item.lng}-${idx}`}
                type="button"
                onClick={() => pickSuggestion(item)}
                className="flex w-full items-start justify-between gap-3 border-b border-slate-100 px-4 py-2.5 text-left last:border-b-0 hover:bg-rose-50/70"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-slate-900">
                    {item.shortLabel || item.city}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">{item.label}</p>
                </div>
                <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600">
                  {item.lat.toFixed(2)}, {item.lng.toFixed(2)}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
