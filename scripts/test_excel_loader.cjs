const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../web/js/shared/excel_loader.js"), "utf8");
const updated = "Sun, 06 Dec 2026 06:00:00 GMT";
const original = "Sun, 06 Dec 2026 05:00:00 GMT";

function loadExcelLoader(fetch, refreshOnReturn = true, protocol = "https:") {
  const listeners = new Map();
  const addEventListener = (event, callback) => listeners.set(event, callback);
  const document = {
    currentScript: { hasAttribute: (name) => refreshOnReturn && name === "data-refresh-on-return" },
    visibilityState: "visible",
    addEventListener
  };
  let reloads = 0;
  const window = {
    location: { protocol, reload: () => { reloads++; } },
    XLSX: { read: () => ({}) },
    addEventListener
  };
  vm.runInNewContext(source, { fetch, document, window });

  return {
    document,
    loader: window.ExcelLoader,
    reloadCount: () => reloads,
    async dispatch(event, details) {
      await listeners.get(event)?.(details);
      await new Promise(setImmediate);
    }
  };
}

test("result downloads revalidate the browser cache and share one workbook per page", async () => {
  const requests = [];
  const { loader } = loadExcelLoader(async (url, options) => {
    requests.push({ url, cache: options.cache, mode: options.mode });
    return new Response("workbook", { status: requests.length === 1 ? 404 : 200 });
  });
  const excelUrls = ["./data/test (1).xlsx", "https://example.com/test (1).xlsx"];

  const [first, second] = await Promise.all([loader.getWorkbook({ excelUrls }), loader.getWorkbook({ excelUrls })]);
  assert.strictEqual(first, second);
  assert.deepEqual(requests, [
    { url: "./data/test%20(1).xlsx", cache: "no-cache", mode: undefined },
    { url: "https://example.com/test%20(1).xlsx", cache: "no-cache", mode: "cors" }
  ]);
});

test("returning to results reloads only when the published workbook has changed", async () => {
  let etag = '"original"';
  let modified = original;
  let headCount = 0;
  const page = loadExcelLoader(async (_url, options) => {
    if (options.method === "HEAD") {
      headCount++;
      assert.equal(options.cache, "no-store");
    }
    return new Response(null, { headers: { ETag: etag, "Last-Modified": modified } });
  });
  await page.loader.fetchFirstAvailable("./data/test (1).xlsx");

  page.document.visibilityState = "hidden";
  await page.dispatch("visibilitychange");
  assert.equal(headCount, 0);

  page.document.visibilityState = "visible";
  etag = 'W/"original"';
  await page.dispatch("visibilitychange");
  assert.equal(headCount, 1);
  assert.equal(page.reloadCount(), 0);

  etag = '"stale"';
  modified = "Sun, 06 Dec 2026 04:00:00 GMT";
  await page.dispatch("visibilitychange");
  assert.equal(page.reloadCount(), 0);

  etag = '"updated"';
  modified = updated;
  await page.dispatch("pageshow", { persisted: false });
  assert.equal(headCount, 2);
  await Promise.all([
    page.dispatch("pageshow", { persisted: true }),
    page.dispatch("visibilitychange")
  ]);
  assert.equal(headCount, 3);
  assert.equal(page.reloadCount(), 1);
});

test("failed checks keep results visible and are retried on return", async () => {
  let offline = true;
  const page = loadExcelLoader(async (_url, options) => {
    if (options.method === "HEAD" && offline) throw new Error("Network unavailable");
    return new Response(null, {
      headers: { "Last-Modified": options.method === "HEAD" ? updated : original }
    });
  });
  await page.loader.fetchFirstAvailable("./data/top10.json");

  await page.dispatch("visibilitychange");
  assert.equal(page.reloadCount(), 0);

  offline = false;
  await page.dispatch("visibilitychange");
  assert.equal(page.reloadCount(), 1);
});

test("pages without automatic reload still check for fresh data on load", async () => {
  const requests = [];
  const page = loadExcelLoader(async (_url, options) => {
    requests.push(options.cache);
    return new Response(null, { headers: { ETag: '"original"' } });
  }, false);
  await page.loader.fetchFirstAvailable("./data/test (1).xlsx");
  await page.dispatch("visibilitychange");

  assert.deepEqual(requests, ["no-cache"]);
  assert.equal(page.reloadCount(), 0);
});

test("record downloads use the hosted fallback only when the profile is opened as a file", async () => {
  const requests = [];
  const fetch = async (url, options) => {
    requests.push({ url, mode: options.mode });
    return new Response("{}", { status: url.includes(".github.io") ? 404 : 200 });
  };

  for (const protocol of ["https:", "http:", "file:"]) {
    const { loader } = loadExcelLoader(fetch, false, protocol);
    await loader.fetchFirstAvailable(loader.getUrlCandidates("recordsData"));
  }

  assert.deepEqual(requests, [
    { url: "./data/records.json", mode: undefined },
    { url: "./data/records.json", mode: undefined },
    { url: "https://jp-gnad.github.io/Lifesaving_Baden/web/data/records.json", mode: "cors" },
    { url: "https://raw.githubusercontent.com/jp-gnad/Lifesaving_Baden/main/web/data/records.json", mode: "cors" }
  ]);
});
