export const pdfRenderCompatibilityCss = `
.job-order-sheet, .job-order-sheet *, .job-order-sheet *::before, .job-order-sheet *::after {
  color: rgb(28, 25, 23) !important;
  border-color: rgb(214, 211, 209) !important;
  background-color: transparent !important;
  box-shadow: none !important;
  text-shadow: none !important;
}
.job-order-sheet { background-color: rgb(255, 255, 255) !important; }
.job-order-sheet thead, .job-order-sheet thead * { background-color: rgb(245, 245, 244) !important; }
.job-order-sheet .text-stone-500, .job-order-sheet .text-stone-600, .job-order-sheet .text-stone-700 { color: rgb(87, 83, 78) !important; }
`;

export function preparePdfCapture(sheet: HTMLElement) {
  const elements = [sheet, ...Array.from(sheet.querySelectorAll<HTMLElement>("*"))];
  const savedStyles = elements.map(element => ({ element, style: element.getAttribute("style") }));
  elements.forEach(element => {
    element.style.setProperty("color", "rgb(28, 25, 23)", "important");
    element.style.setProperty("border-color", "rgb(214, 211, 209)", "important");
    element.style.setProperty("box-shadow", "none", "important");
    element.style.setProperty("text-shadow", "none", "important");
  });
  sheet.style.setProperty("background-color", "rgb(255, 255, 255)", "important");
  elements.filter(element => element.tagName === "THEAD").forEach(element => element.style.setProperty("background-color", "rgb(245, 245, 244)", "important"));
  return () => savedStyles.forEach(({ element, style }) => style === null ? element.removeAttribute("style") : element.setAttribute("style", style));
}
