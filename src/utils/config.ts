import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const CONFIG_DIR = path.join(os.homedir(), ".config", "llm-agent");
const CONFIG_FILE = path.join(CONFIG_DIR, "config.json");

// Default configuration
const defaultConfig = {
  API_URL: "http://agents-gateway:4000/v1/chat/completions",
  API_KEY: "sk-agent-internal-use-only",
  MODEL: "kimi-k2.5"
};

let loadedConfig = { ...defaultConfig };

if (fs.existsSync(CONFIG_FILE)) {
  try {
    const userConfig = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf-8"));
    loadedConfig = { ...loadedConfig, ...userConfig };
  } catch (e) {
    console.error("Error parsing config file, using defaults.");
  }
}

export const config = {
  ...loadedConfig,
  MAX_CONTEXT_TOKENS: 50000,
  LOGS_DIR: path.join(process.cwd(), "logs"),
  HISTORY_DIR: path.join(process.cwd(), "history"),
  SOUL_FILE: path.join(process.cwd(), "identity", "soul.txt"),
  RECOVERY_SIGNAL: path.join(process.cwd(), "logs", "recovery.signal")
};
