import { t } from "./prefs.js";

const pad2 = n => String(n).padStart(2, "0");

export function clock(ms) {
  const total = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  if (minutes < 60) return `${pad2(minutes)}:${pad2(seconds)}`;
  return `${Math.floor(minutes / 60)}:${pad2(minutes % 60)}:${pad2(seconds)}`;
}

export function duration(ms) {
  const total = Math.max(1, Math.round(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  if (!minutes) return t("unit.seconds", { n: seconds });
  if (!seconds) return t("unit.minutes", { n: minutes });
  return t("unit.minutesSeconds", { m: minutes, s: seconds });
}

export function seconds(value) {
  return t("unit.seconds", { n: Math.round(value) });
}

export function percent(part, whole) {
  return whole ? `${Math.round((part / whole) * 100)}%` : "0%";
}

export { pad2 };
