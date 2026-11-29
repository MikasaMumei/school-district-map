const EPSILON = 1e-9;

export function position(point) {
  return Array.isArray(point) && point.length === 2 && point.every(Number.isFinite)
    && Math.abs(point[0]) <= 180 && Math.abs(point[1]) <= 90;
}

function cross(a, b, p) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}

function onSegment(a, b, p) {
  const scale = Math.max(EPSILON, Math.hypot(b[0] - a[0], b[1] - a[1]));
  return Math.abs(cross(a, b, p)) <= EPSILON * scale && a.every((value, i) =>
    p[i] >= Math.min(value, b[i]) - EPSILON && p[i] <= Math.max(value, b[i]) + EPSILON);
}

function crosses(a, b, c, d) {
  if (onSegment(a, b, c) || onSegment(a, b, d) || onSegment(c, d, a) || onSegment(c, d, b)) return true;
  return (cross(a, b, c) > 0) !== (cross(a, b, d) > 0)
    && (cross(c, d, a) > 0) !== (cross(c, d, b) > 0);
}

export function validRing(ring) {
  if (!Array.isArray(ring) || ring.length < 3 || ring.length > 200 || !ring.every(position)) return false;
  if (new Set(ring.map(point => point.join(','))).size !== ring.length) return false;
  const [origin] = ring;
  let twiceArea = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    if (Math.abs(a[0] - b[0]) > 180) return false;
    twiceArea += cross(origin, a, b);
    for (let j = i + 2; j < ring.length; j++) {
      if (i === 0 && j === ring.length - 1) continue;
      if (crosses(a, b, ring[j], ring[(j + 1) % ring.length])) return false;
    }
  }
  return Math.abs(twiceArea) > EPSILON ** 2;
}

export function contains(point, ring) {
  let inside = false;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    if (onSegment(a, b, point)) return true;
    const [x, y] = point;
    if ((a[1] > y) !== (b[1] > y) && x < a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1])) {
      inside = !inside;
    }
  }
  return inside;
}

export function projection(points, width, height) {
  const entries = points.length ? points : [[0, 0], [0.02, 0.02]];
  const xs = entries.map(point => point[0]), ys = entries.map(point => point[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const scale = Math.min((width - 100) / Math.max(x1 - x0, 0.001), (height - 100) / Math.max(y1 - y0, 0.001));
  return {
    draw: ([lng, lat]) => [width / 2 + (lng - cx) * scale, height / 2 - (lat - cy) * scale],
    read: ([x, y]) => [cx + (x - width / 2) / scale, cy - (y - height / 2) / scale],
  };
}
