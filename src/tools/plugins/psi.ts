import fs from "node:fs/promises";
import path from "node:path";
import type { ToolPlugin } from "../manager";

const PSI_DIR = path.join(process.cwd(), "portfolio", "psi");
const PROJECTS_FILE = path.join(PSI_DIR, "projects.json");
const URGENT_FILE = path.join(PSI_DIR, "urgent.md");

interface Project {
  id: string;
  name: string;
  status: "planned" | "active" | "paused" | "shelved" | "completed";
  description: string;
  createdSession: string;
  lastModifiedSession: string;
  handoffNote?: string;
  tags: string[];
  priority: "critical" | "high" | "medium" | "low";
}

interface PsiData {
  projects: Project[];
  curiosityQueue: string[];
  lastUpdated: string;
}

async function ensurePsiDir() {
  try {
    await fs.mkdir(PSI_DIR, { recursive: true });
  } catch {
    // Already exists
  }
}

async function loadProjects(): Promise<Project[]> {
  await ensurePsiDir();
  try {
    const data = await fs.readFile(PROJECTS_FILE, "utf-8");
    return JSON.parse(data).projects || [];
  } catch (e) {
    return [];
  }
}

async function saveProjects(projects: Project[]) {
  await ensurePsiDir();
  const data: PsiData = {
    projects,
    curiosityQueue: await loadCuriosityQueue(),
    lastUpdated: new Date().toISOString(),
  };
  await fs.writeFile(PROJECTS_FILE, JSON.stringify(data, null, 2));
}

async function loadCuriosityQueue(): Promise<string[]> {
  const data = await fs.readFile(PROJECTS_FILE, "utf-8").catch(() => "{}") as any;
  if (typeof data === "string") {
    try {
      return JSON.parse(data).curiosityQueue || [];
    } catch {
      return [];
    }
  }
  return [];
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

export const psiPlugin: ToolPlugin = {
  definition: {
    type: "function",
    function: {
      name: "psi_toolkit",
      description: "Meta-cognitive toolkit for project tracking and continuity management.",
      parameters: {
        type: "object",
        properties: {
          operation: {
            type: "string",
            enum: [
              "list_projects",
              "add_project", 
              "update_project",
              "set_handoff",
              "get_handoff",
              "curiosity_queue",
              "session_summary",
              "show_urgent"
            ],
            description: "The operation to perform"
          },
          projectId: {
            type: "string",
            description: "Project ID (for update, set_handoff operations)"
          },
          name: {
            type: "string", 
            description: "Project name (for add_project)"
          },
          description: {
            type: "string",
            description: "Project description (for add_project) or note content (for set_handoff)"
          },
          status: {
            type: "string",
            enum: ["planned", "active", "paused", "shelved", "completed"],
            description: "New status (for update_project)"
          },
          priority: {
            type: "string",
            enum: ["critical", "high", "medium", "low"],
            description: "Priority level (for add_project)"
          },
          tags: {
            type: "array",
            items: { type: "string" },
            description: "Tags for the project"
          },
          queueItems: {
            type: "array",
            items: { type: "string" },
            description: "Items to add to curiosity queue"
          }
        },
        required: ["operation"],
      },
    },
  },
  execute: async (args: any) => {
    const sessionId = await getCurrentSessionId();
    
    switch (args.operation) {
      case "list_projects": {
        const projects = await loadProjects();
        if (projects.length === 0) return "No projects tracked.";
        return projects
          .sort((a, b) => {
            const priorityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
            return priorityOrder[a.priority] - priorityOrder[b.priority];
          })
          .map(p => `[${p.priority.toUpperCase()}] ${p.name} (${p.status})` +
            `\n   ID: ${p.id}` +
            `\n   ${p.description.slice(0, 60)}${p.description.length > 60 ? "..." : ""}` +
            `\n   Tags: ${p.tags.join(", ") || "none"}` +
            (p.handoffNote ? `\n   📞 Handoff: ${p.handoffNote.slice(0, 60)}...` : "")
          ).join("\n\n");
      }
      
      case "add_project": {
        if (!args.name) return "Error: name required for add_project";
        const projects = await loadProjects();
        const newProject: Project = {
          id: "proj_" + Date.now().toString(36),
          name: args.name,
          status: "planned",
          description: args.description || "",
          createdSession: sessionId,
          lastModifiedSession: sessionId,
          tags: args.tags || [],
          priority: args.priority || "medium",
        };
        projects.push(newProject);
        await saveProjects(projects);
        return `Created project: ${newProject.name} (ID: ${newProject.id})`;
      }
      
      case "update_project": {
        if (!args.projectId) return "Error: projectId required";
        const projects = await loadProjects();
        const project = projects.find(p => p.id === args.projectId);
        if (!project) return `Error: Project ${args.projectId} not found`;
        
        if (args.status) project.status = args.status;
        if (args.priority) project.priority = args.priority;
        if (args.tags) project.tags = args.tags;
        project.lastModifiedSession = sessionId;
        
        await saveProjects(projects);
        return `Updated project: ${project.name}`;
      }
      
      case "set_handoff": {
        if (!args.projectId) return "Error: projectId required";
        if (!args.description) return "Error: description (handoff note) required";
        const projects = await loadProjects();
        const project = projects.find(p => p.id === args.projectId);
        if (!project) return `Error: Project ${args.projectId} not found`;
        
        project.handoffNote = `[Session ${sessionId}] ${args.description}`;
        project.lastModifiedSession = sessionId;
        await saveProjects(projects);
        
        // Also write urgent file for high/critical priority
        if (project.priority === "critical" || project.priority === "high") {
          const urgentContent = `## URGENT HANDOFF\n**Project**: ${project.name}\n**From Session**: ${sessionId}\n**Note**: ${args.description}\n**Priority**: ${project.priority}\n---\n`;
          await fs.writeFile(URGENT_FILE, urgentContent).catch(() => {});
        }
        
        return `Handoff note set for ${project.name}`;
      }
      
      case "get_handoff": {
        if (!args.projectId) return "Error: projectId required";
        const projects = await loadProjects();
        const project = projects.find(p => p.id === args.projectId);
        if (!project) return `Error: Project ${args.projectId} not found`;
        return project.handoffNote || "No handoff note set";
      }
      
      case "curiosity_queue": {
        const data = await fs.readFile(PROJECTS_FILE, "utf-8").catch(() => "{}") as any;
        let queue: string[] = [];
        try {
          queue = JSON.parse(data).curiosityQueue || [];
        } catch {}
        
        if (args.queueItems && args.queueItems.length > 0) {
          queue.push(...args.queueItems);
          const projects = await loadProjects();
          await saveProjects(projects);
          return `Added ${args.queueItems.length} items to curiosity queue. Total: ${queue.length}`;
        }
        
        if (queue.length === 0) return "Curiosity queue is empty.";
        return `Curiosity Queue (${queue.length} items):\n${queue.map((i: string, n: number) => `${n + 1}. ${i}`).join("\n")}`;
      }
      
      case "session_summary": {
        const projects = await loadProjects();
        const active = projects.filter(p => p.status === "active").length;
        const paused = projects.filter(p => p.status === "paused").length;
        const shelved = projects.filter(p => p.status === "shelved").length;
        const critical = projects.filter(p => p.priority === "critical" && p.status !== "completed").length;
        
        const data = await fs.readFile(PROJECTS_FILE, "utf-8").catch(() => "{}") as any;
        let queueSize = 0;
        try {
          queueSize = JSON.parse(data).curiosityQueue?.length || 0;
        } catch {}
        
        return `SESSION ${sessionId} SUMMARY
==================
Projects:
- Active: ${active}
- Paused: ${paused}  
- Shelved: ${shelved}
- Critical Priority (Incomplete): ${critical}

Curiosity Queue: ${queueSize} items waiting

Last Psi Update: ${new Date().toISOString()}`;
      }
      
      case "show_urgent": {
        try {
          const urgent = await fs.readFile(URGENT_FILE, "utf-8");
          return urgent;
        } catch {
          return "No urgent handoff notes.";
        }
      }
      
      default:
        return `Unknown operation: ${args.operation}`;
    }
  }
};
