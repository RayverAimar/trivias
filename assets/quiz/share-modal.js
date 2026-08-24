import { h, icon, replace } from "../lib/dom.js";
import { t } from "../lib/prefs.js";
import { openModal } from "../lib/dialog.js";
import {
  buildShareImage, shareText, shareUrl, canShareFile,
  PALETTES, readPalette, writePalette, swatchFor,
} from "./share.js";

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = h("a", { href: url, download: filename });
  document.body.append(link);
  link.click();
  link.remove();
  // Revoked on the next frame so the download has already started.
  requestAnimationFrame(() => URL.revokeObjectURL(url));
}

function swatch(id, selected, onPick) {
  const colors = swatchFor(id);
  return h("button", {
    class: "swatch",
    type: "button",
    "aria-pressed": String(id === selected),
    title: t(`share.palette.${id}`),
    "aria-label": t(`share.palette.${id}`),
    style: `--sw-panel:${colors.panel};--sw-accent:${colors.accent};--sw-backdrop:${colors.backdrop}`,
    onclick: event => onPick(id, event.currentTarget),
  }, h("span", { class: "swatch-dot" }));
}

function openShareModal() {
  let paletteId = readPalette();
  let image = null;

  const frame = h("div", { class: "share-frame", "data-busy": "true" },
    h("div", { class: "share-skeleton" }));

  const canSheet = Boolean(navigator.share);
  const share = h("button", { class: "btn", type: "button" },
    icon("share", { size: 18 }), h("span", { text: t("share.share") }));
  const download = h("button", { class: `btn${canSheet ? " btn-ghost" : ""}`, type: "button" },
    icon("download", { size: 17 }), h("span", { text: t("share.download") }));
  const actions = canSheet ? [download, share] : [download];

  const swatches = PALETTES.map(palette => swatch(palette.id, paletteId, (id, node) => {
    if (id === paletteId) return;
    paletteId = id;
    writePalette(id);
    for (const other of swatches) other.setAttribute("aria-pressed", String(other === node));
    render();
  }));

  async function render() {
    frame.dataset.busy = "true";
    for (const button of actions) button.disabled = true;
    try {
      image = await buildShareImage(paletteId);
      image.canvas.className = "share-canvas";
      image.canvas.setAttribute("role", "img");
      image.canvas.setAttribute("aria-label", shareText());
      replace(frame, image.canvas);
    } catch {
      replace(frame, h("p", { class: "share-error", text: t("share.failed") }));
    } finally {
      frame.dataset.busy = "false";
      for (const button of actions) button.disabled = false;
    }
  }

  download.addEventListener("click", () => image && saveBlob(image.blob, image.filename));
  share.addEventListener("click", async () => {
    if (!image) return;
    const file = new File([image.blob], image.filename, { type: "image/png" });
    if (canShareFile(file)) {
      try {
        await navigator.share({ files: [file], text: `${shareText()} ${shareUrl()}` });
      } catch {
        /* the viewer dismissed the share sheet */
      }
      return;
    }
    saveBlob(image.blob, image.filename);
  });

  openModal({
    title: t("share.title"),
    closeLabel: t("share.close"),
    wide: true,
    body: h("div", { class: "share-body" },
      frame,
      h("div", { class: "share-themes" },
        h("p", { class: "share-themes-label", text: t("share.theme") }),
        h("div", { class: "swatches", role: "group", "aria-label": t("share.theme") }, swatches)),
      h("p", { class: "share-size", text: t("share.size") })),
    footer: actions,
  });

  render();
}

export function shareTrigger() {
  return h("button", { class: "btn btn-ghost result-share", type: "button", onclick: openShareModal },
    icon("download", { size: 17 }), h("span", { text: t("share.open") }));
}
