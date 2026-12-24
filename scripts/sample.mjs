import "./organizer.mjs";
import html2canvas from "html2canvas";
import { PDFDocument } from "pdf-lib";
window.saveAgreement = async () => {
  const sheet = document.querySelector(".sheet");
  const overlays = await Promise.all(
    [".signature", "#stamp:not(.off)"].map(async (selector) => {
      const element = sheet.querySelector(selector);
      if (!element) return;
      const style = getComputedStyle(element);
      const width = parseFloat(style.width) / sheet.offsetWidth;
      const height = parseFloat(style.height) / sheet.offsetHeight;
      const x = (parseFloat(style.left) + sheet.clientLeft) / sheet.offsetWidth;
      const y = (parseFloat(style.top) + sheet.clientTop) / sheet.offsetHeight;
      const image = new Image();
      const mark = element.querySelector("img:not([hidden])");
      if (mark) image.src = mark.src;
      else {
        const source = element.querySelector("svg") || element;
        const svg = source.cloneNode(true);
        svg.removeAttribute("style");
        svg.setAttribute("width", 1000);
        svg.setAttribute(
          "height",
          (1000 * svg.viewBox.baseVal.height) / svg.viewBox.baseVal.width,
        );
        svg.style.color = style.color;
        svg.style.fontFamily = "Arial,sans-serif";
        image.src =
          "data:image/svg+xml;charset=utf-8," +
          encodeURIComponent(new XMLSerializer().serializeToString(svg));
      }
      await image.decode();
      return (canvas) => {
        const ctx = canvas.getContext("2d");
        ctx.save();
        ctx.resetTransform();
        ctx.translate(
          (x + width / 2) * canvas.width,
          (y + height / 2) * canvas.height,
        );
        ctx.rotate(((selector === ".signature" ? -8 : -21) * Math.PI) / 180);
        const ratio = Math.min(
          (width * canvas.width) / image.width,
          (height * canvas.height) / image.height,
        );
        ctx.scale(ratio, ratio);
        ctx.drawImage(image, -image.width / 2, -image.height / 2);
        ctx.restore();
      };
    }),
  );
  const canvas = await html2canvas(sheet, {
    scale: 1400 / sheet.offsetWidth,
    logging: false,
    onclone(doc) {
      const page = doc.querySelector(".sheet");
      page.querySelector(".signature").remove();
      page.querySelector("#stamp").remove();
      page.style.transform = "none";
      page.style.boxShadow = "none";
      page.querySelectorAll("svg").forEach((svg) => {
        svg.style.color = getComputedStyle(svg).color;
      });
      doc.querySelector(".stamp.off")?.remove();
      doc.querySelectorAll(".sheet *").forEach((node) => {
        node.style.animation = "none";
        node.style.transition = "none";
        node.style.outline = "none";
      });
    },
  });
  overlays.forEach((draw) => draw?.(canvas));
  const pdf = await PDFDocument.create();
  const picture = await pdf.embedJpg(canvas.toDataURL("image/jpeg", 0.96));
  const page = pdf.addPage([600, (600 * canvas.height) / canvas.width]);
  page.drawImage(picture, { ...page.getSize(), x: 0, y: 0 });
  const link = document.createElement("a");
  link.download = "Khatm-sample.pdf";
  link.href = URL.createObjectURL(
    new Blob([await pdf.save()], { type: "application/pdf" }),
  );
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
};
