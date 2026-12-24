import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import {
  ALGERIA_BOUNDS,
  ALGERIA_CENTER,
  ALGERIA_MAX_BOUNDS,
  DEFAULT_ZOOM,
  MAP_STYLE,
  MAX_ZOOM,
  MIN_ZOOM,
  RTL_TEXT_PLUGIN,
  applyMapLanguage,
  controlPosition,
  isInsideAlgeria
} from '../lib/geo';

let rtlPluginRequested = false;

function ensureRtlPlugin() {
  if (rtlPluginRequested) {
    return;
  }
  rtlPluginRequested = true;
  try {
    const result = maplibregl.setRTLTextPlugin(RTL_TEXT_PLUGIN, true);
    if (result && typeof result.catch === 'function') {
      result.catch(() => {
        rtlPluginRequested = false;
      });
    }
  } catch {
    rtlPluginRequested = false;
  }
}

export default function AlgeriaMarkerMap({ value, onChange, onOutside, language = 'en', focusToken = 0 }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const setMarkerRef = useRef(null);
  const valueRef = useRef(value);
  const changeRef = useRef(onChange);
  const outsideRef = useRef(onOutside);

  valueRef.current = value;
  changeRef.current = onChange;
  outsideRef.current = onOutside;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return undefined;
    }
    if (language === 'ar') {
      ensureRtlPlugin();
    }
    const map = new maplibregl.Map({
      container,
      style: MAP_STYLE,
      center: ALGERIA_CENTER,
      zoom: DEFAULT_ZOOM,
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      maxBounds: ALGERIA_MAX_BOUNDS,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      doubleClickZoom: true,
      scrollZoom: true
    });
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), controlPosition(language, 'top-right'));
    map.addControl(new maplibregl.AttributionControl({ compact: true }), controlPosition(language, 'bottom-right'));
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric', maxWidth: 90 }), controlPosition(language, 'bottom-left'));

    const setMarker = (location) => {
      if (!location) {
        if (markerRef.current) {
          markerRef.current.remove();
          markerRef.current = null;
        }
        return;
      }
      if (!markerRef.current) {
        const marker = new maplibregl.Marker({ color: '#FF5A1F', draggable: true })
          .setLngLat([location.lng, location.lat])
          .addTo(map);
        marker.on('dragend', () => {
          const position = marker.getLngLat();
          const next = { lat: position.lat, lng: position.lng };
          if (!isInsideAlgeria(next.lat, next.lng)) {
            const previous = valueRef.current;
            if (previous) {
              marker.setLngLat([previous.lng, previous.lat]);
            } else {
              marker.remove();
              markerRef.current = null;
            }
            outsideRef.current?.();
            return;
          }
          valueRef.current = next;
          changeRef.current?.(next);
        });
        markerRef.current = marker;
      } else {
        markerRef.current.setLngLat([location.lng, location.lat]);
      }
    };

    setMarkerRef.current = setMarker;

    map.on('load', () => {
      applyMapLanguage(map, language);
      map.fitBounds(ALGERIA_BOUNDS, { padding: 24, duration: 0 });
    });

    map.on('click', (event) => {
      const next = { lat: event.lngLat.lat, lng: event.lngLat.lng };
      if (!isInsideAlgeria(next.lat, next.lng)) {
        outsideRef.current?.();
        return;
      }
      valueRef.current = next;
      setMarker(next);
      changeRef.current?.(next);
    });

    const keepWheelOnMap = (event: WheelEvent) => {
      event.stopPropagation();
    };
    container.addEventListener('wheel', keepWheelOnMap, { passive: true });

    map.on('error', () => {
      return;
    });

    setMarker(valueRef.current);

    return () => {
      container.removeEventListener('wheel', keepWheelOnMap);
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      setMarkerRef.current = null;
      mapRef.current = null;
      map.remove();
    };
  }, [language]);

  useEffect(() => {
    if (setMarkerRef.current) {
      setMarkerRef.current(value);
    }
  }, [value]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !value || !focusToken) {
      return;
    }
    map.flyTo({
      center: [value.lng, value.lat],
      zoom: Math.max(map.getZoom(), 11),
      duration: 900,
      essential: true
    });
  }, [focusToken]);

  return <div ref={containerRef} className="marker-map" data-lenis-prevent role="application" aria-label="Algeria map" />;
}
