// FarmFlow — сторінка культури: вимоги, календар, найкращі та найгірші сусіди в сівозміні
(function () {
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const dots = n => `<span class="dots" role="img" aria-label="${n} з 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</span>`;
    const N_TEXT = { 3: "сильно збагачує ґрунт азотом", 2: "збагачує ґрунт азотом", 1: "трохи збагачує азот", 0: "нейтральна щодо азоту", "-1": "помірно споживає азот", "-2": "сильно споживає азот" };
    const DEMAND = { high: "висока", medium: "середня", low: "низька" };
    const SHORT = ["С", "Л", "Б", "К", "Т", "Ч", "Л", "С", "В", "Ж", "Л", "Г"];

    const id = new URLSearchParams(location.search).get("id");
    const crop = cropsData.find(c => c.id === id);
    const root = document.getElementById("detail");

    if (!crop) {
        document.title = "Культуру не знайдено — FarmFlow";
        root.innerHTML = `<h1 class="page-title">Культуру не знайдено</h1>
            <p class="page-sub">Оберіть культуру з каталогу.</p>
            <a class="btn primary" href="catalog.html">До каталогу</a>`;
        return;
    }
    document.title = `${crop.name} — FarmFlow`;

    // Календар: місяці вегетації, посів, збирання
    const win = new Set(Rotation.windowMonths(crop));
    const monthBar = `<div class="month-bar" role="img" aria-label="Посів: ${Rotation.monthName(crop.cycle[0])}, збирання: ${Rotation.monthName(crop.cycle[1])}">` +
        SHORT.map((s, i) => {
            const m = i + 1;
            const cls = m === crop.cycle[0] ? "sow" : m === crop.cycle[1] ? "harvest" : win.has(m) ? "grow" : "";
            return `<span class="${cls}" title="${Rotation.monthName(m)}">${s}</span>`;
        }).join("") + "</div>";

    // Сусіди в сівозміні — через ті самі правила, що й у планувальнику
    const prefs = { priority: "balanced" };
    const others = cropsData.filter(c => c.id !== crop.id && c.role !== "cover");
    const before = others.map(o => ({ o, r: Rotation.pairScore(o, crop, prefs, true) })).filter(x => !x.r.hard);
    const after = others.map(o => ({ o, r: Rotation.pairScore(crop, o, prefs, true) })).filter(x => !x.r.hard);
    const avoidBefore = others.map(o => ({ o, r: Rotation.pairScore(o, crop, prefs, false) })).filter(x => x.r.hard || x.r.score < -15);
    const top = (arr, n = 5) => [...arr].sort((a, b) => b.r.score - a.r.score).slice(0, n);

    const li = ({ o, r }, good = true) => `<li>
        <a href="info.html?id=${encodeURIComponent(o.id)}">${esc(o.name)}</a>
        <span class="chips">${r.notes.filter(n => good ? n.k === "good" : n.k !== "good").slice(0, 2).map(n => `<span class="chip ${n.k}">${esc(n.t)}</span>`).join("") || '<span class="chip">нейтрально</span>'}</span>
    </li>`;

    const avoid = avoidBefore.sort((a, b) => a.r.score - b.r.score).slice(0, 6).map(x => {
        const reason = x.r.notes.find(n => n.k !== "good");
        return `<li><a href="info.html?id=${encodeURIComponent(x.o.id)}">${esc(x.o.name)}</a><span class="chips"><span class="chip bad">${esc(reason ? reason.t : "Культури однієї родини або з тим самим повтором")}</span></span></li>`;
    }).join("");

    const diseases = crop.diseases.map(d => `<span class="chip warn">${esc(Rotation.label(d))}</span>`).join("") || '<span class="chip good">немає виражених спільних хвороб</span>';
    const soils = (list, cls) => list.map(s => `<span class="chip ${cls}">${esc(SOIL_LABELS[s])}</span>`).join("") || '<span class="chip">—</span>';

    root.innerHTML = `
        <div class="top" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:4px">
            <h1 class="page-title" style="margin:0">${esc(crop.name)}</h1>
            <span class="chip">${esc(crop.type)}</span>
            ${crop.nFixation ? '<span class="chip good">фіксує азот</span>' : ""}
            ${crop.perennial ? '<span class="chip info">багаторічна</span>' : crop.winter ? '<span class="chip info">озима</span>' : ""}
        </div>
        <p class="page-sub">${esc(crop.rotationBenefit)}. Ризик повтору: ${esc(crop.rotationRisk)}.</p>

        <div class="detail-grid">
            <section class="card">
                <h2>Вимоги</h2>
                <dl class="stat-list">
                    <div><dt>Температура вегетації</dt><dd>${crop.tempRange[0]}–${crop.tempRange[1]} °C</dd></div>
                    <div><dt>Потреба у воді</dt><dd>${esc(crop.waterNeed)}</dd></div>
                    <div><dt>Глибина коріння</dt><dd>${esc(crop.rootDepth)}</dd></div>
                    <div><dt>Посухостійкість</dt><dd>${dots(crop.droughtTolerance)}</dd></div>
                    <div><dt>Потреба в азоті</dt><dd>${DEMAND[crop.nDemand]}</dd></div>
                    ${crop.winterMinT !== undefined ? `<div><dt>Витримує зиму до</dt><dd>${crop.winterMinT} °C (середньомісячна)</dd></div>` : ""}
                </dl>
            </section>

            <section class="card">
                <h2>Календар</h2>
                ${monthBar}
                <p class="muted" style="font-size:13px">Посів: <b>${Rotation.monthName(crop.cycle[0])}</b> · збирання: <b>${Rotation.monthName(crop.cycle[1])}</b>${crop.cycle[1] < crop.cycle[0] ? " (наступного року)" : ""}.</p>
                <p class="muted" style="font-size:13px;margin-top:8px">Повертати на те саме поле не раніше ніж через <b>${crop.returnYears}</b> ${crop.returnYears === 1 ? "рік" : crop.returnYears < 5 ? "роки" : "років"}.</p>
            </section>

            <section class="card">
                <h2>Ґрунт та азот</h2>
                <p style="font-size:13px;margin-bottom:6px">Підходять:</p><div class="chips">${soils(crop.soilGood, "good")}</div>
                <p style="font-size:13px;margin:10px 0 6px">Небажані:</p><div class="chips">${soils(crop.soilPoor, "bad")}</div>
                <p style="font-size:13px;margin-top:12px">Культура ${N_TEXT[crop.nBalance]}.</p>
            </section>

            <section class="card">
                <h2>Спільні хвороби і шкідники</h2>
                <div class="chips">${diseases}</div>
                <p class="muted" style="font-size:12px;margin-top:10px">Культури з однаковими хворобами не варто ставити одна за одною.</p>
            </section>

            <section class="card">
                <h2>Найкращі попередники</h2>
                <ul class="pair-list">${top(before).map(x => li(x)).join("")}</ul>
            </section>

            <section class="card">
                <h2>Найкращі наступники</h2>
                <ul class="pair-list">${top(after).map(x => li(x)).join("")}</ul>
            </section>

            <section class="card">
                <h2>Небажані попередники</h2>
                <ul class="pair-list">${avoid || '<li class="muted">Явних обмежень немає.</li>'}</ul>
            </section>
        </div>
        <p style="margin-top:22px"><a class="btn primary" href="planner.html">Спланувати сівозміну</a></p>`;
})();
