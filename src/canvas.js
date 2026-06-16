// Canvas drawing engine, math helpers, and collision detection

// Helper to calculate distance between two points
export const distance = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);

// Helper to check distance from point p to line segment v-w
export function distanceToSegment(p, v, w) {
  const l2 = (v.x - w.x) ** 2 + (v.y - w.y) ** 2;
  if (l2 === 0) return distance(p, v);
  let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
  t = Math.max(0, Math.min(1, t));
  return distance(p, { x: v.x + t * (w.x - v.x), y: v.y + t * (w.y - v.y) });
}

// --- Polygon helpers ---

// Build polygon vertices for triangle
function trianglePoints(x, y, w, h) {
  return [
    { x: x + w / 2, y },
    { x: x + w, y: y + h },
    { x, y: y + h }
  ];
}

// Build polygon vertices for diamond
function diamondPoints(x, y, w, h) {
  return [
    { x: x + w / 2, y },
    { x: x + w, y: y + h / 2 },
    { x: x + w / 2, y: y + h },
    { x, y: y + h / 2 }
  ];
}

// Build polygon vertices for hexagon
function hexagonPoints(x, y, w, h) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const rx = w / 2;
  const ry = h / 2;
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 6;
    pts.push({ x: cx + rx * Math.cos(angle), y: cy + ry * Math.sin(angle) });
  }
  return pts;
}

// Build polygon vertices for pentagon
function pentagonPoints(x, y, w, h) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const rx = w / 2;
  const ry = h / 2;
  const pts = [];
  for (let i = 0; i < 5; i++) {
    const angle = (2 * Math.PI / 5) * i - Math.PI / 2;
    pts.push({ x: cx + rx * Math.cos(angle), y: cy + ry * Math.sin(angle) });
  }
  return pts;
}

// Build polygon vertices for star (5-pointed)
function starPoints(x, y, w, h) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const outerRx = w / 2;
  const outerRy = h / 2;
  const innerRx = w / 4;
  const innerRy = h / 4;
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const rx = i % 2 === 0 ? outerRx : innerRx;
    const ry = i % 2 === 0 ? outerRy : innerRy;
    pts.push({ x: cx + rx * Math.cos(angle), y: cy + ry * Math.sin(angle) });
  }
  return pts;
}

// Draw a closed polygon path from points array
function drawPolygon(ctx, pts) {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

// Point-in-polygon using ray casting
function pointInPolygon(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x, yi = pts[i].y;
    const xj = pts[j].x, yj = pts[j].y;
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

// Check if point is near any polygon edge
function pointNearPolygonEdge(px, py, pts, threshold) {
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    if (distanceToSegment({ x: px, y: py }, a, b) <= threshold) return true;
  }
  return false;
}

// Get bounding box coordinates for any element
export function getElementBounds(element) {
  const { type, x, y, width, height, points } = element;
  if (type === 'pencil' && points && points.length > 0) {
    const xs = points.map(p => p.x);
    const ys = points.map(p => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  }
  
  // For all box-based shapes: rect, ellipse, line, arrow, triangle, diamond, hexagon, pentagon, star, roundedRect
  const minX = Math.min(x, x + width);
  const maxX = Math.max(x, x + width);
  const minY = Math.min(y, y + height);
  const maxY = Math.max(y, y + height);
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

// Check if a point (px, py) hits a shape
export function hitTestElement(px, py, element) {
  const { type, x, y, width, height, points } = element;
  const threshold = 8; // Hit threshold in pixels

  switch (type) {
    case 'rectangle': {
      const minX = Math.min(x, x + width);
      const maxX = Math.max(x, x + width);
      const minY = Math.min(y, y + height);
      const maxY = Math.max(y, y + height);
      if (element.filled) {
        return px >= minX && px <= maxX && py >= minY && py <= maxY;
      } else {
        const nearLeft   = Math.abs(px - minX) <= threshold && py >= minY && py <= maxY;
        const nearRight  = Math.abs(px - maxX) <= threshold && py >= minY && py <= maxY;
        const nearTop    = Math.abs(py - minY) <= threshold && px >= minX && px <= maxX;
        const nearBottom = Math.abs(py - maxY) <= threshold && px >= minX && px <= maxX;
        return nearLeft || nearRight || nearTop || nearBottom;
      }
    }

    case 'roundedRect': {
      const minX = Math.min(x, x + width);
      const maxX = Math.max(x, x + width);
      const minY = Math.min(y, y + height);
      const maxY = Math.max(y, y + height);
      // Approximate as rectangle for hit testing
      if (element.filled) {
        return px >= minX && px <= maxX && py >= minY && py <= maxY;
      } else {
        const nearLeft   = Math.abs(px - minX) <= threshold && py >= minY && py <= maxY;
        const nearRight  = Math.abs(px - maxX) <= threshold && py >= minY && py <= maxY;
        const nearTop    = Math.abs(py - minY) <= threshold && px >= minX && px <= maxX;
        const nearBottom = Math.abs(py - maxY) <= threshold && px >= minX && px <= maxX;
        return nearLeft || nearRight || nearTop || nearBottom;
      }
    }

    case 'ellipse': {
      const rx = Math.abs(width) / 2;
      const ry = Math.abs(height) / 2;
      const cx = x + width / 2;
      const cy = y + height / 2;
      if (rx === 0 || ry === 0) return false;
      const normDist = ((px - cx) ** 2) / (rx ** 2) + ((py - cy) ** 2) / (ry ** 2);
      if (element.filled) {
        return normDist <= 1.05;
      } else {
        return Math.abs(Math.sqrt(normDist) - 1.0) <= 0.10;
      }
    }

    case 'line':
    case 'arrow': {
      const p1 = { x, y };
      const p2 = { x: x + width, y: y + height };
      return distanceToSegment({ x: px, y: py }, p1, p2) <= threshold;
    }

    case 'pencil': {
      if (!points || points.length === 0) return false;
      for (let i = 0; i < points.length - 1; i++) {
        if (distanceToSegment({ x: px, y: py }, points[i], points[i + 1]) <= threshold + (element.strokeWidth || 2)) {
          return true;
        }
      }
      return false;
    }

    case 'text': {
      const bounds = getElementBounds(element);
      return px >= bounds.x && px <= bounds.x + bounds.width &&
             py >= bounds.y && py <= bounds.y + bounds.height;
    }

    case 'triangle': {
      const pts = trianglePoints(x, y, width, height);
      if (element.filled) return pointInPolygon(px, py, pts);
      return pointNearPolygonEdge(px, py, pts, threshold);
    }

    case 'diamond': {
      const pts = diamondPoints(x, y, width, height);
      if (element.filled) return pointInPolygon(px, py, pts);
      return pointNearPolygonEdge(px, py, pts, threshold);
    }

    case 'hexagon': {
      const pts = hexagonPoints(x, y, width, height);
      if (element.filled) return pointInPolygon(px, py, pts);
      return pointNearPolygonEdge(px, py, pts, threshold);
    }

    case 'pentagon': {
      const pts = pentagonPoints(x, y, width, height);
      if (element.filled) return pointInPolygon(px, py, pts);
      return pointNearPolygonEdge(px, py, pts, threshold);
    }

    case 'star': {
      const pts = starPoints(x, y, width, height);
      if (element.filled) return pointInPolygon(px, py, pts);
      return pointNearPolygonEdge(px, py, pts, threshold);
    }

    default:
      return false;
  }
}

// Return 8 resize handles for an element in canvas coordinates
export function getResizeHandles(element) {
  const bounds = getElementBounds(element);
  const { x, y, width, height } = bounds;
  if (element.type === 'pencil') return [];

  return [
    { name: 'tl', x, y },
    { name: 'tm', x: x + width / 2, y },
    { name: 'tr', x: x + width, y },
    { name: 'ml', x, y: y + height / 2 },
    { name: 'mr', x: x + width, y: y + height / 2 },
    { name: 'bl', x, y: y + height },
    { name: 'bm', x: x + width / 2, y: y + height },
    { name: 'br', x: x + width, y: y + height }
  ];
}

// Draw the dotted background grid
export function drawGrid(ctx, width, height, pan, zoom, isDark) {
  ctx.save();
  ctx.fillStyle = isDark ? '#1d1e20' : '#f4efe6';
  
  const gridSize = 40;
  const startX = -pan.x / zoom;
  const startY = -pan.y / zoom;
  const gridStartX = Math.floor(startX / gridSize) * gridSize;
  const gridStartY = Math.floor(startY / gridSize) * gridSize;
  const endX = startX + width / zoom;
  const endY = startY + height / zoom;
  
  ctx.beginPath();
  for (let gx = gridStartX; gx <= endX + gridSize; gx += gridSize) {
    for (let gy = gridStartY; gy <= endY + gridSize; gy += gridSize) {
      ctx.moveTo(gx, gy);
      ctx.arc(gx, gy, 1.2 * Math.max(0.4, 1 / zoom), 0, Math.PI * 2);
    }
  }
  ctx.fill();
  ctx.restore();
}

// Arrow helper
function drawArrowhead(ctx, fromX, fromY, toX, toY, size, strokeWidth) {
  const angle = Math.atan2(toY - fromY, toX - fromX);
  const arrowSize = Math.max(size, strokeWidth * 3);
  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(toX - arrowSize * Math.cos(angle - Math.PI / 6), toY - arrowSize * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(toX - arrowSize * Math.cos(angle + Math.PI / 6), toY - arrowSize * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

// Core function to draw a single canvas element
export function drawElement(ctx, element) {
  const { type, x, y, width, height, color, strokeWidth, borderStyle, filled, text, points } = element;
  
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = strokeWidth || 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (borderStyle === 'dashed') {
    ctx.setLineDash([8, 8]);
  } else {
    ctx.setLineDash([]);
  }

  const fillAlpha = 0.25;

  switch (type) {
    case 'rectangle': {
      if (filled) {
        ctx.save(); ctx.globalAlpha = fillAlpha; ctx.fillRect(x, y, width, height); ctx.restore();
      }
      ctx.strokeRect(x, y, width, height);
      break;
    }

    case 'roundedRect': {
      const r = Math.min(Math.abs(width), Math.abs(height)) * 0.2;
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, r);
      if (filled) {
        ctx.save(); ctx.globalAlpha = fillAlpha; ctx.fill(); ctx.restore();
      }
      ctx.stroke();
      break;
    }

    case 'ellipse': {
      const cx = x + width / 2;
      const cy = y + height / 2;
      const rx = Math.abs(width) / 2;
      const ry = Math.abs(height) / 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      if (filled) {
        ctx.save(); ctx.globalAlpha = fillAlpha; ctx.fill(); ctx.restore();
      }
      ctx.stroke();
      break;
    }

    case 'line': {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + width, y + height);
      ctx.stroke();
      break;
    }

    case 'arrow': {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + width, y + height);
      ctx.stroke();
      ctx.save();
      ctx.setLineDash([]);
      drawArrowhead(ctx, x, y, x + width, y + height, 16, ctx.lineWidth);
      ctx.restore();
      break;
    }

    case 'pencil': {
      if (!points || points.length === 0) break;
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
      ctx.stroke();
      break;
    }

    case 'text': {
      if (!text) break;
      ctx.font = '24px "Patrick Hand", cursive';
      ctx.textBaseline = 'top';
      const lines = text.split('\n');
      const lineHeight = 30;
      lines.forEach((line, index) => {
        ctx.fillText(line, x, y + index * lineHeight);
      });
      break;
    }

    case 'triangle': {
      const pts = trianglePoints(x, y, width, height);
      drawPolygon(ctx, pts);
      if (filled) { ctx.save(); ctx.globalAlpha = fillAlpha; ctx.fill(); ctx.restore(); }
      ctx.stroke();
      break;
    }

    case 'diamond': {
      const pts = diamondPoints(x, y, width, height);
      drawPolygon(ctx, pts);
      if (filled) { ctx.save(); ctx.globalAlpha = fillAlpha; ctx.fill(); ctx.restore(); }
      ctx.stroke();
      break;
    }

    case 'hexagon': {
      const pts = hexagonPoints(x, y, width, height);
      drawPolygon(ctx, pts);
      if (filled) { ctx.save(); ctx.globalAlpha = fillAlpha; ctx.fill(); ctx.restore(); }
      ctx.stroke();
      break;
    }

    case 'pentagon': {
      const pts = pentagonPoints(x, y, width, height);
      drawPolygon(ctx, pts);
      if (filled) { ctx.save(); ctx.globalAlpha = fillAlpha; ctx.fill(); ctx.restore(); }
      ctx.stroke();
      break;
    }

    case 'star': {
      const pts = starPoints(x, y, width, height);
      drawPolygon(ctx, pts);
      if (filled) { ctx.save(); ctx.globalAlpha = fillAlpha; ctx.fill(); ctx.restore(); }
      ctx.stroke();
      break;
    }
  }
  
  ctx.restore();
}

// Draw selection bounds and resize anchors for active elements
export function drawSelectionOutline(ctx, element, zoom) {
  const bounds = getElementBounds(element);
  const handleSize = 8 / zoom;
  
  ctx.save();
  ctx.strokeStyle = '#4da89b';
  ctx.lineWidth = 1.5 / zoom;
  ctx.setLineDash([4, 4]);
  ctx.strokeRect(bounds.x - 4/zoom, bounds.y - 4/zoom, bounds.width + 8/zoom, bounds.height + 8/zoom);
  
  if (element.type !== 'pencil') {
    const handles = getResizeHandles(element);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#4da89b';
    ctx.lineWidth = 2 / zoom;
    ctx.setLineDash([]);
    handles.forEach(h => {
      ctx.fillRect(h.x - handleSize / 2, h.y - handleSize / 2, handleSize, handleSize);
      ctx.strokeRect(h.x - handleSize / 2, h.y - handleSize / 2, handleSize, handleSize);
    });
  }
  ctx.restore();
}

/**
 * Draw an Excalidraw-style laser pointer trail.
 * Trail is an array of { x, y, t } where t is Date.now() timestamp.
 * Uses layered strokes (no shadowBlur) for smooth, performant animation.
 */
export function drawLaserTrail(ctx, trail, baseColor = '#ff3333') {
  if (!trail || trail.length < 2) return;

  const FADE_MS = 2000;
  const now = Date.now();

  // Filter to only still-visible points
  const pts = trail.filter(p => now - p.t < FADE_MS);
  if (pts.length < 2) return;

  // Parse hex color → r,g,b
  let r = 255, g = 51, b = 51;
  if (baseColor && baseColor.startsWith('#') && baseColor.length === 7) {
    r = parseInt(baseColor.slice(1, 3), 16);
    g = parseInt(baseColor.slice(3, 5), 16);
    b = parseInt(baseColor.slice(5, 7), 16);
  }

  ctx.save();
  ctx.lineCap  = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([]);

  // Three layers: outer glow → mid bloom → bright core
  // Each layer uses the same path but different width + alpha multiplier.
  // No shadowBlur = no flicker, stays 60fps.
  const layers = [
    { lineWidth: 14, alphaScale: 0.10 }, // wide soft outer halo
    { lineWidth:  6, alphaScale: 0.35 }, // mid bloom
    { lineWidth:  2.5, alphaScale: 1.00 }, // crisp bright core
  ];

  layers.forEach(({ lineWidth, alphaScale }) => {
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];

      // t = 1 at newest, 0 at oldest → ease-out so head stays bright longer
      const age  = now - p1.t;
      const t    = 1 - age / FADE_MS;
      const alpha = Math.pow(t, 0.55) * alphaScale; // ease-out curve

      if (alpha < 0.005) continue;

      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineWidth   = lineWidth;
      ctx.strokeStyle = `rgba(${r},${g},${b},${alpha})`;
      ctx.stroke();
    }
  });

  // Hot dot at the head — 4 concentric circles, no shadow needed
  const latest   = pts[pts.length - 1];
  const headAge  = now - latest.t;
  const headT    = Math.max(0, 1 - headAge / FADE_MS);
  const headAlpha = Math.pow(headT, 0.55);

  if (headAlpha > 0.02) {
    // Ring glow
    ctx.beginPath();
    ctx.arc(latest.x, latest.y, 11, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${r},${g},${b},${headAlpha * 0.12})`;
    ctx.fill();

    // Mid bloom
    ctx.beginPath();
    ctx.arc(latest.x, latest.y, 6, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${r},${g},${b},${headAlpha * 0.35})`;
    ctx.fill();

    // White-hot inner dot
    ctx.beginPath();
    ctx.arc(latest.x, latest.y, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${headAlpha * 0.95})`;
    ctx.fill();

    // Saturated center point
    ctx.beginPath();
    ctx.arc(latest.x, latest.y, 1.8, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${r},${g},${b},${headAlpha})`;
    ctx.fill();
  }

  ctx.restore();
}


