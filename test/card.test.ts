import { beforeEach, describe, expect, it, vi } from "vitest";
import { MroomCard } from "../src/mroom-card";
import { MroomCardEditor, editorSchema } from "../src/editor";
import { formatDistance, formatNumber, formatOpening, formatTime } from "../src/format";
import { localizer, resolveLanguage } from "../src/localize";
import { findWaitSensors, level, shopView, shortest } from "../src/shops";
import { HYVINKAA, RIIHIMAKI, makeHass } from "./fixtures";

async function mount(config: Record<string, unknown>, hass = makeHass([RIIHIMAKI, HYVINKAA])) {
  const card = document.createElement("mroom-card") as MroomCard;
  card.setConfig({ type: "custom:mroom-card", ...config });
  card.hass = hass;
  document.body.appendChild(card);
  await card.updateComplete;
  return card;
}

const rows = (card: MroomCard) => [...card.shadowRoot!.querySelectorAll(".shop")];
const textOf = (el: Element, sel: string) =>
  el.querySelector(sel)?.textContent?.replace(/\s+/g, " ").trim();

describe("mroom-card", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-19T10:00:00Z"));
  });

  it("is registered for the card picker", () => {
    expect(window.customCards?.some((c) => c.type === "mroom-card")).toBe(true);
    expect(MroomCard.getStubConfig()).toEqual({});
    expect(new MroomCard().getGridOptions().columns).toBe(6);
  });

  it("rejects bad entities", () => {
    const card = new MroomCard();
    expect(() => card.setConfig({ type: "x", entities: ["date.a"] })).toThrow();
    expect(() =>
      card.setConfig({ type: "x", entities: "sensor.a" as unknown as string[] }),
    ).toThrow();
  });

  it("finds all shops and colours the wait", async () => {
    const card = await mount({});
    const [r, h] = rows(card);
    expect(rows(card)).toHaveLength(2);
    expect(card.getCardSize()).toBe(5);
    expect(textOf(r, ".label")).toBe("Riihimäki, Keskuskatu");
    expect(textOf(h, ".name")).toBe("Hyvinkää, Uudenmaankatu 13 km Lyhin");
    expect(textOf(r, ".wait")).toBe("137min");
    expect(r.classList.contains("red")).toBe(true);
    expect(h.classList.contains("green")).toBe(true);
    expect(textOf(r, ".status")).toBe("Auki 9.00–15.00");
    expect(textOf(r, ".details")).toBe("7 jonossa · 2 palveltavana · 2 parturia");
    expect(textOf(h, ".details")).toBe("0 jonossa · 0 palveltavana · 1 parturi");
    expect(r.querySelector("a.join")?.getAttribute("href")).toBe(
      "https://my.mroom.com/barbershop/1",
    );
  });

  it("keeps the configured order and options", async () => {
    const card = await mount({
      entities: ["sensor.m_room_hyvinkaa_uudenmaankatu_wait_time"],
      title: "Oma",
      show_details: false,
      show_join: false,
      green_below: 5,
      yellow_below: 10,
    });
    const [h] = rows(card);
    expect(rows(card)).toHaveLength(1);
    expect(h.querySelector(".details")).toBeNull();
    expect(h.querySelector("a.join")).toBeNull();
    expect(h.querySelector(".badge")).toBeNull();
    expect(h.classList.contains("red")).toBe(true);
  });

  it("shows full, closing and closed queues", async () => {
    const hass = makeHass([
      { ...RIIHIMAKI, wait: "unknown", queue: "full" },
      { ...HYVINKAA, wait: "0", closingSoon: "on" },
      {
        ...HYVINKAA,
        slug: "m_room_tampere",
        device: "dev_t",
        name: "M Room Tampere",
        wait: "unknown",
        queue: "closed",
        open: "off",
        opens: "2026-12-19T14:00:00+00:00",
      },
      {
        ...HYVINKAA,
        slug: "m_room_x",
        device: "dev_x",
        name: "X",
        wait: "unknown",
        queue: "closed",
        open: "off",
        opens: undefined,
        closes: undefined,
      },
    ]);
    const card = await mount({}, hass);
    const byName = Object.fromEntries(rows(card).map((r) => [textOf(r, ".label"), r]));
    const r = byName["Riihimäki, Keskuskatu"];
    expect(textOf(r, ".status")).toBe("Jono täynnä · sulkeutuu 15.00");
    expect(textOf(r, ".wait")).toBe("–");
    expect(r.classList.contains("none")).toBe(true);
    expect(r.querySelector("a.join")).toBeNull();
    expect(textOf(byName["Hyvinkää, Uudenmaankatu"], ".status")).toBe("Sulkeutuu pian, klo 17.00");
    expect(textOf(byName["Tampere"], ".status")).toBe("Aukeaa 16.00");
    expect(byName["Tampere"].querySelector(".details")).toBeNull();
    expect(textOf(byName["X"], ".status")).toBe("Tänään suljettu");
  });

  it("hides the wait of a closed shop even when its queue is open", async () => {
    const early = { ...RIIHIMAKI, wait: "97", queue: "open", open: "off" };
    const hass = makeHass([
      { ...early, opens: "2026-12-19T12:00:00+00:00", closes: "2026-12-19T18:00:00+00:00" },
      {
        ...HYVINKAA,
        wait: "97",
        open: "off",
        opens: "2026-12-19T10:25:00+00:00",
        closes: "2026-12-19T16:00:00+00:00",
      },
      { ...HYVINKAA, slug: "m_room_h", device: "dev_x", name: "M Room Hämeenlinna", wait: "37" },
    ]);
    const entities = [
      "sensor.m_room_riihimaki_keskuskatu_wait_time",
      "sensor.m_room_hyvinkaa_uudenmaankatu_wait_time",
      "sensor.m_room_h_wait_time",
    ];
    const card = await mount({ sort: "manual", entities }, hass);
    const [night, dawn, open] = rows(card);
    expect(night.classList.contains("none")).toBe(true);
    expect(night.classList.contains("closed")).toBe(true);
    expect(textOf(night, ".wait")).toBe("Kiinni");
    expect(night.querySelector("ha-icon")?.getAttribute("icon")).toBe("mdi:weather-night");
    expect(textOf(night, ".status")).toBe("Aukeaa 14.00");
    expect(night.querySelector("a.join")).toBeNull();
    expect(night.querySelector(".badge")).toBeNull();
    expect(textOf(dawn, ".wait")).toBe("Kohta");
    expect(dawn.querySelector("ha-icon")?.getAttribute("icon")).toBe("mdi:weather-sunset-up");
    expect(textOf(dawn, ".status")).toBe("Aukeaa 25 min päästä, klo 12.25");
    expect(dawn.querySelector("a.join")).toBeNull();
    // Only the open shop can be the shortest, though its wait is longer.
    expect(open.querySelector(".badge")).not.toBeNull();
    expect(open.querySelector("a.join")).not.toBeNull();
    const en = await mount({ language: "en", sort: "manual", entities }, hass);
    expect(textOf(rows(en)[1], ".status")).toBe("Opens in 25 min, at 12.25");
    expect(textOf(rows(en)[0], ".wait")).toBe("Closed");
  });

  it("shows the next opening from the wait sensor after closing", async () => {
    const hass = makeHass([
      {
        ...RIIHIMAKI,
        wait: "unknown",
        queue: "full",
        open: "off",
        opens: undefined,
        closes: undefined,
      },
    ]);
    hass.states["sensor.m_room_riihimaki_keskuskatu_wait_time"].attributes.next_opening =
      "2026-12-21T08:00:00+00:00";
    const card = await mount({}, hass);
    expect(textOf(rows(card)[0], ".status")).toBe("Aukeaa ma 10.00");
    const en = await mount({ language: "en" }, hass);
    expect(textOf(rows(en)[0], ".status")).toBe("Opens ma 10.00");
  });

  it("warns when there are no shops and shows unavailable shops", async () => {
    const card = await mount({}, makeHass([]));
    expect(card.shadowRoot!.querySelector(".warning")?.textContent).toContain("M Room");
    const missing = await mount({ entities: ["sensor.missing_wait_time"] });
    expect(textOf(rows(missing)[0], ".status")).toBe("Ei tietoja");
  });

  it("opens more info on click and Enter", async () => {
    const card = await mount({});
    const events: string[] = [];
    card.addEventListener("hass-more-info", (e) => events.push((e as CustomEvent).detail.entityId));
    const [r] = rows(card) as HTMLElement[];
    r.click();
    r.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    r.dispatchEvent(new KeyboardEvent("keydown", { key: "x" }));
    expect(events).toEqual([
      "sensor.m_room_riihimaki_keskuskatu_wait_time",
      "sensor.m_room_riihimaki_keskuskatu_wait_time",
    ]);
  });

  it("works without the entity registry", async () => {
    const hass = makeHass([RIIHIMAKI, HYVINKAA], { registry: false });
    expect(findWaitSensors(hass)).toHaveLength(2);
    const view = shopView(hass, "sensor.m_room_riihimaki_keskuskatu_wait_time");
    expect(view.inQueue).toBe(7);
    expect(view.queueState).toBe("open");
    expect(view.name).toBe("Riihimäki, Keskuskatu Wait time");
  });

  it("speaks English", async () => {
    const card = await mount({ language: "en" });
    expect(textOf(rows(card)[0], ".details")).toBe("7 in queue · 2 being served · 2 barbers");
    expect(resolveLanguage(undefined, "fi")).toBe("fi");
    expect(localizer("en")("in_queue", { count: 3 })).toBe("3 in queue");
  });
});

describe("helpers", () => {
  it("levels and shortest", () => {
    expect(level(null, 20, 60)).toBe("none");
    expect(level(19, 20, 60)).toBe("green");
    expect(level(20, 20, 60)).toBe("yellow");
    expect(level(60, 20, 60)).toBe("red");
    const hass = makeHass([
      RIIHIMAKI,
      HYVINKAA,
      { ...HYVINKAA, slug: "b", device: "b", inQueue: "3" },
    ]);
    const views = findWaitSensors(hass).map((e) => shopView(hass, e));
    expect(shortest(views)).toBe("sensor.m_room_hyvinkaa_uudenmaankatu_wait_time");
    expect(shortest([])).toBeNull();
  });

  it("formats in the user's format", () => {
    const iso = "2026-12-19T15:00:00+00:00";
    const fi = makeHass([]);
    expect(formatTime(fi, iso)).toBe("17.00");
    expect(formatTime(fi, "bad")).toBe("");
    const us = makeHass([], {
      locale: {
        language: "en",
        time_format: "12",
        number_format: "comma_decimal",
        time_zone: "server",
      },
    });
    expect(formatTime(us, iso)).toBe("5:00 PM");
    expect(formatNumber(us, 1234)).toBe("1,234");
    expect(
      formatNumber(makeHass([], { locale: { language: "fi", number_format: "none" } }), 1234),
    ).toBe("1234");
    expect(
      formatNumber(
        makeHass([], { locale: { language: "fi", number_format: "decimal_comma" } }),
        1234,
      ),
    ).toBe("1.234");
    expect(formatOpening(fi, "2026-12-21T08:00:00+00:00", new Date("2026-12-19T10:00:00Z"))).toBe(
      "ma 10.00",
    );
    expect(formatOpening(fi, iso, new Date("2026-12-19T10:00:00Z"))).toBe("17.00");
    expect(formatOpening(fi, "bad")).toBe("");
  });
});

describe("mroom-card-editor", () => {
  it("shows the distance after the shop name", async () => {
    const card = await mount({});
    const [riihimaki, hyvinkaa] = rows(card);
    expect(textOf(riihimaki, ".distance")).toBe("0,3 km");
    expect(textOf(hyvinkaa, ".distance")).toBe("13 km");
    expect(
      (card.shadowRoot!.querySelector("ha-card") as unknown as { header: string }).header,
    ).toBe("M Room");
    const hidden = await mount({ show_distance: false });
    expect(hidden.shadowRoot!.querySelector(".distance")).toBeNull();
    const plain = await mount({}, makeHass([RIIHIMAKI, HYVINKAA], { registry: false }));
    expect(textOf(rows(plain)[0], ".distance")).toBe("0,3 km");
  });

  it("names the barber of the shortest queue", async () => {
    const card = await mount({});
    const [riihimaki, hyvinkaa] = rows(card);
    expect(textOf(hyvinkaa, ".barber")).toBe("Lyhin jono: Make");
    expect(riihimaki.querySelector(".barber")).toBeNull();
    expect(hyvinkaa.querySelector(".barber a")).toBeNull();
    const off = await mount({ show_barber: false });
    expect(off.shadowRoot!.querySelector(".barber")).toBeNull();
    const closed = await mount(
      {},
      makeHass([RIIHIMAKI, { ...HYVINKAA, open: "off", queue: "closed", wait: "unknown" }]),
    );
    expect(closed.shadowRoot!.querySelector(".barber")).toBeNull();
  });

  it("sorts by distance, wait or as listed", async () => {
    const names = (card: MroomCard) => rows(card).map((r) => textOf(r, ".label"));
    const far = { ...HYVINKAA, slug: "m_room_far", name: "M Room Far", device: "dev_f" };
    const hass = makeHass([HYVINKAA, RIIHIMAKI, { ...far, distance: undefined, wait: "5" }]);
    expect(names(await mount({}, hass))).toEqual([
      "Riihimäki, Keskuskatu",
      "Hyvinkää, Uudenmaankatu",
      "Far",
    ]);
    expect(names(await mount({ sort: "wait" }, hass))).toEqual([
      "Far",
      "Hyvinkää, Uudenmaankatu",
      "Riihimäki, Keskuskatu",
    ]);
    const listed = [
      "sensor.m_room_hyvinkaa_uudenmaankatu_wait_time",
      "sensor.m_room_riihimaki_keskuskatu_wait_time",
    ];
    expect(names(await mount({ sort: "manual", entities: listed }, hass))).toEqual([
      "Hyvinkää, Uudenmaankatu",
      "Riihimäki, Keskuskatu",
    ]);
  });

  it("draws again only when its own entities, the settings or the minute change", async () => {
    const card = await mount({});
    const render = vi.spyOn(card as unknown as { render(): unknown }, "render");
    const update = async (states: Record<string, unknown>, other = {}) => {
      card.hass = {
        ...card.hass!,
        ...other,
        states: { ...card.hass!.states, ...states },
      } as typeof card.hass;
      await card.updateComplete;
      return render.mock.calls.length;
    };
    const light = { entity_id: "light.a", state: "on", attributes: {} };
    expect(await update({ "light.a": light })).toBe(0);

    const id = "sensor.m_room_riihimaki_keskuskatu_wait_time";
    expect(await update({ [id]: { ...card.hass!.states[id], state: "15" } })).toBe(1);
    expect(textOf(rows(card)[0], ".wait")).toBe("15min");

    expect(await update({}, { language: "en", locale: { language: "en" } })).toBe(2);
    expect(await update({ "light.a": { ...light, state: "off" } })).toBe(2);
    vi.setSystemTime(new Date("2026-12-19T10:01:00Z"));
    expect(await update({ "light.a": light })).toBe(3);

    card.setConfig({ type: "custom:mroom-card", title: "X" });
    await card.updateComplete;
    expect(render.mock.calls.length).toBe(4);
  });

  it("formats distances in the user's format", () => {
    const en = makeHass([], { locale: { language: "en", number_format: "language" } });
    expect(formatDistance(en, 2.44, "mi")).toBe("2.4\u00a0mi");
    expect(formatDistance(en, 1234.4, "km")).toBe("1,234\u00a0km");
    const none = makeHass([], { locale: { language: "fi", number_format: "none" } });
    expect(formatDistance(none, 1234.4, "km")).toBe("1234\u00a0km");
  });

  it("drops defaults from the config", async () => {
    const editor = document.createElement("mroom-card-editor") as MroomCardEditor;
    editor.setConfig({ type: "custom:mroom-card" });
    editor.hass = makeHass([RIIHIMAKI]);
    document.body.appendChild(editor);
    await editor.updateComplete;
    expect(editor.shadowRoot!.querySelector("ha-form")).not.toBeNull();
    let config: Record<string, unknown> | undefined;
    editor.addEventListener("config-changed", (e) => (config = (e as CustomEvent).detail.config));
    editor.shadowRoot!.querySelector("ha-form")!.dispatchEvent(
      new CustomEvent("value-changed", {
        detail: {
          value: { green_below: 20, yellow_below: 45, title: "", entities: [], show_join: false },
        },
      }),
    );
    expect(config).toEqual({ type: "custom:mroom-card", yellow_below: 45, show_join: false });
    expect(editorSchema((k) => k)[0].name).toBe("entities");
  });
});
