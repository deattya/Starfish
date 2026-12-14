// FarmFlow — кліматологія ділянки (NASA POWER, багаторічні середні по місяцях)
(function (root) {
    const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
    const DAYS = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const CACHE_TTL = 30 * 24 * 3600 * 1000;

    // Розбір відповіді NASA POWER /temporal/climatology/point
    function parseClimatology(json) {
        const par = json && json.properties && json.properties.parameter;
        if (!par || !par.T2M || !par.PRECTOTCORR || !par.ALLSKY_SFC_SW_DWN) {
            throw new Error("NASA POWER повернув неповні дані для цієї точки");
        }
        const units = (json.parameters && json.parameters.ALLSKY_SFC_SW_DWN && json.parameters.ALLSKY_SFC_SW_DWN.units) || "MJ/m^2/day";
        const radFactor = /kw/i.test(units) ? 3.6 : 1; // кВт·год/м² → МДж/м²

        const read = (name, k = 1) => MONTHS.map(m => {
            const v = par[name][m];
            if (v === undefined || v === null || v <= -900) throw new Error("Для цієї точки немає кліматичних даних (можливо, це відкрите море)");
            return v * k;
        });
        return {
            t: read("T2M"),                                  // °C, середня за місяць
            p: read("PRECTOTCORR").map((v, i) => v * DAYS[i]), // мм/добу → мм/місяць
            rad: read("ALLSKY_SFC_SW_DWN", radFactor),        // МДж/м²/добу
            days: DAYS,
        };
    }

    const ARIDITY = [
        { max: 0.2, key: "arid", label: "посушливий (аридний)" },
        { max: 0.5, key: "semiarid", label: "напівпосушливий" },
        { max: 0.65, key: "subhumid", label: "субвологий" },
        { max: Infinity, key: "humid", label: "вологий" },
    ];

    // Статистика: PET за радіаційною формулою Харгрівза, індекс аридності UNEP = P / PET
    function computeStats(m) {
        const { t, p, rad, days } = m;
        const pet = t.map((T, i) => Math.max(0, 0.0135 * (rad[i] / 2.45) * (T + 17.8)) * days[i]);
        const sum = a => a.reduce((x, y) => x + y, 0);
        const totalDays = sum(days);

        const annualT = t.reduce((s, T, i) => s + T * days[i], 0) / totalDays;
        const annualP = sum(p);
        const annualPet = sum(pet);
        const aridityIndex = annualPet > 0 ? annualP / annualPet : 9;
        const aridityClass = ARIDITY.find(c => aridityIndex < c.max);

        const growing = t.map((T, i) => (T > 5 ? i : -1)).filter(i => i >= 0);
        const growingDays = Math.round(sum(growing.map(i => days[i])));
        const growingTemp = growing.length ? growing.reduce((s, i) => s + t[i] * days[i], 0) / sum(growing.map(i => days[i])) : null;

        return {
            t, p, rad, days, pet,
            annualT, annualP, annualPet, aridityIndex, aridityClass,
            growingMonths: growing.length, growingDays, growingTemp,
            coldest: Math.min(...t), warmest: Math.max(...t),
            frostFreeMonths: t.filter(T => T > 0).length,
        };
    }

    async function fetchClimatology(lat, lon) {
        const params = "T2M,PRECTOTCORR,ALLSKY_SFC_SW_DWN";
        const url = `https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=${params}&community=AG&longitude=${lon.toFixed(4)}&latitude=${lat.toFixed(4)}&format=JSON`;
        const response = await fetch(url);
        if (!response.ok) throw new Error(`NASA POWER: помилка ${response.status}`);
        return parseClimatology(await response.json());
    }

    // Кеш у localStorage: сітка NASA POWER ≈ 0.5°, тож округлюємо до 0.1°
    async function getClimate(lat, lon) {
        const key = `ff.climate.v2.${lat.toFixed(1)},${lon.toFixed(1)}`;
        try {
            const cached = JSON.parse(localStorage.getItem(key));
            if (cached && Date.now() - cached.ts < CACHE_TTL) return { stats: computeStats(cached.data), cached: true };
        } catch (e) { /* кеш недоступний — не страшно */ }
        const data = await fetchClimatology(lat, lon);
        try { localStorage.setItem(key, JSON.stringify({ ts: Date.now(), data })); } catch (e) { /* ignore */ }
        return { stats: computeStats(data), cached: false };
    }

    const api = { parseClimatology, computeStats, fetchClimatology, getClimate, DAYS };
    if (typeof module === "object" && module.exports) module.exports = api;
    else root.Climate = api;
})(typeof window !== "undefined" ? window : globalThis);
