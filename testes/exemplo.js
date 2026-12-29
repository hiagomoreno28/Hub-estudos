// Backup de exemplo, sem dado de ninguém, para o teste no emulador.
const { novo } = require('../app/src/main/assets/nucleo.js'), e = novo();
e.materias[0].fila = [1, 2, 3].map((n) => ({ t: `Atos, aula ${n} de 3`, top: 'Atos', ok: n === 1 }));
e.materias.find((m) => m.id === 'leg').fila = [1, 2].map((n) => ({ t: `Lei de exemplo, aula ${n} de 2`, top: 'Lei de exemplo' }));
e.registros.push({ id: 'a', data: '2026-12-01', m: 'adm', min: 30, q: 10, a: 6, top: 'Atos', nota: 'exemplo' });
delete e.porAula; // como um backup de antes da revisão por aula
console.log(JSON.stringify({ hub: 'estudos', em: '2026-12-01', estado: e, folhas: {} }));
