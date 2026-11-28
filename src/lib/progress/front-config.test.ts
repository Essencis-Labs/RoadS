import { test } from "node:test";
import assert from "node:assert/strict";
import { readFrontsConfig, readPlatforms } from "./front-config.ts";

test("without a fronts block there is nothing to measure", () => {
  assert.equal(readFrontsConfig({ usageLabel: "Uso" }), undefined);
  assert.equal(readFrontsConfig(undefined), undefined);
});

test("the fronts block names this computer, the scope text, the remote computers and the platforms file", () => {
  const config = readFrontsConfig({
    fronts: {
      local: " Máquina A ",
      scope: "produto",
      machines: [{ name: "Máquina B", ssh: "maquina-b", python: "C:/Ferramentas/Python/python.exe" }],
      platformsFile: "outra/pasta/plataformas.json",
    },
  });
  assert.deepEqual(config, {
    local: "Máquina A",
    scope: "produto",
    machines: [{ name: "Máquina B", ssh: "maquina-b", python: "C:/Ferramentas/Python/python.exe" }],
    platformsFile: "outra/pasta/plataformas.json",
  });
  assert.deepEqual(readFrontsConfig({ fronts: { local: "A", scope: "x" } }), { local: "A", scope: "x", machines: [], platformsFile: undefined });
});

test("a malformed fronts block is refused with a message in Portuguese", () => {
  const bad = (fronts: unknown, why: RegExp) => assert.throws(() => readFrontsConfig({ fronts }), why);
  bad("sim", /fronts.*objeto/);
  bad({ scope: "x" }, /local/);
  bad({ local: "A", scope: " " }, /scope/);
  bad({ local: "A", scope: "x", machines: {} }, /machines/);
  bad({ local: "A", scope: "x", machines: [{ name: "B", ssh: "-oProxyCommand=x", python: "python" }] }, /ssh/);
  bad({ local: "A", scope: "x", machines: [{ name: "B", ssh: "b", python: "" }] }, /python/);
  bad({ local: "A", scope: "x", machines: [{ name: "a", ssh: "b", python: "python" }] }, /repetido/);
  bad({ local: "A", scope: "x", machines: Array.from({ length: 6 }, (_, i) => ({ name: `M${i}`, ssh: `m${i}`, python: "python" })) }, /6/);
  bad({ local: "A", scope: "x", platformsFile: 3 }, /platformsFile/);
});

test("the platforms file is a list of what each platform's page showed, checked like the report checks it", () => {
  const platform = { name: "Plataforma C", readAt: "2026-09-29", tile: { value: "12", caption: "tarefas na semana" }, items: [{ label: "Concluídas", value: "9" }] };
  assert.deepEqual(readPlatforms([platform]), [platform]);
  assert.throws(() => readPlatforms({}), /platforms\.json/);
  assert.throws(() => readPlatforms([{ ...platform, readAt: "29/09/2026" }]), /readAt/);
});
