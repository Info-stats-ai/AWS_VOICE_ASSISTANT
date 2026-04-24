import { Role, ROLE_TOOLS } from "./types";

export function isAllowed(role: Role, tool: string): boolean {
  return (ROLE_TOOLS[role] ?? []).includes(tool);
}

export function allowedTools(role: Role): string[] {
  return ROLE_TOOLS[role] ?? [];
}

export type PolicyCheck = {
  role: Role;
  tool: string;
  allowed: boolean;
};

export function requireTool(role: Role, tool: string): PolicyCheck {
  return { role, tool, allowed: isAllowed(role, tool) };
}
