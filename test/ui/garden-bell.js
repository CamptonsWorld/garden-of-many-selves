/* The Garden Bell, in the browser: notifications that ring only for what someone chose, and only after they turn it on.
   window.GardenBell = {
     can()                      → 'yes' | 'install' (iPhone/iPad: add the Garden to the Home Screen first) | 'blocked' | 'no'
     settings()                 → { on, dawn, dusk, chat: [rooms], kin, dm } (minutes of the day, or null; kept in this browser)
     async turnOn(choice)       → asks the browser's permission, then tells the Bell what to ring for. choice as settings()
     async turnOff()            → the Bell forgets this browser
     async keepSkips()          → tells the Bell "today's dawn/dusk is kept" (never what was written), so it stays quiet
     remember({ familiar })     → the name the dawn and dusk bells come from
   }
   Personal tending stays here: the Bell is only ever told "skip today's dawn". Kept in localStorage "garden-bell-v1".
   The service worker is sw.js at the site's root; the Bell is the room server's /bell (server/src/bell.js). */
(function () {
  "use strict";
  if (window.GardenBell) return;
  const KEY = "garden-bell-v1", DAILY = "garden-daily-tending-v1";
  const ROOMS = "https://garden-together.lensdesktop.workers.dev";
  const root = (() => { try { return new URL("../", document.currentScript.src).href; } catch { return new URL("./", location.href).href; } })();
  const server = () => {
    try { const t = new URLSearchParams(location.search).get("rooms") || sessionStorage.getItem("garden-rooms-test"); if (t && /^wss?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(t)) return t.replace(/^ws/, "http"); } catch {}
    return ROOMS;
  };
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} dispatchEvent(new CustomEvent("garden-bell")); };
  const dayKey = (d = new Date()) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
  const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const fromB64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
  const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

  function can() {
    if (ios && !standalone) return "install"; // (iPhone and iPad ring only for a Garden kept on the Home Screen)
    if (!("serviceWorker" in navigator) || !window.isSecureContext) return ios ? "install" : "no";
    if (!("PushManager" in window) || !("Notification" in window)) return ios && !standalone ? "install" : "no";
    if (Notification.permission === "denied") return "blocked";
    return "yes";
  }
  function settings() {
    const s = read(), m = (v) => (Number.isInteger(v) && v >= 0 && v < 1440 ? v : null);
    return { on: !!s.on, dawn: m(s.dawn), dusk: m(s.dusk), chat: Array.isArray(s.chat) ? s.chat.filter((r) => /^[a-z0-9-]{3,40}$/.test(r)).slice(0, 8) : [], kin: !!s.kin, dm: !!s.dm, skipped: s.skipped || {} };
  }
  async function worker() {
    const reg = await navigator.serviceWorker.register(root + "sw.js", { scope: root });
    await navigator.serviceWorker.ready;
    return reg;
  }
  async function post(path, body) {
    const r = await fetch(server() + "/bell/" + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(out.error || "The Bell couldn’t be reached.");
    return out;
  }
  async function subscription(reg) {
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const { key } = await (await fetch(server() + "/bell/key")).json();
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64u(key) });
    }
    return sub.toJSON();
  }
  async function kinCode(pub) { return "k" + hex(await crypto.subtle.digest("SHA-256", fromB64u(pub))).slice(0, 24); }

  async function turnOn(choice = {}, { hello = false } = {}) {
    if (can() !== "yes") throw new Error(can() === "blocked" ? "Notifications are blocked for the Garden in this browser’s settings." : can() === "install" ? "On iPhone and iPad, add the Garden to your Home Screen first, then open it from there." : "This browser can’t show the Garden’s notifications.");
    const was = settings(), next = { ...was, ...choice };
    if (Notification.permission !== "granted" && (await Notification.requestPermission()) !== "granted") throw new Error("The Garden Bell needs your permission to ring. Nothing was turned on.");
    let reg, sub;
    try { reg = await worker(); sub = await subscription(reg); }
    catch { throw new Error("This browser wouldn’t start notifications here. In a private window they don’t work; in a regular window, try again in a moment."); }
    const body = { sub, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, dawn: next.dawn, dusk: next.dusk, hello: hello || !was.on };
    const rooms = [...(next.chat || []).map((r) => "chat~" + r), ...(next.dm ? ["dm"] : [])];
    const G = window.GardenProfile, p = G?.profile?.();
    if (next.kin && p) rooms.push("kin~" + (await kinCode(p.pub)));
    if (rooms.length) {
      if (!p) throw new Error("Chat and familiar bells need your place in the Garden. Make it first, then turn them on.");
      const id = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(sub.endpoint))).slice(0, 32);
      Object.assign(body, await G.sign(`garden-bell/v1|${id}`), { rooms, blocks: (p.blocked || []).slice(-12) });
    }
    await post("set", body);
    write({ ...read(), on: true, dawn: next.dawn, dusk: next.dusk, chat: next.chat || [], kin: !!next.kin && !!p, dm: !!next.dm && !!p });
    keepSkips().catch(() => {});
    return settings();
  }
  async function turnOff() {
    try {
      const reg = await navigator.serviceWorker.getRegistration(root), sub = await reg?.pushManager.getSubscription();
      if (sub) { await post("set", { sub: sub.toJSON(), off: true }).catch(() => {}); await sub.unsubscribe(); }
    } catch {}
    write({ ...read(), on: false });
    return settings();
  }
  /** Tells the Bell which of today's tending is kept, once each, so that bell stays quiet. Nothing else goes with it. */
  async function keepSkips() {
    const s = read();
    if (!s.on || !("serviceWorker" in navigator)) return;
    const today = dayKey(), done = s.skipped?.[today] || [];
    let entries = {};
    try { entries = JSON.parse(localStorage.getItem(DAILY))?.entries || {}; } catch {}
    const kept = ["dawn", "dusk"].filter((k) => entries[`${today}|${k}`]?.savedAt && !done.includes(k) && s[k] != null);
    if (!kept.length) return;
    const reg = await navigator.serviceWorker.getRegistration(root), sub = (await reg?.pushManager.getSubscription())?.toJSON();
    if (!sub) return;
    for (const kind of kept) await post("skip", { endpoint: sub.endpoint, auth: sub.keys.auth, kind, day: today });
    write({ ...read(), skipped: { [today]: [...done, ...kept] } });
  }
  /** What the service worker may use in a bell's words: the familiar's name. */
  async function remember({ familiar = "" } = {}) {
    try { await (await caches.open("garden-bell")).put("/bell/me", new Response(JSON.stringify({ familiar: String(familiar).slice(0, 38) }), { headers: { "content-type": "application/json" } })); } catch {}
  }
  /** The last bells that reached this browser (who wrote, and where), newest last. */
  async function log() {
    try { const r = await (await caches.open("garden-bell")).match("/bell/log"); return r ? await r.json() : []; } catch { return []; }
  }

  // ---- keeping the Garden on the Home Screen (an installed Garden is also what iPhone needs for the Bell) -------------------
  let deferred = null;
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; dispatchEvent(new CustomEvent("garden-install")); });
  addEventListener("appinstalled", () => { deferred = null; dispatchEvent(new CustomEvent("garden-install")); });
  const ua = navigator.userAgent, android = /Android/i.test(ua);
  /** 'installed' | 'prompt' (a button can install it) | 'ios' | 'ios-other' (not Safari, older iOS) | 'android' | 'desktop' */
  function installState() {
    if (standalone) return "installed";
    if (deferred) return "prompt";
    if (ios) { const v = +(/OS (\d+)_(\d+)/.exec(ua)?.slice(1, 3).join(".") || 0); return /CriOS|FxiOS|EdgiOS/.test(ua) && v < 16.4 ? "ios-other" : "ios"; }
    return android ? "android" : "desktop";
  }
  async function install() {
    if (!deferred) return false;
    const e = deferred; deferred = null;
    e.prompt();
    const { outcome } = await e.userChoice.catch(() => ({ outcome: "dismissed" }));
    dispatchEvent(new CustomEvent("garden-install"));
    return outcome === "accepted";
  }

  window.GardenBell = { can, settings, turnOn, turnOff, keepSkips, remember, log, standalone, ios, installState, install };
  const later = () => keepSkips().catch(() => {});
  addEventListener("garden-tending", () => setTimeout(later, 300));
  if (read().on) setTimeout(later, 1500);
})();
