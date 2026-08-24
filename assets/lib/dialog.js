import { h, icon, append } from "./dom.js";

let active = null;

function release() {
  if (!active) return null;
  active.node.remove();
  document.removeEventListener("keydown", active.onKey);
  document.body.style.overflow = active.overflow;
  const { previous, onClose } = active;
  active = null;
  if (previous && previous.isConnected) previous.focus({ preventScroll: true });
  return onClose;
}

function focusables(node) {
  return [...node.querySelectorAll("button:not(:disabled), a[href], input, [tabindex]:not([tabindex='-1'])")];
}

export function openModal({ title, body, footer, wide = false, closeLabel, onClose }) {
  release()?.(false);

  const card = h("div", {
    class: `dialog-card${wide ? " dialog-card-wide" : ""}`,
    role: "dialog",
    "aria-modal": "true",
    "aria-labelledby": "dialog-title",
    tabindex: "-1",
  });

  const close = result => release()?.(result);

  append(card, [
    h("div", { class: "dialog-head" },
      h("h2", { class: "dialog-title", id: "dialog-title", text: title }),
      h("button", {
        class: "ghost-btn", type: "button",
        "aria-label": closeLabel || title, onclick: () => close(false),
      }, icon("cross", { size: 18, width: 2.2 }))),
    body,
    footer && h("div", { class: "dialog-actions" }, footer),
  ]);

  const node = h("div", { class: "dialog-veil" }, card);
  const onKey = event => {
    if (event.key === "Escape") {
      close(false);
      return;
    }
    if (event.key !== "Tab") return;
    const items = focusables(card);
    if (!items.length) return;
    const at = items.indexOf(document.activeElement);
    // Focus outside the card would otherwise tab on through the page behind it.
    if (at === -1) {
      event.preventDefault();
      items[0].focus();
      return;
    }
    const next = event.shiftKey ? at - 1 : at + 1;
    if (next < 0 || next >= items.length) {
      event.preventDefault();
      items[next < 0 ? items.length - 1 : 0].focus();
    }
  };

  node.addEventListener("click", event => {
    if (event.target === node) close(false);
  });
  document.addEventListener("keydown", onKey);

  active = { node, onKey, onClose, previous: document.activeElement, overflow: document.body.style.overflow };
  document.body.style.overflow = "hidden";
  document.body.append(node);
  card.focus({ preventScroll: true });

  return close;
}

export function confirmDialog({ title, body, cancel, confirm, danger = false }) {
  return new Promise(resolve => {
    const cancelButton = h("button", { class: "btn btn-ghost", type: "button", text: cancel });
    const confirmButton = h("button", {
      class: `btn${danger ? " btn-danger" : ""}`,
      type: "button",
      text: confirm,
    });

    const close = openModal({
      title,
      closeLabel: cancel,
      body: h("p", { class: "dialog-body", text: body }),
      footer: [cancelButton, confirmButton],
      onClose: resolve,
    });

    cancelButton.addEventListener("click", () => close(false));
    confirmButton.addEventListener("click", () => close(true));
    confirmButton.focus({ preventScroll: true });
  });
}

export function banner({ title, body, primary, secondary, onPrimary, onSecondary }) {
  return h("section", { class: "resume anim-rise" },
    h("div", { class: "resume-text" },
      h("p", { class: "resume-title" }, icon("replay", { size: 16 }), h("span", { text: title })),
      h("p", { class: "resume-body", text: body })),
    h("div", { class: "resume-actions" },
      h("button", { class: "btn btn-ghost", type: "button", text: secondary, onclick: onSecondary }),
      h("button", { class: "btn", type: "button", text: primary, onclick: onPrimary })));
}
