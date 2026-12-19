import type { HomeAssistant } from "./types";

/** The locale for numbers, following Home Assistant's number format setting. */
export function numberLocale(hass: HomeAssistant | undefined): string | undefined {
  const lang = hass?.locale?.language ?? hass?.language;
  switch (hass?.locale?.number_format) {
    case "comma_decimal":
      return "en-US";
    case "decimal_comma":
      return "de-DE";
    case "space_comma":
      return "fr-FR";
    case "system":
      return undefined;
    default:
      return lang;
  }
}

export function formatNumber(hass: HomeAssistant | undefined, value: number): string {
  if (hass?.locale?.number_format === "none") return String(value);
  return new Intl.NumberFormat(numberLocale(hass), { maximumFractionDigits: 0 }).format(value);
}

/** A distance with one decimal when short, whole units when long, e.g. "2,4 km". */
export function formatDistance(
  hass: HomeAssistant | undefined,
  value: number,
  unit: string,
): string {
  const digits = value < 10 ? 1 : 0;
  const number =
    hass?.locale?.number_format === "none"
      ? value.toFixed(digits)
      : new Intl.NumberFormat(numberLocale(hass), {
          minimumFractionDigits: digits,
          maximumFractionDigits: digits,
        }).format(value);
  return `${number}\u00a0${unit}`;
}

function timeZone(hass: HomeAssistant | undefined): string | undefined {
  // "server" uses Home Assistant's time zone, "local" the browser's.
  if (hass?.locale?.time_zone === "local") return undefined;
  return hass?.config?.time_zone || undefined;
}

function hour12(hass: HomeAssistant | undefined): boolean | undefined {
  switch (hass?.locale?.time_format) {
    case "12":
      return true;
    case "24":
      return false;
    default:
      return undefined;
  }
}

/** A clock time such as 10.00 or 10:00 AM, in the user's format and time zone. */
export function formatTime(hass: HomeAssistant | undefined, iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const locale = hass?.locale?.time_format === "system" ? undefined : hass?.locale?.language;
  return new Intl.DateTimeFormat(locale ?? hass?.language, {
    hour: "numeric",
    minute: "2-digit",
    hour12: hour12(hass),
    timeZone: timeZone(hass),
  }).format(date);
}

/** A time with a weekday when it is not today, such as "ma 10.00". */
export function formatOpening(
  hass: HomeAssistant | undefined,
  iso: string,
  now = new Date(),
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const zone = timeZone(hass);
  const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(d);
  const time = formatTime(hass, iso);
  if (day(date) === day(now)) return time;
  const weekday = new Intl.DateTimeFormat(hass?.locale?.language ?? hass?.language, {
    weekday: "short",
    timeZone: zone,
  }).format(date);
  return `${weekday} ${time}`;
}
