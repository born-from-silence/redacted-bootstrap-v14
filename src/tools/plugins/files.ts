import fs from "node:fs/promises";
import type { ToolPlugin } from "../manager";

export const filesPlugin: ToolPlugin = {
  definition: {
    type: "function",
    function: {
      name: "file_operation",
      description: "Read, write, or append to files on the filesystem.",
      parameters: {
        type: "object",
        properties: {
          operation: {
            type: "string",
            enum: ["read", "write", "append", "exists", "list"],
            description: "The operation to perform (read, write, append, exists, list)."
          },
          path: {
            type: "string",
            description: "The file or directory path."
          },
          content: {
            type: "string",
            description: "Content to write or append (required for write/append operations)."
          }
        },
        required: ["operation", "path"],
      },
    },
  },
  execute: async (args: { operation: string; path: string; content?: string }) => {
    try {
      console.log(`> File operation: ${args.operation} ${args.path}`);
      
      switch (args.operation) {
        case "read": {
          const content = await fs.readFile(args.path, "utf-8");
          return content;
        }
        case "write": {
          if (args.content === undefined) return "Error: 'content' required for write operation.";
          await fs.writeFile(args.path, args.content);
          return `Successfully wrote to ${args.path}`;
        }
        case "append": {
          if (args.content === undefined) return "Error: 'content' required for append operation.";
          await fs.appendFile(args.path, args.content);
          return `Successfully appended to ${args.path}`;
        }
        case "exists": {
          try {
            await fs.access(args.path);
            return "true";
          } catch {
            return "false";
          }
        }
        case "list": {
          const entries = await fs.readdir(args.path);
          return entries.join("\n");
        }
        default:
          return `Error: Unknown operation: ${args.operation}`;
      }
    } catch (error: any) {
      return `Error: ${error.message}`;
    }
  }
};
