import { LitElement, css, html, nothing } from "lit";
import { localizer, resolveLanguage, type LocalizeKey } from "./localize";
import { INTEGRATION } from "./shops";
import type { HomeAssistant, MroomCardConfig } from "./types";

const DEFAULT_VALUES = {
  green_below: 20,
  yellow_below: 60,
  show_details: true,
  show_join: true,
  show_shortest: true,
  show_distance: true,
  show_barber: true,
  sort: "distance",
  language: "auto",
};

export function editorSchema(t: (key: LocalizeKey) => string) {
  return [
    {
      name: "entities",
      selector: {
        entity: { multiple: true, filter: [{ integration: INTEGRATION, domain: "sensor" }] },
      },
    },
    { name: "title", selector: { text: {} } },
    {
      type: "grid",
      name: "",
      schema: [
        {
          name: "green_below",
          selector: { number: { min: 1, max: 240, mode: "box", unit_of_measurement: "min" } },
        },
        {
          name: "yellow_below",
          selector: { number: { min: 1, max: 480, mode: "box", unit_of_measurement: "min" } },
        },
      ],
    },
    {
      type: "grid",
      name: "",
      schema: [
        { name: "show_details", selector: { boolean: {} } },
        { name: "show_join", selector: { boolean: {} } },
        { name: "show_shortest", selector: { boolean: {} } },
        { name: "show_distance", selector: { boolean: {} } },
        { name: "show_barber", selector: { boolean: {} } },
      ],
    },
    {
      name: "sort",
      selector: {
        select: {
          mode: "dropdown",
          options: (["distance", "wait", "manual"] as const).map((o) => ({
            value: o,
            label: t(`editor.sort.${o}`),
          })),
        },
      },
    },
    {
      name: "language",
      selector: {
        select: {
          mode: "dropdown",
          options: (["auto", "fi", "en"] as const).map((l) => ({
            value: l,
            label: t(`editor.language.${l}`),
          })),
        },
      },
    },
  ];
}

export class MroomCardEditor extends LitElement {
  static override properties = {
    hass: { attribute: false },
    _config: { state: true },
  };

  hass?: HomeAssistant;
  private _config?: MroomCardConfig;

  setConfig(config: MroomCardConfig): void {
    this._config = config;
  }

  protected override render() {
    if (!this.hass || !this._config) return nothing;
    const t = localizer(resolveLanguage(this.hass, this._config.language));
    const data = { ...DEFAULT_VALUES, ...this._config };
    return html`
      <ha-form
        .hass=${this.hass}
        .data=${data}
        .schema=${editorSchema(t)}
        .computeLabel=${(s: { name: string }) => t(`editor.${s.name}` as LocalizeKey)}
        @value-changed=${this._valueChanged}
      ></ha-form>
    `;
  }

  private _valueChanged(ev: CustomEvent<{ value: Record<string, unknown> }>): void {
    ev.stopPropagation();
    const value = { ...ev.detail.value };
    // Keep the YAML short: drop values that equal the defaults.
    for (const [key, def] of Object.entries(DEFAULT_VALUES)) {
      if (JSON.stringify(value[key]) === JSON.stringify(def)) delete value[key];
    }
    if (!value.title) delete value.title;
    if (Array.isArray(value.entities) && !value.entities.length) delete value.entities;
    const config = { ...value, type: this._config?.type ?? "custom:mroom-card" };
    this.dispatchEvent(
      new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }),
    );
  }

  static override styles = css`
    :host {
      display: block;
    }
  `;
}

if (!customElements.get("mroom-card-editor")) {
  customElements.define("mroom-card-editor", MroomCardEditor);
}
