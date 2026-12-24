import type { Map as MaplibreMap } from 'maplibre-gl';
import algeriaGeometry from '../data/algeria.geo.json';
import type { Language } from '../types';

export const ALGERIA_CENTER: [number, number] = [2.6, 27.8];
export const ALGERIA_BOUNDS: [[number, number], [number, number]] = [[-8.68, 18.95], [12.0, 37.12]];
export const ALGERIA_MAX_BOUNDS: [[number, number], [number, number]] = [[-38, -8], [44, 62]];
export const DEFAULT_ZOOM = 4.4;
export const MIN_ZOOM = 2;
export const MAX_ZOOM = 20;
export const MAP_STYLE = 'https://tiles.openfreemap.org/styles/positron';
export const RTL_TEXT_PLUGIN = 'https://unpkg.com/@mapbox/mapbox-gl-rtl-text@0.3.0/dist/mapbox-gl-rtl-text.js';
const BORDER_TOLERANCE_DEGREES = 0.08;

const LABEL_FIELDS: Record<Language, any> = {
  ar: ['coalesce', ['get', 'name:ar'], ['get', 'name_ar'], ['get', 'name:nonlatin'], ['get', 'name'], ['get', 'name_en']],
  fr: ['coalesce', ['get', 'name:fr'], ['get', 'name_fr'], ['get', 'name_en'], ['get', 'name:latin'], ['get', 'name']],
  en: ['coalesce', ['get', 'name_en'], ['get', 'name:latin'], ['get', 'name']]
};

export function applyMapLanguage(map: MaplibreMap, language: string): void {
  const field = LABEL_FIELDS[language as Language] || LABEL_FIELDS.en;
  const style = map.getStyle();
  if (!style || !Array.isArray(style.layers)) {
    return;
  }
  for (const layer of style.layers) {
    if (layer.type !== 'symbol' || !layer.id) {
      continue;
    }
    if (layer.id.startsWith('claims-')) {
      continue;
    }
    const textField = layer.layout && layer.layout['text-field'];
    if (!textField || !JSON.stringify(textField).includes('name')) {
      continue;
    }
    try {
      map.setLayoutProperty(layer.id, 'text-field', field);
    } catch {
      continue;
    }
  }
}

export const ALGERIA_GEOJSON = {
  type: 'Feature' as const,
  properties: { name: 'Algeria' },
  geometry: algeriaGeometry
};

function onSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): boolean {
  const cross = (py - ay) * (bx - ax) - (px - ax) * (by - ay);
  if (Math.abs(cross) > 1e-12) {
    return false;
  }
  return px >= Math.min(ax, bx) - 1e-12 && px <= Math.max(ax, bx) + 1e-12
    && py >= Math.min(ay, by) - 1e-12 && py <= Math.max(ay, by) + 1e-12;
}

function pointInRing(lng: number, lat: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[i];
    const b = ring[j];
    if (onSegment(lng, lat, a[0], a[1], b[0], b[1])) {
      return true;
    }
    const intersects = ((a[1] > lat) !== (b[1] > lat))
      && (lng < ((b[0] - a[0]) * (lat - a[1])) / (b[1] - a[1]) + a[0]);
    if (intersects) {
      inside = !inside;
    }
  }
  return inside;
}

function pointInPolygon(lng: number, lat: number, polygon: any): boolean {
  if (!Array.isArray(polygon) || polygon.length === 0) {
    return false;
  }
  if (!pointInRing(lng, lat, polygon[0])) {
    return false;
  }
  for (let i = 1; i < polygon.length; i += 1) {
    if (pointInRing(lng, lat, polygon[i])) {
      return false;
    }
  }
  return true;
}

function segmentDistance(lng: number, lat: number, a: number[], b: number[]): number {
  const scale = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const ax = (a[0] - lng) * scale;
  const ay = a[1] - lat;
  const bx = (b[0] - lng) * scale;
  const by = b[1] - lat;
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lengthSq));
  const px = ax + dx * t;
  const py = ay + dy * t;
  return Math.hypot(px, py);
}

function nearRing(lng: number, lat: number, ring: number[][], tolerance: number): boolean {
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    if (segmentDistance(lng, lat, ring[j], ring[i]) <= tolerance) {
      return true;
    }
  }
  return false;
}

function withinPolygon(lng: number, lat: number, polygon: any): boolean {
  if (pointInPolygon(lng, lat, polygon)) {
    return true;
  }
  return Boolean(polygon[0] && nearRing(lng, lat, polygon[0], BORDER_TOLERANCE_DEGREES));
}

export function isInsideAlgeria(lat: unknown, lng: unknown): boolean {
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return false;
  }
  if (algeriaGeometry.type === 'Polygon') {
    return withinPolygon(longitude, latitude, algeriaGeometry.coordinates);
  }
  if (algeriaGeometry.type === 'MultiPolygon') {
    return algeriaGeometry.coordinates.some((polygon) => withinPolygon(longitude, latitude, polygon));
  }
  return false;
}

export function controlPosition(language: string, base: string): any {
  if (language === 'ar') {
    if (base === 'top-right') {
      return 'top-left';
    }
    if (base === 'bottom-right') {
      return 'bottom-left';
    }
    if (base === 'bottom-left') {
      return 'bottom-right';
    }
  }
  return base;
}
