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
(() => {
  const $ = (s) => document.querySelector(s);
  const page = $(".sheet"),
    scale = $("#scale"),
    marks = [$(".signature"), $("#stamp")];
  let current, drag;
  const root = document.documentElement;
  let dark = matchMedia("(prefers-color-scheme:dark)").matches;
  try {
    dark = (localStorage.getItem("appearance") || String(dark)) === "true";
  } catch {}
  root.classList.toggle("dark", dark);
  $("#mode").onclick = () => {
    const active = root.classList.toggle("dark");
    try {
      localStorage.setItem("appearance", String(active));
    } catch {}
  };
  function select(m) {
    current = m;
    $("#selected").textContent = m === marks[0] ? "Signature" : "Stamp";
    scale.value = m.dataset.size;
  }
  function place(m, x, y) {
    const w = m.clientWidth / page.clientWidth,
      h = m.clientHeight / page.clientHeight;
    const a = m === marks[0] ? 0.14 : 0.367;
    const dw =
      (w * Math.cos(a) +
        ((h * page.clientHeight) / page.clientWidth) * Math.sin(a) -
        w) /
      2;
    const dh =
      (h * Math.cos(a) +
        ((w * page.clientWidth) / page.clientHeight) * Math.sin(a) -
        h) /
      2;
    m.style.left = 100 * Math.max(dw, Math.min(1 - w - dw, x)) + "%";
    m.style.top = 100 * Math.max(dh, Math.min(1 - h - dh, y)) + "%";
  }
  function reset() {
    marks.forEach((m, i) => {
      m.dataset.size = "100";
      m.style.width = i ? "35%" : "47%";
      if (!i) m.style.height = "17%";
      m.style.left = i ? "58.5%" : "7%";
      m.style.top = i ? "60%" : "61%";
    });
    select(marks[0]);
  }
  reset();
  $("#reset").addEventListener("click", reset);
  $("#apply").addEventListener("click", () => select(marks[0]));
  $("#toggle").addEventListener("click", () => {
    const off = marks[1].classList.contains("off");
    marks[1].tabIndex = off ? -1 : 0;
    select(marks[off ? 0 : 1]);
  });
  marks.forEach((m, i) => {
    m.tabIndex = 0;
    m.setAttribute(
      "aria-label",
      (i ? "Stamp" : "Signature") + " · Move with arrow keys",
    );
    m.onfocus = () => select(m);
    m.onpointerdown = (e) => {
      if (drag) return;
      select(m);
      m.setPointerCapture(e.pointerId);
      m.classList.add("moving");
      drag = {
        x: e.clientX,
        y: e.clientY,
        id: e.pointerId,
        left: parseFloat(m.style.left) / 100,
        top: parseFloat(m.style.top) / 100,
      };
    };
    m.onpointermove = (e) => {
      if (drag?.id !== e.pointerId) return;
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y,
        t = Math.PI / 30;
      place(
        m,
        drag.left + (dx * Math.cos(t) + dy * Math.sin(t)) / page.clientWidth,
        drag.top + (dy * Math.cos(t) - dx * Math.sin(t)) / page.clientHeight,
      );
    };
    m.onlostpointercapture = () => {
      drag = null;
      m.classList.remove("moving");
    };
    m.onkeydown = (e) => {
      const step = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowDown: [0, 1],
        ArrowUp: [0, -1],
      }[e.key];
      if (step) {
        e.preventDefault();
        place(
          m,
          (parseFloat(m.style.left) + step[0]) / 100,
          (parseFloat(m.style.top) + step[1]) / 100,
        );
      }
    };
  });
  scale.oninput = () => {
    const s = Number(scale.value) / 100;
    current.dataset.size = scale.value;
    current.style.width = (current === marks[0] ? 47 : 35) * s + "%";
    if (current === marks[0]) current.style.height = 17 * s + "%";
    place(
      current,
      parseFloat(current.style.left) / 100,
      parseFloat(current.style.top) / 100,
    );
  };
  $("#download").onclick = async function () {
    this.disabled = true;
    this.textContent = "Preparing PDF…";
    try {
      if (!window.saveAgreement)
        await new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.onload = resolve;
          script.onerror = reject;
          script.src = "export.min.js";
          document.head.append(script);
        });
      await window.saveAgreement();
      this.textContent = "Download sample PDF ↓";
    } catch {
      this.textContent = "Export failed · Retry";
    } finally {
      this.disabled = false;
    }
  };
  $(".availability").onclick = () => ($("#availability").open = true);
  const examples = {
    scan: [
      "Estimate  /  028\nCarpentry       $820\nInstallation    $300\nTotal              $1,120",
      "Compare a shaded page with a cleaned-up scan.",
    ],
    redact: [
      "Receipt  /  014\nAccount    1203 4880\nPaid           $325\nBalance     $0",
      "Review sensitive lines before creating a redacted copy.",
    ],
    compress: [
      "Invoice  /  052\n8 pages\nOriginal    8.4 MB",
      "Compare sizes before sharing. This example shows illustrative savings.",
    ],
  };
  document.querySelectorAll("[data-effect]").forEach(
    (b) =>
      (b.onclick = () => {
        const key = b.dataset.effect,
          [text, caption] = examples[key];
        document
          .querySelectorAll("[data-effect]")
          .forEach((item) =>
            item.setAttribute("aria-pressed", String(item === b)),
          );
        $(".proof").className = "proof " + key;
        $(".proof div").textContent = text;
        $(".proof div+div").textContent = text
          .replace("1203 4880", "██████")
          .replace("Original    8.4 MB", "Smaller    1.9 MB");
        $("#caption").textContent = caption;
      }),
  );
  $("[data-effect]").click();
  $("#compare").oninput = (e) =>
    $(".proof").style.setProperty("--cut", e.target.value + "%");
})();
(() => {
  const lightbox = document.createElement("dialog");
  lightbox.className = "screen-preview";
  lightbox.innerHTML =
    '<form method="dialog"><button aria-label="Close preview">Close ×</button></form><img alt=""><p></p>';
  document.body.append(lightbox);
  document.querySelectorAll(".devices img").forEach((image) => {
    image.tabIndex = 0;
    image.setAttribute("role", "button");
    image.setAttribute("aria-label", "Enlarge " + image.alt);
    image.onclick = () => {
      lightbox.querySelector("img").src = image.src;
      lightbox.querySelector("p").textContent = image.alt;
      lightbox.setAttribute("aria-label", image.alt);
      lightbox.showModal();
    };
    image.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        image.click();
      }
    };
  });
})();
(() => {
  const prices = {
    month: ["$4.99", "/ month", "Pay monthly and cancel through your store."],
    year: [
      "$24.99",
      "/ year",
      "Save $34.89 compared with 12 monthly payments.",
    ],
    lifetime: [
      "$59.99",
      "once",
      "One purchase for lifetime Pro access. No renewal.",
    ],
  };
  const buttons = document.querySelectorAll("[data-cycle]");
  buttons.forEach(
    (button) =>
      (button.onclick = () => {
        buttons.forEach((b) =>
          b.setAttribute("aria-pressed", String(b === button)),
        );
        const choice = prices[button.dataset.cycle];
        ["price", "period", "value"].forEach(
          (key, index) =>
            (document.getElementById(key).textContent = choice[index]),
        );
      }),
  );
})();
