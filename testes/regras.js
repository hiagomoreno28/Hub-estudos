// node testes/regras.js: ciclo, filas, revisões, Pomodoro, pontos e leitura do print.
const t = require('node:assert/strict'), N = require('../app/src/main/assets/nucleo.js'), { lerPrint } = require('../app/src/main/assets/print.js');
const min = 60000, aulas = (n, top = 'Tópico') => Array.from({ length: n }, (_, i) => ({ t: `${top}, aula ${i + 1}`, top }));

// ciclo: a divisão padrão, sem perder sessão ao trocar, mudar ou virar a volta
let e = N.novo(); const adm = N.materia(e, 'adm'); adm.fila = aulas(3);
t.equal(e.ciclo.ordem.length, 14); t.equal(e.ciclo.ordem[0], 'adm');
t.equal(e.ciclo.ordem.filter((x) => x === 'adm').length, 5);
let s = N.sessoes(e).filter((x) => x.id === 'adm');
t.deepEqual(s.map((x) => x.agora.t), ['Tópico, aula 1', 'Tópico, aula 2', 'Tópico, aula 3', 'Questões e revisão', 'Questões e revisão']);
e.ciclo.feitas = 3; const feitas = e.ciclo.ordem.slice(0, 3), antes = [...e.ciclo.ordem].sort();
N.puxar(e, 9); t.deepEqual(e.ciclo.ordem.slice(0, 3), feitas); t.deepEqual([...e.ciclo.ordem].sort(), antes);
N.materia(e, 'goias').volta = 2; N.refazerVolta(e);
t.deepEqual(e.ciclo.ordem.slice(0, 3), feitas); t.equal(e.ciclo.ordem.length, 16);
adm.volta = 0; N.refazerVolta(e); t.equal(e.ciclo.ordem.filter((x) => x === 'adm').length, feitas.filter((x) => x === 'adm').length); // o que já foi feito fica
e.ciclo.feitas = e.ciclo.ordem.length; N.fecharVolta(e); t.equal(e.ciclo.volta, 2); t.equal(e.ciclo.feitas, 0); t.ok(!e.ciclo.ordem.includes('adm'));

// revisões: 7, 15, 30 e 60 dias; o assunto não entra duas vezes
e = N.novo(); const d = N.dn('2027-01-01'), r = N.agendar(e, 'adm', 'X', d);
t.equal(r.prox, '2027-01-08'); t.equal(N.agendar(e, 'adm', 'X', d + 3), r); t.equal(e.revisoes.length, 1);
t.equal(N.vencidas(e, d + 6).length, 0); t.equal(N.vencidas(e, d + 7).length, 1);
N.revisou(r, d + 7); t.equal(r.prox, '2027-01-16'); N.revisou(r, d + 15); t.equal(r.prox, '2027-01-31'); N.revisou(r, d + 30); t.equal(r.prox, '2027-03-02'); N.revisou(r, d + 60); t.equal(r.prox, null);

// Pomodoro 25/5 duas vezes: conta só o foco, mesmo com a tela apagada o tempo todo
let p = { foco: 0 }; N.zerar(p, 0); N.ligar(p, 0);
t.deepEqual(N.alarmes(p, 0).map((a) => a.em / min), [25, 30, 55, 60]);
t.equal(N.focado(p, 10 * min), 10 * min);
N.andar(p, 200 * min); t.equal(p.on, false); t.equal(p.foco, 50 * min); t.equal(N.focado(p, 999 * min), 50 * min);
p = { foco: 0 }; N.zerar(p, 1); N.ligar(p, 0); N.ligar(p, 20 * min); t.equal(N.focado(p, 90 * min), 20 * min); // pausado não conta
N.ligar(p, 90 * min); N.virar(p, 100 * min); t.equal(p.pausa, true); t.equal(p.foco, 30 * min); t.equal(N.focado(p, 105 * min), 30 * min);

// pontos: peso menos acerto, com a prova de referência
e = N.novo(); N.materia(e, 'dadm').provaQ = 5; e.registros = [{ data: '2027-01-01', m: 'dadm', min: 60, q: 15, a: 10 }];
t.equal(N.pontos(e).find((x) => x.m.id === 'dadm').g, 7); t.equal(N.pontos(e).find((x) => x.m.id === 'leg').g, 20);
t.ok(N.validar(JSON.parse(JSON.stringify(e)))); t.equal(N.validar({ v: 1 }), null); t.equal(N.validar({ ...e, registros: [{ data: '<b>' }] }), null);

// progresso: hoje, semana de segunda a domingo, mês, média por dia com estudo e aulas (as antigas saem da anotação)
e = N.novo(); e.registros = [
  { data: '2026-11-30', m: 'adm', min: 30, q: 0, a: 0, nota: 'x' }, { data: '2026-12-01', m: 'adm', min: 60, q: 10, a: 6, nota: 'Atos, aula 2 de 9' },
  { data: '2026-12-08', m: 'port', min: 100, q: 0, a: 0, nota: 'Atos, aulas 3, 4 e 5' }, { data: '2026-12-13', m: 'port', min: 20, q: 5, a: 5, nota: 'Atos, aula 1 de 3', aulas: 0, ciclo: true }, { data: '2026-12-13', m: 'rev', min: 0, q: 0, a: 0, nota: 'aula 1' }];
t.deepEqual(e.registros.map(N.aulasDe), [0, 1, 3, 0, 0]);
let g = N.progresso(e, N.dn('2026-12-13')); // domingo
t.deepEqual([g.hoje.min, g.hoje.sessoes, g.hoje.dias, g.semana.min, g.semana.media, g.mes.min, g.mes.dias, g.mes.media, g.mes.aulas, g.mes.q, g.mes.a], [20, 1, 1, 120, 60, 180, 3, 60, 4, 15, 11]);
t.deepEqual([g.meta, g.metaSemana], [150, 900]); t.deepEqual(g.dias.map((x) => x.min), [0, 100, 0, 0, 0, 0, 20]);
g = N.progresso(e, N.dn('2026-12-14')); t.equal(g.semana.min, 0); t.equal(g.semana.media, 0); // segunda começa do zero
t.deepEqual(N.porMateria(e, N.dn('2026-12-01'), N.dn('2026-12-31')).map((x) => [x.id, x.min]), [['port', 120], ['adm', 60]]);

// print: formatos possíveis de tela de resultado
const l = (tx, x, y, w = tx.length * 14, h = 28) => ({ t: tx, x, y, w, h }), le = (...x) => { const { q, a, min: m } = lerPrint(x); return [q, a, m]; };
t.deepEqual(le(l('Resultado', 40, 40), l('20', 80, 300), l('Questões', 50, 340), l('10', 380, 300), l('Acertos', 340, 340), l('10', 680, 300), l('Erros', 660, 340), l('Tempo', 50, 500), l('13 min', 50, 540)), [20, 10, 13]);
t.deepEqual(le(l('Total de questões: 15', 40, 100), l('Corretas: 9', 40, 150), l('Incorretas: 6', 40, 200), l('Tempo total 00:21:40', 40, 250)), [15, 9, 22]);
t.deepEqual(le(l('Você acertou 12 de 15 questões', 40, 100), l('80%', 40, 160)), [15, 12, null]);
t.deepEqual(le(l('7 acertos', 40, 100), l('3 erros', 300, 100)), [10, 7, null]);
t.deepEqual(le(l('Acertos', 40, 100), l('8', 900, 100), l('Erros', 40, 160), l('2', 900, 160)), [10, 8, null]); // rótulo de um lado, número do outro
t.deepEqual(le(l('Questão 7', 40, 100), l('Certo', 40, 200), l('Errado', 40, 260), l('21:42', 10, 5)), [null, null, null]); // tela de questão não é resultado
console.log('regras ok');
