// Plak dit in script.google.com. Het geeft afspraken, afval en verjaardagen door aan het scherm Ochtend.
// Het leest alleen: het kan niets in je agenda veranderen.

// jjjj-mm-dd: wat er die ochtend wordt opgehaald
const AFVAL = {
};
// mm-dd en naam
const VERJAARDAGEN = [
];

function doGet() {
  const tz = Session.getScriptTimeZone(), nu = new Date();
  const plus = n => new Date(nu.getFullYear(), nu.getMonth(), nu.getDate() + n);
  const dag = d => Utilities.formatDate(d, tz, 'yyyy-MM-dd');
  const afspraken = CalendarApp.getDefaultCalendar().getEvents(plus(0), plus(3))
    .filter(a => a.getMyStatus() !== CalendarApp.GuestStatus.NO)
    .map(a => a.isAllDayEvent()
      ? { titel: a.getTitle(), heledag: true, van: dag(a.getAllDayStartDate()), tot: dag(a.getAllDayEndDate()) }
      : { titel: a.getTitle(), heledag: false, van: a.getStartTime().getTime(), tot: a.getEndTime().getTime() });
  const komend = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => dag(plus(n)));
  const afval = komend.slice(0, 4).filter(d => AFVAL[d]).map(d => ({ dag: d, wat: AFVAL[d] }));
  const jarig = [];
  komend.forEach(d => VERJAARDAGEN.forEach(v => { if (v[0] === d.slice(5)) jarig.push({ dag: d, naam: v[1] }); }));
  const afvalTot = Object.keys(AFVAL).sort().pop() || '';
  return ContentService.createTextOutput(JSON.stringify({ ochtend: 1, afspraken, afval, afvalTot, jarig })).setMimeType(ContentService.MimeType.JSON);
}
