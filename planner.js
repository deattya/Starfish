//карта
const map = L.map('map', {
    center: [20, 0],
    zoom: 1
});

// Search Bar ˙𐃷˙ doesn't work anymore... 
const streets = L.tileLayer(
  'https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=FuWUv6um24SnX2KxQh2e',
  {
    attribution:
      '&copy; <a href="https://www.maptiler.com/copyright/">MapTiler</a> &copy; OpenStreetMap contributors'
  }
).addTo(map);
new L.Control.Geocoder().addTo(map);

const satellite = L.tileLayer('https://api.maptiler.com/maps/satellite-v4/{z}/{x}/{y}.jpg?key=FuWUv6um24SnX2KxQh2e', {
    attribution: '<a href="https://www.maptiler.com/copyright/" target="_blank">&copy; MapTiler</a> <a href="https://www.openstreetmap.org/copyright" target="_blank">&copy; OpenStreetMap contributors</a>'
}).addTo(map);

const ndvi = L.tileLayer('https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Aqua_L3_NDVI_16Day/default/{time}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.png', {
    attribution: '&copy; NASA GIBS',
    minZoom: 1,
    maxZoom: 9,
    format: 'image/png',
    opacity: 0.8,
    time: '2026-10-01' 
});

const floodRisk = L.tileLayer('https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Combined_Flood_2-Day/default/{time}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.png', {
    attribution: '&copy; NASA GIBS',
    minZoom: 1,
    maxZoom: 9,
    noWrap: true,      
    opacity: 0.1, // SHE'S UGLYY UGH
    time: '2026-10-01' 
});

const landCover = L.tileLayer('https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_L3_EVI_16Day/default/{time}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.png', {
    attribution: '&copy; NASA GIBS',
    minZoom: 1,
    maxZoom: 9,
    format: 'image/png',
    opacity: 0.7,
    noWrap: true,
    time: '2026-10-01'
});

const baseMaps = {
    "MapTiler": satellite,
};

const overlayMaps = {
    "Crop Health(NDVI)": ndvi,
    "Enhanced Vegetation(EVI)": landCover,
    "Flood Risks": floodRisk,
};

const layerControl = L.control.layers(baseMaps, overlayMaps,  {position: 'topright'}).addTo(map);
//рисовка с того файла draw.js
const drawnItems = new L.FeatureGroup();
map.addLayer(drawnItems);

const drawControl = new L.Control.Draw({
    edit: {
        featureGroup: drawnItems
    },
    draw: {
        polygon: true,
        polyline: true,
        rectangle: true,
        circle: true,
        marker: true
    }
});
map.addControl(drawControl);
let currentLayer = null;

map.on('draw:created', function(event) {
    drawnItems.clearLayers();
    currentLayer = event.layer;
    drawnItems.addLayer(currentLayer);
    document.getElementById('analyze-btn').disabled = false;
    document.getElementById('hint').textContent = 'Ділянка обрана. Натисніть «Аналізувати».';
});


// NASA POWER API
async function fetchClimateData(lat, lon, startDate, endDate) {
    // Параметры для сельского хозяйства: температура, осадки, влажность, солнечная радиация
    const params = 'T2M,PRECTOTCORR,RH2M,ALLSKY_SFC_SW_DWN';
    const url = `https://power.larc.nasa.gov/api/temporal/daily/point?parameters=${params}&community=AG&longitude=${lon}&latitude=${lat}&start=${startDate}&end=${endDate}&format=JSON`;
    
    const response = await fetch(url);
    if (!response.ok) throw new Error('Ошибка NASA POWER API');
    const data = await response.json();
    return data.properties.parameter;
}
// Вычисление климатических показателей
function computeClimateStats(parameter) {
    const t2m = Object.values(parameter.T2M).filter(v => v !== -999);
    const precip = Object.values(parameter.PRECTOTCORR).filter(v => v !== -999);
    
    const avgTemp = t2m.reduce((a, b) => a + b, 0) / t2m.length;
    const totalPrecip = precip.reduce((a, b) => a + b, 0);
    
    //(дни с T > 5°C)
    const growingDays = t2m.filter(v => v > 5).length;
    
    const radiation = Object.values(parameter.ALLSKY_SFC_SW_DWN).filter(v => v !== -999);
    const avgRad = radiation.reduce((a, b) => a + b, 0) / radiation.length;
    const aridityIndex = totalPrecip / (avgRad * 100 + 1); 
    
    return { avgTemp, totalPrecip, growingDays, aridityIndex };
}

// рекомендации логика
function recommendRotation(climate, userPrefs) {
    const { avgTemp, totalPrecip, growingDays, aridityIndex } = climate;
    const { soil, irrigation, priority } = userPrefs;
    
    // Определение водного режима участка
    let waterAvailability;
    if (irrigation === 'full') waterAvailability = 'high';
    else if (irrigation === 'limited') waterAvailability = 'medium';
    else waterAvailability = totalPrecip > 600 ? 'medium' : 'low';
    
    // Фильтрация и оценка культур
    const scored = cropsData.map(crop => {
        let score = 0;
        let reasons = [];
        
        // 1. Температурное соответствие
        const tempMid = (crop.tempRange[0] + crop.tempRange[1]) / 2;
        const tempDiff = Math.abs(avgTemp - tempMid);
        if (tempDiff < 5) { score += 30; reasons.push('добре підходить по температурі'); }
        else if (tempDiff < 10) score += 15;
        else score -= 10;
        
        // 2 Водное соответствие
        const waterMap = { 'низька': 1, 'середня': 2, 'висока': 3, 'дуже висока': 4 };
        const cropWater = waterMap[crop.waterNeed] || 2;
        if (waterAvailability === 'low' && cropWater <= 1) { score += 25; reasons.push('низька потреба у воді'); }
        else if (waterAvailability === 'low' && cropWater >= 3) score -= 20;
        else if (waterAvailability === 'medium' && cropWater <= 2) score += 15;
        else if (waterAvailability === 'high') score += 10;
        
        //  3 Здоровье почвы
        if (crop.nFixation) { score += 20; reasons.push('фіксує азот'); }
        if (crop.rootDepth === 'глибока' || crop.rootDepth === 'дуже глибока') {
            score += 10; reasons.push('глибока коренева система');
        }
        
        // 4. Приоритет 
        if (priority === 'water' && crop.droughtTolerance >= 4) score += 15;
        if (priority === 'soil' && crop.nFixation) score += 10;
        if (priority === 'disease' && crop.rotationRisk === 'низький') score += 10;
        
        // 5. Адаптация к земле
        if (soil === 'sandy' && crop.droughtTolerance >= 3) score += 10;
        if (soil === 'clay' && crop.rootDepth === 'глубокая') score += 5;
        

        if (growingDays < 120 && crop.tempRange[0] < 10) score += 5;
        
        return { crop, score, reasons };
    }).filter(item => item.score > 0);
    
    scored.sort((a, b) => b.score - a.score);
    const topCrops = scored.slice(0, 5).map(s => s.crop);
    
    const sequences = [];
    for (let i = 0; i < Math.min(3, topCrops.length); i++) {
        const seq = [topCrops[i]];
        
        for (const c of cropsData) {
            if (seq.length >= 4) break;
            if (seq.some(s => s.name === c.name)) continue;
            if (seq[seq.length-1].type === c.type) continue; 
            seq.push(c);
        }
        sequences.push(seq);
    }
    
    return { sequences, topCrops, scored: scored.slice(0, 5) };
}

// Кнопки
document.getElementById('analyze-btn').addEventListener('click', async () => {
    if (!currentLayer) return;
    
    const btn = document.getElementById('analyze-btn');
    btn.disabled = true;
    btn.textContent = 'Завантаження...';
    
    try {
        const center = currentLayer.getBounds().getCenter();
        const endDate = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        const startDate = '20240101'; 
        
        const parameter = await fetchClimateData(center.lat, center.lng, startDate, endDate);
        const climate = computeClimateStats(parameter);
        
        // сводка
        document.getElementById('climate-summary').innerHTML = `
            <p>Середня температура: <strong>${climate.avgTemp.toFixed(1)} °C</strong></p>
            <p>Річні опади: <strong>${climate.totalPrecip.toFixed(0)} мм</strong></p>
            <p>Діб з T > 5°C: <strong>${climate.growingDays}</strong></p>
            <p>Індекс засухи: <strong>${climate.aridityIndex.toFixed(2)}</strong> ${climate.aridityIndex < 0.5 ? '(посушливо)' : '(помірно)'}</p>
        `;
        
        const prefs = {
            soil: document.getElementById('soil-type').value,
            irrigation: document.getElementById('irrigation').value,
            priority: document.getElementById('priority').value
        };
        
        // Рекомендации
        const result = recommendRotation(climate, prefs);
        
        let html = '';
        result.sequences.forEach((seq, i) => {
            html += `<div class="seq-card"><strong>Вариант ${i+1}:</strong> `;
            html += seq.map(c => c.name).join(' → ');
            html += '</div>';
        });
        
        // обоснование
        html += '<h5>Чому ці культури:</h5><ul>';
        result.scored.slice(0, 3).forEach(s => {
            html += `<li><strong>${s.crop.name}</strong>: ${s.reasons.slice(0, 2).join(', ')}</li>`;
        });
        html += '</ul>';
        
        document.getElementById('rotation-results').innerHTML = html;
        document.getElementById('results-panel').style.display = 'block';
        
    } catch (error) {
        alert('Помилка при завантаженні даних NASA: ' + error.message);
    } finally {
        btn.disabled = false;
        btn.textContent = 'Аналізувати ділянку';
    }
});
