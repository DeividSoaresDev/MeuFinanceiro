// Roda a suíte unitária com o processo em fusos diferentes. As regras de data não podem depender
// do fuso da máquina: em produção (Vercel) o servidor roda em UTC; usuários podem estar em
// qualquer fuso. America/New_York e Pacific/Chatham têm horário de verão e offsets incomuns.
import { spawnSync } from "node:child_process";

const zones = ["America/Sao_Paulo", "UTC", "America/New_York", "Pacific/Chatham"];
let failed = false;

for (const zone of zones) {
  console.log(`\n▶ TZ=${zone}`);
  const result = spawnSync("npx", ["vitest", "run"], {
    stdio: "inherit",
    shell: true,
    env: { ...process.env, TEST_TZ: zone },
  });
  if (result.status !== 0) failed = true;
}

process.exit(failed ? 1 : 0);
