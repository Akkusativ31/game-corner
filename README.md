# Game Corner

A nuzlocke boss rush for Pokémon Emerald, played with the mouse.

**Play it here: https://akkusativ31.github.io/game-corner/**

You need your own ROM of Pokémon Emerald (English). The page patches it in your browser, it never leaves your device.
There is no ROM in here, only the patch (`GameCorner.bps`).

## In mGBA, with the mouse

1. Patch your ROM with [GameCorner.bps](GameCorner.bps) (for example with [Rom Patcher JS](https://www.marcrobledo.com/RomPatcher.js/)) and open it in [mGBA 0.11](https://mgba.io/downloads.html) or newer.
2. In mGBA: Tools > Scripting... > File > Load script... and pick [GameCorner-mouse.lua](GameCorner-mouse.lua).

To have it always on: Tools > Scripting... > File > Edit autorun scripts... > Add, then restart mGBA.
Back is a press on the wheel (or the side button), because mGBA opens its own menu with a right click.
In every other emulator and on a real GBA the game plays with buttons.

## Playtesting

The version stands on the start page of the game, [changes.txt](changes.txt) says what is new. If something is off, write a note (Esc or the menu button, "Write a note").
When you are done, "Save playtest log" gives you a text file with your runs, every fight and your notes. Send me that file. Nothing is sent by itself.

## About

I made this for myself, because I got frustrated by everything between the bosses of a nuzlocke. I'm not a pro nuzlocker and never finished anything like Run & Bun, the difficulty I'm aiming for is Renegade Platinum.
What I'm most proud of are the mouse controls and the casino theme, both were my ideas.

This is a playtest version. All bosses are designed by me, only Wally is still a placeholder, and so are most texts. The encounters will change a lot, and the menus are just functional for now.
Nearly all of the new code was written by an AI (Claude) that I direct. I want to use it only as a tool to code the crazy features, the placeholder texts and AI suggestions that are still in there get replaced. No image generator was used.
Details and everybody else who made something: [credits.txt](credits.txt). Pokémon belongs to Nintendo, Creatures and Game Freak. This is a free fan project.
