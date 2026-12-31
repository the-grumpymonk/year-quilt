#!/usr/bin/env python3
"""Year Quilt: a tiny server for this computer only.

Serves the app and keeps the entries in one plain file:
    ~/.local/share/year-quilt/year-quilt.json   (backups/ sits next to it)
Nothing leaves the computer except a weather request holding rounded coordinates and a date.
"""
import datetime as dt
import hashlib
import http.server
import json
import math
import os
import pathlib
import re
import sys
import tempfile
import threading
import time
import urllib.parse
import urllib.request

HERE = pathlib.Path(__file__).resolve().parent
WEB = HERE / "web"
DATA = pathlib.Path(os.environ.get("YEAR_QUILT_DATA") or
                    pathlib.Path(os.environ.get("XDG_DATA_HOME") or pathlib.Path.home() / ".local/share") / "year-quilt")
PORT = int(os.environ.get("YEAR_QUILT_PORT") or 47836)
# Tests only: a file holding the pretend date, and a switch that acts like the internet is down.
TEST_CLOCK = os.environ.get("YEAR_QUILT_TEST_CLOCK")
TEST_WEATHER = os.environ.get("YEAR_QUILT_TEST_WEATHER")   # "off", or a base web address of a pretend service
FILE = DATA / "year-quilt.json"
BACKUPS = DATA / "backups"
LOCK = threading.RLock()
DATE = re.compile(r"\d{4}-\d{2}-\d{2}")
TYPES = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
         ".json": "application/json", ".png": "image/png", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml"}

FEELINGS = {"joyful", "good", "calm", "ordinary", "tired", "worried", "sad", "frustrated"}
FILLED = {"work", "family", "friends", "rest", "outdoors", "making", "chores", "travel", "learning", "health"}
KINDS = {"clear", "partly", "cloudy", "fog", "rain", "storm", "snow", "wind"}
TEMPS = {"freezing", "cold", "mild", "warm", "hot"}
MARKS = {"remember", "hard"}
MILESTONES = {"birthday", "newjob", "moving", "loss", "sobriety", "custom"}


def version():
    h = hashlib.sha256()
    for p in [HERE / "server.py", *sorted(WEB.rglob("*"))]:
        if p.is_file():
            h.update(p.read_bytes())
    return h.hexdigest()[:12]


VERSION = version()


class Bad(Exception):
    """Something in the request does not make sense. The text is shown to the person using the app."""


def today():
    if TEST_CLOCK:
        return pathlib.Path(TEST_CLOCK).read_text().strip()
    return dt.date.today().isoformat()


def real_date(text):
    if not isinstance(text, str) or not DATE.fullmatch(text):
        raise Bad("That date doesn't look right.")
    try:
        return dt.date.fromisoformat(text)
    except ValueError:
        raise Bad("That date doesn't look right.") from None


# ---------------------------------------------------------------- keeping the entries

NOTICE = None      # a plain-words message if the file had to be recovered


def fresh():
    return {"version": 1, "began": today(), "settings": {"place": first_place(), "milestones": True},
            "sobriety": None, "days": {}}


def first_place():
    """Start from the place Desktop Weather already uses, if it is set up on this computer."""
    if os.environ.get("YEAR_QUILT_DATA"):
        return None          # a temporary quilt never reads the real settings
    try:
        c = json.loads((pathlib.Path.home() / ".config/desktop-weather/config.json").read_text())
        return clean_place({"name": c["location_name"], "lat": c["latitude"], "lon": c["longitude"]})
    except (OSError, ValueError, KeyError, TypeError, Bad):
        return None


def looks_right(d):
    return isinstance(d, dict) and isinstance(d.get("days"), dict) and isinstance(d.get("settings"), dict) and "began" in d


def load():
    global NOTICE
    try:
        d = json.loads(FILE.read_text("utf-8"))
        if looks_right(d):
            return d
        raise ValueError("unexpected contents")
    except FileNotFoundError:
        if not BACKUPS.is_dir() or not any(BACKUPS.glob("*.json")):
            return fresh()
    except ValueError:
        # Never write over a file we could not read: put a copy aside first.
        aside = DATA / f"year-quilt-unreadable-{time.strftime('%Y%m%d-%H%M%S')}.json"
        aside.write_bytes(FILE.read_bytes())
        os.chmod(aside, 0o600)
    for b in sorted(BACKUPS.glob("*.json"), key=lambda p: p.stat().st_mtime, reverse=True):
        try:
            d = json.loads(b.read_text("utf-8"))
        except (OSError, ValueError):
            continue
        if looks_right(d):
            NOTICE = "Your quilt file could not be read, so it was brought back from the newest backup. Please check your last square."
            write(FILE, d)
            return d
    NOTICE = "Your quilt file could not be read and no backup was found. A copy of it was kept safe."
    return fresh()


def write(path, d):
    """Write beside the file, then swap it in, so a power cut can never leave half a file."""
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    fd, tmp = tempfile.mkstemp(dir=path.parent, prefix=".saving-")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(d, f, ensure_ascii=False, indent=1)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp, path)
    except BaseException:
        os.unlink(tmp)
        raise


def save(d):
    before = BACKUPS / f"year-quilt-{today()}-morning.json"
    if FILE.exists() and not before.exists():       # how things stood before today's first change
        write(before, json.loads(FILE.read_text("utf-8")))
    write(FILE, d)
    write(BACKUPS / f"year-quilt-{today()}.json", d)


# ---------------------------------------------------------------- checking what comes in

def text(v, most):
    if v is None:
        return ""
    if not isinstance(v, str):
        raise Bad("Some of the words could not be read.")
    return " ".join(v.split())[:most]


def one_of(v, allowed, what):
    if not isinstance(v, str) or v not in allowed:
        raise Bad(f"Please choose {what}.")
    return v


def number(v, low, high):
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) or not low <= v <= high:
        raise Bad("A number is out of range.")
    return v


def palette_names():
    src = (WEB / "js/square.js").read_text("utf-8")
    return set(re.findall(r"^  (\w+): pal\(", src, re.M))


PALETTES = palette_names()


def clean_weather(w):
    if w is None:
        return None
    if not isinstance(w, dict):
        raise Bad("The weather could not be read.")
    out = {"kind": one_of(w.get("kind"), KINDS, "the weather"), "temp": one_of(w.get("temp"), TEMPS, "how warm it was"),
           "source": one_of(w.get("source"), {"live", "history", "hand"}, "the weather")}
    for k in ("high", "low"):
        if w.get(k) is not None:
            out[k] = round(number(w[k], -150, 150))
    return out


def clean_day(date, e, old):
    if not isinstance(e, dict):
        raise Bad("That could not be read.")
    if real_date(date) > real_date(today()):
        raise Bad("That day hasn't come yet.")
    filled = e.get("filled") or []
    if not isinstance(filled, list) or not all(isinstance(x, str) and x in FILLED for x in filled):
        raise Bad("What filled the day could not be read.")
    out = {"date": date, "feeling": one_of(e.get("feeling"), FEELINGS, "how the day felt"),
           "filled": sorted(set(filled))[:3], "note": text(e.get("note"), 400), "milestone": None,
           "weather": clean_weather(e.get("weather")), "mend": e.get("mend") is True}
    if e.get("mark") is not None:
        out["mark"] = one_of(e["mark"], MARKS, "how to mark the day")
    if e.get("held") is True and not out["mend"]:
        out["held"] = True
    m = e.get("milestone")
    if m is not None:
        if not isinstance(m, dict):
            raise Bad("The milestone could not be read.")
        out["milestone"] = {"kind": one_of(m.get("kind"), MILESTONES, "a milestone"), "label": text(m.get("label"), 80)}
    now = dt.datetime.now().astimezone().isoformat(timespec="seconds")
    out["sewn"] = (old or {}).get("sewn", now)
    out["changed"] = now
    return out


def clean_reading(date, r, old):
    """What was written about a daily reading. Kept apart from the days, so it can never change a square."""
    if not isinstance(r, dict):
        raise Bad("That could not be read.")
    if real_date(date) > real_date(today()):
        raise Bad("That day hasn't come yet.")
    r = {**(old or {}), **r}
    out = {"ref": text(r.get("ref"), 40), "note": text(r.get("note"), 600)}
    if r.get("read") is True:
        out["read"] = True
    out["changed"] = dt.datetime.now().astimezone().isoformat(timespec="seconds")
    return out


def clean_place(p):
    if p is None:
        return None
    if not isinstance(p, dict):
        raise Bad("That place could not be read.")
    return {"name": text(p.get("name"), 60) or "My place",
            "lat": round(number(p.get("lat"), -90, 90), 1), "lon": round(number(p.get("lon"), -180, 180), 1)}


# ---------------------------------------------------------------- weather (open-meteo.com, no account)

WX = {}


def ask(host, path, query):
    if TEST_WEATHER == "off":
        raise OSError("offline test")
    base = TEST_WEATHER or f"https://{host}"
    # Plain on purpose: the request says nothing about who is asking or from which app.
    req = urllib.request.Request(f"{base}{path}?{urllib.parse.urlencode(query, safe=',/')}", headers={"User-Agent": "weather-client/1.0"})
    with urllib.request.urlopen(req, timeout=8) as r:
        return json.loads(r.read(500_000))


def weather(date, place):
    day, now = real_date(date), real_date(today())
    if day > now:
        raise Bad("That day hasn't come yet.")
    key = (date, place["lat"], place["lon"])
    kept = WX.get(key)
    if kept and time.monotonic() - kept[0] < (600 if day == now else 86400):
        return kept[1]
    q = {"latitude": place["lat"], "longitude": place["lon"], "start_date": date, "end_date": date,
         "daily": "weather_code,temperature_2m_max,temperature_2m_min,wind_speed_10m_max",
         "temperature_unit": "fahrenheit", "wind_speed_unit": "mph", "timezone": "auto"}
    recent = ("api.open-meteo.com", "/v1/forecast")
    past = ("archive-api.open-meteo.com", "/v1/archive")
    order = [recent, past] if (now - day).days < 85 else [past]
    if day == now:
        q["current"] = "temperature_2m,weather_code,wind_speed_10m,is_day"
        order = [recent]
    last = None
    for host, path in order:
        try:
            r = ask(host, path, q)
            d = {k: v[0] for k, v in r["daily"].items()}
            out = {"ok": True, "code": int(d["weather_code"]), "high": round(d["temperature_2m_max"]),
                   "low": round(d["temperature_2m_min"]), "wind": round(d["wind_speed_10m_max"] or 0),
                   "source": "live" if day == now else "history"}
            c = r.get("current")
            if c and day == now:
                out["now"] = {"temp": round(c["temperature_2m"]), "code": int(c["weather_code"]),
                              "wind": round(c["wind_speed_10m"]), "day": bool(c["is_day"])}
            WX[key] = (time.monotonic(), out)
            return out
        except (OSError, ValueError, KeyError, TypeError, IndexError, AttributeError) as e:
            last = e
    print("weather not available:", type(last).__name__, file=sys.stderr, flush=True)
    return {"ok": False}


# ---------------------------------------------------------------- the web side

class Handler(http.server.BaseHTTPRequestHandler):
    server_version = "YearQuilt"
    sys_version = ""
    protocol_version = "HTTP/1.1"
    timeout = 30

    def log_message(self, *a):
        pass

    def reply(self, code, body, kind="application/json", extra=()):
        data = body if isinstance(body, bytes) else json.dumps(body, ensure_ascii=False).encode()
        self.send_response(code)
        for k, v in (("Content-Type", kind), ("Content-Length", str(len(data))), ("Cache-Control", "no-store"),
                     ("X-Content-Type-Options", "nosniff"), ("Referrer-Policy", "no-referrer"),
                     ("Cross-Origin-Resource-Policy", "same-origin"), ("Cross-Origin-Opener-Policy", "same-origin"),
                     ("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; manifest-src 'self'; "
                      "connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"), *extra):
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def allowed(self, writing):
        """Only this app's own page may talk to the server, never another website open in the browser."""
        port = self.server.server_address[1]
        hosts = {f"127.0.0.1:{port}", f"localhost:{port}"}
        if self.headers.get("Host") not in hosts:
            return False
        origin = self.headers.get("Origin")
        if origin is not None and origin not in {"http://" + h for h in hosts}:
            return False
        site = self.headers.get("Sec-Fetch-Site")
        if site not in (None, "same-origin", "none"):
            return False
        if writing:
            return self.headers.get("X-Year-Quilt") == "1" and (self.headers.get("Content-Type") or "").split(";")[0] == "application/json"
        return True

    def handle_api(self, writing, work):
        if not self.allowed(writing):
            self.close_connection = True
            return self.reply(403, {"error": "Not allowed from here."})
        try:
            work()
        except Bad as e:
            self.reply(400, {"error": str(e)})
        except OSError as e:
            print("could not save:", e, file=sys.stderr, flush=True)
            self.reply(500, {"error": "The computer couldn't save that. The disk may be full."})

    def body(self):
        try:
            n = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            n = -1
        if not 0 <= n <= 65536:
            self.close_connection = True
            raise Bad("That is too much to save at once.")
        try:
            return json.loads(self.rfile.read(n) or b"null")
        except ValueError:
            raise Bad("That could not be read.") from None

    def do_GET(self):
        url = urllib.parse.urlsplit(self.path)
        self.handle_api(False, lambda: self.get(url))

    do_HEAD = do_GET

    def get(self, url):
        global NOTICE
        path = url.path
        if path == "/api/ping":
            return self.reply(200, {"app": "year-quilt", "version": VERSION, "pid": os.getpid()})
        if path == "/api/today":
            return self.reply(200, {"today": today()})
        if path == "/api/state":
            with LOCK:
                d = load()
                note, NOTICE = NOTICE, None
            return self.reply(200, {**d, "today": today(), "notice": note, "file": str(FILE).replace(str(pathlib.Path.home()), "~", 1)})
        if path == "/api/weather":
            date = (urllib.parse.parse_qs(url.query).get("date") or [""])[0]
            with LOCK:
                place = load()["settings"].get("place")
            return self.reply(200, weather(date, place) if place else {"ok": False, "noplace": True})
        if path == "/api/export":
            with LOCK:
                d = load()
            return self.reply(200, json.dumps(d, ensure_ascii=False, indent=1).encode(), extra=[
                ("Content-Disposition", f'attachment; filename="my-year-quilt-{today()}.json"')])
        f = (WEB / urllib.parse.unquote(path).lstrip("/")).resolve() if path != "/" else WEB / "index.html"
        if WEB in f.parents and f.is_file() and f.suffix in TYPES:
            return self.reply(200, f.read_bytes(), TYPES[f.suffix])
        self.reply(404, {"error": "Nothing here."})

    def do_POST(self):
        self.handle_api(True, self.change)

    def change(self):
        path, b = urllib.parse.urlsplit(self.path).path, self.body()
        with LOCK:
            d = load()
            if m := re.fullmatch(r"/api/day/(\d{4}-\d{2}-\d{2})", path):
                date = m[1]
                e = d["days"][date] = clean_day(date, b, d["days"].get(date))
                if e["milestone"] and e["milestone"]["kind"] == "sobriety" and not d["sobriety"]:
                    d["sobriety"] = {"start": date, "show": True}
                save(d)
                return self.reply(200, {"day": e, "sobriety": d["sobriety"]})
            if m := re.fullmatch(r"/api/unpick/(\d{4}-\d{2}-\d{2})", path):
                if d["days"].pop(m[1], None):
                    save(d)
                return self.reply(200, {"ok": True})
            if m := re.fullmatch(r"/api/reading/(\d{4}-\d{2}-\d{2})", path):
                kept = d.setdefault("readings", {})
                r = clean_reading(m[1], b, kept.get(m[1]))
                if r["note"] or r.get("read"):
                    kept[m[1]] = r
                else:
                    kept.pop(m[1], None)
                save(d)
                return self.reply(200, {"reading": kept.get(m[1])})
            if path == "/api/settings":
                if not isinstance(b, dict):
                    raise Bad("That could not be read.")
                if "place" in b:
                    d["settings"]["place"] = clean_place(b["place"])
                if "milestones" in b:
                    d["settings"]["milestones"] = b["milestones"] is True
                if "readings" in b:
                    d["settings"]["readings"] = b["readings"] is True
                if "palette" in b:
                    d["settings"]["palette"] = one_of(b["palette"], PALETTES, "a palette")
                if "sobriety" in b:
                    s = b["sobriety"]
                    if s is not None:
                        if not isinstance(s, dict) or real_date(s.get("start")) > real_date(today()):
                            raise Bad("Please pick a start date that is today or earlier.")
                        s = {"start": s["start"], "show": s.get("show") is not False}
                    d["sobriety"] = s
                save(d)
                return self.reply(200, {"settings": d["settings"], "sobriety": d["sobriety"]})
        self.reply(404, {"error": "Nothing here."})


def main():
    os.umask(0o077)
    DATA.mkdir(parents=True, exist_ok=True)
    with LOCK:
        d = load()
        if not FILE.exists():
            write(FILE, d)
    try:
        srv = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    except OSError:
        sys.exit(f"port {PORT} is already in use")
    print(f"Year Quilt on http://127.0.0.1:{PORT}", flush=True)
    srv.serve_forever()


if __name__ == "__main__":
    print(VERSION) if "--version" in sys.argv else main()
