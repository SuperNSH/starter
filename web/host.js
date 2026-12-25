const SVG = "http://www.w3.org/2000/svg";
const BENDS_BACKDROP = /Chrom(e|ium)\//.test(globalThis.navigator?.userAgent ?? "");
const MOST_MAP_PIXELS = 60_000;
const MOST_MAPS = 80;
const LEAST_PLAIN_BLUR = 10;

const maps = new Map();
let lenses = 0;

function rimAt(x, y, width, height, radii) {
  const right = x > width / 2;
  const foot = y > height / 2;
  const corner = radii[foot ? (right ? 2 : 3) : right ? 1 : 0];
  const radius = Math.min(corner, width / 2, height / 2);
  const outX = Math.abs(x - width / 2) - width / 2 + radius;
  const outY = Math.abs(y - height / 2) - height / 2 + radius;
  const signX = right ? 1 : -1;
  const signY = foot ? 1 : -1;
  if (outX > 0 && outY > 0) {
    const reach = Math.hypot(outX, outY);
    return { depth: radius - reach, normalX: (signX * outX) / reach, normalY: (signY * outY) / reach };
  }
  return outX > outY
    ? { depth: radius - outX, normalX: signX, normalY: 0 }
    : { depth: radius - outY, normalX: 0, normalY: signY };
}

export function bendAt(x, y, width, height, radii, edge) {
  const { depth, normalX, normalY } = rimAt(x, y, width, height, radii);
  const rise = 1 - Math.min(Math.max(depth / edge, 0), 1);
  const slope = 1 - Math.sqrt(1 - rise * rise);
  return { x: -normalX * slope, y: -normalY * slope };
}

function drawMap(width, height, radii, edge) {
  const scale = Math.min(1, Math.sqrt(MOST_MAP_PIXELS / (width * height)));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d");
  const image = context.createImageData(canvas.width, canvas.height);
  for (let row = 0, at = 0; row < canvas.height; row++) {
    for (let column = 0; column < canvas.width; column++, at += 4) {
      const x = ((column + 0.5) * width) / canvas.width;
      const y = ((row + 0.5) * height) / canvas.height;
      const bend = bendAt(x, y, width, height, radii, edge);
      image.data[at] = 127.5 + 127.5 * bend.x;
      image.data[at + 1] = 127.5 + 127.5 * bend.y;
      image.data[at + 2] = 128;
      image.data[at + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

function mapFor(width, height, radii, edge) {
  const key = [width, height, edge, ...radii].join();
  const known = maps.get(key);
  if (known) return known;
  if (maps.size >= MOST_MAPS) maps.delete(maps.keys().next().value);
  const url = drawMap(width, height, radii, edge);
  const picture = new Image();
  picture.src = url;
  const loading = picture.decode().then(() => url);
  maps.set(key, loading);
  return loading;
}

function node(name, attributes) {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}

function lensFilter(id, url, width, height, look) {
  const filter = node("filter", { id, x: 0, y: 0, width: "100%", height: "100%", "color-interpolation-filters": "sRGB" });
  filter.append(
    node("feImage", { href: url, x: 0, y: 0, width, height, preserveAspectRatio: "none", result: "map" }),
    node("feGaussianBlur", { in: "SourceGraphic", stdDeviation: look.blur, edgeMode: "duplicate", result: "frost" }),
    node("feDisplacementMap", { in: "frost", in2: "map", scale: look.bend * 2, xChannelSelector: "R", yChannelSelector: "G" }),
    node("feColorMatrix", { type: "saturate", values: look.saturate }),
  );
  return filter;
}

function createLens() {
  const element = document.createElement("div");
  const defs = node("svg", { "aria-hidden": "true", width: 0, height: 0, style: "position:absolute" });
  element.append(defs);
  const look = { radii: [0, 0, 0, 0], blur: 0, bend: 0, edge: 1, saturate: 1 };
  let latest = 0;
  let gone = false;

  const show = (filter) => {
    element.style.setProperty("-webkit-backdrop-filter", filter);
    element.style.setProperty("backdrop-filter", filter);
  };

  const refresh = async () => {
    const turn = ++latest;
    await null;
    if (gone || turn !== latest) return;
    element.style.borderRadius = look.radii.map((radius) => `${radius}px`).join(" ");
    const width = element.offsetWidth;
    const height = element.offsetHeight;
    const blur = BENDS_BACKDROP ? look.blur : Math.max(look.blur, LEAST_PLAIN_BLUR);
    const frost = `blur(${blur}px) saturate(${look.saturate})`;
    if (!defs.firstChild) show(frost);
    // why: Safari and Firefox accept an SVG filter as a backdrop filter and then draw no filter at all.
    if (!BENDS_BACKDROP || look.bend === 0 || width === 0 || height === 0) return show(frost);
    const url = await mapFor(width, height, look.radii, look.edge);
    if (gone || turn !== latest) return;
    const id = `starter-lens-${++lenses}`;
    defs.replaceChildren(lensFilter(id, url, width, height, look));
    show(`url(#${id})`);
  };

  const sizes = new ResizeObserver(refresh);
  sizes.observe(element);
  return {
    element,
    setProp(name, value) {
      if (value === undefined) return;
      look[name] = value;
      refresh();
    },
    destroy() {
      gone = true;
      sizes.disconnect();
    },
  };
}

export function createHost(player) {
  player.registerComponent("starter.lens", createLens);
  return {
    call(name) {
      throw new Error(`no host function ${name}`);
    },
  };
}
