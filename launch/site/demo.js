(() => {
  const find = (selector) => document.querySelector(selector);
  const dialog = find("dialog"),
    pad = find("canvas"),
    context = pad.getContext("2d"),
    apply = find("#apply"),
    mark = find("#mark"),
    original = find("#original"),
    toggle = find("#toggle"),
    stamp = find("#stamp"),
    feedback = find("#feedback");
  let drawing = null;
  function clear() {
    drawing = null;
    context.clearRect(0, 0, pad.width, pad.height);
    apply.disabled = true;
  }
  function point(e) {
    const box = pad.getBoundingClientRect();
    return [
      ((e.clientX - box.left) * pad.width) / box.width,
      ((e.clientY - box.top) * pad.height) / box.height,
    ];
  }
  context.strokeStyle = "#173f9c";
  context.lineWidth = 5.5;
  context.lineCap = "round";
  context.lineJoin = "round";
  pad.addEventListener("pointerdown", (e) => {
    if (drawing !== null || e.button !== 0) return;
    pad.setPointerCapture(e.pointerId);
    drawing = e.pointerId;
    context.beginPath();
    context.moveTo(...point(e));
  });
  pad.addEventListener("pointermove", (e) => {
    if (drawing !== e.pointerId) return;
    context.lineTo(...point(e));
    context.stroke();
    apply.disabled = false;
  });
  pad.addEventListener("lostpointercapture", () => {
    drawing = null;
  });
  document.querySelectorAll("[data-sign]").forEach((button) =>
    button.addEventListener("click", () => {
      clear();
      dialog.showModal();
    }),
  );
  dialog.addEventListener("close", clear);
  find("#clear").onclick = clear;
  apply.onclick = () => {
    mark.src = pad.toDataURL();
    mark.hidden = false;
    original.style.display = "none";
    dialog.close();
    find("#sample").scrollIntoView({ block: "center" });
    feedback.textContent = "Signature placed on sample";
  };
  function setStamp(value) {
    toggle.setAttribute("aria-pressed", String(value));
    stamp.classList.toggle("off", !value);
    stamp.setAttribute("aria-hidden", String(!value));
    feedback.textContent = value ? "Stamp applied" : "Stamp removed";
  }
  toggle.onclick = () =>
    setStamp(toggle.getAttribute("aria-pressed") !== "true");
  find("#reset").onclick = () => {
    mark.hidden = true;
    mark.removeAttribute("src");
    original.style.display = "";
    clear();
    setStamp(true);
    feedback.textContent = "Sample reset";
  };
  const beta = find("#availability");
  find(".status").onclick = () => {
    beta.open = true;
  };
  if (location.hash === "#availability") beta.open = true;
})();
