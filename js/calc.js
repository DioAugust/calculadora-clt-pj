/*
 * Calculadora CLT x PJ · lógica de cálculo (tabelas de 2026)
 * Fonte das fórmulas e tabelas: SPEC-calculo.md (conferido em 17/11/2026).
 *
 * Regras de implementação:
 *  - Todo dinheiro é inteiro em CENTAVOS. Nada de float no cálculo.
 *  - Alíquotas são inteiros sobre um denominador (por mil / por dez mil / por milhão).
 *  - Cada tributo é arredondado para o centavo, meio para cima, só no fim (divRound).
 *
 * Funciona no navegador (window.CalcCLTPJ) e no Node (require).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CalcCLTPJ = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- constantes 2026 ----------
  var K = {
    CONFERIDO_EM: '17/11/2026',
    SALARIO_MINIMO: 162100,          // Portaria MPS/MF 13/2026, art. 2º
    TETO_INSS: 847555,
    // INSS empregado, progressivo: [limite da faixa, alíquota por mil]
    FAIXAS_INSS: [[162100, 75], [290284, 90], [435427, 120], [847555, 140]],
    ALIQ_INSS_PROLABORE: 11,         // 11% (por cem)
    // IRRF mensal: [limite da base, alíquota por mil, parcela a deduzir]
    TABELA_IR: [
      [242880, 0, 0],
      [282665, 75, 18216],
      [375105, 150, 39416],
      [466468, 225, 67549],
      [Infinity, 275, 90873]
    ],
    DEDUCAO_DEPENDENTE: 18959,
    DESCONTO_SIMPLIFICADO: 60720,
    // Redução da Lei 15.270/2025
    REDUCAO_ATE_5000: 31289,
    REDUCAO_LIMITE_1: 500000,
    REDUCAO_LIMITE_2: 735000,
    REDUCAO_A: 97862,                // 978,62 em centavos
    REDUCAO_B_MILIONESIMOS: 133145,  // 0,133145
    // Simples Nacional: [limite RBT12, alíquota por dez mil, parcela a deduzir]
    ANEXO_III: [
      [18000000, 600, 0], [36000000, 1120, 936000], [72000000, 1350, 1764000],
      [180000000, 1600, 3564000], [360000000, 2100, 12564000], [480000000, 3300, 64800000]
    ],
    ANEXO_V: [
      [18000000, 1550, 0], [36000000, 1800, 450000], [72000000, 1950, 990000],
      [180000000, 2050, 1710000], [360000000, 2300, 6210000], [480000000, 3050, 54000000]
    ],
    LIMITE_PJ_AVISO: 5000000,        // R$ 50.000/mês: acima disso há regras não modeladas
    LIMITE_BUSCA: 40000000,          // R$ 400.000/mês (RBT12 = 4,8 milhões)
    CONTADOR_PADRAO: 30000
  };

  // ---------- aritmética ----------
  // Divisão inteira com arredondamento meio para cima (n >= 0, d > 0).
  function divRound(n, d) { return Math.floor((2 * n + d) / (2 * d)); }
  function divCeil(n, d) { return Math.floor((n + d - 1) / d); }

  // ---------- INSS ----------
  function inssEmpregado(salario) {
    var base = Math.min(salario, K.TETO_INSS);
    var total = 0, anterior = 0;
    for (var i = 0; i < K.FAIXAS_INSS.length; i++) {
      var lim = K.FAIXAS_INSS[i][0], aliq = K.FAIXAS_INSS[i][1];
      if (base > anterior) total += (Math.min(base, lim) - anterior) * aliq;
      anterior = lim;
    }
    return divRound(total, 1000);
  }

  function inssProLabore(proLabore) {
    return divRound(Math.min(proLabore, K.TETO_INSS) * K.ALIQ_INSS_PROLABORE, 100);
  }

  // ---------- IRRF ----------
  function impostoTabela(base) {
    if (base <= 0) return 0;
    for (var i = 0; i < K.TABELA_IR.length; i++) {
      var t = K.TABELA_IR[i];
      if (base <= t[0]) return Math.max(0, divRound(base * t[1], 1000) - t[2]);
    }
    return 0;
  }

  function reducao15270(bruto) {
    if (bruto <= K.REDUCAO_LIMITE_1) return K.REDUCAO_ATE_5000;
    if (bruto <= K.REDUCAO_LIMITE_2) {
      // r2(978,62 - 0,133145 * bruto), em centavos e sem float
      var n = K.REDUCAO_A * 1000000 - bruto * K.REDUCAO_B_MILIONESIMOS;
      return n <= 0 ? 0 : divRound(n, 1000000);
    }
    return 0;
  }

  function irrfDetalhe(bruto, inss, dependentes, permiteSimplificado) {
    var legais = inss + dependentes * K.DEDUCAO_DEPENDENTE;
    var simplificadoUsado = !!permiteSimplificado && K.DESCONTO_SIMPLIFICADO > legais;
    var deducao = simplificadoUsado ? K.DESCONTO_SIMPLIFICADO : legais;
    var base = Math.max(0, bruto - deducao);
    var imposto = impostoTabela(base);
    var reducao = Math.min(reducao15270(bruto), imposto);
    return {
      bruto: bruto, deducao: deducao, simplificado: simplificadoUsado,
      base: base, imposto: imposto, reducao: reducao, ir: imposto - reducao
    };
  }

  function irrf(bruto, inss, dependentes, permiteSimplificado) {
    return irrfDetalhe(bruto, inss, dependentes, permiteSimplificado).ir;
  }

  // ---------- lado CLT ----------
  function ladoCLT(S, opt) {
    opt = opt || {};
    var dep = opt.dependentes || 0;
    var vrMes = opt.vrMes || 0, saudeMes = opt.saudeMes || 0;
    var contarFGTS = opt.contarFGTS !== false;

    var inssMes = inssEmpregado(S);
    var irMesD = irrfDetalhe(S, inssMes, dep, true);
    var liqMes = S - inssMes - irMesD.ir;

    var ferias = divRound(S * 4, 3);
    var inssFer = inssEmpregado(ferias);
    var irFerD = irrfDetalhe(ferias, inssFer, dep, true);
    var liqFer = ferias - inssFer - irFerD.ir;

    var inss13 = inssEmpregado(S);
    var ir13D = irrfDetalhe(S, inss13, dep, false);
    var liq13 = S - inss13 - ir13D.ir;

    var liquidoAno = 11 * liqMes + liqFer + liq13;
    var fgtsAno = divRound(8 * (12 * S + ferias), 100);
    var beneficios = 12 * (vrMes + saudeMes);
    var totalAno = liquidoAno + (contarFGTS ? fgtsAno : 0) + beneficios;

    return {
      salario: S, dependentes: dep, contarFGTS: contarFGTS,
      inssMes: inssMes, irMes: irMesD.ir, irMesDetalhe: irMesD, liqMes: liqMes,
      ferias: ferias, inssFerias: inssFer, irFerias: irFerD.ir, irFeriasDetalhe: irFerD, liqFerias: liqFer,
      inss13: inss13, ir13: ir13D.ir, ir13Detalhe: ir13D, liq13: liq13,
      liquidoAno: liquidoAno, fgtsAno: fgtsAno, beneficios: beneficios, vrMes: vrMes, saudeMes: saudeMes,
      totalAno: totalAno
    };
  }

  // ---------- lado PJ (Simples Nacional, Anexo III ou V) ----------
  function aliquotaEfetiva(tabela, rbt12) {
    for (var i = 0; i < tabela.length; i++) {
      if (rbt12 <= tabela[i][0]) return (rbt12 * tabela[i][1] / 10000 - tabela[i][2]) / rbt12; // só para exibir
    }
    throw new RangeError('Acima do limite do Simples Nacional');
  }

  // DAS do mês = r2(F * aliqEfetiva) = r2(F*aliq - PD/12), com RBT12 = 12*F. Tudo inteiro.
  function dasMes(tabela, F) {
    var rbt12 = 12 * F;
    for (var i = 0; i < tabela.length; i++) {
      if (rbt12 <= tabela[i][0]) {
        var n = F * tabela[i][1] * 12 - tabela[i][2] * 10000;
        return n <= 0 ? 0 : divRound(n, 120000);
      }
    }
    throw new RangeError('Acima do limite do Simples Nacional');
  }

  function cenarioPJ(F, proLabore, dependentes, contadorMes) {
    var anexoIII = proLabore * 100 >= F * 28;     // Fator R >= 28%, comparação exata
    var tabela = anexoIII ? K.ANEXO_III : K.ANEXO_V;
    var das = dasMes(tabela, F);
    var inssPL = inssProLabore(proLabore);
    var irPLD = irrfDetalhe(proLabore, inssPL, dependentes, true);
    var liquidoMes = F - das - inssPL - irPLD.ir - contadorMes;
    return {
      anexo: anexoIII ? 'III' : 'V', fatorR: proLabore / F, aliqEf: aliquotaEfetiva(tabela, 12 * F),
      faturamento: F, proLabore: proLabore, das: das, inssPL: inssPL, irPL: irPLD.ir, irPLDetalhe: irPLD,
      contador: contadorMes, liquidoMes: liquidoMes,
      proLaborePago: proLabore - inssPL - irPLD.ir, lucroDistribuido: F - das - proLabore - contadorMes
    };
  }

  function ladoPJ(F, opt) {
    opt = opt || {};
    var dep = opt.dependentes || 0;
    var contador = opt.contadorMes == null ? K.CONTADOR_PADRAO : opt.contadorMes;
    var meses = opt.mesesFaturados || 12;
    var manual = opt.proLaboreManual;
    var c, A = null, B = null, sugerido;

    sugerido = Math.max(K.SALARIO_MINIMO, divCeil(F * 28, 100));
    if (manual != null) {
      c = cenarioPJ(F, Math.max(K.SALARIO_MINIMO, manual), dep, contador);
    } else {
      A = cenarioPJ(F, sugerido, dep, contador);
      B = cenarioPJ(F, K.SALARIO_MINIMO, dep, contador);
      c = A.liquidoMes >= B.liquidoMes ? A : B;
    }
    if (A) A.totalAno = meses * A.liquidoMes;
    if (B) B.totalAno = meses * B.liquidoMes;
    var out = {};
    for (var k in c) out[k] = c[k];
    out.automatico = manual == null;
    out.proLaboreSugerido = sugerido;
    out.cenarioA = A;
    out.cenarioB = B;
    out.mesesFaturados = meses;
    out.totalAno = meses * c.liquidoMes;
    out.reservaFeriasMes = c.liquidoMes > 0 ? divRound(c.liquidoMes, 12) : 0;
    out.acimaDoLimite = F > K.LIMITE_PJ_AVISO;
    return out;
  }

  // ---------- busca do valor equivalente ----------
  // Menor x em [lo, hi] com fn(x) >= alvo, assumindo fn crescente. null se não existe.
  function menorQueAtinge(fn, lo, hi, alvo) {
    if (lo > hi || fn(hi) < alvo) return null;
    while (lo < hi) {
      var mid = Math.floor((lo + hi) / 2);
      if (fn(mid) >= alvo) hi = mid; else lo = mid + 1;
    }
    return lo;
  }

  function opcoesComuns(o) {
    o = o || {};
    return {
      dependentes: o.dependentes || 0, vrMes: o.vrMes || 0, saudeMes: o.saudeMes || 0,
      contarFGTS: o.contarFGTS !== false,
      contadorMes: o.contadorMes == null ? K.CONTADOR_PADRAO : o.contadorMes,
      proLaboreManual: o.proLaboreManual == null ? null : o.proLaboreManual,
      mesesFaturados: o.mesesFaturados || 12
    };
  }

  // Modo 1: CLT bruto S -> faturamento PJ F que empata
  function cltParaPj(S, o) {
    o = opcoesComuns(o);
    var clt = ladoCLT(S, o);
    var alvo = clt.totalAno;
    var pjAno = function (F) { return ladoPJ(F, o).totalAno; };
    var F;
    if (o.proLaboreManual == null) {
      F = menorQueAtinge(pjAno, 1, K.LIMITE_BUSCA, alvo);
    } else {
      // Com pró-labore fixo o Fator R vira ao subir o faturamento: duas regiões, cada uma crescente.
      var pl = Math.max(K.SALARIO_MINIMO, o.proLaboreManual);
      var fmax = Math.floor(pl * 100 / 28);
      F = menorQueAtinge(pjAno, 1, Math.min(fmax, K.LIMITE_BUSCA), alvo);
      if (F == null) F = menorQueAtinge(pjAno, Math.min(fmax, K.LIMITE_BUSCA) + 1, K.LIMITE_BUSCA, alvo);
    }
    if (F == null) return { modo: 'clt-pj', erro: 'fora-do-limite', clt: clt, alvoAno: alvo };
    var pj = ladoPJ(F, o);
    return { modo: 'clt-pj', equivalente: F, clt: clt, pj: pj, alvoAno: alvo, opcoes: o };
  }

  // Modo 2: PJ faturamento F -> CLT bruto S que empata
  function pjParaClt(F, o) {
    o = opcoesComuns(o);
    var pj = ladoPJ(F, o);
    var alvo = pj.totalAno;
    var S = menorQueAtinge(function (s) { return ladoCLT(s, o).totalAno; }, 1, K.LIMITE_BUSCA, alvo);
    if (S == null) return { modo: 'pj-clt', erro: 'fora-do-limite', pj: pj, alvoAno: alvo };
    var clt = ladoCLT(S, o);
    return { modo: 'pj-clt', equivalente: S, clt: clt, pj: pj, alvoAno: alvo, opcoes: o };
  }

  // ---------- entrada/saída em pt-BR ----------
  // "5.000,50" | "5000,5" | "5000.50" | "R$ 5.000" -> centavos. NaN se inválido. Vazio -> NaN.
  function parseBRL(texto) {
    if (texto == null) return NaN;
    var s = String(texto).replace(/R\$/gi, '').replace(/\s/g, '');
    if (s === '' || /[^0-9.,]/.test(s)) return NaN;
    var inteiro, frac = '';
    var ultVirg = s.lastIndexOf(','), ultPonto = s.lastIndexOf('.');
    if (ultVirg >= 0) {
      inteiro = s.slice(0, ultVirg).replace(/\./g, '');
      frac = s.slice(ultVirg + 1);
      if (frac.indexOf('.') >= 0 || /,/.test(inteiro)) return NaN;
    } else if (ultPonto >= 0) {
      if (/^\d{1,3}(\.\d{3})+$/.test(s)) inteiro = s.replace(/\./g, '');
      else if (s.indexOf('.') === ultPonto) { inteiro = s.slice(0, ultPonto); frac = s.slice(ultPonto + 1); }
      else return NaN;
    } else inteiro = s;
    if (inteiro === '') inteiro = '0';
    if (!/^\d+$/.test(inteiro) || (frac !== '' && !/^\d{1,2}$/.test(frac))) return NaN;
    if (inteiro.length > 9) return NaN;
    return parseInt(inteiro, 10) * 100 + (frac === '' ? 0 : parseInt((frac + '0').slice(0, 2), 10));
  }

  // centavos -> "R$ 1.234,56" (sem depender de Intl para ficar igual em qualquer navegador)
  function formatBRL(centavos, semSimbolo) {
    var neg = centavos < 0, v = Math.abs(centavos);
    var reais = Math.floor(v / 100), cent = v % 100;
    var r = String(reais).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    var txt = r + ',' + (cent < 10 ? '0' : '') + cent;
    return (neg ? '\u2212' : '') + (semSimbolo ? '' : 'R$ ') + txt;
  }

  return {
    K: K,
    divRound: divRound,
    inssEmpregado: inssEmpregado, inssProLabore: inssProLabore,
    impostoTabela: impostoTabela, reducao15270: reducao15270, irrf: irrf, irrfDetalhe: irrfDetalhe,
    ladoCLT: ladoCLT, ladoPJ: ladoPJ, cenarioPJ: cenarioPJ, dasMes: dasMes, aliquotaEfetiva: aliquotaEfetiva,
    cltParaPj: cltParaPj, pjParaClt: pjParaClt,
    parseBRL: parseBRL, formatBRL: formatBRL
  };
});
