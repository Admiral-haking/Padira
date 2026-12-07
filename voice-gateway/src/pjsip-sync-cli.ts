import { readFileSync, writeFileSync, renameSync, chmodSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

import { buildNexfonPjsipConfig, type PjsipSyncInput } from "./pjsip.js";

function argument(name: string): string {
  const index = process.argv.indexOf(name);
  const value = index === -1 ? undefined : process.argv[index + 1];
  if (!value) throw new Error(`${name} is required`);
  return value;
}

const inputPath = argument("--input");
const outputPath = argument("--output");
const parsed: unknown = JSON.parse(readFileSync(inputPath, "utf8"));
if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
  throw new Error("input must be an object");
const input = parsed as PjsipSyncInput & { renderedConfig?: unknown };
const rendered =
  typeof input.renderedConfig === "string"
    ? input.renderedConfig
    : buildNexfonPjsipConfig(input);
if (!rendered || rendered.length > 32_000)
  throw new Error("rendered PJSIP config is invalid");

mkdirSync(dirname(outputPath), { recursive: true, mode: 0o750 });
const temporaryPath = `${outputPath}.tmp-${process.pid}`;
writeFileSync(temporaryPath, `${rendered.trim()}\n`, { encoding: "utf8", mode: 0o640 });
chmodSync(temporaryPath, 0o640);
renameSync(temporaryPath, outputPath);
