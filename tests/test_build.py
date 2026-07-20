"""build.py puhaste funktsioonide testid. Käivita: python3 -m unittest discover tests"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from build import YEAR_LIMIT, clean_value, clean_record, normalize_title


class TestCleanValue(unittest.TestCase):
    def test_na_muutub_tuhjaks(self):
        self.assertEqual(clean_value("NA"), "")

    def test_tuhikutega_na_muutub_tuhjaks(self):
        self.assertEqual(clean_value("  NA  "), "")

    def test_tavaline_vaartus_sailib(self):
        self.assertEqual(clean_value("Tartu"), "Tartu")

    def test_umbritsevad_tuhikud_eemaldatakse(self):
        self.assertEqual(clean_value("  Tartu  "), "Tartu")

    def test_none_muutub_tuhjaks(self):
        self.assertEqual(clean_value(None), "")

    def test_na_sona_sees_sailib(self):
        # "Nathanael" ei tohi kaduda
        self.assertEqual(clean_value("Nathanael"), "Nathanael")


class TestCleanRecord(unittest.TestCase):
    def test_eemaldab_alati_tuhjad_veerud(self):
        record = {"pealkiri": "Jutlus", "X922.a": "", "X922.d": ""}
        self.assertEqual(clean_record(record), {"pealkiri": "Jutlus"})

    def test_puhastab_na_vaartused(self):
        record = {"pealkiri": "Jutlus", "autor": "NA"}
        self.assertEqual(clean_record(record), {"pealkiri": "Jutlus", "autor": ""})


class TestNormalizeTitle(unittest.TestCase):
    def test_teisendab_vaiketaheks_ja_eemaldab_kirjavahemargid(self):
        self.assertEqual(normalize_title("Jutlus, surnute :ülestõusmisest"),
                         "jutlus surnute ülestõusmisest")

    def test_surub_tuhikud_kokku(self):
        self.assertEqual(normalize_title("Jutlus    surnute"), "jutlus surnute")

    def test_piirab_60_tahemargini(self):
        self.assertEqual(len(normalize_title("a" * 100)), 60)

    def test_talub_tuhja_vaartust(self):
        self.assertEqual(normalize_title(""), "")
        self.assertEqual(normalize_title(None), "")

    def test_sailib_saksa_beta_ss(self):
        # Saksa ß peab jääma sõna sisse, mitte lõhkuma seda kaheks
        self.assertEqual(normalize_title("Muß"), "muß")

    def test_sailib_rootsi_a_ring(self):
        # Rootsi å peab säilima
        self.assertEqual(normalize_title("År"), "år")

    def test_sailib_ladina_ligaturid_ae(self):
        # Ladina ligatuur æ peab säilima
        self.assertEqual(normalize_title("Æsculapius"), "æsculapius")

    def test_sailib_ladina_ligaturid_oe(self):
        # Ladina ligatuur œ peab säilima
        self.assertEqual(normalize_title("Œuvre"), "œuvre")


class TestConstants(unittest.TestCase):
    def test_aastapiir(self):
        self.assertEqual(YEAR_LIMIT, 1840)


from build import build_url_index, resolve_url, add_urls
from build import ester_id, build_id_index, resolve_ester_id


class TestUrlIndex(unittest.TestCase):
    def _index(self):
        rows = [
            {"title": "Jutlus surnute ülestõusmisest",
             "publication_date_cleaned": "1790",
             "access_uri": "https://digar.ee/1"},
            {"title": "Ood keisrinnale", "publication_date_cleaned": "1820",
             "access_uri": ""},
            # kaks kirjet sama võtmega, sama URL
            {"title": "Kalender", "publication_date_cleaned": "1750",
             "access_uri": "https://digar.ee/2"},
            {"title": "Kalender", "publication_date_cleaned": "1750",
             "access_uri": "https://digar.ee/2"},
            # kaks kirjet sama võtmega, ERINEVAD URL-id
            {"title": "Eleegia", "publication_date_cleaned": "1830",
             "access_uri": "https://digar.ee/3"},
            {"title": "Eleegia", "publication_date_cleaned": "1830",
             "access_uri": "https://digar.ee/4"},
        ]
        return build_url_index(rows)

    def test_uhene_vaste_annab_urli(self):
        url = resolve_url(self._index(), "Jutlus surnute ülestõusmisest", "1790")
        self.assertEqual(url, "https://digar.ee/1")

    def test_kirjavahemargid_ei_takista_vastendust(self):
        url = resolve_url(self._index(), "Jutlus, surnute :ülestõusmisest", "1790")
        self.assertEqual(url, "https://digar.ee/1")

    def test_sama_url_mitmel_vastel_lubatud(self):
        self.assertEqual(resolve_url(self._index(), "Kalender", "1750"),
                         "https://digar.ee/2")

    def test_vastuolulised_urlid_jaetakse_lisamata(self):
        # Vale link skanni juurde on halvem kui link puudu.
        self.assertEqual(resolve_url(self._index(), "Eleegia", "1830"), "")

    def test_vaste_puudumisel_tuhi(self):
        self.assertEqual(resolve_url(self._index(), "Olematu teos", "1700"), "")

    def test_vale_aasta_ei_vastendu(self):
        self.assertEqual(
            resolve_url(self._index(), "Jutlus surnute ülestõusmisest", "1791"), "")

    def test_tuhi_access_uri_ei_lahe_indeksisse(self):
        self.assertEqual(resolve_url(self._index(), "Ood keisrinnale", "1820"), "")


class TestAddUrls(unittest.TestCase):
    def test_lisab_url_valja_koigile_kirjetele(self):
        index = build_url_index([
            {"title": "Jutlus", "publication_date_cleaned": "1790",
             "access_uri": "https://digar.ee/1"},
        ])
        records = [
            {"pealkiri": "Jutlus", "aasta": "1790"},
            {"pealkiri": "Kalender", "aasta": "1750"},
        ]
        count = add_urls(records, index)
        self.assertEqual(count, 1)
        self.assertEqual(records[0]["url"], "https://digar.ee/1")
        # Väli on olemas ka siis, kui väärtust pole — nii on JSON ühtlane
        self.assertEqual(records[1]["url"], "")


class TestEsterId(unittest.TestCase):
    def test_eemaldab_kontrollnumbri(self):
        # ESTERi kirjenumber on ilma viimase märgita:
        # b16114565 -> https://www.ester.ee/record=b1611456*est
        self.assertEqual(ester_id("b16114565"), "b1611456")

    def test_eemaldab_x_kontrollnumbri(self):
        self.assertEqual(ester_id("b1727833x"), "b1727833")

    def test_tuhi_vaartus(self):
        self.assertEqual(ester_id(""), "")
        self.assertEqual(ester_id(None), "")

    def test_lykkab_tagasi_ootamatu_kuju(self):
        # Ainult b + numbrid + valikuline kontrollmärk on ESTERi kuju.
        self.assertEqual(ester_id("javascript:alert(1)"), "")
        self.assertEqual(ester_id("a12345678"), "")
        self.assertEqual(ester_id("b12"), "")


class TestBuildIdIndex(unittest.TestCase):
    def _rows(self):
        return [
            {"title": "Jutlus", "publication_date_cleaned": "1790", "id": "b16114565"},
            {"title": "Eleegia", "publication_date_cleaned": "1830", "id": "b11111111"},
            {"title": "Eleegia", "publication_date_cleaned": "1830", "id": "b22222222"},
        ]

    def test_uhene_vaste_annab_ester_id(self):
        index = build_id_index(self._rows())
        self.assertEqual(resolve_ester_id(index, "Jutlus", "1790"), "b1611456")

    def test_mitmene_vaste_jaab_tuhjaks(self):
        # Kaks eri ESTERi kirjet - ei saa teada, kumb on oige.
        index = build_id_index(self._rows())
        self.assertEqual(resolve_ester_id(index, "Eleegia", "1830"), "")

    def test_vaste_puudumisel_tuhi(self):
        index = build_id_index(self._rows())
        self.assertEqual(resolve_ester_id(index, "Olematu", "1700"), "")


if __name__ == "__main__":
    unittest.main()
