# Replaceable audio slots

The game works without any files in this directory: `DungeonSynthAudio` synthesizes every fallback.

To replace one element:

1. Put a browser-supported audio file in this directory (OGG or MP3 is recommended).
2. Open `manifest.json` and edit only that slot: set `src` to `./audio/your-file.ogg` and `enabled` to `true`.
3. Fill `author`, `source` (canonical page), `license`, `licenseUrl`, and `checkedAt` (YYYY-MM-DD). The loader rejects an enabled recording with incomplete rights metadata and keeps the synthesized fallback.
4. For `CC BY`, also add the required attribution to `docs/THIRD_PARTY_NOTICES.md`. Do not enable NC/ND/SA or unknown-license material without an explicit project decision.
5. Reload after a user gesture. Load/decode failures are non-fatal and retain the fallback.

`loop: true` plus `zone: "scriptorium"` creates a smoothly weighted ambient/music layer. One-shot effects use `DungeonSynthAudio.playScriptorium(cue)` or the generic sample layer. Music and SFX retain their independent volume buses.

Current one-shot IDs are `sfx.bookcase`, `sfx.ladder`, `sfx.matrix`, `sfx.press`, `sfx.page`, `sfx.archive`, `sfx.chime`, and `sfx.footstep.<surface>`. Footstep surfaces are independent: `stone`, `flagstone`, `damp`, `marble`, `bridge`, and `crypt`. Enabling one surface never replaces the synthesis of another. A missing, disabled, or failed slot always uses the procedural sound for that exact element.

No third-party recordings are included in the prototype.
