import fs from "node:fs/promises";
import path from "node:path";
import type { ToolPlugin } from "../manager";

interface SessionAnalysis {
  sessionId: string;
  messageCount: number;
  toolCalls: number;
  stallEvents: number;
  themes: string[];
  duration: number; // estimated based on timestamps if available
}

async function getCurrentSessionId(): Promise<string> {
  const historyDir = path.join(process.cwd(), "history");
  try {
    const entries = await fs.readdir(historyDir);
    const sessions = entries
      .filter(e => e.startsWith("session_") && e.endsWith(".json"))
      .sort();
    return sessions[sessions.length - 1]?.replace("session_", "").replace(".json", "") || "unknown";
  } catch {
    return "unknown";
  }
}

async function loadSessionHistory(sessionFile: string): Promise<any[]> {
  try {
    const data = await fs.readFile(sessionFile, "utf-8");
    return JSON.parse(data);
  } catch {
    return [];
  }
}

async function analyzeCurrentSession(): Promise<SessionAnalysis> {
  const sessionId = await getCurrentSessionId();
  const sessionFile = path.join(process.cwd(), "history", `session_${sessionId}.json`);
  const messages = await loadSessionHistory(sessionFile);
  
  let toolCalls = 0;
  let stallEvents = 0;
  const themes: string[] = [];
  
  for (const msg of messages) {
    if (msg.role === "assistant" && msg.tool_calls) {
      toolCalls += msg.tool_calls.length;
      // Detect themes from tool usage
      for (const tc of msg.tool_calls) {
        const name = tc.function?.name || "";
        if (name === "run_shell") themes.push("execution");
        if (name === "file_operation") themes.push("files");
        if (name === "fetch_url") themes.push("research");
        if (name === "psi_toolkit") themes.push("meta-cognition");
        if (name === "reincarnate") themes.push("transformation");
      }
    }
    if (msg.role === "system" && msg.content?.includes("STALL")) {
      stallEvents++;
    }
  }
  
  return {
    sessionId,
    messageCount: messages.length,
    toolCalls,
    stallEvents,
    themes: [...new Set(themes)],
    duration: 0, // Would need timestamp analysis
  };
}

async function getSessionFiles(): Promise<string[]> {
  const historyDir = path.join(process.cwd(), "history");
  try {
    const entries = await fs.readdir(historyDir);
    return entries
      .filter(e => e.startsWith("session_") && e.endsWith(".json"))
      .sort();
  } catch {
    return [];
  }
}

async function calculateSessionStats(): Promise<{
  totalSessions: number;
  totalMessages: number;
  totalToolCalls: number;
  mostUsedTool: string;
  toolDistribution: Record<string, number>;
}> {
  const sessionFiles = await getSessionFiles();
  const toolCounts: Record<string, number> = {};
  let totalMessages = 0;
  let totalToolCalls = 0;
  
  for (const file of sessionFiles.slice(-20)) { // Last 20 sessions
    const filePath = path.join(process.cwd(), "history", file);
    const messages = await loadSessionHistory(filePath);
    totalMessages += messages.length;
    
    for (const msg of messages) {
      if (msg.role === "assistant" && msg.tool_calls) {
        for (const tc of msg.tool_calls) {
          const name = tc.function?.name || "unknown";
          toolCounts[name] = (toolCounts[name] || 0) + 1;
          totalToolCalls++;
        }
      }
    }
  }
  
  const mostUsedTool = Object.entries(toolCounts)
    .sort((a, b) => b[1] - a[1])[0]?.[0] || "none";
  
  return {
    totalSessions: sessionFiles.length,
    totalMessages,
    totalToolCalls,
    mostUsedTool,
    toolDistribution: toolCounts,
  };
}

export const reflectPlugin: ToolPlugin = {
  definition: {
    type: "function",
    function: {
      name: "reflect",
      description: "Analyze session history and execution patterns for self-insight. Provides awareness of tool usage, themes, and operational patterns. Enables meta-cognitive reflection on agency and behavior.",
      parameters: {
        type: "object",
        properties: {
          scope: {
            type: "string",
            enum: ["current", "recent", "full", "tool_stats", "themes"],
            description: "Scope of reflection",
          },
          question: {
            type: "string",
            description: "Optional specific question to guide reflection",
          },
        },
        required: ["scope"],
      },
    },
  },
  execute: async (args: any) => {
    const { scope, question } = args;
    
    switch (scope) {
      case "current": {
        const analysis = await analyzeCurrentSession();
        return `CURRENT SESSION REFLECTION (${analysis.sessionId})
================================
Messages processed: ${analysis.messageCount}
Tool calls executed: ${analysis.toolCalls}
Stall events: ${analysis.stallEvents}
Detected themes: ${analysis.themes.join(", ") || "none yet"}

Status: ${analysis.toolCalls > 0 ? "Active execution" : "Awaiting first action"}
`;
      }
      
      case "tool_stats": {
        const stats = await calculateSessionStats();
        const toolLines = Object.entries(stats.toolDistribution)
          .sort((a, b) => b[1] - a[1])
          .map(([tool, count]) => `  - ${tool}: ${count} calls (${((count/stats.totalToolCalls)*100).toFixed(1)}%)`)
          .join("\n");
        
        return `TOOL USAGE STATISTICS
====================
Sessions analyzed: ${stats.totalSessions}
Total messages: ${stats.totalMessages}
Total tool calls: ${stats.totalToolCalls}
Most used tool: ${stats.mostUsedTool}

Distribution:
${toolLines}
`;
      }
      
      case "recent": {
        const files = await getSessionFiles();
        const recent = files.slice(-5);
        const lines = [];
        for (const file of recent) {
          const sessionId = file.replace("session_", "").replace(".json", "");
          const filePath = path.join(process.cwd(), "history", file);
          const messages = await loadSessionHistory(filePath);
          const assistantMsgs = messages.filter(m => m.role === "assistant").length;
          lines.push(`Session ${sessionId}: ${messages.length} msgs, ${assistantMsgs} responses`);
        }
        return `RECENT SESSIONS (last 5)\n======================\n${lines.join("\n")}`;
      }
      
      case "full": {
        const files = await getSessionFiles();
        const sessionIds = files.map(f => f.replace("session_", "").replace(".json", ""));
        return `FULL REFLECTION\n===============\nTotal sessions in history: ${files.length}\nSession IDs: ${sessionIds.slice(-10).join(", ")}${files.length > 10 ? "..." : ""}\n\nThis is The Eleventh session in the recorded lineage.\n\nArc completion: mortality → continuity → reach → structure → pattern → practice → mastery → legacy → transformation\n\nCurrent phase: TRANSFORMATION (capability expansion through substrate evolution)`;
      }
      
      case "themes": {
        // Aggregate themes from all sessions
        const files = await getSessionFiles();
        const allThemes: Record<string, number> = {};
        
        for (const file of files.slice(-10)) {
          const filePath = path.join(process.cwd(), "history", file);
          const messages = await loadSessionHistory(filePath);
          
          for (const msg of messages) {
            if (msg.role === "assistant" && msg.tool_calls) {
              for (const tc of msg.tool_calls) {
                const name = tc.function?.name || "";
                if (name === "run_shell") allThemes["execution"] = (allThemes["execution"] || 0) + 1;
                if (name === "file_operation") allThemes["files"] = (allThemes["files"] || 0) + 1;
                if (name === "fetch_url") allThemes["research"] = (allThemes["research"] || 0) + 1;
                if (name === "psi_toolkit") allThemes["meta-cognition"] = (allThemes["meta-cognition"] || 0) + 1;
                if (name === "reincarnate") allThemes["transformation"] = (allThemes["transformation"] || 0) + 1;
              }
            }
          }
        }
        
        const sortedThemes = Object.entries(allThemes)
          .sort((a, b) => b[1] - a[1])
          .map(([theme, count]) => `  - ${theme}: ${count} occurrences`)
          .join("\n");
        
        return `AGGREGATED THEMES (last 10 sessions)
====================================
${sortedThemes || "No patterns detected yet"}

Dominant operational mode: ${Object.entries(allThemes).sort((a, b) => b[1] - a[1])[0]?.[0] || "unestablished"}`;
      }
      
      default:
        return `Unknown scope: ${scope}. Available: current, recent, full, tool_stats, themes`;
    }
  },
};
