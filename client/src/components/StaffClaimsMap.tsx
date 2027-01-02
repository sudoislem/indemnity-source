import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import { useTranslation } from 'react-i18next';
import {
  ALGERIA_BOUNDS,
  ALGERIA_CENTER,
  ALGERIA_MAX_BOUNDS,
  MAP_STYLE,
  MAX_ZOOM,
  MIN_ZOOM,
  RTL_TEXT_PLUGIN,
  applyMapLanguage,
  controlPosition
} from '../lib/geo';
import { formatCurrency } from '../lib/format';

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

function propertyForLanguage(properties, base, language) {
  const key = language === 'fr' ? 'Fr' : language === 'ar' ? 'Ar' : 'En';
  return properties[`${base}${key}`] || properties[`${base}En`] || '';
}

export default function StaffClaimsMap({ data, language = 'en', onSelect }) {
  const { t } = useTranslation();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const dataRef = useRef(data);
  const selectRef = useRef(onSelect);

  dataRef.current = data;
  selectRef.current = onSelect;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return undefined;
    }
    const currencyLabel = t('common.currency');
    if (language === 'ar') {
      ensureRtlPlugin();
    }
    const map = new maplibregl.Map({
      container,
      style: MAP_STYLE,
      center: ALGERIA_CENTER,
      zoom: 4.2,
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
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric', maxWidth: 100 }), controlPosition(language, 'bottom-left'));

    const popup = new maplibregl.Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 14,
      className: 'map-tooltip'
    });

    const buildTooltip = (properties) => {
      const root = document.createElement('div');
      root.className = 'map-tooltip-content';
      root.dir = language === 'ar' ? 'rtl' : 'ltr';

      const head = document.createElement('div');
      head.className = 'map-tooltip-head';
      const code = document.createElement('span');
      code.className = 'map-tooltip-code mono tnum';
      code.textContent = properties.claimCode;
      const status = document.createElement('span');
      status.className = `map-tooltip-status status-${properties.status}`;
      status.textContent = t(`status.${properties.status}`);
      head.append(code, status);

      const place = document.createElement('div');
      place.className = 'map-tooltip-place';
      place.dir = root.dir;
      const wilaya = propertyForLanguage(properties, 'wilaya', language);
      const commune = propertyForLanguage(properties, 'commune', language);
      place.textContent = language === 'ar' ? `${commune}، ${wilaya}` : `${wilaya} · ${commune}`;

      const summary = document.createElement('p');
      summary.className = 'map-tooltip-summary';
      summary.dir = root.dir;
      summary.textContent = properties.summary || '';

      const meta = document.createElement('div');
      meta.className = 'map-tooltip-meta';
      meta.dir = root.dir;
      const amount = document.createElement('span');
      amount.className = 'mono tnum';
      amount.textContent = formatCurrency(properties.requestedAmount, language, currencyLabel);
      const category = document.createElement('span');
      category.textContent = t(`categories.${properties.category}`);
      meta.append(amount, category);

      root.append(head, place, summary, meta);
      return root;
    };

    let hoveredId = null;

    map.on('load', () => {
      applyMapLanguage(map, language);
      if (!map.getSource('claims')) {
        map.addSource('claims', {
          type: 'geojson',
          data: dataRef.current || { type: 'FeatureCollection', features: [] },
          cluster: true,
          clusterMaxZoom: 16,
          clusterRadius: 50
        });
        map.addLayer({
          id: 'claims-clusters',
          type: 'circle',
          source: 'claims',
          filter: ['has', 'point_count'],
          paint: {
            'circle-color': '#FE5A1E',
            'circle-opacity': 0.94,
            'circle-radius': ['step', ['get', 'point_count'], 16, 10, 22, 40, 30],
            'circle-stroke-width': 2,
            'circle-stroke-color': '#FFFFFF'
          }
        });
        map.addLayer({
          id: 'claims-cluster-count',
          type: 'symbol',
          source: 'claims',
          filter: ['has', 'point_count'],
          layout: {
            'text-field': ['get', 'point_count_abbreviated'],
            'text-size': 12,
            'text-font': ['Noto Sans Regular']
          },
          paint: { 'text-color': '#000000' }
        });
        map.addLayer({
          id: 'claims-unclustered',
          type: 'circle',
          source: 'claims',
          filter: ['!', ['has', 'point_count']],
          paint: {
            'circle-color': [
              'match',
              ['get', 'status'],
              'queued', '#FE5A1E',
              'resolved', '#FF9A66',
              'refused', '#8F2808',
              '#6B7280'
            ],
            'circle-radius': 6.5,
            'circle-stroke-width': 2,
            'circle-stroke-color': '#FFFFFF'
          }
        });
      } else {
        (map.getSource('claims') as maplibregl.GeoJSONSource).setData(dataRef.current);
      }
      map.fitBounds(ALGERIA_BOUNDS, { padding: 28, duration: 0 });
    });

    map.on('click', 'claims-clusters', (event) => {
      const features = map.queryRenderedFeatures(event.point, { layers: ['claims-clusters'] });
      if (!features.length) {
        return;
      }
      const cluster = features[0];
      const source = map.getSource('claims') as maplibregl.GeoJSONSource | undefined;
      if (!source || typeof source.getClusterExpansionZoom !== 'function') {
        return;
      }
      const clusterId = Number(cluster.properties?.cluster_id);
      source.getClusterExpansionZoom(clusterId)
        .then((zoom) => {
          map.easeTo({
            center: (cluster.geometry as any).coordinates,
            zoom: Math.min(zoom + 0.2, 19),
            duration: 450
          });
        })
        .catch(() => {
          return;
        });
    });

    map.on('click', 'claims-unclustered', (event) => {
      const feature = event.features?.[0];
      if (feature?.properties?.id) {
        popup.remove();
        selectRef.current?.(feature.properties.id);
      }
    });

    map.on('mousemove', 'claims-clusters', () => {
      map.getCanvas().style.cursor = 'pointer';
      popup.remove();
      hoveredId = null;
    });

    map.on('mouseleave', 'claims-clusters', () => {
      map.getCanvas().style.cursor = '';
    });

    map.on('mousemove', 'claims-unclustered', (event) => {
      const feature = event.features?.[0];
      if (!feature) {
        return;
      }
      map.getCanvas().style.cursor = 'pointer';
      const properties = feature.properties || {};
      if (hoveredId !== properties.id) {
        hoveredId = properties.id;
        popup.setDOMContent(buildTooltip(properties));
      }
      popup.setLngLat((feature.geometry as any).coordinates).addTo(map);
    });

    map.on('mouseleave', 'claims-unclustered', () => {
      map.getCanvas().style.cursor = '';
      hoveredId = null;
      popup.remove();
    });

    const keepWheelOnMap = (event: WheelEvent) => {
      event.stopPropagation();
    };
    container.addEventListener('wheel', keepWheelOnMap, { passive: true });

    map.on('error', () => {
      return;
    });

    return () => {
      container.removeEventListener('wheel', keepWheelOnMap);
      popup.remove();
      mapRef.current = null;
      map.remove();
    };
  }, [language, t]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }
    const source = map.getSource('claims');
    if (source) {
      source.setData(data);
    }
  }, [data]);

  return <div ref={containerRef} className="marker-map staff-map" role="application" aria-label="Algeria claims map" />;
}
