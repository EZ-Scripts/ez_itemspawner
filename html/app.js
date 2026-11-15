"use strict";
// /adminitems panel. Same look and helpers as ez_itemcreator / ez_reports
const RESOURCE = typeof GetParentResourceName === "function" ? GetParentResourceName() : "ez_itemspawner";
const $ = (id) => document.getElementById(id);

const S = {
    open: false,
    L: {}, // panel text (Lang.panel)
    items: [], // {kind, name, label, max, group, key}
    weapons: [],
    groups: [], // {id, label}
    players: [], // {id, name, character}
    limits: { Lines: 50, ItemAmount: 1000, WeaponAmount: 10 },
    image: "nui://vorp_inventory/html/img/items/%s.png",
    pageSize: 60,
    busy: false,
};

const UI = {
    tab: "items",
    search: "",
    group: "all",
    page: { items: 1, weapons: 1 },
    basket: new Map(), // key -> {kind, name, label, max, amount, error}  (kept between openings until given)
    target: "self",
    picking: false,
    modal: null,
};

// ---------------------------------------------------------------- Helpers

function post(name, data = {}) {
    return fetch(`https://${RESOURCE}/${name}`, {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=UTF-8" },
        body: JSON.stringify(data),
    }).catch(() => {});
}

let requestId = 0;
const waiting = new Map();
function request(name, payload) {
    return new Promise((resolve) => {
        const id = ++requestId;
        waiting.set(id, resolve);
        post(name, { id, payload });
        setTimeout(() => {
            if (!waiting.has(id)) return;
            waiting.delete(id);
            resolve({ ok: false, error: S.L.timeout });
        }, 60000);
    });
}

const sounds = {};
function sound(name, volume = 0.25) {
    try {
        const audio = sounds[name] || (sounds[name] = new Audio(`assets/sounds/${name}.mp3`));
        audio.volume = volume;
        audio.currentTime = 0;
        audio.play().catch(() => {});
    } catch (e) {}
}

function esc(text) {
    return String(text ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function fmt(text, ...args) {
    let i = 0;
    return String(text ?? "").replace(/%s/g, () => args[i++] ?? "");
}

// Lua sends empty tables as {} and lists as arrays: always get an array
const arr = (v) => (Array.isArray(v) ? v : v && typeof v === "object" ? Object.values(v) : []);
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

/** An item picture with the first letter when there is none */
function img(name, label, size = "") {
    const letter = esc(String(label || name || "?").trim().charAt(0).toUpperCase() || "?");
    const url = S.image.replace("%s", name);
    return `<div class="thumb ${size}"><img src="${esc(url)}" data-l="${letter}" loading="lazy" decoding="async" onerror="imgFail(this)"></div>`;
}
window.imgFail = (el) => {
    const span = document.createElement("span");
    span.className = "noimg";
    span.textContent = el.dataset.l || "?";
    el.replaceWith(span);
};

function toast(text, ok = true) {
    if (!text) return;
    const el = document.createElement("div");
    el.className = `toast ${ok ? "toast--ok" : "toast--bad"}`;
    el.textContent = text;
    $("toasts").appendChild(el);
    setTimeout(() => el.classList.add("out"), 3600);
    setTimeout(() => el.remove(), 4100);
}

// ---------------------------------------------------------------- Data

function list(tab = UI.tab) {
    return tab === "weapons" ? S.weapons : S.items;
}

function find(key) {
    return S.items.find((t) => t.key === key) || S.weapons.find((t) => t.key === key);
}

function load(data) {
    const byLabel = (a, b) => a.label.localeCompare(b.label) || a.name.localeCompare(b.name);
    S.limits = data.limits || S.limits;
    S.image = data.image || S.image;
    S.pageSize = data.pageSize || S.pageSize;
    S.items = arr(data.items)
        .map((t) => ({ kind: "item", name: t.name, label: t.label || t.name, group: t.group, max: Math.max(1, Math.min(t.limit || S.limits.ItemAmount, S.limits.ItemAmount)), key: "item:" + t.name }))
        .sort(byLabel);
    S.weapons = arr(data.weapons)
        .map((t) => ({ kind: "weapon", name: t.name, label: t.label || t.name, max: S.limits.WeaponAmount, key: "weapon:" + t.name }))
        .sort(byLabel);
    S.groups = arr(data.groups).filter((g) => S.items.some((t) => t.group === g.id));
    S.players = arr(data.players);

    // Things in the list that were deleted since, or whose limit changed
    for (const [key, line] of UI.basket) {
        const thing = find(key);
        if (!thing) UI.basket.delete(key);
        else Object.assign(line, { label: thing.label, max: thing.max, amount: clamp(line.amount, 1, thing.max) });
    }
    if (UI.target !== "self" && !S.players.some((p) => String(p.id) === String(UI.target) && p.character)) UI.target = "self";
    if (UI.group !== "all" && !S.groups.some((g) => String(g.id) === String(UI.group))) UI.group = "all";
}

function filtered() {
    const q = UI.search.trim().toLowerCase();
    return list().filter((t) => {
        if (UI.tab === "items" && UI.group !== "all" && String(t.group) !== String(UI.group)) return false;
        return !q || t.label.toLowerCase().includes(q) || t.name.toLowerCase().includes(q);
    });
}

function targetName() {
    if (UI.target === "self") return S.L.yourself;
    const p = S.players.find((p) => String(p.id) === String(UI.target));
    return p ? `${p.name} - ${p.id}` : S.L.yourself;
}

// ---------------------------------------------------------------- Rendering

function renderStatic() {
    const L = S.L;
    $("title").textContent = L.title;
    $("refresh").textContent = L.refresh;
    $("close").title = L.close;
    $("search").placeholder = L.search;
    $("basketTitle").textContent = L.basket;
    $("recipientLabel").textContent = L.recipient;
    $("recipient").placeholder = L.recipientSearch;
    $("clear").textContent = L.clear;
    $("give").textContent = L.give;
}

function renderTabs() {
    const tab = (id, label, count) =>
        `<button class="tab${UI.tab === id ? " active" : ""}" data-act="tab" data-tab="${id}">${esc(label)}<small>${count}</small></button>`;
    $("tabs").innerHTML = tab("items", S.L.items, S.items.length) + tab("weapons", S.L.weapons, S.weapons.length);
    $("count").textContent = fmt(UI.tab === "weapons" ? S.L.countWeapons : S.L.countItems, list().length);

    const select = $("group");
    select.classList.toggle("hidden", UI.tab !== "items" || S.groups.length === 0);
    select.innerHTML =
        `<option value="all">${esc(S.L.allGroups)}</option>` +
        S.groups.map((g) => `<option value="${esc(g.id)}">${esc(g.label)}</option>`).join("");
    select.value = String(UI.group);
}

function renderGrid() {
    const things = filtered();
    const pages = Math.max(1, Math.ceil(things.length / S.pageSize));
    const page = (UI.page[UI.tab] = clamp(UI.page[UI.tab], 1, pages));
    const shown = things.slice((page - 1) * S.pageSize, page * S.pageSize);

    $("grid").innerHTML = shown.length
        ? shown
              .map((t) => {
                  const line = UI.basket.get(t.key);
                  return `<button class="card framed${line ? " active" : ""}" data-act="pick" data-key="${esc(t.key)}" title="${esc(t.name)}">
                    ${line ? `<span class="card__badge">${line.amount}</span>` : ""}
                    ${img(t.name, t.label, "thumb--l")}
                    <span class="card__label">${esc(t.label)}</span>
                    <span class="card__name">${esc(t.name)}</span>
                </button>`;
              })
              .join("")
        : `<div class="empty">${esc(list().length ? S.L.nothingFound : S.L.noItems)}</div>`;
    renderPager(page, pages, things.length);
}

function renderPager(page, pages, total) {
    if (pages <= 1) return ($("pager").innerHTML = "");
    const nums = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
    const sorted = [...nums].sort((a, b) => a - b);
    let html = `<button class="page page--arrow" data-act="page" data-page="${page - 1}"${page === 1 ? " disabled" : ""}><img src="assets/images/selection_arrow_left.png"></button>`;
    sorted.forEach((n, i) => {
        if (i > 0 && n - sorted[i - 1] > 1) html += `<span class="page page--gap">…</span>`;
        html += `<button class="page${n === page ? " active" : ""}" data-act="page" data-page="${n}">${n}</button>`;
    });
    html += `<button class="page page--arrow" data-act="page" data-page="${page + 1}"${page === pages ? " disabled" : ""}><img src="assets/images/selection_arrow_right.png"></button>`;
    const from = (page - 1) * S.pageSize + 1;
    html += `<span class="pager__info">${from}-${Math.min(total, page * S.pageSize)} / ${total}</span>`;
    $("pager").innerHTML = html;
}

function renderBasket() {
    const lines = [...UI.basket.entries()];
    $("lines").innerHTML = lines.length
        ? lines
              .map(([key, l]) => `<div class="line${l.error ? " line--bad" : ""}">
                ${img(l.name, l.label, "thumb--s")}
                <div class="line__name">
                    <b>${esc(l.label)}</b>
                    <small>${esc(l.kind === "weapon" ? `${S.L.weapon} · ${l.name}` : l.name)} · ${esc(fmt(S.L.max, l.max))}</small>
                    ${l.error ? `<span class="bad">${esc(l.error)}</span>` : ""}
                </div>
                <div class="qty">
                    <button class="icon-btn" data-act="less" data-key="${esc(key)}"${l.amount <= 1 ? " disabled" : ""}>&minus;</button>
                    <input class="input" type="number" min="1" max="${l.max}" value="${l.amount}" data-amount="${esc(key)}">
                    <button class="icon-btn" data-act="more" data-key="${esc(key)}"${l.amount >= l.max ? " disabled" : ""}>+</button>
                </div>
                <button class="icon-btn" data-act="remove" data-key="${esc(key)}" title="${esc(S.L.remove)}">&#x2715;</button>
            </div>`)
              .join("")
        : `<div class="empty">${esc(S.L.basketEmpty)}</div>`;
    renderTotals();
}

function renderTotals() {
    const lines = [...UI.basket.values()];
    const total = lines.reduce((sum, l) => sum + l.amount, 0);
    $("totals").textContent = lines.length ? fmt(S.L.lines, lines.length, total) : "";
    $("give").disabled = lines.length === 0 || S.busy;
    $("clear").disabled = lines.length === 0 || S.busy;
    if (!UI.picking) $("recipient").value = targetName();
}

function renderRecipients() {
    const q = $("recipient").value.trim().toLowerCase();
    const options = [{ id: "self", name: S.L.yourself, character: true }, ...S.players];
    const matches = options.filter((p) => !q || p.name.toLowerCase().includes(q) || String(p.id).includes(q));
    $("recipientList").innerHTML = matches.length
        ? matches
              .map((p) => `<button class="picker__opt${String(p.id) === String(UI.target) ? " active" : ""}${p.character ? "" : " off"}" data-act="target" data-id="${esc(p.id)}"${p.character ? "" : " disabled"}>
                ${esc(p.name)}${p.id === "self" ? "" : `<small>${esc(p.id)}</small>`}
            </button>`)
              .join("")
        : `<div class="picker__none">${esc(S.L.noPlayers)}</div>`;
}

function renderAll() {
    renderTabs();
    renderGrid();
    renderBasket();
}

// ---------------------------------------------------------------- Modal

function openConfirm() {
    const lines = [...UI.basket.values()];
    if (!lines.length || S.busy) return;
    UI.modal = "confirm";
    $("modal").innerHTML = `<div class="modal__box">
        <h2>${esc(S.L.confirmTitle)}</h2>
        <div class="modal__body">
            <p class="muted">${esc(fmt(S.L.confirmTo, targetName()))}</p>
            <div class="summary">${lines
                .map((l) => `<div class="summary__row">${img(l.name, l.label, "thumb--s")}<b>${esc(l.label)}</b><span>x${l.amount}</span></div>`)
                .join("")}</div>
        </div>
        <div class="modal__actions">
            <button class="btn btn--small" data-act="cancel">${esc(S.L.cancel)}</button>
            <button class="btn btn--primary" data-act="confirm">${esc(S.L.confirm)}</button>
        </div>
    </div>`;
    $("modal").classList.remove("hidden");
    sound("button", 0.2);
}

function closeModal() {
    UI.modal = null;
    $("modal").classList.add("hidden");
    $("modal").innerHTML = "";
}

async function give() {
    closeModal();
    if (S.busy || UI.basket.size === 0) return;
    S.busy = true;
    document.body.classList.add("busy");
    renderTotals();

    const lines = [...UI.basket.values()].map((l) => ({ kind: l.kind, name: l.name, amount: l.amount }));
    const result = await request("give", { target: UI.target, lines });

    S.busy = false;
    document.body.classList.remove("busy");
    if (!result.ok) {
        toast(result.error, false);
        return renderTotals();
    }

    const given = arr(result.given);
    const failed = arr(result.failed);
    for (const g of given) {
        const line = UI.basket.get(g.key);
        if (line && g.amount >= line.amount) UI.basket.delete(g.key);
        else if (line) line.amount -= g.amount;
    }
    for (const f of failed) {
        const line = UI.basket.get(f.key);
        if (line) line.error = f.reason;
    }
    if (given.length) sound("selected", 0.3);
    toast(
        given.length ? fmt(failed.length ? S.L.resultSome : S.L.result, result.summary, result.target) : S.L.resultNone,
        given.length > 0 && failed.length === 0
    );
    renderGrid();
    renderBasket();
}

// ---------------------------------------------------------------- Actions

function setAmount(key, value) {
    const line = UI.basket.get(key);
    if (!line) return;
    const n = parseInt(value, 10);
    line.amount = clamp(Number.isFinite(n) ? n : 1, 1, line.max);
    line.error = null;
}

function closePanel() {
    if (!S.open) return;
    S.open = false;
    closeModal();
    UI.picking = false;
    $("recipientList").classList.add("hidden");
    $("app").classList.add("hidden");
    sound("menu_close", 0.3);
    post("close");
}

const actions = {
    close: closePanel,
    refresh: () => {
        sound("button", 0.2);
        post("refresh");
    },
    tab: (el) => {
        if (UI.tab === el.dataset.tab) return;
        UI.tab = el.dataset.tab;
        sound("button", 0.2);
        renderTabs();
        renderGrid();
        $("grid").scrollTop = 0;
    },
    page: (el) => {
        UI.page[UI.tab] = parseInt(el.dataset.page, 10) || 1;
        sound("button", 0.15);
        renderGrid();
        $("grid").scrollTop = 0;
    },
    pick: (el) => {
        const key = el.dataset.key;
        if (UI.basket.has(key)) {
            UI.basket.delete(key);
        } else {
            if (UI.basket.size >= S.limits.Lines) return toast(fmt(S.L.lineLimit, S.limits.Lines), false);
            const t = find(key);
            if (!t) return;
            UI.basket.set(key, { kind: t.kind, name: t.name, label: t.label, max: t.max, amount: 1, error: null });
        }
        sound("button", 0.15);
        renderGrid();
        renderBasket();
    },
    less: (el) => {
        const line = UI.basket.get(el.dataset.key);
        if (line) setAmount(el.dataset.key, line.amount - 1);
        renderGrid();
        renderBasket();
    },
    more: (el) => {
        const line = UI.basket.get(el.dataset.key);
        if (line) setAmount(el.dataset.key, line.amount + 1);
        renderGrid();
        renderBasket();
    },
    remove: (el) => {
        UI.basket.delete(el.dataset.key);
        sound("button", 0.15);
        renderGrid();
        renderBasket();
    },
    clear: () => {
        UI.basket.clear();
        sound("button", 0.2);
        renderGrid();
        renderBasket();
    },
    target: (el) => {
        UI.target = el.dataset.id === "self" ? "self" : parseInt(el.dataset.id, 10);
        UI.picking = false;
        $("recipientList").classList.add("hidden");
        $("recipient").blur();
        sound("button", 0.15);
        renderTotals();
    },
    give: openConfirm,
    confirm: give,
    cancel: closeModal,
};

document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-act]");
    if (!e.target.closest("#picker") && UI.picking) {
        UI.picking = false;
        $("recipientList").classList.add("hidden");
        renderTotals();
    }
    if (!el || el.disabled) {
        if (e.target === $("modal")) closeModal();
        return;
    }
    const fn = actions[el.dataset.act];
    if (fn) fn(el);
});

$("search").addEventListener("input", (e) => {
    UI.search = e.target.value;
    UI.page[UI.tab] = 1;
    renderGrid();
    $("grid").scrollTop = 0;
});

$("group").addEventListener("change", (e) => {
    UI.group = e.target.value;
    UI.page.items = 1;
    renderGrid();
});

$("lines").addEventListener("change", (e) => {
    const key = e.target.dataset.amount;
    if (!key) return;
    setAmount(key, e.target.value);
    renderGrid();
    renderBasket();
});

$("recipient").addEventListener("focus", (e) => {
    UI.picking = true;
    e.target.value = "";
    renderRecipients();
    $("recipientList").classList.remove("hidden");
});
$("recipient").addEventListener("input", renderRecipients);
$("recipient").addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const first = $("recipientList").querySelector(".picker__opt:not([disabled])");
    if (first) actions.target(first);
});

document.addEventListener("keydown", (e) => {
    if (!S.open) return;
    if (e.key === "Escape") {
        e.preventDefault();
        if (UI.modal) return closeModal();
        if (UI.picking) {
            UI.picking = false;
            $("recipientList").classList.add("hidden");
            $("recipient").blur();
            return renderTotals();
        }
        return closePanel();
    }
    if (e.key === "Enter" && UI.modal === "confirm") {
        e.preventDefault();
        return give();
    }
    if ((e.ctrlKey && e.key.toLowerCase() === "f") || (e.key === "/" && document.activeElement.tagName !== "INPUT")) {
        e.preventDefault();
        $("search").focus();
        $("search").select();
    }
});

// ---------------------------------------------------------------- Messages from the game

window.addEventListener("message", (event) => {
    const msg = event.data || {};
    if (msg.action === "open") {
        S.L = msg.lang || S.L;
        const refresh = msg.data && msg.data.refresh;
        load(msg.data || {});
        renderStatic();
        renderAll();
        if (refresh && S.open) return toast(S.L.refreshed, true);
        S.open = true;
        $("app").classList.remove("hidden");
        sound("menu_open", 0.3);
        setTimeout(() => $("search").focus(), 50);
    } else if (msg.action === "reply") {
        const resolve = waiting.get(msg.id);
        if (!resolve) return;
        waiting.delete(msg.id);
        resolve(msg.result || { ok: false });
    }
});
