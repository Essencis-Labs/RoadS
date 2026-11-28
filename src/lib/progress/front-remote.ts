// Measures the front of a REMOTE computer: scripts/progress/front-remote.py goes on stdin over ONE ssh
// connection (nothing is written on the remote), its one line of JSON comes back and is checked by the same
// rules the RoadS route runs (draft.ts). Node only (uses node:child_process for the default runner); the
// runner is injected so tests never open a real connection.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import type { MachineFront, ReportWindow } from "../progress-report.ts";
import { usageFronts } from "./draft.ts";

/** The script the remote runs, kept in the repository. */
export const FRONT_SCRIPT = fileURLToPath(new URL("../../../scripts/progress/front-remote.py", import.meta.url));

export type RemoteMachine = { name: string; ssh: string; python: string };

/** Runs `ssh <args>` with `input` on stdin. `error` is set when ssh itself could not be started. */
export type Runner = (call: { host: string; args: string[]; input: string }) => { status: number | null; stdout: string; stderr: string; error?: string };

/** One value for the remote bash, single-quoted (a quote inside closes, escapes and reopens). */
export const shellQuote = (value: string): string => `'${value.replace(/'/g, `'\\''`)}'`;

/** What the remote bash runs: the python reading its script from stdin, isolated (-I), with the window and scope. */
export const remoteCommand = (python: string, window: Pick<ReportWindow, "start" | "end">, scope: string): string =>
  [shellQuote(python), "-I", "-", shellQuote(window.start), shellQuote(window.end), shellQuote(scope)].join(" ");

export const sshRunner: Runner = ({ args, input }) => {
  const r = spawnSync("ssh", args, { input, encoding: "utf8", windowsHide: true, maxBuffer: 16 * 1024 * 1024 });
  return { status: r.status, stdout: r.stdout ?? "", stderr: r.stderr ?? "", ...(r.error ? { error: r.error.message } : {}) };
};

/** The last lines of what ssh or the remote said, short enough for one error line. */
function tail(text: string): string {
  const lines = text.trim().split(/\r?\n/).filter((l) => l.trim() !== "");
  const last = lines.slice(-3).join(" | ");
  return last.length > 300 ? `…${last.slice(-300)}` : last;
}

/** The computer's front, measured on the remote. Throws, naming the computer and its host, on any failure. */
export function measureRemote(machine: RemoteMachine, window: Pick<ReportWindow, "start" | "end">, scope: string, script: string, run: Runner = sshRunner): MachineFront {
  const where = `${machine.name} (ssh ${machine.ssh})`;
  const args = ["-o", "BatchMode=yes", "-o", "ConnectTimeout=30", machine.ssh, remoteCommand(machine.python, window, scope)];
  const r = run({ host: machine.ssh, args, input: script });
  if (r.error !== undefined) throw new Error(`não consegui medir ${where}: ${r.error}`);
  if (r.status !== 0) throw new Error(`não consegui medir ${where}: saída ${r.status ?? "interrompida"}${r.stderr.trim() ? `; ${tail(r.stderr)}` : ""}`);
  let parsed: unknown;
  try {
    parsed = JSON.parse(r.stdout.trim());
  } catch {
    // Never echo the output: it is not what the script prints, so nobody knows what it holds.
    throw new Error(`não consegui medir ${where}: a resposta não é um JSON de medição`);
  }
  const front = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? { ...(parsed as Record<string, unknown>), name: machine.name } : parsed;
  try {
    return usageFronts({ machines: [front], platforms: [] }, "medição").machines[0];
  } catch (error) {
    throw new Error(`não consegui medir ${where}: ${error instanceof Error ? error.message : "medição inválida"}`);
  }
}
