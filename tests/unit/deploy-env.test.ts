// @vitest-environment node
import { execFileSync, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const root = path.join(process.cwd(), `.deploy-test-${randomUUID()}`);
const script = path.join(process.cwd(), "deploy/write-env.sh");
const composeAvailable = spawnSync("docker", ["compose", "version"], { stdio: "ignore" }).status === 0;

afterEach(() => rmSync(root, { recursive: true, force: true }));

function prepare(value: string, appEnv = "") {
  mkdirSync(root, { recursive: true });
  writeFileSync(path.join(root, ".env"), "CLOUDFLARE_TUNNEL_TOKEN=host-token\nADMIN_PASSWORD=old-host-value\n");
  copyFileSync(path.join(process.cwd(), "docker-compose.yml"), path.join(root, "docker-compose.yml"));
  const env: NodeJS.ProcessEnv = {
    ...process.env, DEPLOY_PATH: root, APP_ENV: appEnv, APP_IMAGE: "example/app:test",
    GOOGLE_CLIENT_ID: "", IMPRESSUM_NAME: "", IMPRESSUM_ADDRESS: "", IMPRESSUM_EMAIL: "",
    ADMIN_PASSWORD_BASE64: `x${Buffer.from(value).toString("base64")}`,
  };
  delete env.ADMIN_PASSWORD;
  return env;
}

describe("production environment generation", () => {
  it.skipIf(!composeAvailable)("round trips special characters through Docker Compose without legacy duplicates", () => {
    const value = ` space '"\\n\\' "$VAR \${OTHER} #= ä 🔑 `;
    const env = prepare(value, "ORS_API_KEY=keep\nADMIN_PASSWORD=old\n export ADMIN_PASSWORD = old-again\nADMIN_PASSWORD: old-colon\nADMIN_PASSWORD\nAPP_IMAGE=old\nCLOUDFLARE_TUNNEL_TOKEN=wrong");
    execFileSync("sh", [script], { env });
    const text = readFileSync(path.join(root, ".env"), "utf8");
    expect(text.match(/^ADMIN_PASSWORD=/gm)).toHaveLength(1);
    expect(text).not.toContain("old-again");
    expect(text).not.toContain("old-colon");
    expect(statSync(path.join(root, ".env")).mode & 0o777).toBe(0o600);
    const config = JSON.parse(execFileSync("docker", ["compose", "config", "--format", "json"], { cwd: root, env: { PATH: process.env.PATH, NODE_ENV: "test" } }).toString());
    // `compose config` escapes dollars in its rendered output so it can be reloaded.
    expect(config.services.app.environment.ADMIN_PASSWORD.replaceAll("$$", "$")).toBe(value);
    expect(config.services.app.environment.ORS_API_KEY).toBe("keep");
    expect(config.services.app.image).toBe("example/app:test");
    expect(config.services.cloudflared.command).toContain("host-token");
  });

  it("writes an empty password instead of retaining a legacy value", () => {
    const env = prepare("", "ADMIN_PASSWORD=legacy\nORS_API_KEY=keep");
    execFileSync("sh", [script], { env });
    const text = readFileSync(path.join(root, ".env"), "utf8");
    expect(text.match(/^ADMIN_PASSWORD=/gm)).toHaveLength(1);
    expect(text).toContain('ADMIN_PASSWORD=""');
    expect(text).not.toContain("legacy");
    if (composeAvailable) {
      const config = JSON.parse(execFileSync("docker", ["compose", "config", "--format", "json"], { cwd: root, env: { PATH: process.env.PATH, NODE_ENV: "test" } }).toString());
      expect(config.services.app.environment.ADMIN_PASSWORD).toBe("");
    }
  });

  it.each(["1234567890\nINJECTED=yes", "1234567890\rINJECTED=yes"])("rejects multiline secret before rewriting", (value) => {
    const env = prepare(value, "ADMIN_PASSWORD=legacy");
    const before = readFileSync(path.join(root, ".env"), "utf8");
    const result = spawnSync("sh", [script], { env });
    expect(result.status).not.toBe(0);
    expect(readFileSync(path.join(root, ".env"), "utf8")).toBe(before);
  });
});
