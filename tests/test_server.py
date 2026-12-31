#!/usr/bin/env python3
"""Checks the private server: who may talk to it, what it accepts, and that entries survive trouble."""
import http.client, json, os, pathlib, subprocess, sys, tempfile, unittest
ROOT = pathlib.Path(__file__).resolve().parent.parent
PORT = 48050
SQ = {"block": "star", "turn": 0, "fabrics": ["cream", "sage", "fern"], "prints": ["plain", "dots", "plain"], "scale": 1, "season": "winter"}      # what version 1 used to send
DAY = {"feeling": "good", "filled": ["work"], "note": "hello", "milestone": None, "weather": {"kind": "clear", "temp": "cold", "source": "hand"}, "square": SQ}

class T(unittest.TestCase):
    def setUp(self):
        self.dir = pathlib.Path(tempfile.mkdtemp(prefix="yq-srv-")); self.clock = self.dir / "clock"; self.clock.write_text("2027-01-05"); self.start()
    def start(self):
        env = {**os.environ, "YEAR_QUILT_DATA": str(self.dir), "YEAR_QUILT_PORT": str(PORT), "YEAR_QUILT_TEST_CLOCK": str(self.clock), "YEAR_QUILT_TEST_WEATHER": "off"}
        self.p = subprocess.Popen([sys.executable, ROOT / "server.py"], env=env, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL); self.p.stdout.readline()
    def tearDown(self):
        self.p.kill(); self.p.wait(); self.p.stdout.close()
    def ask(self, method, path, body=None, host=None, **headers):
        c = http.client.HTTPConnection("127.0.0.1", PORT, timeout=5); h = {"Host": host or f"127.0.0.1:{PORT}"}
        if method == "POST": h |= {"Content-Type": "application/json", "X-Year-Quilt": "1"}
        h |= {k.replace("_", "-"): v for k, v in headers.items()}
        c.request(method, path, None if body is None else json.dumps(body), h); r = c.getresponse(); data = r.read(); c.close(); return r.status, data
    def saved(self): return json.loads((self.dir / "year-quilt.json").read_text())
    def test_other_websites_are_refused(self):
        for kw in ({"Origin": "https://evil.example"}, {"Origin": "null"}, {"Sec_Fetch_Site": "cross-site"}, {"Sec_Fetch_Site": "same-site"}, {"X_Year_Quilt": "0"}, {"Content_Type": "text/plain"}, {"host": "evil.example"}):
            self.assertEqual(self.ask("POST", "/api/day/2027-01-05", DAY, **kw)[0], 403, kw)
        self.assertEqual(self.ask("GET", "/api/state", host="evil.example:80")[0], 403)
        self.assertEqual(self.ask("GET", "/api/export", Sec_Fetch_Site="cross-site")[0], 403)
        self.assertEqual(self.saved()["days"], {}); self.assertEqual(self.ask("POST", "/api/day/2027-01-05", DAY, Origin=f"http://127.0.0.1:{PORT}")[0], 200)
    def test_only_this_computer(self):
        out = subprocess.run(["ss", "-ltnH", f"sport = :{PORT}"], capture_output=True, text=True).stdout
        self.assertIn(f"127.0.0.1:{PORT}", out); self.assertNotIn(f"0.0.0.0:{PORT}", out)
    def test_nonsense_is_refused(self):
        for date, change in (("2027-01-06", {}), ("2027-02-30", {}), ("2027-01-05", {"feeling": "x"}), ("2027-01-05", {"filled": ["x"]}), ("2027-01-05", {"feeling": []}), ("2027-01-05", {"mark": "party"}), ("2027-01-05", {"mark": []}),
                             ("2027-01-05", {"weather": {"kind": {}}}), ("2027-01-05", {"note": 4}), ("2027-01-05", {"milestone": {"kind": "party"}})):
            s, b = self.ask("POST", f"/api/day/{date}", {**DAY, **change}); self.assertEqual(s, 400, (date, change, b)); self.assertIn("error", json.loads(b))
        self.assertEqual(self.ask("POST", "/api/day/2027-01-05", [1])[0], 400); self.assertEqual(self.ask("POST", "/api/day/2027-01-05", {"note": "x" * 70000})[0], 400)
        for p in ("/../server.py", "/%2e%2e/server.py", "/..%2fserver.py", "//etc/passwd"): self.assertEqual(self.ask("GET", p)[0], 404)
        self.assertEqual(self.saved()["days"], {})
    def test_backups_and_recovery(self):
        self.ask("POST", "/api/day/2027-01-04", DAY); self.clock.write_text("2027-01-06"); self.ask("POST", "/api/day/2027-01-06", DAY)
        names = sorted(p.name for p in (self.dir / "backups").iterdir()); self.assertEqual(names, ["year-quilt-2027-01-05-morning.json", "year-quilt-2027-01-05.json", "year-quilt-2027-01-06-morning.json", "year-quilt-2027-01-06.json"])
        f = self.dir / "year-quilt.json"; self.assertEqual(f.stat().st_mode & 0o777, 0o600); f.write_text('{"days": {"2027'); self.p.kill(); self.p.wait(); self.p.stdout.close(); self.start()
        s = json.loads(self.ask("GET", "/api/state")[1]); self.assertEqual(sorted(s["days"]), ["2027-01-04", "2027-01-06"]); self.assertEqual(len(list(self.dir.glob("year-quilt-unreadable-*"))), 1)
        self.assertEqual(list(self.dir.glob(".saving-*")), [])
    def test_export_and_words(self):
        self.ask("POST", "/api/day/2027-01-05", {**DAY, "note": "caf\u00e9 <script>\n  two   lines"}); s, b = self.ask("GET", "/api/export"); self.assertEqual(json.loads(b)["days"]["2027-01-05"]["note"], "caf\u00e9 <script> two lines")
    def test_sobriety_never_resets(self):
        self.ask("POST", "/api/day/2027-01-02", {**DAY, "milestone": {"kind": "sobriety", "label": ""}}); self.ask("POST", "/api/day/2027-01-04", {**DAY, "mend": True}); self.ask("POST", "/api/day/2027-01-05", {**DAY, "milestone": {"kind": "sobriety", "label": "again"}})
        self.assertEqual(self.saved()["sobriety"]["start"], "2027-01-02")
    def test_old_entries_and_palette(self):
        old = {"date": "2027-01-03", **DAY, "mend": False, "sewn": "2027-01-03T20:00:00-06:00", "changed": "2027-01-03T20:00:00-06:00"}; f = self.dir / "year-quilt.json"; d = self.saved(); d["days"]["2027-01-03"] = old; f.write_text(json.dumps(d)); before = f.read_bytes()
        self.assertEqual(json.loads(self.ask("GET", "/api/state")[1])["days"]["2027-01-03"], old); self.assertEqual(f.read_bytes(), before)
        self.assertEqual(self.ask("POST", "/api/settings", {"palette": "neon"})[0], 400); self.assertEqual(self.ask("POST", "/api/settings", {"palette": "dusk"})[0], 200); self.assertEqual(self.saved()["settings"]["palette"], "dusk"); self.assertEqual(self.saved()["days"]["2027-01-03"], old)
        self.assertEqual(self.ask("POST", "/api/day/2027-01-05", {**DAY, "mark": "hard"})[0], 200); self.assertEqual(self.saved()["days"]["2027-01-05"]["mark"], "hard"); self.assertNotIn("square", self.saved()["days"]["2027-01-05"])
    def test_readings_stay_apart_from_days(self):
        self.ask("POST", "/api/day/2027-01-04", DAY); f = self.dir / "year-quilt.json"; before = self.saved(); self.assertNotIn("readings", before); raw = f.read_bytes(); self.ask("GET", "/api/state"); self.assertEqual(f.read_bytes(), raw)
        self.assertEqual(self.ask("POST", "/api/settings", {"readings": True})[0], 200); self.assertIs(self.saved()["settings"]["readings"], True)
        self.assertEqual(self.ask("POST", "/api/reading/2027-01-05", {"ref": "Psalm 23:1-3", "note": "  my   words "})[0], 200); self.ask("POST", "/api/reading/2027-01-05", {"read": True}); r = self.saved()["readings"]["2027-01-05"]
        self.assertEqual((r["note"], r["read"], r["ref"]), ("my words", True, "Psalm 23:1-3")); self.assertEqual(self.saved()["days"], before["days"]); self.assertEqual(json.loads(self.ask("GET", "/api/export")[1])["readings"]["2027-01-05"]["note"], "my words")
        for date, b in (("2027-01-06", {"note": "x"}), ("2027-02-30", {"note": "x"}), ("2027-01-05", [1]), ("2027-01-05", {"note": 4})): self.assertEqual(self.ask("POST", f"/api/reading/{date}", b)[0], 400, (date, b))
        self.ask("POST", "/api/reading/2027-01-05", {"read": False, "note": ""}); self.assertEqual(self.saved()["readings"], {})
    def test_offline_weather(self):
        self.ask("POST", "/api/settings", {"place": {"name": "T", "lat": 12.3456, "lon": 65.4321}}); self.assertEqual(self.saved()["settings"]["place"], {"name": "T", "lat": 12.3, "lon": 65.4})
        self.assertEqual(json.loads(self.ask("GET", "/api/weather?date=2027-01-05")[1]), {"ok": False})
if __name__ == "__main__": unittest.main()
