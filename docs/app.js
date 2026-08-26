/**
 * Liidese kokkupanek: andmete laadimine, DOM, sündmused, URL-i seisund.
 * Kogu loogika elab moodulites — siin on ainult ühendused.
 */
import { applyFilters, emptyState, coverage, sortByYear, FACET_FIELDS } from './filters.js';
import { countFacet, buildKeywordTree, languageName, recordKeywords } from './facets.js';
import { parseQuery, suggestSimilar, highlightRanges } from './search.js';

const TULEMUSTE_SAMM = 100;

let kõikKirjed = [];
let seisund = emptyState();
let näidatavaid = TULEMUSTE_SAMM;

const el = (id) => document.getElementById(id);

/**
 * Kas URL-i tohib panna lingi href-i?
 *
 * `url` väli pärineb RaRa curated-andmestikust, mida uuendatakse eraldi
 * meist. Kõik praegused 2671 väärtust on http(s), aga kontrollimata
 * `javascript:` väärtus muutuks klõpsul käivitatavaks skriptiks.
 * Lubame ainult http ja https; muu kuvatakse tavalise tekstina.
 */
function onTurvalineLink(väärtus) {
  if (!väärtus) return false;
  try {
    return ['http:', 'https:'].includes(new URL(väärtus, location.href).protocol);
  } catch {
    return false;
  }
}

/**
 * Paneb teksti elementi, tõstes otsingusõnad <mark>-iga esile.
 *
 * Ehitab tekstisõlmedest, mitte innerHTML-ist: kirjete sisu on
 * kataloogiandmed ja HTML-ina tõlgendamine avaks skriptisüsti tee.
 */
function pane(element, tekst, terms) {
  element.textContent = '';
  const vahemikud = terms.length > 0 ? highlightRanges(tekst, terms) : [];
  if (vahemikud.length === 0) {
    element.textContent = tekst;
    return element;
  }
  let koht = 0;
  for (const { start, end } of vahemikud) {
    if (start > koht) element.append(tekst.slice(koht, start));
    const mark = document.createElement('mark');
    mark.textContent = tekst.slice(start, end);
    element.append(mark);
    koht = end;
  }
  if (koht < tekst.length) element.append(tekst.slice(koht));
  return element;
}

/** Link välisele lehele, alati uude aknasse ja ilma opener-viiteta. */
function välislink(href, tekst) {
  const link = document.createElement('a');
  link.href = href;
  link.textContent = tekst;
  link.target = '_blank';
  link.rel = 'noopener';
  return link;
}

// --- Kuvamine ---------------------------------------------------------

function kuvaKokkuvõte(tulemused) {
  const sihtmärk = el('kokkuvõte');
  sihtmärk.hidden = false;
  const märksõnaKate = coverage(tulemused, 'märksõna');
  const autoriKate = coverage(tulemused, 'autor');
  sihtmärk.innerHTML = '';

  const arv = document.createElement('strong');
  arv.textContent = `${tulemused.length.toLocaleString('et')} kirjet`;
  sihtmärk.append(arv);

  const koguarv = document.createElement('span');
  koguarv.textContent = ` ${kõikKirjed.length.toLocaleString('et')}-st`;
  sihtmärk.append(koguarv);

  if (tulemused.length > 0) {
    const kaetus = document.createElement('div');
    kaetus.className = 'kaetus';
    // Tahtlik: kui märksõnafilter annab 12 kirjet, peab kasutaja teadma,
    // kas ülejäänud puuduvad või on lihtsalt märksõnastamata.
    kaetus.textContent =
      `${märksõnaKate}% neist on märksõnastatud · ${autoriKate}%-l on autor teada`;
    sihtmärk.append(kaetus);
  }
}

function kuvaSoovitused(tulemused) {
  const sihtmärk = el('soovitused');
  sihtmärk.hidden = true;
  sihtmärk.innerHTML = '';
  if (tulemused.length > 0 || !seisund.query.trim()) return;

  const terms = parseQuery(seisund.query);
  if (terms.length !== 1) return;
  const soovitused = suggestSimilar(kõikKirjed, terms[0].text);
  if (soovitused.length === 0) return;

  sihtmärk.hidden = false;
  sihtmärk.append(`Vasteid ei leitud. Andmestikus esinevad lähedased kujud: `);
  soovitused.forEach((soovitus, i) => {
    if (i > 0) sihtmärk.append(', ');
    const nupp = document.createElement('button');
    nupp.textContent = soovitus.value;
    nupp.addEventListener('click', () => {
      seisund.query = soovitus.value;
      el('otsing').value = soovitus.value;
      uuendaOtsinguTühjendust();
      uuenda();
    });
    sihtmärk.append(nupp, ` (${soovitus.count})`);
  });
}

function kirjeElement(kirje, terms) {
  const li = document.createElement('li');
  li.className = 'kirje';

  const pealkiri = document.createElement('h3');
  pealkiri.className = 'kirje-pealkiri';
  pane(pealkiri, kirje.pealkiri || '(pealkirjata)', terms);
  li.append(pealkiri);

  const meta = document.createElement('div');
  meta.className = 'kirje-meta';
  const osad = [kirje.autor, kirje.koht, kirje.aasta, languageName(kirje.põhikeel)]
    .filter((osa) => osa);
  pane(meta, osad.join(' · '), terms);
  li.append(meta);

  const märksõnad = recordKeywords(kirje);
  if (märksõnad.length > 0) {
    const rida = document.createElement('div');
    rida.className = 'kirje-marksona';
    pane(rida, märksõnad.join(' | '), terms);
    li.append(rida);
  }

  let detail = null;
  pealkiri.addEventListener('click', () => {
    if (detail) {
      detail.remove();
      detail = null;
      return;
    }
    detail = document.createElement('div');
    detail.className = 'kirje-detail';
    const dl = document.createElement('dl');
    for (const [võti, väärtus] of Object.entries(kirje)) {
      if (!väärtus) continue;
      const dt = document.createElement('dt');
      dt.textContent = võti;
      const dd = document.createElement('dd');
      if (võti === 'url' && onTurvalineLink(väärtus)) {
        dd.append(välislink(väärtus, 'Digiteeritud eksemplar'));
      } else if (võti === 'ester_id') {
        // build.py on ID kuju juba kontrollinud, aga kodeerime siiski:
        // URL-i ehitamine kontrollimata stringist on halb harjumus.
        dd.append(välislink(
          `https://www.ester.ee/record=${encodeURIComponent(väärtus)}*est`,
          `${väärtus} — kirje ESTERis`
        ));
      } else {
        pane(dd, väärtus, terms);
      }
      dl.append(dt, dd);
    }
    detail.append(dl);
    li.append(detail);
  });

  return li;
}

function kuvaTulemused(tulemused) {
  const sihtmärk = el('tulemused');
  sihtmärk.innerHTML = '';
  const terms = parseQuery(seisund.query ?? '');

  if (tulemused.length === 0) {
    const tühi = document.createElement('li');
    tühi.className = 'tyhi-tulemus';
    tühi.textContent = 'Ühtki kirjet ei leitud.';
    sihtmärk.append(tühi);
    return;
  }

  for (const kirje of tulemused.slice(0, näidatavaid)) {
    sihtmärk.append(kirjeElement(kirje, terms));
  }

  if (tulemused.length > näidatavaid) {
    const li = document.createElement('li');
    const nupp = document.createElement('button');
    nupp.textContent = `Näita veel (${(tulemused.length - näidatavaid).toLocaleString('et')} veel)`;
    nupp.addEventListener('click', () => {
      näidatavaid += TULEMUSTE_SAMM;
      uuenda({ säilitaNäidatavaid: true });
    });
    li.append(nupp);
    sihtmärk.append(li);
  }
}

function kuvaFassetid(tulemused) {
  const sihtmärk = el('fassetid');
  // Märksõnapuu sektsioon on HTML-is olemas — muud fassetid lisatakse siia.
  [...sihtmärk.querySelectorAll('.fassett')]
    .filter((sektsioon) => !sektsioon.contains(el('marksonapuu')))
    .forEach((sektsioon) => sektsioon.remove());

  for (const { field, label } of FACET_FIELDS) {
    const väärtused = countFacet(tulemused, field);
    if (väärtused.length === 0) continue;

    const sektsioon = document.createElement('section');
    sektsioon.className = 'fassett';
    const pealkiri = document.createElement('h2');
    pealkiri.textContent = label;
    sektsioon.append(pealkiri);

    const valitud = seisund.facets[field] ?? [];
    for (const { value, count } of väärtused.slice(0, 15)) {
      const rida = document.createElement('div');
      rida.className = 'fassetivalik' + (valitud.includes(value) ? ' valitud' : '');
      const nimi = document.createElement('span');
      nimi.textContent = field === 'põhikeel' ? languageName(value) : value;
      const arv = document.createElement('span');
      arv.className = 'arv';
      arv.textContent = count.toLocaleString('et');
      rida.append(nimi, arv);
      rida.addEventListener('click', () => lülitaFassett(field, value));
      sektsioon.append(rida);
    }
    sihtmärk.append(sektsioon);
  }
}

function puuElement(sõlmed, tee) {
  const ul = document.createElement('ul');
  ul.className = 'puu-sole';
  for (const sõlm of sõlmed) {
    const praeguneTee = [...tee, sõlm.name];
    const li = document.createElement('li');
    const rida = document.createElement('div');
    const onValitud =
      seisund.keyword.length === praeguneTee.length &&
      seisund.keyword.every((osa, i) => osa === praeguneTee[i]);
    rida.className = 'fassetivalik' + (onValitud ? ' valitud' : '');

    const nimi = document.createElement('span');
    nimi.textContent = sõlm.name;
    const arv = document.createElement('span');
    arv.className = 'arv';
    arv.textContent = sõlm.count.toLocaleString('et');
    rida.append(nimi, arv);
    rida.addEventListener('click', () => {
      seisund.keyword = onValitud ? [] : praeguneTee;
      uuenda();
    });
    li.append(rida);

    // Alamteemad avatakse ainult valitud haru all — muidu oleks
    // puu kohe algusest peale loetamatu.
    const onValitudTeel =
      seisund.keyword.length >= praeguneTee.length &&
      praeguneTee.every((osa, i) => osa === seisund.keyword[i]);
    if (sõlm.children.length > 0 && onValitudTeel) {
      li.append(puuElement(sõlm.children, praeguneTee));
    }
    ul.append(li);
  }
  return ul;
}

function kuvaMärksõnapuu(tulemused) {
  const sihtmärk = el('marksonapuu');
  sihtmärk.innerHTML = '';
  const puu = buildKeywordTree(tulemused);
  sihtmärk.append(puuElement(puu.slice(0, 20), []));
}

function kuvaAktiivsedFiltrid() {
  const sihtmärk = el('aktiivsed-filtrid');
  sihtmärk.innerHTML = '';
  const sildid = [];

  if (seisund.keyword.length > 0) {
    sildid.push({
      tekst: `Märksõna: ${seisund.keyword.join(' - ')}`,
      eemalda: () => { seisund.keyword = []; },
    });
  }
  for (const [field, väärtused] of Object.entries(seisund.facets)) {
    const label = FACET_FIELDS.find((f) => f.field === field)?.label ?? field;
    for (const väärtus of väärtused) {
      sildid.push({
        tekst: `${label}: ${field === 'põhikeel' ? languageName(väärtus) : väärtus}`,
        eemalda: () => lülitaFassett(field, väärtus, { uuenda: false }),
      });
    }
  }
  if (seisund.yearFrom || seisund.yearTo) {
    sildid.push({
      tekst: `Aastad: ${seisund.yearFrom || '…'}–${seisund.yearTo || '…'}`,
      eemalda: tühjendaAastad,
    });
  }

  sihtmärk.hidden = sildid.length === 0;
  for (const silt of sildid) {
    const span = document.createElement('span');
    span.className = 'filtrisilt';
    span.append(silt.tekst);
    const nupp = document.createElement('button');
    nupp.textContent = '×';
    nupp.title = `Eemalda filter: ${silt.tekst}`;
    // Sildi tekst käib ka aria-labelisse: ainult "×" ei ütle ekraanilugejale,
    // millise filtri nupp eemaldab, ja neid on korraga mitu.
    nupp.setAttribute('aria-label', `Eemalda filter: ${silt.tekst}`);
    nupp.addEventListener('click', () => { silt.eemalda(); uuenda(); });
    span.append(nupp);
    sihtmärk.append(span);
  }

  // Ühe filtri saab sildilt kustutada; alles mitme puhul on koondnupust kasu.
  if (sildid.length > 1) {
    const koik = document.createElement('button');
    koik.type = 'button';
    koik.className = 'tyhista-koik';
    koik.textContent = 'Tühista kõik filtrid';
    koik.addEventListener('click', () => {
      seisund.keyword = [];
      seisund.facets = {};
      tühjendaAastad();
      uuenda();
    });
    sihtmärk.append(koik);
  }
}

/** Nullib aastavahemiku nii seisundis kui ka väljadel. */
function tühjendaAastad() {
  seisund.yearFrom = '';
  seisund.yearTo = '';
  el('aasta-alates').value = '';
  el('aasta-kuni').value = '';
}

/** Otsingu tühjendusnupp on nähtav ainult siis, kui kastis on midagi. */
function uuendaOtsinguTühjendust() {
  el('tyhista-otsing').hidden = el('otsing').value === '';
}

// --- Seisund ----------------------------------------------------------

function lülitaFassett(field, value, { uuenda: kasUuenda = true } = {}) {
  const praegused = seisund.facets[field] ?? [];
  const uued = praegused.includes(value)
    ? praegused.filter((v) => v !== value)
    : [...praegused, value];
  if (uued.length === 0) delete seisund.facets[field];
  else seisund.facets[field] = uued;
  if (kasUuenda) uuenda();
}

function seisundUrli() {
  const params = new URLSearchParams();
  if (seisund.query) params.set('q', seisund.query);
  if (seisund.yearFrom) params.set('alates', seisund.yearFrom);
  if (seisund.yearTo) params.set('kuni', seisund.yearTo);
  if (seisund.keyword.length > 0) params.set('marksona', seisund.keyword.join(' - '));
  for (const [field, väärtused] of Object.entries(seisund.facets)) {
    // Iga väärtus omaette parameetrina, mitte eraldajaga ühte stringi
    // kokku pandult: nii ei saa väärtuses olev eraldajamärk filtrit rikkuda.
    for (const väärtus of väärtused) params.append(field, väärtus);
  }
  const query = params.toString();
  history.replaceState(null, '', query ? `?${query}` : location.pathname);
}

function seisundUrlist() {
  const params = new URLSearchParams(location.search);
  seisund = emptyState();
  seisund.query = params.get('q') ?? '';
  seisund.yearFrom = params.get('alates') ?? '';
  seisund.yearTo = params.get('kuni') ?? '';
  const märksõna = params.get('marksona');
  seisund.keyword = märksõna ? märksõna.split(' - ') : [];
  for (const { field } of FACET_FIELDS) {
    const väärtused = params.getAll(field);
    if (väärtused.length > 0) seisund.facets[field] = väärtused;
  }
  el('otsing').value = seisund.query;
  el('aasta-alates').value = seisund.yearFrom;
  el('aasta-kuni').value = seisund.yearTo;
}

function uuenda({ säilitaNäidatavaid = false } = {}) {
  if (!säilitaNäidatavaid) näidatavaid = TULEMUSTE_SAMM;
  const tulemused = sortByYear(applyFilters(kõikKirjed, seisund));
  kuvaKokkuvõte(tulemused);
  kuvaSoovitused(tulemused);
  kuvaAktiivsedFiltrid();
  kuvaMärksõnapuu(tulemused);
  kuvaFassetid(tulemused);
  kuvaTulemused(tulemused);
  seisundUrli();
}

// --- Käivitus ---------------------------------------------------------

function seoSündmused() {
  let ajastaja;
  el('otsing').addEventListener('input', (sündmus) => {
    // Nupu nähtavus kohe, filtreerimine viivitusega: väike viivitus hoiab ära
    // täisfiltreerimise iga klahvivajutuse peale, aga nupp ei tohi hilineda.
    uuendaOtsinguTühjendust();
    clearTimeout(ajastaja);
    ajastaja = setTimeout(() => {
      seisund.query = sündmus.target.value;
      uuenda();
    }, 150);
  });
  el('tyhista-otsing').addEventListener('click', () => {
    clearTimeout(ajastaja);
    seisund.query = '';
    el('otsing').value = '';
    uuendaOtsinguTühjendust();
    el('otsing').focus();
    uuenda();
  });
  for (const [id, väli] of [['aasta-alates', 'yearFrom'], ['aasta-kuni', 'yearTo']]) {
    el(id).addEventListener('input', (sündmus) => {
      seisund[väli] = sündmus.target.value;
      uuenda();
    });
  }
}

async function käivita() {
  try {
    const vastus = await fetch('data.json');
    if (!vastus.ok) throw new Error(`HTTP ${vastus.status}`);
    kõikKirjed = await vastus.json();
  } catch (viga) {
    el('laadimine').textContent =
      `Andmete laadimine ebaõnnestus: ${viga.message}. Kas build.py on käivitatud?`;
    return;
  }
  el('laadimine').hidden = true;
  seisundUrlist();
  uuendaOtsinguTühjendust();
  seoSündmused();
  uuenda();
}

käivita();
