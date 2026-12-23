// Zet weercijfers om in gewone zinnen. Geen DOM, zodat het los te testen is.
const twee = n => String(n).padStart(2, '0');
const sleutel = d => `${d.getFullYear()}-${twee(d.getMonth() + 1)}-${twee(d.getDate())}`;
const plusDagen = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const uurVan = t => Number(t.split(':')[0]);

// Vanaf 20 uur kijk je naar morgen: dan leg je alles klaar.
function welkeDag(nu) { return nu.getHours() >= 20 ? plusDagen(nu, 1) : plusDagen(nu, 0); }
const weekend = d => d.getDay() === 0 || d.getDay() === 6;

function soort(code) {
  if (code <= 1) return 'zon';
  if (code === 2) return 'halfbewolkt';
  if (code === 3) return 'wolken';
  if (code === 45 || code === 48) return 'mist';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'sneeuw';
  if (code >= 95) return 'onweer';
  return 'regen';
}
const WOORD = { zon: 'Zonnig', halfbewolkt: 'Zon en wolken', wolken: 'Bewolkt', mist: 'Mist', sneeuw: 'Sneeuw', onweer: 'Onweer', regen: 'Regen' };

// Open-Meteo geeft neerslag over het VOORBIJE uur: regen tussen 8 en 9 staat bij 9 uur.
function urenVan(weer, dag) {
  const h = weer.hourly, i0 = h.time.indexOf(sleutel(dag) + 'T00:00');
  if (i0 < 0) return null;
  return Array.from({ length: 24 }, (_, u) => {
    const i = i0 + u, r = i + 1;
    return { uur: u, temp: h.temperature_2m[i], gevoel: h.apparent_temperature[i], code: h.weather_code[i],
      mm: h.precipitation[r] ?? 0, kans: h.precipitation_probability[r] ?? 0, wind: h.wind_gusts_10m[r] ?? 0, uv: h.uv_index[i] ?? 0 };
  });
}
const nat = u => u.mm >= 0.2 && u.kans >= 40;

function reeksen(uren) {
  const uit = [];
  for (const u of uren) {
    const l = uit[uit.length - 1];
    if (l && l.tot === u.uur) l.tot = u.uur + 1; else uit.push({ van: u.uur, tot: u.uur + 1 });
  }
  return uit;
}
const opsom = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' en ' + a[a.length - 1];

function jas(g) {
  if (g < 3) return 'Dikke jas, sjaal en handschoenen';
  if (g < 9) return 'Warme jas';
  if (g < 15) return 'Lichte jas';
  if (g < 21) return 'Trui is genoeg';
  return 'T-shirtweer';
}

function advies(weer, dag, nu, inst) {
  const uren = urenVan(weer, dag); if (!uren) return null;
  const vrij = weekend(dag) || !!feestdag(dag);
  const start = vrij ? 9 : uurVan(inst.vertrek), eind = vrij ? 20 : Math.max(uurVan(inst.terug), start);
  const vandaag = sleutel(dag) === sleutel(nu), nuUur = vandaag ? nu.getHours() : 0;
  // wat al voorbij is, doet er niet meer toe
  let buiten = uren.filter(u => u.uur >= Math.max(start, nuUur) && u.uur <= eind);
  if (!buiten.length) buiten = uren.filter(u => u.uur >= nuUur);
  const regen = buiten.filter(nat), sneeuw = regen.some(u => soort(u.code) === 'sneeuw');
  const wind = Math.max(...buiten.map(u => u.wind));
  const doe = [jas(Math.min(...buiten.map(u => u.gevoel)))];
  if (regen.length) doe.push(wind >= 55 ? 'Regenjas, te veel wind voor een paraplu' : sneeuw ? 'Stevige schoenen' : 'Paraplu mee');
  if (nuUur <= start && Math.min(...uren.filter(u => u.uur <= start).map(u => u.temp)) <= 0.5) doe.push('Vorst: krab je ruiten, het kan glad zijn');
  if (buiten.some(u => soort(u.code) === 'mist' && u.uur <= start + 1)) doe.push('Mist: vertrek wat vroeger');
  if (wind >= 70 && !regen.length) doe.push('Veel wind');
  if (Math.max(...buiten.map(u => u.uv)) >= 6) doe.push('Zonnecrème');

  let kop;
  if (regen.length) {
    const r = reeksen(regen), w = sneeuw ? 'Sneeuw' : 'Regen';
    if (regen.length >= buiten.length * .7 && buiten.length > 2) kop = `${w}, bijna de hele dag`;
    else if (r.length > 2) kop = sneeuw ? 'Af en toe sneeuw' : 'Af en toe een bui';
    else kop = `${w} ${opsom(r.map(x => `van ${x.van} tot ${x.tot} uur`))}`;
  } else {
    const tel = {}; buiten.forEach(u => { const s = soort(u.code); tel[s] = (tel[s] || 0) + 1; });
    let s = Object.keys(tel).sort((a, b) => tel[b] - tel[a])[0];
    if (['regen', 'sneeuw', 'onweer'].includes(s)) s = 'wolken'; // te weinig om nat van te worden
    kop = `${WOORD[s]} en droog`;
  }
  return { kop, doe, uren: uren.filter(u => u.uur >= 6), nuUur: vandaag ? nuUur : -1, nu: vandaag ? Math.round(uren[nuUur].temp) : null,
    min: Math.round(Math.min(...uren.map(u => u.temp))), max: Math.round(Math.max(...uren.map(u => u.temp))) };
}

function feestdag(d) {
  const j = d.getFullYear(), a = j % 19, b = Math.floor(j / 100), c = j % 100, e = Math.floor(b / 4), f = b % 4,
    g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - e - g + 15) % 30, i = Math.floor(c / 4), k = c % 4,
    l = (32 + 2 * f + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 19 * l) / 433),
    n = Math.floor((h + l - 7 * m + 90) / 25), p = (h + l - 7 * m + 33 * n + 19) % 32;
  const pasen = new Date(j, n - 1, p), s = sleutel(d);
  const vast = { '01-01': 'Nieuwjaar', '05-01': 'Dag van de Arbeid', '07-21': 'Nationale feestdag', '08-15': 'O.L.V.-Hemelvaart',
    '11-01': 'Allerheiligen', '11-11': 'Wapenstilstand', '12-25': 'Kerstmis' };
  for (const [dg, naam] of [[0, 'Pasen'], [1, 'Paasmaandag'], [39, 'Hemelvaart'], [49, 'Pinksteren'], [50, 'Pinkstermaandag']])
    if (sleutel(plusDagen(pasen, dg)) === s) return naam;
  return vast[s.slice(5)] || null;
}

const min = t => { const [u, m] = t.split(':').map(Number); return u * 60 + m; };
function isNacht(nu, inst) {
  const n = nu.getHours() * 60 + nu.getMinutes(), a = min(inst.nachtVan), b = min(inst.nachtTot);
  return a < b ? n >= a && n < b : n >= a || n < b;
}

// lijst uit agenda-script.gs: {titel, heledag, van, tot}; hele dagen als jjjj-mm-dd (tot is exclusief), de rest in milliseconden
function afspraken(lijst, dag, nu) {
  const ds = sleutel(dag), begin = +plusDagen(dag, 0), eind = +plusDagen(dag, 1);
  return lijst.filter(x => x.heledag ? x.van <= ds && ds < x.tot : x.van < eind && x.tot > Math.max(begin, +nu) || x.van === x.tot && x.van >= Math.max(begin, +nu) && x.van < eind)
    .sort((a, b) => (b.heledag - a.heledag) || (a.van - b.van))
    .map(x => {
      if (x.heledag || (x.van <= begin && x.tot >= eind)) return { uur: '', titel: x.titel };
      const d = new Date(x.van);
      return { uur: x.van <= +nu ? 'Nu' : `${d.getHours()}.${twee(d.getMinutes())}`, titel: x.titel };
    });
}

const vandaagTekst = (ds, nu) => ds === sleutel(nu) ? 'vandaag' : ds === sleutel(plusDagen(nu, 1)) ? 'morgen'
  : (([j, m, d]) => new Date(j, m - 1, d).toLocaleDateString('nl-BE', { weekday: 'long', day: 'numeric' }))(ds.split('-').map(Number));
function jarigen(lijst, nu) {
  const van = sleutel(nu), tot = sleutel(plusDagen(nu, 7)), per = new Map();
  for (const x of lijst) if (x.dag >= van && x.dag <= tot) per.set(x.dag, [...(per.get(x.dag) || []), x.naam]);
  return [...per].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([d, n]) => `${opsom(n)} ${vandaagTekst(d, nu)}`).join(', ');
}
function afvalMorgen(lijst, nu) { const x = lijst.find(x => x.dag === sleutel(plusDagen(nu, 1))); return x ? `Zet vanavond ${x.wat} buiten` : ''; }

const Ochtend = { jarigen, afvalMorgen, sleutel, plusDagen, welkeDag, advies, feestdag, isNacht, afspraken, nat, twee };
if (typeof module !== 'undefined') module.exports = Ochtend;
