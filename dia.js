/* Edecán · el día que se recorre con el scroll.
   Sin librerías y sin animaciones del navegador atadas al scroll:
   cada cuadro se calcula a mano a partir de cuánto bajó el visitante.
   Por eso anda igual en Chrome, Edge, Firefox y Safari, y con las
   animaciones de Windows apagadas (ahí las piezas aparecen sin deslizarse). */
(function () {
  'use strict';
  var mudados = [];
  try {
    var doc = document.documentElement;
    var dia = document.getElementById('dia');
    var escenario = document.getElementById('escenario');
    var isla = document.getElementById('isla');
    var cuerpo = document.getElementById('cuerpo');
    var relatos = document.getElementById('relatos');
    var reloj = document.getElementById('reloj');
    var islaHora = document.getElementById('islaHora');
    var horasNav = document.getElementById('horas');
    var fondo = document.getElementById('fondo');
    var avisos = [].slice.call(document.querySelectorAll('#avisos .aviso'));
    var tramos = [].slice.call(document.querySelectorAll('.tramo'));
    if (!dia || !escenario || !isla || tramos.length < 2) return;

    var quieto = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

    // Misma onda en cada visita: es "lo que dijiste", no ruido.
    function azar(semilla) {
      return function () {
        semilla |= 0; semilla = (semilla + 0x6d2b79f5) | 0;
        var t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    function minutos(hhmm) { var a = hhmm.split(':'); return (+a[0]) * 60 + (+a[1]); }
    function dos(n) { return (n < 10 ? '0' : '') + n; }
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

    // La pared según la hora, solo con los cuatro colores de la marca
    // (cobalto, noche, tinta y niebla como luz): amanece en noche con un
    // filo cobalto, al mediodía es cobalto pleno con luz de niebla, a las
    // 18 vuelve a noche y a las 23 queda en tinta. Es el día de verdad.
    var paleta = [
      ['#0E164A', '#0C1028', 'rgba(36,56,230,.55)'],
      ['#1a2a9e', '#0E164A', 'rgba(244,245,248,.16)'],
      ['#2135cc', '#0E164A', 'rgba(244,245,248,.24)'],
      ['#2438E6', '#192798', 'rgba(244,245,248,.30)'],
      ['#1d2ebd', '#0E164A', 'rgba(244,245,248,.18)'],
      ['#0E164A', '#0C1028', 'rgba(36,56,230,.50)'],
      ['#0C1028', '#0C1028', 'rgba(36,56,230,.22)']
    ];
    function hex(c) { return [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16)]; }
    function rgba(c) { var m = c.match(/[\d.]+/g); return [+m[0], +m[1], +m[2], +m[3]]; }
    function mezcla(a, b, t) { var r = []; for (var i = 0; i < a.length; i++) r.push(a[i] + (b[i] - a[i]) * t); return r; }
    var pal = paleta.map(function (p) { return [hex(p[0]), hex(p[1]), rgba(p[2])]; });

    // --- Mudanza: cada hora deja su texto y su pantalla en el escenario fijo.
    var datos = tramos.map(function (t, i) {
      var relato = t.querySelector('.relato');
      var pantalla = t.querySelector('.pantalla');
      mudados.push([t, relato, pantalla]);
      relatos.appendChild(relato);
      cuerpo.appendChild(pantalla);
      var escribir = [].slice.call(pantalla.querySelectorAll('[data-escribir]')).map(function (el) {
        var r = el.getAttribute('data-escribir').split(' ');
        return { el: el, texto: el.textContent, a: +r[0], b: +r[1], ultimo: -1 };
      });
      var onda = pantalla.querySelector('[data-onda]');
      var barras = [];
      if (onda) {
        var n = +onda.getAttribute('data-onda'), rnd = azar(730);
        for (var k = 0; k < n; k++) { var b = document.createElement('i'); onda.appendChild(b); barras.push({ el: b, r: .35 + rnd() * .65, f: 1.5 + rnd() * 2 }); }
      }
      var rachas = [].slice.call(pantalla.querySelectorAll('.racha')).map(function (r) {
        var dias = +r.getAttribute('data-dias'), hoy = +r.getAttribute('data-hoy'), ult;
        for (var k = 0; k < dias; k++) { ult = document.createElement('i'); r.appendChild(ult); }
        return { el: ult, hoy: hoy };
      });
      return {
        tramo: t, relato: relato, pantalla: pantalla,
        desde: minutos(t.getAttribute('data-hora')), fin: minutos(t.getAttribute('data-fin') || t.getAttribute('data-hora')),
        aparecen: [].slice.call(pantalla.querySelectorAll('[data-desde]')),
        hasta: [].slice.call(pantalla.querySelectorAll('[data-hasta]')),
        pulsa: [].slice.call(pantalla.querySelectorAll('[data-pulsa]')),
        contar: [].slice.call(pantalla.querySelectorAll('[data-contar]')),
        cuenta: pantalla.querySelector('[data-cuenta]'),
        barra: pantalla.querySelector('[data-barra]'),
        escribir: escribir, barras: barras, rachas: rachas,
        esfera: isla.querySelector('.isla-cabeza .esfera')
      };
    });

    // --- La línea del día, con un botón por hora.
    var linea = horasNav.querySelector('.horas-linea span');
    var botones = [];
    var primera = datos[1].desde, ultima = datos[datos.length - 1].desde;
    datos.forEach(function (d, i) {
      if (i === 0) return;
      var b = document.createElement('button');
      b.type = 'button';
      // Repartidas parejo: 7:30 y 8:00 a escala real quedan pegadas y se pisan.
      b.style.left = ((i - 1) / (datos.length - 2) * 100) + '%';
      b.innerHTML = '<span>' + d.tramo.getAttribute('data-hora') + '</span>';
      b.setAttribute('aria-label', d.tramo.getAttribute('data-hora') + ', ' + d.tramo.getAttribute('data-nombre'));
      b.addEventListener('click', function () {
        // Lleva al momento ya resuelto de esa hora, no al arranque vacío.
        var r = tramos[i].getBoundingClientRect();
        window.scrollTo({ top: window.pageYOffset + r.top + largo(i) * .8, behavior: quieto.matches ? 'auto' : 'smooth' });
      });
      horasNav.appendChild(b);
      botones[i] = b;
    });
    // La línea avanza a velocidad pareja entre botones aunque las horas no estén a la misma distancia.
    function posLinea(min) {
      var n = datos.length - 2;
      for (var k = 1; k < datos.length - 1; k++) {
        var x = datos[k].desde, y = datos[k + 1].desde;
        if (min < y) return clamp(((k - 1) + clamp((min - x) / (y - x), 0, 1)) / n, 0, 1);
      }
      return 1;
    }

    doc.classList.add('vivo');

    var alto = 1;
    function largo(i) {
      var h = tramos[i].offsetHeight;
      return i === tramos.length - 1 ? Math.max(1, h - alto) : h;
    }

    var actual = -1, alturaPuesta = -1;
    var angosto = window.matchMedia('(max-width: 899px)');
    function ponerAltura() {
      var d = datos[actual];
      var h = (actual === 0) ? 0 : d.pantalla.offsetHeight;
      if (h !== alturaPuesta) { cuerpo.style.height = h + 'px'; alturaPuesta = h; }
      // En pantallas bajas (notebooks) la isla no puede pisar la línea de horas:
      // si no entra, se achica entera desde arriba, nunca se corta.
      // En celular el texto de la hora va abajo: el tope es ese texto, no la línea.
      // offsetTop no mira transformaciones, así la medida no salta durante el fundido.
      var celu = angosto.matches;
      var libre = celu ? d.relato.offsetTop - 12
        : horasNav.getBoundingClientRect().top - escenario.getBoundingClientRect().top - 16;
      var precisa = isla.querySelector('.isla-cabeza').offsetHeight + h;
      var esc = (actual > 0 && libre > 120 && precisa > libre) ? Math.max(celu ? .58 : .7, libre / precisa) : 1;
      isla.style.setProperty('--escala', esc.toFixed(3));
    }

    function activar(i) {
      if (i === actual) return;
      datos.forEach(function (d, k) {
        d.relato.classList.toggle('activa', k === i);
        d.pantalla.classList.toggle('activa', k === i);
      });
      isla.classList.toggle('plegada', i === 0);
      escenario.setAttribute('data-tramo', i);
      botones.forEach(function (b, k) { if (b) { b.classList.toggle('actual', k === i); b.classList.toggle('pasada', k <= i); } });
      actual = i;
      ponerAltura();
    }

    function pintarTramo(d, p) {
      // Con animaciones apagadas, cada hora se ve resuelta apenas llega.
      var q = quieto.matches ? 1 : p;
      var i, el;
      for (i = 0; i < d.aparecen.length; i++) { el = d.aparecen[i]; el.classList.toggle('si', q >= +el.getAttribute('data-desde')); }
      for (i = 0; i < d.hasta.length; i++) { el = d.hasta[i]; el.classList.toggle('no', q >= +el.getAttribute('data-hasta')); }
      for (i = 0; i < d.pulsa.length; i++) {
        el = d.pulsa[i]; var v = +el.getAttribute('data-pulsa');
        el.classList.toggle('pulsado', !quieto.matches && q >= v && q < v + .05);
      }
      for (i = 0; i < d.escribir.length; i++) {
        var e = d.escribir[i];
        var t = clamp((q - e.a) / (e.b - e.a), 0, 1);
        var n = Math.round(e.texto.length * t);
        if (n !== e.ultimo) { e.el.textContent = e.texto.slice(0, n); e.ultimo = n; }
        e.el.classList.toggle('escribiendo', t > 0 && t < 1);
      }
      for (i = 0; i < d.contar.length; i++) {
        el = d.contar[i]; var total = +el.getAttribute('data-contar');
        el.textContent = Math.round(total * clamp((q - .44) / .18, 0, 1));
      }
      for (i = 0; i < d.rachas.length; i++) d.rachas[i].el.classList.toggle('hoy', q >= d.rachas[i].hoy);
      if (d.barras.length && isla.getAttribute('data-voz') !== '1') {
        // La onda se mueve solo mientras hablás (cuando se escribe lo dicho).
        var hablando = (q > .03 && q < .44) && !quieto.matches;
        var amp = hablando ? 1 : .12;
        for (i = 0; i < d.barras.length; i++) {
          var b = d.barras[i];
          var h = 4 + 26 * amp * b.r * Math.abs(Math.sin(i * .55 + p * 60 * b.f));
          b.el.style.height = h.toFixed(1) + 'px';
        }
        if (d.esfera) d.esfera.style.transform = hablando ? 'scale(' + (1 + .25 * Math.abs(Math.sin(p * 90))).toFixed(3) + ')' : '';
      } else if (d.esfera && d === datos[actual] && isla.getAttribute('data-voz') !== '1') d.esfera.style.transform = '';
      if (d.cuenta) {
        var paso = Math.max(0, minutoDe(d, q) - d.desde);
        var resta = Math.max(0, 50 - paso);
        var mm = Math.floor(resta), ss = Math.round((resta - mm) * 60);
        if (ss === 60) { mm++; ss = 0; }
        d.cuenta.textContent = dos(mm) + ':' + dos(ss);
        if (d.barra) d.barra.style.transform = 'scaleX(' + (1 - paso / 50).toFixed(4) + ')';
      }
    }

    // El reloj: avanza tranquilo dentro de cada hora y, al final del tramo,
    // corre rápido hasta la próxima. Así “pasa el día” sin mentir las horas.
    var CORTE = .85;
    function minutoDe(d, p) { return d.desde + (d.fin - d.desde) * clamp(p / CORTE, 0, 1); }
    function minutoReloj(i, p) {
      var d = datos[i];
      if (p <= CORTE || i === datos.length - 1) return minutoDe(d, p);
      var sig = datos[i + 1].desde, t = (p - CORTE) / (1 - CORTE);
      t = t * t * (3 - 2 * t);
      return d.fin + (sig - d.fin) * t;
    }
    var textoReloj = '';
    var hh = reloj.querySelector('.reloj-hh'), mmEl = reloj.querySelector('.reloj-mm');
    var tareasHora = document.getElementById('tareasHora');
    // Reloj de rodillos: cada cifra es una columna 0-9 que gira hasta su número.
    // El texto plano queda para lectores de pantalla y para cuando no hay JS.
    function rodillos(el, cifras) {
      var cols = [];
      el.textContent = '';
      for (var k = 0; k < cifras; k++) {
        var r = document.createElement('span'); r.className = 'rodillo';
        var c = document.createElement('span');
        for (var n = 0; n < 10; n++) { var b = document.createElement('b'); b.textContent = n; c.appendChild(b); }
        r.appendChild(c); el.appendChild(r); cols.push(c);
      }
      return cols;
    }
    function girar(cols, txt) { for (var k = 0; k < cols.length; k++) cols[k].style.setProperty('--d', txt.charAt(k)); }
    var colH = rodillos(hh, 2), colM = rodillos(mmEl, 2);
    islaHora.textContent = '';
    var ihH = document.createElement('span'), ihSep = document.createElement('span'), ihM = document.createElement('span');
    ihSep.textContent = ':';
    islaHora.appendChild(ihH); islaHora.appendChild(ihSep); islaHora.appendChild(ihM);
    var colIH = rodillos(ihH, 2).concat(rodillos(ihM, 2));
    function pintarReloj(min) {
      var m = Math.floor(min), h = Math.floor(m / 60) % 24, r = m % 60;
      var s = dos(h) + ':' + dos(r);
      if (s === textoReloj) return;
      textoReloj = s;
      girar(colH, dos(h)); girar(colM, dos(r)); girar(colIH, dos(h) + dos(r));
      if (tareasHora) tareasHora.textContent = s;
    }
    // La luz de la ventana: sale baja y tibia a las 7:30, arriba y blanca a las 15, se apaga a las 23.
    var sol = document.getElementById('sol');
    function pintarSol(min) {
      if (!sol) return;
      var t = clamp((min - 450) / (1380 - 450), 0, 1), alto = Math.sin(Math.PI * t);
      // Niebla de día, cobalto al caer la tarde: nada de naranjas ni violetas fuera de marca.
      var c = mezcla([244, 245, 248, .10], [244, 245, 248, .20], clamp(t * 2.2, 0, 1));
      if (t > .6) c = mezcla(c, [36, 56, 230, .30], clamp((t - .6) / .4, 0, 1));
      sol.style.setProperty('--sx', (6 + 88 * t).toFixed(2) + '%');
      sol.style.setProperty('--sy', (96 - 86 * alto).toFixed(2) + '%');
      sol.style.setProperty('--sc', 'rgba(' + c.slice(0, 3).map(Math.round).join(',') + ',' + c[3].toFixed(3) + ')');
    }

    function pintarFondo(i, p) {
      var a = pal[i], b = pal[Math.min(i + 1, pal.length - 1)];
      var t = p <= CORTE ? 0 : (p - CORTE) / (1 - CORTE);
      if (i === 0) t = clamp(p * 1.4, 0, 1);
      var c1 = mezcla(a[0], b[0], t), c2 = mezcla(a[1], b[1], t), c3 = mezcla(a[2], b[2], t);
      fondo.style.setProperty('--f1', 'rgb(' + c1.map(Math.round).join(',') + ')');
      fondo.style.setProperty('--f2', 'rgb(' + c2.map(Math.round).join(',') + ')');
      fondo.style.setProperty('--f3', 'rgba(' + c3.slice(0, 3).map(Math.round).join(',') + ',' + c3[3].toFixed(3) + ')');
    }

    // Los avisos de Windows en el modo enfoque: aparecen abajo y la isla se los guarda.
    function pintarAvisos(i, p) {
      var enfoque = datos[i].cuenta ? datos[i] : null;
      avisos.forEach(function (a, k) {
        var entra = false, tragado = false;
        if (enfoque && !quieto.matches) {
          var li = enfoque.aparecen[k];
          var v = li ? +li.getAttribute('data-desde') : 2;
          entra = p >= v - .1 && p < v;
          tragado = p >= v;
        }
        a.classList.toggle('entra', entra);
        a.classList.toggle('tragado', tragado);
      });
    }

    var pendiente = false;
    function cuadro() {
      pendiente = false;
      alto = escenario.offsetHeight || window.innerHeight;
      var y = -dia.getBoundingClientRect().top;
      var i = 0;
      for (var k = tramos.length - 1; k >= 0; k--) { if (y >= tramos[k].offsetTop - 1) { i = k; break; } }
      var p = clamp((y - tramos[i].offsetTop) / largo(i), 0, 1);
      activar(i);
      escenario.style.setProperty('--p0', i === 0 ? p.toFixed(3) : '0');
      pintarTramo(datos[i], p);
      pintarReloj(minutoReloj(i, i === 0 ? 0 : p));
      pintarFondo(i, p);
      pintarAvisos(i, p);
      // Se mide después de pintar: lo que todavía no apareció ya está escondido.
      ponerAltura();
      var min = i === 0 ? primera : minutoReloj(i, p);
      pintarSol(min);
      if (linea) linea.style.setProperty('--avance', posLinea(min).toFixed(4));
    }
    function pedir() { if (!pendiente) { pendiente = true; (window.requestAnimationFrame || setTimeout)(cuadro); } }

    window.addEventListener('scroll', pedir, { passive: true });
    window.addEventListener('resize', function () { alturaPuesta = -1; pedir(); setTimeout(function () { ponerAltura(); }, 60); });
    if (quieto.addEventListener) quieto.addEventListener('change', pedir);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { alturaPuesta = -1; ponerAltura(); });
    // La pantalla puede cambiar de alto cuando aparece algo dentro (correos, carpetas):
    // se vuelve a medir en cada cuadro barato con ponerAltura.
    window.addEventListener('scroll', function () { ponerAltura(); }, { passive: true });
    // Y también cuando cambia sola, sin scroll (algo termina de aparecer o de irse).
    if ('ResizeObserver' in window) {
      var ro = new ResizeObserver(function () { ponerAltura(); });
      datos.forEach(function (d) { if (d.pantalla) ro.observe(d.pantalla); });
    }
    cuadro();

    // --- Ecos de “Vos decidís”: el mismo botón de la isla se aprieta una vez al llegar.
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('visto'); io.unobserve(e.target); } });
      }, { threshold: .6 });
      [].slice.call(document.querySelectorAll('.promesa')).forEach(function (el) { io.observe(el); });
    }

    // --- El cierre del día: las cinco cosas llegan desde los costados y la isla se las guarda.
    // Las direcciones salen de una semilla fija: es la misma función en cada visita.
    var cierre = document.querySelector('.cierre');
    if (cierre && 'IntersectionObserver' in window) {
      var semillaC = 2300;
      var azarC = function () {
        semillaC |= 0; semillaC = (semillaC + 0x6d2b79f5) | 0;
        var t = Math.imul(semillaC ^ (semillaC >>> 15), 1 | semillaC);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      var piezas = [].slice.call(cierre.querySelectorAll('.pieza'));
      var islaC = cierre.querySelector('.cierre-isla');
      var medir = function () {
        var ri = islaC.getBoundingClientRect();
        var cx = ri.left + ri.width / 2, cy = ri.top + 26;
        piezas.forEach(function (p, i) {
          var r = p.getBoundingClientRect();
          var px = r.left + r.width / 2, py = r.top + r.height / 2;
          var lado = (px < window.innerWidth / 2) ? -1 : 1;
          p.style.setProperty('--i', i);
          p.style.setProperty('--dx', (lado * (260 + azarC() * 340)).toFixed(0) + 'px');
          p.style.setProperty('--dy', (-120 + azarC() * 360).toFixed(0) + 'px');
          p.style.setProperty('--tx', (cx - px).toFixed(0) + 'px');
          p.style.setProperty('--ty', (cy - py).toFixed(0) + 'px');
        });
      };
      var ioC = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return;
          medir(); cierre.classList.add('juega'); ioC.disconnect();
        });
      }, { threshold: .35 });
      ioC.observe(cierre);
    }
  } catch (err) {
    // Si algo falla, la página vuelve a su versión quieta y completa.
    document.documentElement.classList.remove('vivo');
    mudados.forEach(function (m) { m[0].appendChild(m[1]); m[0].appendChild(m[2]); });
    if (window.console) console.error('Edecán: el recorrido animado no arrancó', err);
  }
})();
