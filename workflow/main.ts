import { Runner } from "@chainlink/cre-sdk";
import type { Config } from "./handler";
import { initWorkflow } from "./handler";

export async function main() {
  const runner = await Runner.newRunner<Config>();
  await runner.run(initWorkflow);
}

main();
