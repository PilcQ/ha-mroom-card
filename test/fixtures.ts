import type { HassEntityRegistryEntry, HassEntityState, HomeAssistant } from "../src/types";

interface ShopInput {
  slug: string;
  name: string;
  device: string;
  wait: string;
  queue: string;
  inQueue?: string;
  inService?: string;
  barbers?: string;
  open?: string;
  closingSoon?: string;
  opens?: string;
  closes?: string;
  distance?: string;
  barber?: string;
}

export const RIIHIMAKI: ShopInput = {
  slug: "m_room_riihimaki_keskuskatu",
  name: "M Room Riihimäki, Keskuskatu",
  device: "dev_r",
  wait: "137",
  queue: "open",
  inQueue: "7",
  inService: "2",
  barbers: "2",
  open: "on",
  closingSoon: "off",
  opens: "2026-12-19T07:00:00+00:00",
  closes: "2026-12-19T13:00:00+00:00",
  distance: "0.34",
};

export const HYVINKAA: ShopInput = {
  slug: "m_room_hyvinkaa_uudenmaankatu",
  name: "M Room Hyvinkää, Uudenmaankatu",
  device: "dev_h",
  wait: "12",
  queue: "open",
  inQueue: "0",
  inService: "0",
  barbers: "1",
  barber: "Make",
  open: "on",
  closingSoon: "off",
  opens: "2026-12-19T07:00:00+00:00",
  closes: "2026-12-19T15:00:00+00:00",
  distance: "12.87",
};

export function makeHass(
  shops: ShopInput[],
  options: { registry?: boolean; locale?: HomeAssistant["locale"] } = {},
): HomeAssistant {
  const states: Record<string, HassEntityState> = {};
  const entities: Record<string, HassEntityRegistryEntry> = {};
  const devices: HomeAssistant["devices"] = {};
  const add = (id: string, state: string, key: string, device: string, attrs = {}) => {
    states[id] = { entity_id: id, state, attributes: attrs };
    entities[id] = { entity_id: id, device_id: device, platform: "mroom", translation_key: key };
  };
  for (const s of shops) {
    devices[s.device] = { id: s.device, name: s.name };
    add(`sensor.${s.slug}_wait_time`, s.wait, "wait_time", s.device, {
      join_url: "https://my.mroom.com/barbershop/1",
      barber: s.barber ?? null,
      friendly_name: `${s.name} Wait time`,
    });
    add(`sensor.${s.slug}_queue`, s.queue, "queue_state", s.device);
    add(`sensor.${s.slug}_in_queue`, s.inQueue ?? "unknown", "clients_in_queue", s.device);
    add(`sensor.${s.slug}_being_served`, s.inService ?? "unknown", "clients_in_service", s.device);
    add(`sensor.${s.slug}_barbers_working`, s.barbers ?? "unknown", "barbers", s.device);
    add(`sensor.${s.slug}_opens_today`, s.opens ?? "unknown", "opens", s.device);
    add(`sensor.${s.slug}_closes_today`, s.closes ?? "unknown", "closes", s.device);
    if (s.distance)
      add(`sensor.${s.slug}_distance`, s.distance, "distance", s.device, {
        unit_of_measurement: "km",
      });
    add(`binary_sensor.${s.slug}_open`, s.open ?? "off", "open", s.device);
    add(`binary_sensor.${s.slug}_closing_soon`, s.closingSoon ?? "off", "closing_soon", s.device);
  }
  return {
    states,
    entities: options.registry === false ? undefined : entities,
    devices: options.registry === false ? undefined : devices,
    language: "fi",
    locale: options.locale ?? {
      language: "fi",
      number_format: "language",
      time_format: "24",
      time_zone: "server",
    },
    config: { time_zone: "Europe/Helsinki" },
  };
}
