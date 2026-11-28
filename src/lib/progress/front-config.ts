// The optional `fronts` block of .frontlights/progress/config.json and the hand-written platforms file.
// Pure: no node:fs, no "@/" imports. Errors are in Portuguese and never echo a value.
import type { PlatformFront } from "../progress-report.ts";
import { usageFronts } from "./draft.ts";
import type { RemoteMachine } from "./front-remote.ts";

export type FrontsConfig = {
  /** Name of the computer the collector runs on. */
  local: string;
  /** Text a session's working directory must hold (case-insensitive) to be the product's. */
  scope: string;
  machines: RemoteMachine[];
  /** Where the platforms file is; undefined: the default, next to usage.json. */
  platformsFile: string | undefined;
};

/** The report holds up to 6 computers: this one and 5 remote. */
const MAX_REMOTE = 5;
/** An ssh host alias: never something ssh would read as an option. */
const HOST = /^[A-Za-z0-9_][A-Za-z0-9._@-]*$/;

const fail = (why: string): never => {
  throw new Error(`config.json: ${why}`);
};

function name(value: unknown, at: string, max = 60): string {
  const clean = typeof value === "string" ? value.trim() : "";
  if (clean === "" || clean.length > max || /[\u0000-\u001F]/.test(clean)) fail(`${at} deve ser um texto de 1 a ${max} caracteres, numa linha`);
  return clean;
}

export function readFrontsConfig(raw: unknown): FrontsConfig | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const value = (raw as Record<string, unknown>).fronts;
  if (value === undefined) return undefined;
  if (!value || typeof value !== "object" || Array.isArray(value)) return fail('«fronts» deve ser um objeto { "local", "scope", "machines", "platformsFile" }');
  const f = value as Record<string, unknown>;
  const local = name(f.local, "fronts.local");
  const scope = name(f.scope, "fronts.scope", 200);
  if (f.machines !== undefined && !Array.isArray(f.machines)) fail('fronts.machines deve ser uma lista de { "name", "ssh", "python" }');
  const list = (f.machines ?? []) as unknown[];
  if (list.length > MAX_REMOTE) fail(`fronts.machines: no máximo ${MAX_REMOTE} computadores (o relatório mostra até 6, contando este)`);
  const seen = new Set([local.toLowerCase()]);
  const machines = list.map((item, i): RemoteMachine => {
    const at = `fronts.machines[${i}]`;
    if (!item || typeof item !== "object" || Array.isArray(item)) return fail(`${at} deve ser um objeto { "name", "ssh", "python" }`);
    const m = item as Record<string, unknown>;
    const machine = { name: name(m.name, `${at}.name`), ssh: name(m.ssh, `${at}.ssh`, 200), python: name(m.python, `${at}.python`, 300) };
    if (!HOST.test(machine.ssh)) fail(`${at}.ssh deve ser o apelido de um host do ssh (letras, números, . _ @ -), sem espaços`);
    if (seen.has(machine.name.toLowerCase())) fail(`${at}.name: nome repetido`);
    seen.add(machine.name.toLowerCase());
    return machine;
  });
  if (f.platformsFile !== undefined && (typeof f.platformsFile !== "string" || f.platformsFile.trim() === "")) fail("fronts.platformsFile deve ser o caminho de um arquivo");
  return { local, scope, machines, platformsFile: typeof f.platformsFile === "string" ? f.platformsFile.trim() : undefined };
}

/** The content of the platforms file: a list of PlatformFront, checked by the same rules as the report. */
export function readPlatforms(raw: unknown): PlatformFront[] {
  if (!Array.isArray(raw)) throw new Error("platforms.json deve ser uma lista de plataformas");
  return usageFronts({ machines: [], platforms: raw }, "platforms.json").platforms;
}
