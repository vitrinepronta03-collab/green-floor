/* site.js: liga o palco, a parede de obras, os nomes, a sala e o resto da página inicial */
(function () {
  'use strict';
  var GF = window.GF, $ = GF.$, $$ = GF.$$, el = GF.el, C = window.CATALOGO, raiz = document.documentElement;
  var calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  function trecho(v, a, b) { return Math.max(0, Math.min(1, (v - a) / (b - a))); }
  /* avisa quando um elemento entra na tela ou sai dela. Com a página ocupada, o navegador entrega vários avisos de uma vez: vale o último */
  function olha(alvo, faz) { new IntersectionObserver(function (es) { faz(es[es.length - 1].isIntersecting); }).observe(alvo); }
  /* o mesmo, uma vez só, quando o elemento chega perto o bastante */
  function aparece(alvo, margem, faz) {
    new IntersectionObserver(function (es, o) { if (es.some(function (e) { return e.isIntersecting; })) { o.disconnect(); faz(); } }, { rootMargin: margem }).observe(alvo);
  }
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  /* rolagem macia só com mouse; no dedo, a do próprio aparelho é melhor */
  var lenis = null;
  if (mouse && !calmo && window.Lenis) {
    lenis = new Lenis({ autoRaf: false, lerp: .12 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
  }
  /* leva a página até um ponto. O alvo pode ser uma função: a altura é refeita no caminho, porque a página se
     completa enquanto rola. A rolagem macia do navegador não serve aqui, ela para se algo for medido no meio */
  document.documentElement.style.scrollBehavior = 'auto';
  var indo = null;
  function solta() { if (indo) { indo.kill(); indo = null; } }
  function rolaAte(alvo, dura) {
    var onde = typeof alvo === 'function' ? alvo : function () { return alvo; }, de = scrollY, longe = Math.abs(onde() - de) / innerHeight;
    solta();
    if (calmo) return window.scrollTo(0, onde());
    if (lenis) lenis.resize();             /* ele guarda a altura da página, que pode ter mudado */
    if (lenis) return lenis.scrollTo(onde(), { duration: dura || Math.min(2.6, .9 + longe * .28), onComplete: function () {
      var falta = Math.min(onde(), document.documentElement.scrollHeight - innerHeight) - scrollY; if (Math.abs(falta) > 3) lenis.scrollTo(onde(), { duration: .5 });
    } });
    var o = { p: 0 };
    indo = gsap.to(o, { p: 1, duration: dura || Math.min(1.9, .6 + longe * .2), ease: 'power2.inOut',
      onUpdate: function () { window.scrollTo(0, de + (onde() - de) * o.p); }, onComplete: function () { indo = null; } });
  }
  ['touchstart', 'wheel', 'keydown'].forEach(function (n) { addEventListener(n, solta, { passive: true }); });

  /* =============================================================== palco */
  var palco = $('.palco'), fixo = $('.palco-fixo'), telaP = $('.palco-tela'), cenas = $('.cenas'), botoes = $$('.cena'), etapas = $$('.etapas li'), pausa = $('.cena-pausa'), topo = $('.topo');
  var motor = null, R = null, gatilho = null, obraAgora = 0, etapaAgora = -2, r = 0;
  /* o que pesa e não aparece espera a animação de abertura terminar */
  var abriu, abertura = new Promise(function (ok) { abriu = ok; setTimeout(ok, 7000); });
  var vivo = raiz.classList.contains('vivo');

  function marca(i) {
    obraAgora = i; cenas.classList.remove('anda');
    botoes.forEach(function (b, j) { b.setAttribute('aria-pressed', j === i); });
  }
  function anda() { if (vivo) { void cenas.offsetWidth; cenas.classList.add('anda'); } }
  function mostraObra(i) {
    i = (i + botoes.length) % botoes.length;
    if (!motor) {                                      /* sem WebGL: troca a foto e o nome */
      marca(i); var id = Palco.OBRAS[i].id; $('.palco-foto').src = 'img/cenas/' + id + '.webp'; $('.palco-foto').alt = $('.cena-nome', botoes[i]).textContent;
      $('.palco-nome').textContent = Palco.OBRAS[i].nome; return;
    }
    motor.carrega(i);
    if (vivo) motor.vai(i); else motor.salta(i);
  }
  function semPalco() {
    raiz.classList.remove('vivo'); raiz.classList.add('sem-gl'); vivo = false; motor = null;
    if (gatilho) { gatilho.kill(); gatilho = null; }
    fixo.removeAttribute('style'); fixo.classList.remove('saiu', 'no-servico'); topo.classList.remove('sobre');
    etapas.forEach(function (li) { var b = $('button', li); if (b) b.replaceWith(b.textContent); });
    abriu(); mostraObra(obraAgora); ScrollTrigger.refresh(); pintaTopo();
  }

  /* a rolagem conduz: s vai de 0 a R.fim, em alturas de tela do roteiro de cenas.js */
  function conduz(s) {
    r = s; if (motor) motor.role(s);
    var ab = 1 - trecho(s, .03, .34), sv = trecho(s, 1.5, 1.84) * (1 - trecho(s, R.desce[0] + .07, R.desce[0] + .35)), n = -1;
    fixo.style.setProperty('--ab', ab.toFixed(3)); fixo.style.setProperty('--sv', sv.toFixed(3)); fixo.style.setProperty('--et', trecho(s, 2.02, 2.28).toFixed(3));
    fixo.classList.toggle('saiu', ab <= 0); fixo.classList.toggle('no-servico', sv > 0); cenas.classList.toggle('fora', s > .05);
    R.etapa.forEach(function (e, i) { if (s >= e - .04) n = i; });
    if (n === etapaAgora) return; etapaAgora = n;
    etapas.forEach(function (li, i) { li.classList.toggle('agora', i === n); var b = $('button', li); if (i === n) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
  }
  function yDaCena(s) { return gatilho.start + s / R.fim * (gatilho.end - gatilho.start); }

  function abrePalco() {
    try { motor = new Palco(telaP, { calmo: calmo, aoTrocar: marca, aoChegar: function () { abriu(); anda(); }, aoFalhar: semPalco }); } catch (e) { return semPalco(); }
    R = motor.rolagem;
    var ab = $('.abertura'), mede = function () { var p = $('p', ab); if (!p.offsetHeight) p = $('h1', ab); if (motor) motor.mede(telaP.clientWidth, telaP.clientHeight, ab.offsetTop + p.offsetTop + p.offsetHeight); };
    mede(); new ResizeObserver(mede).observe(telaP); if (document.fonts && document.fonts.ready) document.fonts.ready.then(mede);
    motor.carrega(0).then(function () {
      if (!motor) return; mostraObra(0); if (!vivo) abriu();
    }, semPalco);
    abertura.then(function () { var i = 1; (function proxima() { if (motor && i < botoes.length) motor.carrega(i++).then(function () { setTimeout(proxima, 420); }, function () {}); })(); });
    olha(fixo, function (sim) { if (motor) motor.visivel(sim); cenas.classList.toggle('longe', !sim); });
    if (!vivo) return;
    etapas.forEach(function (li, i) {
      var h = $('h3', li), b = el('button', '', h.textContent); b.type = 'button'; h.textContent = ''; h.append(b);
      var vai = function () { rolaAte(yDaCena(R.etapa[i] + .22)); };
      b.addEventListener('click', vai); b.addEventListener('focus', function () { if (b.matches(':focus-visible')) vai(); });
    });
    gatilho = ScrollTrigger.create({
      trigger: palco, start: 'top top', end: function () { return '+=' + (palco.offsetHeight - fixo.offsetHeight); }, invalidateOnRefresh: true,
      onUpdate: function (g) { conduz(g.progress * R.fim); }, onRefresh: function (g) { conduz(g.progress * R.fim); }
    });
    conduz(0);
    if (mouse) palco.addEventListener('pointermove', function (e) { if (motor) motor.aponta(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); });
    var x0 = 0, y0 = 0;
    fixo.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    fixo.addEventListener('touchend', function (e) { var x = e.changedTouches[0].clientX - x0, y = e.changedTouches[0].clientY - y0; if (r < .1 && Math.abs(x) > 48 && Math.abs(x) > Math.abs(y) * 1.6) mostraObra(obraAgora + (x < 0 ? 1 : -1)); }, { passive: true });
  }
  botoes.forEach(function (b, i) { b.addEventListener('click', function () { mostraObra(i); }); });
  cenas.addEventListener('animationend', function (e) { if (e.animationName === 'enche' && r <= .05 && !cenas.classList.contains('parada')) mostraObra(obraAgora + 1); });
  cenas.addEventListener('keydown', function (e) {
    var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, i = botoes.indexOf(document.activeElement); if (!d || i < 0) return;
    i = (i + d + botoes.length) % botoes.length; botoes[i].focus(); mostraObra(i);
  });
  pausa.addEventListener('click', function () { var p = cenas.classList.toggle('parada'); pausa.setAttribute('aria-label', p ? 'Continuar a troca de obras' : 'Pausar a troca de obras'); });

  /* o cabeçalho é claro em cima do palco e ganha fundo depois dele */
  function pintaTopo() { topo.classList.toggle('sobre', vivo ? palco.getBoundingClientRect().bottom > innerHeight * .78 : scrollY < innerHeight * .16); }
  addEventListener('scroll', pintaTopo, { passive: true });

  /* =============================================================== obras */
  var obras = $('.obras'), fiadas = $$('.fiada'), presa = null;
  gsap.matchMedia().add('(hover: hover) and (pointer: fine) and (min-width: 900px) and (min-height: 540px) and (prefers-reduced-motion: no-preference)', function () {
    obras.classList.add('presa');
    function mede() { obras.style.setProperty('--fh', '10px'); obras.style.setProperty('--fh', Math.floor(($('.tabuas').clientHeight - 8) / 3) + 'px'); }
    function sobra(f) { return Math.max(0, f.offsetWidth - innerWidth); }
    mede(); ScrollTrigger.addEventListener('revert', mede);   /* só depois de a seção ser solta: antes disso ela ainda tem o tamanho antigo */
    var tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: obras, start: 'top top', pin: true, scrub: true, invalidateOnRefresh: true,
        end: function () { return '+=' + Math.round(Math.max.apply(null, fiadas.map(sobra)) * .95 + innerHeight * .12); }
      }
    });
    fiadas.forEach(function (f, i) {
      var longe = function () { return -sobra(f); };
      if (i % 2) tl.fromTo(f, { x: longe }, { x: 0, duration: 1 }, 0); else tl.fromTo(f, { x: 0 }, { x: longe, duration: 1 }, 0);
    });
    tl.to({}, { duration: .06 });
    presa = tl.scrollTrigger;
    return function () { ScrollTrigger.removeEventListener('revert', mede); obras.classList.remove('presa'); obras.style.removeProperty('--fh'); presa = null; };
  });
  if (!presa && fiadas[1].scrollWidth > fiadas[1].clientWidth) fiadas[1].scrollLeft = fiadas[0].clientHeight * .7;   /* fileira do meio desencontrada, como piso */

  var tabuas = $$('.tabua'), visor = $('.visor'), aberta = 0;
  tabuas.forEach(function (t, i) {
    t.addEventListener('click', function () { foto(i); visor.showModal(); if (lenis) lenis.stop(); });
    /* pelo teclado: traz a foto para a tela */
    t.addEventListener('focus', function () {
      if (!presa || !t.matches(':focus-visible')) return;
      var f = t.parentNode, impar = fiadas.indexOf(f) % 2, s = f.offsetWidth - innerWidth, x = trecho(t.offsetLeft + t.offsetWidth / 2 - innerWidth / 2, 0, s);
      rolaAte(presa.start + (impar ? 1 - x : x) * (presa.end - presa.start) / 1.06, .5);
    });
  });
  function foto(i) {
    aberta = (i + tabuas.length) % tabuas.length;
    var t = tabuas[aberta], a = parseFloat(t.style.getPropertyValue('--a')), img = $('img', visor), nome = $('span', t).textContent, w = Math.min(1920, 1500 * a);
    img.removeAttribute('src'); img.width = Math.round(w); img.height = Math.round(w / a); img.style.setProperty('--a', a); img.style.backgroundImage = 'url(' + $('img', t).getAttribute('src') + ')';
    img.src = 'img/obras/' + t.dataset.foto + '-g.webp'; img.alt = nome; $('figcaption', visor).textContent = nome;
  }
  visor.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (b && b.dataset.ir) foto(aberta + +b.dataset.ir); else if (b || e.target === visor) visor.close();
  });
  visor.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') foto(aberta + 1); if (e.key === 'ArrowLeft') foto(aberta - 1); });
  visor.addEventListener('close', function () { if (lenis) lenis.start(); tabuas[aberta].focus({ preventScroll: true }); });

  /* ============================================================ clientes
     Cada fileira enche a largura da página: a letra Archivo estica ou aperta até encostar nas duas pontas. */
  var nomes = $('.nomes'), itens = $$('li', nomes);
  var FILAS = { larga: [[0, 1, 2], [3, 4], [5, 6], [7, 8], [9, 10], [11], [12]], estreita: [[0], [1, 2], [3], [4, 6], [5], [7], [9], [8], [10], [11], [12]] };
  /* largura de cada nome em cinco pontos do eixo da fonte, com 100 px: uma medição só serve para qualquer tela */
  var EIXO = [62, 81, 100, 112.5, 125], medidas = null;
  function medeNomes() {
    var m = el('div'); m.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font-size:100px;font-weight:780;letter-spacing:-.02em;contain:layout'; m.setAttribute('aria-hidden', 'true');
    itens.forEach(function (li) { EIXO.forEach(function (w) { var s = el('span', '', li.textContent); s.style.cssText = 'position:absolute;font-stretch:' + w + '%'; m.append(s); }); });
    nomes.parentNode.append(m); var s = $$('span', m).map(function (x) { return x.getBoundingClientRect().width / 100; }); m.remove();
    medidas = itens.map(function (li, i) { return s.slice(i * 5, i * 5 + 5); });
  }
  function justifica() {
    if (!medidas) medeNomes();
    var w = nomes.clientWidth - 1, larga = innerWidth > 760, base = w / (larga ? 17.4 : 11.4), ordem = 0;
    $$('.quebra', nomes).forEach(function (q) { q.remove(); }); nomes.classList.add('medida');
    FILAS[larga ? 'larga' : 'estreita'].forEach(function (fila) {
      var px = base, soma = EIXO.map(function (e, k) { return fila.reduce(function (s, i) { return s + medidas[i][k]; }, .5 * (fila.length - 1)); }), wd = 125, k = 0;
      if (soma[4] * px < w) px = Math.min(px * 1.65, w / soma[4]);
      else if (soma[0] * px > w) { px = w / soma[0]; wd = 62; }
      else { while (soma[k + 1] * px < w) k++; wd = EIXO[k] + (EIXO[k + 1] - EIXO[k]) * (w / px - soma[k]) / (soma[k + 1] - soma[k]); }
      fila.forEach(function (i) { var l = itens[i].style; l.fontSize = (px * (fila.length > 1 ? .997 : .9995)).toFixed(2) + 'px'; l.fontStretch = wd.toFixed(2) + '%'; l.order = ordem++; });
      var q = el('li', 'quebra'); q.setAttribute('aria-hidden', 'true'); q.style.order = ordem++; nomes.append(q);
    });
  }
  Promise.all([Promise.race([abertura, new Promise(function (ok) { aparece(nomes, '900px', ok); })]),
    document.fonts && document.fonts.load ? document.fonts.load('780 100px Archivo', 'Aã') : null]).then(function () {
    if (!calmo) nomes.classList.add('fechada');
    justifica(); ScrollTrigger.refresh(true); revisa();
    var antes = nomes.clientWidth; addEventListener('resize', function () { if (nomes.clientWidth !== antes) { antes = nomes.clientWidth; justifica(); } });
    aparece(nomes, '0px 0px -22% 0px', function () { nomes.classList.remove('fechada'); });
  });

  /* ================================================================ sala */
  /* o que indicamos para cada lugar: [produto, por quê, linha no mostruário] */
  var INDICA = {
    quadra: ['Omnisports', 'Manta esportiva que absorve impacto e não deixa o pé escorregar. Também pintamos as linhas.', 'omnisports'],
    academia: ['Borracha Ecobor', 'Aguenta a área de pesos e o vaivém do dia inteiro. Vem pastilhada, quadriculada ou grão de arroz.', 'ecobor'],
    hospital: ['Vinílico iQ Optima', 'Pouco poroso, economiza 30% na limpeza. Para cirurgia, anestesia e recuperação, o condutivo iQ Toro SC.', 'iq-optima'],
    escola: ['Paviflex', 'Placas de 30 × 30 cm que viram desenho no chão: xadrez, trilha, amarelinha.', 'paviflex'],
    escritorio: ['Carpete Desso AirMaster', 'Em placas, retém quatro vezes mais pó fino que um carpete comum. Para piso elevado, o vinílico Square.', 'desso'],
    loja: ['Durafloor LVT Idea', 'Régua vinílica com cara de madeira, pensada para loja, restaurante e consultório.', 'lvt-durafloor'],
    hotel: ['Porcelanato Biancogres Marmo', 'O alto brilho do mármore com a praticidade do porcelanato.', 'biancogres'],
    playground: ['ImpactSoft Play 50', 'Borracha que amortece impacto e deixa a água passar. Nem precisa de contrapiso.', 'impactsoft'],
    garagem: ['Epóxi ou P.U. autonivelante', 'O epóxi é forte, aguenta impacto e serve também para armazém e oficina. O P.U. nivela sozinho.', 'autonivelante'],
    jardim: ['Grama sintética', 'Somos distribuidores e instalamos com equipe própria.', 'grama'],
    casa: ['Laminado Eucafloor Elegance', 'Tábuas largas, de 29,5 cm, com 16 anos de garantia para uso residencial.', 'eucafloor']
  };
  var secao = $('.sala'), tela = $('.sala-tela'), chao = $('.sala-chao');
  var pedido = new URLSearchParams(location.search).get('lugar');   /* vem do mostruário: index.html?lugar=escola */
  var sala = null, lugar = C.lugares[pedido] ? pedido : ($('input[name=lugar]:checked') || {}).value || 'quadra', fonte = false, espera = 0, cimento = false, vista = false;

  function mede() {
    if (!sala) return;
    var q = secao.getBoundingClientRect(), c = chao.getBoundingClientRect(), w = secao.clientWidth;
    var junta = c.top - q.top, fim = c.bottom - q.top, vao = fim - junta, margem = parseFloat(getComputedStyle(chao).paddingLeft);
    tela.style.height = Math.ceil(fim) + 'px';
    sala.geometria({ w: w, h: Math.ceil(fim), cabeca: 0, junta: junta });
    if (!fonte) return;
    if (w < 720 || vao > w * .6) sala.titulo(['Pé no', 'chão'], { x: margem, y: junta + vao * .53, w: Math.min(w * .80, vao * 1.12) });
    else sala.titulo(['Pé no chão'], { x: margem, y: junta + vao * .50, w: Math.min(w * .64, vao * 2.7) });
  }
  function semSala() {
    sala = null; secao.classList.remove('viva'); secao.classList.add('parada');
    chao.style.background = 'url(img/rodape/' + lugar + '.webp) 40% 0 / cover';
  }
  function mostra(id, animar) {
    clearTimeout(espera);
    if (sala) sala.piso(id, animar && !calmo); else semSala();
  }
  function prepara(id) { if (sala && !sala.aquece(id, true)) setTimeout(prepara, 50, id); }
  function aqueceTodos() {
    var fila = Object.keys(INDICA).filter(function (i) { return i !== lugar; });
    (function passo() {
      if (!sala || !fila.length) return;
      if (sala.estado().instalando || document.hidden || r > .05 && r < 5.8) return void setTimeout(passo, 900);
      if (sala.aquece(fila[0])) fila.shift();
      setTimeout(passo, 260);
    })();
  }
  /* quando a pessoa chega, a frase está marcada no cimento; em seguida o piso é instalado por cima */
  function instala() {
    if (!sala || !cimento || !fonte || !vista || secao.classList.contains('viva')) return;
    secao.classList.add('viva'); espera = setTimeout(function () { mostra(lugar, true); }, 700);
  }
  function abreSala() {
    if (abreSala.feito) return; abreSala.feito = true;
    try {
      sala = new Sala(tela, {
        aoFalhar: semSala,
        aoTrocar: function (id) { if (id === 'contrapiso') { cimento = true; instala(); } else secao.classList.add('viva'); },
        aoFinalizar: function (id) { if (id !== 'contrapiso' && !abreSala.quente) { abreSala.quente = true; aqueceTodos(); } }
      });
    } catch (e) { return semSala(); }
    mede();
    sala.piso(calmo ? lugar : 'contrapiso', false);
    if (!calmo) prepara(lugar);
    var pronta = function () { if (fonte) return; fonte = true; mede(); instala(); };
    if (document.fonts && document.fonts.load) { document.fonts.load('800 expanded 100px Archivo', 'Pé no chão').then(pronta, pronta); setTimeout(pronta, 2500); } else pronta();
    var larg = 0, alt = 0;
    new ResizeObserver(function () {
      var w = secao.clientWidth, h = secao.offsetHeight;
      if (Math.abs(w - larg) < 1 && Math.abs(h - alt) < 1) return;
      larg = w; alt = h; mede();
    }).observe(secao);
    olha(tela, function (sim) { if (sala) sala.visivel(sim); });
  }
  aparece(secao, '1400px', abreSala);
  aparece(secao, '-45% 0px', function () { vista = true; instala(); });

  /* uma escolha só: chão da sala, indicação, pedido e piso do fim da página */
  function escolhe(id, origem) {
    if (!INDICA[id]) return;
    lugar = id;
    var d = INDICA[id], p = $('.indica'), nome = el('a', '', d[0]), todas = el('a', '', 'Ver outros pisos para ' + C.lugares[id].toLowerCase());
    nome.href = 'pisos.html#' + d[2]; todas.href = 'pisos.html?lugar=' + id;
    p.textContent = ''; p.append(nome, '. ' + d[1] + ' ', todas);
    var radio = $('.amostras input[value=' + id + ']'), fila = $('.amostras'); radio.checked = true;
    if (origem !== 'bandeja') fila.scrollLeft = radio.parentNode.offsetLeft - fila.clientWidth / 2 + radio.parentNode.offsetWidth / 2;
    if (origem !== 'pedido') $('.frase select').value = id;
    $('.rodape-piso').src = 'img/rodape/' + id + '.webp';
    $('.atalhos a[href*=wa]').href = 'https://wa.me/5511998079022?text=' + encodeURIComponent('Olá! Preciso de piso para ' + $('.frase option[value=' + id + ']').textContent + '.');
    if (sala && !cimento && !calmo) return;            /* ainda abrindo: o piso escolhido entra na instalação */
    if (sala || abreSala.feito) mostra(id, origem === 'bandeja');
  }
  $$('.amostras input').forEach(function (i) {
    i.addEventListener('change', function () { escolhe(i.value, 'bandeja'); });
    var antes = function () { prepara(i.value); };
    i.parentNode.addEventListener('pointerenter', antes); i.addEventListener('focus', antes);
  });
  $('.frase select').addEventListener('change', function () { escolhe(this.value, 'pedido'); });
  escolhe(lugar);

  /* ============================================== 737: o número feito das próprias amostras
     A largura da régua é procurada até caberem 737 dentro dos algarismos. Do claro, em cima, ao escuro, embaixo. */
  var NUM = [3391, 1037], TRACO = 'M0 18 1057 18 1057 155 987 227 919 301 860 369 804 439 771 484 725 555 698 603 672 659 655 700 641 742 629 785 620 829 614 869 612 899 610 1020 227 1020 226 1007 228 962 233 921 240 882 250 839 264 791 282 742 302 695 327 645 353 599 383 551 414 507 446 464 499 402 541 355 622 274 1 274ZM1678 0 1775 2 1816 5 1872 13 1938 27 1965 35 2013 54 2041 67 2077 88 2098 104 2113 118 2131 137 2152 163 2162 181 2169 198 2176 218 2179 233 2182 258 2183 284 2182 299 2174 337 2165 360 2154 381 2141 401 2125 420 2093 448 2076 460 2052 473 2027 485 2001 494 2001 499 2047 512 2071 521 2092 531 2111 542 2130 555 2147 569 2168 592 2180 609 2192 628 2202 649 2211 679 2216 701 2219 734 2219 752 2216 787 2212 805 2197 842 2178 873 2155 902 2130 925 2101 946 2056 971 2008 991 1959 1007 1907 1019 1842 1029 1781 1035 1713 1037 1646 1037 1568 1032 1505 1025 1437 1011 1388 997 1337 977 1297 957 1255 929 1228 905 1214 891 1199 871 1179 838 1165 803 1161 784 1158 762 1157 713 1158 713 1473 713 1475 713 1475 750 1478 760 1488 779 1502 794 1521 806 1547 817 1578 825 1621 830 1667 832 1711 830 1751 826 1777 820 1801 812 1825 800 1840 788 1858 768 1866 754 1874 732 1877 704 1876 689 1871 671 1863 654 1849 639 1837 630 1823 622 1808 615 1777 607 1759 605 1597 605 1595 603 1595 414 1712 414 1750 410 1777 404 1790 398 1807 389 1817 381 1831 367 1842 349 1847 327 1847 304 1843 284 1833 264 1817 247 1803 235 1788 226 1768 217 1747 211 1725 206 1697 203 1667 202 1627 205 1603 210 1568 222 1543 235 1529 246 1516 260 1508 275 1504 289 1503 316 1198 315 1198 272 1201 238 1206 217 1220 185 1234 162 1256 136 1283 111 1309 92 1349 68 1397 47 1449 30 1483 21 1543 10 1581 5 1620 2ZM2334 18 3391 18 3391 155 3321 227 3252 301 3193 369 3138 439 3104 484 3059 555 3032 603 3006 659 2989 700 2974 742 2962 785 2953 829 2948 869 2946 899 2944 1020 2560 1020 2560 1007 2562 962 2567 921 2573 882 2583 839 2598 791 2615 742 2635 695 2660 645 2687 599 2717 551 2748 507 2780 464 2832 402 2875 355 2955 274 2335 274Z';
  var numero = $('.numero'), mt = $('canvas', numero), lupa = $('.lupa'), agora = $('.familia-agora'), convite = agora.innerHTML;
  var folha = new Image(), pecas = null, celas = [], fundo = document.createElement('canvas'), escala = 1, postas = 0, em = -1, familia = '', forca = { v: 0 };
  function oklch(hex) {
    var v = [0, 2, 4].map(function (k) { return Math.pow(parseInt(hex.substr(k, 2), 16) / 255, 2.2); });
    var l = Math.cbrt(.4122 * v[0] + .5363 * v[1] + .0515 * v[2]), m = Math.cbrt(.2119 * v[0] + .6807 * v[1] + .1074 * v[2]), s = Math.cbrt(.0883 * v[0] + .2817 * v[1] + .63 * v[2]);
    var a = 1.978 * l - 2.4286 * m + .4506 * s, b = .0259 * l + .7828 * m - .8087 * s;
    return [.2105 * l + .7936 * m - .0041 * s, Math.hypot(a, b), (Math.atan2(b, a) * 180 / Math.PI + 360) % 360];
  }
  function lePecas() {
    var t = [];
    C.linhas.forEach(function (l) {
      l.colecoes.forEach(function (c) {
        var hx = C.cartelas[c[2]][7];
        for (var i = 0; i < hx.length / 6; i++) { var h = hx.substr(i * 6, 6), o = oklch(h); t.push({ n: t.length, cor: '#' + h, linha: l, colecao: c, i: i, L: o[0], k: o[1] < .016 ? -100 - o[1] : (o[2] + 340) % 360 }); }
      });
    });
    return t.sort(function (a, b) { return b.L - a.L; });
  }
  function divide() {
    var mw = 1130, e = mw / NUM[0], mh = Math.ceil(NUM[1] * e), m = document.createElement('canvas'), x = m.getContext('2d', { willReadFrequently: true });
    m.width = mw; m.height = mh; x.scale(e, e); x.fill(new Path2D(TRACO));
    var d = x.getImageData(0, 0, mw, mh).data, W1 = mw + 1, S = new Float64Array(W1 * (mh + 1));
    for (var j = 0; j < mh; j++) for (var i = 0, l = 0; i < mw; i++) { l += d[(j * mw + i) * 4 + 3] / 255; S[(j + 1) * W1 + i + 1] = S[j * W1 + i + 1] + l; }
    var cheio = function (x0, y0, x1, y1) { x0 = Math.max(0, Math.round(x0)); y0 = Math.max(0, Math.round(y0)); x1 = Math.min(mw, Math.round(x1)); y1 = Math.min(mh, Math.round(y1)); return x1 <= x0 || y1 <= y0 ? 0 : S[y1 * W1 + x1] - S[y0 * W1 + x1] - S[y1 * W1 + x0] + S[y0 * W1 + x0]; };
    function grade(filas) {
      var b = mh / filas, a = b * 2.6, r = [];
      for (var j = 0; j < filas; j++) for (var x = -a * ((j * .37) % 1); x < mw; x += a) { var f = cheio(x, j * b, x + a, (j + 1) * b) / (a * b); if (f > .004) r.push({ j: j, x0: x, x1: x + a, y0: j * b, y1: (j + 1) * b, f: f }); }
      return r;
    }
    var certas = function (g) { return g.filter(function (c) { return c.f > .3; }).length; }, n = pecas.length, melhor = null;
    for (var f = 16; f < 44; f += .125) { var g = grade(f), q = certas(g); if (q >= n) { melhor = g; break; } }
    /* sobra de borda vira parte da régua vizinha, como o recorte junto à parede */
    var r = [];
    melhor.forEach(function (c, i) {
      if (c.f > .3) return r.push(c);
      var v = melhor[i + 1], u = melhor[i - 1];
      if (v && v.j === c.j && v.f > .3 && Math.abs(v.x0 - c.x1) < 1) v.x0 = c.x0; else if (u && u.j === c.j && u.f > .3 && Math.abs(u.x1 - c.x0) < 1) u.x1 = c.x1; else r.push(c);
    });
    var porFila = {}, usadas = 0; r.forEach(function (c) { (porFila[c.j] = porFila[c.j] || []).push(c); });
    Object.keys(porFila).map(Number).sort(function (a, b) { return a - b; }).forEach(function (j) {
      var fila = porFila[j], leva = pecas.slice(usadas, usadas + fila.length); usadas += fila.length;
      while (leva.length < fila.length) leva.push(pecas[pecas.length - 1 - leva.length % 40]);
      leva.sort(function (a, b) { return a.k - b.k; }); fila.forEach(function (c, i) { c.p = leva[i]; });
    });
    r.forEach(function (c) { ['x0', 'x1', 'y0', 'y1'].forEach(function (k) { c[k] /= e; }); c.vez = c.x0 / NUM[0] * .8 + Math.random() * .2; });
    return r.sort(function (a, b) { return a.vez - b.vez; });
  }
  function assenta(ate) {                              /* põe mais réguas no fundo, sem apagar as que já estão */
    var c = fundo.getContext('2d'), u = 1 / escala;
    for (; postas < ate; postas++) {
      var q = celas[postas], x = Math.round(q.x0 * escala) * u, y = Math.round(q.y0 * escala) * u, w = Math.round(q.x1 * escala) * u - x, h = Math.round(q.y1 * escala) * u - y;
      if (folha.naturalWidth) c.drawImage(folha, q.p.n % 24 * 112, Math.floor(q.p.n / 24) * 44, 112, 44, x, y, w, h); else { c.fillStyle = q.p.cor; c.fillRect(x, y, w, h); }
      c.fillStyle = 'rgba(0,0,0,.24)'; c.fillRect(x, y, u, h); c.fillRect(x, y, w, u); c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(x + u, y + u, w - u, u);
    }
  }
  function pintaNumero() {
    var c = mt.getContext('2d'), t = new Path2D(TRACO); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, mt.width, mt.height);
    if (postas < celas.length) { c.setTransform(escala, 0, 0, escala, 0, 0); c.fillStyle = 'rgba(15,58,36,.10)'; c.fill(t); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; }
    c.drawImage(fundo, 0, 0); c.setTransform(escala, 0, 0, escala, 0, 0);
    if (forca.v > 0) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(233,238,233,' + forca.v * .88 + ')'; celas.forEach(function (q) { if (q.p.linha.familia !== familia) c.fillRect(q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0); }); }
    if (em >= 0) { var q = celas[em]; c.globalCompositeOperation = 'source-atop'; c.strokeStyle = '#fff'; c.lineWidth = 3 * (devicePixelRatio || 1) / escala; c.strokeRect(q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0); }
    c.globalCompositeOperation = 'destination-in'; c.fillStyle = '#000'; c.fill(t); c.globalCompositeOperation = 'source-over';
  }
  function preparaNumero() {
    var w = numero.clientWidth, d = Math.min(devicePixelRatio || 1, w < 760 ? 3 : 2); escala = w * d / NUM[0];
    mt.width = fundo.width = Math.round(w * d); mt.height = fundo.height = Math.round(NUM[1] * escala); mt.style.height = mt.height / d + 'px';
    fundo.getContext('2d').setTransform(escala, 0, 0, escala, 0, 0); postas = 0; em = -1; lupa.classList.remove('vista');
  }
  aparece(numero, '700px', function () {
    pecas = lePecas(); celas = divide(); preparaNumero(); pintaNumero(); ScrollTrigger.refresh(true);
    var vai = { v: 0 }, chegou = new Promise(function (ok) { folha.onload = folha.onerror = ok; folha.src = 'img/mosaico-amostras.webp'; });
    aparece(numero, '0px 0px -30% 0px', function () {
      chegou.then(function () {
        if (calmo) { assenta(celas.length); return pintaNumero(); }
        gsap.to(vai, { v: 1, duration: 1.7, ease: 'power1.inOut', onUpdate: function () { assenta(Math.round(vai.v * celas.length)); pintaNumero(); } });
      });
    });
    var antes = numero.clientWidth; addEventListener('resize', function () { if (numero.clientWidth === antes) return; antes = numero.clientWidth; var n = postas; preparaNumero(); assenta(n); pintaNumero(); });
  });

  function qual(e) {
    var q = mt.getBoundingClientRect(), x = (e.clientX - q.left) / q.width * NUM[0], y = (e.clientY - q.top) / q.width * NUM[0];
    for (var i = 0; i < postas; i++) { var c = celas[i]; if (x >= c.x0 && x < c.x1 && y >= c.y0 && y < c.y1) return i; }
    return -1;
  }
  function aponta(e) {
    var n = qual(e); if (n < 0) return larga();
    if (n !== em) {
      em = n; pintaNumero(); var p = celas[n].p;
      $('i', lupa).style.backgroundColor = p.cor; GF.recorte($('i', lupa), p.colecao[2], p.i); $('b', lupa).textContent = p.linha.nome; $('small', lupa).textContent = p.colecao[0] || p.linha.marca || '';
    }
    lupa.classList.add('vista');
    var q = numero.getBoundingClientRect(), x = e.clientX - q.left, y = e.clientY - q.top, lx = x + 22 + 164 > q.width ? x - 22 - 164 : x + 22;
    lupa.style.transform = 'translate(' + Math.max(4, lx) + 'px,' + Math.max(y - 170, -60) + 'px)';
  }
  function larga() { lupa.classList.remove('vista'); if (em >= 0) { em = -1; pintaNumero(); } }
  numero.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') aponta(e); });
  numero.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') larga(); });
  numero.addEventListener('click', function (e) {
    var n = qual(e); if (n < 0) return;
    if (!mouse && n !== em) return aponta(e);          /* no dedo: o 1º toque mostra, o 2º abre */
    var p = celas[n].p; location.href = 'pisos.html?amostra=' + p.colecao[2] + '.' + p.i;
  });
  /* passar pela família acende as amostras dela no número */
  $$('.familias a').forEach(function (a) {
    var id = a.getAttribute('href').split('#')[1], f = C.familias.filter(function (x) { return x[0] === id; })[0], tem = 0;
    C.linhas.forEach(function (l) { if (l.familia === id) l.colecoes.forEach(function (c) { if (C.cartelas[c[2]]) tem += GF.quantas(c[2]); }); });
    var liga = function () { agora.textContent = f[1] + (tem ? ', ' + tem + ' amostras. ' : '. ') + f[2]; if (!pecas) return; if (tem) familia = id; gsap.to(forca, { v: tem ? 1 : 0, duration: .3, overwrite: true, onUpdate: pintaNumero }); };
    var desliga = function () { agora.innerHTML = convite; if (pecas) gsap.to(forca, { v: 0, duration: .3, overwrite: true, onUpdate: pintaNumero }); };
    a.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') liga(); }); a.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') desliga(); });
    a.addEventListener('focus', function () { if (a.matches(':focus-visible')) liga(); }); a.addEventListener('blur', desliga);
  });

  /* ============================================================== pedido */
  var separadas;
  function mostraSeparadas() {
    var ul = $('.levadas ul'); ul.textContent = ''; separadas = GF.separadas.lista();
    separadas.forEach(function (a) {
      var li = el('li'), i = el('i'); i.style.backgroundColor = GF.cor(a[0], a[1]); GF.recorte(i, a[0], a[1]);
      li.append(i, el('span', '', GF.nome(a[0]) + ', amostra ' + (a[1] + 1))); ul.append(li);
    });
    $('.levadas').hidden = !separadas.length;
  }
  mostraSeparadas(); document.addEventListener('amostras', mostraSeparadas);
  $('.recado').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, v = function (n) { return f.elements[n].value.trim(); }, s = f.elements.lugar;
    var t = 'Olá! Preciso de piso para ' + s.options[s.selectedIndex].text;
    if (v('area')) t += ', com cerca de ' + v('area').replace(/\s*m.?$/i, '') + ' m²';
    if (v('cidade')) t += ', em ' + v('cidade');
    t += '.'; if (v('nome')) t += ' Meu nome é ' + v('nome') + '.';
    if (v('text')) t += '\n\n' + v('text');   /* o nome é o que o wa.me lê se o envio for sem script */
    if (separadas.length) t += '\n\nSeparei estas amostras no mostruário do site:' + separadas.map(function (a) { return '\n- ' + GF.nome(a[0]) + ', amostra ' + (a[1] + 1); }).join('');
    window.open(f.action + '?text=' + encodeURIComponent(t), '_blank', 'noopener');
  });

  /* ================================================== links para a própria página */
  function alturaDe(id) {
    if (id === 'inicio') return 0;
    if (id === 'servico' && gatilho) return yDaCena(R.etapa[0] + .2);
    if (id === 'obras' && presa) return presa.start;
    var a = document.getElementById(id); if (!a) return null;
    var t = $('h1, h2, h3', a) || a;       /* o título nunca para atrás do cabeçalho */
    return Math.max(0, Math.min(a.getBoundingClientRect().top, t.getBoundingClientRect().top - topo.offsetHeight - 22) + scrollY);
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var id = a.getAttribute('href').slice(1), y = alturaDe(id); if (y === null) return;
    e.preventDefault(); rolaAte(function () { return alturaDe(id); }); history.replaceState(null, '', '#' + id);
    if (a.classList.contains('pular')) { var d = document.getElementById(id); d.tabIndex = -1; d.focus({ preventScroll: true }); }
  });

  /* quem chega por um endereço com # vai direto ao ponto. Se algo acima mudar de altura antes de a pessoa rolar, acerta de novo */
  var veio = null;
  function chega() {
    var id = location.hash.slice(1), y = id && alturaDe(id); if (!y) return;
    if (lenis) { lenis.resize(); lenis.scrollTo(y, { immediate: true }); } else window.scrollTo(0, y);
    veio = scrollY;
  }
  function revisa() { if (veio !== null && Math.abs(scrollY - veio) < 4) chega(); }

  /* primeiro o texto aparece; só então a placa de vídeo entra */
  pintaTopo();
  requestAnimationFrame(function () { setTimeout(function () {
    abrePalco();
    var pronta = function () {
      ScrollTrigger.refresh(); chega();
    };
    if (document.readyState === 'complete') pronta(); else addEventListener('load', pronta);
  }); });
})();
