/* ============================================================
   MERCATINO DEL TORNIO — logica condivisa
   ============================================================ */
const SHOP_NAME = window.SHOP_CONFIG?.name || "Mercatino del Tornio";
const CFG = window.SHOP_CONFIG || {};

/* ---------- Caricamento catalogo (API con fallback su products.js) ---------- */
window.__initCatalog = (() => {
  let p = null;
  return function () {
    if (!p) {
      p = (async () => {
        try {
          const res = await fetch(window.API_BASE + "/api/catalog");
          if (res.ok) {
            const c = await res.json();
            if (c && c.products && c.products.length) window.CATALOG = c;
          }
        } catch (e) { /* offline/statico: usa products.js */ }
        return window.CATALOG;
      })();
    }
    return p;
  };
})();

/* ---------- Header ---------- */
function renderHeader(active) {
  const el = document.getElementById("header");
  if (!el) return;
  el.innerHTML = `
    <div class="container header__top">
      <a class="logo" href="index.html">
        <span class="logo__badge">🛠️</span>
        <span>${SHOP_NAME}</span>
      </a>
      <nav class="nav">
        <a href="index.html" class="${active === "home" ? "active" : ""}">Home</a>
        <a href="prodotti.html" class="${active === "prodotti" ? "active" : ""}">Prodotti</a>
        <a href="index.html#contatti" class="${active === "contatti" ? "active" : ""}">Contatti</a>
      </nav>
      <div class="header__actions">
        ${CFG.phone ? `<a class="header__phone" href="tel:${esc(CFG.phoneLink)}">📞 <span>${esc(CFG.phone)}</span></a>` : ""}
        ${CFG.whatsappLink ? `<a class="header__wa" href="${esc(whatsappTextLink("Salve, ti scrivo dal sito " + SHOP_NAME))}" target="_blank" rel="noopener"><span>💬</span> <span class="header__wa__label">WhatsApp</span></a>` : ""}
      </div>
    </div>`;
}

/* ---------- Helper ---------- */
function fmtPrice(p) {
  if (p == null) return null;
  return p.toLocaleString("it-IT", { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + " €";
}
function productById(id) {
  return (window.CATALOG?.products || []).find((p) => p.id === id);
}
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function imgTag(src, alt) {
  const fallback = "data:image/svg+xml;utf8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect fill="#eef1f5" width="400" height="300"/><text x="50%" y="50%" font-size="18" fill="#9aa5b3" text-anchor="middle" font-family="sans-serif">Foto</text></svg>'
  );
  return `<img src="${src}" alt="${esc(alt)}" loading="lazy" onerror="this.onerror=null;this.src='${fallback}'">`;
}

/* ---------- Link contatti (WhatsApp / telefono) ---------- */
/* Link WhatsApp con messaggio già scritto */
function whatsappTextLink(text) {
  const num = (window.SHOP_CONFIG || {}).whatsapp;
  if (!num) return "";
  return "https://wa.me/" + num + "?text=" + encodeURIComponent(text);
}

/* Link WhatsApp per chiedere informazioni su un singolo articolo.
   Il messaggio contiene il CODICE del prodotto (es. MT-0123) cosí il negozio
   sa subito quale articolo interessa al cliente. */
function productWaLink(p) {
  const righe = [
    "Chiedo maggiori informazioni sul prodotto selezionato.",
    "Codice: " + (p.code || p.id),
    "Articolo: " + (p.title || p.id),
    p.subcategory ? "Gruppo: " + groupLabel(p.subcategory) : "",
    p.price != null ? "Prezzo indicato: " + fmtPrice(p.price) : "Prezzo: su richiesta",
    location.protocol !== "file:" ? location.origin + "/prodotto.html?id=" + p.id : "",
  ].filter(Boolean);
  return whatsappTextLink(righe.join("\n"));
}

/* Nome del gruppo/sottocategoria senza il prezzo (es. "200 bera 220€" -> "200 bera") */
function groupLabel(s) {
  return String(s || "")
    .replace(/€\s*\d+(?:[.,]\d{1,2})?/g, "")
    .replace(/\d+(?:[.,]\d{1,2})?\s*€/g, "")
    .replace(/\b\d+\s*euro\b/gi, "")
    .replace(/\b\d{1,5}\s*e\s*$/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/* Link telefonico (tel:) */
function phoneLink() {
  const c = window.SHOP_CONFIG || {};
  return c.phone ? "tel:" + c.phoneLink : "";
}

/* ---------- Card prodotto ---------- */
const WA_ICON =
  '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16.04 3C9.4 3 4 8.4 4 15.04c0 2.12.55 4.19 1.6 6.02L4 29l8.12-1.56a12 12 0 0 0 3.92.65h.01C22.68 28.09 28 22.69 28 16.04 28 8.4 22.68 3 16.04 3zm0 22.13h-.01a10 10 0 0 1-4.1-.88l-.29-.13-4.82.93.96-4.7-.19-.3a9.94 9.94 0 0 1-1.52-5.31c0-5.52 4.5-10.01 10.02-10.01 2.67 0 5.18 1.04 7.07 2.93a9.93 9.93 0 0 1 2.93 7.08c0 5.53-4.5 10.01-10.05 10.01zm5.5-7.5c-.3-.15-1.78-.88-2.06-.98-.28-.1-.48-.15-.68.15-.2.3-.78.98-.96 1.18-.18.2-.35.22-.65.08-.3-.15-1.27-.47-2.42-1.49-.9-.8-1.5-1.79-1.68-2.09-.18-.3-.02-.46.13-.61.13-.13.3-.35.45-.53.15-.18.2-.3.3-.5.1-.2.05-.38-.03-.53-.08-.15-.68-1.63-.93-2.23-.24-.58-.49-.5-.68-.51h-.58c-.2 0-.53.08-.8.38-.28.3-1.06 1.03-1.06 2.51s1.08 2.91 1.23 3.11c.15.2 2.13 3.25 5.16 4.56.72.31 1.28.5 1.72.64.72.23 1.38.2 1.9.12.58-.09 1.78-.73 2.03-1.43.25-.7.25-1.31.18-1.43-.08-.13-.28-.2-.58-.35z"/></svg>';

function productCard(p) {
  const price = fmtPrice(p.price);
  const priceHtml = price
    ? `<div class="product-card__price">${price}</div>`
    : `<div class="product-card__price surichiesta">Prezzo su richiesta</div>`;
  const waLink = productWaLink(p);
  const tel = phoneLink();
  const code = p.code || p.id;
  const btn = `
    ${waLink ? `<a class="btn btn--small btn--wa" href="${esc(waLink)}" target="_blank" rel="noopener" title="Chiedi informazioni su WhatsApp">${WA_ICON} WhatsApp</a>` : ""}
    ${tel ? `<a class="btn btn--small btn--richiesta" href="${esc(tel)}" title="Chiama per informazioni">📞 Chiama</a>` : ""}`;
  return `
    <article class="product-card">
      <div class="product-card__media">
        <a class="product-card__img" href="prodotto.html?id=${p.id}">
          <span class="product-card__tag">${esc(groupLabel(p.subcategory) || p.category)}</span>
          ${imgTag(p.img, p.title)}
        </a>
        <span class="product-card__code" title="Codice prodotto">${esc(code)}</span>
        ${waLink ? `<a class="product-card__wa" href="${esc(waLink)}" target="_blank" rel="noopener" title="Chiedi informazioni su WhatsApp" aria-label="Chiedi maggiori informazioni su questo prodotto">${WA_ICON}</a>` : ""}
      </div>
      <div class="product-card__body">
        <div class="product-card__cat">${esc(p.category)}</div>
        <h3><a href="prodotto.html?id=${p.id}">${esc(p.title)}</a></h3>
        ${priceHtml}
        <div class="product-card__foot">${btn}</div>
      </div>
    </article>`;
}

/* ---------- Toast ---------- */
function toast(msg, link) {
  let t = document.getElementById("toast");
  if (!t) {
    t = document.createElement("div");
    t.id = "toast";
    t.style.cssText = "position:fixed;bottom:24px;left:50%;transform:translateX(-50%) translateY(20px);background:var(--scuro);color:#fff;padding:.8rem 1.4rem;border-radius:12px;font-weight:700;box-shadow:0 10px 30px rgba(0,0,0,.3);transition:.3s;opacity:0;z-index:999;max-width:90vw;text-align:center;";
    document.body.appendChild(t);
  }
  t.textContent = msg;
  if (link) {
    const a = document.createElement("a");
    a.href = link;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = "💬 Apri WhatsApp";
    a.style.cssText = "display:inline-block;margin-left:.6rem;color:#ffcf5c;text-decoration:underline;font-weight:800;";
    t.appendChild(a);
  }
  requestAnimationFrame(() => { t.style.opacity = "1"; t.style.transform = "translateX(-50%) translateY(0)"; });
  clearTimeout(t._t);
  t._t = setTimeout(() => {
    t.style.opacity = "0";
    t.style.transform = "translateX(-50%) translateY(20px)";
  }, link ? 9000 : 2200);
}

/* ---------- API / invio dati (con fallback locale) ---------- */
const API_TIMEOUT_MS = 15000;

/* URL completo dell'API. Restituisce null se il sito è aperto come file
   locale (file://) senza backend: in quel caso l'API non può esistere. */
function apiUrl(path) {
  if (!window.API_BASE && location.protocol === "file:") return null;
  return (window.API_BASE || "") + path;
}

async function postJSON(path, payload, { retries = 1 } = {}) {
  const url = apiUrl(path);
  if (!url) {
    const e = new Error("Sito aperto come file locale: backend non disponibile");
    e.noBackend = true;
    throw e;
  }
  for (let attempt = 0; ; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), API_TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: ctrl.signal,
      });
      if (!res.ok) {
        let msg = "Errore " + res.status;
        try { const j = await res.json(); if (j.error) msg = j.error; } catch {}
        const err = new Error(msg);
        err.status = res.status;
        throw err;
      }
      return await res.json();
    } catch (e) {
      /* errori di rete / server spento (Render si "sveglia" in ~30s): riprovo una volta */
      const network = e.noBackend || e.name === "AbortError" || e instanceof TypeError;
      if (network && attempt < retries) {
        await new Promise((r) => setTimeout(r, 2000));
        continue;
      }
      throw e;
    } finally {
      clearTimeout(timer);
    }
  }
}

/* Link WhatsApp con il riepilogo: usato se il server non è raggiungibile
   così l'ordine non va perso. */
function whatsappSummaryLink(titolo, righe) {
  const num = window.SHOP_CONFIG && window.SHOP_CONFIG.whatsapp;
  if (!num) return "";
  const text = [titolo, ...righe].filter(Boolean).join("\n");
  return "https://wa.me/" + num + "?text=" + encodeURIComponent(text);
}

/* Apre la chat WhatsApp con il messaggio già scritto.
   Nota: l'invio vero e proprio lo fa il cliente premendo “Invia”. */
function openWhatsApp(titolo, righe) {
  const url = whatsappSummaryLink(titolo, righe);
  if (!url) return false;
  const w = window.open(url, "_blank");
  if (!w) location.href = url;
  return true;
}

async function sendQuote(q) {
  try {
    const r = await postJSON("/api/quotes", q);
    return { ok: true, mode: "server", via: r.via };
  } catch (e) {
    if (e.status) return { ok: false, mode: "server-error", message: e.message };
    const list = JSON.parse(localStorage.getItem("preventivi") || "[]");
    list.unshift(q);
    localStorage.setItem("preventivi", JSON.stringify(list));
    return {
      ok: true,
      mode: "local",
      noBackend: !!e.noBackend,
      waLink: whatsappSummaryLink(
        "Richiesta preventivo dal sito",
        [q.articolo ? `• ${q.articolo.titolo || q.articolo.id}` : "", "Nome: " + (q.nome || "-"), q.telefono ? "Telefono: " + q.telefono : "", q.note ? "Note: " + q.note : ""].filter(Boolean)
      ),
    };
  }
}

async function sendContact(c) {
  try {
    const r = await postJSON("/api/contact", c);
    return { ok: true, mode: "server", via: r.via };
  } catch (e) {
    if (e.status) return { ok: false, mode: "server-error", message: e.message };
    const list = JSON.parse(localStorage.getItem("messaggi") || "[]");
    list.unshift(c);
    localStorage.setItem("messaggi", JSON.stringify(list));
    return {
      ok: true,
      mode: "local",
      noBackend: !!e.noBackend,
      waLink: whatsappSummaryLink("Messaggio dal sito", ["Nome: " + (c.nome || "-"), "Email: " + (c.email || "-"), c.telefono ? "Telefono: " + c.telefono : "", c.messaggio || c.note || ""].filter(Boolean)),
    };
  }
}

/* ---------- Lightbox / scheda ---------- */
function viewProduct(id) { location.href = "prodotto.html?id=" + id; }

/* ---------- Pulsante WhatsApp flottante ---------- */
function initWhatsAppFloat() {
  const cfg = window.SHOP_CONFIG || {};
  if (!cfg.whatsappLink) return;
  if (/admin\.html$/i.test(location.pathname)) return;
  if (document.getElementById("wa-float")) return;

  const a = document.createElement("a");
  a.id = "wa-float";
  a.className = "wa-float";
  a.href = cfg.whatsappLink + "?text=" + encodeURIComponent("Salve, ti scrivo dal sito Mercatino del Tornio");
  a.target = "_blank";
  a.rel = "noopener";
  a.setAttribute("aria-label", "Scrivici su WhatsApp");
  a.title = "Scrivici su WhatsApp";
  a.innerHTML =
    '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16.04 3C9.4 3 4 8.4 4 15.04c0 2.12.55 4.19 1.6 6.02L4 29l8.12-1.56a12 12 0 0 0 3.92.65h.01C22.68 28.09 28 22.69 28 16.04 28 8.4 22.68 3 16.04 3zm0 22.13h-.01a10 10 0 0 1-4.1-.88l-.29-.13-4.82.93.96-4.7-.19-.3a9.94 9.94 0 0 1-1.52-5.31c0-5.52 4.5-10.01 10.02-10.01 2.67 0 5.18 1.04 7.07 2.93a9.93 9.93 0 0 1 2.93 7.08c0 5.53-4.5 10.01-10.05 10.01zm5.5-7.5c-.3-.15-1.78-.88-2.06-.98-.28-.1-.48-.15-.68.15-.2.3-.78.98-.96 1.18-.18.2-.35.22-.65.08-.3-.15-1.27-.47-2.42-1.49-.9-.8-1.5-1.79-1.68-2.09-.18-.3-.02-.46.13-.61.13-.13.3-.35.45-.53.15-.18.2-.3.3-.5.1-.2.05-.38-.03-.53-.08-.15-.68-1.63-.93-2.23-.24-.58-.49-.5-.68-.51h-.58c-.2 0-.53.08-.8.38-.28.3-1.06 1.03-1.06 2.51s1.08 2.91 1.23 3.11c.15.2 2.13 3.25 5.16 4.56.72.31 1.28.5 1.72.64.72.23 1.38.2 1.9.12.58-.09 1.78-.73 2.03-1.43.25-.7.25-1.31.18-1.43-.08-.13-.28-.2-.58-.35z"/></svg>';
  document.body.appendChild(a);
}

/* ---------- Anno dinamico + pulsante WhatsApp ---------- */
document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".js-year").forEach((el) => (el.textContent = new Date().getFullYear()));
  initWhatsAppFloat();
});
