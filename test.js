// node test.js
const O = require('./logica.js'), a = require('assert');
const D = s => new Date(s), inst = { vertrek: '08:00', terug: '17:00' };
function weer(dag, f) {
  const h = { time: [], temperature_2m: [], apparent_temperature: [], precipitation: [], precipitation_probability: [], weather_code: [], wind_gusts_10m: [], uv_index: [] };
  for (let i = 0; i < 72; i++) {
    const d = O.plusDagen(D(dag + 'T00:00'), Math.floor(i / 24)), u = i % 24, v = { t: 12, g: 12, mm: 0, k: 0, c: 3, w: 20, uv: 1, ...(f(i, u) || {}) };
    h.time.push(`${O.sleutel(d)}T${O.twee(u)}:00`); h.temperature_2m.push(v.t); h.apparent_temperature.push(v.g); h.precipitation.push(v.mm);
    h.precipitation_probability.push(v.k); h.weather_code.push(v.c); h.wind_gusts_10m.push(v.w); h.uv_index.push(v.uv);
  } return { hourly: h };
}
const adv = (f, nu = '2026-12-22T07:00') => O.advies(weer('2026-12-22', f), O.welkeDag(D(nu)), D(nu), inst);
let r = adv(() => {}); a.equal(r.kop, 'Bewolkt en droog'); a.deepEqual(r.doe, ['Lichte jas']);
r = adv((i, u) => u === 15 || u === 16 ? { mm: 1, k: 90, c: 61 } : 0);
a.equal(r.kop, 'Regen van 14 tot 16 uur'); a.ok(r.doe.includes('Paraplu mee'));
a.equal(adv((i, u) => u === 15 || u === 16 ? { mm: 1, k: 90, c: 61 } : 0, '2026-12-22T16:30').kop, 'Bewolkt en droog');
a.equal(adv(() => ({ mm: 2, k: 95, c: 63 })).kop, 'Regen, bijna de hele dag');
a.ok(adv(() => ({ mm: 2, k: 95, c: 63, w: 70 })).doe[1].startsWith('Regenjas'));
a.equal(adv(() => ({ mm: .1, k: 90, c: 51 })).kop, 'Bewolkt en droog');
r = adv((i, u) => ({ t: u < 8 ? -2 : 3, g: -1, c: 0 })); a.equal(r.kop, 'Zonnig en droog'); a.ok(r.doe[0].startsWith('Dikke jas')); a.ok(r.doe[1].startsWith('Vorst'));
a.ok(adv((i, u) => u < 9 ? { c: 45 } : 0).doe.some(x => x.startsWith('Mist')));
a.ok(adv((i, u) => ({ mm: 1, k: 90, c: 73 })).kop.startsWith('Sneeuw'));
a.equal(adv((i) => i >= 24 ? { c: 0 } : 0, '2026-12-22T21:00').kop, 'Zonnig en droog'); // 's avonds: morgen
a.ok(adv(() => {}, '2026-12-22T19:30'));
for (let u = 0; u < 24; u++) a.ok(adv(() => {}, `2026-12-22T${O.twee(u)}:15`).doe.length);
a.equal(O.advies(weer('2026-12-01', () => {}), D('2026-12-22'), D('2026-12-22T07:00'), inst), null);
a.equal(O.feestdag(D('2026-12-25T07:00')), 'Kerstmis'); a.equal(O.feestdag(D('2027-03-29T07:00')), 'Paasmaandag'); a.equal(O.feestdag(D('2027-05-06T07:00')), 'Hemelvaart'); a.equal(O.feestdag(D('2026-12-24T07:00')), null);
const n = { nachtVan: '22:30', nachtTot: '06:45' };
for (const [u, w] of [['22:29', false], ['22:30', true], ['00:00', true], ['06:44', true], ['06:45', false], ['12:00', false]]) a.equal(O.isNacht(D('2026-12-22T' + u), n), w, u);
const ev = (t, v, e) => ({ titel: t, heledag: false, van: +D(v), tot: +D(e) });
const l = [ev('Tandarts', '2026-12-22T13:30', '2026-12-22T14:00'), ev('Overleg', '2026-12-22T09:00', '2026-12-22T10:00'), ev('Trein', '2026-12-23T08:00', '2026-12-23T09:00'),
  { titel: 'Papier buiten', heledag: true, van: '2026-12-22', tot: '2026-12-23' }, { titel: 'Verlof', heledag: true, van: '2026-12-23', tot: '2026-12-26' }];
const af = s => O.afspraken(l, O.welkeDag(D(s)), D(s)).map(x => (x.uur + ' ' + x.titel).trim());
a.deepEqual(af('2026-12-22T07:00'), ['Papier buiten', '9.00 Overleg', '13.30 Tandarts']);
a.deepEqual(af('2026-12-22T09:20'), ['Papier buiten', 'Nu Overleg', '13.30 Tandarts']);
a.deepEqual(af('2026-12-22T15:00'), ['Papier buiten']);
a.deepEqual(af('2026-12-22T20:30'), ['Verlof', '8.00 Trein']);
a.deepEqual(af('2026-12-26T07:00'), []);

// het agendascript met een nagemaakte Google Agenda
const g = {}; require('vm').runInNewContext(require('fs').readFileSync(__dirname + '/agenda-script.gs', 'utf8') + ';uit.doGet=doGet', {
  uit: g, Date, JSON, Session: { getScriptTimeZone: () => 'x' }, Utilities: { formatDate: d => O.sleutel(d) },
  CalendarApp: { GuestStatus: { NO: 'NO' }, getDefaultCalendar: () => ({ getEvents: () => [
    { getMyStatus: () => 'YES', isAllDayEvent: () => false, getTitle: () => 'A', getStartTime: () => D('2026-12-22T09:00'), getEndTime: () => D('2026-12-22T10:00') },
    { getMyStatus: () => 'NO', isAllDayEvent: () => false, getTitle: () => 'Geweigerd' },
    { getMyStatus: () => null, isAllDayEvent: () => true, getTitle: () => 'B', getAllDayStartDate: () => D('2026-12-22T00:00'), getAllDayEndDate: () => D('2026-12-23T00:00') }] }) },
  ContentService: { MimeType: { JSON: 1 }, createTextOutput: t => ({ setMimeType: () => t }) } });
const uit = JSON.parse(g.doGet()); a.equal(uit.ochtend, 1);
a.deepEqual(O.afspraken(uit.afspraken, D('2026-12-22T00:00'), D('2026-12-22T07:00')), [{ uur: '', titel: 'B' }, { uur: '9.00', titel: 'A' }]);
const j = [{ dag: '2026-12-29', naam: 'Ann' }, { dag: '2026-12-31', naam: 'Bert' }, { dag: '2026-12-23', naam: 'Cas' }, { dag: '2026-12-23', naam: 'Dina' }];
a.equal(O.jarigen(j, D('2026-12-23T07:00')), 'Cas en Dina vandaag, Ann dinsdag 29');
a.equal(O.jarigen(j, D('2026-12-30T07:00')), 'Bert morgen');
const v = [{ dag: '2026-12-24', wat: 'restafval' }];
a.equal(O.afvalMorgen(v, D('2026-12-23T21:00')), 'Zet vanavond restafval buiten'); a.equal(O.afvalMorgen(v, D('2026-12-24T07:00')), '');
console.log('alles goed');
