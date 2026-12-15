/* ==================================================
   BUSCADOR DE COGNITIVA
   Lee el contenido de las páginas de la lista PAGINAS y busca en él.
   Si creas una página nueva, agrégala a la lista y ya aparecerá en
   los resultados. No hay que actualizar nada más.
   ================================================== */
(function () {

    var PAGINAS = [
        { url: "index.html",                   nombre: "Teorías del Desarrollo" },
        { url: "caso_tema_2.html",             nombre: "Desarrollo Moral y competencias ciudadanas" },
        { url: "desarrollo_del_lenguaje.html", nombre: "Desarrollo del lenguaje" },
        { url: "page-about.html",              nombre: "Nosotras" }
    ];

    var MAX_RESULTADOS = 30;

    var bloque = document.querySelector(".search-block");
    if (!bloque) return;

    var form = bloque.querySelector(".search-form"),
        campo = bloque.querySelector(".search-field"),
        cerrar = bloque.querySelector(".search-close"),
        abrir = document.querySelector(".search-trigger"),
        actual = decodeURIComponent(location.pathname.split("/").pop()) || "index.html";

    var caja = document.createElement("div");
    caja.className = "bus-caja";
    caja.setAttribute("aria-live", "polite");
    bloque.appendChild(caja);

    campo.setAttribute("placeholder", "Buscar...");


    /* ---------- Texto ---------- */

    function limpiar(t) {
        return t.normalize("NFC").replace(/\s+/g, " ").trim();
    }

    // Quita tildes y mayúsculas sin cambiar el largo del texto,
    // para poder resaltar la palabra en el texto original
    function plano(t) {
        return Array.prototype.map.call(t, function (c) {
            var s = c.normalize("NFD").charAt(0).toLowerCase();
            return s.length === 1 ? s : c;
        }).join("");
    }

    // Documento aparte: copiar aquí no vuelve a cargar videos ni imágenes
    var aparte = document.implementation.createHTMLDocument("");

    function textoSin(el, quitar) {
        var copia = aparte.importNode(el, true);
        copia.querySelectorAll("script, style, video, .vd-espera, .cx, .qz, " + quitar).forEach(function (x) {
            x.remove();
        });
        return limpiar(copia.textContent);
    }

    function textoDe(el, selector) {
        var x = el.querySelector(selector);
        return x ? limpiar(x.textContent) : "";
    }


    /* ---------- Leer el contenido de una página ---------- */

    function leer(doc, pagina) {
        var lista = [], main = doc.querySelector("main");
        if (!main) return lista;

        function agregar(titulo, ruta, texto, destino) {
            if (!texto) return;
            lista.push({
                pagina: pagina, titulo: titulo, ruta: ruta, texto: texto, destino: destino,
                tituloPlano: plano(titulo + " " + ruta), textoPlano: plano(texto)
            });
        }

        agregar(textoDe(main, "h1") || pagina.nombre, "", textoSin(main, ".tc-card, .src-section"), "general");

        main.querySelectorAll(".tc-card").forEach(function (card, i) {
            var tituloEl = card.querySelector(".tc-title").cloneNode(true),
                edad = tituloEl.querySelector(".tc-edad");
            if (edad) edad.remove();
            var titulo = limpiar(tituloEl.textContent);

            agregar(titulo, "", textoSin(card, ".ac-item, .tc-body, .tc-num"), "" + i);

            card.querySelectorAll(".ac-item").forEach(function (item, j) {
                agregar(textoDe(item, ".ac-name"), titulo, textoSin(item, ".ac-head"), i + "-" + j);
            });
        });

        main.querySelectorAll(".src-section").forEach(function (s) {
            if (!s.closest(".tc-card")) agregar("Fuentes consultadas", "", textoSin(s, ".src-toggle"), "fuentes");
        });

        return lista;
    }

    var carga = null, faltanPaginas = false;

    function cargar() {
        if (!carga) {
            carga = Promise.all(PAGINAS.map(function (p) {
                if (p.url === actual) return leer(document, p);
                return fetch(p.url)
                    .then(function (r) {
                        if (!r.ok) throw new Error(r.status);
                        return r.text();
                    })
                    .then(function (html) {
                        return leer(new DOMParser().parseFromString(html, "text/html"), p);
                    })
                    .catch(function () { faltanPaginas = true; return []; });
            })).then(function (listas) {
                return Array.prototype.concat.apply([], listas);
            });
        }
        return carga;
    }


    /* ---------- Buscar ---------- */

    function buscar(entradas, palabras) {
        return entradas.map(function (e) {
            var puntos = 0;
            var todas = palabras.every(function (p) {
                var enTitulo = e.tituloPlano.indexOf(p) >= 0,
                    veces = e.textoPlano.split(p).length - 1;
                puntos += (enTitulo ? 10 : 0) + Math.min(veces, 5);
                return enTitulo || veces > 0;
            });
            if (e.destino === "fuentes") puntos -= 8;
            return { e: e, puntos: todas ? puntos : null };
        }).filter(function (r) {
            return r.puntos !== null;
        }).sort(function (a, b) {
            return b.puntos - a.puntos;
        });
    }

    // Escribe el texto en el elemento con las palabras resaltadas
    function resaltar(el, texto, palabras) {
        var base = plano(texto), i = 0;
        while (i < texto.length) {
            var pos = -1, largo = 0;
            palabras.forEach(function (p) {
                var k = base.indexOf(p, i);
                if (k >= 0 && (pos < 0 || k < pos || (k === pos && p.length > largo))) { pos = k; largo = p.length; }
            });
            if (pos < 0) break;
            el.appendChild(document.createTextNode(texto.slice(i, pos)));
            var m = document.createElement("mark");
            m.textContent = texto.slice(pos, pos + largo);
            el.appendChild(m);
            i = pos + largo;
        }
        el.appendChild(document.createTextNode(texto.slice(i)));
    }

    function fragmento(e, palabras) {
        var pos = -1;
        palabras.forEach(function (p) {
            var k = e.textoPlano.indexOf(p);
            if (k >= 0 && (pos < 0 || k < pos)) pos = k;
        });
        var ini = Math.max(0, pos - 70);
        if (ini > 0) ini = e.texto.indexOf(" ", ini) + 1;
        var fin = Math.min(e.texto.length, ini + 190);
        if (fin < e.texto.length) fin = Math.max(e.texto.lastIndexOf(" ", fin), ini + 100);
        return (ini > 0 ? "… " : "") + e.texto.slice(ini, fin) + (fin < e.texto.length ? " …" : "");
    }

    function crear(tag, clase, texto) {
        var el = document.createElement(tag);
        el.className = clase;
        if (texto) el.textContent = texto;
        return el;
    }

    function pintar(resultados, palabras, consulta) {
        caja.textContent = "";
        caja.scrollTop = 0;

        var n = resultados.length;
        caja.appendChild(crear("p", "bus-total",
            n === 0 ? "No encontramos nada para “" + consulta + "”. Prueba con otra palabra."
            : n === 1 ? "1 resultado"
            : n > MAX_RESULTADOS ? "Mostrando los " + MAX_RESULTADOS + " mejores de " + n + " resultados"
            : n + " resultados"));

        if (faltanPaginas) {
            caja.appendChild(crear("p", "bus-aviso", location.protocol === "file:"
                ? "Estás viendo el archivo desde tu computador: aquí solo se busca en esta página. Publicado en internet busca en todas."
                : "No se pudieron revisar todas las páginas. Recarga e inténtalo de nuevo."));
        }

        resultados.slice(0, MAX_RESULTADOS).forEach(function (r) {
            var e = r.e, a = crear("a", "bus-item");
            a.href = e.pagina.url + "#ir=" + e.destino + "&q=" + encodeURIComponent(palabras[0]);
            a.appendChild(crear("span", "bus-ruta", e.pagina.nombre + (e.ruta ? " › " + e.ruta : "")));
            var t = crear("strong", "bus-titulo");
            resaltar(t, e.titulo, palabras);
            a.appendChild(t);
            var f = crear("span", "bus-texto");
            resaltar(f, fragmento(e, palabras), palabras);
            a.appendChild(f);

            a.addEventListener("click", function (ev) {
                if (e.pagina.url !== actual || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
                ev.preventDefault();
                cerrar.click();
                irA(e.destino, palabras[0]);
            });
            caja.appendChild(a);
        });
    }

    function actualizar() {
        var consulta = limpiar(campo.value),
            palabras = plano(consulta).split(" ").filter(function (p) { return p.length > 1; });

        bloque.classList.toggle("bus-activo", palabras.length > 0);
        if (!palabras.length) { caja.textContent = ""; return; }

        if (!caja.firstChild) caja.appendChild(crear("p", "bus-total", "Buscando…"));

        cargar().then(function (entradas) {
            if (limpiar(campo.value) !== consulta) return; // ya escribió otra cosa
            pintar(buscar(entradas, palabras), palabras, consulta);
        });
    }


    /* ---------- Ir al resultado ---------- */

    function mostrar(el) {
        el.classList.add("bus-destello"); // antes del scroll: deja un margen arriba
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        setTimeout(function () { el.classList.remove("bus-destello"); }, 2600);
    }

    function irA(destino, palabra) {
        var main = document.querySelector("main"), m = /^(\d+)(?:-(\d+))?$/.exec(destino);

        if (m) {
            var card = main.querySelectorAll(".tc-card")[+m[1]];
            if (!card) return;

            if (!card.classList.contains("abierta")) {
                var otra = main.querySelector(".tc-card.abierta");
                if (otra) otra.querySelector(".tc-btn").click();
                card.querySelector(".tc-btn").click();
            }
            if (m[2] === undefined) return;

            var item = card.querySelectorAll(".ac-item")[+m[2]];
            if (!item) return;
            if (!item.classList.contains("open")) item.querySelector(".ac-head").click();
            setTimeout(function () { mostrar(item); }, 700); // espera a que termine de abrirse
            return;
        }

        if (destino === "fuentes") {
            var boton = document.getElementById("src-toggle");
            if (!boton) return;
            if (boton.getAttribute("aria-expanded") !== "true") boton.click();
            setTimeout(function () { mostrar(boton.parentNode); }, 300);
            return;
        }

        // Texto fuera de las tarjetas: va al primer párrafo que tenga la palabra
        var parrafos = Array.prototype.filter.call(main.querySelectorAll("h1, h2, h3, h4, p, li"), function (x) {
            return !x.closest(".tc-card, .src-section") && plano(limpiar(x.textContent)).indexOf(palabra) >= 0;
        });
        if (parrafos.length) mostrar(parrafos[0]);
    }

    // Al llegar desde otra página: index.html#ir=0-2&q=palabra
    window.addEventListener("load", function () {
        var m = /^#ir=([\w-]+)(?:&q=(.*))?$/.exec(location.hash);
        if (!m) return;
        var palabra = "";
        try { palabra = decodeURIComponent(m[2] || ""); } catch (e) {}
        try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
        setTimeout(function () { irA(m[1], palabra); }, 600);
    });


    /* ---------- Eventos ---------- */

    var espera;
    campo.addEventListener("input", function () {
        clearTimeout(espera);
        espera = setTimeout(actualizar, 150);
    });

    form.addEventListener("submit", function (e) {
        e.preventDefault();
        actualizar();
    });

    // Enter "pulsa" el botón de enviar: que eso no cierre el buscador
    form.querySelector(".search-submit").addEventListener("click", function (e) { e.stopPropagation(); });

    if (abrir) abrir.addEventListener("click", cargar);

    // Un clic en los resultados no debe cerrar el buscador
    caja.addEventListener("click", function (e) { e.stopPropagation(); });

    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && document.body.classList.contains("search-is-visible")) cerrar.click();
    });

})();
