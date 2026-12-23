import type { HomeAssistant, Language } from "./types";

const en = {
  title: "M Room",
  no_shops: "No M Room shops found. Add the M Room integration first.",
  entity_missing: "Entity not found: {entity}",
  minutes: "min",
  shortest: "Shortest",
  shortest_barber: "Shortest queue: {name}",
  in_queue: "{count} in queue",
  in_service: "{count} being served",
  barbers: "{count} barbers",
  barbers_one: "1 barber",
  open_hours: "Open {opens}–{closes}",
  closing_soon: "Closing soon, closes {closes}",
  queue_full: "Queue full",
  closed: "Closed",
  closed_today: "Closed today",
  closes_at: "closes {time}",
  opens_at: "Opens {time}",
  opens_in: "Opens in {count} min, at {time}",
  sign_closed: "Closed",
  sign_opening: "Soon",
  join: "Join the queue",
  unavailable: "No data",
  "editor.entities": "Shops (wait time sensors, empty = all)",
  "editor.title": "Title (optional)",
  "editor.green_below": "Green below (min)",
  "editor.yellow_below": "Yellow below (min)",
  "editor.show_details": "Show queue details",
  "editor.show_join": "Show join link",
  "editor.show_shortest": "Mark the shortest queue",
  "editor.show_distance": "Show distance",
  "editor.show_barber": "Show the barber of the shortest queue",
  "editor.sort": "Order",
  "editor.sort.distance": "Nearest first",
  "editor.sort.wait": "Shortest wait first",
  "editor.sort.manual": "As listed",
  "editor.language": "Language",
  "editor.language.auto": "Same as Home Assistant",
  "editor.language.fi": "Suomi",
  "editor.language.en": "English",
  description: "M Room queues: wait times in colour, shortest queue marked, distance to each shop.",
};

type Key = keyof typeof en;

const fi: Record<Key, string> = {
  title: "M Room",
  no_shops: "M Room -liikkeitä ei löytynyt. Lisää ensin M Room -integraatio.",
  entity_missing: "Entiteettiä ei löydy: {entity}",
  minutes: "min",
  shortest: "Lyhin",
  shortest_barber: "Lyhin jono: {name}",
  in_queue: "{count} jonossa",
  in_service: "{count} palveltavana",
  barbers: "{count} parturia",
  barbers_one: "1 parturi",
  open_hours: "Auki {opens}–{closes}",
  closing_soon: "Sulkeutuu pian, klo {closes}",
  queue_full: "Jono täynnä",
  closed: "Suljettu",
  closed_today: "Tänään suljettu",
  closes_at: "sulkeutuu {time}",
  opens_at: "Aukeaa {time}",
  opens_in: "Aukeaa {count} min päästä, klo {time}",
  sign_closed: "Kiinni",
  sign_opening: "Kohta",
  join: "Liity jonoon",
  unavailable: "Ei tietoja",
  "editor.entities": "Liikkeet (odotusaika-anturit, tyhjä = kaikki)",
  "editor.title": "Otsikko (valinnainen)",
  "editor.green_below": "Vihreä alle (min)",
  "editor.yellow_below": "Keltainen alle (min)",
  "editor.show_details": "Näytä jonon tiedot",
  "editor.show_join": "Näytä jonoon liittymisen linkki",
  "editor.show_shortest": "Merkitse lyhin jono",
  "editor.show_distance": "Näytä etäisyys",
  "editor.show_barber": "Näytä lyhimmän jonon parturi",
  "editor.sort": "Järjestys",
  "editor.sort.distance": "Lähin ensin",
  "editor.sort.wait": "Lyhin odotus ensin",
  "editor.sort.manual": "Valitussa järjestyksessä",
  "editor.language": "Kieli",
  "editor.language.auto": "Sama kuin Home Assistantissa",
  "editor.language.fi": "Suomi",
  "editor.language.en": "English",
  description: "M Roomin jonot: odotusaika värein, lyhin jono merkittynä ja etäisyys liikkeisiin.",
};

const TRANSLATIONS: Record<"fi" | "en", Record<Key, string>> = { fi, en };

export type LocalizeKey = Key;
export type LocalizeFunc = (key: Key, params?: Record<string, string | number>) => string;

export function resolveLanguage(hass: HomeAssistant | undefined, setting?: Language): "fi" | "en" {
  if (setting === "fi" || setting === "en") return setting;
  const lang = hass?.locale?.language ?? hass?.language ?? navigator.language ?? "en";
  return lang.toLowerCase().startsWith("fi") ? "fi" : "en";
}

export function localizer(language: "fi" | "en"): LocalizeFunc {
  const table = TRANSLATIONS[language];
  return (key, params) => {
    let text = table[key] ?? en[key] ?? key;
    for (const [name, value] of Object.entries(params ?? {})) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
    return text;
  };
}
