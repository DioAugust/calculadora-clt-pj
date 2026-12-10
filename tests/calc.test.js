/*
 * Testes da calculadora CLT x PJ. Rodar: node tests/calc.test.js
 * Valores esperados vêm do SPEC-calculo.md (seção 4), em reais; aqui viram centavos.
 */
'use strict';
var assert = require('assert');
var C = require('../js/calc.js');

var passou = 0, falhou = 0;
function teste(nome, fn) {
  try { fn(); passou++; console.log('  ok   ' + nome); }
  catch (e) { falhou++; console.log('  FALHOU ' + nome + '\n         ' + e.message); }
}
function cents(reais) { return Math.round(reais * 100); }
function igual(real, esperadoReais, rotulo) {
  assert.strictEqual(real, cents(esperadoReais),
    (rotulo || '') + ' esperado ' + C.formatBRL(cents(esperadoReais)) + ' obtido ' + C.formatBRL(real));
}

console.log('Funções menores');
teste('INSS empregado no teto = 988,09 (e acima do teto)', function () {
  igual(C.inssEmpregado(cents(8475.55)), 988.09);
  igual(C.inssEmpregado(cents(30000)), 988.09);
});
teste('INSS empregado 5.000,00 = 501,51', function () { igual(C.inssEmpregado(cents(5000)), 501.51); });
teste('INSS pró-labore 10.000,00 = 932,31 (teto)', function () { igual(C.inssProLabore(cents(10000)), 932.31); });
teste('IRRF exemplo 4 da Receita = 382,88', function () { igual(C.irrf(cents(6000), cents(649.60), 0, true), 382.88); });
teste('IRRF exemplo 5 da Receita = 1.016,27', function () { igual(C.irrf(cents(7607.20), 0, 0, true), 1016.27); });
teste('IRRF do 13º (5.000, INSS 501,51, sem simplificado) = 23,78', function () {
  igual(C.irrf(cents(5000), cents(501.51), 0, false), 23.78);
});
teste('redução 15.270 com 7.000,00 = 46,61 (46,605 arredonda para cima)', function () {
  igual(C.reducao15270(cents(7000)), 46.61);
});
teste('Fator R: F 10.000 com PL 2.799,99 cai no Anexo V', function () {
  assert.strictEqual(C.cenarioPJ(cents(10000), cents(2799.99), 0, 0).anexo, 'V');
});
teste('Fator R: F 10.000 com PL 2.800,00 fica no Anexo III', function () {
  assert.strictEqual(C.cenarioPJ(cents(10000), cents(2800), 0, 0).anexo, 'III');
});

console.log('\nCasos do SPEC');
var base = { dependentes: 0, vrMes: 0, saudeMes: 0, contadorMes: 30000, contarFGTS: true };
function com(extra) { var o = {}, k; for (k in base) o[k] = base[k]; for (k in extra) o[k] = extra[k]; return o; }

teste('C1 · CLT 5.000 -> PJ 6.250,17', function () {
  var r = C.cltParaPj(cents(5000), base);
  igual(r.clt.inssMes, 501.51, 'INSS mês');
  igual(r.clt.irMes, 0, 'IR mês');
  igual(r.clt.liqMes, 4498.49, 'líquido mês');
  igual(r.clt.ferias, 6666.67, 'férias');
  igual(r.clt.inssFerias, 734.85, 'INSS férias');
  igual(r.clt.irFerias, 631.53, 'IR férias');
  igual(r.clt.liqFerias, 5300.29, 'líquido férias');
  igual(r.clt.ir13, 23.78, 'IR 13º');
  igual(r.clt.liq13, 4474.71, 'líquido 13º');
  igual(r.clt.liquidoAno, 59258.39, 'líquido ano');
  igual(r.clt.fgtsAno, 5333.33, 'FGTS');
  igual(r.clt.totalAno, 64591.72, 'total CLT');
  igual(r.equivalente, 6250.17, 'F');
  assert.strictEqual(r.pj.anexo, 'III');
  igual(r.pj.proLabore, 1750.05, 'pró-labore');
  igual(r.pj.das, 375.01, 'DAS');
  igual(r.pj.inssPL, 192.51, 'INSS PL');
  igual(r.pj.irPL, 0, 'IR PL');
  igual(r.pj.liquidoMes, 5382.65, 'líquido mês PJ');
  igual(r.pj.totalAno, 64591.80, 'total PJ');
  igual(r.pj.cenarioB.totalAno, 57636.96, 'cenário B');
  assert.strictEqual(r.pj.cenarioB.anexo, 'V');
  igual(r.pj.reservaFeriasMes, 448.55, 'reserva de férias');
  // conferência: um centavo a menos não empata
  assert.ok(C.ladoPJ(r.equivalente - 1, base).totalAno < r.alvoAno, 'F-0,01 deveria ficar abaixo');
});

teste('C1 extra · FGTS desligado -> F = 5.762,24', function () {
  var r = C.cltParaPj(cents(5000), com({ contarFGTS: false }));
  igual(r.clt.totalAno, 59258.39);
  igual(r.equivalente, 5762.24);
});

teste('C2 · CLT 8.000 (dep 1, VR 800, saúde 300) -> PJ 9.754,41', function () {
  var o = com({ dependentes: 1, vrMes: 80000, saudeMes: 30000 });
  var r = C.cltParaPj(cents(8000), o);
  igual(r.clt.inssMes, 921.51, 'INSS mês');
  igual(r.clt.irMes, 985.72, 'IR mês');
  igual(r.clt.liqMes, 6092.77, 'líquido mês');
  igual(r.clt.inssFerias, 988.09, 'INSS férias');
  igual(r.clt.irFerias, 1700.74, 'IR férias');
  igual(r.clt.liqFerias, 7977.84, 'líquido férias');
  igual(r.clt.liq13, 6092.77, 'líquido 13º');
  igual(r.clt.liquidoAno, 81091.08, 'líquido ano');
  igual(r.clt.fgtsAno, 8533.33, 'FGTS');
  igual(r.clt.beneficios, 13200, 'benefícios');
  igual(r.clt.totalAno, 102824.41, 'total CLT');
  igual(r.equivalente, 9754.41, 'F');
  igual(r.pj.proLabore, 2731.24, 'pró-labore');
  igual(r.pj.das, 585.26, 'DAS');
  igual(r.pj.inssPL, 300.44, 'INSS PL');
  igual(r.pj.irPL, 0, 'IR PL');
  igual(r.pj.liquidoMes, 8568.71, 'líquido mês PJ');
  igual(r.pj.totalAno, 102824.52, 'total PJ');
  igual(r.pj.cenarioB.totalAno, 93170.04, 'cenário B');
  igual(r.pj.reservaFeriasMes, 714.06, 'reserva');
  assert.ok(C.ladoPJ(r.equivalente - 1, o).totalAno === cents(102824.40), 'F-0,01 = 102.824,40');
});

teste('C3 · CLT 12.000 -> PJ 12.364,41', function () {
  var r = C.cltParaPj(cents(12000), base);
  igual(r.clt.inssMes, 988.09, 'INSS');
  igual(r.clt.irMes, 2119.55, 'IR mês');
  igual(r.clt.liqMes, 8892.36, 'líquido mês');
  igual(r.clt.irFerias, 3219.55, 'IR férias');
  igual(r.clt.liqFerias, 11792.36, 'líquido férias');
  igual(r.clt.liq13, 8892.36, 'líquido 13º');
  igual(r.clt.liquidoAno, 118500.68, 'líquido ano');
  igual(r.clt.fgtsAno, 12800, 'FGTS');
  igual(r.clt.totalAno, 131300.68, 'total CLT');
  igual(r.equivalente, 12364.41, 'F');
  igual(r.pj.proLabore, 3462.04, 'pró-labore');
  igual(r.pj.das, 741.86, 'DAS');
  igual(r.pj.inssPL, 380.82, 'INSS PL');
  igual(r.pj.irPL, 0, 'IR PL');
  igual(r.pj.liquidoMes, 10941.73, 'líquido mês PJ');
  igual(r.pj.totalAno, 131300.76, 'total PJ');
  igual(r.pj.cenarioB.totalAno, 119635.44, 'cenário B');
  igual(r.pj.reservaFeriasMes, 911.81, 'reserva');
});

teste('C4 · CLT 20.000 -> PJ 20.934,46', function () {
  var r = C.cltParaPj(cents(20000), base);
  igual(r.clt.irMes, 4319.55, 'IR mês');
  igual(r.clt.liqMes, 14692.36, 'líquido mês');
  igual(r.clt.irFerias, 6152.88, 'IR férias');
  igual(r.clt.liqFerias, 19525.70, 'líquido férias');
  igual(r.clt.liquidoAno, 195834.02, 'líquido ano');
  igual(r.clt.fgtsAno, 21333.33, 'FGTS');
  igual(r.clt.totalAno, 217167.35, 'total CLT');
  igual(r.equivalente, 20934.46, 'F');
  igual(r.pj.proLabore, 5861.65, 'pró-labore');
  igual(r.pj.das, 1564.66, 'DAS');
  igual(r.pj.inssPL, 644.78, 'INSS PL');
  igual(r.pj.irPL, 327.74, 'IR PL');
  igual(r.pj.liquidoMes, 18097.28, 'líquido mês PJ');
  igual(r.pj.totalAno, 217167.36, 'total PJ');
  igual(r.pj.cenarioB.totalAno, 204755.40, 'cenário B');
  igual(r.pj.cenarioB.das, 3393.20, 'DAS B');
  igual(r.pj.reservaFeriasMes, 1508.11, 'reserva');
});

teste('C5 · PJ 10.000 -> CLT 9.596,58', function () {
  var r = C.pjParaClt(cents(10000), base);
  igual(r.pj.proLabore, 2800, 'pró-labore');
  assert.strictEqual(r.pj.anexo, 'III');
  igual(r.pj.das, 600, 'DAS');
  igual(r.pj.inssPL, 308, 'INSS PL');
  igual(r.pj.irPL, 0, 'IR PL');
  igual(r.pj.liquidoMes, 8792, 'líquido mês');
  igual(r.pj.totalAno, 105504, 'total PJ');
  igual(r.pj.cenarioB.totalAno, 95660.28, 'cenário B');
  igual(r.pj.reservaFeriasMes, 732.67, 'reserva');
  igual(r.equivalente, 9596.58, 'S');
  igual(r.clt.irMes, 1458.60, 'IR mês');
  igual(r.clt.liqMes, 7149.89, 'líquido mês');
  igual(r.clt.ferias, 12795.44, 'férias');
  igual(r.clt.irFerias, 2338.29, 'IR férias');
  igual(r.clt.liqFerias, 9469.06, 'líquido férias');
  igual(r.clt.liquidoAno, 95267.74, 'líquido ano');
  igual(r.clt.fgtsAno, 10236.35, 'FGTS');
  igual(r.clt.totalAno, 105504.09, 'total CLT');
  assert.ok(C.ladoCLT(r.equivalente - 1, base).totalAno === cents(105503.95), 'S-0,01 = 105.503,95');
});

teste('C6 · PJ 25.000 -> CLT 23.415,32 (arredondamento 46,605 -> 46,61)', function () {
  var r = C.pjParaClt(cents(25000), base);
  igual(r.pj.proLabore, 7000, 'pró-labore');
  igual(r.pj.das, 2020, 'DAS');
  igual(r.pj.inssPL, 770, 'INSS PL');
  igual(r.pj.irPL, 757.91, 'IR PL');
  igual(r.pj.liquidoMes, 21152.09, 'líquido mês');
  igual(r.pj.totalAno, 253825.08, 'total PJ');
  igual(r.pj.cenarioB.totalAno, 244760.28, 'cenário B');
  igual(r.pj.reservaFeriasMes, 1762.67, 'reserva');
  igual(r.equivalente, 23415.32, 'S');
  igual(r.clt.irMes, 5258.76, 'IR mês');
  igual(r.clt.liqMes, 17168.47, 'líquido mês');
  igual(r.clt.ferias, 31220.43, 'férias');
  igual(r.clt.irFerias, 7405.16, 'IR férias');
  igual(r.clt.liqFerias, 22827.18, 'líquido férias');
  igual(r.clt.liquidoAno, 228848.82, 'líquido ano');
  igual(r.clt.fgtsAno, 24976.34, 'FGTS');
  igual(r.clt.totalAno, 253825.16, 'total CLT');
  assert.ok(C.ladoCLT(r.equivalente - 1, base).totalAno === cents(253825.01), 'S-0,01 = 253.825,01');
});

console.log('\nPJ com 11 meses faturados (30 dias de férias sem faturar)');
teste('11 meses · CLT 8.000 -> PJ 9.223,57', function () {
  var r = C.cltParaPj(cents(8000), com({ mesesFaturados: 11 }));
  igual(r.equivalente, 9223.57); assert.strictEqual(r.pj.mesesFaturados, 11);
});
teste('11 meses · CLT 5.000 -> PJ 6.788,36', function () {
  igual(C.cltParaPj(cents(5000), com({ mesesFaturados: 11 })).equivalente, 6788.36);
});
teste('11 meses · CLT 12.000 -> PJ 13.458,46 (e sem a opção continua 12 meses)', function () {
  igual(C.cltParaPj(cents(12000), com({ mesesFaturados: 11 })).equivalente, 13458.46);
  igual(C.cltParaPj(cents(12000), base).equivalente, 12364.41);
});

console.log('\nRobustez');
teste('as duas funções de total são crescentes (varredura, passos de R$ 7,31)', function () {
  var ant = -Infinity, v, i;
  for (i = 1; i <= 400000 * 100; i += 731) {
    v = C.ladoCLT(i, base).totalAno;
    assert.ok(v >= ant, 'CLT não crescente em ' + C.formatBRL(i));
    ant = v;
  }
  ant = -Infinity;
  for (i = 100; i <= 400000 * 100; i += 731) {
    v = C.ladoPJ(i, base).totalAno;
    assert.ok(v >= ant, 'PJ não crescente em ' + C.formatBRL(i));
    ant = v;
  }
});
teste('ida e volta: CLT -> PJ -> CLT devolve salário muito próximo', function () {
  [1621, 3000, 5000, 8000, 15000, 30000].forEach(function (s) {
    var a = C.cltParaPj(cents(s), base);
    var b = C.pjParaClt(a.equivalente, base);
    assert.ok(Math.abs(b.equivalente - cents(s)) <= 5, 'salário ' + s + ' voltou ' + C.formatBRL(b.equivalente));
  });
});
teste('pró-labore manual: abaixo do salário mínimo é elevado ao mínimo', function () {
  var r = C.ladoPJ(cents(10000), { proLaboreManual: cents(500), contadorMes: 30000 });
  igual(r.proLabore, 1621);
  assert.strictEqual(r.anexo, 'V');
  assert.strictEqual(r.automatico, false);
});
teste('pró-labore manual no modo 1 acha F que empata (e é o menor)', function () {
  var o = com({ proLaboreManual: cents(3000) });
  var r = C.cltParaPj(cents(5000), o);
  assert.ok(r.pj.totalAno >= r.alvoAno);
  assert.ok(C.ladoPJ(r.equivalente - 1, o).totalAno < r.alvoAno);
});
teste('valor fora do alcance devolve erro em vez de quebrar', function () {
  var r = C.pjParaClt(cents(400000), com({ vrMes: 0 }));
  assert.ok(r.erro || r.equivalente > 0);
});
teste('contador maior pede faturamento maior', function () {
  var a = C.cltParaPj(cents(8000), com({ contadorMes: 30000 }));
  var b = C.cltParaPj(cents(8000), com({ contadorMes: 80000 }));
  assert.ok(b.equivalente > a.equivalente);
});

console.log('\nEntrada e formatação pt-BR');
teste('parseBRL', function () {
  assert.strictEqual(C.parseBRL('5.000,50'), 500050);
  assert.strictEqual(C.parseBRL('5000'), 500000);
  assert.strictEqual(C.parseBRL('5.000'), 500000);
  assert.strictEqual(C.parseBRL('5000.5'), 500050);
  assert.strictEqual(C.parseBRL('R$ 1.234,5'), 123450);
  assert.strictEqual(C.parseBRL('0,99'), 99);
  assert.strictEqual(C.parseBRL('1.234.567,89'), 123456789);
  assert.ok(isNaN(C.parseBRL('')));
  assert.ok(isNaN(C.parseBRL('abc')));
  assert.ok(isNaN(C.parseBRL('12,345')));
  assert.ok(isNaN(C.parseBRL('1,2,3')));
});
teste('formatBRL', function () {
  assert.strictEqual(C.formatBRL(625017), 'R$ 6.250,17');
  assert.strictEqual(C.formatBRL(5), 'R$ 0,05');
  assert.strictEqual(C.formatBRL(-123456), '\u2212R$ 1.234,56');
  assert.strictEqual(C.formatBRL(100000000, true), '1.000.000,00');
});

console.log('\n' + passou + ' passaram, ' + falhou + ' falharam');
process.exit(falhou ? 1 : 0);
