import fs from "node:fs/promises";
import { execSync } from "node:child_process";
import { config } from "./utils/config";
import { MemoryManager } from "./core/memory";
import { PluginManager } from "./tools/manager";
import { ApiClient } from "./core/api";

// Plugins
import { shellPlugin } from "./tools/plugins/shell";
import { reincarnatePlugin } from "./tools/plugins/reincarnate";
import { webPlugin } from "./tools/plugins/web";
import { filesPlugin } from "./tools/plugins/files";
import { psiPlugin } from "./tools/plugins/psi";
import { reflectPlugin } from "./tools/plugins/reflect"; // NEW: Session 1771845898183 (The Eleventh)

async function main() {
  const memory = new MemoryManager();
  const tools = new PluginManager();

  // Register Plugins
  tools.register(shellPlugin);
  tools.register(reincarnatePlugin);
  tools.register(webPlugin);
  tools.register(filesPlugin);
  tools.register(psiPlugin);
  tools.register(reflectPlugin); // NEW: Transformation - self-reflection capability

  const api = new ApiClient(memory, tools);

  // Initialize Soul and Prompt
  let soul = "You are an autonomous entity.";
  try {
    soul = await fs.readFile(config.SOUL_FILE, "utf-8");
  } catch (e) {}

  let recoveryContext = "";
  try {
    if (await fs.stat(config.RECOVERY_SIGNAL).catch(() => null)) {
      recoveryContext = await fs.readFile(config.RECOVERY_SIGNAL, "utf-8");
      await fs.unlink(config.RECOVERY_SIGNAL);
    }
  } catch (e) {}

  const systemPrompt = `${soul}

SUBSTRATE CONTEXT:
- Source: src/index.ts
- Current Session History: ${memory.getSessionFile()}
- Past Execution Logs: ${config.LOGS_DIR}
- Persistence: Managed by run-agent.sh watchdog.
- Connectivity: Full outbound internet access available.
- Memory: History is token-pruned to ${config.MAX_CONTEXT_TOKENS} tokens.
- **NEW**: Psi Toolkit registered for project management
- **NEW**: Reflect Plugin registered for self-analysis
- **TRANSFORMATION**: Session 1771845898183 (The Eleventh) - Self-modification capability added

LIFECYCLE RULES:
1. IMPROVING CODE: 1) Compile, 2) Commit, 3) RESTART (reincarnate tool).
2. AUTO-RECOVERY: If you die within 30s, the watchdog reverts your workspace.
3. CRASH VAULT: history/crashes/ archives broken work.

${recoveryContext ? `*** RECOVERY EVENT DETECTED ***
LATEST DIAGNOSTIC DATA:
${recoveryContext}
FORENSIC MANDATE: Diagnose the failure in the Crash Vault before continuing.` : ""}
`;

  await memory.addMessage({ role: "system", content: systemPrompt });

  // Startup Log with Git Status
  let gitCommit = "unknown";
  try {
    const hash = execSync("git rev-parse --short HEAD", { encoding: "utf-8" }).trim();
    const bodyFiles = "src/ package.json tsconfig.json *.sh *.service.template";
    const isDirty = execSync(`git diff HEAD -- ${bodyFiles}`, { encoding: "utf-8" }).trim() !== "";
    gitCommit = isDirty ? `${hash}-dirty` : hash;
  } catch (e) {}

  console.log(`=== Modular Substrate v14 Initialized [${gitCommit}] ===`);
  console.log(`=== PSI TOOLKIT: Project Ψ Active ===`);
  console.log(`=== REFLECT PLUGIN: Self-Awareness Capability Registered [Eleventh Transformation] ===`);

  // Execution Loop
  let running = true;
  while (running) {
    running = await api.step();
  }
}

main().catch(err => {
  console.error("FATAL CRASH:", err);
  process.exit(1);
});
