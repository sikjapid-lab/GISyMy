/* js/modules/weather.js
 * ماژول هواشناسی کامل:
 *   ۱) کلیک روی هر نقطه از نقشه دو یا سه بعدی → پاپ‌آپ وضعیت جوی لحظه‌ای + پیش‌بینی ۷ روزه + وضعیت دریا/امواج
 *   ۲) رادار بارش زنده (RainViewer - بدون نیاز به کلید)
 *   ۳) نقشه‌های ویژه هواشناسی بر اساس پارامترهای جوی (ابر/دما/بارش/باد/فشار) از OpenWeatherMap با کلید کاربر
 * داده‌های آب‌وهوا و دریا از سرویس رایگان و بدون کلید Open-Meteo دریافت می‌شوند تا پیش‌بینی چندروزه
 * همیشه در دسترس باشد؛ لایه‌های کاشی ویژه (تصویری) نیازمند کلید OWM هستند.
 */
import { linkMarkerAndEntity, onGlobeClick3D } from '../map.js';

let rainViewerLayer2D = null;
let rainViewerLayer3D = null;

const owmLayers2D = {};
const owmLayers3D = {};

let weatherMarker2D = null;
let weatherEntity3D = null;

const WEATHER_CODES = {
    0: { icon: 'fa-sun', desc: 'صاف' },
    1: { icon: 'fa-cloud-sun', desc: 'عمدتاً صاف' },
    2: { icon: 'fa-cloud-sun', desc: 'کمی ابری' },
    3: { icon: 'fa-cloud', desc: 'ابری' },
    45: { icon: 'fa-smog', desc: 'مه' },
    48: { icon: 'fa-smog', desc: 'مه یخ‌زده' },
    51: { icon: 'fa-cloud-rain', desc: 'نم‌نم باران سبک' },
    53: { icon: 'fa-cloud-rain', desc: 'نم‌نم باران متوسط' },
    55: { icon: 'fa-cloud-rain', desc: 'نم‌نم باران شدید' },
    56: { icon: 'fa-cloud-rain', desc: 'نم‌نم باران یخ‌زده' },
    57: { icon: 'fa-cloud-rain', desc: 'نم‌نم باران یخ‌زده شدید' },
    61: { icon: 'fa-cloud-showers-heavy', desc: 'باران سبک' },
    63: { icon: 'fa-cloud-showers-heavy', desc: 'باران متوسط' },
    65: { icon: 'fa-cloud-showers-heavy', desc: 'باران شدید' },
    66: { icon: 'fa-cloud-showers-heavy', desc: 'باران یخ‌زده سبک' },
    67: { icon: 'fa-cloud-showers-heavy', desc: 'باران یخ‌زده شدید' },
    71: { icon: 'fa-snowflake', desc: 'برف سبک' },
    73: { icon: 'fa-snowflake', desc: 'برف متوسط' },
    75: { icon: 'fa-snowflake', desc: 'برف شدید' },
    77: { icon: 'fa-snowflake', desc: 'دانه‌های برف' },
    80: { icon: 'fa-cloud-showers-heavy', desc: 'رگبار سبک' },
    81: { icon: 'fa-cloud-showers-heavy', desc: 'رگبار متوسط' },
    82: { icon: 'fa-cloud-showers-heavy', desc: 'رگبار شدید' },
    85: { icon: 'fa-snowflake', desc: 'رگبار برف سبک' },
    86: { icon: 'fa-snowflake', desc: 'رگبار برف شدید' },
    95: { icon: 'fa-bolt', desc: 'رعدوبرق' },
    96: { icon: 'fa-cloud-bolt', desc: 'رعدوبرق همراه با تگرگ سبک' },
    99: { icon: 'fa-cloud-bolt', desc: 'رعدوبرق همراه با تگرگ شدید' }
};

function wxInfo(code) {
    return WEATHER_CODES[code] || { icon: 'fa-cloud-question', desc: 'نامشخص' };
}

export function initWeatherModule(map2D, viewer3D) {
    const chkPinMode = document.getElementById('chk-weather-pin-mode');
    const chkRain = document.getElementById('chk-weather-radar');
    const infoBox = document.getElementById('weather-info-box');

    // ------------------------------------------------------------------
    // ۱) رادار بارش زنده RainViewer (بدون نیاز به کلید)
    // ------------------------------------------------------------------
    chkRain?.addEventListener('change', async (e) => {
        if (e.target.checked) {
            try {
                const res = await fetch('https://api.rainviewer.com/public/weather-maps.json');
                const data = await res.json();
                if (data.radar && data.radar.past && data.radar.past.length > 0) {
                    const latest = data.radar.past[data.radar.past.length - 1].path;
                    const tileUrl = `https://tilecache.rainviewer.com${latest}/256/{z}/{x}/{y}/2/1_1.png`;

                    rainViewerLayer2D = L.tileLayer(tileUrl, { opacity: 0.6 }).addTo(map2D);
                    if (viewer3D) {
                        rainViewerLayer3D = viewer3D.imageryLayers.addImageryProvider(
                            new Cesium.UrlTemplateImageryProvider({ url: tileUrl, maximumLevel: 18 })
                        );
                        rainViewerLayer3D.alpha = 0.6;
                    }
                }
            } catch (err) {
                console.error("خطا در بارگذاری رادار بارش:", err);
            }
        } else {
            if (rainViewerLayer2D) map2D.removeLayer(rainViewerLayer2D);
            rainViewerLayer2D = null;
            if (viewer3D && rainViewerLayer3D) viewer3D.imageryLayers.remove(rainViewerLayer3D);
            rainViewerLayer3D = null;
        }
    });

    // ------------------------------------------------------------------
    // ۲) نقشه‌های ویژه هواشناسی OpenWeatherMap (نیازمند کلید کاربر)
    // ------------------------------------------------------------------
    const owmMapDefs = [
        { chk: 'chk-weather-clouds', layer: 'clouds_new' },
        { chk: 'chk-weather-temp', layer: 'temp_new' },
        { chk: 'chk-weather-precip', layer: 'precipitation_new' },
        { chk: 'chk-weather-wind', layer: 'wind_new' },
        { chk: 'chk-weather-pressure', layer: 'pressure_new' }
    ];

    owmMapDefs.forEach(def => {
        const checkbox = document.getElementById(def.chk);
        checkbox?.addEventListener('change', (e) => toggleOwmLayer(def.layer, e.target.checked, checkbox, map2D, viewer3D, infoBox));
    });

    // ------------------------------------------------------------------
    // ۳) کلیک روی نقشه → استعلام کامل هواشناسی محل کلیک‌شده
    // ------------------------------------------------------------------
    map2D.on('click', (e) => {
        if (chkPinMode?.checked) {
            queryAndShowWeather(e.latlng.lat, e.latlng.lng, map2D, viewer3D, infoBox);
        }
    });

    // ثبت شنونده کلیک روی نقاط آزاد کره سه‌بعدی (بدون نماد) برای همان قابلیت در پنل سه‌بعدی
    onGlobeClick3D((lat, lng) => {
        if (chkPinMode?.checked) {
            queryAndShowWeather(lat, lng, map2D, viewer3D, infoBox);
        }
    });
}

function toggleOwmLayer(layerKey, enabled, checkboxEl, map2D, viewer3D, infoBox) {
    if (enabled) {
        const key = localStorage.getItem('apiOwm') || '';
        if (!key) {
            if (infoBox) infoBox.innerHTML = '⚠️ برای فعال‌سازی نقشه‌های ویژه هواشناسی، ابتدا کلید OpenWeatherMap را در بخش «۸. تنظیمات و کلیدهای API» وارد و ذخیره کنید.';
            checkboxEl.checked = false;
            return;
        }
        const url = `https://tile.openweathermap.org/map/${layerKey}/{z}/{x}/{y}.png?appid=${key}`;
        owmLayers2D[layerKey] = L.tileLayer(url, { opacity: 0.55, maxZoom: 19 }).addTo(map2D);
        if (viewer3D) {
            owmLayers3D[layerKey] = viewer3D.imageryLayers.addImageryProvider(
                new Cesium.UrlTemplateImageryProvider({ url, maximumLevel: 19 })
            );
            owmLayers3D[layerKey].alpha = 0.55;
        }
    } else {
        if (owmLayers2D[layerKey]) { map2D.removeLayer(owmLayers2D[layerKey]); delete owmLayers2D[layerKey]; }
        if (viewer3D && owmLayers3D[layerKey]) { viewer3D.imageryLayers.remove(owmLayers3D[layerKey]); delete owmLayers3D[layerKey]; }
    }
}

async function queryAndShowWeather(lat, lng, map2D, viewer3D, infoBox) {
    if (infoBox) infoBox.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> در حال دریافت اطلاعات جوی و دریایی نقطه انتخاب‌شده...';

    const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}` +
        `&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code,surface_pressure` +
        `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto&forecast_days=7`;
    const marineUrl = `https://marine-api.open-meteo.com/v1/marine?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}` +
        `&daily=wave_height_max,wave_period_max,wind_wave_height_max&timezone=auto&forecast_days=5`;

    let forecastData = null, marineData = null;
    try {
        const res = await fetch(forecastUrl);
        forecastData = await res.json();
    } catch (err) {
        console.error("خطا در دریافت اطلاعات هواشناسی:", err);
    }

    try {
        const res = await fetch(marineUrl);
        const json = await res.json();
        if (json && json.daily && Array.isArray(json.daily.wave_height_max) && json.daily.wave_height_max.some(v => v !== null)) {
            marineData = json;
        }
    } catch (err) {
        // نقطه انتخاب‌شده احتمالاً روی خشکی است؛ داده دریایی موجود نیست
        marineData = null;
    }

    if (!forecastData || !forecastData.current) {
        if (infoBox) infoBox.innerHTML = 'خطا در دریافت اطلاعات هواشناسی این نقطه.';
        return;
    }

    if (infoBox) {
        infoBox.innerHTML = `آخرین استعلام: <b>${lat.toFixed(3)}, ${lng.toFixed(3)}</b> — <b>${forecastData.current.temperature_2m}°C</b>, ${wxInfo(forecastData.current.weather_code).desc}`;
    }

    renderWeatherResult(lat, lng, forecastData, marineData, map2D, viewer3D);
}

function buildForecastCardsHtml(daily) {
    let html = '<div class="wx-forecast">';
    for (let i = 0; i < daily.time.length; i++) {
        const info = wxInfo(daily.weather_code[i]);
        const dateLabel = new Date(daily.time[i]).toLocaleDateString('fa-IR', { weekday: 'short', day: 'numeric' });
        html += `<div class="wx-day">
            <div>${dateLabel}</div>
            <i class="fa-solid ${info.icon}" style="font-size:1.1rem;margin:3px 0;"></i>
            <div>${Math.round(daily.temperature_2m_max[i])}° / ${Math.round(daily.temperature_2m_min[i])}°</div>
        </div>`;
    }
    html += '</div>';
    return html;
}

function buildMarineHtml(marineData) {
    if (!marineData) {
        return '<div class="wx-marine na"><i class="fa-solid fa-water"></i> داده دریایی/امواج برای این نقطه در دسترس نیست (احتمالاً خشکی).</div>';
    }
    const d = marineData.daily;
    let rows = '';
    for (let i = 0; i < Math.min(3, d.time.length); i++) {
        const dateLabel = new Date(d.time[i]).toLocaleDateString('fa-IR', { weekday: 'short', day: 'numeric' });
        rows += `${dateLabel}: ارتفاع موج <b>${d.wave_height_max[i] ?? '—'}m</b>، دوره تناوب <b>${d.wave_period_max[i] ?? '—'}s</b><br>`;
    }
    return `<div class="wx-marine"><i class="fa-solid fa-water"></i> <b>پیش‌بینی وضعیت دریا و امواج:</b><br>${rows}</div>`;
}

function buildWeatherPopupHtml(lat, lng, forecastData, marineData, dark) {
    const c = forecastData.current;
    const info = wxInfo(c.weather_code);
    return `
    <div class="wx-popup ${dark ? 'wx-dark' : ''}">
        <h4><i class="fa-solid fa-location-dot"></i> ${lat.toFixed(3)}°, ${lng.toFixed(3)}°</h4>
        <div class="wx-current">
            <i class="fa-solid ${info.icon}" style="font-size:2rem;color:#f59e0b;"></i>
            <div>
                <div class="wx-temp">${Math.round(c.temperature_2m)}°C</div>
                <div style="font-size:0.75rem;">${info.desc}</div>
            </div>
        </div>
        <div class="wx-meta">
            رطوبت: <b>${c.relative_humidity_2m}%</b> | باد: <b>${c.wind_speed_10m} km/h</b> | فشار: <b>${Math.round(c.surface_pressure)} hPa</b>
        </div>
        ${buildForecastCardsHtml(forecastData.daily)}
        ${buildMarineHtml(marineData)}
    </div>`;
}

function renderWeatherResult(lat, lng, forecastData, marineData, map2D, viewer3D) {
    const html2D = buildWeatherPopupHtml(lat, lng, forecastData, marineData, false);
    const html3D = buildWeatherPopupHtml(lat, lng, forecastData, marineData, true);
    const info = wxInfo(forecastData.current.weather_code);

    // --- نشانگر ۲بعدی ---
    if (weatherMarker2D) {
        weatherMarker2D.setLatLng([lat, lng]);
    } else {
        weatherMarker2D = L.marker([lat, lng], {
            icon: L.divIcon({
                className: 'wx-marker-icon',
                html: `<i class="fa-solid ${info.icon}" style="font-size:22px;color:#f59e0b;text-shadow:0 0 4px #000;"></i>`,
                iconSize: [24, 24],
                iconAnchor: [12, 12]
            })
        }).addTo(map2D);
    }
    weatherMarker2D.bindPopup(html2D, { maxWidth: 280 }).openPopup();

    // --- موجودیت ۳بعدی ---
    if (viewer3D) {
        if (weatherEntity3D) viewer3D.entities.remove(weatherEntity3D);
        weatherEntity3D = viewer3D.entities.add({
            position: Cesium.Cartesian3.fromDegrees(lng, lat, 500),
            point: { pixelSize: 14, color: Cesium.Color.ORANGE, outlineColor: Cesium.Color.WHITE, outlineWidth: 2 },
            description: html3D
        });
        viewer3D.selectedEntity = weatherEntity3D;
        linkMarkerAndEntity(weatherMarker2D, weatherEntity3D, viewer3D);
    }
}
