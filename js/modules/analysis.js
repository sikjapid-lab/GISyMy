/**
 * ماژول تحلیل شعاع دیدگاه/پوشش عملیاتی: با کلیک روی نقشه، دایره‌ای به شعاع
 * دلخواه رسم می‌شود که در نقشه سه‌بعدی نیز به‌طور خودکار (و قابل پاک‌سازی همزمان) نمایش داده می‌شود.
 */
import { registerDrawnLayer } from '../map.js';

export function initAnalysisModule(map2D, viewer3D, drawnItems) {
    const btnBuffer = document.getElementById('btn-draw-buffer');
    const infoBox = document.getElementById('analysis-info-box');

    let waitingForClick = false;

    btnBuffer?.addEventListener('click', () => {
        waitingForClick = true;
        if (infoBox) infoBox.innerHTML = 'مرکز شعاع پوشش/دیدگاه را روی نقشه کلیک کنید...';
    });

    map2D.on('click', (e) => {
        if (!waitingForClick) return;
        waitingForClick = false;

        const radius = parseFloat(document.getElementById('input-buffer-radius').value) || 5000;
        const circle = L.circle(e.latlng, {
            radius: radius,
            color: '#06b6d4',
            fillColor: '#06b6d4',
            fillOpacity: 0.25,
            weight: 2
        }).addTo(drawnItems);

        circle.bindPopup(`<b>شعاع دیدگاه / پوشش:</b> ${(radius / 1000).toFixed(2)} کیلومتر`).openPopup();
        registerDrawnLayer(circle, 'circle', viewer3D);

        if (infoBox) {
            infoBox.innerHTML = `✅ دایره پوشش به شعاع ${(radius / 1000).toFixed(2)} کیلومتر در مختصات (${e.latlng.lat.toFixed(4)}, ${e.latlng.lng.toFixed(4)}) روی هر دو نقشه رسم شد.`;
        }
    });
}
