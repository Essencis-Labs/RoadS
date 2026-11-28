import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { MachineFront } from "../progress-report.ts";
import { measureFront } from "./front-measure.ts";
import { FRONT_SCRIPT, measureRemote, remoteCommand } from "./front-remote.ts";
import type { Runner } from "./front-remote.ts";
import { readFrontLines } from "./usage-source.ts";
import { OTHER_CWD, SENTINEL, assistantLine, userLine } from "./usage-fixtures.ts";

const at = (hhmm: string, day = "2026-09-28", seconds = "00") => `${day}T${hhmm}:${seconds}-03:00`;
const WINDOW = { start: "2026-09-28T00:00:00-03:00", end: "2026-09-30T00:00:00-03:00" };
const MACHINE = { name: "Máquina B", ssh: "maquina-b", python: "C:/Ferramentas/Python/python.exe" };

const empty = (): MachineFront => ({ name: "", sessions: 1, subagents: 0, requests: 1, messages: 2, tokens: { input: 1, output: 1 }, agentMinutes: 3, models: [{ model: "Opus 5.5", requests: 1 }], days: [] });

test("the remote run is one ssh connection in batch mode, with the script on stdin and the window and scope as arguments", () => {
  const calls: Parameters<Runner>[0][] = [];
  const runner: Runner = (call) => {
    calls.push(call);
    return { status: 0, stdout: `${JSON.stringify(empty())}\n`, stderr: "" };
  };
  const front = measureRemote(MACHINE, WINDOW, "geo'cloud", "print('script')", runner);
  assert.equal(front.name, "Máquina B");
  assert.equal(front.agentMinutes, 3);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].args.slice(0, 5), ["-o", "BatchMode=yes", "-o", "ConnectTimeout=30", "maquina-b"]);
  assert.equal(calls[0].args[5], remoteCommand(MACHINE.python, WINDOW, "geo'cloud"));
  assert.equal(calls[0].args.length, 6);
  assert.equal(calls[0].input, "print('script')");
  // Plain values go bare: on the Windows OpenSSH to Git Bash path, quoted arguments reach Python empty.
  // A value with anything else is quoted for the remote bash, a quote inside included.
  assert.equal(
    remoteCommand(MACHINE.python, WINDOW, "geo'cloud"),
    `C:/Ferramentas/Python/python.exe -I - 2026-09-28T00:00:00-03:00 2026-09-30T00:00:00-03:00 'geo'\\''cloud'`
  );
  assert.equal(
    remoteCommand("/c/Ferramentas/python.exe", { start: "2026-03-07T00:00:00-03:00", end: "2026-03-13T15:54:58.688-03:00" }, "produto"),
    "/c/Ferramentas/python.exe -I - 2026-03-07T00:00:00-03:00 2026-03-13T15:54:58.688-03:00 produto"
  );
  assert.equal(remoteCommand("C:/Program Files/Python/python.exe", WINDOW, "geocloud").split(" -I ")[0], "'C:/Program Files/Python/python.exe'");
});

test("a connection the remote resets before it starts is tried again, at most three times, and nothing else is retried", () => {
  const RESET = "kex_exchange_identification: read: Connection reset by peer\nConnection reset by 10.0.0.2 port 22\n";
  const waits: number[] = [];
  const wait = (ms: number) => void waits.push(ms);
  let n = 0;
  const flaky: Runner = () => (++n === 1 ? { status: 255, stdout: "", stderr: RESET } : { status: 0, stdout: JSON.stringify(empty()), stderr: "" });
  assert.equal(measureRemote(MACHINE, WINDOW, "geocloud", "", flaky, wait).agentMinutes, 3);
  assert.equal(n, 2);
  assert.equal(waits.length, 1);
  let m = 0;
  const down: Runner = () => (m++, { status: 255, stdout: "", stderr: RESET });
  assert.throws(() => measureRemote(MACHINE, WINDOW, "geocloud", "", down, wait), /maquina-b[^]*reset/i);
  assert.equal(m, 3);
  let k = 0;
  const broken: Runner = () => (k++, { status: 1, stdout: "", stderr: "front-remote: falha (ValueError)\n" });
  assert.throws(() => measureRemote(MACHINE, WINDOW, "geocloud", "", broken, wait), /ValueError/);
  assert.equal(k, 1);
});

test("a connection failure names the computer and its host and shows the end of what ssh said", () => {
  const runner: Runner = () => ({ status: 255, stdout: "", stderr: `linha 1\n${"x".repeat(600)}\nssh: connect to host maquina-b port 22: Connection timed out\n` });
  assert.throws(
    () => measureRemote(MACHINE, WINDOW, "geocloud", "", runner),
    (error: Error) => /Máquina B/.test(error.message) && /maquina-b/.test(error.message) && /Connection timed out/.test(error.message) && error.message.length < 600
  );
  const missing: Runner = () => ({ status: null, stdout: "", stderr: "", error: "spawn ssh ENOENT" });
  assert.throws(() => measureRemote(MACHINE, WINDOW, "geocloud", "", missing), /maquina-b[^]*ENOENT/);
});

test("an answer that is not one valid MachineFront is refused, without echoing it", () => {
  const say = (stdout: string): Runner => () => ({ status: 0, stdout, stderr: "" });
  assert.throws(() => measureRemote(MACHINE, WINDOW, "geocloud", "", say(`aviso ${SENTINEL}\n{}`)), (e: Error) => /maquina-b/.test(e.message) && !e.message.includes(SENTINEL));
  assert.throws(() => measureRemote(MACHINE, WINDOW, "geocloud", "", say(JSON.stringify({ ...empty(), sessions: -1 }))), /sessions/);
});

/* ---------- the Python script itself, against the same synthetic transcripts ---------- */

const PYTHON = process.env.FRONT_PYTHON ?? "python";
const hasBash = spawnSync("bash", ["-c", "exit 0"]).status === 0;
const hasPython = spawnSync(PYTHON, ["-c", "import sys; sys.exit(0 if sys.version_info >= (3, 8) else 1)"]).status === 0;

function fakeClaude(): { root: string; cleanup: () => void } {
  const dir = mkdtempSync(path.join(tmpdir(), "front-remote-"));
  const root = path.join(dir, "claude");
  const project = path.join(root, "projects", "C--Demo");
  const S1 = "aaaa1111-0000-4000-8000-00000000000a";
  const S2 = "bbbb2222-0000-4000-8000-00000000000b";
  mkdirSync(path.join(project, S1, "subagents", "workflows", "w1"), { recursive: true });
  const put = (file: string, lines: string[]) => writeFileSync(path.join(project, file), lines.join("\n") + "\n");
  put(`${S1}.jsonl`, [
    userLine({ at: at("23:00", "2026-09-27"), sessionId: S1, text: "antes da janela" }),
    userLine({ at: at("08:00"), sessionId: S1, text: "<command-name>/clear</command-name>" }),
    userLine({ at: at("08:30"), sessionId: S1, text: `pedido ${SENTINEL}` }),
    assistantLine({ at: at("08:31", "2026-09-28", "01"), sessionId: S1, id: "m1", requestId: "r1", usage: [10, 5, 1, 1] }),
    assistantLine({ at: at("08:31", "2026-09-28", "02"), sessionId: S1, id: "m1", requestId: "r1", usage: [10, 20, 1, 1] }),
    userLine({ at: at("08:32"), sessionId: S1, toolResult: SENTINEL }),
    assistantLine({ at: at("08:40"), sessionId: S1, id: "m2", requestId: null, usage: [1, 2, 0, 0], model: "claude-sonnet-5-5" }),
    assistantLine({ at: at("08:41"), sessionId: S1, id: "m3", model: "<synthetic>" }),
    userLine({ at: at("23:58"), sessionId: S1, text: "tarde" }),
    assistantLine({ at: at("00:02", "2026-09-29"), sessionId: S1, id: "m4", usage: [3, 3, 0, 0], model: "claude-fable-5-2" }),
    userLine({ at: at("00:00", "2026-09-30"), sessionId: S1, text: "no fim: fora" }),
  ]);
  put(path.join(S1, "subagents", "agent-a1.jsonl"), [
    userLine({ at: at("08:33"), sessionId: S1, sidechain: true, agentId: "a1", cwd: OTHER_CWD, text: "tarefa" }),
    assistantLine({ at: at("08:35"), sessionId: S1, sidechain: true, agentId: "a1", cwd: OTHER_CWD, id: "s1", usage: [7, 7, 0, 0], model: "claude-haiku-4-5-20251001" }),
  ]);
  put(path.join(S1, "subagents", "workflows", "w1", "agent-w.jsonl"), [
    assistantLine({ at: at("08:36"), sessionId: S1, sidechain: true, id: "w1", usage: [1, 1, 0, 0] }),
    assistantLine({ at: at("08:37"), sessionId: S1, sidechain: true, id: "w2", usage: [1, 1, 0, 0] }),
  ]);
  put(`${S2}.jsonl`, [userLine({ at: at("09:00"), sessionId: S2, cwd: OTHER_CWD }), assistantLine({ at: at("09:01"), sessionId: S2, cwd: OTHER_CWD, id: "o1", usage: [50, 50, 0, 0] })]);
  writeFileSync(path.join(project, "vazio.jsonl"), "");
  return { root, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

test(
  "the Python script, run as the remote bash would run it, gives exactly what the in-process measure gives",
  { skip: hasBash && hasPython ? false : "bash or Python 3.8+ not available here" },
  () => {
    const fake = fakeClaude();
    try {
      const local = measureFront(readFrontLines(path.join(fake.root, "projects"), Date.parse(WINDOW.start) - 2 * 86_400_000), {
        startMs: Date.parse(WINDOW.start),
        endMs: Date.parse(WINDOW.end),
        scope: "GeoCloud",
      });
      // The local stand-in for ssh: the very command line the remote bash gets, with the script on stdin.
      const viaBash: Runner = ({ args, input }) => {
        const r = spawnSync("bash", ["-c", args[args.length - 1]], { input, encoding: "utf8", env: { ...process.env, FRONT_CLAUDE_ROOT: fake.root } });
        return { status: r.status, stdout: r.stdout, stderr: r.stderr };
      };
      const script = readFileSync(FRONT_SCRIPT, "utf8");
      const remote = measureRemote({ name: "Máquina B", ssh: "maquina-b", python: PYTHON }, WINDOW, "GeoCloud", script, viaBash);
      assert.deepEqual(remote, { ...local, name: "Máquina B" });
      // And the numbers are the expected ones, so both are not wrong together.
      assert.equal(local.sessions, 1);
      assert.equal(local.subagents, 2); // a1 and the workflow agent
      assert.equal(local.requests, 6); // r1, m2, m4, s1, w1, w2
      assert.deepEqual(local.tokens, { input: 23, output: 34 });
      assert.equal(local.messages, 6 + 3); // the answers, the command and two typed prompts
      assert.deepEqual(local.days.map((d) => d.date), ["2026-09-28", "2026-09-29"]);
      assert.ok(local.agentMinutes > 0);
      assert.deepEqual(local.models, [
        { model: "Opus 5.5", requests: 3 },
        { model: "Fable 5.2", requests: 1 },
        { model: "Haiku 4.5", requests: 1 },
        { model: "Sonnet 5.5", requests: 1 },
      ]);
      assert.ok(!JSON.stringify(remote).includes(SENTINEL));
    } finally {
      fake.cleanup();
    }
  }
);

test("the Python script prints only the kind of error when something goes wrong", { skip: hasPython ? false : "Python not available here" }, () => {
  const r = spawnSync(PYTHON, ["-I", "-", "não é data", "2026-09-30T00:00:00-03:00", SENTINEL], { input: readFileSync(FRONT_SCRIPT, "utf8"), encoding: "utf8" });
  assert.equal(r.status, 1);
  assert.equal(r.stdout, "");
  assert.match(r.stderr, /front-remote: falha/);
  assert.ok(!r.stderr.includes(SENTINEL));
  assert.ok(fileURLToPath(new URL("../../../scripts/progress/front-remote.py", import.meta.url)) === FRONT_SCRIPT);
});
