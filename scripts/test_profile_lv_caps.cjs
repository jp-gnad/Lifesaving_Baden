const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const web = path.join(__dirname, "..", "web");
const assetFiles = new Set(fs.readdirSync(path.join(web, "assets/svg")));

class Element {
  children = [];
  attributes = {};
  listeners = {};
  className = "";
  classList = {
    add: (name) => { this.className += ` ${name}`; },
    remove: (name) => { this.className = this.className.split(" ").filter((entry) => entry !== name).join(" "); },
    contains: (name) => this.className.split(" ").includes(name)
  };

  appendChild(child) { this.children.push(child); }
  setAttribute(name, value) { this.attributes[name] = value; }
  addEventListener(name, listener) { this.listeners[name] = listener; }
}

function setup() {
  const window = { addEventListener() {} };
  const document = { createElement: () => new Element(), createTextNode: (value) => value };
  const context = vm.createContext({ window, document });
  const html = fs.readFileSync(path.join(web, "profil.html"), "utf8");
  for (const [, file] of html.matchAll(/<script src="\.\/js\/profil\/(profil_(?:lv|head|tabs)\.js)\?/g)) {
    let source = fs.readFileSync(path.join(web, "js/profil", file), "utf8");
    const exposed = { "profil_head.js": "renderStartrechtIcons", "profil_tabs.js": "renderMeetsSection" }[file];
    if (exposed) source = source.replace("})(window);", `global.${exposed} = ${exposed};\n})(window);`);
    vm.runInContext(source, context, { filename: file });
  }
  return window;
}

function meet(lv, startrecht = "LV") {
  return { LV_state: lv, Startrecht: startrecht, Ortsgruppe: "Ditzingen", BV_natio: "GER", date: "2026-12-01" };
}

test("competition rows show the represented LV cap first without an overlay", () => {
  const { renderMeetsSection } = setup();
  const cases = [
    ["BA", "Baden", "Cap-BA.svg"],
    ["Baden", "Baden", "Cap-BA.svg"],
    ...["Württemberg", " WÜRTTEMBERG ", "WÜ", "WU", "WUE", "LV Wuerttemberg"]
      .map((raw) => [raw, "Württemberg", "Cap-WÜ.svg"]),
    ["Thüringen", "Thüringen", "Cap-TH.svg"],
    ["NI", "Niedersachsen", "CAP-NI.svg"],
    ["BAY", "Bayern", "Cap-BY.svg"],
    ["NO", "Nordrhein", "Cap-NR.svg"],
    ["WL", "Westfalen", "Cap-WE.svg"],
    ...[
      ["BB", "Brandenburg"], ["BE", "Berlin"], ["HH", "Hamburg"], ["HE", "Hessen"],
      ["MV", "Mecklenburg-Vorpommern"], ["RP", "Rheinland-Pfalz"], ["SL", "Saarland"],
      ["SN", "Sachsen"], ["ST", "Sachsen-Anhalt"], ["SH", "Schleswig-Holstein"]
    ].map(([code, name]) => [code, name, `Cap-${code}.svg`])
  ];

  for (const [value, name, file] of cases) {
    const section = renderMeetsSection({ meets: [meet(value)] }, new Map());
    const row = section.children[1].children[0];
    const cap = row.children.find((child) => child.classList?.contains("m-ogcap-cell"));
    const label = row.children.find((child) => child.className === "m-og");
    assert.equal(label.children[0], `LV ${name}`, value);
    assert.equal(cap.children[0].src, `./assets/svg/${encodeURIComponent(file)}`, value);
    assert.ok(assetFiles.has(file), file);
    assert.equal(cap.classList.contains("ogcap-overlay"), false, value);
  }
});

test("competition rows keep the fallback overlay and the OG and BV priorities", () => {
  const { renderMeetsSection } = setup();
  for (const [fixture, file, overlay] of [
    [meet("HB"), "Cap-Ditzingen.svg", true],
    [meet("Württemberg", "OG"), "Cap-Ditzingen.svg", false],
    [meet("Württemberg", "BV"), "Cap-GER.svg", false]
  ]) {
    const section = renderMeetsSection({ meets: [fixture] }, new Map());
    const cap = section.children[1].children[0].children.find((child) => child.classList?.contains("m-ogcap-cell"));
    assert.equal(cap.children[0].src, `./assets/svg/${file}`);
    assert.equal(cap.classList.contains("ogcap-overlay"), overlay);
  }
});

test("profile header shows one start right icon per LV across its name and codes", () => {
  const { renderStartrechtIcons } = setup();
  const icons = renderStartrechtIcons({ meets: ["Württemberg", "WÜ", "WUE", "Niedersachsen", "HB"].map((lv) => meet(lv)) });
  const lvIcons = icons.children[0].children;
  assert.deepEqual(lvIcons.map((icon) => [icon.attributes.title, icon.attributes.src]), [
    ["LV Württemberg", "./assets/svg/Cap-W%C3%9C.svg"],
    ["LV Niedersachsen", "./assets/svg/CAP-NI.svg"]
  ]);
});
