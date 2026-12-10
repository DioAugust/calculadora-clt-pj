/* Calculadora CLT x PJ · interface. Nada sai do navegador: sem rede, sem cookies, sem armazenamento. */
(function () {
  'use strict';
  var C = window.CalcCLTPJ;
  var $ = function (id) { return document.getElementById(id); };
  var brl = C.formatBRL;
  var modo = 'clt'; // 'clt' = tenho CLT, mostra PJ equivalente; 'pj' = tenho PJ, mostra CLT equivalente
  var PJ_MIN_UTIL = 250000; // R$ 2.500: abaixo disso pró-labore mínimo, DAS e contador passam do faturamento (conferência manual)
  var CAMPOS = ['valor', 'vr', 'saude', 'contador', 'pl'];

  var LIM = { cltMin: C.K.SALARIO_MINIMO, cltMax: 10000000, pjMin: C.K.SALARIO_MINIMO, pjMax: C.K.LIMITE_BUSCA };

  function pct(num, den, casas) {
    var v = (num / den) * 100;
    return v.toFixed(casas == null ? 1 : casas).replace('.', ',') + '%';
  }
  function mes(totalAno) { return C.divRound(totalAno, 12); }
  // "R$ 300" quando é redondo, "R$ 300,50" quando não
  function brlCurto(c) { return c % 100 === 0 ? 'R$ ' + String(c / 100).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : brl(c); }

  // ---------- leitura e validação ----------
  function marcar(id, msg) {
    var c = $('c-' + id), e = $('e-' + id);
    if (!c || !e) return;
    if (msg) { c.classList.add('invalido'); e.textContent = msg; $(id).setAttribute('aria-invalid', 'true'); }
    else { c.classList.remove('invalido'); e.textContent = ''; $(id).removeAttribute('aria-invalid'); }
  }

  function lerOpcional(id) {
    var t = $(id).value.trim();
    if (t === '') { marcar(id, ''); return { ok: true, v: null }; }
    var v = C.parseBRL(t);
    if (isNaN(v)) { marcar(id, 'Número inválido. Exemplo: 1.500,00'); return { ok: false }; }
    marcar(id, '');
    return { ok: true, v: v };
  }

  function ler() {
    var ok = true, r = {};
    var t = $('valor').value.trim();
    var v = C.parseBRL(t);
    if (t === '') { marcar('valor', ''); ok = false; r.vazio = true; }
    else if (isNaN(v)) { marcar('valor', 'Número inválido. Exemplo: 8.000,00'); ok = false; }
    else if (modo === 'clt' && v < LIM.cltMin) { marcar('valor', 'O mínimo é o salário mínimo de 2026: ' + brl(LIM.cltMin) + '.'); ok = false; }
    else if (modo === 'clt' && v > LIM.cltMax) { marcar('valor', 'Máximo da calculadora: ' + brl(LIM.cltMax) + '.'); ok = false; }
    else if (modo === 'pj' && v < LIM.pjMin) { marcar('valor', 'Informe pelo menos ' + brl(LIM.pjMin) + ' de faturamento.'); ok = false; }
    else if (modo === 'pj' && v > LIM.pjMax) { marcar('valor', 'Máximo da calculadora: ' + brl(LIM.pjMax) + '.'); ok = false; }
    else marcar('valor', '');
    r.valor = v;

    var vr = lerOpcional('vr'), sa = lerOpcional('saude'), co = lerOpcional('contador'), pl = lerOpcional('pl');
    if (!vr.ok || !sa.ok || !co.ok || !pl.ok) ok = false;
    // "Vazio: usamos…" só faz sentido com o campo vazio
    $('d-pl').hidden = $('pl').value.trim() !== '';
    r.vrMes = vr.v || 0; r.saudeMes = sa.v || 0;
    r.contadorMes = co.v == null ? C.K.CONTADOR_PADRAO : co.v;
    r.proLaboreManual = pl.v;
    r.dependentes = parseInt($('dep').value, 10) || 0;
    r.contarFGTS = $('fgts').checked;
    r.mesesFaturados = $('meses11').checked ? 11 : 12;
    r.ok = ok;

    // dica (não erro): pró-labore manual abaixo do salário mínimo é elevado ao mínimo pela calculadora
    var a = $('a-pl');
    if (pl.ok && pl.v != null && pl.v < C.K.SALARIO_MINIMO) {
      a.textContent = 'Pró-labore mínimo é o salário mínimo (' + brl(C.K.SALARIO_MINIMO) + '); usamos esse valor.';
      a.hidden = false;
    } else { a.hidden = true; a.textContent = ''; }
    return r;
  }

  function resumoAjustes(d) {
    var p = ['contador ' + brlCurto(d.contadorMes), 'pró-labore ' + (d.proLaboreManual == null ? 'automático' : brlCurto(Math.max(C.K.SALARIO_MINIMO, d.proLaboreManual)))];
    if (d.vrMes || d.saudeMes) p.push('benefícios ' + brlCurto(d.vrMes + d.saudeMes));
    $('resumo-ajustes').textContent = p.join(' · ');
  }

  // ---------- peças de HTML ----------
  function linha(rot, val, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><th scope="row">' + rot + '</th><td>' + val + '</td></tr>'; }
  function rotulo(principal, explicacao) { return principal + (explicacao ? '<small>' + explicacao + '</small>' : ''); }
  function menos(c) { return c === 0 ? 'R$ 0,00 (isento)' : '−' + brl(c); }

  function tabelaCLT(clt) {
    function bloco(titulo, bruto, inss, ir, liq, extra) {
      return '<h3>' + titulo + '</h3><div class="tabrolavel"><table class="tab"><tbody>' +
        linha('Bruto', brl(bruto)) + linha('INSS', menos(inss)) + linha('IR na fonte', menos(ir)) +
        linha('Líquido', brl(liq), 'tot') + '</tbody></table></div>' + (extra || '');
    }
    var x = clt.irMesDetalhe;
    return '<h3 class="sec">CLT · por ano</h3>' +
      bloco('Mês normal (11 meses)', clt.salario, clt.inssMes, clt.irMes, clt.liqMes,
        '<p class="nota">' + (x.simplificado ? 'IR com o desconto simplificado de ' + brl(C.K.DESCONTO_SIMPLIFICADO) + '. ' : '') +
        (x.reducao > 0 ? 'Redução da Lei 15.270/2025: −' + brl(x.reducao) + '.' : 'Sem redução da Lei 15.270/2025 nessa faixa.') + '</p>') +
      bloco('Férias + 1/3 (1 mês)', clt.ferias, clt.inssFerias, clt.irFerias, clt.liqFerias) +
      bloco('13º salário', clt.salario, clt.inss13, clt.ir13, clt.liq13,
        '<p class="nota">13º: INSS e IR à parte, só com as deduções legais.</p>') +
      '<h3>Somando o ano</h3><div class="tabrolavel"><table class="tab"><tbody>' +
      linha(rotulo('Líquido na conta', '11 meses + férias + 13º'), brl(clt.liquidoAno)) +
      (clt.contarFGTS ? linha(rotulo('FGTS depositado', '8% do ano'), brl(clt.fgtsAno)) : linha(rotulo('FGTS', 'fora da conta'), '<s>' + brl(clt.fgtsAno) + '</s>')) +
      linha(rotulo('Benefícios', 'VR/VA e saúde'), brl(clt.beneficios)) +
      linha('Total do ano', brl(clt.totalAno), 'tot') + '</tbody></table></div>';
  }

  function tabelaPJ(pj) {
    var n = pj.mesesFaturados;
    var h = '<h3 class="sec">PJ · por mês</h3><div class="tabrolavel"><table class="tab"><tbody>' +
      linha('Faturamento', brl(pj.faturamento)) +
      linha(rotulo('DAS', 'Anexo ' + pj.anexo + ' · ' + (pj.aliqEf * 100).toFixed(2).replace('.', ',') + '% efetiva'), '−' + brl(pj.das)) +
      linha('Pró-labore bruto', brl(pj.proLabore)) +
      linha(rotulo('INSS do pró-labore', '11%'), menos(pj.inssPL)) +
      linha('IR do pró-labore', menos(pj.irPL)) +
      linha('Contador', '−' + brl(pj.contador)) +
      linha(rotulo('Líquido no bolso', 'pró-labore líquido + lucro isento'), brl(pj.liquidoMes), 'tot') +
      '</tbody></table></div>' +
      '<p class="nota">Fator R: ' + pct(pj.proLabore, pj.faturamento, 2) + ' (precisa de 28% para o Anexo III). Lucro distribuído: ' + brl(pj.lucroDistribuido) + '.</p>' +
      '<h3 class="sec">PJ · por ano</h3><div class="tabrolavel"><table class="tab"><tbody>' +
      linha(rotulo('Faturamento no ano', n + ' meses × ' + brl(pj.faturamento)), brl(n * pj.faturamento)) +
      linha(rotulo('Líquido no ano', n + ' meses × ' + brl(pj.liquidoMes)), brl(pj.totalAno), 'tot') + '</tbody></table></div>' +
      '<p class="nota">Sem férias pagas: guarde ' + brl(pj.reservaFeriasMes) + ' por mês para tirar 30 dias sem ficar sem renda. ' +
      (n === 12 ? 'Esse valor não entra no empate; para contar a folga, ligue a opção de 30 dias sem faturar.' : 'Aqui o empate já conta o mês de folga.') + '</p>';
    if (pj.cenarioA && pj.cenarioB) {
      h += '<h3 class="sec">Pró-labore: por que esse valor</h3><div class="tabrolavel"><table class="tab"><tbody>' +
        linha(rotulo('A · Anexo ' + pj.cenarioA.anexo, 'pró-labore ' + brl(pj.cenarioA.proLabore)), brl(pj.cenarioA.totalAno) + '<br>por ano') +
        linha(rotulo('B · Anexo ' + pj.cenarioB.anexo, 'pró-labore ' + brl(pj.cenarioB.proLabore)), brl(pj.cenarioB.totalAno) + '<br>por ano') +
        '</tbody></table></div><p class="nota">A calculadora usa o cenário que deixa mais dinheiro no bolso.</p>';
    }
    return h;
  }

  function coluna(titulo, valorMes, rotuloBase, base) {
    return '<div class="col"><h2>' + titulo + '</h2><div class="mes">' + brl(valorMes) + '</div>' +
      '<div class="rot">no bolso/mês</div><p class="base">' + rotuloBase + ' <b>' + brl(base) + '</b></p></div>';
  }

  // ---------- renderização ----------
  function vazio(msg) {
    $('destaque').innerHTML = '<div class="vazio">' + msg + '</div>';
    $('lado').innerHTML = ''; $('avisos').innerHTML = ''; $('detalhe-corpo').innerHTML = '';
  }

  function avisosPJ(pj, extra) {
    var h = '';
    if (pj.automatico) {
      h += '<div class="dica-pl">Pró-labore sugerido: <b>' + brl(pj.proLaboreSugerido) + '</b> por mês (Fator R de 28%). ' +
        (pj.anexo === 'III' ? 'Com ele a empresa fica no Anexo III, o mais barato.' :
          'Nesse faturamento compensa ficar no pró-labore mínimo (' + brl(pj.proLabore) + ') e pagar o Anexo V.') + '</div>';
    } else {
      h += '<div class="dica-pl">Com o pró-labore de <b>' + brl(pj.proLabore) + '</b> o Fator R é de ' + pct(pj.proLabore, pj.faturamento, 2) +
        ' e a empresa fica no <b>Anexo ' + pj.anexo + '</b>. ' +
        (pj.anexo === 'V' ? 'Para o Anexo III, o pró-labore sugerido é <b>' + brl(pj.proLaboreSugerido) + '</b>.' : '') + '</div>';
    }
    if (pj.acimaDoLimite || extra) {
      h += '<div class="aviso-ext">Acima de R$ 50 mil por mês entram regras que esta calculadora não cobre (imposto sobre lucros da Lei 15.270/2025). Fale com um contador.</div>';
    }
    return h;
  }

  function grande(c) { return '<span class="v"><span class="rs">R$</span>' + brl(c).replace('R$ ', '') + '</span>'; }

  // Rede de segurança: se o "/mês" não cabe na linha do número (5 a 6 dígitos em tela estreita), reduz a fonte do número até caber.
  // Quando já cabe (os casos comuns), não mexe em nada e o tamanho vem só do CSS.
  function ajustarEquiv() {
    var eq = document.querySelector('.equiv');
    if (!eq) return;
    eq.style.fontSize = '';
    var fs = parseFloat(getComputedStyle(eq).fontSize), min = 24;
    while (eq.getBoundingClientRect().height > fs * 1.3 && fs > min) {
      fs -= 0.5;
      eq.style.fontSize = fs + 'px';
    }
  }

  function render() {
    var d = ler();
    resumoAjustes(d);
    // toggle de férias e detalhamento só aparecem quando há conta; no bloqueio de PJ < R$ 2.500 ficam escondidos
    var bloqueio = modo === 'pj' && d.ok && !d.vazio && d.valor < PJ_MIN_UTIL;
    document.querySelector('.chave.ferias').hidden = bloqueio;
    $('detalhe').hidden = bloqueio;
    if (d.vazio) { vazio('Digite um valor para ver a comparação.'); return; }
    if (!d.ok) { vazio('Corrija o campo marcado para ver a comparação.'); return; }
    if (modo === 'pj' && d.valor < PJ_MIN_UTIL) {
      vazio('Abaixo de R$ 2.500 a conta perde sentido: pró-labore mínimo, DAS e contador passam do faturamento.'); return;
    }

    var opt = { dependentes: d.dependentes, vrMes: d.vrMes, saudeMes: d.saudeMes, contarFGTS: d.contarFGTS, contadorMes: d.contadorMes, proLaboreManual: d.proLaboreManual, mesesFaturados: d.mesesFaturados };
    var r;
    try { r = modo === 'clt' ? C.cltParaPj(d.valor, opt) : C.pjParaClt(d.valor, opt); }
    catch (e) { vazio('Não foi possível calcular com esses valores.'); return; }
    if (r.erro) { vazio('O valor equivalente passa do limite da calculadora. Reduza o valor informado.'); return; }
    if (r.pj.liquidoMes <= 0) { vazio('Nesse faturamento os custos passam do que entra. Aumente o faturamento ou reduza o contador.'); return; }

    var eq = r.equivalente;
    var sub = '<span class="sub">' + (d.mesesFaturados === 12 ? '12 meses de nota no ano.' : '11 meses de nota (30 dias de férias).') + '</span>';
    var destaque;
    if (modo === 'clt') {
      var dif = eq - d.valor, s = dif >= 0 ? '+' : '−';
      destaque =
        '<p class="frase">Para empatar com <b>' + brl(d.valor) + '</b> de CLT, o&nbsp;PJ precisa faturar</p>' +
        '<div class="equiv">' + grande(eq) + '<small>/mês</small></div>' +
        '<p class="delta"><span class="ac">' + s + brl(Math.abs(dif)) + '</span> (' + s + pct(Math.abs(dif), d.valor) + ') vs.&nbsp;CLT' + sub + '</p>';
    } else {
      var dif2 = d.valor - eq, s2 = dif2 >= 0 ? '−' : '+';
      destaque =
        '<p class="frase">Para empatar com <b>' + brl(d.valor) + '</b> de faturamento PJ, o&nbsp;CLT precisa de salário bruto de</p>' +
        '<div class="equiv">' + grande(eq) + '<small>/mês</small></div>' +
        '<p class="delta"><span class="ac">' + s2 + brl(Math.abs(dif2)) + '</span> (' + pct(eq, d.valor) + ' da nota)' + sub + '</p>';
    }
    $('destaque').innerHTML = destaque;
    ajustarEquiv();
    // as duas colunas mostram o mesmo valor mensal (o do lado digitado): o "=" nunca fica entre centavos diferentes
    var mesIgual = mes(modo === 'clt' ? r.clt.totalAno : r.pj.totalAno);
    $('lado').innerHTML = coluna('CLT', mesIgual, 'salário', r.clt.salario) + '<div class="igual" aria-hidden="true">=</div>' +
      coluna('PJ', mesIgual, 'nota', r.pj.faturamento);
    $('avisos').innerHTML = avisosPJ(r.pj, modo === 'clt' && eq > C.K.LIMITE_PJ_AVISO);
    $('detalhe-corpo').innerHTML = tabelaCLT(r.clt) + tabelaPJ(r.pj);
  }

  // ---------- modo ----------
  function setModo(m) {
    modo = m;
    $('modo-clt').setAttribute('aria-pressed', m === 'clt');
    $('modo-pj').setAttribute('aria-pressed', m === 'pj');
    if (m === 'clt') {
      $('l-valor').textContent = 'Salário bruto CLT por mês';
      $('d-valor').textContent = 'O que está na carteira, antes dos descontos.';
      $('valor').placeholder = '8.000,00';
    } else {
      $('l-valor').textContent = 'Faturamento PJ por mês';
      $('d-valor').textContent = 'O que você emite de nota por mês, antes dos impostos.';
      $('valor').placeholder = '10.000,00';
    }
    render();
  }

  function trocarModo(m) {
    if (m === modo) return;
    // levar o valor equivalente calculado para o campo novo seria confuso; só põe o exemplo do modo
    $('valor').value = m === 'clt' ? '8.000,00' : '10.000,00';
    setModo(m);
  }

  // Máscara leve: aceita só dígitos, ponto, vírgula e R$
  function limpar(ev) { var t = ev.target; var n = t.value.replace(/[^0-9.,R$\s]/gi, ''); if (n !== t.value) t.value = n; }

  // "8000" -> "8.000,00" (só se for um número válido; senão deixa como está para a validação avisar)
  function formatarCampo(id) {
    var el = $(id), t = el.value.trim();
    if (t === '') return;
    var v = C.parseBRL(t);
    if (!isNaN(v)) el.value = brl(v, true);
  }

  // Atalho para gravação/teste: #modo=pj&valor=10000&meses=11&dep=1&vr=800&saude=300&contador=300&pl=2800&fgts=0&detalhe=1
  function lerHash() {
    var h = (location.hash || '').replace(/^#/, ''); if (!h) return false;
    var p = {}; h.split('&').forEach(function (kv) { var a = kv.split('='); p[a[0]] = decodeURIComponent(a[1] || ''); });
    var ok = false;
    if (p.modo === 'pj' || p.modo === 'clt') { modo = p.modo; ok = true; }
    CAMPOS.forEach(function (k) { if (p[k] != null) { $(k).value = p[k]; formatarCampo(k); ok = true; } });
    if (p.dep != null) $('dep').value = String(Math.max(0, Math.min(10, parseInt(p.dep, 10) || 0)));
    if (p.fgts === '0') $('fgts').checked = false;
    if (p.meses === '11') $('meses11').checked = true;
    if (p.detalhe === '1') $('detalhe').open = true;
    if (p.ajustes === '1') $('ajustes').open = true;
    return ok;
  }

  $('modo-clt').addEventListener('click', function () { trocarModo('clt'); });
  $('modo-pj').addEventListener('click', function () { trocarModo('pj'); });
  CAMPOS.forEach(function (id) {
    $(id).addEventListener('input', function (ev) { limpar(ev); render(); });
    $(id).addEventListener('blur', function () { formatarCampo(id); render(); });
  });
  $('dep').addEventListener('change', render);
  $('fgts').addEventListener('change', render);
  $('meses11').addEventListener('change', render);
  $('form').addEventListener('submit', function (ev) { ev.preventDefault(); });

  lerHash();
  setModo(modo);
  window.addEventListener('resize', ajustarEquiv);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(ajustarEquiv);
})();
