import { isClinicId } from "@/lib/identifiers";
import {
  madridPeriod,
  monthlyScopeParams,
  parseMonthlyPeriod,
  type MonthlyPeriod,
  type MonthlyScope,
} from "@/lib/monthly-scope/monthly-scope";

// Declaration order is also the keyboard order. The catalogue shows all entries.
export const destinations = {
  clinics: {
    href: "/clinics",
    label: "Clínicas",
    available: true,
    monthly: false,
  },
  activity: {
    href: "/activity",
    label: "Actividad",
    available: true,
    monthly: true,
  },
  summary: {
    href: "/summary",
    label: "Resumen",
    available: true,
    monthly: true,
  },
  invoices: {
    href: "/invoices",
    label: "Facturas",
    available: true,
    monthly: false,
  },
  settings: {
    href: "/settings",
    label: "Ajustes",
    available: false,
    monthly: false,
  },
} as const;

type Destination = (typeof destinations)[keyof typeof destinations];
export type MainDestination = Destination["href"];
export type MonthlyPath = Extract<Destination, { monthly: true }>["href"];

const available = Object.values(destinations).filter(
  (entry) => entry.available,
);
export const signedInPaths = available.map(({ href }) => href);

export function signedInDestination(pathname: string) {
  return available.find(({ href }) => href === pathname);
}

export function monthlyHref(path: MonthlyPath, scope: MonthlyScope) {
  return `${path}?${monthlyScopeParams(scope)}`;
}

export function initialSignedInHref(now = new Date()) {
  return monthlyHref(destinations.activity.href, {
    ...madridPeriod(now),
    clinicId: null,
  });
}

export function monthlyNavigationHrefs(scope: MonthlyScope) {
  const links: Partial<Record<MainDestination, string>> = {};
  for (const destination of available) {
    if (destination.monthly)
      links[destination.href] = monthlyHref(destination.href, scope);
  }
  return links;
}

export function navigationScope(
  query: Pick<URLSearchParams, "getAll">,
  defaultPeriod: MonthlyPeriod,
): MonthlyScope {
  // Preserve the same missing, scalar and repeated values as App Router searchParams.
  function parameter(name: string): string | string[] | undefined {
    const values = query.getAll(name);
    return values.length > 1 ? values : values[0];
  }
  const period = parseMonthlyPeriod({
    year: parameter("year"),
    month: parameter("month"),
  });
  const clinic = parameter("clinic");
  // Only the destination's authorized read can confirm clinic ownership.
  return {
    ...(period ?? defaultPeriod),
    clinicId: isClinicId(clinic) ? clinic : null,
  };
}
