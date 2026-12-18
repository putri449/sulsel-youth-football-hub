import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it.each([
    "/",
    "/beranda",
    "/mulai",
    "/anak",
    "/anak/child-id",
    "/organisasi",
    "/organisasi/org-id",
    "/tim/team-id",
    "/pelatih",
    "/notifikasi",
    "/profil",
    "/verifikasi",
    "/platform",
    "/bantuan",
    "/modul",
    "/modul/kompetisi",
    "/modul/pendaftaran",
    "/modul/klasemen",
    "/modul/pertandingan",
    "/kompetisi/event-id",
    "/pertandingan/match-id",
    "/latihan/session-id",
    "/ketentuan",
    "/privasi",
  ])("matches SFE page %s", (path) => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes(path);

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });
});
