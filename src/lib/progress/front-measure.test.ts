import { test } from "node:test";
import assert from "node:assert/strict";
import type { MachineFront, UsageFronts } from "../progress-report.ts";
import { formatFrontLines, measureFront, parseFrontLine } from "./front-measure.ts";
import { OTHER_CWD, SENTINEL, assistantLine, userLine } from "./usage-fixtures.ts";

const at = (hhmm: string, day = "2026-09-28", seconds = "00") => `${day}T${hhmm}:${seconds}-03:00`;
const WINDOW = { startMs: Date.parse(at("00:00")), endMs: Date.parse(at("00:00", "2026-09-30")), scope: "geocloud" };

const S1 = "aaaa1111-0000-4000-8000-00000000000a";
const S2 = "bbbb2222-0000-4000-8000-00000000000b";

/** Measures synthetic lines; `file` is the transcript file name a line came from (the fallback ids). */
function measure(lines: string[], window = WINDOW, file = "f.jsonl"): MachineFront {
  const parsed = lines.map((l) => parseFrontLine(l, file)).filter((l) => l !== null);
  return measureFront(parsed, window);
}

const day = (m: MachineFront, date: string) => m.days.find((d) => d.date === date);

test("an agent is active over every minute two of its messages at most 300 s apart cover", () => {
  const m = measure([
    userLine({ at: at("10:00"), sessionId: S1, text: "faça" }),
    assistantLine({ at: at("10:04"), sessionId: S1, id: "a1" }), // 240 s: 10:00..10:04, 5 minutes
    assistantLine({ at: at("10:10", "2026-09-28", "01"), sessionId: S1, id: "a2" }), // 361 s after: a gap, idle
    assistantLine({ at: at("10:10", "2026-09-28", "30"), sessionId: S1, id: "a3" }), // 10:10, 1 minute
    assistantLine({ at: at("10:20"), sessionId: S1, id: "a4" }), // idle again
    assistantLine({ at: at("10:25"), sessionId: S1, id: "a5" }), // exactly 300 s: 10:20..10:25, 6 minutes
  ]);
  assert.equal(m.agentMinutes, 12);
  assert.equal(day(m, "2026-09-28")?.agentMinutes, 12);
});

test("parallel agents add up: a subagent working in the same minutes as its session counts its own minutes", () => {
  const m = measure([
    userLine({ at: at("10:00"), sessionId: S1 }),
    assistantLine({ at: at("10:04"), sessionId: S1, id: "a1" }),
    assistantLine({ at: at("10:00"), sessionId: S1, sidechain: true, agentId: "ag1", id: "s1" }),
    assistantLine({ at: at("10:04"), sessionId: S1, sidechain: true, agentId: "ag1", id: "s2" }),
    assistantLine({ at: at("10:02"), sessionId: S1, sidechain: true, agentId: "ag2", id: "s3" }),
    assistantLine({ at: at("10:03"), sessionId: S1, sidechain: true, agentId: "ag2", id: "s4" }),
  ]);
  assert.equal(m.agentMinutes, 5 + 5 + 2);
  assert.equal(m.sessions, 1);
  assert.equal(m.subagents, 2);
});

test("a subagent belongs to its parent's scope, whatever its own working directory", () => {
  const m = measure([
    // In scope: opened in the product's folder; its subagent ran elsewhere.
    userLine({ at: at("09:00"), sessionId: S1 }),
    assistantLine({ at: at("09:00", "2026-09-28", "10"), sessionId: S1, sidechain: true, agentId: "in", cwd: OTHER_CWD, id: "s1", usage: [3, 4, 0, 0] }),
    // Out of scope: opened elsewhere; its subagent's folder is the product's, and still does not count.
    userLine({ at: at("09:00"), sessionId: S2, cwd: OTHER_CWD }),
    assistantLine({ at: at("09:01"), sessionId: S2, cwd: OTHER_CWD, id: "o1", usage: [100, 100, 0, 0] }),
    assistantLine({ at: at("09:01"), sessionId: S2, sidechain: true, agentId: "out", id: "o2", usage: [100, 100, 0, 0] }),
  ]);
  assert.equal(m.sessions, 1);
  assert.equal(m.subagents, 1);
  assert.equal(m.requests, 1);
  assert.deepEqual(m.tokens, { input: 3, output: 4 });
});

test("the scope is a case-insensitive substring of the session's working directory, read even before the window", () => {
  const m = measure([
    userLine({ at: at("23:00", "2026-09-27"), sessionId: S1, cwd: "D:\\Work\\GEOCLOUD-api" }),
    // Later lines of the same session moved elsewhere: the session is judged by where it was opened.
    assistantLine({ at: at("09:00"), sessionId: S1, cwd: OTHER_CWD, id: "a1" }),
  ]);
  assert.equal(m.sessions, 1);
  assert.equal(m.requests, 1);
});

test("only the window counts: a line at its start is in, one at its end is out, and minutes are cut at the edges", () => {
  const window = { startMs: Date.parse(at("10:00", "2026-09-28", "30")), endMs: Date.parse(at("11:00")), scope: "geocloud" };
  const m = measure(
    [
      userLine({ at: at("09:58"), sessionId: S1, text: "antes" }),
      userLine({ at: at("10:00", "2026-09-28", "30"), sessionId: S1, text: "no início" }),
      assistantLine({ at: at("10:02"), sessionId: S1, id: "a1" }),
      assistantLine({ at: at("10:59", "2026-09-28", "59"), sessionId: S1, id: "a2" }),
      assistantLine({ at: at("11:00"), sessionId: S1, id: "a3" }),
      userLine({ at: at("11:01"), sessionId: S1, text: "depois" }),
    ],
    window
  );
  // Requests a1 and a2 (a3 sits on the end), the one prompt at the start.
  assert.equal(m.requests, 2);
  assert.equal(m.messages, 3);
  // 10:00:30 -> 10:02: the 10:00 minute starts before the window, so 10:01 and 10:02 only.
  assert.equal(m.agentMinutes, 2);
  assert.deepEqual(m.days.map((d) => d.date), ["2026-09-28"]);
  assert.equal(m.days[0].firstPromptAt, new Date(at("10:00", "2026-09-28", "30")).toISOString());
});

test("messages are the answers plus what the person typed or a slash command; first and last prompt are typed ones", () => {
  const m = measure([
    userLine({ at: at("08:00"), sessionId: S1, text: "<command-name>/clear</command-name>" }),
    userLine({ at: at("08:30"), sessionId: S1, text: `primeiro ${SENTINEL}` }),
    userLine({ at: at("08:31"), sessionId: S1, toolResult: SENTINEL }),
    userLine({ at: at("08:32"), sessionId: S1, text: "<task-notification>pronto</task-notification>" }),
    userLine({ at: at("08:33"), sessionId: S1, text: "lembrete", isMeta: true }),
    userLine({ at: at("08:34"), sessionId: S1, text: "do agendador", origin: { kind: "scheduled" } }),
    // A subagent's prompt is written by its parent, not by the person.
    userLine({ at: at("08:35"), sessionId: S1, sidechain: true, agentId: "ag", text: "tarefa do agente" }),
    assistantLine({ at: at("08:36"), sessionId: S1, id: "a1" }),
    userLine({ at: at("21:15"), sessionId: S1, text: "último" }),
  ]);
  assert.equal(m.messages, 4); // the command, two typed prompts, one answer
  const d = day(m, "2026-09-28")!;
  assert.equal(d.messages, 4);
  assert.equal(d.hourly[8], 3);
  assert.equal(d.hourly[21], 1);
  assert.equal(d.hourly.length, 24);
  assert.equal(d.firstPromptAt, new Date(at("08:30")).toISOString());
  assert.equal(d.lastPromptAt, new Date(at("21:15")).toISOString());
});

test("an API response counts once, by requestId or else by message id, with its last usage; a synthetic answer is not one", () => {
  const m = measure([
    userLine({ at: at("09:00"), sessionId: S1 }),
    // Streamed as two lines of the same request: the last one carries the final count.
    assistantLine({ at: at("09:01", "2026-09-28", "01"), sessionId: S1, id: "m1", requestId: "r1", usage: [10, 5, 99, 9] }),
    assistantLine({ at: at("09:01", "2026-09-28", "02"), sessionId: S1, id: "m1", requestId: "r1", usage: [10, 20, 99, 9] }),
    // No requestId: the message id stands in.
    assistantLine({ at: at("09:02"), sessionId: S1, id: "m2", requestId: null, usage: [1, 2, 0, 0], model: "claude-sonnet-5-5" }),
    assistantLine({ at: at("09:02", "2026-09-28", "05"), sessionId: S1, id: "m2", requestId: null, usage: [1, 2, 0, 0], model: "claude-sonnet-5-5" }),
    assistantLine({ at: at("09:03"), sessionId: S1, id: "m3", requestId: "r3", usage: [0, 0, 0, 0], model: "<synthetic>" }),
    assistantLine({ at: at("09:04"), sessionId: S1, sidechain: true, agentId: "ag", id: "m4", requestId: "r4", usage: [7, 7, 0, 0], model: "claude-haiku-4-5-20251001" }),
    assistantLine({ at: at("09:05"), sessionId: S1, sidechain: true, agentId: "ag", id: "m5", requestId: "r5", usage: [1, 1, 0, 0], model: "claude-haiku-4-5-20251001" }),
  ]);
  assert.equal(m.requests, 4);
  assert.deepEqual(m.tokens, { input: 19, output: 30 });
  assert.equal(m.messages, 5); // four answers and the prompt
  assert.deepEqual(m.models, [
    { model: "Haiku 4.5", requests: 2 },
    { model: "Opus 5.5", requests: 1 },
    { model: "Sonnet 5.5", requests: 1 },
  ]);
});

test("days follow São Paulo midnight and only days with activity are listed", () => {
  const m = measure([
    userLine({ at: at("23:58"), sessionId: S1, text: "tarde" }),
    assistantLine({ at: at("00:01", "2026-09-29"), sessionId: S1, id: "a1" }),
  ]);
  assert.deepEqual(
    m.days.map((d) => [d.date, d.messages, d.agentMinutes]),
    [
      ["2026-09-28", 1, 2],
      ["2026-09-29", 1, 2],
    ]
  );
  assert.equal(m.days[0].hourly[23], 1);
  assert.equal(m.days[1].hourly[0], 1);
  assert.equal(m.days[1].firstPromptAt, null);
  assert.equal(m.name, "");
});

test("nothing of a conversation, a file name or a folder reaches the measure", () => {
  const m = measure([userLine({ at: at("09:00"), sessionId: S1, text: SENTINEL, cwd: `C:\\Software\\GeoCloud\\${SENTINEL}` })], WINDOW, `${SENTINEL}.jsonl`);
  assert.ok(!JSON.stringify(m).includes(SENTINEL));
});

test("the conferência prints, per computer, one line per day: messages, agent hours and the first and last prompt", () => {
  const fronts: UsageFronts = {
    machines: [
      {
        name: "Máquina A",
        sessions: 2,
        subagents: 1,
        requests: 10,
        messages: 14,
        tokens: { input: 1, output: 2 },
        agentMinutes: 135,
        models: [{ model: "Opus 5.5", requests: 10 }],
        days: [
          { date: "2026-09-28", messages: 14, agentMinutes: 135, firstPromptAt: new Date(at("08:30")).toISOString(), lastPromptAt: new Date(at("21:15")).toISOString(), hourly: Array(24).fill(0) },
          { date: "2026-09-29", messages: 0, agentMinutes: 3, firstPromptAt: null, lastPromptAt: null, hourly: Array(24).fill(0) },
        ],
      },
    ],
    platforms: [{ name: "Plataforma B", readAt: "2026-09-29", tile: { value: "12", caption: "tarefas" }, items: [] }],
  };
  const lines = formatFrontLines(fronts);
  const text = lines.join("\n");
  assert.match(text, /Máquina A/);
  assert.ok(lines.some((l) => /seg 28\/09/.test(l) && /14 mensagens/.test(l) && /2,3 h/.test(l) && /08:30–21:15/.test(l)), text);
  assert.ok(lines.some((l) => /ter 29\/09/.test(l) && /0,1 h/.test(l) && /-/.test(l)), text);
  assert.match(text, /Plataforma B/);
});
