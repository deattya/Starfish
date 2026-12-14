// FarmFlow — каталог: пошук, фільтри, сортування, картки/таблиця
(function () {
    const WATER_ORDER = { "низька": 1, "середня": 2, "висока": 3, "дуже висока": 4 };
    const state = { q: "", types: new Set(), fixOnly: false, sort: "name", view: "cards" };

    const $ = id => document.getElementById(id);
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const dots = n => `<span class="dots" role="img" aria-label="${n} з 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</span>`;
    const href = c => `info.html?id=${encodeURIComponent(c.id)}`;
    const riskClass = r => r.startsWith("високий") ? "bad" : r.startsWith("середній") ? "warn" : "good";

    // Фільтри за типом
    const types = [...new Set(cropsData.map(c => c.type))];
    $("type-filters").innerHTML = types.map(t => `<button type="button" data-type="${esc(t)}" aria-pressed="false">${esc(t)}</button>`).join("");
    $("type-filters").addEventListener("click", e => {
        const b = e.target.closest("button[data-type]");
        if (!b) return;
        const on = b.getAttribute("aria-pressed") !== "true";
        b.setAttribute("aria-pressed", on);
        on ? state.types.add(b.dataset.type) : state.types.delete(b.dataset.type);
        render();
    });

    $("q").addEventListener("input", e => { state.q = e.target.value.trim().toLowerCase(); render(); });
    $("sort").addEventListener("change", e => { state.sort = e.target.value; render(); });
    $("fix-only").addEventListener("click", e => {
        state.fixOnly = !state.fixOnly;
        e.currentTarget.setAttribute("aria-pressed", state.fixOnly);
        e.currentTarget.style.background = state.fixOnly ? "var(--primary)" : "var(--surface)";
        e.currentTarget.style.color = state.fixOnly ? "var(--on-primary)" : "var(--text)";
        render();
    });
    for (const v of ["cards", "table"]) {
        $("view-" + v).addEventListener("click", () => {
            state.view = v;
            $("view-cards").setAttribute("aria-pressed", v === "cards");
            $("view-table").setAttribute("aria-pressed", v === "table");
            render();
        });
    }
    document.querySelectorAll("th[data-sort]").forEach(th => th.addEventListener("click", () => {
        state.sort = th.dataset.sort;
        $("sort").value = state.sort;
        render();
    }));

    function sorted(list) {
        const by = {
            name: (a, b) => a.name.localeCompare(b.name, "uk"),
            drought: (a, b) => b.droughtTolerance - a.droughtTolerance || a.name.localeCompare(b.name, "uk"),
            water: (a, b) => WATER_ORDER[a.waterNeed] - WATER_ORDER[b.waterNeed] || a.name.localeCompare(b.name, "uk"),
            temp: (a, b) => a.tempRange[0] - b.tempRange[0] || a.name.localeCompare(b.name, "uk"),
        };
        return [...list].sort(by[state.sort]);
    }

    function render() {
        const list = sorted(cropsData.filter(c =>
            c.role !== "cover-only" &&
            (!state.q || c.name.toLowerCase().includes(state.q)) &&
            (!state.types.size || state.types.has(c.type)) &&
            (!state.fixOnly || c.nFixation)
        ));
        $("count").textContent = `Показано культур: ${list.length} з ${cropsData.length}`;
        $("cards").hidden = state.view !== "cards";
        $("table").hidden = state.view !== "table";

        if (!list.length) {
            const msg = '<p class="empty">Нічого не знайдено. Змініть пошук або фільтри.</p>';
            $("cards").innerHTML = msg;
            $("table").querySelector("tbody").innerHTML = `<tr><td colspan="8">${msg}</td></tr>`;
            return;
        }

        $("cards").innerHTML = list.map(c => `
            <a class="card crop-card" href="${href(c)}">
                <div class="top"><h3>${esc(c.name)}</h3><span class="chip">${esc(c.type)}</span></div>
                <div class="chips">
                    ${c.nFixation ? '<span class="chip good">фіксує азот</span>' : ""}
                    <span class="chip ${riskClass(c.rotationRisk)}">ризик повтору: ${esc(c.rotationRisk.split(" (")[0])}</span>
                </div>
                <dl class="stat-list">
                    <div><dt>Температура</dt><dd>${c.tempRange[0]}–${c.tempRange[1]} °C</dd></div>
                    <div><dt>Потреба у воді</dt><dd>${esc(c.waterNeed)}</dd></div>
                    <div><dt>Коріння</dt><dd>${esc(c.rootDepth)}</dd></div>
                    <div><dt>Посухостійкість</dt><dd>${dots(c.droughtTolerance)}</dd></div>
                </dl>
            </a>`).join("");

        $("table").querySelector("tbody").innerHTML = list.map(c => `
            <tr>
                <td><a href="${href(c)}">${esc(c.name)}</a></td>
                <td>${esc(c.type)}</td>
                <td>${c.nFixation ? "фіксує" : "—"}</td>
                <td>${esc(c.waterNeed)}</td>
                <td>${esc(c.rootDepth)}</td>
                <td>${c.tempRange[0]}–${c.tempRange[1]} °C</td>
                <td>${dots(c.droughtTolerance)}</td>
                <td>${esc(c.rotationRisk)}</td>
            </tr>`).join("");
    }

    render();
})();
