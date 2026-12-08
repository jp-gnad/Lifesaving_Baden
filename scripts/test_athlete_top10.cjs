const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

function result(name, competition, country, date, rulebook = "National", association = "GER") {
  const row = Array(28).fill("");
  row[0] = "w";
  row[1] = name;
  row[9] = (Date.parse(date) - Date.UTC(1899, 11, 30)) / 86400000;
  row[10] = competition;
  row[11] = 1998;
  row[12] = "Ditzingen";
  row[13] = "BA";
  row[22] = rulebook;
  row[23] = country;
  row[27] = association;
  return row;
}

test("athlete top 10 counts unique competitions held outside Germany in both modes", () => {
  const window = {};
  const context = vm.createContext({ window });
  const read = (file) => fs.readFileSync(path.join(__dirname, "../web/js", file), "utf8");
  vm.runInContext(read("shared/club_names.js"), context);
  vm.runInContext(read("athleten/ath_data_smal.js"), context);
  const top10 = read("athleten/ath_top10.js")
    .replace("window.AthTop10 = { mount: mountComponent };", "window.AthTop10 = { collectCountGroups };");
  vm.runInContext(top10, context);

  const name = "Alex Beispiel";
  const current = "2026-06-01";
  const germanCountries = ["Deutschland", " DEU ", "ger", "DE", "Germany"];
  const dutchMeet = result(name, "Wettkampf in den Niederlanden", "Niederlande", current);
  const rows = [
    ...germanCountries.map((country, index) => result(name, `Wettkampf in Deutschland ${index}`, country, current)),
    result(name, "International in Deutschland", "Deutschland", current, "International", "FRA"),
    result(name, "Wettkampf ohne Land", "", current),
    result(name, "Wettkampf in Frankreich", "Frankreich", current, "International"),
    dutchMeet, [...dutchMeet],
    result(name, "Wettkampf in Belgien", "BEL", "2022-06-01"),
    result("Kim Beispiel", "Wettkampf in Deutschland", "Deutschland", current)
  ];

  const athletes = window.AthDataSmall.buildAthletesWithMeets(rows);
  const { overall, current: recent } = window.AthTop10.collectCountGroups(athletes);
  const counts = (group) => Array.from(group.entries, ({ name, countRaw }) => [name, countRaw]);

  assert.deepEqual(counts(overall.wettkaempfe), [[name, 10], ["Kim Beispiel", 1]]);
  assert.deepEqual(counts(overall.auslandswettkaempfe), [[name, 3]]);
  assert.deepEqual(counts(recent.wettkaempfe), [[name, 9], ["Kim Beispiel", 1]]);
  assert.deepEqual(counts(recent.auslandswettkaempfe), [[name, 2]]);
});
