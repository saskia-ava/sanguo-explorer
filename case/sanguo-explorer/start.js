
"use strict";
(() => {
  const parts = window.sanguoBookParts || [];
  const hasAllParts = parts.length === document.querySelectorAll("[data-book-part]").length;
  if (!hasAllParts) {
    document.querySelector("main").textContent = "部分资源加载失败。请刷新页面重试。";
    return;
  }
  const {pages, assets} = JSON.parse(parts.join(""));
  delete window.sanguoBookParts;
  const origin = "https://sanguo.invalid";
  const container = document.querySelector("main");
  let current, frame;
  const pathOf = url => url.pathname + url.search + url.hash;
  function readRoute() {
    try {
      const url = new URL(location.hash.startsWith("#/") ? location.hash.slice(1) : "/index.html", origin);
      if (url.origin === origin) {
        const index = url.pathname.replace(/\/?$/, "/") + "index.html";
        if (Object.hasOwn(pages, index)) url.pathname = index;
        return url;
      }
    } catch {
      // Damaged shared links still have a way back to the book.
    }
    return new URL("/404.html", origin);
  }
  function portableLink(value) {
    const target = new URL(value, current);
    if (target.origin !== origin) return target.href;
    const local = new URL(location.href);
    local.hash = pathOf(target);
    return local.href;
  }
  function file(value) {
    const path = new URL(value, current).pathname;
    if (!Object.hasOwn(assets, path)) throw Error("缺少内嵌资源 " + path);
    return assets[path];
  }
  function writeRoute(value, method, state) {
    history[method](state, "", portableLink(value));
    current = readRoute();
    for (const anchor of frame.contentDocument.querySelectorAll("a[data-book-fragment]")) {
      anchor.setAttribute("href", portableLink(anchor.dataset.bookFragment));
    }
  }
  const address = {
    get href() { return current.href; },
    get protocol() { return current.protocol; },
    get search() { return current.search; },
    get hash() { return current.hash; },
    set hash(value) { const url = new URL(current); url.hash = value; this.assign(url); },
    assign(value) { location.assign(portableLink(value)); }
  };
  const virtualHistory = {
    get state() { return history.state; },
    replaceState(state, title, url = current.href) { writeRoute(url, "replaceState", state); },
    pushState(state, title, url) { writeRoute(url, "pushState", state); }
  };
  function setup(win) {
    // The page scripts create images, chapter scripts and links after initial load.
    function resolveProperty(type, key, resolve) {
      const proto = type.prototype, descriptor = Object.getOwnPropertyDescriptor(proto, key);
      Object.defineProperty(proto, key, {...descriptor, set(value) { descriptor.set.call(this, resolve.call(this, value)); }});
    }
    resolveProperty(win.HTMLImageElement, "src", file);
    resolveProperty(win.HTMLImageElement, "srcset", value => value.split(",").map(part => {
      const [name, ...size] = part.trim().split(/\s+/);
      return [file(name), ...size].join(" ");
    }).join(", "));
    resolveProperty(win.HTMLScriptElement, "src", file);
    resolveProperty(win.HTMLAnchorElement, "href", function(value) {
      if (String(value).startsWith("#")) this.dataset.bookFragment = String(value);
      else delete this.dataset.bookFragment;
      return portableLink(value);
    });
    win.addEventListener("click", event => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      const anchor = event.target.closest?.("a[data-book-fragment]");
      if (anchor && current.hash === anchor.dataset.bookFragment) {
        event.preventDefault();
        jump();
      }
    });
    win.addEventListener("load", () => {
      if (win !== frame.contentWindow) return;
      document.title = win.document.title || "三国演义探索站";
      jump();
    });
  }
  function jump() {
    if (!current.hash) return;
    const target = frame.contentDocument?.getElementById(current.hash.slice(1));
    target?.scrollIntoView({block:"start"});
  }
  function render() {
    const next = readRoute();
    if (current && next.pathname === current.pathname && next.search === current.search) {
      current = next;
      frame.contentWindow.dispatchEvent(new frame.contentWindow.Event("hashchange"));
      jump();
      return;
    }
    current = next;
    const markup = pages[next.pathname] ?? pages["/404.html"];
    frame = document.createElement("iframe");
    frame.title = "三国演义探索站";
    frame.srcdoc = markup.replace(/@@FILE\[([^\]]+)\]@@/g, (_, key) => file(key))
      .replace(/@@LINK\[([^\]]*)\]@@/g, (_, value) =>
        portableLink(value.replaceAll("&amp;", "&")).replaceAll("&", "&amp;").replaceAll('"', "&quot;"));
    container.replaceChildren(frame);
  }
  window.offlineBook = {setup, address, history: virtualHistory};
  window.addEventListener("hashchange", render);
  render();
})();
