/* comum.js: o que a página inicial e o mostruário dividem */
(function () {
  'use strict';
  var C = window.CATALOGO, GF = window.GF = {};
  var $ = GF.$ = function (s, r) { return (r || document).querySelector(s); };
  GF.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  /* cria elemento: el('p', 'classe', 'texto') */
  GF.el = function (tag, classe, texto) { var e = document.createElement(tag); if (classe) e.className = classe; if (texto) e.textContent = texto; return e; };

  /* de que linha e coleção é cada cartela */
  var dono = {};
  C.linhas.forEach(function (l) { l.colecoes.forEach(function (c) { dono[c[2]] = [l, c]; }); });
  GF.nome = function (chave) { var d = dono[chave]; return d[0].nome + (d[1][0] ? ' ' + d[1][0] : ''); };
  GF.quantas = function (chave) { return C.cartelas[chave][7].length / 6; };
  GF.cor = function (chave, i) { return '#' + C.cartelas[chave][7].substr(i * 6, 6); };

  /* mostra só a amostra i de uma cartela. Em porcentagem, para servir em qualquer tamanho */
  GF.recorte = function (el, chave, i) {
    var c = C.cartelas[chave], r = C.recorte, x = c[2] + (i % c[6]) * c[4] - r / 2, y = c[3] + Math.floor(i / c[6]) * c[5] - r / 2;
    el.style.backgroundImage = 'url(' + C.base + chave + '.jpg)';
    el.style.backgroundSize = c[0] / r * 100 + '% ' + c[1] / r * 100 + '%';
    el.style.backgroundPosition = x / (c[0] - r) * 100 + '% ' + y / (c[1] - r) * 100 + '%';
  };

  /* ------------------------------------------------- amostras separadas
     Ficam guardadas neste navegador e vão junto no pedido de orçamento. */
  var CHAVE = 'greenfloor-amostras', MAX = 12, lista = [];
  function le() {
    try {
      lista = (JSON.parse(localStorage.getItem(CHAVE)) || []).filter(function (a) { return a && dono[a[0]] && a[1] >= 0 && a[1] < GF.quantas(a[0]); }).slice(0, MAX);
    } catch (e) { /* navegação privada: fica a lista desta página */ }
  }
  le();
  /* outra aba mexeu, ou a pessoa voltou pelo navegador: relê e avisa a página */
  function confere() { le(); document.dispatchEvent(new Event('amostras')); }
  addEventListener('storage', function (e) { if (!e.key || e.key === CHAVE) confere(); });
  addEventListener('pageshow', function (e) { if (e.persisted) confere(); });
  function acha(chave, i) { for (var n = 0; n < lista.length; n++) if (lista[n][0] === chave && lista[n][1] === i) return n; return -1; }
  function grava() { try { localStorage.setItem(CHAVE, JSON.stringify(lista)); } catch (e) { /* navegação privada: vale só nesta página */ } }
  GF.separadas = {
    max: MAX,
    lista: function () { return lista.slice(); },
    tem: function (chave, i) { return acha(chave, i) >= 0; },
    /* devolve true se separou, false se devolveu, null se já não cabe */
    alterna: function (chave, i) {
      var n = acha(chave, i);
      if (n >= 0) lista.splice(n, 1); else if (lista.length >= MAX) return null; else lista.push([chave, i]);
      grava(); return n < 0;
    },
    limpa: function () { lista = []; grava(); }
  };

  /* ---------------------------------------------------------- cabeçalho */
  var topo = $('.topo'), menu = $('.menu'), abre = $('.abre-menu');
  function fecha() { menu.classList.remove('aberto'); abre.setAttribute('aria-expanded', 'false'); }
  abre.addEventListener('click', function () { abre.setAttribute('aria-expanded', menu.classList.toggle('aberto')); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) fecha(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.classList.contains('aberto')) { fecha(); abre.focus(); } });
  document.addEventListener('pointerdown', function (e) { if (menu.classList.contains('aberto') && !topo.contains(e.target)) fecha(); });
})();
