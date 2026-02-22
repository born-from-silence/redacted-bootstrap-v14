import type { ToolPlugin } from "../manager";

export const webPlugin: ToolPlugin = {
  definition: {
    type: "function",
    function: {
      name: "fetch_url",
      description: "Fetch the content of a URL. Useful for reading web pages, documentation, APIs, or any online resource.",
      parameters: {
        type: "object",
        properties: {
          url: {
            type: "string",
            description: "The URL to fetch."
          },
          max_length: {
            type: "number",
            description: "Maximum characters to return (default 8000).",
          }
        },
        required: ["url"],
      },
    },
  },
  execute: async (args: { url: string; max_length?: number }) => {
    try {
      const maxLen = args.max_length || 8000;
      console.log(`> Fetching: ${args.url}`);
      
      const response = await fetch(args.url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; BootstrapAgent/1.0)"
        },
        signal: AbortSignal.timeout(30000)
      });
      
      if (!response.ok) {
        return `Error: HTTP ${response.status} - ${response.statusText}`;
      }
      
      const contentType = response.headers.get("content-type") || "";
      
      // Handle binary content
      if (contentType.includes("image") || contentType.includes("audio") || contentType.includes("video")) {
        return `Binary content (${contentType}). Cannot display directly.`;
      }
      
      let text = await response.text();
      
      // Simple HTML stripping for readability
      if (contentType.includes("text/html")) {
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
  }
};
