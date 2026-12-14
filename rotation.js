// FarmFlow — рушій підбору сівозміни
// Працює і в браузері (window.Rotation), і в Node (require) — для тестів.
(function (root) {
    function build(crops, L) {
        const DEPTH = { "мілка": 1, "середня": 2, "глибока": 3, "дуже глибока": 4 };
        const WATER_DEMAND = { "низька": 300, "середня": 450, "висока": 600, "дуже висока": 1000 }; // мм за сезон
        const SOIL_WATER = { sandy: 30, loamy: 70, clay: 60, chernozem: 90 };                     // запас вологи в ґрунті, мм
        const BEAM = 400;

        const byId = Object.fromEntries(crops.map(c => [c.id, c]));
        const isMain = c => c.role !== "cover";
        const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
        const sharedDiseases = (a, b) => a.diseases.filter(d => b.diseases.includes(d));
        const label = d => L.DISEASE_LABELS[d] || d;
        const monthName = m => L.MONTH_NAMES[(m - 1 + 12) % 12];

        // ---------- Придатність однієї культури до ділянки ----------

        function windowMonths(crop) {
            const [s, e] = crop.cycle;
            const out = [];
            let m = s;
            for (let i = 0; i < 12; i++) {
                out.push(m);
                if (m === e) break;
                m = (m % 12) + 1;
            }
            return out;
        }

        function fitCrop(crop, climate, prefs) {
            const no = reason => ({ crop, feasible: false, score: 0, reason, reasons: [], warnings: [] });
            if (prefs.excluded && prefs.excluded.includes(crop.id)) return no("Виключено вами");

            const { t, p, days } = climate;
            const win = windowMonths(crop).filter(m => t[m - 1] >= 3); // «активні» місяці вегетації
            if (win.length < 2) return no("Занадто холодно для вегетації");
            if (crop.winterMinT !== undefined && climate.coldest < crop.winterMinT) {
                return no(`Не перезимує (найхолодніший місяць ${climate.coldest.toFixed(0)} °C)`);
            }

            const [lo, hi] = crop.tempRange;
            let used = 0, ok = 0, optimal = 0, hot = 0, weighted = 0;
            for (const m of win) {
                const T = t[m - 1], d = days[m - 1];
                used += d; weighted += T * d;
                if (T >= lo - 4 && T <= hi + 3) ok += d;
                if (T >= lo && T <= hi) optimal += d;
                if (T > hi + 3) hot += d;
            }
            const tempFrac = ok / used, optFrac = optimal / used, avgT = weighted / used;
            if (ok < 75 || tempFrac < 0.6) return no(avgT < lo ? "Замало тепла для цієї культури" : "Занадто спекотно для цієї культури");

            const reasons = [], warnings = [];
            const tempScore = 40 * (0.6 * tempFrac + 0.4 * optFrac);
            if (tempFrac >= 0.9) reasons.push(`температура сезону (${avgT.toFixed(0)} °C) відповідає культурі`);
            else warnings.push("частину сезону температура не оптимальна");
            if (hot > 0) warnings.push("у спекотні місяці можливий тепловий стрес");

            // Вода: ефективні опади вегетації + запас у ґрунті
            const rain = 0.8 * win.reduce((s, m) => s + p[m - 1], 0);
            const demand = WATER_DEMAND[crop.waterNeed] || 450;
            const stored = SOIL_WATER[prefs.soil] || 60;
            const natural = (rain + stored) / demand;
            const irrigationNeed = Math.max(0, Math.round(demand - rain - stored));
            let waterScore;
            if (prefs.irrigation === "full") {
                waterScore = 18 + 12 * Math.min(1, natural);
                if (irrigationNeed > 150) warnings.push(`потрібен полив ≈ ${Math.round(irrigationNeed / 10) * 10} мм за сезон`);
                else reasons.push("природної вологи майже достатньо");
            } else {
                const ratio = prefs.irrigation === "limited" ? (rain + stored + 120) / demand : natural;
                if (ratio < 0.4) return no(prefs.irrigation === "limited" ? "Замало води навіть з обмеженим зрошенням" : "Замало опадів без зрошення");
                waterScore = 30 * Math.min(1, ratio);
                if (ratio >= 0.9) reasons.push(crop.waterNeed === "низька" ? "низька потреба у воді" : "достатньо природної вологи");
                else if (ratio < 0.7) warnings.push(`ризик нестачі вологи (≈ ${Math.round(ratio * 100)}% потреби)`);
            }

            // Ґрунт
            let soilScore = 0;
            if (crop.soilGood.includes(prefs.soil)) { soilScore = 10; reasons.push(`добре росте на «${L.SOIL_LABELS[prefs.soil].toLowerCase()}» ґрунті`); }
            else if (crop.soilPoor.includes(prefs.soil)) { soilScore = -12; warnings.push(`не найкращий вибір для «${L.SOIL_LABELS[prefs.soil].toLowerCase()}» ґрунту`); }

            // Бонуси: ґрунт, вода, хвороби
            let bonus = 0;
            if (crop.nFixation) { bonus += prefs.priority === "soil" ? 10 : 6; reasons.push("фіксує азот"); }
            if (DEPTH[crop.rootDepth] >= 3) { bonus += 4; reasons.push("глибока коренева система"); }
            if (prefs.priority === "water") {
                bonus += clamp((crop.droughtTolerance - 2) * 3, 0, 9);
                if (crop.waterNeed === "низька") bonus += 3;
                if (crop.droughtTolerance >= 4) reasons.push(`посухостійкість ${crop.droughtTolerance}/5`);
            }
            if (prefs.priority === "disease") {
                if (crop.rotationRisk.startsWith("низький")) { bonus += 6; reasons.push("низький фітосанітарний ризик"); }
                else if (crop.rotationRisk.startsWith("високий")) bonus -= 6;
            }

            const score = Math.round(clamp(tempScore + waterScore + soilScore + bonus, 0, 100));
            return { crop, feasible: true, score, tempFrac, irrigationNeed, reasons, warnings };
        }

        function rankCrops(climate, prefs) {
            return crops.filter(isMain).map(c => fitCrop(c, climate, prefs)).sort((a, b) => b.score - a.score);
        }

        // ---------- Оцінка переходу «попередник → наступна культура» ----------

        function pairScore(prev, next, prefs, strict) {
            const notes = [];
            let score = 0;
            const add = (k, t, v) => { notes.push({ k, t }); score += v; };

            if (prev.id === next.id) return { hard: true, score: -100, notes };
            if (prev.family === next.family) {
                if (strict) return { hard: true, score: -100, notes };
                add("bad", "Культури однієї родини підряд — вищий ризик хвороб", -35);
            }

            const shared = sharedDiseases(prev, next);
            if (shared.length) {
                const k = prefs.priority === "disease" ? 1.5 : 1;
                add("warn", `Спільні хвороби: ${shared.slice(0, 3).map(label).join(", ")}`, -Math.min(45, 18 * shared.length) * k);
            }

            if (prev.nBalance > 0 && next.nDemand === "high") add("good", "Попередник збагачує ґрунт азотом — економія добрив", 18);
            else if (prev.nBalance > 0 && next.nDemand === "medium") add("good", "Азот від бобового попередника", 8);
            else if (prev.nBalance <= -2 && next.nDemand === "high" && !next.nFixation) add("warn", "Попередник виснажує азот — потрібне підживлення", -8);

            if (next.nFixation && prev.type === "Злак") add("good", "Бобові після злаку розривають цикл хвороб", 8);
            if (prev.rowCrop && next.type === "Злак") add("good", "Після просапної культури поле чисте від бур'янів", 5);
            if (prev.rowCrop && next.rowCrop) add("warn", "Дві просапні поспіль: бур'яни та ерозія", -6);

            const dd = Math.abs((DEPTH[prev.rootDepth] || 2) - (DEPTH[next.rootDepth] || 2));
            if (dd >= 1) add("good", "Чергування глибини коренів покращує структуру ґрунту", 5);
            else if (DEPTH[prev.rootDepth] === 1) add("warn", "Дві мілкокореневі культури поспіль", -3);

            if (next.winter) {
                const gap = next.cycle[0] - prev.cycle[1]; // місяців між збиранням і осіннім посівом
                if (gap >= 2) add("good", "Попередник звільняє поле вчасно для осіннього посіву", 8);
                else if (gap === 1) score += 2;
                else if (gap === 0) add("warn", "Короткий проміжок до осіннього посіву", -8);
                else add("bad", "Попередник збирають пізно — осінній посів ризикований", -20);
            }
            return { hard: false, score, notes };
        }

        // ---------- Проміжні (покривні) культури ----------

        function suggestCover(prev, next, climate) {
            if (!prev || !next || next.winter || prev.cycle[1] > 9) return null;
            const startM = prev.cycle[1] + 1;
            let best = null;
            for (const c of crops.filter(x => x.canCover)) {
                if (c.family === prev.family || c.family === next.family) continue;
                if (sharedDiseases(c, prev).length || sharedDiseases(c, next).length) continue;
                let warm = 0;
                for (let m = startM; m <= 11; m++) if (climate.t[m - 1] >= c.tempRange[0] - 3) warm++;
                if (warm < 2) continue;
                let s = 10;
                if (c.nFixation && next.nDemand === "high") s += 8;
                if (DEPTH[c.rootDepth] >= 3 && DEPTH[prev.rootDepth] === 1) s += 5;
                if (!c.diseases.length) s += 4;
                if (!best || s > best.s) best = { s, crop: c };
            }
            if (!best) return null;
            return { crop: best.crop, why: best.crop.rotationBenefit, sow: `${monthName(startM)}–${monthName(Math.min(startM + 1, 10))}` };
        }

        // ---------- Пошук сівозміни (beam search) ----------

        function returnViolation(seq, f, prevCrop) {
            const j = seq.length;
            for (let i = 0; i < j; i++) if (seq[i].crop.id === f.crop.id && j - i < f.crop.returnYears) return true;
            if (prevCrop && prevCrop.id === f.crop.id && j + 1 < f.crop.returnYears) return true;
            return false;
        }

        function cyclicViolation(seq) {
            const N = seq.length;
            for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
                if (seq[i].crop.id === seq[j].crop.id && Math.min(j - i, N - (j - i)) < seq[i].crop.returnYears) return true;
            }
            return false;
        }

        function search(pool, N, prefs, strict, prevCrop) {
            let beams = [];
            for (const f of pool) {
                let obj = 0.55 * f.score;
                const pairs = [];
                if (prevCrop) {
                    const pr = pairScore(prevCrop, f.crop, prefs, strict);
                    if (pr.hard) continue;
                    obj += 1.2 * pr.score;
                    pairs.push(pr);
                }
                beams.push({ seq: [f], obj, pairs });
            }
            beams.sort((a, b) => b.obj - a.obj);
            beams = beams.slice(0, BEAM);

            for (let step = 1; step < N; step++) {
                const next = [];
                for (const b of beams) {
                    const last = b.seq[b.seq.length - 1].crop;
                    for (const f of pool) {
                        if (returnViolation(b.seq, f, prevCrop)) continue;
                        const pr = pairScore(last, f.crop, prefs, strict);
                        if (pr.hard) continue;
                        let obj = b.obj + 0.55 * f.score + 1.2 * pr.score;
                        if (prefs.priority === "disease" && b.seq.length >= 2) {
                            obj -= 8 * Math.min(2, sharedDiseases(b.seq[b.seq.length - 2].crop, f.crop).length);
                        }
                        next.push({ seq: [...b.seq, f], obj, pairs: [...b.pairs, pr] });
                    }
                }
                next.sort((a, b) => b.obj - a.obj);
                beams = next.slice(0, BEAM);
            }

            const done = [];
            for (const b of beams) {
                if (cyclicViolation(b.seq)) continue;
                const closing = pairScore(b.seq[N - 1].crop, b.seq[0].crop, prefs, strict);
                if (closing.hard) continue;
                done.push({ ...b, closing, total: scoreSequence(b, closing, N, prefs, !!prevCrop) });
            }
            return done.sort((a, b) => b.total - a.total);
        }

        function scoreSequence(b, closing, N, prefs, hasPrev) {
            const cs = b.seq.map(f => f.crop);
            const avgFit = b.seq.reduce((s, f) => s + f.score, 0) / N;
            const inner = hasPrev ? b.pairs.slice(1) : b.pairs;
            const pairAvg = (inner.reduce((s, x) => s + x.score, 0) + closing.score) / N;
            const families = new Set(cs.map(c => c.family)).size;
            const divBonus = 15 * (families / N);
            const legumes = cs.filter(c => c.nFixation).length;
            const legBonus = legumes > 0 ? (prefs.priority === "soil" ? 14 : 10) : (N >= 4 ? -6 : 0);
            const nSum = cs.reduce((s, c) => s + c.nBalance, 0);
            const nBonus = nSum >= 0 ? 8 : nSum >= -N ? 2 : -6;
            return 0.55 * avgFit + 1.2 * pairAvg + divBonus + legBonus + nBonus;
        }

        function distinct(a, b) {
            const A = new Set(a.seq.map(f => f.crop.id)), B = new Set(b.seq.map(f => f.crop.id));
            let diff = 0;
            for (const id of A) if (!B.has(id)) diff++;
            return diff;
        }

        function planRotation(climate, prefs) {
            const N = clamp(prefs.years || 4, 3, 6);
            const prevCrop = prefs.previousId ? byId[prefs.previousId] : null;
            const ranked = rankCrops(climate, prefs);
            const feasible = ranked.filter(f => f.feasible);
            const pool = feasible.filter(f => f.score >= 40).slice(0, 22);

            const out = { ranked, pool: pool.length, variants: [], relaxed: false, years: N, message: null };
            if (pool.length < 2) {
                out.message = "Для цієї ділянки з такими параметрами підходить замало культур. Спробуйте змінити зрошення або зняти виключення.";
                return out;
            }

            let found = pool.length >= 3 ? search(pool, N, prefs, true, prevCrop) : [];
            if (!found.length) {
                found = search(pool, N, prefs, false, prevCrop);
                out.relaxed = true;
            }
            if (!found.length) {
                out.message = "Не вдалося скласти сівозміну без порушення правил чергування. Додайте більше культур або змініть умови.";
                return out;
            }

            const picked = [];
            for (const minDiff of [2, 1, 0]) {
                for (const c of found) {
                    if (picked.length >= 3) break;
                    if (picked.includes(c)) continue;
                    if (picked.every(p => distinct(c, p) >= minDiff && distinct(p, c) >= minDiff)) picked.push(c);
                }
                if (picked.length >= 3) break;
            }

            out.variants = picked.map(v => decorate(v, climate, prevCrop, N));
            return out;
        }

        function decorate(v, climate, prevCrop, N) {
            const cs = v.seq.map(f => f.crop);
            const years = v.seq.map((f, i) => {
                const incoming = i === 0 ? (prevCrop ? v.pairs[0] : v.closing) : (prevCrop ? v.pairs[i] : v.pairs[i - 1]);
                const prev = i === 0 ? (prevCrop || cs[N - 1]) : cs[i - 1];
                return {
                    index: i,
                    crop: f.crop,
                    fit: f,
                    notes: incoming.notes,
                    fromPrev: i === 0 ? (prevCrop ? "prev" : "cycle") : "seq",
                    prevName: prev.name,
                    coverAfter: suggestCover(f.crop, cs[(i + 1) % N], climate),
                };
            });
            const nSum = cs.reduce((s, c) => s + c.nBalance, 0);
            return {
                score: clamp(Math.round(v.total), 0, 99),
                avgFit: Math.round(v.seq.reduce((s, f) => s + f.score, 0) / N),
                years,
                nSum,
                families: new Set(cs.map(c => c.family)).size,
                legumes: cs.filter(c => c.nFixation).length,
                irrigation: Math.round(v.seq.reduce((s, f) => s + f.irrigationNeed, 0) / N / 10) * 10,
            };
        }

        const api = { fitCrop, rankCrops, pairScore, planRotation, suggestCover, windowMonths, byId, monthName, label };
        return api;
    }

    if (typeof module === "object" && module.exports) {
        const d = require("./crops.js");
        module.exports = build(d.cropsData, d);
    } else {
        root.Rotation = build(cropsData, { SOIL_LABELS, DISEASE_LABELS, MONTH_NAMES });
    }
})(typeof window !== "undefined" ? window : globalThis);
