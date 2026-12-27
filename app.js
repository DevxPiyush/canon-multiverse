"use strict";
let canvas = document.getElementById("scene");
const gl = canvas.getContext("webgl2", {
  antialias: false,
  alpha: false,
  powerPreference: "high-performance",
});
const TAU = 6.28318530718,
  reduced = matchMedia("(prefers-reduced-motion: reduce)").matches,
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  lerp = (a, b, t) => a + (b - a) * t;
let seed = 94497;
function rnd() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}
const vec = (x = 0, y = 0, z = 0) => [x, y, z],
  add = (a, b) => a.map((v, i) => v + b[i]),
  sub = (a, b) => a.map((v, i) => v - b[i]),
  mul = (a, s) => a.map((v) => v * s),
  mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)),
  dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0),
  cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ],
  len = (a) => Math.hypot(...a),
  norm = (a) => mul(a, 1 / (len(a) || 1));
function rot(p, rx, ry, rz) {
  let [x, y, z] = p,
    c = Math.cos(rx),
    s = Math.sin(rx);
  [y, z] = [y * c - z * s, y * s + z * c];
  c = Math.cos(ry);
  s = Math.sin(ry);
  [x, z] = [x * c + z * s, z * c - x * s];
  c = Math.cos(rz);
  s = Math.sin(rz);
  return [x * c - y * s, x * s + y * c, z];
}
const warm = [
  [0.94, 0.29, 0.038],
  [0.85, 0.047, 0.17],
  [0.7, 0.065, 0.29],
  [1, 0.48, 0.1],
  [0.4, 0.085, 0.7],
  [0.14, 0.2, 0.7],
];
const silk = [0.22, 0.075, 0.44],
  silkWarm = [0.55, 0.09, 0.23];
const universePhotos = [
  "image.png",
  "image copy.png",
  "image copy 2.png",
  "image copy 3.png",
  "image copy 4.png",
  "image copy 5.png",
  "image copy 6.png",
  "image copy 7.png",
  "image copy 8.png",
  "image copy 9.png",
];
// Height, depth, radius and orientation of each branch of the web.
const branches = [
  [-176, 200, 845, 0, 0, 0],
  [235, -100, 476, .14, .21, -.13],
  [-275, 45, 493, -.12, -.18, .19],
  [235, 95, 510, .12, -.28, -.1],
  [-175, 145, 560, -.21, .29, .12],
  [245, -115, 512, .18, .32, .33],
  [-58, 45, 470, -.12, -.28, -.32],
];
const meshes = [],
  links = [],
  spiders = [],
  wirePaths = [],
  webverts = [],
  portalSpacing = 965,
  maxTravel = branches.length * portalSpacing;
const WORLD_PERIOD = maxTravel,
  periodicShift = (x, eyeX) =>
    Math.round((eyeX - x) / WORLD_PERIOD) * WORLD_PERIOD,
  shiftPoint = (p, d) => [p[0] + d, p[1], p[2]],
  wrapPosition = (x) => x - WORLD_PERIOD * Math.floor(x / WORLD_PERIOD);
function vertex(out, p, n, c, kind, phase) {
  out.push(...p, ...n, ...c, kind, phase);
}
function tube(out, a, b, ra, rb, col, kind = 1, phase = 0, steps = 6) {
  let axis = norm(sub(b, a));
  if (len(sub(b, a)) < 0.001) return;
  let u = norm(cross(axis, Math.abs(axis[1]) > 0.94 ? [1, 0, 0] : [0, 1, 0])),
    v = cross(axis, u);
  for (let i = 0; i < steps; i++) {
    let angle = (i * TAU) / steps,
      next = ((i + 1) * TAU) / steps,
      n1 = add(mul(u, Math.cos(angle)), mul(v, Math.sin(angle))),
      n2 = add(mul(u, Math.cos(next)), mul(v, Math.sin(next))),
      p1 = add(a, mul(n1, ra)),
      p2 = add(a, mul(n2, ra)),
      p3 = add(b, mul(n1, rb)),
      p4 = add(b, mul(n2, rb));
    vertex(out, p1, n1, col, kind, phase);
    vertex(out, p2, n2, col, kind, phase);
    vertex(out, p3, n1, col, kind, phase + 0.32);
    vertex(out, p2, n2, col, kind, phase);
    vertex(out, p4, n2, col, kind, phase + 0.32);
    vertex(out, p3, n1, col, kind, phase + 0.32);
  }
}
function pathTube(out, points, rad, col, phase, kind = 1, steps = 6) {
  if (out === webverts) {
    const center = points[Math.floor(points.length / 2)];
    if (kind === 1)
      rad *= center[2] > 250 ? 1.34 : center[2] < -1000 ? 1.13 : 1.27;
    else if (kind === 8) rad *= 1.09;
    wirePaths.push({ points, rad, col, phase, kind, center });
  }
  for (let i = 1; i < points.length; i++)
    tube(
      out,
      points[i - 1],
      points[i],
      rad,
      rad,
      col,
      kind,
      phase + i * 0.55,
      steps,
    );
}
function sphere(
  out,
  center,
  side,
  fw,
  up,
  r,
  color,
  kind = 0,
  mark = false,
  detail = 10,
) {
  function sample(a, b) {
    let q = [Math.cos(a) * Math.sin(b), Math.sin(a) * Math.sin(b), Math.cos(b)];
    let p = add(
      center,
      add(
        add(mul(side, q[0] * r[0]), mul(fw, q[1] * r[1])),
        mul(up, q[2] * r[2]),
      ),
    );
    let n = norm(
      add(
        add(mul(side, q[0] / r[0]), mul(fw, q[1] / r[1])),
        mul(up, q[2] / r[2]),
      ),
    );
    let c = color;
    if (
      mark &&
      q[2] > 0.15 &&
      Math.abs(q[0]) < 0.23 + 0.14 * Math.cos(q[1] * 9) &&
      Math.abs(q[1]) < 0.86
    )
      c = [0.65, 0.035, 0.055];
    return [p, n, c];
  }
  for (let i = 0; i < detail; i++)
    for (let j = 0; j < detail * 2; j++) {
      let a = (j * TAU) / (detail * 2),
        b = (i * Math.PI) / detail,
        a2 = ((j + 1) * TAU) / (detail * 2),
        b2 = ((i + 1) * Math.PI) / detail;
      let pts = [sample(a, b), sample(a2, b), sample(a, b2), sample(a2, b2)];
      for (let k of [0, 1, 2, 1, 3, 2]) vertex(out, ...pts[k], kind, 0);
    }
}
function projectionRing(w) {
  return Math.min(
    w.grid[0].length - 1,
    w.primary ? 4 : w.center[2] > 280 ? 2 : w.center[2] < -1200 ? 5 : 4,
  );
}
function createWeb(
  center,
  radius,
  rx,
  ry,
  rz,
  spokes,
  rings,
  palette,
  primary,
  phase,
) {
  const meshStart = webverts.length / 11;
  let nodes = [],
    edges = [],
    angles = Array.from({length: spokes}, (_, i) => Math.PI / 2 + i * TAU / spokes);
  function node(p) {
    const n = { p, edges: [] };
    nodes.push(n);
    return n;
  }
  let hub = node(center),
    normal = rot([0, 0, 1], rx, ry, rz),
    grid = [];
  const frontRim = [[120,525],[-438,228],[-362,-166],[-65,-524],[520,-298],[550,294]];
  for (let i = 0; i < spokes; i++) {
    grid[i] = [];
    for (let j = 0; j < rings; j++) {
      if (spokes === 6) {
        const [x,y] = frontRim[i];
        const scale = (j + 1) / 5;
        grid[i][j] = node(add(center, [x*scale,y*scale,0]));
        continue;
      }
      const f = (j + 1) / rings * (1 + .08 * Math.sin(i * 2.3 + phase)
        + Math.max(0, j - 4) * .032 * Math.sin(i * 4 + phase));
      const a = angles[i], r = radius * f;
      const z = j <= 4 ? 0 : 28 * Math.sin(i + phase) * (j - 4);
      grid[i][j] = node(
        add(center, rot([Math.cos(a) * r, Math.sin(a) * r, z], rx, ry, rz)),
      );
    }
  }
  function edge(a, b, pts, thick, col, kind = 1) {
    let lengths = [0];
    for (let i = 1; i < pts.length; i++)
      lengths.push(lengths[i - 1] + len(sub(pts[i], pts[i - 1])));
    let e = { a, b, pts, lengths, length: lengths.at(-1), normal };
    a.edges.push(e);
    b.edges.push(e);
    edges.push(e);
    links.push(e);
    pathTube(
      webverts,
      pts,
      thick,
      col,
      phase + rnd() * 8,
      kind,
      primary ? 5 : 3,
    );
    return e;
  }
  const opening = projectionRing({ center, grid, primary });
  const outerMidpoints = [];
  for (let i = 0; i < spokes; i++)
    for (let j = 0; j < rings; j++) {
      let a = j ? grid[i][j - 1] : hub,
        b = grid[i][j],
        c = grid[(i + 1) % spokes][j],
        col = palette[(i + j) % palette.length];
      // Large open cells are bounded by load-bearing radial strands; interior art is not covered by a grid.
      if (j > opening) {
        let mid = add(
          mix(a.p, b.p, 0.5),
          mul(normal, Math.sin(i + j * 2.7 + phase) * radius * 0.009),
        );
        if (j === rings - 1) outerMidpoints.push(mid);
        edge(
          a,
          b,
          [a.p, mid, b.p],
          (radius > 600 ? 3.7 : 2.3) * (1 + 0.8 * rnd()),
          col,
        );
      }
      if (j >= opening) {
        let m = mix(
            mix(b.p, c.p, 0.5),
            center,
            j === opening ? 0 : 0.008 + 0.01 * Math.sin(i + j + phase),
          ),
          points = [];
        for (let k = 0; k <= 3; k++) {
          let t = k / 3,
            u = 1 - t;
          points.push(
            add(add(mul(b.p, u * u), mul(m, 2 * u * t)), mul(c.p, t * t)),
          );
        }
        edge(
          b,
          c,
          points,
          (radius > 600 ? 3.1 : 1.85) * (1 + 0.6 * rnd()),
          palette[(i + j + 1) % palette.length],
        );
      }
    }
  // Thread a fine, slightly bowed ring through the outer spokes.
  outerMidpoints.forEach((p, k) => {
    const q = outerMidpoints[(k + 1) % outerMidpoints.length];
    const bend = mix(mix(p, q, .5), center, .025);
    pathTube(webverts, [p, bend, q], 1.35, [.85,.28,.115], phase+k, 8, 5);
    // Alternate the diagonal ties between the outer ring and its inner seam.
    const corner = grid[k].at(k % 2 ? -1 : -2).p;
    pathTube(webverts, [corner, bend], 1.15, [.71,.19,.13], phase+k, 8, 4);
  });
  meshes.push({
    center,
    radius,
    grid,
    nodes,
    edges,
    normal,
    primary,
    phase,
    start: meshStart,
    count: webverts.length / 11 - meshStart,
  });
  return meshes.at(-1);
}
const prim = branches.map(([y,z,r,rx,ry,rz], i) =>
  createWeb([i * portalSpacing, y, z], r, rx, ry, rz, i === 0 ? 6 : 7, i === 0 ? 6 : 8, warm, true, i * .7));
const connectorMeshes = [];
function joinWebs(a, b, idx) {
  const start = webverts.length / 11;
  const bridges = [];
  for (let j = 0; j < 2; j++) {

    let p = a.grid[a.grid.length-1-j].at(-1).p,
      q = b.grid[1+j].at(-1).p,
      points = [];
    const span = len(sub(p, q)),
      sag = clamp(span * 0.13, 22, 210) * (j % 2 ? 1 : -1),
      depth = clamp(span * 0.09, 10, 115);
    for (let k = 0; k <= 5; k++) {
      let t = k / 5,
        r = mix(p, q, t);
      r[1] += Math.sin(t * Math.PI) * sag;
      r[2] += Math.sin(t * Math.PI) * depth * (j % 2 ? 1 : -1);
      points.push(r);
    }
    bridges.push(points);
    pathTube(webverts, points, span > 1100 ? 1.6 : 3.5, warm[j], idx + j, 1, 5);
  }
  // Lace the two spans together at shared points, leaving the portraits open.
  for (const k of [1,2,3,4]) {
    const p = bridges[0][k], q = bridges[1][k];
    const mid = mix(p,q,.5);
    mid[0] += k < 3 ? 24 : -24;
    const inner = k === 2 || k === 3;
    pathTube(webverts, [p,mid,q], inner ? 1 : 1.25, inner ? silkWarm : warm[1],
      idx+k, inner ? 8 : 1, 4);
  }
  connectorMeshes.push({
    center: mix(a.center, b.center, 0.5),
    radius: len(sub(a.center, b.center)) * 0.5 + Math.max(a.radius, b.radius),
    start,
    count: webverts.length / 11 - start,
  });
}
for (let i = 0; i < prim.length - 1; i++)
  joinWebs(prim[i], prim[i + 1], i);
// The last mesh is physically woven into the next copy of the first mesh.
const wrapFirst = {
  ...prim[0],
  center: shiftPoint(prim[0].center, WORLD_PERIOD),
  grid: prim[0].grid.map((row) =>
    row.map((n) => ({ ...n, p: shiftPoint(n.p, WORLD_PERIOD) })),
  ),
};
joinWebs(prim.at(-1), wrapFirst, prim.length - 1);
// Extend the top and bottom junctions into the foreground. The distant
// lattice follows the same anchors behind the portraits.
for (let i = 0; i < prim.length; i++) {
  const a = prim[i], b = prim[i + 1] || wrapFirst;
  const start = webverts.length / 11;
  const anchor = (w,sign) => [w.center[0] + sign * 70, sign * 855, 160 + w.center[2] * .52];
  // Frame every gap with the same three ties, keeping them outside the art.
  const rim = k => a.grid[k].at(-1).p;
  const side = a.center[1] > 0 ? -1 : 1;
  const tie = (p,q,width) => {
    const mid = mix(p,q,.5);
    mid[2] += 52;
    pathTube(webverts,[p,mid,q],width,warm[3],i,1,6);
  };
  tie(rim(side > 0 ? 0 : 3), anchor(a,side), 3.4);
  tie(rim(a.grid.length-1),anchor(b,1),2.5);
  tie(rim(a.grid.length-2),anchor(b,-1),2.5);
  if (a.grid.length === 6) tie(rim(2),anchor(a,-1),2.4);
  for (const sign of [1,-1]) {
    const tip = sign === 1 ? 0 : 3;
    const p = anchor(a,sign), q = anchor(b,sign);
    const joint = [a.center[0] + portalSpacing / 2, sign * (720 + 70 * Math.sin(i*4)), -80];
    if (sign * a.center[1] > 0) pathTube(webverts, [a.grid[tip].at(-1).p,p], 4, warm[0], i, 1, 5);
    pathTube(webverts, [p,joint,q], 6, warm[3], i, 1, 6);
    if (sign * b.center[1] > 0) pathTube(webverts, [joint, b.grid[sign === 1 ? 1 : 2].at(-1).p],
      3.3, warm[1], i, 1, 5);
    if (sign < 0) {
      // Recessed orb webs share the lower scaffold and parallax behind the portals.
      const hub = [a.center[0]+380, -490+185*Math.sin(i*2), -1140];
      const radii = [.18,.31,.46,.62,.80,1];
      const rays = Array.from({length:13}, (_,k) => {
        const angle = k*TAU/13 + .23*i;
        const end = add(hub, [610*Math.cos(angle),740*Math.sin(angle),105*Math.sin(3*angle)]);
        const points = [hub,...radii.map(t=>mix(hub,end,t))];
        pathTube(webverts,points,1.85,[.47,.105,.29],i+k,8,4);
        return points;
      });
      for (let n=1;n<=radii.length;n++) {
        const ring = rays.map(ray=>ray[n]);
        pathTube(webverts,[...ring,ring[0]],1.7,[.38,.085,.36],i+n,8,4);
      }
      pathTube(webverts,[p,rays[9].at(-1),mix(hub,q,.69),q],1.6,silkWarm,i,8,4);
      continue;
    }
    let previousRing;
    for (let layer = 0; layer < 2; layer++) {
      const back = w => w.grid.map((g,k) => {
        const v = g.at(-1).p;
        return [v[0]+330, v[1]+sign*(930+layer*135), -1620+v[2]*.3+k*35];
      });
      const ring = back(a);
      pathTube(webverts, [...ring,ring[0]], 2, warm[2], i, 1, 4);
      if (previousRing) {
        const ties = ring.length === 6 ? ring.keys() : [0,1,2,4,5];
        for (const k of ties) pathTube(webverts,[ring[k],previousRing[k]],1.5,warm[2],i,1,4);
      } else {
        pathTube(webverts,[p,ring[0]],1.6,warm[2],i,1,4);
      }
      previousRing = ring;
      if (!layer) pathTube(webverts, [ring.at(-1),back(b)[1]], 2, warm[2], i, 1, 4);
    }
  }
  connectorMeshes.push({center:a.center,radius:1900,start,count:webverts.length/11-start});
}
// Holographic realities use the supplied reference's comic artwork, projected
// as individually animated triangular panes anchored to the actual web nodes.
const projectionArt = new Image(),
  detailArt = new Image();
projectionArt.src = "reference.webp";
detailArt.src = "canon-reference-detail.webp";
const atlasWidth = 1920,
  atlasHeight = 1362,
  sources = [projectionArt, detailArt];
// Exact vertices of the supplied comic panel wedges; no rectangular cropping or heavy recoloring.
const referencePanels = [
  {
    image: 0,
    hub: [319, 518],
    rim: [
      [393, 188],
      [650, 343],
      [631, 685],
      [283, 803],
      [97, 650],
      [39, 375],
    ],
    wedges: [0, 1, 2, 3, 4, 5],
  },
  {
    image: 1,
    hub: [297, 246],
    rim: [
      [340, 13],
      [503, 132],
      [526, 250],
      [401, 433],
      [132, 458],
      [16, 289],
      [120, 81],
    ],
    wedges: [0, 1, 3, 4, 5, 6],
  },
  {
    image: 0,
    hub: [1221, 619],
    rim: [
      [1166, 488],
      [1308, 529],
      [1351, 642],
      [1254, 724],
      [1150, 720],
      [1086, 622],
      [1093, 552],
    ],
    wedges: [0, 1, 2, 3, 4, 5, 6],
  },
];
function sourceTriangle(panel, k) {
  let n = panel.rim.length,
    i = panel.wedges[k % panel.wedges.length],
    a = panel.rim[i],
    b = panel.rim[(i + 1) % n];
  return [panel.hub, a, b].map((p) =>
    mix(
      p,
      [
        panel.hub[0] * 0.45 + (a[0] + b[0]) * 0.275,
        panel.hub[1] * 0.45 + (a[1] + b[1]) * 0.275,
      ],
      0.018,
    ),
  );
}
function atlasUV(point, im) {
  return [point[0] / atlasWidth, (point[1] + (im ? 808 : 0)) / atlasHeight];
}
const portals = [],
  portalVerts = [];
function addWorldProjection(w, index, mode = 0) {
  const ring = projectionRing(w),
    sides = w.grid.length;
  const points = w.grid.map((g) => g[ring].p);
  const center = w.center,
    offset = mul(w.normal, -2.1),
    first = portalVerts.length / 9,
    triangles = [],
    start = webverts.length / 11;
  // Use high-resolution source art in most cells, with alternate full panels for distant realities.
  const panel =
    referencePanels[
      index % 5 === 1 ? 1 : w.center[2] < -1200 && index % 5 === 4 ? 2 : 0
    ];
  for (let k = 0; k < sides; k++) {
    const a = points[k],
      b = points[(k + 1) % sides],
      phase = index * 0.81 + k * 0.54;
    const src = sourceTriangle(
      panel,
      (panel.wedges.length - 1 - (k % panel.wedges.length)) %
        panel.wedges.length,
    );
    [src[1], src[2]] = [src[2], src[1]];
    const uv = src.map((p) => atlasUV(p, panel.image));
    const positions = [center, a, b].map((p) => add(p, offset));
    // Continuous photo coordinates shared by adjacent triangles.
    const corner = i => [0.5 - 0.498 * Math.sin(i * TAU / sides),
                         0.5 - 0.498 * Math.cos(i * TAU / sides)];
    const local = [[0.5, 0.5], corner(k), corner(k + 1)];
    positions.forEach((p, j) =>
      portalVerts.push(...p, ...uv[j], ...local[j], sides === 6 ? -1 : 0, phase),
    );
    triangles.push({ positions, local, src, image: panel.image, phase });
    pathTube(webverts, [center, a], 1.8, warm[0], phase, 1, 5);
    pathTube(webverts, [a, b], 3.6, warm[3], phase, 1, 6);
  }
  portals.push({
    center,
    radius: w.radius,
    first,
    count: portalVerts.length / 9 - first,
    triangles,
    mode: 0,
    index,
    theme: index % 6,
    frameStart: start,
    frameCount: webverts.length / 11 - start,
  });
}
prim.forEach((w, i) => addWorldProjection(w, i, 0));

// Travelling energy traces follow connected physical strands, not screen-space decorative trails.
const energyPaths = wirePaths
  .filter(
    (w, i) =>
      w.kind === 1 &&
      w.rad > 3.6 &&
      len(sub(w.points[0], w.points.at(-1))) > 120 &&
      i % 5 === 0,
  )
  .map((w, i) => {
    let lengths = [0];
    for (let j = 1; j < w.points.length; j++)
      lengths.push(lengths[j - 1] + len(sub(w.points[j], w.points[j - 1])));
    return {
      ...w,
      lengths,
      total: lengths.at(-1),
      offset: (i * 0.6180339) % 1,
      speed: 65 + (i % 7) * 12,
    };
  });
function energyAt(w, t, trail = 0) {
  let u =
      (((w.offset + (reduced ? 0 : (t * w.speed) / w.total) - trail) % 1) + 1) %
      1,
    d = u * w.total,
    j = 1;
  while (j < w.lengths.length - 1 && w.lengths[j] < d) j++;
  return mix(
    w.points[j - 1],
    w.points[j],
    (d - w.lengths[j - 1]) / (w.lengths[j] - w.lengths[j - 1] || 1),
  );
}
// The traversable energy bridge is a real continuous surface in world space.
const bridgeY = -270,
  bridgeBack = 238,
  bridgeFront = 496,
  heroZ = 390,
  bridgeStart = -1800,
  bridgeEnd = maxTravel + 2100;
function quad(out, a, b, c, d, n, col, kind = 3, phase = 0) {
  for (let v of [a, b, c, a, c, d]) vertex(out, v, n, col, kind, phase);
}
let heroX = 0,
  heroYaw = 0.2,
  heroStride = 0,
  heroClock = 0,
  heroPrevious = null;
function updateHero(dt, t) {
  heroX = travel + (W / H > 1.25 ? 105 : 20);
  heroStride = 0;
  heroClock += dt;
  heroYaw = lerp(
    heroYaw,
    0.1 + (reduced ? 0 : Math.sin(t * 0.38) * 0.1),
    1 - Math.exp(-5 * Math.max(dt, 0.015)),
  );
}
function heroGeometry(out, t) {
  const scale = 1.04,
    body = [heroX, bridgeY, heroZ],
    right = [Math.cos(heroYaw), 0, -Math.sin(heroYaw)],
    up = [0, 1, 0],
    front = [Math.sin(heroYaw), 0, Math.cos(heroYaw)];
  const move = reduced ? 0 : heroStride,
    phase = heroClock,
    bob = reduced ? 0 : 0.4 * Math.sin(t * 2);
  const local = (x, y, z) =>
    add(
      body,
      add(
        add(mul(right, x * scale), mul(up, y * scale)),
        mul(front, z * scale),
      ),
    );
  const dark = [0.009, 0.012, 0.027],
    navy = [0.014, 0.023, 0.058],
    red = [0.78, 0.013, 0.026],
    scarlet = [1, 0.025, 0.037],
    eye = [0.94, 0.96, 1];
  function ell(x, y, z, rx, ry, rz, c, kind = 4, detail = 9) {
    sphere(
      out,
      local(x, y, z),
      right,
      up,
      front,
      [rx * scale, ry * scale, rz * scale],
      c,
      kind,
      false,
      detail,
    );
  }
  function limb(a, b, r1, r2, col = dark) {
    tube(out, local(...a), local(...b), r1 * scale, r2 * scale, col, 4, 0, 10);
  }
  function meshTriangle(a, b, c, col, kind = 4) {
    let n = front;
    for (let v of [a, b, c]) vertex(out, local(...v), n, col, kind, 0);
  }
  // Low-contrast contact shadow and grounded footprint, without any rails or platform structure.
  for (let j = 0; j < 28; j++) {
    let a = (j * TAU) / 28,
      b = ((j + 1) * TAU) / 28;
    for (let v of [
      [0, 0.1, 0],
      [Math.cos(a) * 25, 0.1, Math.sin(a) * 15],
      [Math.cos(b) * 25, 0.1, Math.sin(b) * 15],
    ])
      vertex(out, local(...v), up, [0.014, 0.009, 0.027], 7, 0);
  }
  // Fitted black suit, athletic tapered torso, pelvis and separate hooded head.
  const pelvisY = 81 + bob,
    waistY = 101 + bob,
    chestY = 127 + bob,
    shoulderY = 141 + bob,
    headY = 166 + bob;
  ell(0, pelvisY, 0, 12.6, 12.5, 8.7, navy, 4, 10);
  limb([0, pelvisY, 0], [0, waistY, 0], 12.2, 10.5, navy);
  ell(0, waistY, 0, 12, 14, 8.7, dark, 4, 10);
  ell(0, chestY, 0, 19.2, 24.2, 10.5, navy, 4, 12);
  ell(0, shoulderY - 1, 0, 19.0, 9, 9.7, dark, 4, 10);
  limb([0, 146 + bob, 0], [0, 154 + bob, 0], 5.9, 6.4, dark);
  ell(0, headY, 0, 11.9, 15.5, 10.7, dark, 4, 13);
  // Scarlet mask seams and large white almond eye lenses on a curved mask.
  for (let sign of [-1, 1]) {
    let outer = [sign * 10.0, headY + 4.2, 7.3],
      inner = [sign * 1.3, headY - 2.0, 10.8],
      upper = [sign * 6.7, headY + 4.9, 10.0],
      lower = [sign * 6.2, headY - 4.5, 9.6];
    meshTriangle(outer, upper, inner, red);
    meshTriangle(outer, inner, lower, red);
    let q1 = [sign * 8.5, headY + 3.0, 8.3],
      q2 = [sign * 6.3, headY + 3.7, 10.5],
      q3 = [sign * 2.1, headY - 1.7, 11.2],
      q4 = [sign * 6.2, headY - 3.0, 10.2];
    meshTriangle(q1, q2, q3, eye, 5);
    meshTriangle(q1, q3, q4, eye, 5);
    const a = [sign * 1.8, headY + 11.7, 6.9],
      b = [sign * 7.8, headY + 9.5, 8.6],
      c = [sign * 10.9, headY + 1.2, 5.5];
    limb(a, b, 0.44, 0.44, red);
    limb(b, c, 0.44, 0.38, red);
  }
  // Original red spider-shaped chest motif, built as actual geometric suit detail.
  const motifZ = 10.45;
  ell(0, chestY + 1, motifZ, 2.2, 5.6, 0.75, scarlet, 4, 7);
  for (let k of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      let y = chestY + 4 - j * 3.3,
        dy = [7, 3.4, -3, -7.0][j],
        start = [k * 1.5, y, motifZ],
        mid = [k * (5.5 + j * 0.65), y + dy * 0.8, 9.8],
        end = [k * (10.0 + j * 0.7), y + dy * 0.4, 7.8];
      limb(start, mid, 0.85, 0.72, scarlet);
      limb(mid, end, 0.72, 0.45, red);
    }
  }
  // Both arms and legs use complementary stride phases, with grounded feet.
  for (let k of [-1, 1]) {
    const a = phase + (k === 1 ? Math.PI : 0),
      swing = Math.sin(a) * move,
      stepLift = Math.max(0, Math.sin(a + 0.8)) * 12 * move;
    const hip = [k * 7.0, pelvisY - 3, 0],
      knee = [k * 8.1, 41 + bob * 0.3, swing * 11 + stepLift * 0.18],
      ankle = [k * 8.6, 8 + stepLift, swing * 20];
    limb(hip, knee, 7.9, 5.4, navy);
    ell(...knee, 5.5, 5.6, 5.3, dark, 4, 8);
    limb(knee, ankle, 5.2, 3.9, dark);
    ell(k * 8.6, 4.5 + stepLift, swing * 20 + 4, 4.7, 4.2, 8.9, navy, 4, 8);
    // Red soles, boot detailing and glove cuffs.
    ell(k * 8.6, 1.1 + stepLift, swing * 20 + 4.4, 4.8, 1.0, 8.8, red, 4, 7);
    const armBob = reduced ? 0 : Math.sin(t * 1.8) * 1.4;
    let shoulder = [k * 18.0, shoulderY - 2, 0],
      elbow = [k * (23.8 + Math.abs(swing) * 1.5), 113 + bob, -swing * 12],
      wrist = [k * 21.2, 91 + bob + armBob, -swing * 20 + 3];
    ell(...shoulder, 6.0, 6.9, 6.2, red, 4, 10);
    limb(shoulder, elbow, 6.0, 4.1, dark);
    ell(...elbow, 4.1, 4.4, 4.3, navy, 4, 7);
    limb(elbow, wrist, 4.1, 3.0, navy);
    ell(wrist[0], wrist[1] - 4.0, wrist[2], 3.5, 5.9, 3.2, red, 4, 8);
    limb(
      [k * 11.0, shoulderY + 5, 5],
      [k * 18, shoulderY + 3, 4.6],
      2.0,
      3.0,
      red,
    );
    limb(
      [k * 18, shoulderY + 3, 4.6],
      [k * 20, shoulderY - 2, 5.1],
      3.0,
      1.8,
      scarlet,
    );
    limb(
      [wrist[0], wrist[1] + 4, wrist[2]],
      [wrist[0], wrist[1] - 1, wrist[2]],
      3.1,
      3.0,
      red,
    );
  }
}

const realityStyles = [
  {
    sky: [0.024, 0.045, 0.16],
    building: [0.04, 0.055, 0.12],
    accent: [0.86, 0.18, 0.08],
    density: 24,
    seed: 11,
  },
  {
    sky: [0.32, 0.145, 0.31],
    building: [0.2, 0.145, 0.28],
    accent: [1, 0.29, 0.62],
    density: 20,
    seed: 22,
  },
  {
    sky: [0.023, 0.015, 0.16],
    building: [0.055, 0.026, 0.14],
    accent: [0.16, 0.55, 1],
    density: 32,
    seed: 33,
  },
  {
    sky: [0.29, 0.115, 0.065],
    building: [0.18, 0.085, 0.035],
    accent: [1, 0.56, 0.15],
    density: 23,
    seed: 44,
  },
  {
    sky: [0.065, 0.065, 0.092],
    building: [0.075, 0.075, 0.1],
    accent: [0.5, 0.53, 0.68],
    density: 20,
    seed: 55,
  },
  {
    sky: [0.115, 0.055, 0.155],
    building: [0.065, 0.035, 0.095],
    accent: [0.52, 0.85, 0.11],
    density: 27,
    seed: 66,
  },
];
let reality = null,
  phase = "web",
  transitionTime = 0,
  returnTravel = 0,
  lastView = null,
  sceneBlend = 0;
function enterReality(p) {
  if (!sequence.exploring) return;
  if (phase !== "web" || !p) return;
  reality = p;
  phase = "enter";
  transitionTime = 0;
  returnTravel = travel;
}
function exitReality() {
  if (phase === "inside") {
    phase = "exit";
    transitionTime = 0;
  }
}
function polyHit(x, y, points) {
  let sign = 0;
  for (let i = 0; i < 3; i++) {
    let a = points[i],
      b = points[(i + 1) % 3],
      z = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    if (Math.abs(z) < 0.0001) continue;
    if (sign && Math.sign(z) !== sign) return false;
    sign = Math.sign(z);
  }
  return true;
}
function hitProjection(x, y) {
  if (!lastView || phase !== "web") return null;
  const rect = canvas.getBoundingClientRect(),
    sx = ((x - rect.left) / rect.width) * 2 - 1,
    sy = 1 - ((y - rect.top) / rect.height) * 2,
    { eye, angle } = lastView,
    cy = Math.cos(angle[0]),
    ss = Math.sin(angle[0]),
    cp = Math.cos(angle[1]),
    sp = Math.sin(angle[1]);
  function project(p) {
    let q = sub(p, eye);
    q = [q[0] * cy + q[2] * ss, q[1], q[2] * cy - q[0] * ss];
    q = [q[0], q[1] * cp - q[2] * sp, q[2] * cp + q[1] * sp];
    let z = -q[2];
    return z < 25 ? null : [(q[0] * 1.62) / (W / H) / z, (q[1] * 1.62) / z, z];
  }
  let best = null,
    depth = Infinity;
  for (let p of portals) {
    const shift = periodicShift(p.center[0], eye[0]),
      center = shiftPoint(p.center, shift);
    if (Math.abs(center[0] - eye[0]) > p.radius + 2000) continue;
    for (let tri of p.triangles) {
      let pts = tri.positions.map((v) => project(shiftPoint(v, shift)));
      if (pts.some((v) => !v) || !polyHit(sx, sy, pts)) continue;
      let z = (pts[0][2] + pts[1][2] + pts[2][2]) / 3;
      if (z < depth) {
        depth = z;
        best = { ...p, center, shift };
      }
    }
  }
  return best;
}
let uploadPhoto = () => {};
canvas.addEventListener("dragover", event => event.preventDefault());
canvas.addEventListener("drop", async event => {
  event.preventDefault();
  const hit = hitProjection(event.clientX, event.clientY);
  if (!hit) return;
  const files = Array.from(event.dataTransfer.files)
    .filter(file => file.type.startsWith("image/")).slice(0, portals.length);
  for (const [i, file] of files.entries()) {
    const portal = portals[(hit.index + i) % portals.length];
    const bitmap = await createImageBitmap(file).catch(() => null);
    if (!bitmap) continue;
    setPhoto(portal, bitmap);
    bitmap.close();
  }
});
function setPhoto(portal, bitmap, focusX = 0.5) {
    const size = Math.min(bitmap.width, bitmap.height);
    const photo = document.createElement("canvas");
    photo.width = photo.height = Math.min(size, 1024);
    photo.getContext("2d").drawImage(bitmap, clamp(bitmap.width * focusX - size / 2, 0, bitmap.width - size),
      (bitmap.height - size) / 2, size, size, 0, 0, photo.width, photo.height);
    portal.photo = photo;
    uploadPhoto(portal);
}
function box(out, x, y, z, w, h, d, col, kind = 6, phase = 0) {
  let a = x - w / 2,
    b = x + w / 2,
    c = z - d / 2,
    e = z + d / 2,
    t = y + h;
  quad(
    out,
    [a, y, e],
    [b, y, e],
    [b, t, e],
    [a, t, e],
    [0, 0, 1],
    col,
    kind,
    phase,
  );
  quad(
    out,
    [b, y, c],
    [a, y, c],
    [a, t, c],
    [b, t, c],
    [0, 0, -1],
    col,
    kind,
    phase,
  );
  quad(
    out,
    [a, y, c],
    [a, y, e],
    [a, t, e],
    [a, t, c],
    [-1, 0, 0],
    col,
    kind,
    phase,
  );
  quad(
    out,
    [b, y, e],
    [b, y, c],
    [b, t, c],
    [b, t, e],
    [1, 0, 0],
    col,
    kind,
    phase,
  );
  quad(
    out,
    [a, t, e],
    [b, t, e],
    [b, t, c],
    [a, t, c],
    [0, 1, 0],
    col,
    kind,
    phase,
  );
}
function makeReality(i) {
  const st = realityStyles[i],
    out = [];
  let seed = st.seed;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  // Multiple rows of city geometry; each dimension has a distinct silhouette and palette.
  for (let row = 0; row < 5; row++) {
    let z = -180 - row * 440;
    for (let k = 0; k < st.density; k++) {
      let x = (k - st.density / 2) * 126 + rand() * 55,
        w = 65 + rand() * 80,
        d = 110 + rand() * 160,
        h = 135 + rand() * (i === 2 ? 815 : i === 3 ? 340 : 590),
        base = -550;
      let shade = 0.65 + rand() * 0.75,
        col = st.building.map((v) => v * shade);
      if (i === 4) {
        h = 280 + rand() * 400;
        w = 90 + rand() * 45;
      }
      box(out, x, base, z, w, h, d, col, 6, rand() * 11);
      if (i === 2 && rand() > 0.35) {
        box(
          out,
          x,
          base + h,
          z,
          w * 0.48,
          75 + rand() * 200,
          d * 0.65,
          col.map((v) => v * 0.8),
          6,
          rand() * 5,
        );
        tube(
          out,
          [x, base + h + 40, z],
          [x, base + h + 175, z],
          1.2,
          0.4,
          st.accent,
          1,
          rand() * 8,
          5,
        );
      }
      if (i === 4 && rand() > 0.55) {
        box(out, x, base + h, z, w * 0.66, 45, d * 0.7, col, 6, rand() * 8);
        box(
          out,
          x,
          base + h + 45,
          z,
          w * 0.34,
          32,
          d * 0.42,
          col,
          6,
          rand() * 8,
        );
      }
      if (i === 3 && rand() > 0.55) {
        sphere(
          out,
          [x, base + h, z],
          [1, 0, 0],
          [0, 0, 1],
          [0, 1, 0],
          [w * 0.42, 24, d * 0.37],
          col,
          6,
          false,
          5,
        );
      }
      if (i === 5 && rand() > 0.6) {
        tube(
          out,
          [x - w * 0.45, base + h - 12, z + d * 0.5],
          [x + w * 0.45, base + h - 12, z + d * 0.5],
          1.6,
          1.6,
          st.accent,
          1,
          rand() * 8,
          5,
        );
      }
    }
  }
  // The same plain rooftop surface supports the standing Miles figure.

  // An illuminated return gate sits beside him: a real geometric opening, no text or button.
  const cx = -320,
    cy = -62,
    cz = 390,
    r = 102,
    points = Array.from({ length: 6 }, (_, k) => [
      cx + r * Math.cos((k * TAU) / 6 + Math.PI / 6),
      cy + r * Math.sin((k * TAU) / 6 + Math.PI / 6),
      cz,
    ]);
  for (let k = 0; k < 6; k++) {
    tube(
      out,
      points[k],
      points[(k + 1) % 6],
      4.0,
      4.0,
      [1, 0.12, 0.035],
      1,
      k,
      8,
    );
    let a = mix(points[k], [cx, cy, cz], 0.12),
      b = mix(points[(k + 1) % 6], [cx, cy, cz], 0.12);
    tube(out, a, b, 1.6, 1.6, st.accent, 1, k * 0.7, 6);
  }
  return out;
}
const realityMeshes = realityStyles.map((_, i) => makeReality(i));

function spawnSpider(web, i) {
  let e = web.edges[(i * 19 + 7) % web.edges.length];
  if (!e) return;
  spiders.push({
    edge: e,
    direction: i % 2 ? 1 : -1,
    dist: e.length * (0.16 + rnd() * 0.65),
    speed: 46 + rnd() * 32,
    size: 1.18 + rnd() * 0.55,
    phase: rnd() * TAU,
    web,
    position: e.pts[0],
    forward: [1, 0, 0],
  });
}
prim.forEach((web,i) => { spawnSpider(web,i); spawnSpider(web,i+11); });
function atEdge(e, d) {
  d = clamp(d, 0, e.length);
  let i = 1;
  while (i < e.lengths.length - 1 && e.lengths[i] < d) i++;
  let f = (d - e.lengths[i - 1]) / (e.lengths[i] - e.lengths[i - 1] || 1);
  return {
    p: mix(e.pts[i - 1], e.pts[i], f),
    tangent: norm(sub(e.pts[i], e.pts[i - 1])),
  };
}
function stepSpiders(dt, t) {
  if (reduced) dt = 0;
  for (let s of spiders) {
    let e = s.edge;
    s.dist +=
      dt * s.speed * s.direction * (0.78 + 0.22 * Math.sin(t * 2 + s.phase));
    if (s.dist > e.length || s.dist < 0) {
      let end = s.direction === 1 ? e.b : e.a,
        opts = end.edges.filter((e2) => e2 !== e),
        next = opts[Math.floor(rnd() * opts.length)] || e;
      s.edge = next;
      s.direction = next.a === end ? 1 : -1;
      s.dist = s.direction === 1 ? 0 : next.length;
      e = next;
    }
    let p = atEdge(e, s.dist);
    s.position = p.p;
    let target = mul(p.tangent, s.direction);
    s.forward = norm(mix(s.forward, target, Math.min(dt * 10, 1)));
    if (len(s.forward) < 0.1) s.forward = target;
  }
}
function webCameraDepth() {
  return W / H > 1.3 ? Math.max(1280, 200 + 2540 * H / W) : Math.max(1280, 1050 * H / W);
}
let travel = innerWidth / innerHeight > 1.3 ? 1070 : 0,
  targetTravel = travel,
  pointerX = 0,
  pointerY = 0,
  zoom = 0,
  drag = null,
  W = 1,
  H = 1,
  starfield = [],
  previous = 0;
function spiderGeometry(out, s, t) {
  let p = s.position,
    fw = norm(s.forward),
    up = s.edge.normal;
  if (dot(up, [0, 0, 1]) < 0) up = mul(up, -1);
  let side = norm(cross(fw, up));
  up = norm(cross(side, fw));
  let z = s.size,
    body = add(
      p,
      mul(up, 11 * z + (reduced ? 0 : Math.sin(t * 9 + s.phase) * 1.1)),
    );
  function local(x, y, h) {
    return add(
      body,
      add(add(mul(side, x * z), mul(fw, y * z)), mul(up, h * z)),
    );
  }
  const shell = [0.022, 0.018, 0.049],
    legcol = [0.085, 0.035, 0.11],
    joint = [0.21, 0.055, 0.1];
  sphere(
    out,
    local(0, -9, 1),
    side,
    fw,
    up,
    [12 * z, 16 * z, 12 * z],
    shell,
    0,
    true,
    10,
  );
  sphere(
    out,
    local(0, 9, 0),
    side,
    fw,
    up,
    [8 * z, 10 * z, 8 * z],
    [0.045, 0.019, 0.072],
    0,
    false,
    8,
  );
  for (let sideSign of [-1, 1])
    for (let i = 0; i < 4; i++) {
      let phase =
          t * 9 + s.phase + i * Math.PI * 0.87 + (sideSign === 1 ? Math.PI : 0),
        stride = reduced ? 0 : Math.sin(phase),
        lift = reduced ? 0 : Math.max(0, Math.sin(phase + 0.8)) * 4.2;
      let along = [18, 7, -5, -19][i],
        spread = [22, 29, 30, 24][i],
        hip = local(sideSign * 6, 9 - i * 4, -1),
        knee = local(
          sideSign * spread * 0.68,
          along * 0.6 + 3 + stride * 4,
          4 + lift,
        ),
        ankle = local(sideSign * spread * 1.18, along + stride * 8, -6 + lift),
        tip = local(
          sideSign * (spread * 1.32),
          along + stride * 12,
          -11 + lift,
        );
      tube(out, hip, knee, 2.9 * z, 1.9 * z, legcol, 0, 0, 6);
      sphere(
        out,
        knee,
        side,
        fw,
        up,
        [2.05 * z, 2.05 * z, 2.05 * z],
        joint,
        0,
        false,
        4,
      );
      tube(out, knee, ankle, 1.9 * z, 1.1 * z, legcol, 0, 0, 6);
      tube(out, ankle, tip, 1.05 * z, 0.3 * z, shell, 0, 0, 5);
      for (let h = 1; h <= 3; h++) {
        let q = mix(knee, ankle, h / 4),
          hair = add(
            q,
            add(
              mul(up, (1.5 + rnd() * 0.3) * z),
              mul(side, sideSign * 1.7 * z),
            ),
          );
        tube(out, q, hair, 0.22 * z, 0.05 * z, [0.2, 0.08, 0.12], 0, 0, 3);
      }
    }
  // Two glinting eyes and smaller secondary eyes reflect the hot thread light.
  for (let a of [-1, 1]) {
    sphere(
      out,
      local(a * 2.8, 15, 3.1),
      side,
      fw,
      up,
      [1.6 * z, 1.9 * z, 1.5 * z],
      [0.63, 0.075, 0.095],
      2,
      false,
      5,
    );
    sphere(
      out,
      local(a * 5, 13, 4),
      side,
      fw,
      up,
      [0.8 * z, 0.95 * z, 0.9 * z],
      [0.35, 0.04, 0.06],
      2,
      false,
      4,
    );
  }
}
function loopInput() {
  let last = 0;
  const update = (n) => {
    if (phase !== "web" || !Number.isFinite(n)) return;
    if (!sequence.exploring) return;
    targetTravel = n;
  };
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (!d || phase !== "web" || !sequence.scroll()) return;
      update(
        targetTravel +
          d *
            (e.deltaMode === 1 ? 30 : e.deltaMode === 2 ? innerWidth : 1) *
            0.85,
      );
    },
    { passive: false },
  );
  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, at: targetTravel, moved: false };
  });
  canvas.addEventListener("pointermove", (e) => {
    pointerX = (e.clientX / innerWidth - 0.5) * 2;
    pointerY = (e.clientY / innerHeight - 0.5) * 2;
    if (drag) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6)
        drag.moved = true;
      if (drag.moved && phase === "web") {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!sequence.scroll()) return;
        const delta = Math.abs(dy) > Math.abs(dx) ? dy : dx;
        update(drag.at - delta * Math.max(1.2, 1.6 * portalSpacing / innerWidth));
      }
    } else {
      canvas.style.cursor =
        phase === "inside" || hitProjection(e.clientX, e.clientY)
          ? "pointer"
          : "grab";
    }
  });
  canvas.addEventListener("pointerup", (e) => {
    if (drag && !drag.moved) {
      if (phase === "inside") exitReality();
      else if (phase === "web")
        enterReality(hitProjection(e.clientX, e.clientY));
    }
    drag = null;
  });
  canvas.addEventListener("pointercancel", () => (drag = null));
  canvas.addEventListener("pointerleave", () => {
    if (!drag) {
      pointerX = 0;
      pointerY = 0;
    }
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      sequence.skipTree();
      exitReality();
      return;
    }
    if (
      [
        "ArrowRight",
        "ArrowDown",
        "ArrowLeft",
        "ArrowUp",
        "Home",
        "End",
        " ",
      ].includes(e.key)
    ) {
      e.preventDefault();
      if (phase !== "web" || !sequence.scroll()) return;
      if (e.key === "Home") update(targetTravel - WORLD_PERIOD);
      else if (e.key === "End") update(targetTravel + WORLD_PERIOD);
      else
        update(
          (Math.round(targetTravel / portalSpacing) +
            (["ArrowLeft", "ArrowUp"].includes(e.key) ? -1 : 1)) * portalSpacing,
        );
    }
  });
  canvas.addEventListener("dblclick", () => {
    if (!document.fullscreenElement)
      canvas.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.();
  });
}
loopInput();
function animateCamera(t) {
  let dt = clamp((t - previous) / 1000, 0, 0.045);
  previous = t;
  if (phase === "web") {
    travel = lerp(
      travel,
      targetTravel,
      1 - Math.exp(-4.6 * Math.max(dt, 0.015)),
    );
    // Rebase every navigation coordinate together; the geometry is periodic and never teleports.
    const offset = travel - wrapPosition(travel);
    if (Math.abs(offset) >= WORLD_PERIOD * 0.5) {
      travel -= offset;
      targetTravel -= offset;
      if (drag) drag.at -= offset;
    }
  }
  transitionTime += dt;
  return dt;
}
function fallback() {
  const c = canvas.getContext("2d");
  if (!c) return;
  const grain = document.createElement("canvas");
  grain.width = 256;
  grain.height = 256;
  const gc = grain.getContext("2d"),
    gdata = gc.createImageData(256, 256);
  for (let i = 0; i < gdata.data.length; i += 4) {
    let n = rnd(),
      a = Math.floor(14 + 32 * n);
    gdata.data[i] = n > 0.48 ? 211 : 10;
    gdata.data[i + 1] = n > 0.48 ? 130 : 8;
    gdata.data[i + 2] = n > 0.48 ? 240 : 33;
    gdata.data[i + 3] = a;
  }
  gc.putImageData(gdata, 0, 0);
  const floaters = Array.from({ length: 170 }, (_, i) => ({
    x: rnd(),
    y: rnd(),
    z: rnd(),
    phase: rnd() * TAU,
    s: 0.55 + rnd() * 3.0 + (i % 11 === 0 ? 3 : 0),
    hue: i % 3,
  }));
  function size() {
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = W;
    canvas.height = H;
  }
  new ResizeObserver(size).observe(canvas);
  size();
  function draw(t) {
    if (sequence.offline) return;
    const dt = animateCamera(t);
    stepSpiders(dt, t / 1000);
    if (phase === "enter" && transitionTime > 0.45) {
      phase = "inside";
      transitionTime = 0;
    }
    if (phase === "exit" && transitionTime > 0.35) {
      phase = "web";
      transitionTime = 0;
      travel = targetTravel = returnTravel;
      reality = null;
    }
    const eye = [
      travel + pointerX * 85 + (reduced ? 0 : Math.sin(t * 0.00027) * 32),
      -pointerY * 54 + (reduced ? 0 : Math.sin(t * 0.00037) * 27),
      webCameraDepth() + (reduced ? 0 : Math.sin(t * 0.00022) * 44),
    ];
    lastView = { eye, angle: [0, 0] };
    const f = H * 0.81;
    function project(p, shift = 0) {
      let z = eye[2] - p[2];
      if (z < 60) return null;
      return [
        W / 2 + ((p[0] + shift - eye[0]) * f) / z,
        H / 2 - ((p[1] - eye[1]) * f) / z,
        f / z,
      ];
    }
    let bg = c.createRadialGradient(
      W * 0.5,
      H * 0.5,
      0,
      W * 0.5,
      H * 0.5,
      Math.max(W, H) * 0.85,
    );
    bg.addColorStop(0, "#642469");
    bg.addColorStop(0.38, "#23154e");
    bg.addColorStop(0.75, "#08112e");
    bg.addColorStop(1, "#050719");
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);
    const t0 = t * 0.00015;
    for (let i = 0; i < 5; i++) {
      let x =
          W *
          (0.15 +
            i * 0.23 +
            0.1 * Math.sin(t0 + i * 1.6 + (travel / WORLD_PERIOD) * TAU * 2)),
        y = H * (0.25 + 0.45 * (0.5 + 0.5 * Math.cos(t0 * 0.5 + i * 2.4))),
        r = Math.max(W, H) * (0.32 + 0.07 * (i % 3)),
        g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(
        0,
        ["#ac206b50", "#6638c25e", "#0d58b852", "#d4233f28", "#9a1cb24f"][i],
      );
      g.addColorStop(
        0.47,
        ["#7c145c32", "#3928a12d", "#102f8124", "#9b173b12", "#64188b24"][i],
      );
      g.addColorStop(1, "#00000000");
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
    }
    c.save();
    c.globalAlpha = 0.33;
    c.fillStyle = c.createPattern(grain, "repeat");
    c.fillRect(0, 0, W, H);
    c.restore();
    if (phase === "inside" || phase === "exit") {
      let st = realityStyles[reality.theme],
        col = st.sky.map((v) => Math.round(v * 255)),
        g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "rgb(" + col.join(",") + ")");
      g.addColorStop(1, "#160d29");
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      for (let row = 0; row < 4; row++)
        for (let j = 0; j < 23; j++) {
          let unit = W / 19,
            x = j * unit - row * unit * 0.4,
            w = unit * (0.7 + 0.15 * Math.sin(j * 8 + row)),
            h =
              H *
              (0.13 +
                0.35 *
                  (0.5 + 0.5 * Math.sin(j * 4.2 + row * 3.5 + reality.theme))),
            base = H * (0.65 + row * 0.075);
          c.fillStyle =
            "rgb(" +
            st.building
              .map((v) => Math.round(v * 255 * (0.65 + row * 0.25)))
              .join(",") +
            ")";
          c.fillRect(x, base - h, w, h);
          c.fillStyle = "rgba(255,183,100,.5)";
          for (let yy = base - h + 12; yy < base - 5; yy += 17)
            for (let xx = x + 8; xx < x + w - 4; xx += 14)
              if (Math.sin(xx * 1.7 + yy * 0.67 + row) > 0.03)
                c.fillRect(xx, yy, 5, 7);
        }
      c.beginPath();
      for (let i = 0; i < 6; i++) {
        let a = (i * TAU) / 6 + Math.PI / 6,
          x = W * 0.22 + H * 0.095 * Math.cos(a),
          y = H * 0.58 + H * 0.095 * Math.sin(a);
        i ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.closePath();
      c.lineWidth = 5;
      c.strokeStyle = "#ff6730";
      c.stroke();
    } else {
      function drawPanel(portal, shift) {
        for (let tri of portal.triangles) {
          let pts = tri.positions.map((p) => project(p, shift));
          if (pts.some((p) => !p)) continue;
          let xs = pts.map((p) => p[0]),
            ys = pts.map((p) => p[1]),
            x = Math.min(...xs),
            y = Math.min(...ys),
            ww = Math.max(...xs) - x,
            hh = Math.max(...ys) - y;
          if (ww < 1 || hh < 1 || x + ww < 0 || x > W) continue;
          c.save();
          c.beginPath();
          pts.forEach((p, i) =>
            i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]),
          );
          c.closePath();
          c.clip();
          const im = portal.photo || sources[tri.image];
          if (portal.photo || (im.complete && im.naturalWidth)) {
            let [a, b, d] = portal.photo ? tri.local.map(pt => pt.map(v => v * im.width)) : tri.src,
              [A, B, D] = pts,
              ux = b[0] - a[0],
              uy = b[1] - a[1],
              vx = d[0] - a[0],
              vy = d[1] - a[1],
              det = ux * vy - uy * vx;
            if (Math.abs(det) > 0.001) {
              let m = ((B[0] - A[0]) * vy - (D[0] - A[0]) * uy) / det,
                n = ((D[0] - A[0]) * ux - (B[0] - A[0]) * vx) / det,
                o = ((B[1] - A[1]) * vy - (D[1] - A[1]) * uy) / det,
                q = ((D[1] - A[1]) * ux - (B[1] - A[1]) * vx) / det;
              c.transform(
                m,
                o,
                n,
                q,
                A[0] - m * a[0] - n * a[1],
                A[1] - o * a[0] - q * a[1],
              );
              c.drawImage(im, 0, 0);
            }
          } else {
            c.fillStyle = "#4c193d";
            c.fillRect(x, y, ww, hh);
          }
          c.restore();
        }
      }
      function drawWire(e, shift) {
        let pp = e.points.map((p) => project(p, shift));
        if (
          pp.some((p) => !p) ||
          pp.every((p) => p[0] < -80) ||
          pp.every((p) => p[0] > W + 80) ||
          pp.every((p) => p[1] < -80) ||
          pp.every((p) => p[1] > H + 80)
        )
          return;
        const sc = pp[0][2],
          width = Math.max(e.kind === 8 ? 0.22 : 0.48, e.rad * 1.8 * sc),
          a0 = pp[0],
          a1 = pp.at(-1),
          depth = clamp((eye[2] - e.center[2] - 850) / 2600, 0, 1);
        c.save();
        c.globalAlpha = 1 - depth * 0.28;
        const rgb = e.col.map((v) => Math.round(Math.min(1, v * 1.18) * 255)),
          dim = e.col.map((v) => Math.round(v * 0.62 * 255));
        const tint =
          e.col[2] > e.col[0] ? ["#a666f7", "#4b6cfb"] : ["#ff7543", "#ed327c"];
        c.beginPath();
        pp.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
        c.lineCap = "round";
        c.lineJoin = "round";
        if (e.kind === 1 && width > 1.1) {
          c.strokeStyle = "rgba(" + rgb.join(",") + ",.09)";
          c.lineWidth = width + 8.2;
          c.stroke();
        }
        c.strokeStyle =
          "rgba(" + rgb.join(",") + "," + (e.kind === 1 ? 0.26 : 0.08) + ")";
        c.lineWidth = width + (e.kind === 1 ? 4.5 : 1.0);
        c.stroke();
        let g = c.createLinearGradient(
            a0[0],
            a0[1],
            a1[0] + 0.01,
            a1[1] + 0.01,
          ),
          band =
            0.5 + 0.5 * Math.sin(t * 0.0011 + e.phase + e.center[0] * 0.009);
        g.addColorStop(0, "rgba(" + dim.join(",") + ",.80)");
        g.addColorStop(0.22, tint[0]);
        g.addColorStop(0.49, "rgba(" + rgb.join(",") + ",1)");
        g.addColorStop(0.8, tint[1]);
        g.addColorStop(1, "rgba(" + dim.join(",") + ",.92)");
        c.strokeStyle = g;
        c.lineWidth = width;
        c.stroke();
        if (e.kind === 1 && width > 1.75) {
          c.strokeStyle = "rgba(255,185,116," + (0.34 + band * 0.31) + ")";
          c.lineWidth = Math.max(0.45, width * 0.24);
          c.stroke();
          if (width > 2.4) {
            c.setLineDash([Math.max(1, width * 0.7), Math.max(3, width * 1.7)]);
            c.lineDashOffset = -t * 0.012 - e.phase * 4;
            c.strokeStyle = "rgba(255,235,175,.34)";
            c.lineWidth = 0.65;
            c.stroke();
            c.setLineDash([]);
          }
          if (width > 3 && band > 0.9) {
            c.fillStyle = "rgba(255,180,112,.7)";
            let j = Math.floor(band * (pp.length - 1));
            c.beginPath();
            c.arc(pp[j][0], pp[j][1], width * 0.25, 0, TAU);
            c.fill();
          }
        }
        c.restore();
      }
      const layers = [];
      for (const e of wirePaths) {
        const shift = periodicShift(e.center[0], eye[0]);
        if (Math.abs(e.center[0] + shift - eye[0]) < 2450)
          layers.push({ e, shift, z: e.center[2] });
      }
      for (const portal of portals) {
        const shift = periodicShift(portal.center[0], eye[0]);
        if (Math.abs(portal.center[0] + shift - eye[0]) < portal.radius + 2100)
          layers.push({ portal, shift, z: portal.center[2] });
      }
      layers.sort((a, b) => a.z - b.z);
      for (const layer of layers) {
        if (layer.e) drawWire(layer.e, layer.shift);
        else drawPanel(layer.portal, layer.shift);
      }
      for (const w of energyPaths) {
        const shift = periodicShift(w.center[0], eye[0]);
        if (Math.abs(w.center[0] + shift - eye[0]) > 1900) continue;
        const q = project(energyAt(w, t / 1000), shift);
        if (!q || q[0] < -30 || q[0] > W + 30 || q[1] < -30 || q[1] > H + 30)
          continue;
        const r = Math.max(1.2, w.rad * q[2] * 0.7),
          glow = c.createRadialGradient(q[0], q[1], 0, q[0], q[1], r * 4);
        glow.addColorStop(0, "rgba(255,246,208,.93)");
        glow.addColorStop(0.24, "rgba(255,165,75,.70)");
        glow.addColorStop(1, "rgba(255,68,111,0)");
        c.fillStyle = glow;
        c.fillRect(q[0] - r * 4, q[1] - r * 4, r * 8, r * 8);
      }
      // Shiny drifting bits of reflective material, varying in depth and orientation.
      for (let sh of floaters) {
        let vel = reduced ? 0 : t * 0.00004 * (0.35 + sh.z),
          x =
            ((((sh.x +
              vel * 0.24 -
              (travel / WORLD_PERIOD) * (1 + Math.floor(sh.z * 3))) %
              1) +
              1) %
              1) *
            W,
          y =
            ((sh.y + vel * 0.12) % 1) * H + Math.sin(t * 0.001 + sh.phase) * 9,
          r = sh.s * (0.5 + sh.z),
          a = sh.phase + t * 0.00045;
        let shimmer = 0.45 + 0.55 * Math.abs(Math.sin(a * 2));
        c.save();
        c.translate(x, y);
        c.rotate(a);
        c.globalAlpha = shimmer * (0.32 + sh.z * 0.43);
        const glow = ["#ffae59", "#f549aa", "#927bff"][sh.hue];
        c.shadowColor = glow;
        c.shadowBlur = 4 + sh.z * 5;
        c.fillStyle = glow;
        c.beginPath();
        c.moveTo(-r, 0);
        c.lineTo(0, -r * 0.45);
        c.lineTo(r, 0);
        c.lineTo(0, r * 0.45);
        c.closePath();
        c.fill();
        c.shadowBlur = 0;
        c.fillStyle = "#fff0ce";
        c.fillRect(-r * 0.45, -0.28, r * 0.85, 0.55);
        c.restore();
      }
      for (const sp of spiders) {
        const shift = periodicShift(sp.position[0], eye[0]);
        if (Math.abs(sp.position[0] + shift - eye[0]) > 1450) continue;
        let pp = project(sp.position, shift);
        if (
          !pp ||
          pp[0] < -30 ||
          pp[0] > W + 30 ||
          pp[1] < -30 ||
          pp[1] > H + 30
        )
          continue;
        let fw = project(add(sp.position, mul(sp.forward, 15)), shift);
        if (!fw) continue;
        const size = Math.max(2.8, pp[2] * sp.size * 15),
          a = Math.atan2(fw[1] - pp[1], fw[0] - pp[0]) + Math.PI / 2;
        c.save();
        c.translate(pp[0], pp[1]);
        c.rotate(a);
        c.scale(size / 10, size / 10);
        c.lineCap = "round";
        c.lineJoin = "round";
        for (let side of [-1, 1])
          for (let j = 0; j < 4; j++) {
            let stride = reduced
              ? 0
              : Math.sin(
                  t * 0.009 + j * 1.6 + sp.phase + (side > 0 ? Math.PI : 0),
                );
            c.beginPath();
            c.moveTo(side * 3, 4 - j * 4);
            c.lineTo(side * (9 + (j % 2) * 2), 2 - j * 5 + stride * 3);
            c.lineTo(side * (14 + (j % 2) * 3), 4 - j * 6 + stride * 5);
            c.lineTo(side * (16 + (j % 2) * 2), 7 - j * 6 + stride * 6);
            c.strokeStyle = "#1e112c";
            c.lineWidth = 2.8;
            c.stroke();
            c.strokeStyle = "#9d4261";
            c.lineWidth = 0.65;
            c.stroke();
          }
        let body = c.createRadialGradient(-2, 1, 0, 0, 3, 9);
        body.addColorStop(0, "#6e344b");
        body.addColorStop(0.36, "#28152e");
        body.addColorStop(1, "#080c19");
        c.fillStyle = body;
        c.beginPath();
        c.ellipse(0, 4, 6.2, 8.3, 0, 0, TAU);
        c.fill();
        c.beginPath();
        c.ellipse(0, -5, 4.4, 5.1, 0, 0, TAU);
        c.fill();
        c.strokeStyle = "#a54c65";
        c.lineWidth = 0.7;
        c.beginPath();
        c.ellipse(0, 4, 6.2, 8.3, 0, 0, TAU);
        c.stroke();
        c.fillStyle = "#ff5d48";
        c.fillRect(-2.2, -8, 1.2, 1.2);
        c.fillRect(1, -8, 1.2, 1.2);
        c.restore();
      }
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}
if (!gl) {
  canvas.classList.add("fallback");
  fallback();
} else {
  try {
    const vert = `#version 300 es
 precision highp float;
 layout(location=0)in vec3 aPos;layout(location=1)in vec3 aNormal;layout(location=2)in vec3 aColor;layout(location=3)in float aKind;layout(location=4)in float aPhase;
 uniform vec3 uEye;uniform vec2 uAngle;uniform float uAspect,uTime;out vec3 vNormal,vColor,vPos;out float vKind,vPhase,vDepth;
 void main(){vec3 p=aPos;if((aKind>0.5&&aKind<1.5)||aKind>7.5){p.z+=sin(uTime*.58+aPos.x*.006+aPos.y*.008)*.85;p.y+=sin(uTime*.52+aPos.z*.012+aPos.x*.004)*.35;}vec3 q=p-uEye;float cy=cos(uAngle.x),sy=sin(uAngle.x),cp=cos(uAngle.y),sp=sin(uAngle.y);q=vec3(q.x*cy+q.z*sy,q.y,q.z*cy-q.x*sy);q=vec3(q.x,q.y*cp-q.z*sp,q.z*cp+q.y*sp);float z=-q.z;float f=1.62;gl_Position=vec4(q.x*f/uAspect,q.y*f,1.002*z-30.,z);vNormal=aNormal;vColor=aColor;vKind=aKind;vPhase=aPhase;vDepth=z;vPos=p;}`;
    const frag = `#version 300 es
 precision highp float;in vec3 vNormal,vColor,vPos;in float vKind,vPhase,vDepth;uniform vec3 uEye;uniform float uTime;out vec4 outColor;
 void main(){vec3 n=normalize(vNormal),view=normalize(uEye-vPos),light=normalize(vec3(-.45,.7,.9));float nl=max(dot(n,light),0.),rim=pow(1.-abs(dot(n,view)),2.0),spec=pow(max(dot(n,normalize(light+view)),0.),24.);vec3 col;
 if(vKind>7.5){float fiber=.72+.28*sin(vPos.x*.31+vPos.y*.38+vPos.z*.21);col=vColor*(.70+.45*nl+fiber*.17)+vColor*rim*.32+vec3(.18,.07,.20)*spec*.35;}
 else if(vKind>.5&&vKind<1.5){float surge=pow(max(0.,sin(vPhase+uTime*.65+vPos.x*.006)),17.);float fiber=.74+.26*sin(vPos.x*.65+vPos.y*.78+vPos.z*.46);float hue=smoothstep(-440.,420.,vPos.y+110.*sin(vPos.x*.006));
 float heat=smoothstep(-.65,.85,sin(vPos.x*.004+vPos.y*.003+vPos.z*.002));
 vec3 gradient=mix(vec3(.75,.102,.088),vec3(1.,.39,.066),heat);
 vec3 core=mix(gradient,vColor,.045);
 float grain=.9+.10*sin(vPos.x*3.7+vPos.y*4.1+vPos.z*2.6);col=core*(.88+.65*nl+.26*fiber)*grain+core*rim*.25+vec3(.95,.43,.10)*spec*.45+core*surge*.30;
 // A hot reflection runs along the curved surface of each strand.
 float glint=pow(max(0.,sin(dot(vPos,vec3(.009,.012,.007))-uTime*1.35)),12.);
 float ridge=pow(max(dot(n,view),0.),5.);
 col+=vec3(1.,.52,.19)*(ridge*(.37+.34*glint)+.13*glint+.1*surge);
 }else if(vKind>2.5&&vKind<3.5){float proximity=exp(-abs(vPos.z-390.)*.0022);col=vColor*(.70+nl*.32)+vec3(.06,.022,.065)*proximity;col+=vec3(.16,.045,.070)*pow(max(0.,dot(n,normalize(light+view))),65.)*.13;}else if(vKind>6.5&&vKind<7.5){col=vColor;}else if(vKind>5.5&&vKind<6.5){vec2 uv=vec2(abs(n.z)>.5?vPos.x:vPos.z,vPos.y);vec2 tile=floor(uv/vec2(32.,36.));vec2 q=fract(uv/vec2(32.,36.));float window=step(.23,q.x)*step(q.x,.74)*step(.20,q.y)*step(q.y,.70)*step(.45,fract(sin(dot(tile,vec2(19.27,83.3))+vPhase)*43758.5));float blink=.75+.25*sin(uTime*.65+tile.x*.5+vPhase);col=vColor*(.5+nl*.55)+window*blink*mix(vec3(.95,.50,.16),vec3(.16,.50,1.),step(.55,fract(tile.x*.71+vPhase)))*.58;if(abs(n.y)>.5)col=vColor*(.9+nl*.3);}else if(vKind>3.5){vec3 cool=vec3(.08,.13,.42),hot=vec3(.92,.06,.095);col=vColor*(.92+1.07*nl)+cool*(.10+max(-n.x,0.)*.28)+hot*rim*.32+vec3(.85,.55,.36)*spec*.16;if(vKind>4.5)col=vColor*.83;}else{vec3 red=vec3(.75,.025,.12),blue=vec3(.13,.15,.72);col=vColor*(.52+.9*nl)+red*(rim*.33+max(0.,n.x)*.09)+blue*max(-n.y,0.)*.13+vec3(1.,.42,.17)*spec*.88;if(vKind>1.5)col+=vColor*.55;}
 float farLayer=smoothstep(1150.,3500.,vDepth);
 if(vKind>.5&&vKind<1.5){col=mix(col,col*vec3(.72,.72,1.34)+vec3(.026,.009,.06),farLayer*.68);col*=.90-farLayer*.66;}
 if(vKind>7.5){col=mix(col,col*vec3(.83,.85,1.35),farLayer*.55);}
 float fog=exp(-max(vDepth-750.,0.)*.00013);col=mix(vec3(.023,.021,.108),col,fog);// Store strand coverage in inverse alpha for the glow pass.
 outColor=vec4(col,(vKind>.5&&vKind<1.5)?0.:1.);}`;
    const screenVert = `#version 300 es
 precision highp float;out vec2 vUV;void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));vUV=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
    const bgFrag = `#version 300 es
 precision highp float;in vec2 vUV;uniform float uTime,uTravel,uAspect;uniform int uReality;uniform vec3 uAtmos;out vec4 outColor;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.06+vec2(7.4,3.1);a*=.52;}return v;}
 void main(){vec2 uv=vUV;vec2 p=(uv-.5)*vec2(uAspect,1.);float lap=uTravel*6.2831853;vec2 q=p*2.5+vec2(cos(lap)*.9,sin(lap)*.7+uTime*.015);float neb=fbm(q+vec2(fbm(q+2.),fbm(q-5.))*1.5);vec3 base=vec3(.063,.014,.093);
 base=mix(vec3(.09,.023,.112),vec3(.13,.018,.18),smoothstep(0.,.8,uv.y));
 base+=vec3(.067,.024,.12)*smoothstep(.29,.85,neb);
 base+=vec3(.13,.0,.055)*exp(-5.*length(p+vec2(.42,-.21)));
 vec2 grid=floor((uv+vec2(sin(lap)*.10,0.))*vec2(310.,185.));float star=step(.996,hash(grid));vec2 cell=fract((uv+vec2(sin(lap)*.10,0.))*vec2(310.,185.))-.5;star*=exp(-dot(cell,cell)*15.)*(.4+.6*sin(uTime*1.3+hash(grid)*32.)*.5+.3);base+=star*vec3(.36,.22,.62);float dust=noise(uv*vec2(600.,450.)+uTime*.1);base+=dust*.018;if(uReality==1){base=mix(uAtmos*.55,uAtmos*1.65,smoothstep(0.,1.,uv.y))+vec3(.08,.035,.10)*neb;float moon=1.-smoothstep(.12,.13,length(p-vec2(.45,.22)));base+=moon*vec3(.55,.42,.32);base+=star*vec3(.26,.24,.32);}outColor=vec4(base,1.);}`;
    const blurFrag = `#version 300 es
 precision highp float;in vec2 vUV;uniform sampler2D uTex;uniform vec2 uStep;uniform bool uExtract;out vec4 outColor;
 vec4 readCol(vec2 uv){
   vec4 sampleColor=texture(uTex,uv);
   vec3 c=sampleColor.rgb;
   if(uExtract){
     float v=max(max(c.r,c.g),c.b);
     c*=smoothstep(.49,.95,v);
     c+=vec3(1.,.24,.035)*(1.-sampleColor.a)*v*.58;
   }
   return vec4(c,uExtract ? (1.-sampleColor.a)*c.r : sampleColor.a);
 }
 void main(){vec4 s=readCol(vUV)*.227027;s+=(readCol(vUV+uStep*1.384615)+readCol(vUV-uStep*1.384615))*.316216;s+=(readCol(vUV+uStep*3.230769)+readCol(vUV-uStep*3.230769))*.07027;outColor=s;}`;
    const finalFrag = `#version 300 es
 precision highp float;in vec2 vUV;uniform sampler2D uTex,uBloom;uniform float uTime,uFade,uGlitch,uCollision;out vec4 outColor;float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
 void main(){vec2 uv=vUV;
 float frame=floor(uTime*17.);
 float band=hash(vec2(floor(uv.y*32.),frame));
 float stripe=hash(vec2(floor(uv.y*137.),frame));
 float tear=step(.54,band)*(band-.77)*.88 + step(.76,stripe)*(stripe-.88)*.39;
 uv.y+=uGlitch*.021*sin(frame*.8+floor(uv.y*9.));
 uv.x+=uGlitch*(tear+.006*sin(uv.y*156.+frame));
 vec2 edge=uv-.5;float r=length(edge);
 vec2 shift=edge*pow(r,1.4)*.0003+vec2(.026*uGlitch,0.);
 vec3 c=vec3(texture(uTex,uv+shift).r,texture(uTex,uv).g,texture(uTex,uv-shift).b);vec3 bloom=texture(uBloom,uv).rgb;c+=bloom*.49;
 float lum=dot(c,vec3(.2126,.7152,.0722));vec3 shadows=vec3(.013,.007,.055)*(1.-smoothstep(.04,.32,lum));vec3 highlights=vec3(.012,.006,.003)*smoothstep(.40,.98,lum);c=c*vec3(.99,.99,1.015)+shadows+highlights;c=mix(vec3(lum),c,1.09);c=c/(1.+max(c-vec3(.8),vec3(0.))*.24);float vig=1.-.17*pow(length(edge*1.43),1.8);c*=vig;c+=vec3(.008,.006,.01)*(hash(gl_FragCoord.xy+floor(uTime*22.))-.5);c=pow(max(c,0.),vec3(.98,.99,1.0));if(uCollision>0.){
   float level=dot(c,vec3(.42,.46,.12));
   float noise=hash(floor(gl_FragCoord.xy/vec2(4.,2.))+frame);
   vec3 collision=vec3(.001,.055,.015)+vec3(.12,1.95,.49)*level;
   collision+=vec3(.04,.85,.24)*uGlitch*(noise*.42+step(.88,stripe)*.58);
   collision*=.92+.08*sin(gl_FragCoord.y*2.);
   c=mix(c,collision,uCollision);
 }
 outColor=vec4(mix(c,vec3(.055,.012,.094),uFade),1.);}`;

    const portalVert = `#version 300 es
 precision highp float;layout(location=0)in vec3 aPos;layout(location=1)in vec2 aUV;layout(location=2)in vec2 aLocal;layout(location=3)in float aMode;layout(location=4)in float aPhase;
 uniform vec3 uEye;uniform vec2 uAngle;uniform float uAspect,uTime;out vec2 vUV,vLocal;out float vMode,vPhase,vDepth;out vec3 vPos;
 void main(){vec3 p=aPos;p.z+=sin(uTime*.58+p.x*.006+p.y*.008)*.85;vec3 q=p-uEye;float cy=cos(uAngle.x),sy=sin(uAngle.x),cp=cos(uAngle.y),sp=sin(uAngle.y);q=vec3(q.x*cy+q.z*sy,q.y,q.z*cy-q.x*sy);q=vec3(q.x,q.y*cp-q.z*sp,q.z*cp+q.y*sp);float z=-q.z;gl_Position=vec4(q.x*1.62/uAspect,q.y*1.62,1.002*z-30.,z);vUV=aUV;vLocal=aLocal;vMode=aMode;vPhase=aPhase;vDepth=z;vPos=p;}`;
    const portalFrag = `#version 300 es
 precision highp float;in vec2 vUV,vLocal;in float vMode,vPhase,vDepth;in vec3 vPos;uniform sampler2D uArt;uniform float uTime;uniform bool uHasArt,uPhoto;out vec4 outColor;
 float hash(vec2 p){return fract(sin(dot(p,vec2(83.17,127.1)))*43758.5453);}
 void main(){
 vec3 image=texture(uArt,uPhoto ? vLocal : vUV).rgb;
 if(uPhoto){
   float scan=.96+.04*sin(gl_FragCoord.y*2.1);
   float lum=dot(image,vec3(.3,.58,.12));
   vec3 printColor=mix(vec3(.18,.032,.055),vec3(.69,.51,.27),lum)+image*vec3(.49,.38,.43);
   vec2 q=vLocal-.5;
   float angle=atan(q.x,-q.y);
   float sector=6.2831853/(vMode<-.5 ? 6. : 7.);
   float edge=(vMode<-.5 ? .431 : .449)-length(q)*cos(mod(angle,sector)-sector*.5);
   float glaze=exp(-abs(edge)*22.);
   // One continuous reflection across all the wedges of a portal.
   float sweep=q.x+.42*q.y-.66*sin(.56*uTime+vPos.z*.001);
   float reflection=exp(-sweep*sweep*74.);
   vec3 sheen=vec3(1.,.87,.66)*(.16*reflection+.13*pow(reflection,14.));
   sheen+=vec3(.38,.19,.075)*glaze*(.5+.5*sin(2.*angle-uTime*.8));
   vec3 glass=printColor*scan+vec3(1.,.58,.22)*glaze*.43+vec3(.85,.62,.28)*pow(glaze,5.);
   glass+=sheen;
   outColor=vec4(glass*(1.-.22*smoothstep(1040.,1520.,vDepth)),1.);return;
 }
 float l=dot(image,vec3(.299,.587,.114));
 vec3 col=mix(vec3(l),image,1.10);
 col=clamp((col-.30)*1.18+.30,0.,1.);
 float exposure=smoothstep(850.,2600.,vDepth);
 col=col*(.88+exposure*.08)+vec3(.012,.007,.018);
 float scan=.986+.014*sin(vLocal.y*920.+uTime*3.);
 col*=scan;
 float fog=exp(-max(vDepth-1250.,0.)*.00052);
 col=mix(vec3(.065,.025,.13),col,fog);
 if(!uHasArt)col=vec3(.13,.026,.17);
 outColor=vec4(col,1.);
 }`;
    const particleVert = `#version 300 es
 precision highp float;layout(location=0)in vec3 aPos;layout(location=1)in float aSeed;uniform vec3 uEye;uniform vec2 uAngle;uniform float uAspect,uTime;out float vAlpha,vSeed;
 void main(){vec3 p=aPos+vec3(sin(uTime*.34+aSeed*5.)*23.,cos(uTime*.27+aSeed*8.)*32.,sin(uTime*.21+aSeed*11.)*12.);vec3 q=p-uEye;float cy=cos(uAngle.x),sy=sin(uAngle.x),cp=cos(uAngle.y),sp=sin(uAngle.y);q=vec3(q.x*cy+q.z*sy,q.y,q.z*cy-q.x*sy);q=vec3(q.x,q.y*cp-q.z*sp,q.z*cp+q.y*sp);float z=-q.z;gl_Position=vec4(q.x*1.62/uAspect,q.y*1.62,1.002*z-30.,z);gl_PointSize=clamp(1.+(aSeed*.8+.3)*3500./max(100.,z),1.,10.);vAlpha=exp(-max(z-300.,0.)*.0005)*(.4+.5*sin(uTime*.7+aSeed*20.)*.5);vSeed=aSeed;}`;
    const particleFrag = `#version 300 es
 precision highp float;in float vAlpha,vSeed;out vec4 outColor;void main(){float d=length(gl_PointCoord-.5);float a=exp(-d*d*18.)*vAlpha;vec2 p=gl_PointCoord-.5;float angle=vSeed*6.28; p=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*p;float shape=1.-smoothstep(.23,.42,abs(p.x)+abs(p.y)*1.50);vec3 c=mix(vec3(.78,.16,.55),vec3(1.,.66,.25),step(.42,vSeed));c=mix(c,vec3(1.,.90,.72),shape*.75);outColor=vec4(c,max(a*.40,shape*vAlpha*.87));}`;
    function program(v, f) {
      function compile(src, type) {
        let s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
          throw Error(gl.getShaderInfoLog(s));
        return s;
      }
      let p = gl.createProgram();
      gl.attachShader(p, compile(v, gl.VERTEX_SHADER));
      gl.attachShader(p, compile(f, gl.FRAGMENT_SHADER));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS))
        throw Error(gl.getProgramInfoLog(p));
      return p;
    }
    const object = program(vert, frag),
      background = program(screenVert, bgFrag),
      blur = program(screenVert, blurFrag),
      combine = program(screenVert, finalFrag),
      particle = program(particleVert, particleFrag),
      projection = program(portalVert, portalFrag);
    const vao = gl.createVertexArray(),
      webBuffer = gl.createBuffer(),
      spiderBuffer = gl.createBuffer(),
      particleBuffer = gl.createBuffer(),
      particleVao = gl.createVertexArray(),
      empty = gl.createVertexArray(),
      portalVao = gl.createVertexArray(),
      portalBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, webBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(webverts), gl.STATIC_DRAW);
    const webCount = webverts.length / 11;
    webverts.length = 0;
    const cityBuffers = realityMeshes.map((arr) => {
      let b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
      return { b, count: arr.length / 11 };
    });
    function geometry(buffer) {
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      for (let [i, n, o] of [
        [0, 3, 0],
        [1, 3, 3],
        [2, 3, 6],
        [3, 1, 9],
        [4, 1, 10],
      ]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, 44, o * 4);
      }
    }
    const dust = [];
    for (let i = 0; i < 1900; i++)
      dust.push(
        rnd() * WORLD_PERIOD - 660,
        (rnd() - 0.5) * 1900,
        (rnd() - 0.6) * 2000,
        rnd(),
      );
    gl.bindVertexArray(particleVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, particleBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dust), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 16, 12);

    gl.bindVertexArray(portalVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, portalBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array(portalVerts),
      gl.STATIC_DRAW,
    );
    for (let [i, n, o] of [
      [0, 3, 0],
      [1, 2, 3],
      [2, 2, 5],
      [3, 1, 7],
      [4, 1, 8],
    ]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, 36, o * 4);
    }
    const artTexture = gl.createTexture();
    let hasArt = false;
    gl.bindTexture(gl.TEXTURE_2D, artTexture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([191, 44, 80, 255]),
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    uploadPhoto = portal => {
      portal.texture ??= gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, portal.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, portal.photo);
      gl.generateMipmap(gl.TEXTURE_2D);
    };
    function uploadArt() {
      if (!projectionArt.naturalWidth || !detailArt.naturalWidth) return;
      const atlas = document.createElement("canvas");
      atlas.width = atlasWidth;
      atlas.height = atlasHeight;
      let c = atlas.getContext("2d");
      c.drawImage(projectionArt, 0, 0, 1920, 808);
      c.drawImage(detailArt, 0, 808, 554, 554);
      gl.bindTexture(gl.TEXTURE_2D, artTexture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        atlas,
      );
      hasArt = true;
    }
    projectionArt.addEventListener("load", uploadArt);
    detailArt.addEventListener("load", uploadArt);
    if (projectionArt.complete && detailArt.complete) uploadArt();
    let mainTex, mainFbo, bloom1, bloom2, depth;
    function target(w, h, withDepth) {
      let tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA8,
        w,
        h,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        null,
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      let fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        tex,
        0,
      );
      let rb = null;
      if (withDepth) {
        rb = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
        gl.framebufferRenderbuffer(
          gl.FRAMEBUFFER,
          gl.DEPTH_ATTACHMENT,
          gl.RENDERBUFFER,
          rb,
        );
      }
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
        throw Error("Framebuffer unavailable");
      return { tex, fb, rb, w, h };
    }
    function release(a) {
      if (!a) return;
      gl.deleteTexture(a.tex);
      gl.deleteFramebuffer(a.fb);
      if (a.rb) gl.deleteRenderbuffer(a.rb);
    }
    function resize() {
      let r = Math.min(devicePixelRatio || 1, 1.5);
      W = Math.max(2, Math.round(canvas.clientWidth * r));
      H = Math.max(2, Math.round(canvas.clientHeight * r));
      canvas.width = W;
      canvas.height = H;
      release(mainFbo);
      release(bloom1);
      release(bloom2);
      mainFbo = target(W, H, true);
      bloom1 = target(Math.max(2, W >> 2), Math.max(2, H >> 2), false);
      bloom2 = target(bloom1.w, bloom1.h, false);
    }
    new ResizeObserver(resize).observe(canvas);
    resize();
    gl.disable(gl.CULL_FACE);
    gl.clearColor(0, 0, 0, 1);
    const uniforms = new Map();
    function loc(p, n) {
      let k =
        n +
        "_" +
        [object, background, blur, combine, particle, projection].indexOf(p);
      if (!uniforms.has(k)) uniforms.set(k, gl.getUniformLocation(p, n));
      return uniforms.get(k);
    }
    function uf(p, n, x) {
      gl.uniform1f(loc(p, n), x);
    }
    function ui(p, n, x) {
      gl.uniform1i(loc(p, n), x);
    }
    function u2(p, n, x, y) {
      gl.uniform2f(loc(p, n), x, y);
    }
    function u3(p, n, a) {
      gl.uniform3f(loc(p, n), ...a);
    }
    function bindTarget(a) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, a ? a.fb : null);
      gl.viewport(0, 0, a ? a.w : W, a ? a.h : H);
    }
    function fullscreen(p) {
      gl.useProgram(p);
      gl.bindVertexArray(empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function tex(p, name, t, i) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      ui(p, name, i);
    }
    function common(p, eye, angle, t) {
      gl.useProgram(p);
      u3(p, "uEye", eye);
      u2(p, "uAngle", ...angle);
      uf(p, "uTime", t);
      uf(p, "uAspect", W / H);
    }
    function render(timestamp) {
      if (sequence.offline) return;
      const dt = animateCamera(timestamp);
      stepSpiders(dt, timestamp / 1000);
      let t = reduced ? 0 : timestamp / 1000,
        eye = [
          travel + pointerX * 105 + Math.sin(t * 0.16) * 24,
          Math.sin(t * 0.23) * 38 - pointerY * 64,
          webCameraDepth() + Math.sin(t * 0.16) * 56,
        ],
        angle = [pointerX * 0.058, -pointerY * 0.047],
        fade = 0;
      if (phase === "enter") {
        let q = clamp(transitionTime / 1.2, 0, 1),
          ease = q * q * (3 - 2 * q);
        eye = mix(
          eye,
          [reality.center[0], reality.center[1], reality.center[2] + 220],
          ease,
        );
        angle = mix(angle, [0, 0], ease);
        fade = clamp((q - 0.62) / 0.38, 0, 1);
        if (q >= 1) {
          phase = "inside";
          transitionTime = 0;
          fade = 1;
        }
      }
      if (phase === "exit" && transitionTime >= 0.5) {
        phase = "return";
        transitionTime = 0;
        travel = targetTravel = returnTravel;
        fade = 1;
      }
      if (phase === "return") {
        fade = 1 - clamp(transitionTime / 0.65, 0, 1);
        if (transitionTime >= 0.65) {
          phase = "web";
          reality = null;
          fade = 0;
        }
      }
      const inside = phase === "inside" || phase === "exit";
      if (inside) {
        eye = [
          Math.sin(t * 0.18) * 38 + pointerX * 25,
          37 - pointerY * 18,
          1120,
        ];
        angle = [pointerX * 0.022, -0.025 - pointerY * 0.012];
        fade =
          phase === "exit"
            ? clamp(transitionTime / 0.5, 0, 1)
            : 1 - clamp(transitionTime / 0.65, 0, 1);
      }
      lastView = { eye, angle };
      bindTarget(mainFbo);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(background);
      uf(background, "uTime", t);
      uf(background, "uTravel", travel / WORLD_PERIOD);
      uf(background, "uAspect", W / H);
      ui(background, "uReality", inside ? 1 : 0);
      u3(
        background,
        "uAtmos",
        inside ? realityStyles[reality.theme].sky : [0, 0, 0],
      );
      fullscreen(background);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      if (inside) {
        common(object, eye, angle, t);
        let city = cityBuffers[reality.theme];
        geometry(city.b);
        gl.drawArrays(gl.TRIANGLES, 0, city.count);
      } else {
        const base = Math.round(eye[0] / WORLD_PERIOD),
          tiles = [base - 1, base, base + 1].map((k) =>
            shiftPoint(eye, -k * WORLD_PERIOD),
          );
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(projection);
        tex(projection, "uArt", artTexture, 0);
        ui(projection, "uHasArt", hasArt ? 1 : 0);
        gl.bindVertexArray(portalVao);
        const ordered = portals
          .slice()
          .sort((a, b) => a.center[2] - b.center[2]);
        for (const localEye of tiles) {
          common(projection, localEye, angle, t);
          for (const p of ordered)
            if (Math.abs(p.center[0] - localEye[0]) < p.radius + 2600)
            {
              tex(projection, "uArt", p.texture || artTexture, 0);
              ui(projection, "uPhoto", p.texture ? 1 : 0);
              gl.drawArrays(gl.TRIANGLES, p.first, p.count);
            }
        }
        gl.disable(gl.BLEND);
        geometry(webBuffer);
        for (const localEye of tiles) {
          common(object, localEye, angle, t);
          for (const m of meshes)
            if (Math.abs(m.center[0] - localEye[0]) < m.radius + 2600)
              gl.drawArrays(gl.TRIANGLES, m.start, m.count);
          for (const m of connectorMeshes)
            if (Math.abs(m.center[0] - localEye[0]) < m.radius + 2600)
              gl.drawArrays(gl.TRIANGLES, m.start, m.count);
          for (const p of portals)
            if (Math.abs(p.center[0] - localEye[0]) < p.radius + 2600)
              gl.drawArrays(gl.TRIANGLES, p.frameStart, p.frameCount);
        }
        for (const localEye of tiles) {
          let crawlers = [];
          for (const sp of spiders)
            if (Math.abs(sp.position[0] - localEye[0]) < 1700)
              spiderGeometry(crawlers, sp, t);
          for (const w of energyPaths)
            if (Math.abs(w.center[0] - localEye[0]) < 1900) {
              let pos = energyAt(w, t),
                r = w.rad * 0.66;
              sphere(
                crawlers,
                pos,
                [1, 0, 0],
                [0, 1, 0],
                [0, 0, 1],
                [r, r, r],
                [1, 0.55, 0.15],
                2,
                false,
                4,
              );
            }
          if (crawlers.length) {
            common(object, localEye, angle, t);
            geometry(spiderBuffer);
            gl.bufferData(
              gl.ARRAY_BUFFER,
              new Float32Array(crawlers),
              gl.DYNAMIC_DRAW,
            );
            gl.drawArrays(gl.TRIANGLES, 0, crawlers.length / 11);
          }
        }
        gl.depthMask(false);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.bindVertexArray(particleVao);
        for (const localEye of tiles)
          if (localEye[0] > -2800 && localEye[0] < WORLD_PERIOD + 2800) {
            common(particle, localEye, angle, t);
            gl.drawArrays(gl.POINTS, 0, dust.length / 4);
          }
        gl.disable(gl.BLEND);
        gl.depthMask(true);
      }
      gl.disable(gl.DEPTH_TEST);
      bindTarget(bloom1);
      gl.useProgram(blur);
      tex(blur, "uTex", mainFbo.tex, 0);
      u2(blur, "uStep", 3 / W, 0);
      ui(blur, "uExtract", 1);
      fullscreen(blur);
      bindTarget(bloom2);
      gl.useProgram(blur);
      tex(blur, "uTex", bloom1.tex, 0);
      u2(blur, "uStep", 0, 1 / bloom1.h);
      ui(blur, "uExtract", 0);
      fullscreen(blur);
      bindTarget(null);
      gl.useProgram(combine);
      tex(combine, "uTex", mainFbo.tex, 0);
      tex(combine, "uBloom", bloom2.tex, 1);
      uf(combine, "uTime", t);
      uf(combine, "uFade", fade);
      uf(combine, "uCollision", sequence.collision);
      uf(combine, "uGlitch", sequence.glitch);
      fullscreen(combine);
      requestAnimationFrame(render);
    }
    requestAnimationFrame(render);
  } catch (error) {
    console.error("3D scene initialization failed", error);
    const replacement = document.createElement("canvas");
    replacement.id = "scene";
    replacement.tabIndex = 0;
    replacement.setAttribute("aria-label", canvas.getAttribute("aria-label"));
    canvas.replaceWith(replacement);
    canvas = replacement;
    loopInput();
    fallback();
  }
}


// Each wedge has its own upright crop. Anchor the subject inside the
// triangle so faces stay clear of the shared hub and radial seams.
const focus = [[.5,.23],[.48,.2],[.49,.32],[.42,.38],[.45,.41],
  [.48,.22],[.38,.45],[.5,.48],[.55,.43],[.34,.39]];
function collage(portal, images) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 960;
  const ctx = tile.getContext("2d");
  ctx.fillStyle = "#ffad63";
  ctx.fillRect(0,0,960,960);
  portal.triangles.forEach(({local}, k) => {
    const id = portal.index === 0 ? [1,9,3,7,2,0][k]
      : ([1,9,3,7,2,0,6][k] + portal.index * 3) % images.length;
    const photo = images[id];
    if (!photo) return;
    const [hub,a,b] = local.map(p => p.map(v => v*960));
    const [fx,fy] = focus[id];
    const scale = (id === 1 ? 740 : 490) / Math.min(photo.width,photo.height);
    const w = photo.width*scale, h = photo.height*scale;
    const origin = (axis,f,size) => {
      const values = [hub[axis],a[axis],b[axis]];
      return clamp((a[axis]+b[axis])*.36+hub[axis]*.28-f*size,
        Math.max(...values)-size,Math.min(...values));
    };
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(...hub);
    ctx.lineTo(...a);
    ctx.lineTo(...b);
    ctx.closePath();
    ctx.clip();
    if (portal.index === 0) {
      // Align the portrait with its outer edge and keep the eyes inside the panel.
      const angle = Math.atan2(b[1]-a[1], b[0]-a[0]) + Math.PI;
      ctx.translate(...hub);
      ctx.rotate(angle);
      const scale = 510 / Math.min(photo.width,photo.height);
      const width = photo.width * scale, height = photo.height * scale;
      ctx.drawImage(photo,clamp(-fx*width,242-width,-242),
        clamp(-271-fy*height,-height,-418),width,height);
    } else {
      ctx.drawImage(photo, origin(0,fx,w), origin(1,fy,h),w,h);
    }
    ctx.restore();
  });
  return tile;
}
Promise.all(universePhotos.map(async src => {
  const image = new Image();
  image.src = src;
  return image.decode().then(() => image, () => null);
})).then(images => {
  for (const portal of portals) {
    if (!portal.photo) setPhoto(portal, collage(portal, images));
  }
});
