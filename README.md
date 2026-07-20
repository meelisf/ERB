# ERB otsing

Otsinguliides Eesti rahvusbibliograafia kuni 1840 ilmunud trükistele (10 399 kirjet).

**Leht:** https://meelisf.github.io/ERB/

## Miks

Korduvad käsitsi kirjutatud R-skriptid (`filter(grepl("Luule", märksõna))`) on asendatud
püsiva liidesega, kus filtrid kuhjuvad ja andmestiku sisu on nähtav ilma päringut
kirjutamata.

## Otsimine

- **Osastring:** `samson` annab 39 vastet ja leiab ühtlasi ladina käändevormid
  `Samsonio` ja `Samsonium` — sellel korpusel on see osastringiotsingu peamine kasu
- **Tõsttundetu:** `luule` = `Luule`, pole vaja kirjutada `"Luule|luule"`
- **Mitu sõna:** kõik peavad esinema, võivad olla eri väljades
- **Täpne fraas:** `"vana testament"` nõuab sõnu kõrvuti samas väljas
- **Kirjapilti ei normaliseerita** — `Reval` (3120 vastet) ja `Rewal` (9) on eri asjad,
  sest vanas trükises on kirjapilt ise andmestik. Kui otsing ei anna ühtki vastet,
  pakub liides andmestikus tegelikult esinevaid lähedasi kujusid koos esinemisarvuga.

Filtreerida saab märksõnapuu, autori, trükkikoha, trükkali, keele, formaadi ja
aastavahemiku järgi. Filtrid kuhjuvad ja iga saab eraldi eemaldada. Aktiivsed filtrid
kodeeritakse lehe URL-i, nii et konkreetse otsingu saab järjehoidjasse panna või edasi
saata.

## Andmed

Aluseks `erb_1840.csv` — puhastatud väljavõte Eesti rahvusbibliograafiast, mis säilitab
vana ERB **hierarhilise märksõnastiku** (`Luule - juhuluule - ülistusluule`). RaRa
curated-andmestik on selle asendanud lameda EMS-tesaurusega, mis vanade trükiste
sirvimisel eristab tunduvalt vähem.

Kirjed rikastatakse RaRa andmestikust
[enb_books](https://doi.org/10.5281/zenodo.14083326), vastendades pealkirja ja aasta
järgi (ühtib 91,8% kirjetest):

| link | kate |
|---|---|
| **ESTERi kirje** | 8556 kirjet (82,3%) |
| **Digiteeritud eksemplar** (digar, kivike) | 2671 kirjet (25,7%) |
| vähemalt üks neist | 8715 kirjet (83,8%) |

ESTERi URL ehitatakse MARC 001 väljast, millelt lõigatakse **kontrollnumber** ära:
`b16114565` → `https://www.ester.ee/record=b1611456*est`. Ilma selleta ESTER kirjet ei
leia.

Kui vastendus on mitmene, jääb link lisamata — vale link on halvem kui link puudu.
ESTERi ID puhul tähendab mitmene vaste alati ebamäärasust (993 kirjet), sest iga
enb_books kirje on omaette ESTERi kirje. URL-ide puhul lubatakse mitmene vaste siis,
kui kõik kandidaadid osutavad samale skannile.

### Andmestikus on lünki

Autor on teada 64%, märksõna 78% kirjetest. Need on **algallika puudujäägid**, mitte
töötlusvead. Liides kuvab iga tulemuse juures kaetusprotsendi, et filtritulemust ei
tõlgendataks valesti: kui märksõnaotsing annab 12 kirjet, ei tähenda see tingimata, et
rohkem ei ole — osa on lihtsalt märksõnastamata.

## Andmefaili uuendamine

`docs/data.json` on genereeritud fail. Uuendamiseks:

```bash
python3 build.py
```

Skript loeb `erb_1840.csv` ja — kui see on olemas — `enb_books.tsv`, millest tuleb `url`
väli. `enb_books.tsv` on 185 MB ja seetõttu `.gitignore`'is; laadi see vajadusel
[Zenodost](https://doi.org/10.5281/zenodo.14083326). Ilma selleta ehitub leht samuti,
lihtsalt ilma digar-linkideta.

Ajapiiri muutmiseks: konstant `YEAR_LIMIT` failis `build.py`.

## Testid

```bash
npm test                              # JavaScripti loogika (56 testi)
python3 -m unittest discover tests    # build.py (25 testi)
```

Sõltuvusi ei ole — ei `pip install` ega `npm install`. Kasutatakse ainult Pythoni
standardteeki ja Node'i sisseehitatud testijooksutajat. `package.json` eksisteerib
ainult selleks, et lubada ES-mooduleid.

## Kohalik käivitamine

```bash
python3 -m http.server 8000 --directory docs
```

Seejärel http://localhost:8000

## Struktuur

| Fail | Vastutus |
|---|---|
| `build.py` | CSV → JSON, URL-ide vastendamine |
| `docs/search.js` | Päringu parsimine, kirje sobitamine, kirjapildisoovitused |
| `docs/facets.js` | Fassetiloendid, märksõnapuu, keelenimed |
| `docs/filters.js` | Kuhjuvad filtrid, kaetuse arvutus |
| `docs/app.js` | DOM ja sündmused — ainus fail, mis brauseri API-sid puutub |

Kolm esimest moodulit on DOM-vabad, et need jookseksid Node'i testide all.
