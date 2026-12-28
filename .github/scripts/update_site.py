#!/usr/bin/env python3
"""Keep the versions and figures on the site up to date.

Run by .github/workflows/update-figures.yml. It looks for new releases and, when there is one, recounts
all projects from their public repositories and rewrites the numbers in index.html, js/site.js and
data/stats.json. The descriptions are written by hand and are never touched.

Usage:  python3 .github/scripts/update_site.py [--force] [--cache DIR]
Needs:  Python 3.11+ and git. GITHUB_TOKEN avoids the limit for anonymous requests.
"""
import argparse
import json
import os
import re
import subprocess
import tempfile
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

SITE = Path(__file__).resolve().parents[2]
OWNER = "itsLilR"
READ_AS = os.environ.get("STATS_OWNER", OWNER)
LOCAL_TZ = timezone(timedelta(hours=8))
EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904"
OWN = {"lilrajoo", "itsLilR", "Rahul", "Claude"}  # in a fork, commits by anyone else came from upstream

# base:    last upstream commit when the fork began. None = not a fork.
# exclude: paths written by someone else.
# store:   branch where versions are published when there are no GitHub releases.
# html:    pages whose <script> is counted as code.
# partial: work began before the first commit on GitHub, so it is left out of time saved.
PROJECTS = [
    {"id": "kansho", "name": "Kanshō", "repo": "kansho", "branch": "kansho",
     "base": "aa06a888a732f1c0c76577bda7b373771a012298",
     "exclude": ["kansho/adblock/src/main/assets/extensions/ublock", "docs/upstream"]},
    {"id": "routines", "name": "Routines", "repo": "routines", "branch": "main", "base": None, "exclude": []},
    {"id": "tracker-recs", "name": "Tracker Recs", "repo": "tracker-recs", "branch": "main", "base": None,
     "exclude": ["stub", "anime-stub"], "store": "repo"},
    {"id": "underfall", "name": "Underfall", "repo": "underfall", "branch": "main", "owner": OWNER,
     "base": None, "exclude": [], "html": ["concept/drill.html"], "partial": True},
]

# Time saved is an estimate. LINES_PER_DAY is an assumption, twice the fastest pace Steve McConnell gives
# for small projects (20 to 125 finished lines a day).
LINES_PER_DAY = 250
HOURS_PER_DAY = 8
MAX_GAP = 2  # hours: commits closer than this are one sitting; each sitting also gets this much extra

CODE = re.compile(r"\.(kt|java|js|mjs|gd|gdshader|sq|sqm)$")
TEST_PATH = re.compile(r"/src/\w*[tT]est/|^godot/tests/")
TEST_MARK = re.compile(r"^\s*@(Test|ParameterizedTest)\b")
CLAUDE_TRAILER = re.compile(r"^co-authored-by:.*\bclaude\b", re.I | re.M)


def git(repo, *args):
    return subprocess.run(["git", "-C", str(repo), *args], check=True,
                          capture_output=True).stdout.decode("utf-8", "replace")


def clone(name, cache, owner=READ_AS):
    path = cache / f"{name}.git"
    url = f"https://github.com/{owner}/{name}"
    if path.exists():
        subprocess.run(["git", "-C", str(path), "fetch", "-q", "--prune", "--tags", "--force",
                        url, "+refs/heads/*:refs/heads/*"], check=True)
    else:
        subprocess.run(["git", "clone", "-q", "--bare", url, str(path)], check=True)
    return path


def api(path, owner=READ_AS):
    """All items of a GitHub list, page by page."""
    items, page = [], 1
    while True:
        sep = "&" if "?" in path else "?"
        req = urllib.request.Request(
            f"https://api.github.com/repos/{owner}/{path}{sep}per_page=100&page={page}",
            headers={"Accept": "application/vnd.github+json", "User-Agent": "portfolio-stats"})
        if os.environ.get("GITHUB_TOKEN"):
            req.add_header("Authorization", "Bearer " + os.environ["GITHUB_TOKEN"])
        with urllib.request.urlopen(req) as res:
            batch = json.load(res)
        items += batch
        if len(batch) < 100:
            return items
        page += 1


def when(text):
    return datetime.fromisoformat(text.replace("Z", "+00:00"))


def span(p):
    return f"{p['base']}..{p['branch']}" if p["base"] else p["branch"]


def commits(repo, p):
    """Own commits. In a fork, commits that came from upstream are left out."""
    found = []
    for entry in git(repo, "log", "--topo-order", "--format=%x1e%H%x1f%P%x1f%aI%x1f%an%x1f%B", span(p)).split("\x1e")[1:]:
        sha, parents, date, author, body = entry.split("\x1f")
        found.append({"sha": sha, "merge": len(parents.split()) > 1, "date": when(date),
                      "foreign": bool(p["base"]) and author not in OWN,
                      "ai": author == "Claude" or bool(CLAUDE_TRAILER.search(body))})
    return found


def upstream(repo, p, log):
    """The newest upstream commit merged into a fork, so that only the difference from it is counted."""
    own = {c["sha"] for c in log if not c["foreign"]}
    for c in log:
        if c["foreign"] and not own & set(git(repo, "rev-list", f"{p['base']}..{c['sha']}").split()):
            return c["sha"]
    return p["base"] or EMPTY_TREE


def lines(repo, p, base):
    """Non-blank code lines added since the upstream base, and test cases added minus removed."""
    diff = git(repo, "diff", "--no-color", "--no-ext-diff", "--no-renames", "--unified=0",
               base, p["branch"], "--", ".",
               *[f":(exclude){x}" for x in p["exclude"]])
    app = test = cases = 0
    counted = is_test = in_hunk = False
    for line in diff.split("\n"):
        if line.startswith("diff --git "):
            path = line.rsplit(" b/", 1)[-1]
            counted = bool(CODE.search(path)) and not path.startswith("docs/")
            is_test, in_hunk = bool(TEST_PATH.search(path)), False
        elif line.startswith("@@"):
            in_hunk = True
        elif counted and in_hunk and line[:1] in "+-" and line[1:].strip():
            added = line[0] == "+"
            if added and is_test:
                test += 1
            elif added:
                app += 1
            if TEST_MARK.match(line[1:]):
                cases += 1 if added else -1
    for page in p.get("html", []):
        for script in re.findall(r"<script[^>]*>(.*?)</script>", git(repo, "show", f"{p['branch']}:{page}"), re.S):
            app += sum(bool(x.strip()) for x in script.split("\n"))
    return app, test, cases


def written(repo, p, own):
    """Every non-blank code line ever added, also those changed or removed later. Moved files count once."""
    out = git(repo, "log", "--no-merges", "--no-color", "--no-ext-diff", "-M", "--unified=0", "--format=%x1e%H", "-p",
              span(p), "--", ".", *[f":(exclude){x}" for x in p["exclude"]])
    total = 0
    sha, counted, in_hunk, script, at = "", False, False, None, 0
    for line in out.split("\n"):
        if line.startswith("\x1e"):
            sha, in_hunk = line[1:], False
        elif line.startswith("diff --git "):
            path, in_hunk, script = line.rsplit(" b/", 1)[-1], False, None
            counted = bool(CODE.search(path)) and not path.startswith("docs/")
            if path in p.get("html", []) and git(repo, "ls-tree", sha, path):  # only the lines inside <script>
                page = git(repo, "show", f"{sha}:{path}")
                script = [(page[:m.start(1)].count("\n") + 1, page[:m.end(1)].count("\n") + 1)
                          for m in re.finditer(r"<script[^>]*>(.*?)</script>", page, re.S)]
        elif line.startswith("@@"):
            in_hunk, at = True, int(re.search(r"\+(\d+)", line)[1])
        elif in_hunk and line[:1] == "+":
            inside = script and any(a < at < b for a, b in script)
            total += bool(sha in own and (counted or inside) and line[1:].strip())
            at += 1
    return total


def releases(p):
    owner = p.get("owner", READ_AS)
    if p.get("store"):
        url = f"https://github.com/{owner}/{p['repo']}"
        head = subprocess.run(["git", "ls-remote", url, f"refs/heads/{p['store']}"], check=True, capture_output=True)
        return [], head.stdout.decode().split()[0]
    found = sorted((r for r in api(f"{p['repo']}/releases", owner) if not r["draft"]), key=lambda r: r["published_at"])
    return found, found[-1]["tag_name"]


def collect(p, found, cache):
    repo = clone(p["repo"], cache, p.get("owner", READ_AS))
    log = commits(repo, p)
    own = [c for c in log if not c["foreign"]]
    plain = [c for c in own if not c["merge"]]
    app, test, cases = lines(repo, p, upstream(repo, p, log))
    testing = None
    if p.get("store"):
        store = [x.split("\x1f") for x in git(repo, "log", "--reverse", "--format=%cI%x1f%s", p["store"]).splitlines()]
        store = [(when(d), re.search(r"(?<![\d.])\d+\.\d+\.\d+", s)) for d, s in store]
        store = [(d, m[0]) for d, m in store if m]
        count, (date, version) = len({v for _, v in store}), store[-1]
    else:
        full = [r for r in found if not r["prerelease"]]
        count, version, date = len(full), full[-1]["tag_name"], when(full[-1]["published_at"])
        if found[-1]["prerelease"]:
            testing = found[-1]["tag_name"].lstrip("v").split("-")[0]
    return {"id": p["id"], "partial": p.get("partial", False), "version": version.lstrip("v"),
            "date": date.astimezone(LOCAL_TZ), "testing": testing, "releases": count, "commits": len(plain),
            "ai_commits": sum(c["ai"] for c in plain), "test_cases": cases, "lines": app + test,
            "written": written(repo, p, {c["sha"] for c in plain}), "times": [c["date"].timestamp() / 3600 for c in own]}


def time_saved(projects):
    """Working days by hand minus working days taken, rounded down to a ten. All projects share one timeline."""
    counted = [p for p in projects if not p["partial"]]
    total, times = sum(p["lines"] for p in counted), sorted(t for p in counted for t in p["times"])
    hours = MAX_GAP + sum(min(b - a, MAX_GAP) for a, b in zip(times, times[1:]))
    by_hand = total / LINES_PER_DAY
    return {"lines": total, "by_hand": round(by_hand), "hours": round(hours),
            "saved": int((by_hand - hours / HOURS_PER_DAY) // 10 * 10)}


def day(d):
    return f"{d.day} {d:%B %Y}"


def swap(text, pattern, new):
    """Replace exactly one match, or stop: a page that changed shape must not be half updated."""
    text, n = re.subn(pattern, lambda m: new, text, flags=re.S)
    if n != 1:
        raise SystemExit(f"Expected one match, found {n}: {pattern}")
    return text


def figure(html, key, value, note):
    """Set a headline number and the start of the sentence under it."""
    html = swap(html, rf'(?<=data-c="{key}">)[^<]*(?=</dd>)', value)
    return swap(html, rf'(?<=data-c="{key}">{re.escape(value)}</dd><p>)[^.]*(?=\.)', note) if note else html


def main():
    ap = argparse.ArgumentParser(description="Keep the versions and figures on the site up to date.")
    ap.add_argument("--force", action="store_true", help="recount even when there is no new release")
    ap.add_argument("--cache", type=Path, help="keep the clones here to make the next run faster")
    args = ap.parse_args()
    data_file, page, script = SITE / "data/stats.json", SITE / "index.html", SITE / "js/site.js"
    data = json.loads(data_file.read_text("utf-8"))
    found = {p["id"]: releases(p) for p in PROJECTS}
    seen = {k: v[1] for k, v in found.items()}
    if seen == data.get("releases_seen") and not args.force:
        print("No new release.")
        return
    with tempfile.TemporaryDirectory() as tmp:
        cache = args.cache or Path(tmp)
        projects = [collect(p, found[p["id"]][0], cache) for p in PROJECTS]
    by = {p["id"]: p for p in projects}
    names = {p["id"]: p["name"] for p in PROJECTS}
    saved, now = time_saved(projects), datetime.now(timezone.utc)

    def total(key):
        return sum(p[key] for p in projects)

    def split(key, order):
        return ", ".join(f"{by[i][key]:,} {names[i]}" for i in order)

    html = page.read_text("utf-8")
    for i, p in by.items():
        text = f"Version {p['version']}, {day(p['date'])}." + (f" Version {p['testing']} is in testing." if p["testing"] else "")
        html = swap(html, rf'(?<=>{names[i]} on GitHub</a><p class="ver">)[^<]*(?=</p>)', text)
    first = ["routines", "kansho", "tracker-recs"]
    html = figure(html, "written_lines", f"{total('written'):,}", split("written", by))
    html = figure(html, "test_cases", f"{total('test_cases'):,}", split("test_cases", first))
    html = figure(html, "releases", f"{total('releases'):,}", split("releases", [*first, "underfall"]))
    html = figure(html, "ai_commits", f"{total('ai_commits')} of {total('commits')}", None)
    html = figure(html, "time_saved", str(saved["saved"]),
                  f"By hand, the {saved['lines']:,} lines in the first three projects today would take about "
                  f"{saved['by_hand']} days at {LINES_PER_DAY} lines a day")
    html = swap(html, r"(?<=With Claude they took about )\d+(?= hours)", str(saved["hours"]))
    html = swap(html, r'(?<=<span id="asof">)[^<]*', day(now.astimezone(LOCAL_TZ)))

    js = script.read_text("utf-8")  # the tickets
    for i, key, words in (("kansho", "releases", "versions released"), ("kansho", "test_cases", "test cases written"),
                          ("routines", "releases", "versions released"), ("tracker-recs", "releases", "versions released"),
                          ("tracker-recs", "test_cases", "test cases written"), ("underfall", "releases", "versions released")):
        line = re.search(rf"^  \{{ id: '{i}', name: .*$", js, re.M)[0]
        js = js.replace(line, swap(line, rf"(?<=')[\d,]+(?= {words}')", f"{by[i][key]:,}"))

    new = {"written_lines": (total("written"), "written"), "test_cases": (total("test_cases"), "test_cases"),
           "releases": (total("releases"), "releases"),
           "ai_commits": (f"{total('ai_commits')} of {total('commits')}", "ai_commits"), "time_saved": (saved["saved"], None)}
    for f in data["figures"]:
        if f["id"] in new:
            f["value"], key = new[f["id"]]
            f["by_project"] = {i: p[key] for i, p in by.items()} if key else {}
    data["generated_at"], data["releases_seen"] = now.strftime("%Y-%m-%dT%H:%M:%SZ"), seen
    page.write_text(html, "utf-8")
    script.write_text(js, "utf-8")
    data_file.write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n", "utf-8")
    print(json.dumps({**{f["id"]: f["value"] for f in data["figures"]}, **saved, **seen}, indent=1))


if __name__ == "__main__":
    main()
