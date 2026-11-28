import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { PluginDefinition } from "../sdk/index.ts";

const root = join(import.meta.dir, "..");
const dist = join(root, "dist");

function serialize(def: PluginDefinition) {
  return {
    format: 1 as const,
    id: def.id,
    name: def.name,
    description: def.description,
    version: def.version,
    authors: def.authors ?? [],
    license: def.license,
    homepage: def.homepage,
    apiVersion: 1 as const,
    platforms: def.platforms,
    permissions: def.permissions ?? [],
    settings: def.settings ?? {},
    patches: (def.patches ?? []).map((patch) => {
      if (typeof patch.replace !== "string") throw new Error(`${def.id} ${patch.id}: community plugins need string replace`);
      return {
        id: patch.id,
        file: { source: patch.file.source, flags: patch.file.flags },
        find: { source: patch.find.source, flags: patch.find.flags },
        replace: patch.replace,
        expect: patch.expect ?? 1,
      };
    }),
    runtime: def.runtime ? "runtime.js" : null,
    styles: def.styles ? "styles.css" : null,
  };
}

const plugins = join(root, "plugins");
await mkdir(dist, { recursive: true });
const ids = (await readdir(plugins, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name);

for (const id of ids) {
  const dir = join(plugins, id);
  const mod = (await import(join(dir, "plugin.ts"))) as { default: PluginDefinition };
  const def = mod.default;
  if (def.id !== id) throw new Error(`folder ${id} != plugin id ${def.id}`);
  const out = join(dist, id);
  await mkdir(out, { recursive: true });
  await writeFile(join(out, "plugin.json"), `${JSON.stringify(serialize(def), null, 2)}\n`);
  if (def.runtime) {
    const built = await Bun.build({
      entrypoints: [join(dir, def.runtime)],
      target: "browser",
      format: "iife",
      minify: false,
    });
    if (!built.success) {
      console.error(built.logs);
      throw new Error(`bundle failed: ${id}`);
    }
    const js = await built.outputs[0]?.text();
    if (!js) throw new Error(`empty bundle: ${id}`);
    await writeFile(join(out, "runtime.js"), js);
  }
  if (def.styles) await writeFile(join(out, "styles.css"), await readFile(join(dir, def.styles)));
  const zip = join(dist, `${id}-${def.version}.bgbplugin`);
  const proc = Bun.spawn(["zip", "-j", "-q", zip, join(out, "plugin.json"), ...(def.runtime ? [join(out, "runtime.js")] : []), ...(def.styles ? [join(out, "styles.css")] : [])], {
    cwd: out,
  });
  const code = await proc.exited;
  if (code !== 0) throw new Error(`zip failed: ${id}`);
  console.log(id, "->", zip);
}
