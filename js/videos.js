/* ==================================================
   PAUSAR VIDEOS QUE YA NO SE VEN
   Un video se pausa solo cuando deja de verse: al cerrar su
   sección, al abrir otra tarjeta o al bajar la página.
   Sirve para videos propios (<video>) y de YouTube.
   Los de YouTube necesitan "?enablejsapi=1" al final del enlace /embed/.
   ================================================== */
(function () {

    if (!("IntersectionObserver" in window)) return;

    function pausar(el) {
        if (el.tagName === "VIDEO") {
            if (!el.paused) el.pause();
        } else if (el.contentWindow) {
            el.contentWindow.postMessage(
                JSON.stringify({ event: "command", func: "pauseVideo", args: [] }), "*");
        }
    }

    // Una sección cerrada mide 0 de alto y una tarjeta escondida no se
    // muestra: en los dos casos el video cuenta como "no visible"
    var vigia = new IntersectionObserver(function (cambios) {
        cambios.forEach(function (c) {
            if (!c.isIntersecting) pausar(c.target);
        });
    });

    document.querySelectorAll('video, iframe[src*="youtube.com/embed/"], iframe[data-src*="youtube.com/embed/"]')
        .forEach(function (el) { vigia.observe(el); });

    // Al darle play a uno, se pausan los demás
    document.addEventListener("play", function (e) {
        document.querySelectorAll("video").forEach(function (v) {
            if (v !== e.target) pausar(v);
        });
        document.querySelectorAll('iframe[src*="youtube.com/embed/"]').forEach(pausar);
    }, true);

    window.addEventListener("message", function (e) {
        if (!/youtube(-nocookie)?\.com$/.test(e.origin.replace(/^https?:\/\/(www\.)?/, ""))) return;
        var datos;
        try { datos = JSON.parse(e.data); } catch (err) { return; }
        // YouTube avisa "1" cuando un video empieza a reproducirse
        var estado = datos && datos.info && datos.info.playerState;
        if (datos.event !== "onStateChange" && estado === undefined) return;
        if (estado !== 1 && datos.info !== 1) return;
        document.querySelectorAll("video").forEach(pausar);
        document.querySelectorAll('iframe[src*="youtube.com/embed/"]').forEach(function (f) {
            if (f.contentWindow !== e.source) pausar(f);
        });
    });

    // Pide a cada video de YouTube que avise cuando empieza a reproducirse
    function escuchar(f) {
        if (!f.contentWindow) return;
        f.contentWindow.postMessage(JSON.stringify({ event: "listening", id: f.title }), "*");
    }
    document.querySelectorAll('iframe[src*="youtube.com/embed/"], iframe[data-src*="youtube.com/embed/"]')
        .forEach(function (f) {
            f.addEventListener("load", function () { escuchar(f); });
            escuchar(f);
        });

})();
