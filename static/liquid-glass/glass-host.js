/**
 * Vanilla DOM adapter for bilalgursen/liquid-glass (engine.js + dom-snapshot.js).
 * Mounts real WebGL2 optical refraction GlassLayer and sliding GlassLens
 * surfaces directly onto PlayPass DOM elements without requiring React.
 */

import { drawAround, drawDom } from "./dom-snapshot.js";
import {
  DESIGN_HEIGHT,
  PULL,
  SPRINGS,
  clamp,
  cohesionSoftness,
  getGlassEngine,
  lerp,
  mixRgb,
  rgbCss,
  stepSpring,
  surfaceColorOf,
} from "./engine.js";

const PRESS_SCALE = 1.08;
const HOVER_SCALE = 1.04;
const HOVER_GROW = 0.08;
const MAX_GROW_PX = 6;
const PULSE = 0.16;
const PULSE_KICK = { x: 24, y: 20 };
const SETTLE = { after: 120, apart: 50 };
const GROW = 24;
const GROW_WIDE = 128;

const OPTION_UNITS = 80;
const OPTICS = (OPTION_UNITS * 1.35) / 120;
const TRAVEL_W = 0.12;
const TRAVEL_H = 0.35;
const HOLD = 100;
const GRACE = 80;

let settleFrom = 0;
let movedAt = 0;

function whenSettled(hold, take) {
  const settle = () => {
    const wait = Math.max(settleFrom, movedAt + SETTLE.after) - performance.now();
    if (wait > 0) return hold(window.setTimeout(settle, wait));
    settleFrom = performance.now() + SETTLE.apart;
    hold(0);
    take();
  };
  hold(window.setTimeout(settle, SETTLE.after));
}

const mountedHosts = new WeakMap();
const activeHostHandles = new Set();
const mountedLenses = new WeakMap();
const activeLensHandles = new Set();
let themeObserverStarted = false;

let themeSyncTimer = 0;

function ensureThemeObserver() {
  if (themeObserverStarted || !document.documentElement) return;
  themeObserverStarted = true;
  const syncAll = () => {
    for (const h of activeHostHandles) h.onThemeChange();
    for (const l of activeLensHandles) l.sync(false);
  };
  const obs = new MutationObserver(() => {
    syncAll();
    clearTimeout(themeSyncTimer);
    themeSyncTimer = window.setTimeout(() => {
      syncAll();
      window.setTimeout(syncAll, 180);
    }, 120);
  });
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
}

/**
 * Mounts a WebGL2 GlassLayer (clear or tinted) on a host element.
 */
export function mountGlassHost(host, opts = {}) {
  if (!host || mountedHosts.has(host)) return mountedHosts.get(host) || null;
  const engine = getGlassEngine();
  if (!engine) return null;

  const material = opts.material || "clear";
  const clear = material === "clear";
  const tint = opts.tint ?? (clear ? 0.56 : 0.6);
  const blur = opts.blur ?? 0;
  const swell = opts.swell ?? true;
  const pull = opts.pull ?? true;
  const live = opts.live ?? false;
  const roomX = opts.slack?.x ?? opts.slack ?? 0;
  const roomY = opts.slack?.y ?? opts.slack ?? 0;
  const fixedWidth = Boolean(opts.fixedWidth);
  const optics = opts.optics;

  host.setAttribute("data-glass-host", "");

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.setAttribute("data-glass-canvas", "");
  canvas.style.cssText =
    "position:absolute;z-index:-1;max-width:none;pointer-events:none;width:0;height:0;";
  host.insertBefore(canvas, host.firstChild);

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.remove();
    return null;
  }

  let w = 0;
  let h = 0;
  let corner = null;
  let corners = null;
  let surface = [1, 1, 1];
  let color = [[1, 1, 1], [1, 1, 1]];
  let border = null;
  let borderAlpha = 1;
  let outline = null;
  let darkGlass = false;
  let colorT = 1;
  let unpaintable = false;
  let sampled = false;
  let pressed = false;
  let hovered = false;
  let ready = false;
  let settle = 0;
  let unstretched = "";
  let unstretchedAt = "";

  const page = {
    canvas: document.createElement("canvas"),
    ctx: null,
    key: "",
    at: 0,
    stale: true,
    fill: "",
    size: "",
    lx: 0,
    ly: 0,
    sx: 0,
    sy: 0,
    pinned: [],
    painted: [],
    pins: [],
    rigid: false,
    ex: 0,
    ey: 0,
    a: 1,
    d: 1,
    e: 0,
    f: 0,
    box: { left: 0, top: 0, right: 0, bottom: 0 },
    read: "",
    scrolled: false,
    timer: 0,
    near: undefined,
  };

  const press = { x: 0, v: 0 };
  const growX = { x: 0, v: 0 };
  const growY = { x: 0, v: 0 };
  const scale = { x: 1, v: 0 };
  const maxScale = () => 1 + (2 * MAX_GROW_PX) / Math.max(w, 1);

  const view = {
    canvas,
    ctx,
    dirty: true,
    visible: false,
    button: swell,
    pull: pull && swell,
    grow: 1,
    step: (dt, still) => {
      if (still) {
        press.x = growX.x = growY.x = press.v = growX.v = growY.v = 0;
        settle = 0;
        scale.x = 1;
        view.grow = 1;
        if (colorT !== 1) view.dirty = true;
        colorT = 1;
        return false;
      }
      const greeting = settle > 0;
      settle = Math.max(0, settle - dt);
      const hov = hovered || greeting ? 1 : 0;
      const down = pressed || (swell && view.held === true) || greeting;
      const target = down ? Math.min(PRESS_SCALE, maxScale()) : hov ? Math.min(HOVER_SCALE, maxScale()) : 1;
      const a = stepSpring(press, down ? 1 : 0, SPRINGS.press, dt);
      const b = stepSpring(growX, hov, SPRINGS.hoverX, dt);
      const c = stepSpring(growY, hov, SPRINGS.hoverY, dt);
      const d = stepSpring(scale, target, SPRINGS.press, dt);
      view.grow = scale.x;
      const fading = 1 - colorT > 0.004;
      colorT = fading ? colorT + (1 - colorT) * Math.min(1, dt * 14) : 1;
      return a || b || c || d || greeting || fading || (clear && live && view.visible);
    },
    lens: (refresh) => {
    if (refresh) {
        if (!canvas.isConnected && host.isConnected) {
          host.insertBefore(canvas, host.firstChild);
        }
        w = host.offsetWidth;
        h = host.offsetHeight;
        const style = getComputedStyle(host);
        const pxOf = (rounding) =>
          rounding.endsWith("%") ? (Math.min(w, h) * parseFloat(rounding)) / 100 : parseFloat(rounding) || 0;
        const px = pxOf(style.borderTopLeftRadius);
        corner = px >= Math.min(w, h) / 2 - 0.5 ? null : px;
        const four = [
          px,
          pxOf(style.borderTopRightRadius),
          pxOf(style.borderBottomRightRadius),
          pxOf(style.borderBottomLeftRadius),
        ];
        corners = corner !== null && four.some((r) => Math.abs(r - px) > 0.01) ? four : null;

        const s = engine.resolveColor(surfaceColorOf(host.parentElement));
        surface = [s[0], s[1], s[2]];
        if (clear) {
          const luminance = 0.2126 * surface[0] + 0.7152 * surface[1] + 0.0722 * surface[2];
          const custom =
            optics?.tintColor ||
            getComputedStyle(host).getPropertyValue("--glass-tint").trim() ||
            (luminance > 0.5 ? "" : (optics?.dark?.tintColor ?? ""));
          const t = custom ? engine.resolveColor(custom) : null;
          const tc = t ? [t[0], t[1], t[2]] : luminance > 0.5 ? [1, 1, 1] : [0, 0, 0];
          const tone = 0.2126 * tc[0] + 0.7152 * tc[1] + 0.0722 * tc[2] > 0.5 ? "light" : "dark";
          if (host.dataset.glassTone !== tone) host.dataset.glassTone = tone;
          darkGlass = tone === "dark";
          color = [tc, tc];
          const line = darkGlass ? { ...optics, ...optics?.dark } : optics;
          const bc = line?.borderColor && (line.borderAlpha ?? 0) > 0 ? engine.resolveColor(line.borderColor) : null;
          border = bc ? [[bc[0], bc[1], bc[2]], [bc[0], bc[1], bc[2]]] : null;
          borderAlpha = bc ? clamp((line?.borderAlpha ?? 0) * bc[3]) : 1;
          const oc = (line?.outlineAlpha ?? 0) > 0 ? engine.resolveColor(line?.outlineColor || "#000000") : null;
          outline = oc ? { color: [oc[0], oc[1], oc[2]], alpha: clamp((line?.outlineAlpha ?? 0) * oc[3]) } : null;
          colorT = 1;
          sampled = true;
        } else {
          const had = "glassReady" in host.dataset;
          const transition = host.style.transition;
          host.style.transition = "none";
          if (had) delete host.dataset.glassReady;
          const st = getComputedStyle(host);
          const fill = engine.resolveColor(st.backgroundColor);
          const bw = st.borderTopStyle === "solid" ? parseFloat(st.borderTopWidth) || 0 : 0;
          const bc = engine.resolveColor(st.borderTopColor);
          const cannot = st.backgroundImage !== "none" || (st.borderTopStyle !== "solid" && st.borderTopStyle !== "none");
          if (had) {
            host.dataset.glassReady = "";
            void getComputedStyle(host).backgroundColor;
          }
          host.style.transition = transition;
          const next = mixRgb(surface, [fill[0], fill[1], fill[2]], fill[3]);
          const nextBorder = bw > 0 && bc[3] > 0.02 ? mixRgb(next, [bc[0], bc[1], bc[2]], bc[3]) : null;
          unpaintable = cannot || (fill[3] < 0.02 && !nextBorder);
          const now = sampled ? mixRgb(color[0], color[1], colorT) : next;
          const nowBorder = sampled && border ? mixRgb(border[0], border[1], colorT) : (nextBorder ?? next);
          const changed = sampled && (now.some((v, i) => Math.abs(v - next[i]) > 0.004) || !!border !== !!nextBorder);
          color = [now, next];
          border = nextBorder ? [nowBorder, nextBorder] : null;
          colorT = changed ? 0 : 1;
          sampled = true;
          if (changed) engine.wake();
        }
      }

      if (w < 2 || h < 2) return null;
      if (unpaintable) {
        if (ready) {
          ready = false;
          delete host.dataset.glassReady;
        }
        return null;
      }

      const p = clamp(press.x, -0.12, 1.15);
      const s = Math.max(0.5, scale.x);
      const k = lerp(1, Math.min(PRESS_SCALE, maxScale()), p) / s;
      const grow = (h * HOVER_GROW) / s;
      const sh = Math.max(1, h);
      const hy = (h / 2) * k + grow * growY.x;
      const reach = (w / 2) * k + grow * growX.x;
      const px = view.pulled?.sx ?? 1;
      const py = view.pulled?.sy ?? 1;
      const most = px === 1 && py === 1 ? 0 : Math.max(w, h) <= PULL.smallUntil ? PULL.smallStretchMax : PULL.stretchMax;
      const melt = swell ? Math.ceil(cohesionSoftness(h) / 4) + 3 : 0;
      const tuned = optics;
      const cast = (tuned?.shadow ?? 1) > 0;
      const softly = (swell ? 34 : 34 * 0.6) * Math.max(0.05, tuned?.shadowSoftness ?? 1) * 1.5;
      const below = ((swell ? 22 : 22 * 0.5) * Math.max(0, tuned?.shadowOffset ?? 1) * 1.6 + softly) / DESIGN_HEIGHT;
      const beside = cast && (tuned?.shadowSoftness ?? 1) > 1 ? Math.ceil((sh * softly) / DESIGN_HEIGHT) + 8 : 0;
      const bevelWidth =
        tuned?.bendMode !== "bezel"
          ? 0
          : tuned.bendDepth === undefined
          ? Math.min(0.3 * Math.min(w, h), 36)
          : (clamp(tuned.bendDepth) * Math.min(w, h)) / 2;
      const bezel =
        bevelWidth > 0
          ? {
              depth: bevelWidth,
              bend: (tuned?.refraction ?? 2) * 0.5 * bevelWidth,
              zoom: tuned?.zoom,
              split: 0.2 * Math.max(0, tuned?.dispersion ?? 0.6),
              shine: tuned?.rimShine,
            }
          : undefined;
      const outward = bezel && bezel.bend < 0 ? Math.ceil(-bezel.bend) + 2 : 0;
      const besideFor = (stretch) => Math.max(8, Math.ceil(reach * (1 + stretch) - w / 2 + 2), melt, beside, outward);
      const aboveFor = (stretch) => Math.max(10, Math.ceil(hy * (1 + stretch) - h / 2 + 2), melt, Math.ceil(beside / 3), outward);
      const padX = besideFor(most);
      const above = aboveFor(most);
      const padBottom = Math.max(!cast ? above : Math.round(sh * Math.max(0.8, below + 0.08) + 4) + (beside ? 8 : 0), outward);
      const padTop = above + (roomX > 0 || roomY > 0 ? (GROW - ((Math.ceil(h) + above + padBottom) % GROW)) % GROW : 0);
      const pullRoom = most ? { x: padX - besideFor(0), top: above - aboveFor(0) } : undefined;
      const spare = roomX > 0 && !fixedWidth ? (GROW_WIDE - ((Math.ceil(w) + 2 * padX) % GROW_WIDE)) % GROW_WIDE : 0;
      const origin = `${padX + w / 2}px ${padTop + h / 2}px`;
      const undo = px === 1 && py === 1 ? "" : `${(1 / px).toFixed(6)} ${(1 / py).toFixed(6)}`;
      if (undo !== unstretched || (undo && origin !== unstretchedAt)) {
        canvas.style.transformOrigin = unstretchedAt = origin;
        canvas.style.scale = unstretched = undo;
      }

      const rect = host.getBoundingClientRect();
      const pc = clamp(press.x);
      const unit = sh / DESIGN_HEIGHT;
      const bevel = lerp(DESIGN_HEIGHT * 0.42, 62, pc);
      const radius = corner === null ? 999 : corner * (hy / (h / 2));
      const each = corners ? corners.map((r) => r * (hy / (h / 2))) : undefined;
      const strength = Math.max(clamp(tuned?.light ?? 1, 0, 3), 1e-4);

      return {
        left: -padX - host.clientLeft,
        top: -padTop - host.clientTop,
        width: w + 2 * padX + spare,
        height: h + padTop + padBottom,
        room: pullRoom,
        unit,
        cx: padX + w / 2,
        cy: padTop + h / 2,
        hx: ((w / 2) * k + grow * growX.x) * px,
        hy: hy * py,
        radius,
        corners: each,
        bodyX: 0,
        bevel: (corner === null ? bevel : Math.min(bevel, (radius / unit) * 1.2)) * Math.max(0.05, tuned?.bevel ?? 1),
        band: corner === null ? undefined : bevel * 0.35 * Math.max(0.05, tuned?.bendDepth ?? 1),
        shadow: (0.12 * lerp(0.55, 1, pc) * Math.max(0, tuned?.shadow ?? 1)) / strength,
        shadowSoftness: 34 * lerp(0.6, 1, pc) * Math.max(0.05, tuned?.shadowSoftness ?? 1),
        shadowOffset: 22 * lerp(0.5, 1, pc) * Math.max(0, tuned?.shadowOffset ?? 1),
        shadowFlush: tuned?.shadowFlush,
        strength,
        tune: tuned && {
          rim: tuned.rim,
          rimWidth: tuned.rimWidth,
          fresnel: tuned.fresnel,
          inner: tuned.inner,
          reflection: tuned.reflection,
          caustic: tuned.caustic,
          mirror: tuned.mirror,
          bendCurve: tuned.bendCurve,
          bendDepth: tuned.bendDepth,
          saturation: tuned.saturation,
          frostEdge: tuned.frostEdge,
        },
        color: mixRgb(color[0], color[1], colorT),
        border: border ? mixRgb(border[0], border[1], colorT) : undefined,
        borderAlpha: clear ? borderAlpha : undefined,
        borderWidth: clear ? tuned?.borderWidth : undefined,
        outline: clear && outline ? { ...outline, width: Math.max(0, tuned?.outlineWidth ?? 1) } : undefined,
        surface,
        edgeClear: 0.2,
        cursorLight: tuned?.cursorLight ?? true,
        pointerLight: true,
        reflection: !clear
          ? undefined
          : {
              height: sh,
              live,
              paint: (around, reachPx) => {
                const r = host.getBoundingClientRect();
                const box = {
                  left: r.left + (r.width - w) / 2 - padX,
                  top: r.top + (r.height - h) / 2 - padTop,
                  width: w + 2 * padX + spare,
                  height: h + padTop + padBottom,
                };
                drawAround(around, document.body, box, reachPx, {
                  skip: (el) => el === host || el.hasAttribute("data-glass-skip"),
                  onStale: dirty,
                });
              },
            },
        refraction: clear
          ? {
              paint: (back) => {
                back.translate(padX, padTop);
                const fill = rgbCss(surface);
                const recoloured = fill !== page.fill;
                page.fill = fill;
                back.fillStyle = fill;
                back.fillRect(-padX, -padTop, w + 2 * padX + spare, h + padTop + padBottom);
                const root = document.body;
                const r = host.getBoundingClientRect();
                const lx = r.left + (r.width - w) / 2;
                const ly = r.top + (r.height - h) / 2;
                const targetCanvas = back.canvas;
                const key = `${targetCanvas.width}:${targetCanvas.height}:${Math.round(lx * 2)}:${Math.round(ly * 2)}:${Math.round(scrollX)}:${Math.round(scrollY)}`;
                const now = performance.now();
                if (!page.ctx) page.ctx = page.canvas.getContext("2d");
                const region = { left: lx - padX, top: ly - padTop, right: lx + w + padX, bottom: ly + h + padBottom };
                const dx = lx - page.lx + scrollX - page.sx;
                const dy = ly - page.ly + scrollY - page.sy;
                const touching = page.pinned.filter((el) => {
                  const b = el.getBoundingClientRect();
                  return b.width > 0 && b.height > 0 && b.right > region.left && b.left < region.right && b.bottom > region.top && b.top < region.bottom;
                });
                const still =
                  scrollX === page.sx && scrollY === page.sy
                    ? touching.every((el) => page.painted.includes(el))
                    : page.rigid &&
                      !touching.length &&
                      !page.pins.some((b) => b.right > dx - padX && b.left < dx + w + padX && b.bottom > dy - padTop && b.top < dy + h + padBottom);
                const rides = !live && still && page.size === `${targetCanvas.width}:${targetCanvas.height}` && Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05;
                const at = back.getTransform();
                const moved = key !== page.key;
                const holds =
                  !live &&
                  page.ex + page.ey > 0 &&
                  still &&
                  at.a === page.a &&
                  at.d === page.d &&
                  dx - padX > page.box.left - 0.05 &&
                  dy - padTop > page.box.top - 0.05 &&
                  dx + w + padX < page.box.right + 0.05 &&
                  dy + h + padBottom < page.box.bottom + 0.05;
                const byScroll = page.scrolled;
                page.scrolled = false;
                if (page.near !== view.near) {
                  page.near = view.near;
                  page.stale = true;
                }
                const aged = now - page.at > (live ? 12 : 120);
                const carried = rides && byScroll;
                const again = !!page.ctx && (page.stale || (holds ? recoloured : (moved && !rides) || (aged && !carried)));
                clearTimeout(page.timer);
                page.timer = 0;
                if (page.ctx && again) {
                  page.stale = false;
                  page.key = key;
                  page.at = now;
                  page.size = `${targetCanvas.width}:${targetCanvas.height}`;
                  page.lx = lx;
                  page.ly = ly;
                  page.sx = scrollX;
                  page.sy = scrollY;
                  const rx = live ? 0 : roomX;
                  const ry = live ? 0 : roomY;
                  const ex = Math.round(rx * at.a);
                  const ey = Math.round(ry * at.d);
                  page.ex = ex;
                  page.ey = ey;
                  page.a = at.a;
                  page.d = at.d;
                  page.e = at.e;
                  page.f = at.f;
                  page.box = { left: -padX - rx, top: -padTop - ry, right: w + padX + rx, bottom: h + padBottom + ry };
                  const reachRegion = { left: region.left - rx, top: region.top - ry, right: region.right + rx, bottom: region.bottom + ry };
                  if (page.canvas.width !== targetCanvas.width + 2 * ex || page.canvas.height !== targetCanvas.height + 2 * ey) {
                    page.canvas.width = targetCanvas.width + 2 * ex;
                    page.canvas.height = targetCanvas.height + 2 * ey;
                  }
                  const pc2 = page.ctx;
                  pc2.setTransform(1, 0, 0, 1, 0, 0);
                  pc2.clearRect(0, 0, page.canvas.width, page.canvas.height);
                  pc2.setTransform(at.a, at.b, at.c, at.d, at.e + ex, at.f + ey);
                  const found = { pinned: [], touched: false, loose: false };
                  drawDom(pc2, root, {
                    origin: { left: lx, top: ly },
                    region: reachRegion,
                    pinnedIn: region,
                    skip: (el) => el === host || el.hasAttribute("data-glass-skip") || !!view.near?.includes(el),
                    onStale: () => {
                      page.stale = true;
                      view.dirty = true;
                      engine.wake();
                    },
                    found,
                  });
                  page.pinned = found.pinned;
                  page.rigid = !found.loose;
                  page.painted = [];
                  page.pins = [];
                  for (const el of found.touched ? found.pinned : []) {
                    const b = el.getBoundingClientRect();
                    if (!(b.width > 0 && b.height > 0 && b.right > region.left && b.left < region.right && b.bottom > region.top && b.top < region.bottom)) continue;
                    page.painted.push(el);
                    page.pins.push({ left: b.left - lx, top: b.top - ly, right: b.right - lx, bottom: b.bottom - ly });
                  }
                }
                back.save();
                back.setTransform(1, 0, 0, 1, 0, 0);
                const kept = holds && !again;
                const ox = kept ? -Math.round(page.ex + page.a * dx + page.e - at.e) : -page.ex;
                const oy = kept ? -Math.round(page.ey + page.d * dy + page.f - at.f) : -page.ey;
                back.drawImage(page.canvas, ox, oy);
                back.restore();
                if (kept ? !rides || (!byScroll && now - page.at > SETTLE.after) : carried && aged && !again) {
                  whenSettled(
                    (timer) => (page.timer = timer),
                    () => {
                      page.stale = true;
                      view.repaint = true;
                      engine.wake();
                    }
                  );
                }
                const readKey = `${targetCanvas.width}:${targetCanvas.height}:${ox}:${oy}`;
                const shifted = readKey !== page.read;
                page.read = readKey;
                if (kept && shifted) movedAt = now;
                return again || recoloured || shifted;
              },
              refract: lerp(44, 37, pc) * Math.max(0, tuned?.refraction ?? 1),
              magnify: Math.max(0, tuned?.magnify ?? 0),
              dispersion: Math.max(0, tuned?.dispersion ?? 0.12),
              blurCenter: Math.max(0, tuned?.clearBlur ?? 0.35),
              blurEdge: Math.max(0, tuned?.clearBlurEdge ?? 2.2),
              frost: clamp(darkGlass ? (tuned?.dark?.tint ?? tint) : tint),
              blur,
              blurMix: tuned?.frostMix,
              radial: tuned?.bendMode === "radial" ? 0.065 * Math.max(0, tuned?.refraction ?? 1) : undefined,
              bezel,
            }
          : undefined,
        screenX: rect.left + rect.width / 2,
        screenY: rect.top + rect.height / 2,
        scale: rect.width / Math.max(w * px, 1e-3),
      };
    },
    drawn: () => {
      if (ready) return;
      ready = true;
      host.dataset.glassReady = "";
    },
    lost: () => {
      delete host.dataset.glassReady;
      view.grow = 1;
    },
  };

  const isDisabled = () => host.matches(":disabled, [aria-disabled='true']");
  const dirty = () => {
    page.stale = true;
    view.dirty = true;
    engine.wake();
  };

  const onDown = () => {
    if (!swell || isDisabled()) return;
    pressed = true;
    engine.wake();
  };
  const onUp = () => {
    pressed = false;
    engine.wake();
  };
  const onEnter = (e) => {
    if (!swell || e.pointerType !== "mouse" || isDisabled()) return;
    hovered = true;
    view.dirty = true;
    engine.wake();
  };
  const onLeave = () => {
    pressed = false;
    hovered = false;
    view.dirty = true;
    engine.wake();
  };

  host.addEventListener("pointerdown", onDown);
  host.addEventListener("pointerup", onUp);
  host.addEventListener("pointercancel", onUp);
  host.addEventListener("pointerenter", onEnter);
  host.addEventListener("pointerleave", onLeave);

  const io = new IntersectionObserver(([entry]) => {
    view.visible = entry.isIntersecting;
    view.dirty = true;
    engine.wake();
  });
  io.observe(host);

  const ro = new ResizeObserver(() => {
    page.stale = true;
    view.dirty = true;
    engine.wake();
  });
  ro.observe(host);

  const ensureCanvas = () => {
    if (!canvas.isConnected && host.isConnected) {
      host.insertBefore(canvas, host.firstChild);
      ready = false;
      delete host.dataset.glassReady;
      page.stale = true;
      view.dirty = true;
      engine.wake();
    }
  };

  const mo = new MutationObserver(() => {
    ensureCanvas();
    page.stale = true;
    view.dirty = true;
    engine.wake();
  });
  mo.observe(host, {
    childList: true,
    characterData: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["class", "disabled", "aria-pressed", "aria-checked", "aria-selected", "data-theme"],
  });

  const onScroll = (e) => {
    const box = e.target instanceof Element ? e.target : null;
    if (!box) page.scrolled = true;
    else if (box.contains(host)) page.stale = true;
    else {
      const a = box.getBoundingClientRect();
      const b = canvas.getBoundingClientRect();
      if (!(a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom)) return;
    }
    view.repaint = true;
    engine.wake();
  };
  if (clear) window.addEventListener("scroll", onScroll, { passive: true, capture: true });

  engine.add(view);
  ensureThemeObserver();

  const handle = {
    dirty,
    ensureCanvas,
    onThemeChange: () => {
      ensureCanvas();
      sampled = false;
      page.stale = true;
      view.dirty = true;
      engine.wake();
    },
    pulse: () => {
      if (!swell || isDisabled()) return;
      if (hovered) {
        growX.v += PULSE_KICK.x;
        growY.v += PULSE_KICK.y;
      }
      settle = PULSE;
      engine.light(view);
      dirty();
    },
    destroy: () => {
      activeHostHandles.delete(handle);
      engine.remove(view);
      clearTimeout(page.timer);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      io.disconnect();
      ro.disconnect();
      mo.disconnect();
      if (clear) window.removeEventListener("scroll", onScroll, { capture: true });
      host.removeEventListener("pointerdown", onDown);
      host.removeEventListener("pointerup", onUp);
      host.removeEventListener("pointercancel", onUp);
      host.removeEventListener("pointerenter", onEnter);
      host.removeEventListener("pointerleave", onLeave);
      delete host.dataset.glassReady;
      delete host.dataset.glassTone;
      canvas.remove();
      mountedHosts.delete(host);
    },
  };
  activeHostHandles.add(handle);
  mountedHosts.set(host, handle);
  return handle;
}

const svgCache = new WeakMap();

function drawSvg(ctx, el, color, x, y, w, h, redraw) {
  let byColor = svgCache.get(el);
  if (!byColor) svgCache.set(el, (byColor = new Map()));
  let img = byColor.get(color);
  if (!img) {
    const clone = el.cloneNode(true);
    clone.removeAttribute("class");
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", String(w));
    clone.setAttribute("height", String(h));
    clone.style.color = color;
    img = new Image();
    img.onload = redraw;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone))}`;
    byColor.set(color, img);
  }
  if (img.complete && img.naturalWidth) ctx.drawImage(img, x, y, w, h);
}

const visibleColor = (c) => !!c && c !== "transparent" && !/rgba\(.*,\s*0\)$/.test(c) && !/\/\s*0\)$/.test(c);

function paintOptions(back, front, root, selectedColor, through, redraw) {
  const o = root.getBoundingClientRect();
  let lang;
  try {
    lang = Intl.getCanonicalLocales(document.documentElement.lang)[0];
  } catch {}
  const walk = (el) => {
    if (el instanceof HTMLCanvasElement || el.hasAttribute("data-glass-highlight")) return;
    const st = getComputedStyle(el);
    if (st.display === "none" || st.visibility === "hidden") return;
    const r = el.getBoundingClientRect();
    const x = r.left - o.left;
    const y = r.top - o.top;
    if (el instanceof SVGSVGElement) {
      if (r.width < 1 || r.height < 1) return;
      drawSvg(back, el, through(st.color), x, y, r.width, r.height, redraw);
      drawSvg(front, el, selectedColor, x, y, r.width, r.height, redraw);
      return;
    }
    if (st.display !== "contents" && r.width > 1 && r.height > 1) {
      const radius = Math.min(parseFloat(st.borderTopLeftRadius) || 0, r.width / 2, r.height / 2);
      if (visibleColor(st.backgroundColor)) {
        back.beginPath();
        back.roundRect(x, y, r.width, r.height, radius);
        back.fillStyle = st.backgroundColor;
        back.fill();
      }
      const bw = parseFloat(st.borderTopWidth) || 0;
      if (bw > 0 && st.borderTopStyle !== "none" && visibleColor(st.borderTopColor)) {
        back.beginPath();
        back.roundRect(x + bw / 2, y + bw / 2, r.width - bw, r.height - bw, Math.max(0, radius - bw / 2));
        back.lineWidth = bw;
        back.strokeStyle = st.borderTopColor;
        back.stroke();
      }
    }
    for (const n of el.childNodes) {
      if (n instanceof Element) walk(n);
      else if (n.nodeType === Node.TEXT_NODE && n.textContent?.trim()) {
        const range = document.createRange();
        range.selectNodeContents(n);
        const m = range.getBoundingClientRect();
        if (m.width < 1) continue;
        const raw = n.textContent.trim();
        const text =
          st.textTransform === "uppercase"
            ? raw.toLocaleUpperCase(lang)
            : st.textTransform === "lowercase"
            ? raw.toLocaleLowerCase(lang)
            : raw;
        for (const [ctx, clr] of [
          [back, through(st.color)],
          [front, selectedColor],
        ]) {
          ctx.font = `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
          ctx.letterSpacing = st.letterSpacing === "normal" ? "0px" : st.letterSpacing;
          ctx.textAlign = "left";
          ctx.textBaseline = "alphabetic";
          const mt = ctx.measureText(text);
          ctx.fillStyle = clr;
          ctx.fillText(
            text,
            m.left - o.left,
            m.top - o.top + (m.height - mt.fontBoundingBoxAscent - mt.fontBoundingBoxDescent) / 2 + mt.fontBoundingBoxAscent
          );
        }
      }
    }
  };
  walk(root);
}

/**
 * Mounts a sliding WebGL2 GlassLens onto a segmented control (tabs / pill bar).
 */
export function mountGlassLens(root, optionSelector) {
  if (!root || mountedLenses.has(root)) return mountedLenses.get(root) || null;
  const engine = getGlassEngine();
  if (!engine) return null;

  root.setAttribute("data-glass-lens-root", "");
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.setAttribute("data-glass-lens-canvas", "");
  canvas.style.cssText =
    "position:absolute;z-index:30;max-width:none;pointer-events:none;width:0;height:0;";
  root.insertBefore(canvas, root.firstChild);

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.remove();
    return null;
  }

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let target = null;
  let active = false;
  let pressed = false;
  let finger = -1;
  let dragX = null;
  let apart = false;
  let leaving = false;
  let holdTimer = 0;
  let graceTimer = 0;
  let fade = null;
  let color = [0, 0, 0];
  let surface = [1, 1, 1];
  let selectedColor = "white";
  let track = [1, 1, 1];
  let wasTraveling = false;

  const luminance = (c) => {
    const [r, g, b] = c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const reads = (css) => {
    const c = engine.resolveColor(css);
    const a = luminance([0, 1, 2].map((i) => lerp(track[i], c[i], c[3])));
    const b = luminance(track);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  };
  const through = (own) => (reads(selectedColor) >= reads(own) ? selectedColor : own);

  const mx = { x: 0, v: 0 };
  const my = { x: 0, v: 0 };
  const mw = { x: 0, v: 0 };
  const mh = { x: 0, v: 0 };
  const mr = { x: 0, v: 0 };
  const press = { x: 0, v: 0 };
  const bud = { x: 1, v: 0 };

  const place = (b) => {
    mx.x = b.x;
    my.x = b.y;
    mw.x = b.w;
    mh.x = b.h;
    mr.x = b.r ?? Math.min(b.w, b.h) / 2;
    mx.v = my.v = mw.v = mh.v = mr.v = 0;
  };

  const syncHighlights = () => {
    root.querySelectorAll(optionSelector).forEach((btn) => {
      const isActive = btn.classList.contains("active");
      let hl = btn.querySelector("[data-glass-highlight]");
      if (isActive && !hl) {
        hl = document.createElement("span");
        hl.setAttribute("aria-hidden", "true");
        hl.setAttribute("data-glass-highlight", "");
        btn.insertBefore(hl, btn.firstChild);
      } else if (!isActive && hl) {
        hl.remove();
      }
    });
  };

  const options = () =>
    [...root.querySelectorAll(optionSelector)].map((el) => {
      const a = root.getBoundingClientRect();
      const b = el.getBoundingClientRect();
      return { el, x: b.left - a.left + b.width / 2, y: b.top - a.top + b.height / 2, w: b.width, h: b.height };
    });

  const nearest = (x, list = options()) => {
    let best = null;
    let d = Infinity;
    for (const o of list) {
      const dd = Math.abs(o.x - x);
      if (dd < d) {
        d = dd;
        best = o;
      }
    }
    return best;
  };

  const stop = () => {
    active = false;
    press.x = press.v = 0;
    apart = leaving = false;
    bud.x = 1;
    bud.v = 0;
    fade?.cancel();
    fade = null;
    if (target) place(target);
    delete root.dataset.glassMoving;
    delete root.dataset.glassTraveling;
    view.dirty = true;
    setTimeout(() => {
      const el = root.querySelector(`${optionSelector}.active`);
      if (!active && el) selectedColor = getComputedStyle(el).color;
    }, 380);
  };

  const start = () => {
    if (active || !target) return;
    place(target);
    active = true;
  };

  const view = {
    canvas,
    ctx,
    dirty: false,
    visible: false,
    step: (dt, still) => {
      if (!active || !target) return false;
      if (still) {
        stop();
        return false;
      }
      let goal = target;
      const dragging = dragX !== null;
      if (dragging) {
        const all = options();
        const near = nearest(dragX, all);
        if (near && all.length) {
          const xs = all.map((o) => o.x);
          goal = { x: clamp(dragX, Math.min(...xs), Math.max(...xs)), y: near.y, w: near.w, h: near.h, r: target.r };
        }
      } else if (apart) {
        goal = { x: mx.x, y: my.x, w: mw.x, h: mh.x, r: target.r };
      }
      const spring = dragging ? SPRINGS.drag : SPRINGS.slide;
      const a = stepSpring(mx, goal.x, spring, dt);
      const b = stepSpring(my, goal.y, spring, dt);
      const c = stepSpring(mw, goal.w, spring, dt);
      const d = stepSpring(mh, goal.h, spring, dt);
      const f = goal.r !== null && stepSpring(mr, goal.r, spring, dt);
      const traveling = !dragging && Math.hypot(mx.x - goal.x, my.x - goal.y) > target.w * 0.06;
      if (wasTraveling && !traveling && !pressed && !apart && !leaving) engine.light(view, { brief: true });
      wasTraveling = traveling;
      const open = pressed || traveling || apart;
      if (!open || leaving) delete root.dataset.glassTraveling;
      else if ("glassMoving" in root.dataset) root.dataset.glassTraveling = "";
      const e = stepSpring(press, open ? 1 : 0, SPRINGS.press, dt);
      const g = stepSpring(bud, leaving ? 0 : 1, SPRINGS.press, dt);
      if (leaving && bud.x < 0.02) {
        stop();
        return false;
      }
      const moving = a || b || c || d || e || f || g;
      if (!moving && !pressed && !apart && !engine.lit(view)) stop();
      return moving;
    },
    lens: () => {
      if (!active || !target) return null;
      const s = clamp(bud.x, 0, 1.15);
      if (s < 0.02) return null;
      const p = clamp(press.x, -0.12, 1.15);
      const pc = clamp(press.x);
      const frost = 1 - pc;
      const padX = 16;
      const tall = Math.max(target.h, mh.x);
      const padTop = Math.round(tall * 0.3 + 6);
      const padBottom = Math.round(tall * 1.1 + 8);
      const box = root.getBoundingClientRect();
      const unit = (mh.x / OPTION_UNITS) * s;
      const swell = 1 + TRAVEL_H * p;
      const hx = (mw.x / 2) * (1 + TRAVEL_W * p) * s;
      const hy = (mh.x / 2) * swell * s;
      const bevel = lerp(OPTION_UNITS * 0.42, 62 * OPTICS, pc);
      const pill = target.r === null;
      const radius = pill ? 999 : Math.min(mr.x * swell * s, hx, hy);
      return {
        left: -padX,
        top: -padTop,
        width: root.offsetWidth + 2 * padX,
        height: root.offsetHeight + padTop + padBottom,
        unit,
        cx: padX + mx.x,
        cy: padTop + my.x,
        hx,
        hy,
        radius,
        bodyX: 0,
        bevel: pill ? bevel : Math.min(bevel, (radius / unit) * 1.2),
        band: pill ? undefined : bevel * 0.35,
        shadow: 0.12 * lerp(0.55, 1, pc),
        shadowSoftness: 34 * OPTICS * lerp(0.6, 1, pc),
        shadowOffset: 22 * OPTICS * lerp(0.5, 1, pc),
        strength: pc,
        color,
        surface,
        edgeClear: 0,
        refraction: {
          paint: (back, front) => {
            back.translate(padX, padTop);
            front.translate(padX, padTop);
            paintOptions(back, front, root, selectedColor, through, () => {
              view.dirty = true;
              engine.wake();
            });
          },
          refract: lerp(6, 37, pc) * OPTICS * lerp(0.06, 1, pc),
          magnify: 0.12 * pc,
          dispersion: 0.12 * pc,
          blurCenter: lerp(0.35, 4, frost),
          blurEdge: lerp(2.2, 4, frost),
          frost,
        },
        cursorLight: true,
        pointerLight: true,
        reflection: {
          height: tall,
          paint: (around, reachPx) => {
            drawAround(around, document.body, { left: box.left - padX, top: box.top - padTop, width: root.offsetWidth + 2 * padX, height: root.offsetHeight + padTop + padBottom }, reachPx, {
              skip: (el) => el === canvas || el.hasAttribute("data-glass-skip"),
              onStale: () => {
                view.dirty = true;
                engine.wake();
              },
            });
          },
        },
        screenX: box.left + mx.x,
        screenY: box.top + my.x,
      };
    },
    drawn: () => {
      if (!active || "glassMoving" in root.dataset) return;
      root.dataset.glassMoving = "";
      root.dataset.glassTraveling = "";
    },
    lost: () => {
      clearTimeout(holdTimer);
      clearTimeout(graceTimer);
      pressed = false;
      finger = -1;
      dragX = null;
      stop();
    },
  };

  const measure = () => {
    syncHighlights();
    const el = root.querySelector(`${optionSelector}.active`);
    const hl = el?.querySelector("[data-glass-highlight]");
    if (!el || !hl) return null;
    const a = root.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    if (b.width < 2 || b.height < 2) return null;
    const c = engine.resolveColor(getComputedStyle(hl).backgroundColor);
    color = [c[0], c[1], c[2]];
    const s = engine.resolveColor(surfaceColorOf(root.parentElement));
    surface = [s[0], s[1], s[2]];
    const t = engine.resolveColor(getComputedStyle(root).backgroundColor);
    track = [lerp(s[0], t[0], t[3]), lerp(s[1], t[1], t[3]), lerp(s[2], t[2], t[3])];
    const st = getComputedStyle(el);
    if (!active) selectedColor = st.color;
    const v = st.borderTopLeftRadius;
    const r = v.endsWith("%") ? (Math.min(b.width, b.height) * parseFloat(v)) / 100 : parseFloat(v) || 0;
    return {
      x: b.left - a.left + b.width / 2,
      y: b.top - a.top + b.height / 2,
      w: b.width,
      h: b.height,
      r: r >= Math.min(b.width, b.height) / 2 - 0.5 ? null : r,
    };
  };

  const sync = (slide) => {
    const keepColor = selectedColor;
    const old = target;
    const next = measure();
    const same =
      !!next &&
      !!old &&
      Math.abs(next.x - old.x) < 0.5 &&
      Math.abs(next.y - old.y) < 0.5 &&
      Math.abs(next.w - old.w) < 0.5 &&
      Math.abs(next.h - old.h) < 0.5 &&
      next.r === old.r;
    if (same) return;
    if (apart) {
      apart = leaving = false;
      clearTimeout(graceTimer);
      fade?.cancel();
      fade = null;
    }
    if (!slide || !next || !old || !view.visible || reduced.matches) {
      target = next;
      if (active && !pressed) stop();
      return;
    }
    selectedColor = keepColor;
    start();
    target = next;
    engine.wake();
  };

  sync(false);

  let downX = 0;
  let moved = false;
  const localX = (e) => e.clientX - root.getBoundingClientRect().left;
  const appear = () => {
    holdTimer = 0;
    if (!pressed || active || !target || !view.visible) return;
    const all = options();
    const x = dragX ?? downX;
    const near = nearest(x, all);
    if (!near) return;
    const xs = all.map((o) => o.x);
    place({ x: clamp(x, Math.min(...xs), Math.max(...xs)), y: near.y, w: near.w, h: near.h, r: target.r });
    bud.x = bud.v = 0;
    press.x = 1;
    press.v = 0;
    apart = active = true;
    dragX = x;
    const hl = root.querySelector("[data-glass-highlight]");
    fade = hl?.animate([{ opacity: getComputedStyle(hl).opacity }, { opacity: 0 }], { duration: 140, easing: "ease-out", fill: "both" }) ?? null;
    engine.wake();
  };
  const leave = () => {
    graceTimer = 0;
    if (!apart || pressed) return;
    leaving = true;
    fade?.reverse();
    engine.wake();
  };
  const onMove = (e) => {
    if (e.pointerId !== finger) return;
    const x = localX(e);
    if (!moved && Math.abs(x - downX) < 4) return;
    moved = true;
    dragX = x;
    if (holdTimer) {
      clearTimeout(holdTimer);
      appear();
    }
    engine.wake();
  };
  const onUp = (e) => {
    if (e.pointerId !== finger) return;
    finger = -1;
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    clearTimeout(holdTimer);
    holdTimer = 0;
    pressed = false;
    if (moved && dragX !== null && e.type === "pointerup") {
      const near = nearest(dragX);
      if (near && !near.el.classList.contains("active")) near.el.click();
      else apart = false;
    }
    if (apart) {
      if (e.type === "pointercancel") leave();
      else graceTimer = window.setTimeout(leave, GRACE);
    }
    dragX = null;
    engine.wake();
  };
  const onDown = (e) => {
    if (e.button !== 0 || finger !== -1 || reduced.matches || !target || !view.visible) return;
    const option = e.target instanceof Element ? e.target.closest(optionSelector) : null;
    if (!option) return;
    clearTimeout(holdTimer);
    clearTimeout(graceTimer);
    if (leaving) stop();
    pressed = true;
    finger = e.pointerId;
    moved = false;
    downX = localX(e);
    const other = !active && !option.classList.contains("active");
    if (other) holdTimer = window.setTimeout(appear, HOLD);
    else start();
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    engine.wake();
  };

  root.addEventListener("pointerdown", onDown);
  const io = new IntersectionObserver(([entry]) => {
    view.visible = entry.isIntersecting;
  });
  io.observe(root);
  const ro = new ResizeObserver(() => {
    if (!active) sync(false);
  });
  ro.observe(root);
  const mo = new MutationObserver(() => sync(true));
  mo.observe(root, { subtree: true, attributes: true, attributeFilter: ["class"] });

  engine.add(view);
  const handle = { sync, destroy: () => { activeLensHandles.delete(handle); engine.remove(view); canvas.remove(); mountedLenses.delete(root); } };
  activeLensHandles.add(handle);
  mountedLenses.set(root, handle);
  return handle;
}

/**
 * Attaches real WebGL2 Liquid Glass selectively onto PlayPass focal controls
 * (per liquidglass.onemorethink.dev: "Panels are plain, glass is for the controls").
 */
export function refreshLiquidGlass() {
  if (!getGlassEngine()) return;

  // 1. Sliding optical magnifying GlassLens on segmented pill bars
  mountGlassLens(document.querySelector(".main-nav"), ".nav-btn");
  mountGlassLens(document.querySelector(".subtabs"), ".subtab");
  document.querySelectorAll(".segmented-group").forEach((seg) => mountGlassLens(seg, ".seg-btn"));

  // 2. Clear WebGL2 Liquid Glass capsules
  const pillOptics = {
    borderColor: "#000000",
    borderAlpha: 0.08,
    outlineColor: "#000000",
    outlineAlpha: 0.04,
    dark: { tintColor: "#141820", tint: 0.56, borderColor: "#ffffff", borderAlpha: 0.26, outlineColor: "#000000", outlineAlpha: 0.16 },
  };
  document.querySelectorAll(".topbar-controls .icon-btn, #btn-auth, .live-pill, .hero-qchip").forEach((el) => {
    const existing = mountedHosts.get(el);
    if (existing) existing.ensureCanvas();
    else mountGlassHost(el, { material: "clear", tint: 0.65, pull: true, swell: true, optics: pillOptics });
  });

  // Spotlight card overlay capsules over turf photography (always dark smoky glass over night photo)
  document.querySelectorAll(".hero-spotlight .spotlight-badge, .hero-spotlight .tag:not(.tag-emerald):not(.tag-coral), .hero-spotlight .rating-pill").forEach((el) => {
    const existing = mountedHosts.get(el);
    if (existing) existing.ensureCanvas();
    else mountGlassHost(el, { material: "clear", tint: 0.55, pull: false, swell: false, optics: { tintColor: "#141820", borderColor: "#ffffff", borderAlpha: 0.35 } });
  });

  // Mobile floating bottom navigation dock (frosted Apple GlassCard look)
  const mobNav = document.querySelector(".mobile-nav");
  if (mobNav) {
    const existing = mountedHosts.get(mobNav);
    if (existing) existing.ensureCanvas();
    else {
      mountGlassHost(mobNav, {
        material: "clear",
        tint: 0.78,
        blur: 3,
        swell: false,
        pull: false,
        live: true,
        optics: {
          bendMode: "radial",
          saturation: 1.5,
          refraction: 1,
          borderColor: "#000000",
          borderAlpha: 0.08,
          dark: { tintColor: "#1e222b", tint: 0.62, borderColor: "#ffffff", borderAlpha: 0.32 },
        },
      });
    }
  }

  // 3. Tinted Electric Green WebGL2 GlassButtons (hero CTA, spotlight CTA, modal sticky CTA)
  document.querySelectorAll("#btn-hero-search, .hero-spotlight .btn-primary, .modal-sticky-bar .btn-primary").forEach((el) => {
    const existing = mountedHosts.get(el);
    if (existing) existing.ensureCanvas();
    else mountGlassHost(el, { material: "tinted", swell: true, pull: true });
  });

  // Modal close circular clear lens
  const mClose = document.getElementById("modal-close");
  if (mClose) {
    const existing = mountedHosts.get(mClose);
    if (existing) existing.ensureCanvas();
    else mountGlassHost(mClose, { material: "clear", tint: 0.72, pull: true, swell: true, optics: pillOptics });
  }
}

window.refreshLiquidGlass = refreshLiquidGlass;
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => refreshLiquidGlass(), { once: true });
} else {
  refreshLiquidGlass();
}
