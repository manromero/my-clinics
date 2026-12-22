export type MonthlyPeriod = { year: number; month: number };
export type CalendarDate = `${number}-${number}-${number}`;

const madridCalendar = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  year: "numeric",
  month: "numeric",
  day: "numeric",
});

export function madridDateParts(now = new Date()) {
  const parts = madridCalendar.formatToParts(now);
  return {
    year: Number(parts.find((part) => part.type === "year")?.value),
    month: Number(parts.find((part) => part.type === "month")?.value),
    day: Number(parts.find((part) => part.type === "day")?.value),
  };
}

export function monthKey(period: MonthlyPeriod) {
  const { year, month } = monthlyPeriodParams(period);
  return `${year}-${month}`;
}

export function monthlyPeriodParams({ year, month }: MonthlyPeriod) {
  return {
    year: String(year).padStart(4, "0"),
    month: String(month).padStart(2, "0"),
  };
}

export function isCalendarDate(date: unknown): date is CalendarDate {
  if (typeof date !== "string" || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(date))
    return false;
  const [year, month, day] = date.split("-").map(Number);
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const monthDays = [
    31,
    leapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  return day >= 1 && day <= monthDays[month - 1];
}

function shiftMonth(
  { year, month }: MonthlyPeriod,
  direction: -1 | 1,
): MonthlyPeriod {
  const index = year * 12 + month - 1 + direction;
  const adjacentYear = Math.floor(index / 12);
  return { year: adjacentYear, month: (index % 12) + 1 };
}

export function adjacentMonthlyPeriod(
  period: MonthlyPeriod,
  direction: -1 | 1,
) {
  const next = shiftMonth(period, direction);
  return next.year < 1 || next.year > 9999 ? null : next;
}

export function monthBounds(period: MonthlyPeriod) {
  // December 9999 still needs an exclusive SQL upper bound in year 10000.
  return {
    start: monthKey(period) + "-01",
    end: monthKey(shiftMonth(period, 1)) + "-01",
  };
}

export function madridDate(now = new Date()): CalendarDate {
  const today = madridDateParts(now);
  const date = monthKey(today) + "-" + String(today.day).padStart(2, "0");
  if (!isCalendarDate(date)) throw new RangeError("Invalid Madrid date");
  return date;
}

export function dayFirst(date: CalendarDate) {
  const [year, month, day] = date.split("-");
  return [day, month, year].join("/");
}

export function parseDayFirst(value: string) {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(value)) return null;
  const date = value.split("/").reverse().join("-");
  return isCalendarDate(date) ? date : null;
}
