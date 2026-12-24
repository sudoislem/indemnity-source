import { algeriaGeometry } from '../data/wilayas.js';

const BORDER_TOLERANCE_DEGREES = 0.08;

function onSegment(point, a, b) {
  const [px, py] = point;
  const [ax, ay] = a;
  const [bx, by] = b;
  const cross = (py - ay) * (bx - ax) - (px - ax) * (by - ay);
  if (Math.abs(cross) > 1e-12) {
    return false;
  }
  return px >= Math.min(ax, bx) - 1e-12 && px <= Math.max(ax, bx) + 1e-12
    && py >= Math.min(ay, by) - 1e-12 && py <= Math.max(ay, by) + 1e-12;
}

function pointInRing(lng, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[i];
    const b = ring[j];
    if (onSegment([lng, lat], a, b)) {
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

function pointInPolygon(lng, lat, polygon) {
  if (!Array.isArray(polygon) || polygon.length === 0) {
    return false;
  }
  const outer = polygon[0];
  if (!pointInRing(lng, lat, outer)) {
    return false;
  }
  for (let i = 1; i < polygon.length; i += 1) {
    if (pointInRing(lng, lat, polygon[i])) {
      return false;
    }
  }
  return true;
}

function segmentDistance(lng, lat, a, b) {
  const scale = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const ax = (a[0] - lng) * scale;
  const ay = a[1] - lat;
  const bx = (b[0] - lng) * scale;
  const by = b[1] - lat;
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lengthSq));
  return Math.hypot(ax + dx * t, ay + dy * t);
}

function nearRing(lng, lat, ring, tolerance) {
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    if (segmentDistance(lng, lat, ring[j], ring[i]) <= tolerance) {
      return true;
    }
  }
  return false;
}

function withinPolygon(lng, lat, polygon) {
  if (pointInPolygon(lng, lat, polygon)) {
    return true;
  }
  return Boolean(polygon[0] && nearRing(lng, lat, polygon[0], BORDER_TOLERANCE_DEGREES));
}

export function isInsideAlgeria(lat, lng) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return false;
  }
  if (algeriaGeometry.type === 'Polygon') {
    return withinPolygon(lng, lat, algeriaGeometry.coordinates);
  }
  if (algeriaGeometry.type === 'MultiPolygon') {
    return algeriaGeometry.coordinates.some((polygon) => withinPolygon(lng, lat, polygon));
  }
  return false;
}

export function haversineKm(a, b) {
  const radius = 6371;
  const toRad = (value) => (value * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * radius * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const algeriaBounds = {
  minLat: 18.9,
  maxLat: 37.2,
  minLng: -8.7,
  maxLng: 12.1
};
