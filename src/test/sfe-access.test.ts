import { describe, expect, it } from "vitest";
import { heldRoles, workspacesOf, type Me } from "@/lib/sfe";
const me = (overrides: Partial<Me> = {}): Me => ({
  person: {
    id: "person",
    full_name: "Wali",
    email: null,
    phone: null,
    birth_date: null,
    regency: null,
  },
  platform_roles: [],
  memberships: [],
  team_assignments: [],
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
    expect(workspacesOf(me()).some((w) => ["platform", "verifier"].includes(w.kind))).toBe(false);
  });
  it("makes both verifier and platform workspaces available when both roles are granted", () => {
    expect(workspacesOf(me({ platform_roles: ["PAD", "VER"] })).map((w) => w.key)).toEqual([
      "wali",
      "verifier",
      "platform",
    ]);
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
});
