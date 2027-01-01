import type { HassEntityState, HomeAssistant, SortOrder } from "./types";

export const INTEGRATION = "mroom";

export type Level = "green" | "yellow" | "red" | "none";

export interface ShopView {
  entity: string;
  name: string;
  wait: number | null;
  queueState: string | null;
  inQueue: number | null;
  inService: number | null;
  barbers: number | null;
  open: boolean | null;
  closingSoon: boolean;
  opens: string | null;
  closes: string | null;
  nextOpening: string | null;
  joinUrl: string | null;
  barber: string | null;
  distance: number | null;
  distanceUnit: string;
  available: boolean;
}

const num = (state?: HassEntityState): number | null => {
  if (!state) return null;
  const value = Number(state.state);
  return state.state === "" || Number.isNaN(value) ? null : value;
};

const text = (state?: HassEntityState): string | null =>
  state && !["unknown", "unavailable", ""].includes(state.state) ? state.state : null;

/** Every M Room wait time sensor, found by the entity registry. */
export function findWaitSensors(hass: HomeAssistant): string[] {
  const entries = Object.values(hass.entities ?? {});
  const found = entries
    .filter((e) => e.platform === INTEGRATION && e.translation_key === "wait_time")
    .map((e) => e.entity_id);
  if (found.length) return found.sort();
  // Older frontends without translation_key: fall back to the entity id.
  return Object.keys(hass.states)
    .filter((id) => id.startsWith("sensor.m_room_") && id.endsWith("_wait_time"))
    .sort();
}

/**
 * Every entity the card shows, or null when they are not all known from the registry.
 * Lets the card skip the state changes of the rest of the home.
 */
export function watchedEntities(hass: HomeAssistant, sensors: string[]): string[] | null {
  const devices = new Set<string>();
  for (const sensor of sensors) {
    const deviceId = hass.entities?.[sensor]?.device_id;
    if (!deviceId) return null;
    devices.add(deviceId);
  }
  if (!devices.size) return null;
  return Object.values(hass.entities ?? {})
    .filter((e) => e.device_id && devices.has(e.device_id))
    .map((e) => e.entity_id);
}

/** The other entities of the same shop device, by translation key. */
function siblings(
  hass: HomeAssistant,
  entity: string,
): Record<string, HassEntityState | undefined> {
  const result: Record<string, HassEntityState | undefined> = {};
  const deviceId = hass.entities?.[entity]?.device_id;
  if (deviceId) {
    for (const e of Object.values(hass.entities ?? {})) {
      if (e.device_id === deviceId && e.translation_key) {
        result[e.translation_key] = hass.states[e.entity_id];
      }
    }
    return result;
  }
  // Without the registry, use the default entity ids.
  const base = entity.replace(/^sensor\./, "").replace(/_wait_time$/, "");
  const ids: Record<string, string> = {
    queue_state: `sensor.${base}_queue`,
    clients_in_queue: `sensor.${base}_in_queue`,
    clients_in_service: `sensor.${base}_being_served`,
    barbers: `sensor.${base}_barbers_working`,
    opens: `sensor.${base}_opens_today`,
    closes: `sensor.${base}_closes_today`,
    next_opening: `sensor.${base}_next_opening`,
    distance: `sensor.${base}_distance`,
    open: `binary_sensor.${base}_open`,
    closing_soon: `binary_sensor.${base}_closing_soon`,
  };
  for (const [key, id] of Object.entries(ids)) result[key] = hass.states[id];
  return result;
}

function shopName(hass: HomeAssistant, entity: string, state?: HassEntityState): string {
  const deviceId = hass.entities?.[entity]?.device_id;
  const device = deviceId ? hass.devices?.[deviceId] : undefined;
  const name =
    device?.name_by_user ||
    device?.name ||
    (state?.attributes.shop as string | undefined) ||
    String(state?.attributes.friendly_name ?? entity);
  return name.replace(/^M Room\s+/, "");
}

export function shopView(hass: HomeAssistant, entity: string): ShopView {
  const state = hass.states[entity];
  const s = siblings(hass, entity);
  const binary = (st?: HassEntityState) => (text(st) === null ? null : st!.state === "on");
  return {
    entity,
    name: shopName(hass, entity, state),
    wait: num(state),
    queueState: text(s.queue_state),
    inQueue: num(s.clients_in_queue),
    inService: num(s.clients_in_service),
    barbers: num(s.barbers),
    open: binary(s.open),
    closingSoon: binary(s.closing_soon) === true,
    opens: text(s.opens),
    closes: text(s.closes),
    nextOpening:
      text(s.next_opening) ?? (state?.attributes.next_opening as string | undefined) ?? null,
    joinUrl: (state?.attributes.join_url as string | undefined) ?? null,
    barber: (state?.attributes.barber as string | undefined) || null,
    distance: num(s.distance),
    distanceUnit: (s.distance?.attributes.unit_of_measurement as string | undefined) ?? "km",
    available: !!state && state.state !== "unavailable",
  };
}

export function level(wait: number | null, greenBelow: number, yellowBelow: number): Level {
  if (wait === null) return "none";
  if (wait < greenBelow) return "green";
  if (wait < yellowBelow) return "yellow";
  return "red";
}

/** Minutes before a closed shop opens within the hour counts as opening soon. */
export const OPENING_SOON_MIN = 60;

/**
 * True when the shop is closed. The queue can already read "open" before the
 * doors open, but nobody can join it then and the wait is only a guess.
 */
export function isClosed(shop: ShopView): boolean {
  return shop.available && shop.open === false;
}

/** True when a shop takes customers now: open, with the queue open. */
export function isServing(shop: ShopView): boolean {
  return shop.open !== false && shop.queueState === "open";
}

/** The next opening time of a closed shop: later today, or the next day. */
export function nextOpening(shop: ShopView, now = new Date()): string | null {
  if (shop.opens && new Date(shop.opens) > now) return shop.opens;
  return shop.nextOpening && new Date(shop.nextOpening) > now ? shop.nextOpening : null;
}

/** Whole minutes until a closed shop opens, when that is within the hour. */
export function opensInMinutes(shop: ShopView, now = new Date()): number | null {
  if (!isClosed(shop)) return null;
  const next = nextOpening(shop, now);
  if (!next) return null;
  const minutes = Math.ceil((new Date(next).getTime() - now.getTime()) / 60000);
  return minutes > 0 && minutes <= OPENING_SOON_MIN ? minutes : null;
}

/** The entity of the shortest wait among shops that are open and take customers. */
export function shortest(shops: ShopView[]): string | null {
  const open = shops.filter((s) => s.wait !== null && isServing(s));
  if (!open.length) return null;
  open.sort((a, b) => a.wait! - b.wait! || (a.inQueue ?? 0) - (b.inQueue ?? 0));
  return open[0].entity;
}

/** Shops in display order. Shops without a value keep their place after the others. */
export function sortShops(shops: ShopView[], order: SortOrder): ShopView[] {
  if (order === "manual") return shops;
  const key = (s: ShopView): number | null =>
    order === "distance" ? s.distance : isServing(s) ? s.wait : null;
  return shops
    .map((shop, index) => ({ shop, index, value: key(shop) }))
    .sort((a, b) => {
      if (a.value === null || b.value === null) {
        return a.value === b.value ? a.index - b.index : a.value === null ? 1 : -1;
      }
      return a.value - b.value || a.index - b.index;
    })
    .map((x) => x.shop);
}
