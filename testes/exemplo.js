// Backup de exemplo, sem dado de ninguém, para o teste no emulador.
const { novo } = require('../app/src/main/assets/nucleo.js'), e = novo();
e.materias[0].fila = [1, 2, 3].map((n) => ({ t: `Atos, aula ${n} de 3`, top: 'Atos', ok: n === 1 }));
e.registros.push({ id: 'a', data: '2026-12-01', m: 'adm', min: 30, q: 10, a: 6, top: 'Atos', nota: 'exemplo' });
console.log(JSON.stringify({ hub: 'estudos', em: '2026-12-01', estado: e, folhas: {} }));
