/* js/modules/traffic.js */
let googleTrafficLayer2D = null;
let googleTrafficLayer3D = null;
let tomtomLayer2D = null;
let tomtomLayer3D = null;

export function initTrafficModule(map2D, viewer3D) {
    const chkGoogle = document.getElementById('chk-traffic-google');
    const chkTomTom = document.getElementById('chk-traffic-tomtom');
    const infoBox = document.getElementById('traffic-info-box');

    chkGoogle?.addEventListener('change', (e) => {
        const url = 'https://mt1.google.com/vt/lyrs=m,traffic&x={x}&y={y}&z={z}';
        if (e.target.checked) {
            googleTrafficLayer2D = L.tileLayer(url, { maxZoom: 21, opacity: 0.7 }).addTo(map2D);
            if (viewer3D) {
                googleTrafficLayer3D = viewer3D.imageryLayers.addImageryProvider(
                    new Cesium.UrlTemplateImageryProvider({ url, maximumLevel: 21 })
                );
                googleTrafficLayer3D.alpha = 0.7;
            }
        } else {
            if (googleTrafficLayer2D) { map2D.removeLayer(googleTrafficLayer2D); googleTrafficLayer2D = null; }
            if (viewer3D && googleTrafficLayer3D) { viewer3D.imageryLayers.remove(googleTrafficLayer3D); googleTrafficLayer3D = null; }
        }
    });

    chkTomTom?.addEventListener('change', (e) => {
        if (e.target.checked) {
            const key = localStorage.getItem('apiTomTom') || '';
            if (!key) {
                if (infoBox) infoBox.innerHTML = '⚠️ برای فعال‌سازی ترافیک TomTom ابتدا کلید API را در بخش «۸. تنظیمات و کلیدهای API» وارد و ذخیره کنید.';
                e.target.checked = false;
                return;
            }
            const url = `https://api.tomtom.com/traffic/map/4/tile/flow/relative0/{z}/{x}/{y}.png?key=${key}`;
            tomtomLayer2D = L.tileLayer(url, { maxZoom: 22, opacity: 0.8 }).addTo(map2D);
            if (viewer3D) {
                tomtomLayer3D = viewer3D.imageryLayers.addImageryProvider(
                    new Cesium.UrlTemplateImageryProvider({ url, maximumLevel: 22 })
                );
                tomtomLayer3D.alpha = 0.8;
            }
            if (infoBox) infoBox.innerHTML = 'ترافیک زنده TomTom روی هر دو نقشه فعال شد.';
        } else {
            if (tomtomLayer2D) { map2D.removeLayer(tomtomLayer2D); tomtomLayer2D = null; }
            if (viewer3D && tomtomLayer3D) { viewer3D.imageryLayers.remove(tomtomLayer3D); tomtomLayer3D = null; }
            if (infoBox) infoBox.innerHTML = 'برای فعال‌سازی ترافیک TomTom نیاز به کلید API معتبر در بخش تنظیمات دارید.';
        }
    });
}
