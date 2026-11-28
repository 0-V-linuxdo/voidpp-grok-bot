export type Permission = "keys" | "media" | "mcp";
export type Platform = "darwin" | "win32" | "linux";

export interface PatchMatch {
  match: string;
  groups: readonly (string | undefined)[];
  named: Readonly<Record<string, string | undefined>>;
  offset: number;
  text: string;
  file: string;
}

export interface Patch {
  id: string;
  file: RegExp;
  find: RegExp;
  replace: string | ((m: PatchMatch) => string);
  expect?: number;
}

export type SettingField =
  | { type: "boolean"; label: string; description?: string; default: boolean }
  | { type: "number"; label: string; description?: string; default: number; min?: number; max?: number; step?: number }
  | { type: "select"; label: string; description?: string; default: string; options: { value: string; label: string }[] }
  | { type: "string"; label: string; description?: string; default: string; placeholder?: string }
  | { type: "key"; label: string; description?: string; default: string };

export interface PluginDefinition {
  id: string;
  name: string;
  description: string;
  version: string;
  authors?: string[];
  license?: string;
  homepage?: string;
  apiVersion: 1;
  platforms?: Platform[];
  permissions?: Permission[];
  settings?: Record<string, SettingField>;
  patches?: Patch[];
  runtime?: string;
  styles?: string;
}

export function definePlugin(definition: PluginDefinition): PluginDefinition {
  return definition;
}

export type SettingValue = boolean | number | string;

export interface PluginSettings {
  get(key: string): SettingValue;
  set(key: string, value: SettingValue): void;
  subscribe(key: string, listener: () => void): () => void;
}

export interface PluginLogger {
  info(...args: unknown[]): void;
  warn(...args: unknown[]): void;
  error(...args: unknown[]): void;
}

export interface PluginStorage {
  get<T>(key: string, fallback: T): T;
  set(key: string, value: unknown, options?: { requirePersistence?: boolean }): void;
  subscribe(key: string, listener: () => void): () => void;
}

export interface PluginContext {
  readonly id: string;
  readonly log: PluginLogger;
  readonly storage: PluginStorage;
  readonly settings: PluginSettings;
  readonly app: { readonly client: unknown; onClient(listener: (client: unknown) => void): () => void };
}

export interface BetterGrokBotRuntime {
  define(id: string, factory: (ctx: PluginContext) => Record<string, unknown>): void;
}

declare global {
  var BetterGrokBot: BetterGrokBotRuntime | undefined;
}

export {};
