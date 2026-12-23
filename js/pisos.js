/* pisos.js: monta o mostruário a partir do catalogo.js */
(function () {
  'use strict';
  var C = window.CATALOGO, GF = window.GF, $ = GF.$, $$ = GF.$$, el = GF.el, S = GF.separadas;
  var ARTIGO = { quadra: 'uma quadra', academia: 'uma academia', hospital: 'um hospital ou clínica', escola: 'uma escola', escritorio: 'um escritório', loja: 'uma loja', hotel: 'um hotel', playground: 'um playground', garagem: 'uma garagem ou galpão', jardim: 'um jardim', casa: 'uma casa' };
  var lista = $('.lista'), conta = $('.conta'), selFam = $('select[name=familia]'), selLug = $('select[name=lugar]');
  function lig(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1]; }

  /* número e unidade, e nome e número da norma ou do modelo, ficam sempre na mesma linha */
  function medida(t) { return t.replace(/ (×|mm|cm|m²|kg|dB)(?![\wà-ú])/g, '\u00a0$1').replace(/× /g, '×\u00a0').replace(/(ISO|Classe|NRC|Play|Duplo) (?=T?\d)/g, '$1\u00a0'); }

  /* ----------------------------------------------------------- montagem */
  C.familias.forEach(function (f) { selFam.add(new Option(f[1].toLowerCase(), f[0])); });
  Object.keys(C.lugares).forEach(function (l) { selLug.add(new Option(ARTIGO[l], l)); });

  function chapas(l, c) {
    var caixa = el('div', 'chapas'), nome = GF.nome(c[2]);
    caixa.setAttribute('role', 'group'); caixa.setAttribute('aria-label', 'Amostras de ' + nome);
    for (var i = 0; i < GF.quantas(c[2]); i++) {
      var b = el('button', 'chapa'); b.type = 'button'; b.dataset.c = c[2]; b.dataset.i = i; b.title = 'Amostra ' + (i + 1);
      b.style.backgroundColor = GF.cor(c[2], i); b.setAttribute('aria-label', nome + ', amostra ' + (i + 1)); b.setAttribute('aria-pressed', S.tem(c[2], i));
      caixa.append(b);
    }
    return caixa;
  }
  C.familias.forEach(function (f) {
    var sec = el('section', 'familia'), faixa = el('div', 'faixa'), volta = el('a', '', 'Filtrar'); sec.id = f[0];
    volta.href = '#busca'; faixa.append(el('h2', '', f[1]), volta); sec._nome = f[1];
    sec.append(faixa, el('p', 'familia-texto', f[2])); if (f[3]) sec.append(el('p', 'familia-mais', f[3]));
    C.linhas.filter(function (l) { return l.familia === f[0]; }).forEach(function (l) {
      var art = el('article', 'linha'), tx = el('div', 'linha-texto'), cr = el('div', 'linha-cores'); art.id = l.id; art._l = l;
      tx.append(el('h3', '', l.nome));
      if (l.marca && l.nome.indexOf(l.marca) < 0) tx.append(el('p', 'fabricante', l.marca));
      tx.append(el('p', '', medida(l.texto)));
      if (l.geral) tx.append(el('p', 'usos', l.geral));
      else if (l.lugares.length) {
        var u = el('p', 'usos', 'Para ');
        l.lugares.forEach(function (p, n) {
          var a = el('a', '', (l.chama && l.chama[p]) || C.lugares[p].toLowerCase()); a.href = 'pisos.html?lugar=' + p; a.dataset.lugar = p;
          u.append(n ? (n === l.lugares.length - 1 ? ' e ' : ', ') : '', a);
        });
        u.append('.'); tx.append(u);
      }
      l.colecoes.forEach(function (c) {
        var d = el('div', 'colecao');
        if (c[0]) d.append(el('h4', '', c[0])); if (c[1]) d.append(el('p', '', medida(c[1])));
        d.append(chapas(l, c)); cr.append(d);
      });
      if (l.fotos) {
        var fs = el('ul', 'fotos-linha');
        l.nomes.forEach(function (n, i) {
          var li = el('li'), im = new Image(200, 194); im.loading = 'lazy'; im.alt = ''; im.src = C.base + l.fotos.replace('#', i + 1);
          li.append(im, el('span', '', n)); fs.append(li);
        });
        cr.append(fs);
      }
      if (l.modelos) {
        var ms = el('ul', 'modelos');
        l.modelos.forEach(function (m) {
          var li = el('li'), im = new Image(200, 194), d = el('div'); im.loading = 'lazy'; im.alt = ''; im.src = C.base + m[2];
          d.append(el('h4', '', m[0]), el('p', '', medida(m[1]))); li.append(im, d); ms.append(li);
        });
        cr.append(ms);
      }
      if (l.amostra) { var im = new Image(360, 240); im.loading = 'lazy'; im.alt = ''; im.className = 'ilustra'; im.src = 'img/amostras/' + l.amostra + '.webp'; cr.append(im); }
      art.append(tx, cr); sec.append(art);
    });
    lista.append(sec);
  });

  /* a foto da cartela só é baixada quando a coleção chega perto da tela; até lá fica a cor média */
  var olho = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return; olho.unobserve(e.target);
      $$('.chapa', e.target).forEach(function (b) { GF.recorte(b, b.dataset.c, +b.dataset.i); });
    });
  }, { rootMargin: '500px' });
  $$('.chapas', lista).forEach(function (c) { olho.observe(c); });

  /* ------------------------------------------------------------- filtro */
  function filtra(gravar) {
    var fam = selFam.value, lug = selLug.value, nl = 0, na = 0, nm = 0;
    $$('.familia', lista).forEach(function (sec) {
      var ha = false;
      $$('.linha', sec).forEach(function (art) {
        var l = art._l, sim = (!fam || l.familia === fam) && (!lug || l.lugares.indexOf(lug) >= 0);
        art.hidden = !sim; if (!sim) return;
        ha = true; nl++; nm += (l.modelos || []).length; l.colecoes.forEach(function (c) { na += GF.quantas(c[2]); });
      });
      sec.hidden = !ha; $('h2', sec).textContent = sec._nome + (lug ? ' para ' + C.lugares[lug].toLowerCase() : '');
    });
    $('.vazio').hidden = nl > 0;
    if (!nl) $('.vazio p').textContent = 'Este mostruário não traz ' + selFam.options[selFam.selectedIndex].text + ' para ' + ARTIGO[lug] + '.';
    conta.textContent = nl ? nl + (nl > 1 ? ' linhas' : ' linha') + (na ? ' e ' + na + (na > 1 ? ' amostras' : ' amostra') + '. Escolha as que gostar e elas ficam separadas para o orçamento.' : (nm ? ' e ' + nm + ' modelos.' : '.')) : '';
    $$('a[href*="#contato"]').forEach(function (a) { a.href = 'index.html' + (lug ? '?lugar=' + lug : '') + '#contato'; });
    if (gravar) {
      var q = []; if (fam) q.push('familia=' + fam); if (lug) q.push('lugar=' + lug);
      try { history.replaceState(null, '', location.pathname + (q.length ? '?' + q.join('&') : '')); } catch (e) { /* aberto direto do disco */ }
    }
  }
  var q = new URLSearchParams(location.search);
  if (C.lugares[q.get('lugar')]) selLug.value = q.get('lugar');
  if (C.familias.some(function (f) { return f[0] === q.get('familia'); })) selFam.value = q.get('familia');
  selFam.addEventListener('change', function () { filtra(true); }); selLug.addEventListener('change', function () { filtra(true); });
  lista.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-lugar]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); selFam.value = ''; selLug.value = a.dataset.lugar; filtra(true); $('.busca').scrollIntoView(); selLug.focus({ preventScroll: true });
  });
  $('.vazio button').addEventListener('click', function () { selFam.value = ''; filtra(true); selFam.focus(); });
  filtra(false);

  /* -------------------------------------------------- amostras separadas */
  var balcao = $('.balcao'), caixa = $('.balcao-chapas'), aviso = $('.balcao-aviso');
  function arruma() {
    var a = S.lista(); caixa.textContent = '';
    a.forEach(function (s) {
      var b = el('button', 'chapa'), n = GF.nome(s[0]) + ', amostra ' + (s[1] + 1);
      b.type = 'button'; b.dataset.c = s[0]; b.dataset.i = s[1]; b.title = n + '. Devolver'; b.setAttribute('aria-label', 'Devolver ' + n);
      b.style.backgroundColor = GF.cor(s[0], s[1]); GF.recorte(b, s[0], s[1]); caixa.append(b);
    });
    balcao.hidden = !a.length; document.body.classList.toggle('com-balcao', !!a.length);
    $('.balcao b').textContent = a.length + (a.length > 1 ? ' amostras separadas' : ' amostra separada');
    var nomes = []; a.forEach(function (s) { var n = GF.nome(s[0]); if (nomes.indexOf(n) < 0) nomes.push(n); });
    aviso.textContent = lig(nomes);
  }
  function mexe(chave, i) {
    var r = S.alterna(chave, i), marcada = $('.achada'); arruma(); if (marcada) marcada.classList.remove('achada');
    if (r === null) { aviso.textContent = 'Cabem ' + S.max + ' por vez. Devolva uma para separar outra.'; if (!aviso.offsetWidth) $('.balcao b').textContent = 'Só cabem ' + S.max + '. Devolva uma.'; return; }
    $$('.lista .chapa[data-c="' + chave + '"][data-i="' + i + '"]').forEach(function (b) { b.setAttribute('aria-pressed', r); });
  }
  document.addEventListener('click', function (e) { var b = e.target.closest('.chapa'); if (b) mexe(b.dataset.c, +b.dataset.i); });
  $('.balcao-limpa').addEventListener('click', function () {
    S.limpa(); $$('.lista .chapa[aria-pressed=true]').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); }); arruma(); conta.focus({ preventScroll: true });
  });
  arruma();
  document.addEventListener('amostras', function () {
    arruma(); $$('.lista .chapa').forEach(function (b) { b.setAttribute('aria-pressed', S.tem(b.dataset.c, +b.dataset.i)); });
  });

  /* o endereço pode apontar para uma família ou linha: pisos.html#paviflex */
  function vai(e) { var t = location.hash && document.getElementById(location.hash.slice(1)); if (t && lista.contains(t)) t.scrollIntoView({ behavior: e ? 'auto' : 'instant' }); }
  addEventListener('hashchange', vai);
  /* e o mosaico da página inicial aponta a amostra clicada: pisos.html?amostra=cartela.12 */
  var pista = (q.get('amostra') || '').match(/^([\w-]+)\.(\d+)$/), achada = pista && $('.lista .chapa[data-c="' + pista[1] + '"][data-i="' + pista[2] + '"]');
  function chega() {
    if (!achada) return vai();
    /* para no nome da linha se a amostra couber junto na tela; se não, centraliza a amostra */
    var l = achada.closest('.linha'), cabe = achada.getBoundingClientRect().bottom - l.getBoundingClientRect().top < innerHeight - 240;
    achada.classList.add('achada'); (cabe ? l : achada).scrollIntoView({ block: cabe ? 'start' : 'center', behavior: 'instant' });
  }
  chega();
  /* a letra definitiva muda as alturas; só corrige se a pessoa ainda não rolou */
  var onde = scrollY;
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (Math.abs(scrollY - onde) < 3) chega(); });
})();
