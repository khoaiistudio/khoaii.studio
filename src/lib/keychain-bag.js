// @ts-nocheck
/**
 * The 3D keychain bag in the hero: three handmade dolls (orange cat, tiger, calico) on a green
 * corduroy bag. Everything is modelled and painted in code, there are no model or texture files.
 *
 * Drag turns the bag (or the chosen doll), a tap on a doll brings it close, a tap beside it goes back.
 * Used by src/components/KeychainBag.astro, which loads this file (and three.js) only when needed.
 *
 * three is pinned to 0.149.0: later versions changed colors and light strength, which changes the look.
 */
import * as T from 'three';

const pause = () => new Promise((r) => setTimeout(r));

/**
 * @param {HTMLCanvasElement} canvas sized by CSS; the model follows its box
 * @param {(index: number) => void} onPick called with the doll now in focus (-1 = whole bag)
 * @returns {Promise<{ pick: (index: number) => void }>} resolves after the first frame is drawn
 */
export async function createKeychainBag(canvas, onPick = () => {}) {
  T.ColorManagement.legacyMode = false;
  const cv = canvas,
    calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let seed = 11;
  const rnd = (a = 1, b) => {
    seed = (seed * 16807) % 2147483647;
    const r = seed / 2147483647;
    return b === undefined ? r * a : a + r * (b - a);
  };
  const R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
  R.outputEncoding = T.sRGBEncoding;
  R.toneMapping = T.LinearToneMapping;
  R.toneMappingExposure = 1;
  R.shadowMap.enabled = true;
  R.shadowMap.type = T.PCFSoftShadowMap;
  const S = new T.Scene();
  {
    const e = new T.Scene();
    e.add(
      new T.Mesh(
        new T.SphereGeometry(20, 16, 12),
        new T.MeshBasicMaterial({ color: '#b99c98', side: T.BackSide }),
      ),
    );
    for (const [x, y, z, s, c] of [
      [0, 14, 5, 9, '#ffffff'],
      [-13, 5, 7, 7, '#fff0dc'],
      [13, 4, 2, 5, '#ffffff'],
      [0, 3, 16, 4, '#ffffff'],
      [0, -14, 0, 14, '#c98f8f'],
    ]) {
      const m = new T.Mesh(new T.BoxGeometry(s, s * 0.5, s), new T.MeshBasicMaterial({ color: c }));
      m.position.set(x, y, z);
      e.add(m);
    }
    S.environment = new T.PMREMGenerator(R).fromScene(e, 0.04).texture;
  }

  /* ---------- canvases ---------- */
  const draw = (n, f) => {
    const c = document.createElement('canvas');
    c.width = c.height = n;
    f(c.getContext('2d'), n);
    return c;
  };
  const tex = (c, srgb = 1) => {
    const t = new T.CanvasTexture(c);
    if (srgb) t.encoding = T.sRGBEncoding;
    t.anisotropy = 8;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    return t;
  };
  function normals(n, h, k) {
    const H = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) H[y * n + x] = h(x, y);
    return tex(
      draw(n, (g) => {
        const d = g.createImageData(n, n);
        for (let y = 0; y < n; y++)
          for (let x = 0; x < n; x++) {
            const a = (H[y * n + ((x + 1) % n)] - H[y * n + ((x + n - 1) % n)]) * -k,
              b = (H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x]) * k,
              l = 1 / Math.hypot(a, b, 1),
              i = (y * n + x) * 4;
            d.data[i] = 127.5 + a * l * 127;
            d.data[i + 1] = 127.5 + b * l * 127;
            d.data[i + 2] = 127.5 + l * 127;
            d.data[i + 3] = 255;
          }
        g.putImageData(d, 0, 0);
      }),
      0,
    );
  }
  /* plain woven cotton, knobbly lace, corduroy ribs */
  const jit = new Float32Array(4096).map(() => rnd());
  const cotton = normals(
    1024,
    (x, y) => {
      const p = 8,
        i = (x / p) | 0,
        j = (y / p) | 0,
        u = (x % p) / p - 0.5,
        v = (y % p) / p - 0.5,
        o = (i + j) & 1;
      return (
        (o ? 1 - u * u * 3.2 - v * v * 0.8 : 1 - v * v * 3.2 - u * u * 0.8) * 0.8 +
        jit[(i * 37 + j * 91) & 4095] * 0.35 +
        Math.sin(x * 0.012 + Math.sin(y * 0.017) * 2) * 0.0
      );
    },
    0.55,
  );
  const lace = normals(
    1024,
    (x, y) => {
      const a = Math.sin(x * 0.2 + Math.sin(y * 0.1) * 1.1),
        b = Math.sin(y * 0.24 + Math.sin(x * 0.1) * 1.1);
      return (
        a * b +
        0.5 * Math.abs(Math.sin(x * 0.1 + y * 0.12)) +
        jit[((x >> 2) * 13 + (y >> 2) * 57) & 4095] * 0.5
      );
    },
    0.75,
  );
  const cord = normals(
    256,
    (x, y) => {
      const u = (x % 32) / 32;
      return (
        Math.pow(Math.sin(u * Math.PI), 0.55) * 5 +
        jit[((x >> 1) * 31 + (y >> 2) * 17) & 4095] * 0.35
      );
    },
    0.55,
  );

  await pause();
  /* ---------- merged small parts ---------- */
  const O = new T.Object3D(),
    K = new T.Color();
  function batch() {
    const pos = [],
      nor = [],
      col = [];
    return {
      add(g, c, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
        O.position.set(...p);
        O.rotation.set(...r);
        Array.isArray(s) ? O.scale.set(...s) : O.scale.setScalar(s);
        O.updateMatrix();
        g = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(O.matrix);
        K.set(c);
        const a = g.attributes.position.array,
          n = g.attributes.normal.array;
        for (let i = 0; i < a.length; i++) {
          pos.push(a[i]);
          nor.push(n[i]);
        }
        for (let i = 0; i < a.length / 3; i++) col.push(K.r, K.g, K.b);
        return this;
      },
      mesh(o, name) {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
        g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
        const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, ...o }));
        m.name = name;
        m.castShadow = m.receiveShadow = true;
        return m;
      },
    };
  }
  const sph = new T.SphereGeometry(1, 20, 14),
    lo = new T.SphereGeometry(1, 10, 7),
    box = new T.BoxGeometry(1, 1, 1),
    cyl = new T.CylinderGeometry(1, 1, 1, 28);
  const v3 = (x, y, z) => new T.Vector3(x, y, z);
  const tube = (p, r, closed = false, n = 0, k = 7) =>
    new T.TubeGeometry(new T.CatmullRomCurve3(p, closed), n || p.length * 4, r, k, closed);
  /* flat strap following points */
  function strap(p, w, t) {
    const q = new T.CatmullRomCurve3(p).getPoints(p.length * 4),
      P = [],
      I = [];
    q.forEach((c, i) => {
      const d = q[Math.min(i + 1, q.length - 1)]
          .clone()
          .sub(q[Math.max(i - 1, 0)])
          .normalize(),
        s = d
          .clone()
          .cross(v3(0, 0, 1))
          .normalize()
          .multiplyScalar(w / 2),
        n = s
          .clone()
          .cross(d)
          .normalize()
          .multiplyScalar(t / 2);
      if (n.z < 0) n.negate();
      for (const [a, b] of [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ]) {
        const v = c.clone().addScaledVector(s, a).addScaledVector(n, b);
        P.push(v.x, v.y, v.z);
      }
      if (i)
        for (let k = 0; k < 4; k++) {
          const a = (i - 1) * 4 + k,
            b = (i - 1) * 4 + ((k + 1) % 4);
          I.push(a, b, a + 4, b, b + 4, a + 4);
        }
    });
    const e = (q.length - 1) * 4;
    I.push(0, 2, 1, 0, 3, 2, e, e + 1, e + 2, e, e + 2, e + 3);
    let g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setIndex(I);
    g = g.toNonIndexed();
    g.computeVertexNormals();
    return g;
  }

  /* ---------- stuffed fabric: any outline, puffed up like a sewn pillow ---------- */
  const sup = (w, h, n, cx = 0, cy = 0, f = (x) => 1, rot = 0) => {
    const p = [];
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * 6.2832,
        c = Math.cos(a),
        s = Math.sin(a),
        y = h * Math.sign(s) * Math.abs(s) ** (2 / n),
        x = w * Math.sign(c) * Math.abs(c) ** (2 / n) * f(y);
      p.push([
        cx + x * Math.cos(rot) - y * Math.sin(rot),
        cy + x * Math.sin(rot) + y * Math.cos(rot),
      ]);
    }
    return p;
  };
  const mir = (p) => p.map(([x, y]) => [-x, y]);
  function pillow(
    shapes,
    [cx, cy],
    Z,
    lay,
    mats,
    { K = 128, M = 22, soft = 2, seam = 0.011 } = {},
  ) {
    let r = new Float32Array(K);
    for (let i = 0; i < K; i++) {
      const a = (i / K) * 6.2832,
        dx = Math.cos(a),
        dy = Math.sin(a);
      for (const s of shapes)
        for (let j = 0; j < s.length; j++) {
          const [ax, ay] = s[j],
            [bx, by] = s[(j + 1) % s.length],
            ex = bx - ax,
            ey = by - ay,
            d = dx * ey - dy * ex;
          if (Math.abs(d) < 1e-9) continue;
          const t = ((ax - cx) * ey - (ay - cy) * ex) / d,
            u = ((ax - cx) * dy - (ay - cy) * dx) / d;
          if (t > r[i] && u >= -1e-6 && u <= 1.000001) r[i] = t;
        }
    }
    for (let q = 0; q < soft; q++)
      r = r.map((v, i) => (r[(i + K - 1) % K] + 2 * v + r[(i + 1) % K]) / 4);
    const at = (a) => {
      const f = ((((a / 6.2832) % 1) + 1) % 1) * K,
        i = f | 0;
      return r[i % K] * (1 - f + i) + r[(i + 1) % K] * (f - i);
    };
    let L = 0;
    for (const v of r) L = Math.max(L, v);
    L *= 1.03;
    const N = 90,
      st = (2 * L) / (N - 1),
      h = new Float32Array(N * N),
      mk = new Uint8Array(N * N);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const x = i * st - L,
          y = j * st - L;
        mk[j * N + i] = Math.hypot(x, y) < at(Math.atan2(y, x)) ? 1 : 0;
      }
    for (let q = 0; q < 190; q++)
      for (let j = 1; j < N - 1; j++)
        for (let i = 1; i < N - 1; i++) {
          const k = j * N + i;
          if (mk[k]) h[k] += 1.88 * ((h[k - 1] + h[k + 1] + h[k - N] + h[k + N] + 1) / 4 - h[k]);
        }
    let mx = 0;
    for (const v of h) mx = Math.max(mx, v);
    const zAt = (x, y) => {
      const u = (x - cx + L) / st,
        v = (y - cy + L) / st,
        i = u | 0,
        j = v | 0;
      if (u < 0 || v < 0 || i > N - 2 || j > N - 2) return 0;
      const a = u - i,
        b = v - j,
        k = j * N + i,
        q = (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + N] * (1 - a) + h[k + N + 1] * a) * b;
      return Z * Math.sqrt(Math.max(0, q) / mx);
    };
    const g = new T.Group(),
      uv = (x, y) => [(x - lay[0]) / lay[2] + 0.5, (y - lay[1]) / lay[2] + 0.5],
      edge = [];
    for (let i = 0; i < K; i++) {
      const a = (i / K) * 6.2832;
      edge.push(v3(cx + Math.cos(a) * r[i], cy + Math.sin(a) * r[i], 0));
    }
    for (const side of [1, -1]) {
      const P = [cx, cy, side * zAt(cx, cy)],
        U = [...uv(cx, cy)],
        I = [];
      const zz = [];
      for (let m = 1; m <= M; m++) {
        const f = Math.sin((m / M) * 1.5708),
          row = [];
        for (let i = 0; i < K; i++) {
          const e = edge[i];
          row.push(m === M ? 0 : zAt(cx + (e.x - cx) * f, cy + (e.y - cy) * f));
        }
        zz.push(
          m === M ? row : row.map((v, i) => (row[(i + K - 1) % K] + 2 * v + row[(i + 1) % K]) / 4),
        );
      }
      for (let m = 1; m <= M; m++) {
        const f = Math.sin((m / M) * 1.5708);
        for (let i = 0; i < K; i++) {
          const x = cx + (edge[i].x - cx) * f,
            y = cy + (edge[i].y - cy) * f;
          P.push(x, y, side * zz[m - 1][i]);
          U.push(...uv(x, y));
          const n = (i + 1) % K,
            b = 1 + (m - 1) * K,
            c = b - K;
          const t = (p, q, s) => (side > 0 ? I.push(p, q, s) : I.push(p, s, q));
          if (m === 1) t(0, b + i, b + n);
          else {
            t(c + i, b + i, b + n);
            t(c + i, b + n, c + n);
          }
        }
      }
      const q = new T.BufferGeometry();
      q.setAttribute('position', new T.Float32BufferAttribute(P, 3));
      q.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
      q.setIndex(I);
      q.computeVertexNormals();
      const m = new T.Mesh(q, side > 0 ? mats[0] : mats[1]);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
    if (seam) {
      const q = tube(
          edge.filter((_, i) => i % 2 === 0),
          seam,
          true,
          K,
          6,
        ),
        p = q.attributes.position,
        u = q.attributes.uv;
      for (let i = 0; i < p.count; i++) u.setXY(i, ...uv(p.getX(i), p.getY(i)));
      const m = new T.Mesh(q, mats[0]);
      m.castShadow = true;
      g.add(m);
    }
    return { g, zAt, edge };
  }
  const cloth = (c, n) =>
    new T.MeshPhysicalMaterial({
      map: tex(c),
      normalMap: n,
      normalScale: new T.Vector2(0.8, 0.8),
      roughness: 0.95,
      sheen: 0.12,
      sheenRoughness: 0.7,
      sheenColor: new T.Color('#fff4ea'),
      envMapIntensity: 0.42,
    });
  /* paint in doll units, y up */
  const paint = (n, l, f) =>
    draw(n, (g) => {
      const s = n / l[2];
      g.setTransform(s, 0, 0, -s, n / 2 - l[0] * s, n / 2 + l[1] * s);
      g.lineCap = g.lineJoin = 'round';
      f(g);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 0.02;
      for (let i = 0; i < n; i += 4) {
        g.fillStyle = i % 8 ? '#000' : '#fff';
        g.fillRect(i, 0, 2, n);
        g.fillRect(0, i, n, 2);
      }
      g.globalAlpha = 1;
    });
  const F = (g, c) => {
    g.fillStyle = c;
    g.fillRect(-3, -3, 6, 6);
  };
  const poly = (g, c, p) => {
    g.fillStyle = c;
    g.beginPath();
    p.forEach((q, i) =>
      i ? (q.length > 2 ? g.bezierCurveTo(...q) : g.lineTo(...q)) : g.moveTo(...q),
    );
    g.closePath();
    g.fill();
  };
  const line = (g, c, w, ...p) => {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    p.forEach((q, i) =>
      i ? (q.length > 2 ? g.quadraticCurveTo(...q) : g.lineTo(...q)) : g.moveTo(...q),
    );
    g.stroke();
  };
  const blot = (g, c, x, y, a, b = a) => {
    g.save();
    g.translate(x, y);
    g.scale(a, b);
    const q = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    q.addColorStop(0, c);
    q.addColorStop(1, c.replace(/[\d.]+\)$/, '0)'));
    g.fillStyle = q;
    g.beginPath();
    g.arc(0, 0, 1, 0, 7);
    g.fill();
    g.restore();
  };
  const dot = (g, c, x, y, a, b = a, t = 0) => {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, a, b, t, 0, 7);
    g.fill();
  };
  const ear = (s, k = 1) => [
    [s * (0.55 - 0.12 * k), 0.37],
    [s * 0.645, 0.4 + 0.25 * k],
    [s * (0.6 + 0.12 * k), 0.33 - 0.02 * k],
  ];

  /* ---------- label prints, from the sewn-in ribbon tags ---------- */
  const label = (k) =>
    draw(256, (g, n) => {
      g.fillStyle = '#fffaf2';
      g.fillRect(0, 0, n, n);
      g.translate(128, 128);
      g.lineCap = 'round';
      if (k === 1)
        for (const [x, y, r, c] of [
          [-62, -50, 32, '#5d9fe8'],
          [54, -44, 50, '#3f8be6'],
          [-14, 52, 42, '#4b95ea'],
        ]) {
          for (let i = 0; i < 5; i++) {
            const a = i * 1.2566 - 1.57;
            g.fillStyle = c;
            g.beginPath();
            g.arc(x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58, r * 0.46, 0, 7);
            g.fill();
          }
          g.fillStyle = '#d9ecff';
          g.beginPath();
          g.arc(x, y, r * 0.42, 0, 7);
          g.fill();
          g.fillStyle = c;
          g.beginPath();
          g.arc(x, y, r * 0.17, 0, 7);
          g.fill();
        }
      else {
        g.strokeStyle = '#5f9a63';
        g.lineWidth = 9;
        for (const [x, y] of [
          [-56, -38],
          [2, -58],
          [52, -34],
        ]) {
          g.beginPath();
          g.moveTo(6, 78);
          g.quadraticCurveTo(x * 0.5, 20, x, y);
          g.stroke();
        }
        g.fillStyle = '#7db47a';
        for (const s of [-1, 1]) {
          g.beginPath();
          g.ellipse(6 + s * 36, 58, 42, 12, -s * 0.4, 0, 7);
          g.fill();
        }
        for (const [x, y] of [
          [-56, -46],
          [2, -68],
          [52, -42],
        ]) {
          g.fillStyle = k ? '#f0705e' : '#ef7f86';
          g.beginPath();
          g.ellipse(x - 9, y, 15, 25, 0.25, 0, 7);
          g.ellipse(x + 9, y, 15, 25, -0.25, 0, 7);
          g.fill();
          g.fillStyle = '#ffb3a6';
          g.beginPath();
          g.ellipse(x, y + 3, 10, 20, 0, 0, 7);
          g.fill();
        }
      }
    });
  const glitter = tex(
    draw(512, (g, n) => {
      g.fillStyle = '#f58fb0';
      g.fillRect(0, 0, n, n);
      for (let i = 0; i < 9000; i++) {
        g.fillStyle = ['#ffd3e1', '#e8668f', '#ffb0c9', '#fff', '#f27aa0'][rnd(5) | 0];
        g.globalAlpha = rnd(0.3, 1);
        g.fillRect(rnd(n), rnd(n), rnd(1.5, 4), rnd(1.5, 4));
      }
    }),
  );
  glitter.repeat.set(1.6, 1.6);
  const gold = new T.MeshStandardMaterial({
    name: 'gold',
    color: '#e6b455',
    metalness: 1,
    roughness: 0.24,
    envMapIntensity: 1.25,
  });
  const starPts = (R0, r0, n = 5) => {
    const p = [];
    for (let i = 0; i < n * 2; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / n,
        r = i % 2 ? r0 : R0;
      p.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    return p;
  };

  /* ================= the three dolls ================= */
  const HL = [0, 0.1, 1.8],
    BL = [0, -0.95, 1.8];
  function doll(k) {
    const g = new T.Group();
    g.name = ['orange-cat', 'tiger', 'calico'][k];
    const cat = k !== 1,
      part = {},
      soft = batch(),
      shine = batch(),
      n = 1024;
    const skin = ['#fff3dc', '#e66f2e', '#fbf8f1'][k];
    /* face paint */
    const face = paint(n, HL, (g) => {
      if (k === 0) {
        F(g, '#f1a548');
        blot(g, 'rgba(255,214,130,.9)', -0.5, 0.18, 0.3, 0.18);
        blot(g, 'rgba(255,208,120,.8)', 0.52, 0.2, 0.34, 0.2);
        for (const s of [-1, 1]) {
          poly(g, '#fbd08a', ear(s, 1.25));
          poly(g, '#b98d74', ear(s, 0.8));
          line(g, 'rgba(140,86,44,.7)', 0.012, [s * 0.62, 0.72], [s * 0.32, 0.42]);
        }
        poly(g, '#fbf5ec', [
          [-1, -0.16],
          [-0.62, -0.1, -0.4, -0.02, -0.24, 0.12],
          [-0.14, 0.21, -0.08, 0.25, 0, 0.25],
          [0.08, 0.25, 0.16, 0.2, 0.26, 0.13],
          [0.44, 0.03, 0.66, 0.0, 1, -0.04],
          [1, -1],
          [-1, -1],
        ]);
        for (const [a, b] of [
          [-0.17, -0.13],
          [-0.08, -0.06],
          [0.01, 0.01],
          [0.09, 0.06],
          [0.18, 0.13],
        ])
          line(g, '#8a4a22', 0.022, [a, 0.55], [b, 0.37 + Math.abs(a) * 0.3]);
        for (const y of [0.1, 0.0]) line(g, '#b56a2a', 0.02, [-0.76, y - 0.02], [-0.64, y + 0.01]);
        for (const y of [0.14, 0.05]) line(g, '#b56a2a', 0.02, [0.76, y], [0.65, y + 0.02]);
        blot(g, 'rgba(246,140,110,.5)', -0.33, 0.06, 0.13, 0.09);
        blot(g, 'rgba(246,140,110,.5)', 0.33, 0.06, 0.13, 0.09);
      }
      if (k === 1) {
        F(g, '#e66f2e');
        for (const s of [-1, 1]) {
          dot(g, '#b23c1e', s * 0.555, 0.475, 0.17, 0.18);
          dot(g, '#f3aab6', s * 0.545, 0.455, 0.115, 0.125);
        }
        for (const [y, w] of [
          [0.42, 0.13],
          [0.355, 0.09],
        ])
          line(g, '#a83a20', 0.032, [-w, y], [0, y - 0.012, w, y]);
        for (const s of [-1, 1])
          for (const [y, w] of [
            [0, 0.12],
            [-0.15, 0.14],
            [-0.3, 0.12],
          ])
            line(g, '#9c3322', 0.055, [s * 0.8, y], [s * (0.76 - w), y + 0.01]);
        blot(g, 'rgba(178,62,22,.6)', -0.42, -0.02, 0.2, 0.16);
        blot(g, 'rgba(178,62,22,.6)', 0.42, -0.02, 0.2, 0.16);
        dot(g, '#fffaf3', -0.062, 0.135, 0.07, 0.055);
        dot(g, '#fffaf3', 0.062, 0.135, 0.07, 0.055);
        dot(g, '#fffaf3', 0, 0.17, 0.075, 0.055);
      }
      if (k === 2) {
        F(g, '#fbf8f1');
        poly(g, '#2d2a28', [
          [-0.95, 0.9],
          [-0.2, 0.9],
          [-0.2, 0.42],
          [-0.26, 0.27, -0.42, 0.2, -0.52, 0.12],
          [-0.6, 0.05, -0.7, -0.02, -0.95, -0.06],
        ]);
        poly(g, '#b8602b', [
          [0.02, 0.9],
          [0.02, 0.5],
          [0.04, 0.34, 0.1, 0.22, 0.22, 0.12],
          [0.38, -0.02, 0.6, -0.12, 0.95, -0.1],
          [0.95, 0.9],
        ]);
        poly(g, '#8f9b76', ear(-1, 0.8));
        poly(g, '#f0ca5e', ear(1, 0.8));
        blot(g, 'rgba(245,150,125,.6)', -0.33, 0.03, 0.16, 0.1);
        blot(g, 'rgba(250,150,115,.65)', 0.27, 0.02, 0.15, 0.1);
      }
    });
    const nape = paint(512, HL, (g) => {
      if (k === 0) {
        F(g, '#f1a548');
        poly(g, '#fbf5ec', [
          [-1, -0.22],
          [-0.4, -0.1, 0.4, -0.1, 1, -0.22],
          [1, -1],
          [-1, -1],
        ]);
        for (const x of [-0.16, 0, 0.16]) line(g, '#8a4a22', 0.026, [x, 0.42], [x, 0.2]);
      }
      if (k === 1) {
        F(g, '#e66f2e');
        for (const y of [0.34, 0.2, 0.06])
          line(g, '#9c3322', 0.05, [-0.2, y], [0, y - 0.03, 0.2, y]);
        for (const s of [-1, 1])
          for (const y of [0, -0.15, -0.3]) line(g, '#9c3322', 0.055, [s * 0.8, y], [s * 0.62, y]);
      }
      if (k === 2) {
        F(g, '#fbf8f1');
        poly(g, '#2d2a28', [
          [-0.95, 0.9],
          [-0.2, 0.9],
          [-0.22, 0.3],
          [-0.4, 0.1, -0.6, 0, -0.95, -0.1],
        ]);
        poly(g, '#b8602b', [
          [0.05, 0.9],
          [0.1, 0.3],
          [0.3, -0.05, 0.6, -0.15, 0.95, -0.1],
          [0.95, 0.9],
        ]);
      }
    });
    const fm = [cloth(face, cotton), cloth(nape, cotton)];
    const hd = sup(0.77, 0.5, 2.75, 0, -0.02, (y) => 1 - y * 0.1);
    const ears =
      k === 1
        ? [sup(0.235, 0.25, 2, 0.555, 0.45), sup(0.235, 0.25, 2, -0.555, 0.45)]
        : [
            [
              [0.24, 0.4],
              [0.655, 0.83],
              [0.79, 0.05],
              [0.4, 0],
            ],
            [
              [-0.24, 0.4],
              [-0.655, 0.83],
              [-0.79, 0.05],
              [-0.4, 0],
            ],
          ];
    part.head = pillow([hd, ...ears], [0, 0], 0.33, HL, fm, { K: 208, M: 28, soft: 3 });
    g.add(part.head.g);
    const hz = (x, y, d = 0) => v3(x, y, part.head.zAt(x, y) + d),
      ln = (p, r, c) =>
        soft.add(
          tube(
            p.map((q) => hz(q[0], q[1], r * 0.6)),
            r,
            false,
            p.length * 7,
          ),
          c,
        );
    /* embroidered details */
    const ey = k === 1 ? 0.225 : 0.235,
      ex = k === 1 ? 0.125 : 0.13;
    for (const s of [-1, 1]) {
      const e = hz(s * ex, ey, 0.012);
      shine.add(sph, '#191310', [e.x, e.y, e.z], [0, 0, 0], [0.033, 0.036, 0.022]);
    }
    if (cat) {
      for (const s of [-1, 1])
        for (const [a, b] of [
          [0.19, 0.215],
          [0.115, 0.07],
        ])
          ln(
            [
              [s * 0.3, a],
              [s * 0.38, (a + b) / 2 + 0.008],
              [s * 0.46, b],
            ],
            0.0085,
            '#3a2620',
          );
      const e = hz(0, 0.215, 0.012);
      soft.add(sph, '#f294a6', [e.x - 0.014, e.y, e.z], [0, 0, 0], [0.026, 0.021, 0.018]);
      soft.add(sph, '#f294a6', [e.x + 0.014, e.y, e.z], [0, 0, 0], [0.026, 0.021, 0.018]);
      ln(
        [
          [0, 0.2],
          [-0.012, 0.165],
          [-0.045, 0.155],
        ],
        0.008,
        '#e98095',
      );
      ln(
        [
          [0, 0.2],
          [0.012, 0.165],
          [0.045, 0.155],
        ],
        0.008,
        '#e98095',
      );
    } else {
      const e = hz(0, 0.215, 0.016);
      shine.add(sph, '#191310', [e.x, e.y, e.z], [0, 0, 0], [0.045, 0.028, 0.026]);
      for (const s of [-1, 1]) {
        const p = [];
        for (let i = 0; i < 20; i++) {
          const a = (i / 20) * 6.2832,
            x = s * 0.225 + Math.cos(a) * 0.15,
            y = 0.2 + Math.sin(a) * 0.115;
          p.push(hz(x, y, 0.016));
        }
        soft.add(tube(p, 0.0175, true, 70, 8), '#fffaf2');
        ln(
          [
            [s * 0.36, 0.255],
            [s * 0.46, 0.262],
            [s * 0.6, 0.215],
          ],
          0.0165,
          '#fffaf2',
        );
      }
      ln(
        [
          [-0.09, 0.262],
          [0, 0.292],
          [0.09, 0.262],
        ],
        0.0165,
        '#fffaf2',
      );
    }
    const flower = (x, y, z, r, c, m) => {
      for (let i = 0; i < 5; i++) {
        const a = i * 1.2566 + 1.57;
        soft.add(
          sph,
          c,
          [x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, z],
          [0, 0, a],
          [r * 0.48, r * 0.42, r * 0.26],
        );
      }
      soft.add(sph, m, [x, y, z + r * 0.14], [0, 0, 0], [r * 0.3, r * 0.3, r * 0.22]);
    };
    if (k === 0) {
      const e = hz(-0.4, 0.33, 0.02);
      flower(e.x, e.y, e.z, 0.092, '#8cc152', '#ffe27a');
    }

    /* clothes */
    const dress = paint(n, BL, (g) => {
      if (k === 0) {
        F(g, '#fff6f3');
        for (let i = -9; i <= 9; i++) {
          const x = i * 0.088;
          poly(g, '#f2b3c6', [
            [x * 0.78 - 0.017, -0.7],
            [x * 0.78 + 0.017, -0.7],
            [x * 1.12 + 0.026, -1.45],
            [x * 1.12 - 0.026, -1.45],
          ]);
        }
        g.fillStyle = 'rgba(240,170,192,.28)';
        for (let y = -1.42; y < -0.7; y += 0.1) g.fillRect(-1, y, 2, 0.045);
      }
      if (k === 1) {
        F(g, '#f4f8ff');
        for (let i = -24; i <= 24; i++) {
          const x = i * 0.036;
          line(g, '#7ea9ea', 0.016, [x * 0.9, -0.7], [x * 1.12, -1.45]);
        }
      }
      if (k === 2) {
        F(g, '#fffaf5');
        g.fillStyle = 'rgba(203,36,38,.62)';
        for (let i = -8; i <= 8; i++) g.fillRect(i * 0.13 - 0.0325, -2, 0.065, 3);
        for (let y = -1.75; y < -0.6; y += 0.13) g.fillRect(-1, y, 2, 0.065);
      }
    });
    const top = paint(512, BL, (g) => {
      F(g, cat ? '#fbf1df' : skin);
      if (cat) {
        for (let y = -1; y < -0.35; y += 0.045)
          for (let x = -0.6; x < 0.6; x += 0.05)
            dot(g, 'rgba(196,168,128,.35)', x + (Math.round(y / 0.045) % 2) * 0.025, y, 0.01);
      }
    });
    const limb = paint(512, BL, (g) => {
      F(g, skin);
      if (k === 2) {
        dot(g, '#b8602b', 0.75, -1.0, 0.13, 0.1, -0.5);
        dot(g, '#2d2a28', 0.24, -1.36, 0.12, 0.1);
        dot(g, '#b8602b', -0.22, -1.52, 0.14, 0.09);
      }
      const c = ['#d9c4a0', '#a83c18', '#d6cfc4'][k];
      g.setLineDash([0.03, 0.024]);
      for (const s of [-1, 1])
        line(g, c, 0.008, [s * 0.5, -0.55], [s * 0.66, -0.74, s * 0.72, -0.98]);
      g.setLineDash([]);
    });
    const lm = cloth(limb, cotton),
      tm = cloth(top, cat ? lace : cotton),
      dm = cloth(dress, cotton);
    const G = (sh, c, z, m, o) => {
      const p = pillow(sh, c, z, BL, [m, m], o);
      g.add(p.g);
      return p;
    };
    part.top = G(
      [
        [
          [-0.32, -0.36],
          [0.32, -0.36],
          [0.44, -0.62],
          [0.53, -0.95],
          [-0.53, -0.95],
          [-0.44, -0.62],
        ],
      ],
      [0, -0.66],
      0.19,
      tm,
      { K: 96, M: 14 },
    );
    for (const s of [-1, 1]) {
      const a = G(
        [sup(0.112, 0.31, 2.3, s * 0.6, -0.76, (y) => 1 - y * 0.7, s * 0.33)],
        [s * 0.6, -0.76],
        0.1,
        lm,
        { K: 64, M: 10 },
      );
      a.g.position.z = -0.01;
    }
    if (cat) {
      for (const s of [-1, 1])
        G([sup(0.125, 0.2, 2.4, s * 0.21, -1.35)], [s * 0.21, -1.35], 0.1, lm, { K: 64, M: 10 });
      const hem = [];
      for (let i = 0; i <= 24; i++) {
        const x = 0.71 - (i / 24) * 1.42;
        hem.push([x, -1.27 - 0.035 * Math.cos(x * 2.2) + 0.012 * Math.sin(x * 17)]);
      }
      part.low = G([[[-0.5, -0.74], [0.5, -0.74], ...hem]], [0, -1.02], 0.235, dm, {
        K: 128,
        M: 18,
        soft: 1,
      });
      /* frayed hem and lace edge */
      for (let i = 0; i < 90; i++) {
        const x = rnd(-0.68, 0.68),
          y = -1.295 - 0.035 * Math.cos(x * 2.2);
        soft.add(
          cyl,
          k ? ['#fff6ee', '#d9534f', '#fff6ee'][i % 3] : ['#fff', '#f6c6d3'][i % 2],
          [x, y - 0.004, rnd(-0.03, 0.03)],
          [rnd(-0.5, 0.5), 0, rnd(-0.6, 0.6)],
          [0.0032, rnd(0.03, 0.065), 0.0032],
        );
      }
      for (let i = 0; i < 19; i++) {
        const x = -0.49 + (i * 0.98) / 18,
          z = Math.max(part.low.zAt(x, -0.775), part.top.zAt(x, -0.775));
        soft.add(sph, '#fdf4e4', [x, -0.765, z + 0.006], [0, 0, 0], [0.03, 0.026, 0.016]);
      }
    } else {
      for (const s of [-1, 1])
        G([sup(0.15, 0.13, 2.3, s * 0.33, -1.36)], [s * 0.33, -1.36], 0.11, lm, { K: 64, M: 10 });
      part.low = G(
        [
          [
            [-0.43, -0.74],
            [0.43, -0.74],
            [0.52, -1.0],
            [0.585, -1.33],
            [0.36, -1.375],
            [0.115, -1.36],
            [0.05, -1.2],
            [0, -1.13],
            [-0.05, -1.2],
            [-0.115, -1.36],
            [-0.36, -1.375],
            [-0.585, -1.33],
            [-0.52, -1.0],
          ],
        ],
        [0, -0.98],
        0.235,
        dm,
        { K: 160, M: 18, soft: 2 },
      );
    }
    const bz = (x, y, d = 0) => v3(x, y, Math.max(part.top.zAt(x, y), part.low.zAt(x, y)) + d);
    const band = (p, w, c) =>
      soft.add(
        strap(
          p.map((q) => bz(q[0], q[1], 0.014)),
          w,
          0.018,
        ),
        c,
      );
    const button = (x, y, r, c, d) => {
      const z = bz(x, y, 0.02).z;
      shine.add(cyl, c, [x, y, z], [1.571, 0, 0], [r, 0.03, r]);
      shine.add(new T.TorusGeometry(r * 0.88, r * 0.15, 10, 36), c, [x, y, z + 0.016]);
      for (const s of [-1, 1])
        shine.add(
          cyl,
          d,
          [x, y + s * r * 0.27, z + 0.0155],
          [1.571, 0, 0],
          [r * 0.13, 0.004, r * 0.13],
        );
      soft.add(box, '#fff8ea', [x, y, z + 0.019], [0, 0, 0], [r * 0.1, r * 0.5, 0.008]);
    };
    if (k === 0)
      for (const s of [-1, 1]) {
        band(
          [
            [s * 0.4, -0.42],
            [s * 0.37, -0.55],
            [s * 0.32, -0.7],
            [s * 0.27, -0.86],
          ],
          0.07,
          '#5a3a2c',
        );
        const x = s * 0.355,
          y = -0.6,
          z = bz(x, y, 0.034).z,
          t = s * -0.24;
        const c = Math.cos(t),
          q = Math.sin(t);
        for (const [a, b, w, h] of [
          [0, 0.055, 0.125, 0.018],
          [0, -0.055, 0.125, 0.018],
          [0.054, 0, 0.018, 0.125],
          [-0.054, 0, 0.018, 0.125],
          [0, 0, 0.11, 0.014],
        ])
          shine.add(
            box,
            '#7a5a48',
            [x + a * c - b * q, y + a * q + b * c, z],
            [0, 0, t],
            [w, h, 0.022],
          );
      }
    if (k === 1) {
      for (const s of [-1, 1]) {
        band(
          [
            [s * 0.41, -0.42],
            [s * 0.36, -0.58],
            [s * 0.3, -0.76],
            [s * 0.24, -0.96],
          ],
          0.06,
          '#d69a5e',
        );
        button(s * 0.29, -0.8, 0.082, '#3d8fe8', '#14457e');
      }
      const z = bz(-0.24, -1.16, 0.02).z;
      flower(-0.24, -1.16, z, 0.085, '#ffd257', '#f0a828');
      for (let i = 0; i < 15; i++) {
        const x = -0.28 + i * 0.04,
          e = bz(x, -0.555, 0.004);
        soft.add(box, '#ffb27f', [x, -0.555 - 0.0 * x, e.z], [0, 0, 0.1], [0.024, 0.007, 0.008]);
      }
    }
    if (cat) {
      button(-0.27, -1.06, 0.105, k ? '#ffd21c' : '#d5e49b', k ? '#6d5200' : '#5c7040');
      const s = new T.Shape(),
        P = starPts(0.27, 0.135);
      const m = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      P.forEach((p, i) => {
        const a = P[(i + 9) % 10],
          b = P[(i + 1) % 10],
          e = i % 2 ? 0.12 : 0.24,
          u = m(p, a, e),
          w = m(p, b, e);
        i ? s.lineTo(...u) : s.moveTo(...u);
        s.quadraticCurveTo(...p, ...w);
      });
      const st = new T.Mesh(
        new T.ExtrudeGeometry(s, {
          depth: 0.02,
          bevelEnabled: true,
          bevelSize: 0.022,
          bevelThickness: 0.022,
          bevelSegments: 4,
          curveSegments: 8,
        }),
        new T.MeshStandardMaterial({
          name: 'glitter',
          map: glitter,
          roughness: 0.45,
          metalness: 0.12,
          envMapIntensity: 0.5,
        }),
      );
      const z = Math.max(bz(0.2, -0.9).z, bz(0.08, -1).z, bz(0.12, -0.8).z);
      st.position.set(0.2, -0.9, z + 0.012);
      st.rotation.set(-0.04, 0.16, -0.12);
      st.castShadow = st.receiveShadow = true;
      g.add(st);
      for (let i = 0; i < 110; i++) {
        const a = rnd(6.283),
          r = Math.sqrt(rnd()) * 0.2,
          x = Math.cos(a) * r,
          y = Math.sin(a) * r;
        const w = (0.27 * Math.cos(Math.PI / 5)) / Math.max(0.5, 1);
        if (r > 0.13 && Math.cos(5 * (a - Math.PI / 2 + 0.12)) < 0.35) continue;
        const q = v3(x, y, 0.0455).applyEuler(st.rotation).add(st.position);
        shine.add(
          box,
          ['#fff', '#ffd7e4', '#ff9dbd'][i % 3],
          [q.x, q.y, q.z],
          [rnd(-0.6, 0.6), rnd(-0.6, 0.6), a],
          [0.011, 0.011, 0.004],
        );
      }
    }
    /* ribbon tag and cord */
    const lt = new T.MeshStandardMaterial({
        name: 'tag',
        map: tex(label(k)),
        roughness: 0.9,
        envMapIntensity: 0.45,
      }),
      tag = new T.Mesh(new T.BoxGeometry(0.31, 0.33, 0.05), lt);
    tag.position.set(0, 0.6, 0);
    tag.castShadow = tag.receiveShadow = true;
    g.add(tag);
    soft.add(cyl, '#f5ead8', [0, 0.765, 0], [0, 0, 1.571], [0.036, 0.4, 0.036]);
    for (const s of [-1, 1]) soft.add(sph, '#f5ead8', [s * 0.2, 0.765, 0], [0, 0, 0], 0.05);
    g.add(
      soft.mesh({ roughness: 0.85, envMapIntensity: 0.45 }, 'stitching'),
      shine.mesh({ roughness: 0.22, envMapIntensity: 0.6 }, 'buttons'),
    );
    return g;
  }

  /* ---------- keychain: star clip, links, doll ---------- */
  const SC = 0.82;
  function keychain(k) {
    const g = new T.Group();
    g.name = ['orange-cat', 'tiger', 'calico'][k] + '-keychain';
    const P = starPts(0.3, 0.175).map((p) => v3(p[0], p[1] - 0.27, 0)),
      pts = [];
    P.forEach((p, i) => {
      const a = P[(i + 9) % 10],
        b = P[(i + 1) % 10],
        e = i % 2 ? 0.25 : 0.2;
      pts.push(
        p.clone().lerp(a, e),
        p
          .clone()
          .lerp(p.clone().add(a.clone().add(b).multiplyScalar(0.5)).multiplyScalar(0.5), 0.12),
        p.clone().lerp(b, e),
      );
    });
    const clip = new T.Mesh(
      tube(pts, 0.036, true, 180, 10),
      new T.MeshStandardMaterial({
        name: 'enamel',
        color: ['#ffd45e', '#7fc4f5', '#ff8fb0'][k],
        roughness: 0.18,
        envMapIntensity: 0.6,
      }),
    );
    clip.castShadow = true;
    g.add(clip);
    const b = batch(),
      n = [2, 5, 2][k];
    let y = -0.49;
    for (let i = 0; i < n; i++) {
      b.add(
        new T.TorusGeometry(0.052, 0.0145, 9, 24),
        '#fff',
        [0, y, 0],
        [0, i % 2 ? 0.15 : 1.45, 0],
        [1, 1.3, 1],
      );
      y -= 0.092;
    }
    b.add(
      new T.TorusGeometry(0.085, 0.016, 10, 32),
      '#fff',
      [0, y - 0.03, 0],
      [0, n % 2 ? 1.45 : 0.12, 0],
    );
    y -= 0.09;
    const m = b.mesh({}, 'links');
    m.geometry.deleteAttribute('color');
    m.material = gold;
    g.add(m);
    const d = doll(k);
    d.scale.setScalar(SC);
    d.position.y = y - 0.765 * SC;
    g.add(d);
    g.userData = { d, cy: d.position.y - 0.3 };
    return g;
  }

  await pause();
  /* ================= the bag ================= */
  const bag = new T.Group();
  bag.name = 'bag';
  S.add(bag);
  const BW = (y) => {
      const t = Math.min(1, y / 4.1),
        r = Math.min(1, y / 0.42);
      return (2.55 + 0.2 * t) * (0.86 + 0.14 * Math.sqrt(1 - (1 - r) ** 2));
    },
    BD = (y) => {
      const t = Math.min(1, y / 4.1),
        r = Math.min(1, y / 0.42);
      return (
        (1.0 - 0.36 * t + 0.05 * Math.sin(t * 3.1416)) * (0.72 + 0.28 * Math.sqrt(1 - (1 - r) ** 2))
      );
    };
  function loft(y0, y1, off, rows, us, vs, inside) {
    const N = 180,
      P = [],
      U = [],
      I = [];
    for (let j = 0; j <= rows; j++) {
      const y = y0 + ((y1 - y0) * j) / rows,
        w = BW(y) + off,
        d = BD(y) + off;
      let u = 0,
        px,
        pz;
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * 6.28319,
          c = Math.cos(a),
          s = Math.sin(a),
          x = w * Math.sign(c) * Math.abs(c) ** 0.5,
          z = d * Math.sign(s) * Math.abs(s) ** 0.5;
        if (i) u += Math.hypot(x - px, z - pz);
        px = x;
        pz = z;
        P.push(x, y, z);
        U.push(u * us, y * vs);
        if (j && i) {
          const q = j * (N + 1) + i,
            r = q - N - 1;
          inside ? I.push(r - 1, r, q - 1, r, q, q - 1) : I.push(r - 1, q - 1, r, r, q - 1, q);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    g.setIndex(I);
    g.computeVertexNormals();
    const n = g.attributes.normal;
    for (let j = 0; j <= rows; j++) {
      const a = j * (N + 1),
        b = a + N,
        x = n.getX(a) + n.getX(b),
        y = n.getY(a) + n.getY(b),
        z = n.getZ(a) + n.getZ(b),
        l = Math.hypot(x, y, z) || 1;
      n.setXYZ(a, x / l, y / l, z / l);
      n.setXYZ(b, x / l, y / l, z / l);
    }
    return g;
  }
  const put = (g, m, name, p = bag) => {
    const q = new T.Mesh(g, m);
    q.name = name;
    q.castShadow = q.receiveShadow = true;
    p.add(q);
    return q;
  };
  const corduroy = new T.MeshPhysicalMaterial({
    name: 'corduroy',
    color: '#2f7a58',
    normalMap: cord,
    normalScale: new T.Vector2(1.1, 1.1),
    roughness: 0.9,
    sheen: 0.3,
    sheenRoughness: 0.45,
    sheenColor: new T.Color('#8fd0a8'),
    envMapIntensity: 0.42,
  });
  const leather = new T.MeshStandardMaterial({
    name: 'leather',
    color: '#b56a35',
    roughness: 0.5,
    envMapIntensity: 0.5,
  });
  put(loft(0, 4.06, 0, 40, 1.15, 0.6), corduroy, 'bag-body');
  const lin = tex(
    draw(128, (g) => {
      g.fillStyle = '#fff3ee';
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = 'rgba(240,120,150,.5)';
      g.fillRect(0, 0, 64, 128);
      g.fillRect(0, 0, 128, 64);
    }),
  );
  put(
    loft(1.6, 4.06, -0.06, 6, 2.4, 2.4, true),
    new T.MeshStandardMaterial({
      name: 'lining',
      map: lin,
      roughness: 0.95,
      envMapIntensity: 0.45,
    }),
    'bag-lining',
  );
  {
    const f = put(
      new T.CylinderGeometry(1, 1, 0.05, 40),
      new T.MeshStandardMaterial({ color: '#e9b9bd', roughness: 1 }),
      'bag-floor',
    );
    f.scale.set(2.45, 1, 0.7);
    f.position.y = 1.7;
    const b = put(new T.CylinderGeometry(1, 1, 0.04, 48), leather, 'bag-base');
    b.scale.set(2.1, 1, 0.66);
    b.position.y = 0.02;
  }
  const lea = (a, b, o) => put(loft(a, b, o, 5, 1, 1), leather, 'trim');
  lea(0.0, 0.46, 0.028);
  lea(3.9, 4.08, 0.04);
  lea(3.4, 3.62, 0.032);
  /* rolled lip, piping */
  const ring = (y, o) => {
    const p = [];
    for (let i = 0; i < 120; i++) {
      const a = (i / 120) * 6.28319,
        c = Math.cos(a),
        s = Math.sin(a);
      p.push(
        v3(
          (BW(y) + o) * Math.sign(c) * Math.abs(c) ** 0.5,
          y,
          (BD(y) + o) * Math.sign(s) * Math.abs(s) ** 0.5,
        ),
      );
    }
    return p;
  };
  put(tube(ring(4.08, -0.01), 0.055, true, 300, 10), leather, 'lip');
  const FZ = (x, y) => BD(y) * (1 - Math.min(0.999, Math.abs(x) / BW(y)) ** 4) ** 0.25;
  const thread = batch(),
    brass = batch();
  const stitch = (y, o) => {
    const c = new T.CatmullRomCurve3(ring(y, o), true),
      n = 150;
    for (let i = 0; i < n; i++) {
      const p = c.getPointAt(i / n),
        t = c.getTangentAt(i / n);
      thread.add(
        box,
        '#ffe9cf',
        [p.x, p.y, p.z],
        [0, Math.atan2(-t.z, t.x), 0],
        [0.062, 0.016, 0.016],
      );
    }
  };
  stitch(0.41, 0.032);
  stitch(3.94, 0.044);
  stitch(3.44, 0.036);
  stitch(3.58, 0.036);
  /* handles */
  for (const f of [1, -1]) {
    const h = new T.Group();
    h.name = 'handle';
    const X = 0.875,
      w = 0.115,
      s = new T.Shape(),
      y0 = 2.72,
      y1 = 4.7,
      ry = 1.25;
    s.moveTo(-X - w, y0 + 0.1);
    s.lineTo(-X - w, y1);
    s.absellipse(0, y1, X + w, ry + w, Math.PI, 0, true);
    s.lineTo(X + w, y0 + 0.1);
    s.quadraticCurveTo(X, y0 - 0.06, X - w, y0 + 0.1);
    s.lineTo(X - w, y1);
    s.absellipse(0, y1, X - w, ry - w, 0, Math.PI, false);
    s.lineTo(-X + w, y0 + 0.1);
    s.quadraticCurveTo(-X, y0 - 0.06, -X - w, y0 + 0.1);
    const m = put(
      new T.ExtrudeGeometry(s, {
        depth: 0.045,
        bevelEnabled: true,
        bevelSize: 0.014,
        bevelThickness: 0.014,
        bevelSegments: 3,
        curveSegments: 48,
      }),
      leather,
      'strap',
      h,
    );
    const st = batch(),
      rv = batch();
    for (const x of [-X, X]) {
      for (const q of [-1, 1])
        for (let y = y0 + 0.16; y < y1; y += 0.085)
          st.add(box, '#ffe9cf', [x + q * (w - 0.028), y, 0.062], [0, 0, 0], [0.014, 0.055, 0.012]);
      for (const y of [2.92, 3.78]) {
        rv.add(sph, '#fff', [x, y, 0.06], [0, 0, 0], [0.062, 0.062, 0.035]);
      }
    }
    for (const e of [-1, 1])
      for (let i = 1; i < 46; i++) {
        const a = (i / 46) * Math.PI,
          rx = X + e * (w - 0.028),
          r = ry + e * (w - 0.028);
        st.add(
          box,
          '#ffe9cf',
          [Math.cos(a) * rx, y1 + Math.sin(a) * r, 0.062],
          [0, 0, Math.atan2(Math.cos(a) * r, -Math.sin(a) * rx)],
          [0.055, 0.014, 0.012],
        );
      }
    h.add(st.mesh({ roughness: 0.8, envMapIntensity: 0.45 }, 'handle-thread'));
    const rr = rv.mesh({}, 'rivets');
    rr.geometry.deleteAttribute('color');
    rr.material = gold;
    h.add(rr);
    const za = FZ(X, 2.72) + 0.03,
      zb = FZ(X, 4.06) + 0.05,
      t = Math.atan2(zb - za, 1.34);
    h.rotation.x = t;
    h.position.set(0, 2.72 - 2.72 * Math.cos(t), za - 2.72 * Math.sin(t));
    const o = new T.Group();
    o.add(h);
    if (f < 0) o.rotation.y = Math.PI;
    bag.add(o);
  }
  /* D-rings for the keychains */
  const HX = [-1.75, 0, 1.75],
    HY = 3.3,
    HZ = HX.map((x) => FZ(x, 3.4) + 0.075);
  HX.forEach((x, i) => {
    const z = HZ[i];
    put(new T.BoxGeometry(0.26, 0.3, 0.035), leather, 'tab').position.set(x, 3.5, z - 0.02);
    brass.add(
      new T.TorusGeometry(0.115, 0.024, 10, 30, Math.PI),
      '#fff',
      [x, 3.345, z],
      [0, 0, Math.PI],
    );
    brass.add(cyl, '#fff', [x, 3.345, z], [0, 0, 1.571], [0.024, 0.23, 0.024]);
    brass.add(sph, '#fff', [x, 3.53, z + 0.004], [0, 0, 0], [0.045, 0.045, 0.022]);
  });
  bag.add(thread.mesh({ roughness: 0.8, envMapIntensity: 0.45 }, 'thread'));
  {
    const m = brass.mesh({}, 'hardware');
    m.geometry.deleteAttribute('color');
    m.material = gold;
    bag.add(m);
  }
  /* a small bunch of flowers inside */
  {
    const b = batch();
    [
      [-1.75, 5.0, 0.1, '#ff7f9f'],
      [-1.35, 5.45, -0.15, '#ffd25a'],
      [-0.55, 5.1, 0, '#ff6f61'],
      [-0.05, 5.5, -0.2, '#ff9fba'],
      [0.5, 5.05, 0.05, '#ffd25a'],
      [1.4, 5.4, -0.1, '#ff6f61'],
      [1.8, 4.95, 0.1, '#ff9fba'],
    ].forEach(([x, y, z, c], i) => {
      const l = (x > 0 ? -1 : 1) * 0.0 - x * 0.09,
        p = [v3(x * 0.55, 1.8, z), v3(x * 0.8, 3.6, z), v3(x, y, z)];
      b.add(tube(p, 0.035, false, 14), '#5d9d4d');
      const d = new T.Color(c).offsetHSL(0, 0, -0.05);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * 6.283,
          o = k % 2;
        b.add(
          sph,
          o ? c : '#' + d.getHexString(),
          [x + Math.cos(a) * 0.105, y + 0.2, z + Math.sin(a) * 0.105],
          [0, -a, l - 0.12],
          [0.1, 0.27, 0.15],
        );
      }
      for (const s of [-1, 1]) {
        const q = new T.SphereGeometry(1, 12, 16),
          A = q.attributes.position;
        for (let k = 0; k < A.count; k++) {
          const yy = A.getY(k);
          A.setX(k, A.getX(k) + s * yy * yy * 1.6 * (yy > 0 ? 1 : 0.2));
        }
        q.computeVertexNormals();
        b.add(
          q,
          i % 2 ? '#6fae58' : '#4f9048',
          [x * 0.8 + s * 0.14, 4.15 + (i % 3) * 0.12, z + s * 0.05],
          [0, i * 1.1, 0],
          [0.1, 0.72, 0.035],
        );
      }
    });
    for (const [x, y, z] of [
      [-1.0, 4.75, 0.2],
      [0.2, 4.72, 0.25],
      [1.05, 4.8, 0.15],
    ]) {
      b.add(tube([v3(x * 0.7, 2, z), v3(x, y, z)], 0.022, false, 8), '#5d9d4d');
      for (let k = 0; k < 11; k++) {
        const a = (k / 11) * 6.283;
        b.add(
          sph,
          '#fffdf8',
          [x + Math.cos(a) * 0.16, y + Math.sin(a) * 0.16, z + 0.04],
          [0, 0, a],
          [0.105, 0.042, 0.02],
        );
      }
      b.add(sph, '#ffc233', [x, y, z + 0.055], [0, 0, 0], [0.08, 0.08, 0.05]);
    }
    bag.add(b.mesh({ roughness: 0.65, envMapIntensity: 0.45 }, 'flowers'));
  }
  /* hang them */
  const keys = [];
  for (const [i, x] of HX.entries()) {
    await pause();
    const k = keychain(i);
    k.position.set(x, HY, HZ[i] + 0.03);
    k.rotation.x = -0.17;
    bag.add(k);
    const h = new T.Mesh(
      new T.BoxGeometry(1.35, 2.1, 0.6),
      new T.MeshBasicMaterial({ visible: false }),
    );
    h.name = 'hit';
    h.position.y = k.userData.cy;
    h.userData.i = i;
    k.add(h);
    k.userData.hit = h;
    Object.assign(k.userData, { z: k.position.z, y: HY, ang: 0, vel: 0, spin: 0, to: 0, out: 0 });
    keys.push(k);
  }
  await pause();

  /* ---------- light and floor ---------- */
  S.add(new T.HemisphereLight('#fff6f0', '#e0a0a0', 0.2));
  const sun = new T.DirectionalLight('#fff1dd', 0.92);
  sun.position.set(-5, 10, 11);
  sun.target.position.set(0, 2.4, 0);
  S.add(sun, sun.target);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(2048);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5.5, bottom: -5, near: 2, far: 28 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.018;
  sun.shadow.radius = 5;
  const fill = new T.DirectionalLight('#ffd9e0', 0.16);
  fill.position.set(7, 4, 6);
  S.add(fill);
  const fl = new T.Mesh(
    new T.PlaneGeometry(60, 60),
    new T.ShadowMaterial({ color: '#3a2c22', opacity: 0.24 }),
  );
  fl.rotation.x = -1.571;
  fl.receiveShadow = true;
  S.add(fl);
  const ao = new T.Mesh(
    new T.PlaneGeometry(8.6, 4.6),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      map: tex(
        draw(256, (g) => {
          const q = g.createRadialGradient(128, 128, 20, 128, 128, 126);
          q.addColorStop(0, 'rgba(58,44,34,.55)');
          q.addColorStop(0.55, 'rgba(58,44,34,.22)');
          q.addColorStop(1, 'rgba(58,44,34,0)');
          g.fillStyle = q;
          g.fillRect(0, 0, 256, 256);
        }),
      ),
    }),
  );
  ao.rotation.x = -1.571;
  ao.position.y = 0.004;
  bag.add(ao);
  ao.name = 'soft-shadow';

  /* ---------- camera and touch ---------- */
  const cam = new T.PerspectiveCamera(27, 1, 0.1, 80),
    cur = { x: 0, y: 2.95, z: 0, r: 18, yaw: -0.7, e: 0.12 },
    to = { ...cur, yaw: -0.34 };
  let sel = -1,
    raf = 0,
    last = 0,
    idle = 0,
    seen = true,
    pv = 0;
  function aim() {
    const w = cv.clientWidth || 1,
      h = cv.clientHeight || 1,
      tn = Math.tan((27 * Math.PI) / 360),
      as = w / h;
    if (sel < 0)
      Object.assign(to, {
        x: 0,
        y: 2.82,
        z: 0,
        r: Math.max(3.65 / tn, 3.35 / tn / as) + 0.8,
        e: 0.13,
      });
    else {
      const k = keys[sel];
      Object.assign(to, {
        x: k.position.x,
        y: HY + k.userData.cy + 0.3,
        z: k.userData.z + 1.5,
        r: Math.max(1.72 / tn, 1.0 / tn / as),
        e: 0.03,
        yaw: 0,
      });
    }
  }
  function pick(i) {
    sel = i;
    keys.forEach((k) => (k.userData.to = 0));
    if (i < 0) to.yaw = -0.34;
    else keys[i].userData.to = 0.18;
    aim();
    idle = 0;
    onPick(i);
    if (calm) Object.assign(cur, to);
    ask();
  }
  function size() {
    R.setPixelRatio(Math.min(devicePixelRatio, 2));
    const w = cv.clientWidth || 1,
      h = cv.clientHeight || 1;
    R.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    aim();
    if (calm) Object.assign(cur, to);
    ask();
  }
  function frame(t) {
    raf = 0;
    const dt = Math.min(0.033, (t - last) / 1e3 || 0.016);
    last = t;
    const s = calm ? 0 : t / 1e3,
      q = calm ? 1 : 1 - Math.exp(-dt * 4.2);
    idle += dt;
    const p = cur.yaw;
    for (const k in cur) cur[k] += (to[k] - cur[k]) * q;
    const sway =
      calm || sel >= 0 ? 0 : Math.sin(s * 0.45) * 0.22 * Math.min(1, Math.max(0, idle - 1) / 3);
    bag.rotation.y = cur.yaw + sway;
    const v = calm ? 0 : (cur.yaw - p) / dt,
      acc = (v - pv) / dt;
    pv = v;
    keys.forEach((k, i) => {
      const u = k.userData,
        on = sel === i; /* swing: a little pendulum pushed by the bag */
      if (!calm) {
        u.vel +=
          (-26 * u.ang -
            1.9 * u.vel -
            Math.max(-14, Math.min(14, acc)) * 0.16 +
            Math.sin(s * 1.1 + i * 2) * 0.12) *
          dt;
        u.ang = Math.max(-0.32, Math.min(0.32, u.ang + u.vel * dt));
      }
      u.out += ((on ? 1 : 0) - u.out) * q;
      k.position.z = u.z + u.out * 1.5;
      k.rotation.z = u.ang;
      k.rotation.x = -0.17 * (1 - u.out) + (calm ? 0 : Math.sin(s * 0.9 + i) * 0.008);
      u.spin += (u.to - u.spin) * (calm ? 1 : 1 - Math.exp(-dt * 7));
      u.d.rotation.y = u.spin + (calm ? 0 : Math.sin(s * 0.8 + i * 1.7) * (on ? 0.14 : 0.05));
    });
    cam.position.set(cur.x, cur.y + Math.sin(cur.e) * cur.r, cur.z + Math.cos(cur.e) * cur.r);
    cam.lookAt(cur.x, cur.y, cur.z);
    R.render(S, cam);
    if (!calm && seen) ask();
  }
  function ask() {
    if (!raf) raf = requestAnimationFrame(frame);
  }
  const ray = new T.Raycaster(),
    hits = keys.map((k) => k.userData.hit);
  function under(e) {
    const b = cv.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - b.left) / b.width) * 2 - 1,
        1 - ((e.clientY - b.top) / b.height) * 2,
      ),
      cam,
    );
    const h = ray.intersectObjects(hits)[0];
    return h && Math.abs(Math.sin(bag.rotation.y / 2)) < 0.75 ? h.object.userData.i : -1;
  }
  let d = null;
  cv.onpointerdown = (e) => {
    d = { x: e.clientX, m: 0, y: to.yaw, s: sel < 0 ? 0 : keys[sel].userData.to };
    cv.setPointerCapture(e.pointerId);
  };
  cv.onpointermove = (e) => {
    if (!d) {
      cv.style.cursor = under(e) >= 0 ? 'pointer' : '';
      return;
    }
    const x = e.clientX - d.x;
    d.m = Math.max(d.m, Math.abs(x));
    idle = 0;
    if (sel < 0) to.yaw = d.y + x * 0.0085;
    else keys[sel].userData.to = d.s + x * 0.011;
    ask();
  };
  cv.onpointerup = (e) => {
    if (d && d.m < 6) {
      const i = under(e);
      if (i >= 0 && i !== sel) pick(i);
      else if (sel >= 0 && i < 0) pick(-1);
    }
    d = null;
  };
  cv.onpointercancel = () => (d = null);
  cv.addEventListener('keydown', (e) => {
    const s = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (s) {
      e.preventDefault();
      idle = 0;
      sel < 0 ? (to.yaw += s * 0.35) : (keys[sel].userData.to += s * 0.5);
      ask();
    }
    if (e.key === 'Escape') pick(-1);
  });
  let onScreen = true;
  const wake = () => {
    seen = onScreen && !document.hidden;
    if (seen) ask();
  };
  document.addEventListener('visibilitychange', wake);
  new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    wake();
  }).observe(cv);
  new ResizeObserver(size).observe(cv);
  size();
  Object.assign(cur, to);
  idle = 0;
  frame(performance.now());
  return { pick };
}
