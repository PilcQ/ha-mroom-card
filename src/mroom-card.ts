import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { formatDistance, formatNumber, formatOpening, formatTime } from "./format";
import { localizer, resolveLanguage, type LocalizeFunc } from "./localize";
import {
  findWaitSensors,
  isClosed,
  isServing,
  level,
  nextOpening,
  opensInMinutes,
  shopView,
  shortest,
  sortShops,
  watchedEntities,
  type ShopView,
} from "./shops";
import type { HomeAssistant, MroomCardConfig } from "./types";
import "./editor";
import { register } from "./register";

declare const __VERSION__: string;
export const CARD_VERSION = __VERSION__;

export const DEFAULTS = {
  green_below: 20,
  yellow_below: 60,
  show_details: true,
  show_join: true,
  show_shortest: true,
  show_distance: true,
  show_barber: true,
  sort: "distance",
} as const;

export class MroomCard extends LitElement {
  static override properties = {
    hass: { attribute: false },
    _config: { state: true },
  };

  hass?: HomeAssistant;
  private _config?: MroomCardConfig;
  private _watched: string[] | null = null;
  private _minute = 0;

  static getConfigElement(): HTMLElement {
    return document.createElement("mroom-card-editor");
  }

  static getStubConfig(): Partial<MroomCardConfig> {
    return {};
  }

  setConfig(config: MroomCardConfig): void {
    if (!config) throw new Error("Invalid configuration");
    if (config.entities && !Array.isArray(config.entities)) {
      throw new Error("entities must be a list of wait time sensors");
    }
    for (const entity of config.entities ?? []) {
      if (typeof entity !== "string" || !entity.startsWith("sensor.")) {
        throw new Error("entities must be M Room wait time sensors (sensor.*)");
      }
    }
    this._config = { ...config };
  }

  getCardSize(): number {
    return 1 + this._entities().length * 2;
  }

  getGridOptions() {
    return { columns: 6, min_columns: 4, min_rows: 2 };
  }

  private _entities(): string[] {
    if (!this.hass) return [];
    return this._config?.entities?.length ? this._config.entities : findWaitSensors(this.hass);
  }

  private _option<K extends keyof typeof DEFAULTS>(key: K): (typeof DEFAULTS)[K] {
    return (this._config?.[key] ?? DEFAULTS[key]) as (typeof DEFAULTS)[K];
  }

  private _moreInfo(entityId: string): void {
    this.dispatchEvent(
      new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }),
    );
  }

  /**
   * Home Assistant sets hass on every state change in the home. Draw again only when
   * an M Room entity or a setting changed, or the minute did (the opening countdown).
   */
  protected override shouldUpdate(changed: PropertyValues): boolean {
    const old = changed.get("hass") as HomeAssistant | undefined;
    const hass = this.hass;
    if (changed.has("_config") || !old || !hass) return true;
    if (
      !this._watched ||
      old.entities !== hass.entities ||
      old.devices !== hass.devices ||
      old.locale !== hass.locale ||
      old.language !== hass.language ||
      old.config !== hass.config
    ) {
      return true;
    }
    if (Math.floor(Date.now() / 60000) !== this._minute) return true;
    return this._watched.some((id) => old.states[id] !== hass.states[id]);
  }

  protected override willUpdate(): void {
    this._minute = Math.floor(Date.now() / 60000);
    this._watched = this.hass ? watchedEntities(this.hass, this._entities()) : null;
  }

  protected override render() {
    if (!this.hass || !this._config) return nothing;
    const t = localizer(resolveLanguage(this.hass, this._config.language));
    const entities = this._entities();
    const title = this._config.title ?? t("title");
    if (!entities.length) {
      return html`<ha-card .header=${title}><div class="warning">${t("no_shops")}</div></ha-card>`;
    }
    const shops = sortShops(
      entities.map((e) => shopView(this.hass!, e)),
      this._option("sort"),
    );
    const best = this._option("show_shortest") && shops.length > 1 ? shortest(shops) : null;
    return html`
      <ha-card .header=${title}>
        <div class="shops">
          ${shops.map((shop) => this._renderShop(shop, shop.entity === best, t))}
        </div>
      </ha-card>
    `;
  }

  private _status(shop: ShopView, t: LocalizeFunc): string {
    const hass = this.hass!;
    const time = (iso: string | null) => (iso ? formatTime(hass, iso) : "");
    if (!shop.available) return t("unavailable");
    if (shop.open && shop.queueState === "full") {
      return shop.closes
        ? `${t("queue_full")} · ${t("closes_at", { time: time(shop.closes) })}`
        : t("queue_full");
    }
    if (shop.open && shop.closingSoon && shop.closes) {
      return t("closing_soon", { closes: time(shop.closes) });
    }
    if (shop.open && shop.opens && shop.closes) {
      return t("open_hours", { opens: time(shop.opens), closes: time(shop.closes) });
    }
    if (shop.open === false) {
      const next = nextOpening(shop);
      const soon = opensInMinutes(shop);
      if (next && soon !== null) {
        return t("opens_in", { count: formatNumber(hass, soon), time: time(next) });
      }
      if (next) return t("opens_at", { time: formatOpening(hass, next) });
      return shop.opens || shop.closes ? t("closed") : t("closed_today");
    }
    if (shop.queueState === "full") return t("queue_full");
    return "";
  }

  private _details(shop: ShopView, t: LocalizeFunc): string {
    const n = (v: number) => formatNumber(this.hass, v);
    const parts: string[] = [];
    if (shop.inQueue !== null) parts.push(t("in_queue", { count: n(shop.inQueue) }));
    if (shop.inService !== null) parts.push(t("in_service", { count: n(shop.inService) }));
    if (shop.barbers) {
      parts.push(shop.barbers === 1 ? t("barbers_one") : t("barbers", { count: n(shop.barbers) }));
    }
    return parts.join(" · ");
  }

  private _renderShop(shop: ShopView, isBest: boolean, t: LocalizeFunc): TemplateResult {
    const closed = isClosed(shop);
    const lvl = closed
      ? "none"
      : level(shop.wait, this._option("green_below"), this._option("yellow_below"));
    const showDetails = this._option("show_details") && shop.open !== false;
    const details = showDetails ? this._details(shop, t) : "";
    const canJoin = this._option("show_join") && shop.joinUrl && isServing(shop);
    return html`
      <div
        class="shop ${lvl} ${closed ? "closed" : ""}"
        role="button"
        tabindex="0"
        @click=${() => this._moreInfo(shop.entity)}
        @keydown=${(e: KeyboardEvent) => {
          if (e.key === "Enter" || e.key === " ") this._moreInfo(shop.entity);
        }}
      >
        <div class="info">
          <div class="name">
            <span class="label">${shop.name}</span>
            ${
              this._option("show_distance") && shop.distance !== null
                ? html`<span class="distance"
                    >${formatDistance(this.hass, shop.distance, shop.distanceUnit)}</span
                  >`
                : nothing
            }
            ${isBest ? html`<span class="badge">${t("shortest")}</span>` : nothing}
          </div>
          <div class="status">${this._status(shop, t)}</div>
          ${
            isBest && this._option("show_barber") && shop.barber
              ? html`<div class="barber">${t("shortest_barber", { name: shop.barber })}</div>`
              : nothing
          }
          ${details ? html`<div class="details">${details}</div>` : nothing}
          ${
            canJoin
              ? html`<a
                  class="join"
                  href=${shop.joinUrl!}
                  target="_blank"
                  rel="noopener noreferrer"
                  @click=${(e: Event) => e.stopPropagation()}
                  >${t("join")}</a
                >`
              : nothing
          }
        </div>
        <div class="wait">
          ${
            closed
              ? this._closedSign(opensInMinutes(shop) !== null, t)
              : shop.wait === null
                ? html`<span class="value">–</span>`
                : html`<span class="value">${formatNumber(this.hass, shop.wait)}</span
                    ><span class="unit">${t("minutes")}</span>`
          }
        </div>
      </div>
    `;
  }

  /** A night moon when closed, a sunrise when the doors open within the hour. */
  private _closedSign(soon: boolean, t: LocalizeFunc): TemplateResult {
    return html`<div class="sign ${soon ? "soon" : "night"}">
      <ha-icon icon=${soon ? "mdi:weather-sunset-up" : "mdi:weather-night"}></ha-icon>
      <span class="sign-text">${t(soon ? "sign_opening" : "sign_closed")}</span>
    </div>`;
  }

  static override styles = css`
    :host {
      --mroom-green: var(--success-color, #43a047);
      --mroom-yellow: var(--warning-color, #ffa000);
      --mroom-red: var(--error-color, #db4437);
      --mroom-none: var(--disabled-text-color, #9e9e9e);
    }
    .shops {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 0 16px 16px;
    }
    .shop {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 12px;
      border-radius: var(--ha-card-border-radius, 12px);
      border-left: 6px solid var(--level);
      background: color-mix(in srgb, var(--level) 10%, transparent);
      cursor: pointer;
    }
    .shop:focus-visible {
      outline: 2px solid var(--primary-color);
    }
    .green {
      --level: var(--mroom-green);
    }
    .yellow {
      --level: var(--mroom-yellow);
    }
    .red {
      --level: var(--mroom-red);
    }
    .none {
      --level: var(--mroom-none);
    }
    .info {
      flex: 1;
      min-width: 0;
    }
    .name {
      font-weight: 600;
      font-size: 1.05em;
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .distance {
      font-weight: 400;
      font-size: 0.85em;
      color: var(--secondary-text-color);
      white-space: nowrap;
    }
    .badge {
      font-size: 0.7em;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      padding: 1px 6px;
      border-radius: 8px;
      background: var(--level);
      color: var(--text-primary-color, #fff);
    }
    .barber {
      font-size: 0.9em;
      font-weight: 500;
      color: var(--primary-text-color);
    }
    .status,
    .details {
      color: var(--secondary-text-color);
      font-size: 0.9em;
    }
    .join {
      display: inline-block;
      margin-top: 4px;
      font-size: 0.9em;
      color: var(--primary-color);
      text-decoration: none;
    }
    .join:hover {
      text-decoration: underline;
    }
    .wait {
      text-align: right;
      color: var(--level);
      white-space: nowrap;
    }
    .value {
      font-size: 2.2em;
      font-weight: 700;
      line-height: 1;
    }
    .unit {
      margin-left: 2px;
      font-size: 0.9em;
      font-weight: 600;
    }
    .closed .name {
      color: var(--secondary-text-color);
    }
    .sign {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      min-width: 56px;
    }
    .sign ha-icon {
      --mdc-icon-size: 32px;
    }
    .sign.soon ha-icon {
      color: var(--mroom-yellow);
    }
    .sign-text {
      font-size: 0.75em;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .warning {
      padding: 0 16px 16px;
      color: var(--warning-color);
    }
  `;
}

register("mroom-card", MroomCard);

declare global {
  interface Window {
    customCards?: Array<Record<string, unknown>>;
  }
}

window.customCards = window.customCards ?? [];
if (!window.customCards.some((c) => c.type === "mroom-card")) {
  window.customCards.push({
    type: "mroom-card",
    name: "M Room Card",
    description: localizer(resolveLanguage(undefined))("description"),
    preview: true,
    documentationURL: "https://github.com/PilcQ/ha-mroom",
  });
}

console.info(
  `%c M ROOM CARD %c ${CARD_VERSION} `,
  "color: white; background: #18181b; font-weight: 700;",
  "color: #18181b; background: #22c55e; font-weight: 700;",
);
