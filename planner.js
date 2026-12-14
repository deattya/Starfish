// FarmFlow — планувальник: мапа, вибір ділянки, клімат NASA POWER, підбір сівозміни, збереження ділянок
(function () {
    "use strict";

    const CFG = FARMFLOW_CONFIG;
    const $ = id => document.getElementById(id);
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const SHORT_MONTHS = ["С", "Л", "Б", "К", "Т", "Ч", "Л", "С", "В", "Ж", "Л", "Г"];
    const PREFS_KEY = "ff.prefs.v2";
    const FIELDS_KEY = "ff.fields.v2";
    const SHAPE = { color: "#8fd17a", weight: 3, fillOpacity: 0.18 };
    const mobile = window.matchMedia("(max-width: 820px)");

    const state = { layer: null, info: null, climate: null, plan: null, variant: 0 };

    /* ====================== Мапа ====================== */

    /* ====================== Мапа ====================== */

const map = L.map("map", {
    center: CFG.startCenter,
    zoom: CFG.startZoom,
    zoomControl: false,
    maxZoom: 20
});

L.control.zoom({
    position: "bottomright",
    zoomInTitle: "Збільшити",
    zoomOutTitle: "Зменшити"
}).addTo(map);

// MapTiler
const KEY = "FuWUv6um24SnX2KxQh2e";

function mapTiler(id, ext) {
    return L.tileLayer(
        `https://api.maptiler.com/maps/${id}/{z}/{x}/{y}.${ext}?key=${KEY}`,
        {
            tileSize: 512,
            zoomOffset: -1,
            minZoom: 1,
            maxZoom: 20,
            attribution:
                '<a href="https://www.maptiler.com/copyright/" target="_blank" rel="noopener">&copy; MapTiler</a> ' +
                '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">&copy; OpenStreetMap contributors</a>'
        }
    );
}

const satellite = mapTiler("hybrid", "jpg").addTo(map);
const streets = mapTiler("streets-v2", "png");
const terrain = mapTiler("topo-v2", "png");

// Поиск мест
L.Control.geocoder({
    position: "topright",
    collapsed: true,
    placeholder: "Пошук місця…",
    errorMessage: "Нічого не знайдено",
    defaultMarkGeocode: false
})
.on("markgeocode", e => map.fitBounds(e.geocode.bbox))
.addTo(map);





    // Малювання: лише форми, з яких можна порахувати площу ділянки
   
// ====================== Малювання ділянки ======================

// Локалізація Leaflet Draw
try {
    const d = L.drawLocal;

    d.draw.toolbar.actions = {
        title: "Скасувати малювання",
        text: "Скасувати"
    };

    d.draw.toolbar.finish = {
        title: "Завершити малювання",
        text: "Завершити"
    };

    d.draw.toolbar.undo = {
        title: "Видалити останню точку",
        text: "Видалити останню точку"
    };

    d.draw.toolbar.buttons = {
        polygon: "Намалювати полігон",
        rectangle: "Намалювати прямокутник",
        circle: "Намалювати коло"
    };

    d.draw.handlers.circle.tooltip.start =
        "Натисніть і тягніть, щоб намалювати коло";

    d.draw.handlers.rectangle.tooltip.start =
        "Натисніть і тягніть, щоб намалювати прямокутник";

    d.draw.handlers.simpleshape.tooltip.end =
        "Відпустіть, щоб завершити";

    d.draw.handlers.polygon.tooltip = {
        start: "Натисніть, щоб почати полігон",
        cont: "Натискайте, щоб додати точки",
        end: "Натисніть першу точку, щоб замкнути"
    };

    d.edit.toolbar.actions.save = {
        title: "Зберегти зміни",
        text: "Зберегти"
    };

    d.edit.toolbar.actions.cancel = {
        title: "Скасувати редагування",
        text: "Скасувати"
    };

    d.edit.toolbar.actions.clearAll = {
        title: "Видалити все",
        text: "Видалити все"
    };

    d.edit.toolbar.buttons = {
        edit: "Редагувати ділянку",
        editDisabled: "Немає що редагувати",
        remove: "Видалити ділянку",
        removeDisabled: "Немає що видаляти"
    };

    d.edit.handlers.edit.tooltip = {
        text: "Тягніть вершини, щоб змінити форму",
        subtext: "Натисніть «Скасувати», щоб відмінити"
    };

    d.edit.handlers.remove.tooltip = {
        text: "Натисніть на ділянку, щоб видалити"
    };

} catch (e) {
    console.warn("Не вдалося завантажити локалізацію Leaflet Draw", e);
}


// Одна спільна група для всіх ділянок
const drawn = new L.FeatureGroup().addTo(map);


// Один екземпляр Leaflet Draw
const drawControl = new L.Control.Draw({
    position: "topright",

    edit: {
        featureGroup: drawn
    },

    draw: {
        polygon: {
            allowIntersection: false,
            showArea: false,
            shapeOptions: SHAPE
        },

        rectangle: {
            shapeOptions: SHAPE
        },

        circle: {
            shapeOptions: SHAPE
        },

        polyline: false,
        marker: false,
        circlemarker: false
    }
});

map.addControl(drawControl);


// Обробка створення ділянки стандартними інструментами
map.on("draw:created", e => {
    drawn.clearLayers();
    drawn.addLayer(e.layer);
    setLayer(e.layer);
});
// ====================== Олівець ======================

let pencilOn = false;
let stroke = null;
let pencilButton = null;

const mapContainer = map.getContainer();


// Створення кнопки олівця
const pencilControl = L.control({
    position: "topright"
});

pencilControl.onAdd = () => {
    const wrap = L.DomUtil.create("div", "leaflet-bar");

    pencilButton = L.DomUtil.create("a", "pencil-btn", wrap);

    pencilButton.href = "#";
    pencilButton.title = "Олівець: обведіть поле";
    pencilButton.textContent = "✏️";

    L.DomEvent.disableClickPropagation(wrap);

    L.DomEvent.on(pencilButton, "click", e => {
        L.DomEvent.preventDefault(e);

        // Вимикаємо інші інструменти
        drawControl._toolbars.draw.disable();
        drawControl._toolbars.edit.disable();

        setPencil(!pencilOn);
    });

    return wrap;
};

pencilControl.addTo(map);


// Увімкнення та вимкнення олівця
function setPencil(on) {
    pencilOn = on;

    pencilButton.classList.toggle("active", on);
    mapContainer.classList.toggle("pencil-mode", on);

    if (stroke) {
        map.removeLayer(stroke);
        stroke = null;
    }

    for (const handler of [
        map.dragging,
        map.touchZoom,
        map.doubleClickZoom
    ]) {
        if (on) {
            handler.disable();
        } else {
            handler.enable();
        }
    }
}


// Початок малювання
mapContainer.addEventListener("pointerdown", e => {
    if (
        !pencilOn ||
        e.button !== 0 ||
        e.target.closest(".leaflet-control-container")
    ) {
        return;
    }

    e.preventDefault();

    mapContainer.setPointerCapture(e.pointerId);

    stroke = L.polyline(
        [map.mouseEventToLatLng(e)],
        {
            color: "#ff0000",
            weight: 4
        }
    ).addTo(map);
});


// Продовження малювання
mapContainer.addEventListener("pointermove", e => {
    if (stroke) {
        stroke.addLatLng(map.mouseEventToLatLng(e));
    }
});


// Завершення малювання
mapContainer.addEventListener("pointerup", () => {
    if (!stroke) return;

    const points = stroke.getLatLngs().map(p =>
        map.latLngToLayerPoint(p)
    );

    const simple = L.LineUtil.simplify(points, 4).map(p =>
        map.layerPointToLatLng(p)
    );

    const size = L.bounds(points).getSize();

    if (
        simple.length >= 3 &&
        size.x > 10 &&
        size.y > 10
    ) {
        // Видаляємо лінію олівця
        map.removeLayer(stroke);
        stroke = null;

        // Створюємо полігон і додаємо до спільної групи
        const polygon = L.polygon(simple, SHAPE);

        drawn.clearLayers();
        drawn.addLayer(polygon);

        // Передаємо ділянку в основну логіку
        setLayer(polygon);

        // Вимикаємо олівець
        setPencil(false);

    } else {
        map.removeLayer(stroke);
        stroke = null;
    }
});


// Скасування малювання
mapContainer.addEventListener("pointercancel", () => {
    if (pencilOn) {
        setPencil(false);
    }
});


// Якщо користувач обрав інший інструмент,
// автоматично вимикаємо олівець
map.on(
    "draw:drawstart draw:editstart draw:deletestart",
    () => {
        if (pencilOn) {
            setPencil(false);
        }
    }
);

// Обробка редагування
map.on("draw:edited", () => {
    const layer = drawn.getLayers()[0];

    if (layer) {
        setLayer(layer);
    }
});


// Обробка видалення
map.on("draw:deleted", () => {
    if (!drawn.getLayers().length) {
        clearLayer();
    }
});

// Слои NASA GIBS
function nasa(name, extra = {}) {
    return L.tileLayer(
        `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${name}/default/default/GoogleMapsCompatible_Level9/{z}/{y}/{x}.png`,
        {
            attribution: "&copy; NASA GIBS",
            minZoom: 1,
            maxNativeZoom: 9,
            maxZoom: 20,
            noWrap: true,
            ...extra
        }
    );
}

const ndvi = nasa("MODIS_Terra_L3_NDVI_16Day", { opacity: 0.8 });
const evi = nasa("MODIS_Terra_L3_EVI_16Day", { opacity: 0.7 });
const flood = nasa("MODIS_Combined_Flood_2-Day", { opacity: 0.4 });

// Переключатель карт и слоев
L.control.layers(
    {
        "Супутник": satellite,
        "Вулиці": streets,
        "Рельєф": terrain,
        
    },
    {
        "Стан посівів (NDVI)": ndvi,
        "Рослинність (EVI)": evi,
        "Ризик повені": flood
    },
    {
        position: "topright"
    }
).addTo(map);



    /* ====================== Геометрія ====================== */

    const rad = x => x * Math.PI / 180;

    function ringOf(layer) {
        let ring = layer.getLatLngs();
        while (Array.isArray(ring[0])) ring = ring[0];
        return ring;
    }
    function geodesicArea(pts) {
        const R = 6378137, n = pts.length;
        if (n < 3) return 0;
        let a = 0;
        for (let i = 0; i < n; i++) {
            const p1 = pts[i], p2 = pts[(i + 1) % n];
            a += rad(p2.lng - p1.lng) * (2 + Math.sin(rad(p1.lat)) + Math.sin(rad(p2.lat)));
        }
        return Math.abs(a * R * R / 2);
    }
    function centroidOf(pts) {
        const o = pts[0];
        let A = 0, cx = 0, cy = 0;
        for (let i = 0; i < pts.length; i++) {
            const p = pts[i], q = pts[(i + 1) % pts.length];
            const x0 = p.lng - o.lng, y0 = p.lat - o.lat, x1 = q.lng - o.lng, y1 = q.lat - o.lat;
            const f = x0 * y1 - x1 * y0;
            A += f; cx += (x0 + x1) * f; cy += (y0 + y1) * f;
        }
        A /= 2;
        if (Math.abs(A) < 1e-14) {
            return { lat: pts.reduce((s, p) => s + p.lat, 0) / pts.length, lng: pts.reduce((s, p) => s + p.lng, 0) / pts.length };
        }
        return { lat: o.lat + cy / (6 * A), lng: o.lng + cx / (6 * A) };
    }
    function geometryInfo(layer) {
        if (layer instanceof L.Circle) {
            const c = layer.getLatLng(), r = layer.getRadius();
            return { areaM2: Math.PI * r * r, centroid: { lat: c.lat, lng: c.lng } };
        }
        const ring = ringOf(layer);
        return { areaM2: geodesicArea(ring), centroid: centroidOf(ring) };
    }
    const fmtArea = m2 => { const ha = m2 / 10000; return `${ha.toFixed(ha < 10 ? 2 : ha < 100 ? 1 : 0).replace(".", ",")} га`; };
    const fmtNum = (v, d = 0) => v.toFixed(d).replace(".", ",").replace("-", "−");

    /* ====================== Форма ====================== */

    const mainCrops = cropsData.filter(c => c.role !== "cover").sort((a, b) => a.name.localeCompare(b.name, "uk"));
    $("previous").insertAdjacentHTML("beforeend", mainCrops.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join(""));
    $("exclude-list").innerHTML = mainCrops.map(c => `<label><input type="checkbox" value="${c.id}">${esc(c.name)}</label>`).join("");

    function readPrefs() {
        return {
            soil: $("soil-type").value,
            irrigation: $("irrigation").value,
            priority: $("priority").value,
            years: +$("years").value,
            previousId: $("previous").value || null,
            excluded: [...document.querySelectorAll("#exclude-list input:checked")].map(i => i.value),
        };
    }
    function applyPrefs(p) {
        if (!p) return;
        $("soil-type").value = p.soil; $("irrigation").value = p.irrigation; $("priority").value = p.priority;
        $("years").value = String(p.years); $("previous").value = p.previousId || "";
        document.querySelectorAll("#exclude-list input").forEach(i => { i.checked = (p.excluded || []).includes(i.value); });
    }
    try { applyPrefs(JSON.parse(localStorage.getItem(PREFS_KEY))); } catch (e) { /* ignore */ }

    function onPrefsChange() {
        try { localStorage.setItem(PREFS_KEY, JSON.stringify(readPrefs())); } catch (e) { /* ignore */ }
        if (state.climate) runPlan(); // клімат уже є — перерахунок миттєвий
    }
    ["soil-type", "irrigation", "priority", "years", "previous"].forEach(id => $(id).addEventListener("change", onPrefsChange));
    $("exclude-list").addEventListener("change", onPrefsChange);

    /* ====================== Стан ділянки ====================== */

    function setLayer(layer) {
        state.layer = layer;
        state.info = geometryInfo(layer);
        state.climate = null; state.plan = null;
        $("results").hidden = true;
        const { areaM2, centroid } = state.info;
        $("field-info").hidden = false;
        $("field-info").innerHTML = `${fmtArea(areaM2)} <span>центр: ${centroid.lat.toFixed(4)}, ${centroid.lng.toFixed(4)}</span>`;
        $("hint").textContent = "Ділянку обрано. Налаштуйте параметри й натисніть «Проаналізувати».";
        $("analyze-btn").disabled = false;
        setStatus("");
        if (mobile.matches) $("panel").classList.remove("collapsed");
    }
    function clearLayer() {
        state.layer = null; state.info = null; state.climate = null; state.plan = null;
        $("results").hidden = true;
        $("field-info").hidden = true;
        $("analyze-btn").disabled = true;
        $("hint").textContent = "Намалюйте полігон, прямокутник чи коло на мапі (інструменти праворуч угорі) або оберіть збережену ділянку нижче.";
    }

    function setStatus(msg, kind) {
        const el = $("status");
        el.className = "status" + (kind ? " " + kind : "");
        el.innerHTML = kind === "busy" ? `<span class="spinner" aria-hidden="true"></span>${esc(msg)}` : esc(msg);
    }
    let toastTimer;
    function toast(msg) {
        const el = $("toast");
        el.textContent = msg; el.hidden = false;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
    }

    /* ====================== Аналіз ====================== */

    async function analyze() {
        if (!state.layer) return;
        const btn = $("analyze-btn");
        btn.disabled = true;
        setStatus("Завантажую клімат NASA POWER…", "busy");
        try {
            const { lat, lng } = state.info.centroid;
            const { stats } = await Climate.getClimate(lat, lng);
            state.climate = stats;
            runPlan();
            setStatus(`Готово: клімат для точки ${lat.toFixed(3)}, ${lng.toFixed(3)}`, "ok");
            $("results").hidden = false;
            $("results").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
        } catch (err) {
            const offline = err instanceof TypeError;
            setStatus(offline ? "Не вдалося підключитися до NASA POWER. Перевірте інтернет і спробуйте ще раз." : `${err.message}. Спробуйте ще раз.`, "error");
        } finally {
            btn.disabled = !state.layer;
        }
    }
    $("analyze-btn").addEventListener("click", analyze);

    function seasonStartYear() {
        const now = new Date();
        return now.getMonth() >= 7 ? now.getFullYear() + 1 : now.getFullYear();
    }

    function runPlan() {
        const prefs = readPrefs();
        state.plan = Rotation.planRotation(state.climate, prefs);
        state.plan.prefs = prefs;
        state.plan.startYear = seasonStartYear();
        state.variant = Math.min(state.variant, Math.max(0, state.plan.variants.length - 1));
        renderClimate(state.climate, prefs);
        renderFit(state.plan);
        renderPlan(state.plan);
    }

    /* ====================== Рендер: клімат ====================== */

    function renderClimate(c, prefs) {
        const kpi = (v, l) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`;
        $("kpis").innerHTML =
            kpi(`${fmtNum(c.annualT, 1)} °C`, "середня температура за рік") +
            kpi(`${Math.round(c.annualP)} мм`, "опади за рік") +
            kpi(`${c.growingDays} діб`, "вегетація (T > 5 °C)") +
            kpi(`${fmtNum(c.aridityIndex, 2)}`, `індекс посушливості: ${c.aridityClass.label}`) +
            kpi(`${fmtNum(c.coldest, 0)} °C`, "найхолодніший місяць") +
            kpi(`${fmtNum(c.warmest, 0)} °C`, "найтепліший місяць");
        $("chart").innerHTML = chartSvg(c) +
            `<div class="legend"><span><i style="background:var(--chart-rain)"></i>опади, мм/міс</span><span><i style="background:var(--chart-temp)"></i>температура, °C</span><span><i style="background:var(--chip-good-bg);border:1px solid var(--border)"></i>вегетація</span></div>`;

        const tips = [];
        if (c.aridityIndex < 0.5 && prefs.irrigation === "none") tips.push({ warn: true, t: "Ділянка посушлива, а зрошення немає: обирайте посухостійкі культури й зберігайте вологу (мульча, мінімальний обробіток)." });
        if (c.growingDays < 150) tips.push({ warn: true, t: `Короткий вегетаційний період (${c.growingDays} діб): обирайте ранньостиглі сорти.` });
        if (c.coldest < -15) tips.push({ warn: true, t: "Дуже холодна зима: озимі можуть вимерзати — розгляньте ярі культури або морозостійкі сорти." });
        if (c.aridityIndex >= 0.65 && c.annualP > 800) tips.push({ t: "Багато вологи: подбайте про дренаж і стежте за грибковими хворобами." });
        if (c.growingDays >= 300) tips.push({ t: "Тепло майже цілий рік: можливі проміжні посіви та два врожаї на рік." });
        tips.push({ t: "Дані — багаторічні середні NASA POWER (клітинка сітки ≈ 0,5°), тож локальні особливості мікроклімату вони не враховують." });
        $("advice").innerHTML = tips.map(t => `<p class="${t.warn ? "warn" : ""}">${esc(t.t)}</p>`).join("");
    }

    function chartSvg(c) {
        const W = 360, H = 172, l = 28, r = 30, t = 10, b = 22;
        const iw = W - l - r, ih = H - t - b, bw = iw / 12;
        const pMax = Math.max(60, Math.ceil(Math.max(...c.p) / 20) * 20);
        const tMin = Math.min(0, Math.floor(Math.min(...c.t) / 5) * 5);
        const tMax = Math.max(10, Math.ceil(Math.max(...c.t) / 5) * 5);
        const yT = v => t + ih * (1 - (v - tMin) / (tMax - tMin));
        const yP = v => t + ih * (1 - v / pMax);
        const x = i => l + i * bw;

        let s = "";
        c.t.forEach((T, i) => { if (T > 5) s += `<rect class="grow-band" x="${x(i).toFixed(1)}" y="${t}" width="${bw.toFixed(1)}" height="${ih}"/>`; });
        if (tMin < 0) s += `<line class="zero" x1="${l}" x2="${W - r}" y1="${yT(0).toFixed(1)}" y2="${yT(0).toFixed(1)}"/>`;
        c.p.forEach((p, i) => { s += `<rect class="bar" x="${(x(i) + bw * 0.16).toFixed(1)}" y="${yP(p).toFixed(1)}" width="${(bw * 0.68).toFixed(1)}" height="${(t + ih - yP(p)).toFixed(1)}" rx="2"><title>${Math.round(p)} мм</title></rect>`; });
        const pts = c.t.map((T, i) => `${(x(i) + bw / 2).toFixed(1)},${yT(T).toFixed(1)}`).join(" ");
        s += `<polyline class="line" points="${pts}"/>`;
        c.t.forEach((T, i) => { s += `<circle class="dot" cx="${(x(i) + bw / 2).toFixed(1)}" cy="${yT(T).toFixed(1)}" r="2.6"><title>${fmtNum(T, 1)} °C</title></circle>`; });
        SHORT_MONTHS.forEach((m, i) => { s += `<text x="${(x(i) + bw / 2).toFixed(1)}" y="${H - 7}" text-anchor="middle">${m}</text>`; });
        s += `<text x="${l - 4}" y="${t + 4}" text-anchor="end">${tMax}°</text><text x="${l - 4}" y="${t + ih}" text-anchor="end">${tMin}°</text>`;
        s += `<text x="${W - r + 4}" y="${t + 4}">${pMax}</text><text x="${W - r + 4}" y="${t + ih}">0</text>`;
        return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Температура і опади по місяцях: від ${fmtNum(c.coldest, 0)} до ${fmtNum(c.warmest, 0)} °C, опади ${Math.round(c.annualP)} мм за рік">${s}</svg>`;
    }

    /* ====================== Рендер: придатність культур ====================== */

    function renderFit(plan) {
        const ok = plan.ranked.filter(f => f.feasible).slice(0, 8);
        $("fit-list").innerHTML = ok.length
            ? ok.map(f => `<div class="fit-row"><a href="info.html?id=${encodeURIComponent(f.crop.id)}">${esc(f.crop.name)}</a><div class="bar-track"><div class="bar-fill" style="width:${f.score}%"></div></div><b>${f.score}%</b></div>`).join("")
            : '<p class="muted" style="font-size:13px">Жодна культура не підходить за заданих умов.</p>';
        const no = plan.ranked.filter(f => !f.feasible);
        $("no-fit").innerHTML = no.length ? no.map(f => `<span><b>${esc(f.crop.name)}</b>: ${esc(f.reason)}</span>`).join("") : "<span>Усі культури каталогу теоретично підходять.</span>";
    }

    /* ====================== Рендер: сівозміна ====================== */

    const nText = n => n > 0 ? "позитивний (бобові збагачують ґрунт)" : n === 0 ? "збалансований" : "від'ємний — потрібні азотні добрива";

    function sowLine(crop, year) {
        const [s, e] = crop.cycle, name = Rotation.monthName;
        if (e < s) return `посів: ${name(s)} ${year - 1} → збір: ${name(e)} ${year}`;
        return `посів: ${name(s)} → збір: ${name(e)}`;
    }

    function renderPlan(plan) {
        const tabs = $("tabs"), box = $("variants");
        const warnBanner = plan.relaxed ? '<p class="advice"><span class="chip warn" style="border-radius:8px;padding:6px 10px;white-space:normal">Підходящих культур небагато, тому в плані трапляються сусідні культури однієї родини — слідкуйте за хворобами.</span></p>' : "";
        if (!plan.variants.length) {
            tabs.innerHTML = "";
            box.innerHTML = `<p class="muted" style="font-size:14px">${esc(plan.message || "Не вдалося скласти план.")}</p>`;
            return;
        }
        tabs.innerHTML = plan.variants.map((v, i) => `<button type="button" role="tab" id="tab-${i}" aria-selected="${i === state.variant}" aria-controls="variant-${i}" tabindex="${i === state.variant ? 0 : -1}" data-i="${i}">Варіант ${i + 1}</button>`).join("");

        box.innerHTML = warnBanner + plan.variants.map((v, i) => {
            const water = plan.prefs.irrigation === "full"
                ? (v.irrigation > 0 ? `потреба в поливі ≈ ${v.irrigation} мм/сезон` : "полив майже не потрібен")
                : (v.irrigation > 0 ? `можливий дефіцит вологи ≈ ${v.irrigation} мм/сезон` : "вологи достатньо");
            return `<div class="variant-panel" role="tabpanel" id="variant-${i}" aria-labelledby="tab-${i}" ${i === state.variant ? "" : "hidden"}>
                <h4 class="print-only">Варіант ${i + 1}</h4>
                <div class="score-line">
                    <div class="score-ring" style="--v:${v.score}" role="img" aria-label="Оцінка сівозміни ${v.score} зі 100"><b>${v.score}</b></div>
                    <div class="score-meta">
                        <span>Середня придатність культур: <b>${v.avgFit}%</b></span>
                        <span>Родин: ${v.families} · бобових: ${v.legumes}</span>
                        <span>Баланс азоту: ${nText(v.nSum)}</span>
                        <span>Вода: ${water}</span>
                    </div>
                </div>
                <ol class="timeline">${v.years.map(y => yearHtml(y, plan, v)).join("")}</ol>
            </div>`;
        }).join("");
    }

    function yearHtml(y, plan, v) {
        const year = plan.startYear + y.index;
        const c = y.crop;
        const after = y.fromPrev === "prev" ? `${y.prevName} (минулий сезон)` : y.fromPrev === "cycle" ? `${y.prevName} (цикл повторюється)` : y.prevName;
        const chips = [
            ...y.fit.reasons.slice(0, 3).map(t => `<span class="chip good">${esc(t)}</span>`),
            ...y.fit.warnings.slice(0, 2).map(t => `<span class="chip warn">${esc(t)}</span>`),
            ...y.notes.map(n => `<span class="chip ${n.k === "bad" ? "bad" : n.k === "warn" ? "warn" : "info"}" title="Перехід: ${esc(y.prevName)} → ${esc(c.name)}">${esc(n.t)}</span>`),
        ].join("");
        const cover = y.coverAfter
            ? `<p class="cover">↳ Проміжний посів після збирання: <b>${esc(y.coverAfter.crop.name)}</b> — ${esc(y.coverAfter.why)}. Сіяти: ${esc(y.coverAfter.sow)}.</p>` : "";
        return `<li class="year">
            <span class="year-dot" aria-hidden="true"></span>
            <div class="year-head"><span class="y">${year}</span><a href="info.html?id=${encodeURIComponent(c.id)}">${esc(c.name)}</a><span class="fitpct" title="Придатність до ділянки">${y.fit.score}%</span></div>
            <p class="sow-line">${esc(sowLine(c, year))} · після: ${esc(after)}</p>
            <div class="chips">${chips}</div>
            ${cover}
        </li>`;
    }

    // Вкладки варіантів (з керуванням стрілками)
    function selectVariant(i) {
        state.variant = i;
        $("tabs").querySelectorAll("button").forEach((b, k) => { b.setAttribute("aria-selected", k === i); b.tabIndex = k === i ? 0 : -1; });
        $("variants").querySelectorAll(".variant-panel").forEach((p, k) => { p.hidden = k !== i; });
    }
    $("tabs").addEventListener("click", e => { const b = e.target.closest("button[data-i]"); if (b) selectVariant(+b.dataset.i); });
    $("tabs").addEventListener("keydown", e => {
        if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
        const n = $("tabs").children.length, i = (state.variant + (e.key === "ArrowRight" ? 1 : n - 1)) % n;
        selectVariant(i); $("tabs").children[i].focus();
    });

    /* ====================== Друк та копіювання ====================== */

    $("print-btn").addEventListener("click", () => window.print());

    function planAsText() {
        const p = state.plan, v = p && p.variants[state.variant];
        if (!v) return "";
        const c = state.climate;
        const lines = [
            `FarmFlow — план сівозміни (варіант ${state.variant + 1}, оцінка ${v.score}/100)`,
            `Ділянка: ${fmtArea(state.info.areaM2)}, центр ${state.info.centroid.lat.toFixed(4)}, ${state.info.centroid.lng.toFixed(4)}`,
            `Клімат: ${fmtNum(c.annualT, 1)} °C, опади ${Math.round(c.annualP)} мм/рік, вегетація ${c.growingDays} діб, ${c.aridityClass.label}`,
            "",
        ];
        for (const y of v.years) {
            lines.push(`${p.startYear + y.index}: ${y.crop.name} (${sowLine(y.crop, p.startYear + y.index)})`);
            if (y.coverAfter) lines.push(`    після збирання: ${y.coverAfter.crop.name} (проміжний посів)`);
        }
        lines.push("", "Рекомендації орієнтовні — звірте з місцевим агрономом.");
        return lines.join("\n");
    }
    $("copy-btn").addEventListener("click", async () => {
        const text = planAsText();
        if (!text) return;
        try {
            await navigator.clipboard.writeText(text);
            toast("План скопійовано");
        } catch (e) {
            const ta = document.createElement("textarea");
            ta.value = text; document.body.appendChild(ta); ta.select();
            try { document.execCommand("copy"); toast("План скопійовано"); } catch (_) { toast("Не вдалося скопіювати"); }
            ta.remove();
        }
    });

    /* ====================== Збережені ділянки ====================== */

    const readSaved = () => { try { return JSON.parse(localStorage.getItem(FIELDS_KEY)) || []; } catch (e) { return []; } };
    function writeSaved(list) {
        try { localStorage.setItem(FIELDS_KEY, JSON.stringify(list)); return true; }
        catch (e) { toast("Не вдалося зберегти: сховище браузера недоступне"); return false; }
    }

    function serializeLayer(layer) {
        if (layer instanceof L.Circle) { const c = layer.getLatLng(); return { type: "circle", lat: c.lat, lng: c.lng, radius: layer.getRadius() }; }
        return { type: "polygon", points: ringOf(layer).map(p => [p.lat, p.lng]) };
    }
    function deserializeLayer(g) {
        return g.type === "circle" ? L.circle([g.lat, g.lng], Object.assign({ radius: g.radius }, SHAPE)) : L.polygon(g.points, SHAPE);
    }

    function renderSaved() {
        const list = readSaved();
        $("saved-empty").hidden = list.length > 0;
        $("saved-list").innerHTML = list.map(f => `<li data-id="${esc(f.id)}">
            <div class="name"><b>${esc(f.name)}</b><span>${esc(f.area)} · ${new Date(f.savedAt).toLocaleDateString("uk-UA")}</span></div>
            <button type="button" class="btn ghost small" data-act="open">Відкрити</button>
            <button type="button" class="btn ghost small" data-act="del" aria-label="Видалити ділянку ${esc(f.name)}">✕</button>
        </li>`).join("");
    }

    $("save-btn").addEventListener("click", () => {
        if (!state.layer) return;
        const list = readSaved();
        const name = $("field-name").value.trim() || `Ділянка ${list.length + 1}`;
        list.unshift({
            id: Date.now().toString(36), name, geo: serializeLayer(state.layer),
            area: fmtArea(state.info.areaM2), prefs: readPrefs(), savedAt: new Date().toISOString(),
        });
        if (writeSaved(list)) { $("field-name").value = ""; renderSaved(); toast(`Ділянку «${name}» збережено`); }
    });

    $("saved-list").addEventListener("click", e => {
        const btn = e.target.closest("button[data-act]");
        if (!btn) return;
        const id = btn.closest("li").dataset.id;
        const list = readSaved();
        const f = list.find(x => x.id === id);
        if (!f) return;
        if (btn.dataset.act === "del") {
            if (confirm(`Видалити ділянку «${f.name}»?`)) { writeSaved(list.filter(x => x.id !== id)); renderSaved(); }
            return;
        }
        drawn.clearLayers();
        const layer = deserializeLayer(f.geo);
        drawn.addLayer(layer);
        applyPrefs(f.prefs);
        setLayer(layer);
        map.fitBounds(layer.getBounds().pad(0.4));
        analyze();
    });

    /* ====================== Геолокація, панель, ініціалізація ====================== */
   

    $("locate-btn").addEventListener("click", () => {
        setStatus("Визначаю місцезнаходження…", "busy");
        map.locate({ setView: true, maxZoom: 14 });
    });
    map.on("locationfound", () => setStatus("Місцезнаходження визначено. Намалюйте ділянку.", "ok"));
    map.on("locationerror", () => setStatus("Не вдалося визначити місцезнаходження. Дозвольте доступ у браузері або скористайтеся пошуком на мапі.", "error"));

    // Нижня шторка на мобільних
    // Керування панеллю
// Керування панеллю
const panel = $("panel");
const panelToggle = $("panel-toggle");
const closePanel = $("close-panel");
const openPanel = $("open-panel");

// Згорнути панель
closePanel.addEventListener("click", () => {
    panel.classList.add("collapsed");
    openPanel.style.display = "block";
    panelToggle.setAttribute("aria-expanded", "false");
});

// Відкрити панель
openPanel.addEventListener("click", () => {
    panel.classList.remove("collapsed");
    openPanel.style.display = "none";
    panelToggle.setAttribute("aria-expanded", "true");
});
    function syncSheet() {
        document.documentElement.style.setProperty("--sheet-h", mobile.matches ? `${panel.offsetHeight}px` : "0px");
    }
    if ("ResizeObserver" in window) new ResizeObserver(syncSheet).observe(panel);
    mobile.addEventListener("change", syncSheet);
    syncSheet();

    renderSaved();
})();
