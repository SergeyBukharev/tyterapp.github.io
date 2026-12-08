// Geometry uses Anatomy 1482e846. License: /licenses/anatomy.txt.
import {
  axisVector, boxCorners, corners, cylinder, dotsSvg, fitProjection, iso,
  onTop, pathOf, sideMatrix, sideRing, slabOf, solidSvg, topMatrix, topTicks,
} from "./vendor/anatomy/iso-kit.mjs";

const plan = (x, y, w, d, r = 3) => ({ x, y, w, d, r });
const size = { width: 480, height: 270 };

function drawing(extent, elevation) {
  const camera = fitProjection(boxCorners(extent, 0, extent.height), size.width, size.height, {
    pad: 31, azimuth: 47, elevation,
  });
  return {
    camera,
    slab: (base, z, height, style) => solidSvg(slabOf(base, z, height, camera, 5, 0.6), style),
    round: (x, y, radius, z, height, style) => solidSvg(cylinder(x, y, radius, z, height, camera, 18), style),
    screws: (base, z) => dotsSvg(corners(base, 4).map(([x, y]) => iso([x, y, z], camera)), { size: 1.45, tone: "hi" }),
    move: (name, offset, body) => {
      const [x, y] = axisVector(camera, offset);
      return `<g class="blog-cover__${name}" style="--travel-x:${x.toFixed(2)}px;--travel-y:${y.toFixed(2)}px">${body}</g>`;
    },
  };
}

function baseplate(machine, base) {
  const { slab, round, screws } = machine;
  return corners(base, 9).map(([x, y]) => round(x, y, 4, 0, 4, { tone: "mid" })).join("") +
    slab(base, 4, 7, { halo: true }) +
    slab(plan(base.x + 2, base.y + 2, base.w - 4, base.d - 4), 11, 1) +
    screws(base, 12);
}

function projector() {
  const machine = drawing({ ...plan(0, 0, 170, 98), height: 128 }, 27);
  const { camera, slab, round, screws } = machine;
  const face = (x, y, z, radius, style) =>
    `<path class="${style}" d="${sideRing([x, y, z], radius, "x", camera, 40)}"/>`;
  const vent = (y) => slab(plan(82, y, 18, 1.4, 0.6), 52, 1, { tone: "lo" });
  const reel = (y, z, radius) => {
    const holes = Array.from({ length: 6 }, (_, i) => {
      const angle = i * Math.PI / 3;
      return `<circle class="blog-cover__reel-hole" cx="${Math.cos(angle) * radius * 0.59}" cy="${Math.sin(angle) * radius * 0.59}" r="${radius * 0.19}"/>`;
    }).join("");
    return face(82, y, z, radius, "blog-cover__metal") +
      face(88, y, z, radius, "blog-cover__metal") +
      `<g transform="${sideMatrix([89, y], z, camera, "right")}"><g class="blog-cover__rotor">${holes}<circle class="blog-cover__accent" r="3"/></g></g>`;
  };
  const beam = pathOf([[125, 54, 37], [166, 29, 68], [166, 80, 7]].map((point) => iso(point, camera)), true);
  return baseplate(machine, plan(8, 9, 121, 79, 7)) +
    slab(plan(49, 23, 57, 49, 6), 12, 40, { lit: true }) +
    slab(plan(57, 28, 42, 38, 4), 52, 4) +
    Array.from({ length: 9 }, (_, i) => vent(29 + i * 3.7)).join("") +
    slab(plan(68, 27, 15, 5), 54, 41) + slab(plan(68, 66, 15, 5), 54, 32) +
    reel(28, 99, 23) + reel(67, 85, 19) +
    face(106, 52, 38, 15, "blog-cover__metal") +
    face(113, 52, 38, 14, "blog-cover__metal") +
    face(120, 52, 38, 13, "blog-cover__metal") +
    face(124, 52, 38, 11, "blog-cover__lens") +
    `<path class="blog-cover__beam" d="${beam}"/>` +
    screws(plan(49, 23, 57, 49), 52) +
    round(111, 71, 2.2, 12, 2, { lit: true, className: "blog-cover__indicator" });
}

function storyboard() {
  const machine = drawing({ ...plan(0, 0, 164, 100), height: 32 }, 38);
  const { camera, slab, round, move, screws } = machine;
  const motif = (x, i) => {
    const horizon = onTop([[x + 4, 58], [x + 14, 45 - i * 3], [x + 22, 55], [x + 29, 48 + i], [x + 33, 57]], 16, camera);
    return `<path class="blog-cover__ink" d="${horizon}"/>`;
  };
  const rail = (y) => slab(plan(16, y, 132, 3, 1), 12, 4);
  const carriage = slab(plan(25, 25, 8, 49, 2), 18, 5, { lit: true }) +
    slab(plan(22, 27, 14, 7, 2), 16, 7) +
    slab(plan(22, 68, 14, 7, 2), 16, 7) +
    round(29, 51, 3, 23, 2, { className: "blog-cover__indicator" });
  return baseplate(machine, plan(10, 15, 146, 71, 6)) +
    slab(plan(19, 30, 126, 40), 12, 2, { tone: "mid" }) +
    [26, 64, 102].map((x, i) => slab(plan(x, 36, 35, 28, 1.5), 14, 2,
      { className: "blog-cover__paper", inner: motif(x, i) })).join("") +
    rail(25) + rail(72) +
    `<path class="blog-cover__ruler" d="${topTicks(24, 142, 3, 5, 80, 12, [1.4, 3], camera)}"/>` +
    Array.from({ length: 7 }, (_, i) => round(21 + i * 4.5, 20, 1, 12, 0.5, { tone: "mid" })).join("") +
    screws(plan(18, 22, 127, 55), 16) +
    move("scanner", [108, 0, 0], carriage);
}

function offlineDrive() {
  const machine = drawing({ ...plan(0, 0, 166, 97), height: 52 }, 33);
  const { camera, slab, round, move, screws } = machine;
  const enclosure = plan(14, 19, 95, 56, 6);
  const tray = plan(75, 31, 53, 34, 3);
  const board = slab(tray, 16, 3, { className: "blog-cover__board" }) +
    slab(plan(86, 39, 24, 17, 1), 19, 3, { lit: true }) +
    Array.from({ length: 12 }, (_, i) => slab(plan(86 + i * 2, 36, 0.8, 3, 0.4), 19, 0.4, { tone: "mid" })).join("") +
    Array.from({ length: 8 }, (_, i) => slab(plan(111 + i * 1.5, 47, 0.75, 9, 0.3), 19, 0.5,
      { className: "blog-cover__contact" })).join("") +
    screws(tray, 19) + slab(plan(128, 29, 5, 38, 1.4), 15, 6, { tone: "hi" });
  return baseplate(machine, plan(8, 12, 148, 71, 7)) +
    slab(enclosure, 12, 27, { lit: true }) +
    slab(plan(19, 25, 86, 44, 4), 39, 3) +
    Array.from({ length: 12 }, (_, i) => slab(plan(26 + i * 5.5, 34, 1.7, 25, 0.8), 42, 2, { tone: "mid" })).join("") +
    screws(enclosure, 40) +
    `<g transform="${sideMatrix([109.5, 70], 28, camera, "right")}"><rect class="blog-cover__reel-hole" x="2" y="-1" width="43" height="13" rx="2"/><rect class="blog-cover__status" x="2" y="-7" width="9" height="2" rx="1"/></g>` +
    move("tray", [26, 0, 0], board) +
    round(25, 68, 3, 42, 2, { className: "blog-cover__indicator" }) +
    `<text class="blog-cover__engraving" transform="${topMatrix([36, 63], 42, camera)}">TYT</text>`;
}

export const blogCoverArt = {
  "istoriya-kino": { ...size, body: projector(), kind: "projector", label: ["Кинопроектор", "Film projector"] },
  "ot-kartochki-k-scene": { ...size, body: storyboard(), kind: "storyboard", label: ["Стол раскадровки", "Storyboard table"] },
  "sohranenie-i-oflayn": { ...size, body: offlineDrive(), kind: "drive", label: ["Накопитель с лотком", "Drive with removable tray"] },
};
