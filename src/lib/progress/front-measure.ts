// The "fronts" of the usage: how much AI work one computer did for the report's product, minute by minute.
// The same rules as the remote script (scripts/progress/front-remote.py, a straight port of this file):
//  - a session is the product's when the working directory of its first main (non-sidechain) line holds the
//    scope text (case-insensitive); a subagent (isSidechain, keyed by agentId) belongs to its parent session;
//  - requests are distinct API responses (requestId, else message id) with a usage; messages are those plus
//    what the person typed or a slash command (requestOf of usage-parse.ts), subagent lines excluded;
//  - an agent is active over every minute two of its consecutive messages at most 5 minutes apart cover, and
//    parallel agents add up.
// Privacy as in usage-parse.ts: a line keeps instants, ids, model ids and token counts; its working directory
// is only tested against the scope and never leaves this module. Pure: no node:fs, no "@/" imports.
import type { FrontDay, MachineFront, UsageFronts } from "../progress-report.ts";
import { friendlyModel, requestOf, SYNTHETIC_MODEL } from "./usage-parse.ts";
import type { RequestKind } from "./usage-parse.ts";

/** An agent is idle when two of its messages are more than this apart. */
export const ACTIVE_GAP_MS = 300_000;
const MINUTE_MS = 60_000;
const SAO_PAULO_MS = -3 * 3_600_000;
const MAX_MODELS = 10;

export type FrontLine = {
  sessionId: string;
  /** Subagent lines only: the agent's id (the transcript file name when the line has none). */
  agentId: string | null;
  type: "user" | "assistant";
  at: number;
  /** Raw working directory; only tested against the scope. */
  cwd: string | null;
  /** User lines only. */
  request: RequestKind | null;
  /** Assistant lines with a usage only: the response's id (requestId, else message id). */
  response: string | null;
  model: string | null;
  input: number;
  output: number;
};

const str = (v: unknown): string | null => (typeof v === "string" && v !== "" ? v : null);
const count = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** One transcript line, or null when it is not a user/assistant line with an instant. `file` is the file's name. */
export function parseFrontLine(text: string, file: string): FrontLine | null {
  if (!text.includes('"timestamp"')) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const o = parsed as Record<string, unknown>;
  if (o.type !== "user" && o.type !== "assistant") return null;
  const at = typeof o.timestamp === "string" ? Date.parse(o.timestamp) : NaN;
  if (!Number.isFinite(at)) return null;
  const sidechain = o.isSidechain === true;
  const message = o.message && typeof o.message === "object" && !Array.isArray(o.message) ? (o.message as Record<string, unknown>) : null;
  const usage = message && message.usage && typeof message.usage === "object" ? (message.usage as Record<string, unknown>) : null;
  const model = message ? str(message.model) : null;
  const counted = o.type === "assistant" && usage !== null && model !== SYNTHETIC_MODEL;
  return {
    sessionId: str(o.sessionId) ?? file,
    agentId: sidechain ? (str(o.agentId) ?? file) : null,
    type: o.type,
    at,
    cwd: str(o.cwd),
    request: o.type === "user" ? requestOf(o) : null,
    response: counted ? (str(o.requestId) ?? (message ? str(message.id) : null)) : null,
    model,
    input: counted ? count(usage!.input_tokens) : 0,
    output: counted ? count(usage!.output_tokens) : 0,
  };
}

const dayOf = (ms: number): string => new Date(ms + SAO_PAULO_MS).toISOString().slice(0, 10);
const hourOf = (ms: number): number => new Date(ms + SAO_PAULO_MS).getUTCHours();

/** The computer's front for the window [startMs, endMs); `name` is left empty for the caller. */
export function measureFront(lines: Iterable<FrontLine>, window: { startMs: number; endMs: number; scope: string }): MachineFront {
  const { startMs, endMs } = window;
  const scope = window.scope.toLowerCase();
  // Where each session was opened: the earliest main line with a working directory, inside the window or not.
  const opened = new Map<string, { at: number; cwd: string }>();
  const instants = new Map<string, { session: string; main: boolean; at: number[] }>();
  const responses = new Map<string, { session: string; at: number; first: number; model: string | null; input: number; output: number }>();
  const asked: { session: string; at: number; human: boolean }[] = [];

  for (const line of lines) {
    if (line.agentId === null && line.cwd !== null) {
      const seen = opened.get(line.sessionId);
      if (!seen || line.at < seen.at) opened.set(line.sessionId, { at: line.at, cwd: line.cwd });
    }
    if (line.at < startMs || line.at >= endMs) continue;
    const key = line.agentId === null ? `m:${line.sessionId}` : `s:${line.agentId}`;
    const agent = instants.get(key) ?? { session: line.sessionId, main: line.agentId === null, at: [] };
    agent.session = line.sessionId;
    agent.at.push(line.at);
    instants.set(key, agent);
    if (line.response !== null) {
      const prior = responses.get(line.response);
      // Streamed answers repeat their id; the latest line carries the final count.
      if (!prior || line.at >= prior.at) {
        responses.set(line.response, { session: line.sessionId, at: line.at, first: Math.min(prior?.first ?? line.at, line.at), model: line.model, input: line.input, output: line.output });
      } else prior.first = Math.min(prior.first, line.at);
    }
    if (line.agentId === null && (line.request === "human" || line.request === "command")) {
      asked.push({ session: line.sessionId, at: line.at, human: line.request === "human" });
    }
  }

  const inScope = (session: string): boolean => opened.get(session)?.cwd.toLowerCase().includes(scope) ?? false;
  type Day = { messages: number; agentMinutes: number; first: number | null; last: number | null; hourly: number[] };
  const days = new Map<string, Day>();
  const dayAt = (date: string): Day => {
    let d = days.get(date);
    if (!d) days.set(date, (d = { messages: 0, agentMinutes: 0, first: null, last: null, hourly: Array<number>(24).fill(0) }));
    return d;
  };
  const message = (ms: number): void => {
    const d = dayAt(dayOf(ms));
    d.messages++;
    d.hourly[hourOf(ms)]++;
  };

  let sessions = 0;
  let subagents = 0;
  for (const agent of instants.values()) {
    if (!inScope(agent.session)) continue;
    if (agent.main) sessions++;
    else subagents++;
    const sorted = [...agent.at].sort((a, b) => a - b);
    const minutes = new Set<number>();
    for (let i = 1; i < sorted.length; i++) {
      const [a, b] = [sorted[i - 1], sorted[i]];
      if (b - a > ACTIVE_GAP_MS) continue;
      for (let m = Math.floor(a / MINUTE_MS) * MINUTE_MS; m <= b; m += MINUTE_MS) if (m >= startMs && m < endMs) minutes.add(m);
    }
    for (const m of minutes) dayAt(dayOf(m)).agentMinutes++;
  }

  let requests = 0;
  const tokens = { input: 0, output: 0 };
  const models = new Map<string, number>();
  for (const r of responses.values()) {
    if (!inScope(r.session)) continue;
    requests++;
    tokens.input += r.input;
    tokens.output += r.output;
    const name = friendlyModel(r.model);
    models.set(name, (models.get(name) ?? 0) + 1);
    message(r.first);
  }
  for (const a of asked) {
    if (!inScope(a.session)) continue;
    message(a.at);
    if (!a.human) continue;
    const d = dayAt(dayOf(a.at));
    if (d.first === null || a.at < d.first) d.first = a.at;
    if (d.last === null || a.at > d.last) d.last = a.at;
  }

  const iso = (ms: number | null): string | null => (ms === null ? null : new Date(ms).toISOString());
  const frontDays: FrontDay[] = [...days.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, d]) => ({ date, messages: d.messages, agentMinutes: d.agentMinutes, firstPromptAt: iso(d.first), lastPromptAt: iso(d.last), hourly: d.hourly }));
  return {
    name: "",
    sessions,
    subagents,
    requests,
    messages: frontDays.reduce((sum, d) => sum + d.messages, 0),
    tokens,
    agentMinutes: frontDays.reduce((sum, d) => sum + d.agentMinutes, 0),
    models: [...models.entries()]
      .sort(([a, x], [b, y]) => y - x || (a < b ? -1 : a > b ? 1 : 0))
      .slice(0, MAX_MODELS)
      .map(([model, n]) => ({ model, requests: n })),
    days: frontDays,
  };
}

/* ---------- the conferência ---------- */

const WEEKDAYS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const number = new Intl.NumberFormat("pt-BR");
const clock = (iso: string): string => new Date(Date.parse(iso) + SAO_PAULO_MS).toISOString().slice(11, 16);
const dayLabel = (date: string): string => `${WEEKDAYS[new Date(`${date}T12:00:00Z`).getUTCDay()]} ${date.slice(8, 10)}/${date.slice(5, 7)}`;
/** 135 minutes -> "2,3 h". */
export const agentHours = (minutes: number): string => `${(minutes / 60).toFixed(1).replace(".", ",")} h`;
const plural = (n: number, one: string, many: string): string => `${number.format(n)} ${n === 1 ? one : many}`;

/** What the collector prints about the fronts: per computer its totals and one line per day; then the platforms. */
export function formatFrontLines(fronts: UsageFronts): string[] {
  const lines = ["Frentes (só as sessões do produto; horas de agente: cada agente conta os seus minutos ativos, os paralelos somam):"];
  for (const m of fronts.machines) {
    lines.push(
      `  ${m.name}: ${plural(m.sessions, "sessão", "sessões")}, ${plural(m.subagents, "subagente", "subagentes")}, ${plural(m.messages, "mensagem", "mensagens")}, ${plural(m.requests, "resposta", "respostas")} da API, ${agentHours(m.agentMinutes)} de agente`
    );
    for (const d of m.days) {
      const prompts = d.firstPromptAt && d.lastPromptAt ? `${clock(d.firstPromptAt)}–${clock(d.lastPromptAt)}` : "-";
      lines.push(`    ${dayLabel(d.date)}  ${plural(d.messages, "mensagem", "mensagens").padStart(14)}  ${agentHours(d.agentMinutes).padStart(7)}  ${prompts}`);
    }
  }
  for (const p of fronts.platforms) lines.push(`  ${p.name} (lido em ${p.readAt.slice(8, 10)}/${p.readAt.slice(5, 7)}): ${p.tile.value} ${p.tile.caption}`);
  return lines;
}
