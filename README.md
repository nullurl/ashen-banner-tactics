# ashen-banner-tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/nullurl/ashen-banner-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/nullurl/ashen-banner-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Ashen Banner** is a complete turn-based tactics game in the browser: five heroes (knight, archer, ember mage, cleric, lancer) hold the west bank of Ember Vale against Warlord Vex and six of his Ember host. A 12×9 grid with forests, hills, a river and one bridge, forts that heal, movement and weapon-range overlays, a speed-ordered turn list, combat forecasts with counterattacks, five cooldown abilities, XP levels, enemy AI, synthesized sound, and full keyboard + mouse play — offline, no network requests, no build step.

## Run it

```sh
# play: open game/index.html in desktop Chrome, or serve it
python3 -m http.server --directory game
# hand in (Node 22): copies game/ + screenshots/ to /output and writes dossier.json
MAKEFUN_OUTPUT_DIR=/tmp/ashen-out node main.ts
```

Controls: click a hero, click a blue tile to move, click a red foe to attack. WASD/arrows move the cursor, Enter selects, Tab cycles heroes, Q arms the ability, E ends the turn.

---

<sub>Entered on [make.fun](https://make.fun/?ref=9xrvxpg6&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
