#!/usr/bin/env python3
"""Builds web/places.json: towns to pick from without asking any website. Coordinates are rounded to 0.1 degree."""
import json, pathlib, re
US = """Birmingham AL 33.5 -86.8;Huntsville AL 34.7 -86.6;Mobile AL 30.7 -88.0;Montgomery AL 32.4 -86.3;Anchorage AK 61.2 -149.9;Fairbanks AK 64.8 -147.7;Juneau AK 58.3 -134.4
Phoenix AZ 33.4 -112.1;Tucson AZ 32.2 -110.9;Flagstaff AZ 35.2 -111.7;Little Rock AR 34.7 -92.3;Fayetteville AR 36.1 -94.2;Los Angeles CA 34.1 -118.2;San Diego CA 32.7 -117.2;San Francisco CA 37.8 -122.4;Sacramento CA 38.6 -121.5;Fresno CA 36.7 -119.8;San Jose CA 37.3 -121.9
Denver CO 39.7 -105.0;Colorado Springs CO 38.8 -104.8;Grand Junction CO 39.1 -108.6;Hartford CT 41.8 -72.7;Wilmington DE 39.7 -75.5;Washington DC 38.9 -77.0;Miami FL 25.8 -80.2;Orlando FL 28.5 -81.4;Tampa FL 27.9 -82.5;Jacksonville FL 30.3 -81.7;Tallahassee FL 30.4 -84.3;Pensacola FL 30.4 -87.2
Atlanta GA 33.7 -84.4;Savannah GA 32.1 -81.1;Augusta GA 33.5 -82.0;Honolulu HI 21.3 -157.9;Hilo HI 19.7 -155.1;Boise ID 43.6 -116.2;Idaho Falls ID 43.5 -112.0;Chicago IL 41.9 -87.6;Springfield IL 39.8 -89.6;Peoria IL 40.7 -89.6;Indianapolis IN 39.8 -86.2;Fort Wayne IN 41.1 -85.1;Evansville IN 38.0 -87.6
Des Moines IA 41.6 -93.6;Cedar Rapids IA 42.0 -91.7;Sioux City IA 42.5 -96.4;Wichita KS 37.7 -97.3;Topeka KS 39.0 -95.7;Kansas City KS 39.1 -94.6;Overland Park KS 39.0 -94.7;Lawrence KS 39.0 -95.2;Manhattan KS 39.2 -96.6;Salina KS 38.8 -97.6;Hutchinson KS 38.1 -97.9;Dodge City KS 37.8 -100.0;Garden City KS 38.0 -100.9;Hays KS 38.9 -99.3;Emporia KS 38.4 -96.2;Newton KS 38.0 -97.3;Pittsburg KS 37.4 -94.7
Louisville KY 38.3 -85.8;Lexington KY 38.0 -84.5;New Orleans LA 30.0 -90.1;Baton Rouge LA 30.5 -91.2;Shreveport LA 32.5 -93.8;Portland ME 43.7 -70.3;Bangor ME 44.8 -68.8;Baltimore MD 39.3 -76.6;Boston MA 42.4 -71.1;Worcester MA 42.3 -71.8;Detroit MI 42.3 -83.0;Grand Rapids MI 43.0 -85.7;Marquette MI 46.5 -87.4
Minneapolis MN 45.0 -93.3;Duluth MN 46.8 -92.1;Rochester MN 44.0 -92.5;Jackson MS 32.3 -90.2;Biloxi MS 30.4 -88.9;St. Louis MO 38.6 -90.2;Springfield MO 37.2 -93.3;Columbia MO 39.0 -92.3;Joplin MO 37.1 -94.5;Billings MT 45.8 -108.5;Missoula MT 46.9 -114.0;Omaha NE 41.3 -95.9;Lincoln NE 40.8 -96.7;North Platte NE 41.1 -100.8
Las Vegas NV 36.2 -115.1;Reno NV 39.5 -119.8;Manchester NH 43.0 -71.5;Newark NJ 40.7 -74.2;Atlantic City NJ 39.4 -74.4;Albuquerque NM 35.1 -106.7;Santa Fe NM 35.7 -105.9;New York NY 40.7 -74.0;Buffalo NY 42.9 -78.9;Albany NY 42.7 -73.8;Syracuse NY 43.0 -76.1
Charlotte NC 35.2 -80.8;Raleigh NC 35.8 -78.6;Asheville NC 35.6 -82.6;Fargo ND 46.9 -96.8;Bismarck ND 46.8 -100.8;Columbus OH 40.0 -83.0;Cleveland OH 41.5 -81.7;Cincinnati OH 39.1 -84.5;Oklahoma City OK 35.5 -97.5;Tulsa OK 36.2 -96.0;Enid OK 36.4 -97.9;Ponca City OK 36.7 -97.1;Portland OR 45.5 -122.7;Bend OR 44.1 -121.3;Medford OR 42.3 -122.9
Philadelphia PA 40.0 -75.2;Pittsburgh PA 40.4 -80.0;Harrisburg PA 40.3 -76.9;Providence RI 41.8 -71.4;Charleston SC 32.8 -79.9;Columbia SC 34.0 -81.0;Sioux Falls SD 43.5 -96.7;Rapid City SD 44.1 -103.2;Nashville TN 36.2 -86.8;Memphis TN 35.1 -90.0;Knoxville TN 36.0 -83.9
Houston TX 29.8 -95.4;Dallas TX 32.8 -96.8;Fort Worth TX 32.8 -97.3;Austin TX 30.3 -97.7;San Antonio TX 29.4 -98.5;El Paso TX 31.8 -106.5;Amarillo TX 35.2 -101.8;Lubbock TX 33.6 -101.9;Corpus Christi TX 27.8 -97.4;Salt Lake City UT 40.8 -111.9;St. George UT 37.1 -113.6;Burlington VT 44.5 -73.2
Richmond VA 37.5 -77.4;Norfolk VA 36.8 -76.3;Roanoke VA 37.3 -79.9;Seattle WA 47.6 -122.3;Spokane WA 47.7 -117.4;Charleston WV 38.3 -81.6;Milwaukee WI 43.0 -87.9;Madison WI 43.1 -89.4;Green Bay WI 44.5 -88.0;Cheyenne WY 41.1 -104.8;Casper WY 42.9 -106.3"""
out = {}
for e in re.split(r"[;\n]", US):
    m = re.fullmatch(r"(.+) ([A-Z]{2}) (\S+) (\S+)", e.strip())
    out[f"{m[1]}, {m[2]}"] = [float(m[3]), float(m[4])]
zi = pathlib.Path("/usr/share/zoneinfo")
names = dict(l.split("\t") for l in (zi / "iso3166.tab").read_text().splitlines() if l and l[0] != "#")
def lat_lon(s):
    a, b = re.fullmatch(r"([+-]\d+)([+-]\d+)", s).groups()
    f = lambda v, d: (1 if v[0] == "+" else -1) * (int(v[1:1+d]) + int(v[1+d:3+d]) / 60)
    return [round(f(a, 2), 1), round(f(b, 3), 1)]
for l in (zi / "zone.tab").read_text().splitlines():
    if not l or l[0] == "#": continue
    cc, pos, tz = l.split("\t")[:3]
    if cc == "US": continue
    out[f"{tz.split('/')[-1].replace('_', ' ')}, {names[cc]}"] = lat_lon(pos)
p = pathlib.Path(__file__).resolve().parent.parent / "web/places.json"
p.write_text(json.dumps(dict(sorted(out.items())), ensure_ascii=False, separators=(",", ":")))
print(len(out), "places")
