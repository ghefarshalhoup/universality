// Procedural sketches: one small drawing per pattern, seeded by the system id.
// They stand in for images until real assets exist — and they are a first
// taste of "morph the generator, not the geometry".

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function rng(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GOLDEN = Math.PI * (3 - Math.sqrt(5));

const draw = {
  branching(ctx, S, r, ink) {
    const depthMax = 8;
    const grow = (x, y, ang, len, depth) => {
      if (depth > depthMax || len < 2) return;
      const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
      ctx.lineWidth = Math.max(0.5, (depthMax - depth) * 0.55);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke();
      const n = r() < 0.25 ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const spread = 0.35 + r() * 0.45;
        grow(x2, y2, ang + (i - (n - 1) / 2) * spread + (r() - 0.5) * 0.3, len * (0.68 + r() * 0.12), depth + 1);
      }
    };
    ctx.strokeStyle = ink; ctx.lineCap = "round";
    grow(S / 2, S * 0.95, -Math.PI / 2 + (r() - 0.5) * 0.2, S * 0.22, 0);
  },
  network(ctx, S, r, ink) {
    const pts = Array.from({ length: 70 }, () => [S * 0.08 + r() * S * 0.84, S * 0.08 + r() * S * 0.84]);
    ctx.strokeStyle = ink; ctx.globalAlpha = 0.55; ctx.lineWidth = 0.8;
    for (const p of pts) {
      const near = pts.map(q => [q, (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2]).sort((a, b) => a[1] - b[1]).slice(1, 4);
      for (const [q] of near) { ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); }
    }
    ctx.globalAlpha = 1; ctx.fillStyle = ink;
    for (const p of pts) { ctx.beginPath(); ctx.arc(p[0], p[1], 1.6 + r() * 1.4, 0, Math.PI * 2); ctx.fill(); }
  },
  spiral(ctx, S, r, ink) {
    ctx.fillStyle = ink;
    const n = 420, c = S * 0.021;
    for (let i = 0; i < n; i++) {
      const rad = c * Math.sqrt(i), a = i * GOLDEN;
      ctx.beginPath(); ctx.arc(S / 2 + rad * Math.cos(a), S / 2 + rad * Math.sin(a), 1 + i / n * 2.2, 0, Math.PI * 2); ctx.fill();
    }
  },
  vortex(ctx, S, r, ink) {
    ctx.strokeStyle = ink; ctx.lineWidth = 1;
    const arms = 5 + Math.floor(r() * 3);
    for (let k = 0; k < arms; k++) {
      ctx.globalAlpha = 0.4 + r() * 0.6; ctx.beginPath();
      for (let t = 0; t < 1; t += 0.01) {
        const a = k * (Math.PI * 2 / arms) + t * 7, rad = S * 0.45 * (1 - t);
        const x = S / 2 + rad * Math.cos(a), y = S / 2 + rad * Math.sin(a) * 0.8;
        t === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  },
  tessellation(ctx, S, r, ink) {
    ctx.strokeStyle = ink; ctx.lineWidth = 1;
    const s = S / 9, h = s * Math.sqrt(3) / 2;
    for (let row = -1; row < 12; row++) for (let col = -1; col < 8; col++) {
      const cx = col * s * 1.5, cy = row * h * 2 + (col % 2 ? h : 0);
      const j = () => (r() - 0.5) * s * 0.22;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 3 * i, x = cx + s * Math.cos(a) + j(), y = cy + s * Math.sin(a) + j();
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.closePath(); ctx.stroke();
    }
  },
  stripes(ctx, S, r, ink) {
    ctx.strokeStyle = ink; ctx.lineWidth = 2.2;
    const f1 = 0.02 + r() * 0.015, f2 = 0.015 + r() * 0.02, ph = r() * 10;
    for (let k = -4; k < 22; k++) {
      ctx.beginPath();
      for (let x = 0; x <= S; x += 3) {
        const y = k * S / 16 + Math.sin(x * f1 + ph + k * 0.4) * S * 0.05 + Math.sin(x * f2 + k) * S * 0.03;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  },
  concentric(ctx, S, r, ink) {
    ctx.strokeStyle = ink; ctx.lineWidth = 1;
    const ox = S / 2 + (r() - 0.5) * S * 0.1, oy = S / 2 + (r() - 0.5) * S * 0.1;
    for (let k = 1; k < 26; k++) {
      ctx.beginPath();
      for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.08) {
        const rad = k * S * 0.019 * (1 + 0.06 * Math.sin(a * 3 + k * 0.3));
        const x = ox + rad * Math.cos(a), y = oy + rad * Math.sin(a);
        a === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  },
  waves(ctx, S, r, ink) {
    ctx.strokeStyle = ink; ctx.lineWidth = 1.2;
    for (let k = 0; k < 18; k++) {
      ctx.globalAlpha = 0.35 + 0.65 * (k / 18); ctx.beginPath();
      for (let x = 0; x <= S; x += 3) {
        const y = S * 0.1 + k * S * 0.047 + Math.sin(x * 0.045 + k * 0.7) * S * 0.02 * (1 + k / 10);
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  },
  sphere(ctx, S, r, ink) {
    ctx.strokeStyle = ink; ctx.lineWidth = 1;
    const R = S * 0.34;
    ctx.beginPath(); ctx.arc(S / 2, S / 2, R, 0, Math.PI * 2); ctx.stroke();
    for (let k = 1; k < 7; k++) {
      ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.ellipse(S / 2, S / 2, R, R * Math.abs(Math.cos(k * Math.PI / 7)), 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(S / 2, S / 2, R * Math.abs(Math.cos(k * Math.PI / 7)), R, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  },
  radial(ctx, S, r, ink) {
    ctx.strokeStyle = ink; ctx.lineWidth = 1;
    for (let k = 0; k < 140; k++) {
      const a = k / 140 * Math.PI * 2, r1 = S * (0.1 + r() * 0.05), r2 = S * (0.3 + r() * 0.12);
      ctx.globalAlpha = 0.4 + r() * 0.6; ctx.beginPath();
      ctx.moveTo(S / 2 + r1 * Math.cos(a), S / 2 + r1 * Math.sin(a));
      ctx.lineTo(S / 2 + r2 * Math.cos(a), S / 2 + r2 * Math.sin(a)); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  },
  lines(ctx, S, r, ink) {
    ctx.strokeStyle = ink; ctx.lineWidth = 1.2;
    for (let k = 0; k < 7; k++) {
      ctx.beginPath();
      const y0 = S * (0.15 + r() * 0.7), y1 = S * (0.15 + r() * 0.7);
      ctx.moveTo(S * 0.05, y0);
      ctx.bezierCurveTo(S * 0.35, y0 + (r() - 0.5) * S * 0.4, S * 0.65, y1 + (r() - 0.5) * S * 0.4, S * 0.95, y1);
      ctx.stroke();
    }
  },
  nested(ctx, S, r, ink) {
    ctx.strokeStyle = ink; ctx.lineWidth = 1;
    let cx = S / 2, cy = S / 2, R = S * 0.42;
    for (let k = 0; k < 6; k++) {
      ctx.globalAlpha = 1 - k * 0.12;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
      const a = r() * Math.PI * 2; R *= 0.55;
      cx += Math.cos(a) * R * 0.6; cy += Math.sin(a) * R * 0.6;
    }
    ctx.globalAlpha = 1;
  },
};

export function sketch(canvas, systemId, patternId, accent, background = "#07080a") {
  const S = 300;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = S * dpr; canvas.height = S * dpr;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  ctx.fillStyle = background; ctx.fillRect(0, 0, S, S);
  const fn = draw[patternId] || draw.nested;
  fn(ctx, S, rng(hash(systemId)), accent || "#e8e6df");
}
