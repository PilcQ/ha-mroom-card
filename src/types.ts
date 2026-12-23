export type Language = "auto" | "fi" | "en";
export type SortOrder = "distance" | "wait" | "manual";

export interface MroomCardConfig {
  type: string;
  /** Wait time sensors of the shops, in display order. Empty: every M Room shop. */
  entities?: string[];
  title?: string;
  /** Green below this many minutes. */
  green_below?: number;
  /** Yellow below this many minutes, red from it up. */
  yellow_below?: number;
  show_details?: boolean;
  show_join?: boolean;
  show_shortest?: boolean;
  show_distance?: boolean;
  /** Name of the barber with the shortest queue, on the shortest-queue shop. */
  show_barber?: boolean;
  /** distance: nearest first (default); wait: shortest wait first; manual: as listed. */
  sort?: SortOrder;
  language?: Language;
}

export interface HassEntityState {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
}

export interface HassEntityRegistryEntry {
  entity_id: string;
  device_id?: string | null;
  platform?: string;
  translation_key?: string | null;
}

export interface HassDevice {
  id: string;
  name?: string | null;
  name_by_user?: string | null;
}

export interface HassLocale {
  language?: string;
  number_format?: string;
  time_format?: string;
  time_zone?: string;
}

/** The parts of the Home Assistant frontend `hass` object this card uses. */
export interface HomeAssistant {
  states: Record<string, HassEntityState>;
  entities?: Record<string, HassEntityRegistryEntry>;
  devices?: Record<string, HassDevice>;
  language?: string;
  locale?: HassLocale;
  config?: { time_zone?: string };
}
