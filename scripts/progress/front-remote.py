# The fronts measure of ONE remote computer, for "Resumo para a diretoria". A straight port of
# src/lib/progress/front-measure.ts (keep both in step; the TS tests run this script against the same
# synthetic transcripts and compare). Self-contained (standard library only) and READ ONLY: it reads
# ~/.claude/projects/**/*.jsonl and writes nothing.
#
# The collector sends it on stdin over one ssh connection, so no file is ever written on the remote:
#   ssh -o BatchMode=yes -o ConnectTimeout=30 <host> '<python> -I - <start> <end> <scope>' < front-remote.py
# <start>/<end>: ISO instants with offset, the window [start, end); <scope>: the text a session's working
# directory must hold (case-insensitive) to be the product's.
#
# Prints exactly one MachineFront JSON (with "name" empty, for the caller) and nothing else: never a prompt,
# an answer, code, a path or a file name. On failure it prints only the kind of error, on stderr.
# FRONT_CLAUDE_ROOT points it at another .claude folder (the tests use a synthetic one).
import datetime
import json
import math
import os
import re
import sys

ACTIVE_GAP_MS = 300_000
MINUTE_MS = 60_000
SAO_PAULO_MS = -3 * 3_600_000
MAX_MODELS = 10
SYNTHETIC_MODEL = "<synthetic>"
EPOCH = datetime.datetime(1970, 1, 1, tzinfo=datetime.timezone.utc)
DAY_MS = 86_400_000


def parse_ms(value):
    """Epoch milliseconds of an ISO instant, or None."""
    if not isinstance(value, str) or not value:
        return None
    try:
        dt = datetime.datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=datetime.timezone.utc)
    return (dt - EPOCH) // datetime.timedelta(milliseconds=1)


def from_ms(ms):
    return EPOCH + datetime.timedelta(milliseconds=ms)


def iso(ms):
    """Like JavaScript's toISOString: 2026-09-28T12:00:00.000Z."""
    if ms is None:
        return None
    dt = from_ms(ms)
    return dt.strftime("%Y-%m-%dT%H:%M:%S") + ".%03dZ" % (dt.microsecond // 1000)


def day_of(ms):
    return from_ms(ms + SAO_PAULO_MS).strftime("%Y-%m-%d")


def hour_of(ms):
    return from_ms(ms + SAO_PAULO_MS).hour


def s(v):
    return v if isinstance(v, str) and v != "" else None


def count(v):
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return 0
    return v if math.isfinite(v) else 0


# ---------- requestOf of usage-parse.ts ----------

def text_kind(text):
    t = text.lstrip()
    if t.startswith("<command-name>") or t.startswith("<command-message>"):
        return "command"
    if not t:
        return "empty"
    if t.startswith("<") or t.startswith("Caveat:") or t.startswith("[Request interrupted by user") or t.startswith("This session is being continued"):
        return "automatic"
    return "text"


def request_of(o):
    message = o.get("message")
    content = message.get("content") if isinstance(message, dict) else None
    tool_results = 0
    kinds = []
    if isinstance(content, str):
        kinds.append(text_kind(content))
    elif isinstance(content, list):
        for block in content:
            if not isinstance(block, dict):
                continue
            if block.get("type") == "tool_result":
                tool_results += 1
            elif block.get("type") == "text":
                kinds.append(text_kind(block.get("text") if isinstance(block.get("text"), str) else ""))
    if tool_results > 0:
        return "tool_result"
    if o.get("isMeta") or o.get("isCompactSummary"):
        return "automatic"
    origin = o.get("origin")
    origin_kind = (origin.get("kind") if isinstance(origin, dict) else str(origin)) if origin else None
    if origin_kind and origin_kind != "human":
        return "automatic"
    kind = ("text" if "text" in kinds else kinds[0]) if kinds else "image"
    if kind == "command":
        return "command"
    return "automatic" if kind == "automatic" else "human"


# ---------- friendlyModel of usage-parse.ts ----------

NEW_NAME = re.compile(r"^claude-(opus|sonnet|haiku|fable)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?(?:\[.*\])?$")
OLD_NAME = re.compile(r"^claude-(\d+)(?:-(\d{1,2}))?-(opus|sonnet|haiku|fable)(?:-\d{8})?$")


def friendly_model(model_id):
    if not model_id:
        return "Desconhecido"
    m = NEW_NAME.match(model_id)
    if m:
        return "%s %s%s" % (m.group(1).capitalize(), m.group(2), "." + m.group(3) if m.group(3) else "")
    m = OLD_NAME.match(model_id)
    if m:
        return "%s %s%s" % (m.group(3).capitalize(), m.group(1), "." + m.group(2) if m.group(2) else "")
    return model_id


# ---------- parseFrontLine ----------

def parse_front_line(text, file):
    if '"timestamp"' not in text:
        return None
    try:
        o = json.loads(text)
    except ValueError:
        return None
    if not isinstance(o, dict) or o.get("type") not in ("user", "assistant"):
        return None
    at = parse_ms(o.get("timestamp"))
    if at is None:
        return None
    sidechain = o.get("isSidechain") is True
    message = o.get("message") if isinstance(o.get("message"), dict) else None
    usage = message.get("usage") if message is not None and isinstance(message.get("usage"), dict) else None
    model = s(message.get("model")) if message is not None else None
    counted = o["type"] == "assistant" and usage is not None and model != SYNTHETIC_MODEL
    return {
        "sessionId": s(o.get("sessionId")) or file,
        "agentId": (s(o.get("agentId")) or file) if sidechain else None,
        "type": o["type"],
        "at": at,
        "cwd": s(o.get("cwd")),
        "request": request_of(o) if o["type"] == "user" else None,
        "response": (s(o.get("requestId")) or (s(message.get("id")) if message is not None else None)) if counted else None,
        "model": model,
        "input": count(usage.get("input_tokens")) if counted else 0,
        "output": count(usage.get("output_tokens")) if counted else 0,
    }


# ---------- measureFront ----------

def measure_front(lines, start_ms, end_ms, scope):
    scope = scope.lower()
    opened = {}
    instants = {}
    responses = {}
    asked = []
    for line in lines:
        if line["agentId"] is None and line["cwd"] is not None:
            seen = opened.get(line["sessionId"])
            if seen is None or line["at"] < seen[0]:
                opened[line["sessionId"]] = (line["at"], line["cwd"])
        if line["at"] < start_ms or line["at"] >= end_ms:
            continue
        key = "m:" + line["sessionId"] if line["agentId"] is None else "s:" + line["agentId"]
        agent = instants.setdefault(key, {"session": line["sessionId"], "main": line["agentId"] is None, "at": []})
        agent["session"] = line["sessionId"]
        agent["at"].append(line["at"])
        if line["response"] is not None:
            prior = responses.get(line["response"])
            if prior is None or line["at"] >= prior["at"]:
                first = line["at"] if prior is None else min(prior["first"], line["at"])
                responses[line["response"]] = {"session": line["sessionId"], "at": line["at"], "first": first,
                                               "model": line["model"], "input": line["input"], "output": line["output"]}
            else:
                prior["first"] = min(prior["first"], line["at"])
        if line["agentId"] is None and line["request"] in ("human", "command"):
            asked.append((line["sessionId"], line["at"], line["request"] == "human"))

    def in_scope(session):
        seen = opened.get(session)
        return seen is not None and scope in seen[1].lower()

    days = {}

    def day_at(date):
        if date not in days:
            days[date] = {"messages": 0, "agentMinutes": 0, "first": None, "last": None, "hourly": [0] * 24}
        return days[date]

    def message(ms):
        d = day_at(day_of(ms))
        d["messages"] += 1
        d["hourly"][hour_of(ms)] += 1

    sessions = subagents = 0
    for agent in instants.values():
        if not in_scope(agent["session"]):
            continue
        if agent["main"]:
            sessions += 1
        else:
            subagents += 1
        ats = sorted(agent["at"])
        minutes = set()
        for a, b in zip(ats, ats[1:]):
            if b - a > ACTIVE_GAP_MS:
                continue
            m = (a // MINUTE_MS) * MINUTE_MS
            while m <= b:
                if start_ms <= m < end_ms:
                    minutes.add(m)
                m += MINUTE_MS
        for m in minutes:
            day_at(day_of(m))["agentMinutes"] += 1

    requests = 0
    tokens = {"input": 0, "output": 0}
    models = {}
    for r in responses.values():
        if not in_scope(r["session"]):
            continue
        requests += 1
        tokens["input"] += r["input"]
        tokens["output"] += r["output"]
        name = friendly_model(r["model"])
        models[name] = models.get(name, 0) + 1
        message(r["first"])
    for session, at, human in asked:
        if not in_scope(session):
            continue
        message(at)
        if not human:
            continue
        d = day_at(day_of(at))
        if d["first"] is None or at < d["first"]:
            d["first"] = at
        if d["last"] is None or at > d["last"]:
            d["last"] = at

    front_days = [
        {"date": date, "messages": d["messages"], "agentMinutes": d["agentMinutes"],
         "firstPromptAt": iso(d["first"]), "lastPromptAt": iso(d["last"]), "hourly": d["hourly"]}
        for date, d in sorted(days.items())
    ]
    ranked = sorted(models.items(), key=lambda kv: (-kv[1], kv[0]))[:MAX_MODELS]
    return {
        "name": "",
        "sessions": sessions,
        "subagents": subagents,
        "requests": requests,
        "messages": sum(d["messages"] for d in front_days),
        "tokens": tokens,
        "agentMinutes": sum(d["agentMinutes"] for d in front_days),
        "models": [{"model": name, "requests": n} for name, n in ranked],
        "days": front_days,
    }


# ---------- reading (readFrontLines of usage-source.ts) ----------

def transcript_files(projects):
    found = []
    for folder, _dirs, names in os.walk(projects):
        for name in names:
            if name.endswith(".jsonl"):
                full = os.path.join(folder, name)
                found.append((os.path.relpath(full, projects).replace("\\", "/"), full))
    return [full for _rel, full in sorted(found)]


def read_front_lines(projects, modified_since):
    for path in transcript_files(projects):
        try:
            info = os.stat(path)
            if info.st_size == 0 or info.st_mtime * 1000 < modified_since:
                continue
            with open(path, encoding="utf-8", errors="replace", newline="") as fh:
                text = fh.read()
        except OSError:
            continue
        file = os.path.basename(path)
        for raw in text.split("\n"):
            line = parse_front_line(raw, file)
            if line is not None:
                yield line


def main(argv):
    if len(argv) != 4:
        raise ValueError("argumentos")
    start_ms, end_ms, scope = parse_ms(argv[1]), parse_ms(argv[2]), argv[3]
    if start_ms is None or end_ms is None or end_ms <= start_ms or not scope.strip():
        raise ValueError("argumentos")
    root = os.environ.get("FRONT_CLAUDE_ROOT") or os.path.join(os.path.expanduser("~"), ".claude")
    lines = read_front_lines(os.path.join(root, "projects"), start_ms - 2 * DAY_MS)
    sys.stdout.write(json.dumps(measure_front(lines, start_ms, end_ms, scope), separators=(",", ":")) + "\n")


if __name__ == "__main__":
    try:
        main(sys.argv)
    except Exception as error:  # only the kind of error: a message could carry a path
        sys.stderr.write("front-remote: falha (%s)\n" % type(error).__name__)
        sys.exit(1)
