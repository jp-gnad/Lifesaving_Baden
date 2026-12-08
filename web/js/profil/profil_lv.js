(function (global) {
  const landesverbaende = [
    ["BA", "Baden"],
    ["BW", "Baden-Württemberg", [], ""],
    ["BY", "Bayern", ["BAY"]],
    ["BE", "Berlin"],
    ["BB", "Brandenburg"],
    ["HB", "Bremen", [], ""],
    ["HH", "Hamburg"],
    ["HE", "Hessen"],
    ["MV", "Mecklenburg-Vorpommern", ["Mecklenburg-Vorp."]],
    ["NI", "Niedersachsen", [], "CAP-NI.svg"],
    ["NR", "Nordrhein", ["NRH", "NO", "NW"]],
    ["NRW", "Nordrhein-Westfalen", [], ""],
    ["WE", "Westfalen", ["WF", "WL"]],
    ["RP", "Rheinland-Pfalz"],
    ["SL", "Saarland"],
    ["SN", "Sachsen"],
    ["ST", "Sachsen-Anhalt"],
    ["SH", "Schleswig-Holstein"],
    ["TH", "Thüringen"],
    ["WÜ", "Württemberg", ["WU"]]
  ];

  function lookupKey(value) {
    return value.normalize("NFC").toUpperCase()
      .replace(/^(?:LV|LANDESVERBAND)\s+/, "")
      .replace(/\s*[-–—]\s*/g, "-")
      .replace(/Ü/g, "UE");
  }

  const byKey = new Map();
  for (const [code, name, aliases = [], capFile = `Cap-${code}.svg`] of landesverbaende) {
    const lv = { code, label: `LV ${name}`, capFile };
    for (const value of [code, name, ...aliases]) byKey.set(lookupKey(value), lv);
  }

  function resolve(value) {
    const code = String(value ?? "").trim().toUpperCase();
    return byKey.get(lookupKey(code)) || { code, label: code, capFile: code ? `Cap-${code}.svg` : "" };
  }

  global.ProfileLv = { resolve };
})(window);
