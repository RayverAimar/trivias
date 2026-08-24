const SVG_NS = "http://www.w3.org/2000/svg";

const PATHS = {
  arrowLeft: ["M19 12H5", "M12 19l-7-7 7-7"],
  arrowRight: ["M5 12h14", "M12 5l7 7-7 7"],
  bars: ["M4 18V10", "M10 18V5", "M16 18v-6", "M22 18v-9"],
  bolt: ["M13 2L4.5 13H11l-1 9 8.5-11H12l1-9z"],
  book: ["M4 19.5V6a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 1.5z", "M8 8h6"],
  download: ["M12 3v12", "M7 11l5 5 5-5", "M4 21h16"],
  share: ["M12 3v12", "M8 7l4-4 4 4", "M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"],
  check: ["M20 6L9 17l-5-5"],
  clock: ["M12 7v5l3 2"],
  cross: ["M18 6L6 18", "M6 6l12 12"],
  globe: ["M3 12h18", "M12 3a15 15 0 0 1 0 18", "M12 3a15 15 0 0 0 0 18"],
  info: ["M12 16v-5", "M12 8h.01"],
  moon: ["M20 14.5A8.5 8.5 0 0 1 9.5 4a7.5 7.5 0 1 0 10.5 10.5z"],
  percent: ["M19 5L5 19"],
  replay: ["M3 12a9 9 0 1 0 3-6.7", "M3 4v5h5"],
  search: ["M20 20l-4.3-4.3"],
  sun: ["M12 3v2", "M12 19v2", "M5 12H3", "M21 12h-2", "M6.3 6.3L4.9 4.9", "M19.1 19.1l-1.4-1.4", "M17.7 6.3l1.4-1.4", "M4.9 19.1l1.4-1.4"],
};

const CIRCLES = {
  clock: [[12, 12, 9]],
  info: [[12, 12, 9]],
  percent: [[7.5, 7.5, 2.5], [16.5, 16.5, 2.5]],
  search: [[11, 11, 7]],
  sun: [[12, 12, 4]],
  globe: [[12, 12, 9]],
};

export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key === "dataset") Object.assign(node.dataset, value);
    else if (key === "style") node.setAttribute("style", value);
    else if (key.startsWith("on")) node.addEventListener(key.slice(2).toLowerCase(), value);
    else node.setAttribute(key, value);
  }
  append(node, children);
  return node;
}

export function append(node, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : String(child));
  }
  return node;
}

export function icon(name, { size = 16, width = 2, cls = "" } = {}) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", `icon ${cls}`.trim());
  svg.setAttribute("width", size);
  svg.setAttribute("height", size);
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", width);
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  for (const [cx, cy, r] of CIRCLES[name] || []) {
    const circle = document.createElementNS(SVG_NS, "circle");
    circle.setAttribute("cx", cx);
    circle.setAttribute("cy", cy);
    circle.setAttribute("r", r);
    svg.appendChild(circle);
  }
  for (const d of PATHS[name] || []) {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", d);
    svg.appendChild(path);
  }
  return svg;
}

export function replace(node, ...children) {
  node.replaceChildren();
  return append(node, children);
}

export function toTop() {
  window.scrollTo({ top: 0, behavior: "smooth" });
}

export function reducedMotion() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// Crossfades the outgoing screen where the browser supports it; everywhere else
// the swap is instant and the incoming content animates on its own.
export function transition(update) {
  if (!document.startViewTransition || reducedMotion()) {
    update();
    return;
  }
  document.startViewTransition(update);
}

export function stagger(node) {
  [...node.children].forEach((child, i) => child.style.setProperty("--i", i));
  return node;
}
