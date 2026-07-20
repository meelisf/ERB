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
        # German ß should be preserved as one word, not split by space
        self.assertEqual(normalize_title("Muß"), "muß")

    def test_sailib_rootsi_a_ring(self):
        # Swedish å should be preserved
        self.assertEqual(normalize_title("År"), "år")

    def test_sailib_ladina_ligaturid_ae(self):
        # Latin æ ligature should be preserved
        self.assertEqual(normalize_title("Æsculapius"), "æsculapius")

    def test_sailib_ladina_ligaturid_oe(self):
        # Latin œ ligature should be preserved
        self.assertEqual(normalize_title("Œuvre"), "œuvre")


class TestConstants(unittest.TestCase):
    def test_aastapiir(self):
        self.assertEqual(YEAR_LIMIT, 1840)


if __name__ == "__main__":
    unittest.main()
