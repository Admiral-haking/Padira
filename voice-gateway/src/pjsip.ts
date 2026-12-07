import { spawn } from "node:child_process";

import type { NexfonConfigPatch } from "./config.js";

export type PjsipSyncInput = NexfonConfigPatch & {
  endpointName: string;
};

const SAFE_NAME = /^[A-Za-z0-9_-]{2,64}$/;
const SAFE_DOMAIN = /^[A-Za-z0-9._:-]{1,253}$/;
const SAFE_CODECS = /^[A-Za-z0-9_, -]{1,128}$/;

function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim())
    throw new Error(`${field} is required`);
  return value.trim();
}

function quote(value: string): string {
  return `"${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"').replace(/[\r\n]/g, " ")}"`;
}

export function buildNexfonPjsipConfig(input: PjsipSyncInput): string {
  const endpointName = requiredString(input.endpointName, "endpointName");
  const domain = requiredString(input.sipDomain, "sipDomain");
  const username = requiredString(input.username, "username");
  const password = requiredString(input.password, "password");
  if (!SAFE_NAME.test(endpointName)) throw new Error("endpointName is invalid");
  if (!SAFE_DOMAIN.test(domain)) throw new Error("sipDomain is invalid");
  const transport = input.transport ?? "udp";
  if (!["udp", "tcp", "tls"].includes(transport))
    throw new Error("PJSIP sync supports udp, tcp, or tls transport");
  const port = input.port ?? (transport === "tls" ? 5061 : 5060);
  const localPort = input.localPort ?? 5062;
  if (!Number.isInteger(port) || port < 1 || port > 65_535)
    throw new Error("port is invalid");
  if (!Number.isInteger(localPort) || localPort < 1 || localPort > 65_535)
    throw new Error("localPort is invalid");
  const codecs = (input.codecs ?? "alaw,ulaw").trim();
  if (!SAFE_CODECS.test(codecs)) throw new Error("codecs are invalid");
  const dtmfMode = input.dtmfMode ?? "rfc4733";
  if (!["rfc4733", "inband", "info"].includes(dtmfMode))
    throw new Error("dtmfMode is invalid");
  const transportName = `${endpointName}-transport`;
  const authName = `${endpointName}-auth`;
  const aorName = `${endpointName}-aor`;
  const registrationName = `${endpointName}-registration`;
  const sipUri = `sip:${domain}:${port}`;

  return [
    "; Managed by voice-gateway. Do not edit manually.",
    `; endpoint=${endpointName}`,
    `[${transportName}]`,
    "type=transport",
    `protocol=${transport}`,
    `bind=0.0.0.0:${localPort}`,
    transport === "tls" ? "verify_server=no" : "",
    "",
    `[${authName}]`,
    "type=auth",
    "auth_type=userpass",
    `username=${quote(username)}`,
    `password=${quote(password)}`,
    "",
    `[${aorName}]`,
    "type=aor",
    `contact=${sipUri}`,
    "qualify_frequency=60",
    "",
    `[${endpointName}]`,
    "type=endpoint",
    `transport=${transportName}`,
    "context=from-internal",
    "disallow=all",
    `allow=${codecs}`,
    `dtmf_mode=${dtmfMode}`,
    `outbound_auth=${authName}`,
    `aors=${aorName}`,
    `from_user=${quote(input.callerId?.trim() || username)}`,
    `from_domain=${domain}`,
    "direct_media=no",
    "rtp_symmetric=yes",
    "force_rport=yes",
    "rewrite_contact=yes",
    "",
    `[${registrationName}]`,
    "type=registration",
    `transport=${transportName}`,
    `outbound_auth=${authName}`,
    `server_uri=${sipUri}`,
    `client_uri=sip:${username}@${domain}`,
    `retry_interval=60`,
    `expiration=${input.registrationExpirySeconds ?? 3600}`,
    "",
  ]
    .filter((line) => line !== undefined)
    .join("\n");
}

export interface PjsipConfigSync {
  apply(input: PjsipSyncInput): Promise<{ applied: boolean; note?: string }>;
}

export class CommandPjsipConfigSync implements PjsipConfigSync {
  constructor(
    private readonly command: string,
    private readonly args: string[] = [],
    private readonly timeoutMs = 15_000,
    private readonly spawnCommand: typeof spawn = spawn,
  ) {}

  async apply(input: PjsipSyncInput): Promise<{ applied: boolean; note?: string }> {
    const config = buildNexfonPjsipConfig(input);
    return new Promise((resolve, reject) => {
      const child = this.spawnCommand(this.command, this.args, {
        stdio: ["pipe", "pipe", "pipe"],
      });
      let stderr = "";
      const timer = setTimeout(() => {
        child.kill("SIGKILL");
        reject(new Error("PJSIP sync command timed out"));
      }, this.timeoutMs);
      child.stderr?.on("data", (chunk: Buffer) => {
        stderr = `${stderr}${chunk.toString("utf8")}`.slice(-800);
      });
      child.once("error", (error) => {
        clearTimeout(timer);
        reject(error);
      });
      child.once("close", (code) => {
        clearTimeout(timer);
        if (code !== 0) {
          reject(new Error(`PJSIP sync failed with exit ${code}: ${stderr.replace(/password[^\n]*/gi, "password=[REDACTED]")}`));
          return;
        }
        resolve({ applied: true, note: "تنظیمات SIP در Asterisk اعمال و reload شد." });
      });
      child.stdin?.end(JSON.stringify({ ...input, renderedConfig: config }));
    });
  }
}
