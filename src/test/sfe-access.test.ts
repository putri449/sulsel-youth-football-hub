import { describe, expect, it } from "vitest";
import { heldRoles, workspacesOf, type Me } from "@/lib/sfe";
import { modulesForWorkspace } from "@/lib/sfe-modules";
const me = (overrides: Partial<Me> = {}): Me => ({
  person: {
    id: "person",
    registration_status: "active",
    full_name: "Wali",
    email: null,
    phone: null,
    birth_date: null,
    regency: null,
  },
  platform_roles: [],
  memberships: [],
  team_assignments: [],
  official_assignments_count: 0,
  children_count: 0,
  pending_invitations: 0,
  unread_notifications: 0,
  ...overrides,
});
describe("SFE multi-role account", () => {
  it("keeps guardian and each organization role on one adult account", () => {
    const account = me({
      children_count: 1,
      memberships: [
        {
          id: "m1",
          organization_id: "o1",
          role: "OWN",
          org_name: "SSB",
          org_type: "ssb",
          org_status: "verified",
        },
        {
          id: "m2",
          organization_id: "o2",
          role: "COA",
          org_name: "Akademi",
          org_type: "akademi",
          org_status: "verified",
        },
      ],
    });
    expect(heldRoles(account)).toEqual(["USER", "PAR", "OWN", "COA"]);
    expect(workspacesOf(account).map((w) => w.key)).toEqual(["wali", "org:o1", "pelatih"]);
  });
  it("does not create admin or verifier workspaces without granted platform roles", () => {
    expect(workspacesOf(me()).map((workspace) => workspace.kind)).toEqual(["account"]);
    expect(workspacesOf(me()).some((w) => ["platform", "verifier"].includes(w.kind))).toBe(false);
  });
  it("makes both verifier and platform workspaces available when both roles are granted", () => {
    expect(workspacesOf(me({ platform_roles: ["PAD", "VER"] })).map((w) => w.key)).toEqual([
      "verifier",
      "platform",
    ]);
  });
  it("routes association reviewers to association workspace and does not create an empty support workspace", () => {
    expect(
      workspacesOf(me({ platform_roles: ["AST"] })).map((workspace) => workspace.key),
    ).toContain("association");
    expect(workspacesOf(me({ platform_roles: ["SUP"] })).map((workspace) => workspace.key)).toEqual(
      ["account"],
    );
  });
  it("retains multiple membership roles without duplicating an organization workspace", () => {
    const member = { organization_id: "o", org_name: "EO", org_type: "eo", org_status: "verified" };
    const account = me({
      memberships: [
        { ...member, id: "1", role: "OWN" },
        { ...member, id: "2", role: "OADM" },
      ],
    });
    expect(heldRoles(account)).toEqual(["USER", "OWN", "EOA", "OADM"]);
    expect(workspacesOf(account).filter((w) => w.kind === "org")).toHaveLength(1);
  });

  it("shows only guardian modules in the guardian workspace", () => {
    const account = me({ children_count: 1 });
    const workspace = workspacesOf(account)[0]!;
    const visible = modulesForWorkspace(account, workspace).map((module) => module.slug);

    expect(visible).toContain("jadwal");
    expect(visible).toContain("perkembangan");
    expect(visible).not.toContain("billing");
    expect(visible).not.toContain("wasit");
  });

  it("limits finance and association modules to their granted platform roles", () => {
    const finance = me({ platform_roles: ["FIN"] });
    const financeWorkspace = workspacesOf(finance).find(
      (workspace) => workspace.kind === "platform",
    )!;
    const financeModules = modulesForWorkspace(finance, financeWorkspace).map(
      (module) => module.slug,
    );
    expect(financeModules).toContain("billing");
    expect(financeModules).not.toContain("asosiasi");

    const association = me({ platform_roles: ["AST"] });
    const associationWorkspace = workspacesOf(association).find(
      (workspace) => workspace.kind === "association",
    )!;
    const associationModules = modulesForWorkspace(association, associationWorkspace).map(
      (module) => module.slug,
    );
    expect(associationModules).toContain("asosiasi");
    expect(associationModules).not.toContain("billing");
  });

  it("creates a match-official workspace only for active assignments", () => {
    const account = me({ official_assignments_count: 1 });
    const workspace = workspacesOf(account).find((item) => item.kind === "official")!;

    expect(heldRoles(account)).toContain("REF");
    expect(modulesForWorkspace(account, workspace).map((module) => module.slug)).toContain("wasit");
  });
});
