const O = Ochtend, $ = id => document.getElementById(id);
const lees = (k, d) => { try { return JSON.parse(localStorage.getItem('ochtend-' + k)) ?? d; } catch { return d; } };
const schrijf = (k, v) => { try { localStorage.setItem('ochtend-' + k, JSON.stringify(v)); return true; } catch { return false; } };
const inst = { vertrek: '08:00', terug: '17:00', nachtVan: '22:30', nachtTot: '06:45', plaats: null, link: '', ...lees('inst', {}) };
let weer = lees('weer', null), agenda = lees('agenda', null), wakkerTot = 0;
const bezig = {};

const el = (tag, eig = {}, ...kind) => { const e = Object.assign(document.createElement(tag), eig); e.append(...kind); return e; };
const lang = d => d.toLocaleDateString('nl-BE', { weekday: 'long', day: 'numeric', month: 'long' });
const uurmin = d => `${d.getHours()}.${O.twee(d.getMinutes())}`;
const weerHier = () => weer && inst.plaats && weer.plaats === inst.plaats.id;

function teken() {
  if ($('dag').hidden) return;
  const nu = new Date(), nacht = O.isNacht(nu, inst) && Date.now() > wakkerTot;
  $('nacht').hidden = !nacht;
  if (nacht) {
    $('nachtklok').textContent = uurmin(nu);
    // elke minuut een beetje verschuiven, zodat het beeld niet inbrandt
    $('nachtklok').style.transform = `translate(${nu.getMinutes() % 7 * 6 - 18}px, ${nu.getMinutes() % 5 * 6 - 12}px)`;
    return;
  }
  const dag = O.welkeDag(nu), morgen = O.sleutel(dag) !== O.sleutel(nu), feest = O.feestdag(dag);
  $('datum').textContent = lang(nu).replace(/^./, x => x.toUpperCase()) + (feest ? (morgen ? `. Morgen: ${feest}` : `, ${feest}`) : '');
  $('klok').textContent = uurmin(nu);

  const a = weerHier() ? O.advies(weer.data, dag, nu, inst) : null;
  $('kop').textContent = a ? (morgen ? 'Morgen: ' + a.kop[0].toLowerCase() + a.kop.slice(1) : a.kop) : bezig.weer ? 'Weer ophalen' : 'Geen weer beschikbaar';
  $('doe').replaceChildren(...(a ? a.doe : []).map(t => el('li', { textContent: t })));
  $('graden').textContent = a ? (morgen ? `${a.min}° tot ${a.max}°` : `Nu ${a.nu}°, vandaag ${a.min}° tot ${a.max}°`) : '';
  $('weermeer').hidden = !a;
  if (a) {
    const som = a.uren.filter(u => u.uur >= a.nuUur && O.nat(u)).reduce((s, u) => s + u.mm, 0);
    $('regenkop').textContent = (morgen ? 'Regen morgen: ' : 'Regen vandaag: ') + (som ? `${som.toFixed(som < 1 ? 1 : 0).replace('.', ',')} mm verwacht` : 'niets verwacht');
    $('regen').replaceChildren(...a.uren.map(u => {
      const i = el('i', { className: O.nat(u) && u.uur >= a.nuUur ? 'nat' : '' });
      if (i.className) i.style.height = Math.min(100, 15 + Math.sqrt(u.mm / 5) * 85) + '%'; return i;
    }));
    const d = weer.data.daily, i = d ? d.time.indexOf(O.sleutel(dag)) : -1, t = s => s.slice(11).replace(/^0/, '').replace(':', '.');
    $('zonuren').textContent = i < 0 ? '' : `Zon op om ${t(d.sunrise[i])} uur, onder om ${t(d.sunset[i])} uur`;
  }

  const heeft = agenda && inst.link, ds1 = O.plusDagen(nu, 1);
  const vul = (ul, leeg, d, geenTekst) => {
    const l = heeft ? O.afspraken(agenda.lijst, d, nu) : [];
    $(ul).replaceChildren(...l.map(x => el('li', {}, ...(x.uur ? [el('b', { textContent: x.uur })] : []), el('span', { textContent: x.titel || 'Zonder titel' }))));
    // een agenda die te oud is, weet niets over deze dag
    const kent = heeft && O.sleutel(O.plusDagen(new Date(agenda.tijd), 2)) >= O.sleutel(d);
    $(leeg).hidden = !!l.length;
    $(leeg).textContent = !inst.link ? 'Je agenda is nog niet gekoppeld.' : kent ? geenTekst : bezig.agenda ? 'Agenda ophalen' : 'Je agenda is nu niet bereikbaar.';
  };
  $('vandaag').hidden = morgen; $('morgen').hidden = !morgen && !inst.link;
  vul('lijst', 'leeg', O.plusDagen(nu, 0), 'Niets meer gepland.'); vul('lijstM', 'leegM', ds1, 'Niets gepland.');
  const afval = heeft ? O.afvalMorgen(agenda.afval || [], nu) : '', jarig = heeft ? O.jarigen(agenda.jarig || [], nu) : '';
  $('afval').textContent = afval; $('afval').hidden = !afval;
  $('jarig').textContent = 'Jarig: ' + jarig; $('jarig').hidden = !jarig;

  pas();

  const wanneer = d => (O.sleutel(d) === O.sleutel(nu) ? '' : lang(d) + ' ') + uurmin(d) + ' uur';
  $('status').textContent = [weerHier() && `Weer in ${inst.plaats.naam} van ${wanneer(new Date(weer.tijd))}.`, inst.link && agenda && `Agenda van ${wanneer(new Date(agenda.tijd))}.`,
    heeft && agenda.afvalTot && agenda.afvalTot <= O.sleutel(nu) && 'Je afvalkalender is afgelopen: zet de nieuwe data in je agendascript.'].filter(Boolean).join(' ');
}

// letters verkleinen tot de eerste blik op het scherm past, met een ondergrens voor de leesbaarheid
function pas() {
  const s = document.documentElement.style; let f = 1;
  do { s.setProperty('--f', f); f -= .04; } while (f >= .64 && $('blik').scrollHeight > innerHeight);
}
addEventListener('resize', teken);

async function json(url) {
  const stop = new AbortController(), klok = setTimeout(() => stop.abort(), 20000);
  try { const r = await fetch(url, { signal: stop.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); }
  finally { clearTimeout(klok); }
}
async function haalWeer() {
  const p = inst.plaats; if (bezig.weer || !p) return;
  bezig.weer = true; teken();
  try {
    const data = await json('https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({ latitude: p.lat, longitude: p.lon, timezone: 'auto', forecast_days: 3,
      hourly: 'temperature_2m,apparent_temperature,precipitation,precipitation_probability,weather_code,wind_gusts_10m,uv_index', daily: 'sunrise,sunset' }));
    weer = { plaats: p.id, tijd: Date.now(), data }; schrijf('weer', weer);
  } catch {}
  bezig.weer = false; teken();
}
async function haalAgenda() {
  const link = inst.link; if (bezig.agenda || !link) return false;
  bezig.agenda = true; let goed = false;
  try {
    const r = await json(link); if (r.ochtend !== 1) throw 0;
    if (link === inst.link) { agenda = { tijd: Date.now(), lijst: r.afspraken, afval: r.afval, afvalTot: r.afvalTot, jarig: r.jarig }; schrijf('agenda', agenda); goed = true; }
  } catch {}
  bezig.agenda = false; teken(); return goed;
}
const ouder = (x, min) => !x || Date.now() - x.tijd > min * 6e4;
function ververs() {
  if ($('dag').hidden || document.hidden) return;
  if (!weerHier() || ouder(weer, 30)) haalWeer();
  if (ouder(agenda, 10)) haalAgenda();
}

let slot = null;
async function wakker() { try { if (!$('dag').hidden && (!slot || slot.released)) slot = await navigator.wakeLock.request('screen'); } catch {} }

function toonDag() {
  if (!inst.plaats) return toonInst();
  $('inst').hidden = true; $('dag').hidden = false; scrollTo(0, 0); teken(); ververs(); wakker();
}
function toonInst() {
  $('dag').hidden = $('nacht').hidden = true; $('inst').hidden = false; scrollTo(0, 0);
  if (inst.plaats) $('plaatsnu').textContent = 'Nu: ' + inst.plaats.naam;
  $('klaar').hidden = !inst.plaats; $('link').value = inst.link;
  for (const k of ['vertrek', 'terug', 'nachtVan', 'nachtTot']) $(k).value = inst[k];
}
$('naarinst').onclick = toonInst;
$('klaar').onclick = () => { document.documentElement.requestFullscreen?.().catch(() => {}); toonDag(); };
// 's nachts tikken: een minuut lang het gewone scherm
$('nacht').onclick = () => { wakkerTot = Date.now() + 6e4; teken(); };

$('zoek').onsubmit = async e => {
  e.preventDefault(); $('treffers').replaceChildren(); $('zoekstatus').textContent = 'Zoeken…';
  try {
    const alle = (await json('https://geocoding-api.open-meteo.com/v1/search?' + new URLSearchParams({ name: $('plaats').value.trim(), count: 10, language: 'nl' }))).results || [];
    // buitenland enkel als er geen Belgische plaats met die naam is
    const be = alle.filter(g => g.country_code === 'BE'), l = (be.length ? be : alle).slice(0, 5);
    $('zoekstatus').textContent = l.length ? 'Kies de juiste:' : 'Niets gevonden. Kijk de spelling na.';
    $('treffers').replaceChildren(...l.map(g => el('button', { textContent: [g.name, g.admin2 || g.admin1, g.country].filter(Boolean).join(', '), onclick() {
      inst.plaats = { id: g.id, naam: g.name, lat: +g.latitude.toFixed(2), lon: +g.longitude.toFixed(2) };
      $('zoekstatus').textContent = schrijf('inst', inst) ? '' : 'Bewaren lukt niet in een privévenster.';
      $('treffers').replaceChildren(); $('plaats').value = ''; $('plaatsnu').textContent = 'Nu: ' + g.name; $('klaar').hidden = false;
    } })));
  } catch { $('zoekstatus').textContent = 'Zoeken lukt nu niet. Kijk of je internet hebt.'; }
};
$('koppel').onsubmit = async e => {
  e.preventDefault(); const v = $('link').value.trim(), s = $('koppelstatus');
  if (v && !/^https:\/\/script\.google\.com\/\S+\/exec$/.test(v)) { s.textContent = 'Dit is niet de juiste link. Hij begint met https://script.google.com en eindigt op /exec.'; return; }
  inst.link = v; agenda = null; schrijf('agenda', null); schrijf('inst', inst);
  if (!v) { s.textContent = 'Agenda ontkoppeld.'; return; }
  s.textContent = 'Testen…';
  s.textContent = await haalAgenda() ? `Gelukt: ${agenda.lijst.length} afspraken gevonden voor de komende 3 dagen.` : 'Geen antwoord van je agenda. Kijk na of toegang op “Iedereen” staat.';
};
$('uren').onsubmit = e => e.preventDefault();
$('uren').onchange = () => {
  const v = {}; for (const k of ['vertrek', 'terug', 'nachtVan', 'nachtTot']) v[k] = $(k).value;
  const fout = Object.values(v).some(x => !x) ? 'Vul alle uren in.' : v.vertrek >= v.terug ? 'Terug thuis moet later zijn dan vertrek.' : v.nachtVan === v.nachtTot ? 'De nacht moet op een ander uur eindigen.' : '';
  $('urenstatus').textContent = fout ? fout + ' Nog niet bewaard.' : 'Bewaard.';
  if (!fout) { Object.assign(inst, v); schrijf('inst', inst); }
};

// na een minuut zonder aanraken terug naar de eerste blik
let rust; const actief = () => { clearTimeout(rust); rust = setTimeout(() => { if (!$('dag').hidden) scrollTo({ top: 0, behavior: 'smooth' }); }, 6e4); };
addEventListener('scroll', actief, { passive: true }); addEventListener('pointerdown', actief);

document.addEventListener('visibilitychange', () => { if (!document.hidden) { teken(); ververs(); wakker(); } });
let vorige = '';
setInterval(() => { const m = uurmin(new Date()); if (m !== vorige) { vorige = m; teken(); ververs(); wakker();
  if (m === '3.30' && navigator.onLine && !$('dag').hidden) location.reload(); // elke nacht de nieuwste versie
} }, 1000);
toonDag();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
