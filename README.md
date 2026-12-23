# M Room Card for Home Assistant

[![Validate](https://github.com/PilcQ/ha-mroom-card/actions/workflows/validate.yml/badge.svg)](https://github.com/PilcQ/ha-mroom-card/actions/workflows/validate.yml)
[![Tests](https://github.com/PilcQ/ha-mroom-card/actions/workflows/tests.yml/badge.svg)](https://github.com/PilcQ/ha-mroom-card/actions/workflows/tests.yml)
[![Marketplace](https://img.shields.io/badge/Home%20Assistant-Marketplace-41BDF5.svg?logo=homeassistant&logoColor=white)](https://my.home-assistant.io/redirect/hacs_repository/?owner=PilcQ&repository=ha-mroom-card&category=plugin)
[![GitHub release](https://img.shields.io/github/v/release/PilcQ/ha-mroom-card)](https://github.com/PilcQ/ha-mroom-card/releases)
[![License](https://img.shields.io/github/license/PilcQ/ha-mroom-card)](LICENSE)
[![Home Assistant](https://img.shields.io/badge/Home%20Assistant-2025.2%2B-41BDF5.svg?logo=homeassistant&logoColor=white)](https://www.home-assistant.io/)
[![Installations](https://img.shields.io/github/downloads/PilcQ/ha-mroom-card/total?label=installations&color=41BDF5&logo=homeassistant&logoColor=white)](https://github.com/PilcQ/ha-mroom-card/releases)
[![Last commit](https://img.shields.io/github/last-commit/PilcQ/ha-mroom-card)](https://github.com/PilcQ/ha-mroom-card/commits/main)
[![Issues](https://img.shields.io/github/issues/PilcQ/ha-mroom-card)](https://github.com/PilcQ/ha-mroom-card/issues)
[![Stars](https://img.shields.io/github/stars/PilcQ/ha-mroom-card?style=flat)](https://github.com/PilcQ/ha-mroom-card/stargazers)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-pilcq-FFDD00?logo=buymeacoffee&logoColor=black)](https://www.buymeacoffee.com/pilcq)

💈 Home Assistant -kortti [M Room -integraatiolle](https://github.com/PilcQ/ha-mroom): parturien jonot allekkain, odotusaika isolla ja värikoodattuna.
_Dashboard card for the [M Room integration](https://github.com/PilcQ/ha-mroom): barbershop queues with the wait time in large, colour-coded figures._

<p align="center">
  <img src="docs/screenshot.png" alt="M Room -kortti: neljä parturia allekkain, odotusajat vihreänä, keltaisena, punaisena ja harmaana" width="420">
  <img src="docs/screenshot-dark.png" alt="Sama kortti tummassa teemassa" width="420">
</p>

## Ominaisuudet

- Liikkeet allekkain, ja odotusaika näkyy isolla:
  - **vihreä**, kun odotus on alle 20 min
  - **keltainen**, kun odotus on alle 60 min
  - **punainen**, kun odotus on pidempi
  - **harmaa**, kun jono on täynnä tai liike on kiinni
- Kiinni olevan liikkeen odotusaikaa ei näytetä, koska jonoon ei voi vielä liittyä. Sen paikalla on kuu ja teksti **Kiinni**, tai aurinko ja lähtölaskenta ("Aukeaa 25 min päästä"), kun liike aukeaa tunnin sisällä
- **Lyhin**-merkki sen auki olevan liikkeen kohdalla, jossa odotus on nyt lyhin
- Aukioloajat, "sulkeutuu pian", "jono täynnä" ja seuraava aukeamisaika
- Jonossa, palveltavana ja partureita töissä
- **Liity jonoon** -linkki avaa My M Roomin (vain auki olevilla liikkeillä)
- Rivin napautus avaa odotusajan historian
- Löytää liikkeet automaattisesti, joten asetuksia ei tarvita
- Visuaalinen editori, suomi ja englanti
- Ajat ja numerot näytetään Home Assistantissa valitsemassasi muodossa ja aikavyöhykkeellä

## Vaatimukset

- Home Assistant 2025.2 tai uudempi
- [M Room -integraatio](https://github.com/PilcQ/ha-mroom) asennettuna ja vähintään yksi liike valittuna

## Asennus

### Marketplace (suositeltu)

[![Avaa Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=PilcQ&repository=ha-mroom-card&category=plugin)

1. Avaa yllä oleva linkki tai mene **Asetukset → Marketplace** ja lisää `https://github.com/PilcQ/ha-mroom-card` omaksi repoksi (tyyppi: Dashboard).
2. Asenna **M Room Card** ja päivitä selain.

### Käsin

1. Lataa `mroom-card.js` [uusimmasta julkaisusta](https://github.com/PilcQ/ha-mroom-card/releases/latest) kansioon `config/www/`.
2. **Asetukset → Kojelaudat → ⋮ → Resurssit → Lisää resurssi**: `/local/mroom-card.js`, tyyppi _JavaScript-moduuli_.

## Kortin lisääminen

Muokkaa kojelautaa, valitse **Lisää kortti** ja hae **M Room**. Ilman asetuksia kortti näyttää kaikki valitsemasi liikkeet.

```yaml
type: custom:mroom-card
```

Liikkeet voi valita ja järjestää itse:

```yaml
type: custom:mroom-card
title: M Room
entities:
  - sensor.m_room_riihimaki_keskuskatu_wait_time
  - sensor.m_room_hyvinkaa_uudenmaankatu_wait_time
green_below: 15
yellow_below: 45
```

## Asetukset

| Asetus          | Oletus   | Kuvaus                                                                                          |
| --------------- | -------- | ----------------------------------------------------------------------------------------------- |
| `entities`      | kaikki   | Liikkeiden odotusaika-anturit näyttöjärjestyksessä                                              |
| `title`         | M Room   | Otsikko                                                                                         |
| `green_below`   | 20       | Vihreä, kun odotus on alle tämän (min)                                                          |
| `yellow_below`  | 60       | Keltainen, kun odotus on alle tämän (min), ja muuten punainen                                   |
| `show_details`  | true     | Näytä jonossa, palveltavana ja parturit                                                         |
| `show_join`     | true     | Näytä Liity jonoon -linkki, kun jono on avoin                                                   |
| `show_shortest` | true     | Merkitse lyhin jono, kun liikkeitä on useampi                                                   |
| `show_distance` | true     | Näytä etäisyys liikkeen nimen perässä                                                           |
| `show_barber`   | true     | Näytä lyhimmän jonon liikkeessä parturi, jolla on lyhin jono                                    |
| `sort`          | distance | Järjestys: `distance` lähin ensin, `wait` lyhin odotus ensin, `manual` valitussa järjestyksessä |
| `language`      | auto     | `auto`, `fi` tai `en`                                                                           |

Etäisyys tulee integraation Etäisyys-anturista: oletuksena kotoa, tai integraation asetuksissa valitun henkilön sijainnista, jos se on tiedossa. Yksikkö seuraa Home Assistantin yksikköjärjestelmää.

Värit tulevat teeman muuttujista `--success-color`, `--warning-color` ja `--error-color`. Niitä voi muuttaa myös muuttujilla `--mroom-green`, `--mroom-yellow`, `--mroom-red` ja `--mroom-none`.

## Vianetsintä

- **"M Room -liikkeitä ei löytynyt"**: asenna [integraatio](https://github.com/PilcQ/ha-mroom) ja valitse siinä vähintään yksi liike.
- **Odotusaika näkyy viivana**: jono on täynnä tai liike on kiinni. Silloin M Room ei anna odotusaikaa.
- **Kortti ei päivity päivityksen jälkeen**: tyhjennä selaimen välimuisti.

## In English

A dashboard card for the [M Room integration](https://github.com/PilcQ/ha-mroom). It lists your M Room shops, nearest first, with the wait time in large, colour-coded figures (green, yellow, red, grey when the queue is full or closed), hides the wait of a closed shop behind a moon (or a sunrise with a countdown when it opens within the hour) because nobody can join its queue yet, marks the shortest open queue and shows the distance after the shop name, opening hours ("Opens Mon 10:00" when closed), queue details and a join link. Texts follow your Home Assistant profile language (Finnish or English). With no options it finds all your M Room shops. Use `sort: wait` for the shortest wait first, or `sort: manual` to keep the order of `entities`. All options are in the visual editor.

## Kehitys

```bash
npm install
npm test
npm run build   # dist/mroom-card.js
```

## Tuki

Jos löydät virheen tai sinulla on idea, avaa [issue](https://github.com/PilcQ/ha-mroom-card/issues). Jos kortti on sinulle hyödyllinen, voit tarjota kahvit:

<a href="https://www.buymeacoffee.com/pilcq"><img src="https://img.shields.io/badge/Buy%20me%20a%20coffee-pilcq-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=black" alt="Buy Me a Coffee"></a>

## Lisenssi

[MIT](LICENSE). Kortti ei ole M Roomin tekemä eikä tukema.
