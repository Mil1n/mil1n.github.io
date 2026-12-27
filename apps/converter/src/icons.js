// Shared 24px line icons. Each enclosing control supplies its own accessible name.
const paths = {
  exchange: "M3 8h18l-5-5M21 16H3l5 5",
  ruler:
    "M3 15 15 3a1.5 1.5 0 0 1 2 0l4 4a1.5 1.5 0 0 1 0 2L9 21a1.5 1.5 0 0 1-2 0l-4-4a1.5 1.5 0 0 1 0-2Zm10-9 3 3m-6 0 2 2m-5 1 3 3",
  history: "M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2",
  globe: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20Z",
  moon: "M21 13A9.2 9.2 0 0 1 11 3a9.3 9.3 0 1 0 10 10Z",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1m0-14-1 1M6 18l-1 1",
  settings:
    "M10 2h4l.7 2.4 2 .9 2.3-1.1 2.8 3-1.3 2.1.8 2 1.2.7v2l-2.2 1-.8 2 1 2-3 2.3-2-1.2-1.9.5L13 22h-3l-.9-2.2-2-.9L5 20l-2.5-3 1.2-2-.7-2-1.5-.6V10l2-.8.9-2-1-2 3-2.2 1.7 1.4 1.4-.5ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
  spark:
    "M10 4c1.2 6.4 2 7.3 8 8.5-6 1.2-6.8 2.1-8 8.5-1.2-6.4-2-7.3-8-8.5C8 11.3 8.8 10.4 10 4Zm9-3v6m-3-3h6m-3 13v4m-2-2h4",
  right: "M4 12h16m-7-7 7 7-7 7",
  down: "m6 9 6 6 6-6",
  plus: "M12 5v14M5 12h14",
  swap: "M8 21V3L3 8m13-5v18l5-5",
  star: "m12 2 3 6.5 7 1-5 5 .9 7-5.9-3.3L6 21.5l1-7-5-5 7-1Z",
  reset: "M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6",
  refresh: "M3 10a9 9 0 0 1 15-4l3 3m0-6v6h-6m6 5a9 9 0 0 1-15 4l-3-3m0 6v-6h6",
  copy: "M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2M4 16q-1 0-1-2V5q0-2 2-2h9q2 0 2 1",
  bell: "M5 10a7 7 0 1 1 14 0c0 3 1 5 2 7H3c1-2 2-4 2-7m4 10a4 4 0 0 0 6 0",
  close: "m6 6 12 12M18 6 6 18",
  edit: "M4 15 16 3q1-1 2 0l3 3q1 1 0 2L9 20l-6 1Zm10-10 5 5",
  check: "M4 12l5 5L20 6",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",
  export: "M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4",
  trash: "M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15m-9 4v7m4-7v7",
};
export function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("icon");
  const path = document.createElementNS(svg.namespaceURI, "path");
  path.setAttribute("d", paths[name]);
  svg.append(path);
  return svg;
}
