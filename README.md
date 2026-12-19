# Arena Lab

Arenas for Marvel Nemesis ports.<br />
Runs at [nemesismods.com/arena](https://nemesismods.com/arena).

Original code by sXe_Wolverine on Discord. Provided to EsotericEngineer to publish.

## Arenas

For now, Arena Lab keeps a list of ready-made `.imperfectarena` and `.imperfectaddon` files. Building arenas here is the long-term plan.

How it works:

1. Add up to 17 `.imperfectarena` files. Each is checked when added: a package that breaks the format rules is refused, with its problems listed.
2. Put them in order. They take the stage slots after the 7 originals.
3. Add the add-ons they need (`.imperfectaddon`, such as chairs or blood). Add-ons take no stage slot. An arena that needs an add-on missing from the list shows it as missing.
4. Lab Builder installs both into a port.

Add-ons hold content from outside this game, so it's kept out of every NemesisMods repo and comes only from the packages players add. Both formats and their rules are in [`@nemesismods/workspace`](https://github.com/NemesisMods/NemesisModsCore#packages); [Turlin Engine](https://github.com/NemesisMods/TurlinEngine)'s README has the `.stage` format and the files each add-on brings.

## Shared Components

- **Arena and add-on lists:** [Lab Builder](https://nemesismods.com/builder) reads it through [`@nemesismods/workspace`](https://github.com/NemesisMods/NemesisModsCore).

## Develop

```sh
npm install
npm run dev
npm run lint && npm test && npm run build
```