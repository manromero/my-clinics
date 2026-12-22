import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { signedInPaths } from "@/lib/navigation";
import { SignedInShell } from "./signed-in-shell";
import { PrefetchSignedInDestinations } from "./signed-in-context";
const route = vi.hoisted(() => ({
  segment: "activity",
  query: "year=2026&month=10&clinic=7&page=4",
}));
vi.mock("next/navigation", () => ({
  usePathname: () => `/${route.segment}`,
  useSearchParams: () => new URLSearchParams(route.query),
}));
vi.mock("../sign-out", () => ({ signOut: vi.fn() }));
vi.mock("./signed-in-context", async () => ({
  ConcealSignedInContent: (await import("react")).createContext(() => {}),
  PrefetchSignedInDestinations: (await import("react")).createContext(false),
}));
vi.mock("@/lib/components/app-header/app-header", () => ({
  AppHeader: ({
    hrefs,
    prefetch,
  }: {
    hrefs: Record<string, string>;
    prefetch: boolean;
  }) => (
    <header data-prefetch={String(prefetch)}>
      <a href={hrefs["/activity"]}>Activity</a>
      <a href={hrefs["/summary"]}>Summary</a>
    </header>
  ),
}));
const shell = (
  <SignedInShell
    displayName="Fixture"
    defaultPeriod={{ year: 2026, month: 11 }}
  >
    Content
  </SignedInShell>
);
describe("scoped header navigation", () => {
  it("enables prefetch only while session continuity permits presentation", () => {
    const view = render(shell);
    expect(screen.getByRole("banner")).toHaveAttribute(
      "data-prefetch",
      "false",
    );
    view.rerender(
      <PrefetchSignedInDestinations value>
        {shell}
      </PrefetchSignedInDestinations>,
    );
    expect(screen.getByRole("banner")).toHaveAttribute("data-prefetch", "true");
    view.rerender(
      <PrefetchSignedInDestinations value={false}>
        {shell}
      </PrefetchSignedInDestinations>,
    );
    expect(screen.getByRole("banner")).toHaveAttribute(
      "data-prefetch",
      "false",
    );
  });
  it.each(["clinics", "invoices"])(
    "preserves period and clinic through %s without carrying pagination",
    (segment) => {
      route.segment = "activity";
      route.query = "year=2026&month=10&clinic=7&page=4";
      const view = render(shell);
      expect(screen.getByText("Summary")).toHaveAttribute(
        "href",
        "/summary?year=2026&month=10&clinic=7",
      );
      route.segment = segment;
      route.query = "";
      view.rerender(
        <SignedInShell
          displayName="Fixture"
          defaultPeriod={{ year: 2026, month: 11 }}
        >
          {segment}
        </SignedInShell>,
      );
      expect(screen.getByText("Activity")).toHaveAttribute(
        "href",
        "/activity?year=2026&month=10&clinic=7",
      );
    },
  );
  it("uses the server's Madrid default period on an initial Clinics visit", () => {
    route.segment = "clinics";
    route.query = "";
    render(shell);
    expect(screen.getByText("Summary")).toHaveAttribute(
      "href",
      "/summary?year=2026&month=11",
    );
  });
});

it.each(signedInPaths)(
  "shows only the app name in the footer on %s",
  (path) => {
    route.segment = path.slice(1);
    render(shell);
    expect(screen.getByRole("contentinfo")).toHaveTextContent(/^My Clinics$/);
  },
);
