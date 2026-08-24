import { h, replace } from "../lib/dom.js";
import { state, questionCount } from "./state.js";

let track = null;
let segments = [];

export function buildTrack(host) {
  replace(host, h("div", { class: "track" },
    Array.from({ length: questionCount() }, () => h("span", { class: "seg" }))));
  track = host;
  segments = [...host.querySelectorAll(".seg")];
  state.outcomes.forEach((good, i) => {
    if (good !== undefined) segments[i].classList.add(good ? "hit" : "miss");
  });
  markCurrent();
}

export function clearTrack(host) {
  host.replaceChildren();
  track = host;
  segments = [];
}

export function markAnswered(index, good) {
  const seg = segments[index];
  if (!seg) return;
  seg.classList.remove("now");
  seg.classList.add(good ? "hit" : "miss", "just");
}

export function markCurrent() {
  segments.forEach((seg, i) =>
    seg.classList.toggle("now", state.view === "question" && i === state.index && state.answered === null));
}

export function hasTrack() {
  return Boolean(track && segments.length);
}
