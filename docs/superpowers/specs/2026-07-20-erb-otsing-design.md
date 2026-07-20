# ERB otsinguliides (kuni 1840) — disainidokument

**Kuupäev:** 2026-07-20
**Staatus:** kinnitatud, ootab teostusplaani

## Eesmärk

Asendada korduvad käsitsi kirjutatud R-filtreerimisskriptid püsiva veebiliidesega, mis
võimaldab Eesti rahvusbibliograafia kuni-1840 kirjeid otsida ja sirvida autori,
märksõna, pealkirja, koha, trükkali, keele ja ajavahemiku järgi.

Eesmärk on **kõike korraga näha**, mitte andmeid eksportida. CSV-allalaadimist ei ehitata.

## Andmestik

Alus on `erb_1840.csv` (10 399 kirjet, 32 veergu) — kasutaja enda puhastatud väljavõte.

Valiku põhjendus: `erb_1840.csv` säilitab vana ERB **hierarhilise liigituse**
(`Luule - juhuluule - ülistusluule.`), mille RaRa curated-andmestik `enb_books.tsv` on
asendanud lameda EMS-tesaurusega (`ilukirjandus (vormimärksõna) [EMS002472]`). Vanade
trükiste sirvimisel on hierarhia oluliselt kasulikum, sest annab valmis puu.

`enb_books.tsv`-st võetakse üle **ainult `access_uri`** (link digiteeritud skannile).

### Väljade kaetus (`erb_1840.csv`, `NA` loetud tühjaks)

| väli | kaetus |
|---|---|
| pealkiri, aasta, põhikeel | 100% |
| trükkimiskoht | 100% |
| leheküljed, lk_kokku | 98,5% |
| trükkal | 90,9% |
| märksõna | 78,0% |
| formaat | 73,1% |
| autor | 63,8% |
| märksõna2 | 37,2% |

`autor` 63,8% ja `märksõna` 78% on **algallika puudujäägid**, mitte töötlusvead — sama
kaetus on ka `enb_books.tsv`-s. Liides peab neid nähtavaks tegema (vt "Kaetuse näidik").

## Andmete ettevalmistus — `build.py`

Üks Pythoni skript, jookseb lokaalselt, korratav.

1. Loeb `erb_1840.csv`.
2. Loeb `enb_books.tsv`, filtreerib `publication_date_cleaned <= 1840` (10 372 kirjet),
   ehitab indeksi võtmega **(pealkirja esimesed 60 normaliseeritud tähemärki, aasta)**.
   Normaliseerimine: väiketähed, kõik peale `a-zäöüõšžßåæœ0-9` ja tühiku eemaldatud,
   järjestikused tühikud kokku surutud.
3. Lisab veeru `url`. Täidetakse ainult siis, kui vaste on üheselt tuvastatav (üks vaste)
   **või** kõik vasted näitavad sama URL-i. Kui mitmene vaste annab erinevad URL-id
   (239 juhtu), jääb väli **tühjaks** — vale link skanni juurde on halvem kui link puudu.
4. Eemaldab täiesti tühjad veerud (`X922.a`, `X922.d`).
5. Teisendab stringi `"NA"` tühjaks väärtuseks kõigis väljades.
6. Kirjutab `docs/data.json`.

Mõõdetud tulemus: **2 671 kirjet (25,7%) saab URL-i** — 2 512 ühese vastega ja 159
mitmese, kuid kokkulangeva URL-iga. Lisaks 239 võtit langeb välja vastuoluliste
URL-ide tõttu (2 671 + 239 = 2 910 kirjet, millel vaste üldse leidus).
Vastenduse üldkate on 91,8% (9 549 / 10 399).

Skript on korratav: `erb_1840.csv` uuendamisel või uue `enb_books.tsv` versiooni
ilmumisel käivitatakse uuesti.

## Arhitektuur

Staatiline leht GitHub Pages'il, kaustast `docs/`:

```
docs/
  index.html
  app.js
  style.css
  data.json      (build.py väljund, 12,8 MB, gzip'ituna ~2,4 MB üle liini)
```

Puhas JavaScript, **ilma raamistiku ja build-sammuta**. Põhjendus: leht peab töötama ka
aastate pärast, ilma et keegi peaks sõltuvusi taastama. Kogu andmestik laetakse brauserisse
korraga; 10 399 kirje filtreerimine on brauseris hetkeline, serverit ega päringuviivitust pole.

Töövoog: `python build.py` → commit → push.

## Otsing

### Vaba tekstiotsing

Otsib üle väljade: `pealkiri`, `pealkiri_variant`, `autor`, `märksõna`, `märksõna2`,
`trükkal`, `trükkimiskoht`.

`trükkimiskoht` on siin tahtlikult: see hoiab **transkribeeritud ajaloolist kuju**
(`Dorpat,`, `Reval :`, `[Reval :`), mis on omaette uurimisandmestik. Fassetiks see ei
kõlba (vt allpool), aga otsitav peab olema — nii leiab kasutaja `Dorpat`i.

- **Osastringi vaste, kus tahes sõnas** — nagu `grepl` R-is. `samson` annab 39 vastet ja
  leiab ühtlasi ladina käändevormid `Samsonio` (15) ja `Samsonium` (9) — sellel korpusel
  on see osastringiotsingu peamine praktiline väärtus.
- **Tõsttundetu.** `luule` leiab ka `Luule`; kasutaja ei pea kirjutama `"Luule|luule"`.
- **Mitu sõna = kõik peavad esinema**, ükskõik millises otsitavas väljas. `samson jutlus`
  leiab kirje, kus Samson on autoris ja jutlus märksõnas.
- **Täpne fraas jutumärkides:** `"samson jutlus"` nõuab sõnu kõrvuti samas väljas.

### Kirjapilt

Täpitähti, `w`/`v` vaheldumist ega muid kirjapildivariante **ei normaliseerita
automaatselt** — bibliograafias on kirjapilt ise andmestik ja teisendamine muudaks
otsingu ettearvamatuks.

Selle asemel: kui otsingusõna ei anna ühtki vastet, pakub liides välja andmestikus
tegelikult esinevad lähedased variandid koos esinemisarvuga
(`revael` → *"ei leitud; andmestikus on reval (5411), revall (263), revel (25)"*).
Kontroll jääb kasutajale. NB: `reval` ise annab 3120 vastet — soovitused käivituvad
ainult siis, kui vasteid on null.

### Aastavahemik

Kaks välja (alates / kuni). Kasutaja võib täita ühe või mõlemad.

### Fassetid

Vasakpaneelil, igaühe juures kirjete arv, mis **uueneb teiste aktiivsete filtrite järgi**:

- **Märksõna** — hierarhiline, `Luule` avaneb alamteemadeks. Otsib üle `märksõna` **ja**
  `märksõna2` (vastab kasutaja R-mustrile `grepl(x, märksõna) | grepl(x, märksõna2)`).
  Eraldaja ` - `, kuni 4 taset. Mitmikväärtusi (`;`) on 11 kirjes — need lahutatakse.
  Tipptasemed: Ülikoolid (1883), Luule (1519), Religioosne kirjandus (988), Koolid (367).
- **Autor** — kuju `Perekonnanimi, Eesnimi`
- **Trükkikoht** — väljast **`koht`**, mitte `trükkimiskoht`. `koht` on normaliseeritud
  tänapäevane kuju (Tallinn 3375, Tartu 2883, Riia 1138); `trükkimiskoht` on
  transkribeeritud algkuju kirjavahemärkidega (`Dorpat,`, `Reval :`, `[Reval :`) ja
  laguneks fassetina kümneteks variantideks samast linnast.
- **Trükkal**
- **Keel** — `põhikeel` on ISO 639-2 kood ja **kuvatakse eestikeelse nimena**
  (`ger` → saksa, `lat` → ladina, `est` → eesti, `swe` → rootsi, `rus` → vene).
  Andmestikus esineb 21 koodi.
- **Formaat** — viis väärtust: `4°` (3300), `8°` (2466), `2°` (957), `6°` (459), `1°` (415)

Filtrid **kuhjuvad** (vastab R-ahelale, kus iga `filter` ahendab eelmist tulemust).
Iga filtri saab eraldi eemaldada.

### Olek URL-is

Aktiivsed filtrid ja otsingusõna kodeeritakse lehe URL-i, et konkreetse otsingu saaks
järjehoidjasse panna või kolleegile saata.

## Tulemuste kuvamine

**Nimekiri:** autor, pealkiri, trükkimiskoht, aasta, märksõna.

**Kirje avamine:** klõps näitab kõiki välju. Kui `url` on täidetud, kuvatakse link
digiteeritud skannile.

### Kaetuse näidik

Tulemuste kohal püsib rida kujul:

> **1 247 kirjet 10 399-st · 68% neist on märksõnastatud**

Teine arv on tahtlik kaitse vaikiva veatõlgenduse vastu: kui märksõnafiltri tulemuseks on
12 kirjet, peab kasutaja teadma, kas ülejäänud puuduvad või on lihtsalt märksõnastamata.
Sama kehtib `autor`i kohta (63,8% täidetud). Kaetusprotsent arvutatakse aktiivse
filtritulemuse, mitte kogu andmestiku pealt.

## Teadlikult välja jäetud

- **CSV-eksport** — kasutaja eesmärk on andmeid vaadata, mitte edasi töödelda.
- **enb_books.tsv väljade liitmine** (koordinaadid, EMS-märksõnad, tiraaž, normaliseeritud
  kirjastajad) — kaalutud ja kõrvale jäetud lihtsuse kasuks. `build.py` vastendusloogika
  teeb hilisema lisamise vajadusel lihtsaks.
- **Päringusüntaks** (`märksõna:jutlus koht:Tartu`) — fassetid katavad sama vajaduse ja
  näitavad lisaks, millised väärtused andmestikus üldse leiduvad.
- **Kogu 317k kirje andmestik** — kuni-1840 lõige katab tavatöö. Ajapiir on `build.py`
  parameeter, nii et piiri nihutamine on ühe rea muudatus.
- **Kirjete redigeerimine / paranduste märkimine** — andmestikus on teadaolevalt vigu,
  kuid nende parandamine on eraldi projekt.
