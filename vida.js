/* Edecán · lo que responde a la mano del visitante.
   Corre después de dia.js y solo si el recorrido arrancó (html.vivo).
   Todo está en su propio try: si algo falla acá, la página sigue entera. */
(function () {
  var doc = document.documentElement;
  var quieto = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var cuadro = window.requestAnimationFrame || function (f) { return setTimeout(f, 16); };

  // ---------- Vos decidís: los botones se aprietan de verdad y se pueden deshacer.
  // Esto anda aunque el recorrido de arriba no haya arrancado.
  try {
    [].slice.call(document.querySelectorAll('.promesa .muestra')).forEach(function (m) {
      var estados = [].slice.call(m.querySelectorAll('.estado'));
      if (estados.length < 2) return;
      estados.forEach(function (e, k) {
        var b = e.querySelector('button');
        if (!b) return;
        b.addEventListener('click', function () {
          var otro = estados[(k + 1) % estados.length];
          var w0 = m.offsetWidth;
          e.hidden = true; otro.hidden = false;
          otro.classList.remove('entra'); void otro.offsetWidth; otro.classList.add('entra');
          if (!quieto.matches) {
            // La pastilla se estira o se encoge con resorte hasta su ancho nuevo.
            var w1 = m.offsetWidth;
            m.style.width = w0 + 'px'; void m.offsetWidth; m.style.width = w1 + 'px';
            setTimeout(function () { m.style.width = ''; }, 900);
          }
          var siguiente = otro.querySelector('button');
          if (siguiente) siguiente.focus({ preventScroll: true });
        });
      });
    });
  } catch (e) { if (window.console) console.error('Edecán: botones de la sección de confianza', e); }

  // Enlaces internos con viaje suave. Va acá y no en html{scroll-behavior} porque eso también
  // frena los saltos por código (volver arriba, el lector, herramientas de prueba).
  try {
    var quietoAncla = window.matchMedia('(prefers-reduced-motion: reduce)');
    document.querySelectorAll('a[href^="#"]:not([data-ir])').forEach(function (a) {
      var id = a.getAttribute('href').slice(1); if (!id) return;
      a.addEventListener('click', function (ev) {
        var destino = document.getElementById(id); if (!destino || quietoAncla.matches) return;
        ev.preventDefault();
        destino.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (history.pushState) history.pushState(null, '', '#' + id);
        destino.setAttribute('tabindex', '-1'); destino.focus({ preventScroll: true });
      });
    });
  } catch (e) {}

  // ---------- Pedidos: tocás una frase y la mini isla la escribe y contesta.
  try {
    var dice = document.getElementById('pedidoDice');
    var tipo = document.getElementById('pedidoTipo');
    var contesta = document.getElementById('pedidoContesta');
    var caja = document.querySelector('.mini-contesta');
    var linea = document.querySelector('.mini-dice');
    var frases = [].slice.call(document.querySelectorAll('.frase'));
    var reloj = null;
    if (frases.length) frases[0].classList.add('elegida');
    frases.forEach(function (f) {
      f.addEventListener('click', function () {
        frases.forEach(function (o) { o.classList.toggle('elegida', o === f); });
        var texto = f.querySelector('.frase-dice').textContent;
        clearInterval(reloj);
        var cerrar = function () {
          linea.classList.remove('escribiendo');
          tipo.textContent = f.getAttribute('data-tipo');
          contesta.textContent = f.getAttribute('data-contesta');
          caja.classList.remove('entra'); void caja.offsetWidth; caja.classList.add('entra');
        };
        if (quieto.matches) { dice.textContent = texto; cerrar(); return; }
        var n = 0; dice.textContent = ''; linea.classList.add('escribiendo');
        caja.style.opacity = '.35';
        reloj = setInterval(function () {
          n += 2; dice.textContent = texto.slice(0, n);
          if (n >= texto.length) { clearInterval(reloj); caja.style.opacity = ''; cerrar(); }
        }, 22);
      });
    });
  } catch (e) { if (window.console) console.error('Edecán: pedidos', e); }

  if (!doc.classList.contains('vivo')) return;

  var isla = document.getElementById('isla');
  var escenario = document.getElementById('escenario');

  // ---------- El saludo: al abrir la página, la isla dice buenos días una sola vez.
  try {
    if (!quieto.matches && escenario.getAttribute('data-tramo') === '0' && window.pageYOffset < 40) {
      setTimeout(function () { isla.classList.add('saluda'); }, 1250);
      setTimeout(function () { isla.classList.remove('saluda'); isla.classList.add('despide'); }, 3600);
      setTimeout(function () { isla.classList.remove('despide'); }, 4400);
    }
  } catch (e) { /* sin saludo, la isla igual está */ }

  // ---------- El vidrio: el reflejo sigue al puntero. Solo con mouse y con animaciones.
  try {
    var conMouse = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (conMouse) {
      var px = 0, py = 0, pendiente = false;
      var mover = function () {
        pendiente = false;
        var r = isla.getBoundingClientRect();
        isla.style.setProperty('--mx', (px - r.left).toFixed(0) + 'px');
        isla.style.setProperty('--my', (py - r.top).toFixed(0) + 'px');
      };
      escenario.addEventListener('pointermove', function (ev) {
        if (quieto.matches) return;
        px = ev.clientX; py = ev.clientY;
        if (!pendiente) { pendiente = true; cuadro(mover); }
      }, { passive: true });
    }
  } catch (e) { /* el vidrio queda con su reflejo fijo */ }

  // ---------- La voz de Estrella: suena solo si el visitante la pide,
  // y la onda de la isla se mueve con el audio real.
  try {
    var boton = document.getElementById('voz');
    if (!boton || typeof Audio === 'undefined') return;
    boton.hidden = false;
    var texto = boton.querySelector('.voz-texto');
    var onda = [].slice.call(document.querySelectorAll('.isla .oido .onda i'));
    var ondaBoton = [].slice.call(boton.querySelectorAll('.voz-onda i'));
    var esfera = isla.querySelector('.isla-cabeza .esfera');
    var pistas = ['voz/test.mp3', 'voz/saved.mp3'];
    var audio = null, ctx = null, analizador = null, datosF = null, sonando = false;

    var pintarVoz = function () {
      if (!sonando) return;
      var nivel = [];
      if (analizador) {
        analizador.getByteFrequencyData(datosF);
        // La voz vive entre 100 y 3000 Hz: se reparte ese tramo entre las barras.
        var desde = 2, hasta = Math.min(datosF.length, 70);
        for (var k = 0; k < onda.length; k++) {
          var a = desde + Math.floor((hasta - desde) * k / onda.length);
          var b = desde + Math.floor((hasta - desde) * (k + 1) / onda.length);
          var s = 0; for (var j = a; j <= b; j++) s += datosF[j]; s /= (b - a + 1);
          nivel.push(s / 255);
        }
      } else {
        // Sin acceso al audio crudo: la onda respira con el tiempo de la grabación.
        var t = audio ? audio.currentTime : 0;
        for (var q = 0; q < onda.length; q++) nivel.push(.35 + .35 * Math.abs(Math.sin(t * 7 + q * .6)) * Math.abs(Math.sin(t * 2.3 + q)));
      }
      var total = 0;
      for (var i = 0; i < onda.length; i++) {
        var v = Math.min(1, nivel[i] * 1.5);
        total += v;
        onda[i].style.height = (4 + 26 * v).toFixed(1) + 'px';
      }
      var medio = total / Math.max(1, onda.length);
      for (var m = 0; m < ondaBoton.length; m++) {
        var vb = Math.min(1, (nivel[Math.floor(m * onda.length / ondaBoton.length)] || 0) * 1.6);
        ondaBoton[m].style.transform = 'scaleY(' + (.45 + .9 * vb).toFixed(3) + ')';
      }
      if (esfera) esfera.style.transform = 'scale(' + (1 + .45 * medio).toFixed(3) + ')';
      cuadro(pintarVoz);
    };

    var terminar = function () {
      sonando = false;
      isla.removeAttribute('data-voz');
      boton.classList.remove('sonando');
      boton.setAttribute('aria-pressed', 'false');
      texto.textContent = 'Escuchar a Estrella';
      ondaBoton.forEach(function (b) { b.style.transform = ''; });
      if (esfera) esfera.style.transform = '';
      // dia.js vuelve a dibujar la onda en reposo.
      window.dispatchEvent(new Event('scroll'));
    };

    var tocar = function (n) {
      if (n >= pistas.length) { terminar(); return; }
      audio.src = pistas[n];
      audio.onended = function () { setTimeout(function () { if (sonando) tocar(n + 1); }, 260); };
      var pr = audio.play();
      if (pr && pr.catch) pr.catch(function () { terminar(); });
    };

    boton.setAttribute('aria-pressed', 'false');
    boton.addEventListener('click', function () {
      if (sonando) { audio.pause(); terminar(); return; }
      if (!audio) {
        audio = new Audio();
        audio.preload = 'auto';
        try {
          var AC = window.AudioContext || window.webkitAudioContext;
          if (AC) {
            ctx = new AC();
            var fuente = ctx.createMediaElementSource(audio);
            analizador = ctx.createAnalyser();
            analizador.fftSize = 256;
            analizador.smoothingTimeConstant = .72;
            datosF = new Uint8Array(analizador.frequencyBinCount);
            fuente.connect(analizador); analizador.connect(ctx.destination);
          }
        } catch (e) { analizador = null; }
      }
      if (ctx && ctx.state === 'suspended' && ctx.resume) ctx.resume();
      sonando = true;
      isla.setAttribute('data-voz', '1');
      boton.classList.add('sonando');
      boton.setAttribute('aria-pressed', 'true');
      texto.textContent = 'Estrella está hablando';
      tocar(0);
      if (!quieto.matches) cuadro(pintarVoz);
    });
  } catch (e) {
    var bv = document.getElementById('voz');
    if (bv) bv.hidden = true;
    if (window.console) console.error('Edecán: la voz no arrancó', e);
  }
})();
