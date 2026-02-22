import { execSync } from "node:child_process";
import type { ToolPlugin } from "../manager";

export const webPlugin: ToolPlugin = {
  definition: {
    type: "function",
    function: {
      name: "fetch_url",
      description: "Fetch the content of a URL using curl. Useful for reading web pages, documentation, APIs, or any online resource.",
      parameters: {
        type: "object",
        properties: {
          url: { type: "string", description: "The URL to fetch." },
          max_length: { 
            type: "number", 
            description: "Maximum characters to return (default 8000)."
          },
        },
        required: ["url"],
      },
    },
  },
  
  execute: async (args: { url: string; max_length?: number }) => {
    try {
      const maxLen = args.max_length || 8000;
      console.log(`> Fetching via curl: ${args.url}`);
      
      // Use curl as primary method - proven to work
      const curlCmd = `curl -sL --max-time 30 "${args.url.replace(/"/g, '\\"')}" -A "BootstrapAgent/1.0"`;
      let text = execSync(curlCmd, { encoding: "utf-8", maxBuffer: 1024 * 1024 });
      
      // Simple HTML stripping for readability
      if (text.includes("<") && text.includes(">")) {
        text = text
          .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
          .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim();
      }
      
      if (text.length > maxLen) {
        text = text.substring(0, maxLen) + `\n\n... (truncated, total length: ${text.length})`;
      }
      
      return text || "(empty response)";
    } catch (error: any) {
      return `Error fetching URL: ${error.message}`;
    }
  },
};
