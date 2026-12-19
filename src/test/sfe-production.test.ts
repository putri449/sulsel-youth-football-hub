import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { defaultWorkspaceKey, heldRoles, type Me } from "@/lib/sfe";
import { csvCell, csvText } from "@/lib/sfe-export";
import { createDocumentObjectId } from "@/components/sfe/documents";
const account = (roles: string[], children = 0): Me => ({
  person: {
    id: "test",
    full_name: "Test",
    email: null,
    phone: null,
    birth_date: null,
    regency: null,
  },
  platform_roles: roles,
  memberships: [],
  team_assignments: [],
  official_assignments_count: 0,
  children_count: children,
  pending_invitations: 0,
  unread_notifications: 0,
});
describe("production workspace defaults", () => {
  it("preserves scout role as an array on a multi-role account", () =>
    expect(heldRoles(account(["SCT", "PAD"]))).toEqual(["USER", "SCT", "PAD"]));
  it("starts a PAD+VER account in platform instead of guardian", () =>
    expect(defaultWorkspaceKey(account(["PAD", "VER"]))).toBe("platform"));
  it("starts an account without domain roles in the neutral workspace", () =>
    expect(defaultWorkspaceKey(account([]))).toBe("account"));
  it("gives a scout-only account its own workspace, not inaccessible platform", () =>
    expect(defaultWorkspaceKey(account(["SCT"]))).toBe("scout"));
  it("starts a verifier-only account in verification", () =>
    expect(defaultWorkspaceKey(account(["VER"]))).toBe("verifier"));
  it("honors a valid explicit choice even for admins", () =>
    expect(defaultWorkspaceKey(account(["PAD"]), "platform")).toBe("platform"));
  it("does not restore a revoked workspace", () =>
    expect(defaultWorkspaceKey(account([]), "platform")).toBe("account"));
});
describe("authentication session cleanup", () => {
  it("uses global sign-out and clears the active workspace preference", () => {
    const shell = readFileSync("src/components/sfe/shell.tsx", "utf8");
    const root = readFileSync("src/routes/__root.tsx", "utf8");

    expect(shell).toMatch(/signOut\(\{\s*scope:\s*"global"\s*\}\)/);
    expect(shell).toMatch(/localStorage\.removeItem/);
    expect(root).toMatch(/event === "SIGNED_OUT"/);
    expect(root).toMatch(/queryClient\.clear\(\)/);
  });
});

describe("authentication lifecycle hardening", () => {
  it("uses suspended-account guard and recovery-event-only readiness", () => {
    const root = readFileSync("src/routes/_authenticated/route.tsx", "utf8");
    const auth = readFileSync("src/routes/auth.tsx", "utf8");
    const reset = readFileSync("src/routes/reset-password.tsx", "utf8");
    const drizzle = readFileSync("drizzle/migrations/0014_auth_lifecycle_hardening.sql", "utf8");

    expect(root).toMatch(/Akun ditangguhkan/);
    expect(root).toMatch(/registration_status !== "active"/);
    expect(root).toMatch(/mode: "konfirmasi"/);
    expect(reset).toMatch(/PASSWORD_RECOVERY/);
    expect(reset).toMatch(/getClaims/);
    expect(reset).toMatch(/method\.method === "recovery"/);
    expect(reset).not.toMatch(/window\.location\.hash/);
    expect(reset).toMatch(/Minimal 12 karakter/);
    expect(drizzle).toMatch(/old\.registration_status = 'suspended'/);
    expect(auth).toMatch(/auth\.resend/);
    expect(auth).toMatch(/_adult_declaration: adult/);
  });
});

describe("PWA privacy shell", () => {
  it("publishes an application scope and does not cache API origins", () => {
    const manifest = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8"));
    const worker = readFileSync("public/sw.js", "utf8");

    expect(manifest.scope).toBe("/");
    expect(worker).not.toMatch(/supabase|\/rest\/v1|\/auth\/v1/i);
  });
});

describe("CSV exports", () => {
  it("neutralizes spreadsheet formulas after whitespace", () =>
    expect(csvCell('  =HYPERLINK("x")')).toBe('"\'  =HYPERLINK(""x"")"'));
  it("preserves commas, quotes, and multiline field content", () =>
    expect(csvText(["Nama"], [['SSB "A", B\nC']])).toBe('\uFEFF"Nama"\r\n"SSB ""A"", B\nC"'));
});

describe("document upload identifiers", () => {
  it("generates a UUID v4 when randomUUID is unavailable", () => {
    const cryptoApi = {
      getRandomValues: (bytes: Uint8Array) => bytes.fill(0x10),
    } as unknown as Crypto;

    expect(createDocumentObjectId(cryptoApi)).toBe("10101010-1010-4010-9010-101010101010");
  });
});
