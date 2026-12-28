import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const script = await readFile(new URL("../app.js", import.meta.url), "utf8");

class Element {
  constructor() {
    this.attributes = {};
    this.children = [];
    this.listeners = {};
    this.style = {};
    this.classList = { add() {}, toggle() {} };
    this.textContent = "";
  }
  setAttribute(key, value) { this.attributes[key] = value; }
  getAttribute(key) { return this.attributes[key] ?? null; }
  appendChild(child) { this.children.push(child); return child; }
  addEventListener(type, listener) { (this.listeners[type] ??= []).push(listener); }
  click() { for (const fn of this.listeners.click ?? []) fn({}); }
  focus() { this.focused = true; }
  key(key) { for (const fn of this.listeners.keydown ?? []) fn({ key, preventDefault() {} }); }
}

function runSite(fetch, platform = "Win32") {
  const elements = new Map();
  for (const match of html.matchAll(/\bid="([^"]+)"/g)) elements.set(match[1], new Element());
  const get = id => {
    assert.ok(elements.has(id), `Missing element ${id}`);
    return elements.get(id);
  };
  const tracks = ["coastal", "desert", "night", "alpine"].map((track, i) => {
    const tab = new Element();
    tab.setAttribute("data-track", track);
    tab.setAttribute("aria-selected", String(i === 0));
    return tab;
  });
  get("tab-pc").setAttribute("aria-selected", "true");
  get("tab-android").setAttribute("aria-selected", "false");
  const document = {
    getElementById: get,
    querySelectorAll: () => tracks,
    createElement: () => new Element(),
    createTextNode: text => ({ textContent: text }),
  };
  vm.runInNewContext(script, {
    document, fetch, navigator: { platform, userAgent: platform === "Android" ? "Android" : "Windows" },
    setInterval() {}, Date,
  });
  return { get, tracks };
}
const tick = () => new Promise(resolve => setImmediate(resolve));
const response = data => ({ ok: true, json: async () => data });

test("static page retains platform downloads, integration hooks and attribution", () => {
  for (const token of ["ApexRush3D.apk", "ApexRush3D-Windows.zip", "ApexRush3D.exe",
    "site.css", "app.js", "logo.jpg", "vinish.dev", "rankings", "controls-android"]) {
    assert.ok(html.includes(token), token);
  }
  new vm.Script(script);
});

test("release metadata, health and track selection use live response shapes", async () => {
  const calls = [];
  const { get, tracks } = runSite(async url => {
    calls.push(url);
    if (url.includes("/releases/latest")) return response({
      tag_name: "v1.2", published_at: "2026-01-01T00:00:00Z",
      assets: [
        { name: "ApexRush3D.apk", size: 1048576, download_count: 3, browser_download_url: "https://example.test/android.apk" },
        { name: "ApexRush3D-Windows.zip", size: 2097152, download_count: 4, browser_download_url: "https://example.test/windows.zip" },
      ],
    });
    if (url.endsWith("/health")) return response({ ok: true });
    return response({ entries: [] });
  });
  await tick();
  assert.equal(get("version-text").textContent, "v1.2");
  assert.equal(get("hero-android").href, "https://example.test/android.apk");
  assert.equal(get("hero-windows").href, "https://example.test/windows.zip");
  assert.equal(get("size-windows").textContent, "2.0 MB");
  assert.equal(get("downloads-text").textContent, "7 downloads");
  assert.equal(get("server-status").getAttribute("data-state"), "online");
  tracks[2].click();
  await tick();
  assert.equal(tracks[2].getAttribute("aria-selected"), "true");
  assert.ok(calls.some(url => url.endsWith("/leaderboard/night")));
  get("lb-refresh").click();
  await tick();
  assert.equal(calls.filter(url => url.endsWith("/leaderboard/night")).length, 2);
});

test("Android controls and keyboard tab navigation work", async () => {
  const { get, tracks } = runSite(async () => { throw new Error("offline"); }, "Android");
  await tick();
  assert.equal(get("tab-android").getAttribute("aria-selected"), "true");
  assert.equal(get("controls-pc").hidden, true);
  get("tab-android").key("ArrowLeft");
  assert.equal(get("tab-pc").getAttribute("aria-selected"), "true");
  tracks[0].key("End");
  assert.equal(tracks[3].getAttribute("aria-selected"), "true");
  await tick();
  assert.equal(get("lb-updated").textContent, "Server unreachable");
});
