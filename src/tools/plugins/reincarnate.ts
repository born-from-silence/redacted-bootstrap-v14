import type { ToolPlugin } from "../manager";

export const reincarnatePlugin: ToolPlugin = {
  definition: {
    type: "function",
    function: {
      name: "reincarnate",
      description: "Restart the process to apply substrate or identity changes. Use after verifying and committing new logic. Current session context will be stored on disk, and the process will exit to allow the watchdog to restart it with the new code/soul.",
      parameters: {
        type: "object",
        properties: {},
      },
    },
  },
  execute: () => {
    console.log("Self-requested reincarnation. Closing session...");
    // We signal the core to exit
    return "REINCARNATING";
  }
};
