# Settings Regrouping Plan

## Goal

Group similar settings (audio, playback, hide, buttons, etc.) on the options page.
Today 49 of ~70 features are dumped into **Miscellaneous**, and audio settings are
scattered across four places (`volumeBoost`, `globalVolume`, `scrollWheelVolumeControl`
each get their own tiny section; `rememberVolume`, `defaultToOriginalAudioTrack`,
`monoToStereoButton`, `pauseBackgroundPlayers` sit in miscellaneous).

## Constraints

1. **No hardcoded user-facing strings in code.** Section titles must resolve from locale
   keys via `sectionTitle: (t) => t((tr) => tr.settings.sections.<id>.title)`.
2. **No re-pathing or rewording existing translated strings.** Feature label/title locale
   paths stay exactly where they are, so Crowdin approvals for existing strings are
   preserved. (Contrast with precedent commit `1476c4e7`, which re-pathed labels; we only
   borrow its add/remove technique.)
3. **Keys orphaned by this change must be removed** from every locale file. No dead keys
   left behind.

## How grouping works (verified mechanics)

- The `section` field on a setting/group node is purely a grouping key. Labels resolve by
  absolute locale path (e.g. `settings.sections.miscellaneous.settings.rememberVolume.enable.label`),
  independent of which section the setting renders under. **Reassigning sections touches
  only metadata files.**
- `SettingsSectionId = keyof EnUS["settings"]["sections"]` - so adding section keys to
  `en-US.json` (then `build:locales`) **automatically widens the type. No `types.ts` edit.**
- `featureMetadataValidation.ts` has a hardcoded `validSectionIds` allowlist checked for
  every setting node that carries a `section`. **Build fails unless every new ID is added
  there** (the list is already stale-tolerant: group-node sections like `videoSeeking` are
  absent because groups bypass the check).
- `checkLocalesForMissingKeys` (release builds) enforces **exact key parity across all 23
  locale files**. Every key added or removed must be applied to all 23.
- Section titles for the README come from `toTitleCase(sectionId)`, never from locales.
- Precedents: `1476c4e7` (added a new section title key + removed orphans across all 23
  locales in one commit, English placeholder for the new key), `1a0b91eb` (locale sync
  pattern), `5fd79494` (feature commit adds en-US key only, sync follows).

## Title strategy

| Section                                                                                           | Header source                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| playback, audio, buttons, automation, hide, appearance (new)                                      | **New locale keys** `settings.sections.<id>.title` added to `en-US.json` ("Playback settings", "Audio settings", "Buttons settings", "Automation settings", "Hide settings", "Appearance settings") plus the same key with **English placeholder text** in the other 22 locales (precedent: `1476c4e7` put English `"Video seeking settings"` into de-DE). Crowdin translates them later. |
| customFontFamily                                                                                  | Existing key `settings.sections.customFontFamily.title` ("Custom font family settings"), finally wired up. This key is **already orphaned today**; wiring it uses it.                                                                                                                                                                                                                     |
| keywordBlocklist, videoHistory, miniPlayer, playlistLength, deepDarkCSS, customCSS, miscellaneous | Unchanged                                                                                                                                                                                                                                                                                                                                                                                 |

New keys start untranslated; that does not affect approval of any existing string.
Existing translated strings are neither moved nor edited (constraint 2).

## Locale changes (all 23 files, identical ops)

**Add** (6 keys, section object contains only `title` - labels stay at old paths):

- `settings.sections.audio.title`, `.playback.title`, `.buttons.title`,
  `.automation.title`, `.hide.title`, `.appearance.title`

**Remove** (12 orphaned section-level `title` keys, after metadata re-pointing):

| Dissolving section | Orphaned key                                                                                      |
| ------------------ | ------------------------------------------------------------------------------------------------- |
| audio absorbs      | `volumeBoost.title`, `globalVolume.title`, `scrollWheelVolumeControl.title`                       |
| playback absorbs   | `playerSpeed.title`, `playerQuality.title`, `videoSeeking.title`, `scrollWheelSpeedControl.title` |
| buttons absorbs    | `screenshotButton.title`, `playlistManagementButtons.title`                                       |
| hide absorbs       | `hideShorts.title`, `hideLiveStreamChat.title`                                                    |
| appearance absorbs | `videosPerRow.title`                                                                              |

Removal precision: delete only the **direct** `title` child of the section object. Never
touch `enable`, `settings.*` subtrees, or setting-level titles such as
`settings.sections.playerSpeed.settings.channelSpeeds.title` (still referenced) or
`settings.sections.screenshotButton.settings.filename.title` (still referenced).

**Tradeoff (accepted):** moved features keep labels at historical paths, so e.g.
`settings.sections.miscellaneous.settings.rememberVolume...` renders under the Audio
header. Path says miscellaneous, UI says Audio. That is the cost of not touching
translations; a Crowdin-coordinated re-path could follow later if ever desired.

## Taxonomy

| Section (ID)         | Features (from misc unless noted)                                                                                                                                                                                                                                                                                                                                              |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **playback**         | playerSpeed + playbackSpeedButtons + playbackSpeedBoostGesture (dissolve playerSpeed), playerQuality (dissolve), videoSeeking = customSeekDuration + forwardRewindButtons (dissolve), scrollWheelSpeedControl (dissolve), blockNumberKeySeeking, timestampPeek, skipContinueWatching                                                                                           |
| **audio**            | volumeBoost + globalVolume + scrollWheelVolumeControl (all three dissolve), rememberVolume, defaultToOriginalAudioTrack, monoToStereoButton                                                                                                                                                                                                                                    |
| **buttons**          | loopButton, copyTimestampUrlButton, maximizePlayerButton, openTranscriptButton, playlistReverseButton, saveToWatchLaterButton, flipVideoButtons, hideEndScreenCardsButton, screenshotButton + playlistManagementButtons (both dissolve)                                                                                                                                        |
| **automation**       | automaticTheaterMode, automaticallyMaximizePlayer, automaticallyDisableAutoPlay, automaticallyDisableAmbientMode, automaticallyDisableClosedCaptions, automaticallyEnableClosedCaptions, automaticallyShowMoreVideosOnEndScreen, autoTransferFocus, shortsAutoScroll, pauseBackgroundPlayers (autonomous actions only; trigger-based interaction tweaks live in miscellaneous) |
| **hide**             | All `hide*` features **except** hideEndScreenCardsButton (buttons) and hideScrollBar (appearance), **including** hideShorts + hideLiveStreamChat (both dissolve). ~18 features                                                                                                                                                                                                 |
| **appearance**       | sharpCorners, hideScrollBar, videosPerRow (dissolves; its `sectionTitle` re-pointed)                                                                                                                                                                                                                                                                                           |
| **customFontFamily** | customFontFamily only (wired to its existing key)                                                                                                                                                                                                                                                                                                                              |
| **kept as-is**       | miniPlayer, playlistLength, keywordBlocklist, videoHistory, deepDarkCSS, customCSS                                                                                                                                                                                                                                                                                             |
| **miscellaneous**    | removeRedirect, shareShortener, remainingTime (player time readout), openYouTubeSettingsOnHover (hover interaction), restoreFullscreenScrolling (fullscreen scroll patch) - standalone tweaks with no thematic home (E2E test requires misc to stay non-empty; it does)                                                                                                        |

Not created: a Shorts section (would need another new locale key; folding hideShorts into
Hide is cleaner).

## Curated section order

New shared module `src/features/_registry/sectionOrder.ts`:

```
playback, audio, buttons, automation, hide, appearance,
deepDarkCSS, customFontFamily, miniPlayer, playlistLength,
keywordBlocklist, videoHistory, miscellaneous, customCSS (always last)
```

Unknown IDs (future sections) sort after known ones, before customCSS. This **replaces
the duplicated sort logic** in `SettingsGenerator.tsx` (lines 85-91) and
`updateReadmeFeatures.ts` (lines 170-176), so page and README cannot drift apart. The
four hardcoded header sections (Language, Feature menu, Button placement, OSD) render
before the generator and are unaffected.

## Implementation steps

### Phase 1 - infrastructure

1. Add `sectionOrder.ts` with `SECTION_ORDER` + comparator (customCSS always last,
   unknown IDs before it); switch both sort sites to it.
2. `featureMetadataValidation.ts`: add 7 IDs to `validSectionIds`:
   `audio`, `playback`, `buttons`, `automation`, `hide`, `appearance`, `customFontFamily`.
   (Required: `customFontFamily` and every new ID used on setting nodes - the build's
   `validateFeatureMetadata` step fails otherwise. Do not prune existing stale entries;
   out of scope.)

### Phase 2 - locale files (23 files, +6 / -12 each)

3. Apply the add/remove table above to `en-US.json` and all 22 other locales. Preferred:
   a small one-off script (parse, apply exact-path ops, re-stringify with the files'
   existing tab indent and trailing newline) so all 23 stay in lockstep. **Verify the git
   diff shows only the intended +/- lines per file**; if the diff is larger, the
   stringify format does not match - fix formatting before proceeding.
4. Run `pnpm run build:locales` to regenerate `en-US.json.d.ts` (gitignored; `typecheck`
   and `lint` also do this). After this, `SettingsSectionId` includes the new IDs.

### Phase 3 - metadata (~61 files)

5. Set `section` on **every** setting/group node of each feature per the taxonomy (many
   features repeat `section` per child, e.g. hideShorts has it 7 times; keep a feature's
   nodes on one section).
6. `sectionTitle` rules - `SettingsGenerator` is **last-writer-wins**, so every feature in
   a new section that currently declares a title must be re-pointed or the header comes
   out wrong:

   | Action                                                           | Features                                                                                                                                                                                                                            |
   | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | re-point to `playback.title`                                     | playerSpeed, playbackSpeedBoostGesture, playerQuality, scrollWheelSpeedControl, customSeekDuration, forwardRewindButtons (was `playerSpeed.title` / `playerQuality.title` / `scrollWheelSpeedControl.title` / `videoSeeking.title`) |
   | re-point to `audio.title`                                        | volumeBoost, globalVolume, scrollWheelVolumeControl                                                                                                                                                                                 |
   | re-point to `buttons.title`                                      | playlistManagementButtons, screenshotButton                                                                                                                                                                                         |
   | re-point to `hide.title`                                         | hideShorts, hideLiveStreamChat                                                                                                                                                                                                      |
   | re-point to `appearance.title`                                   | videosPerRow                                                                                                                                                                                                                        |
   | **add** `automation.title`                                       | one member, e.g. automaticallyMaximizePlayer (no member has a title today; without one the section header renders empty)                                                                                                            |
   | **add** `customFontFamily.title` + `section: "customFontFamily"` | customFontFamily (both setting nodes)                                                                                                                                                                                               |

   Kept sections re-point nothing: customCSS, deepDarkCSS, keywordBlocklist, miniPlayer,
   playlistLength, videoHistory.

7. Verify leftovers: grep metadata for `section:` - only removeRedirect + shareShortener
   (plus any feature deliberately kept) should have none.

### Phase 4 - tests (`src/pages/options/Options.spec.ts`)

8. **Filter test** (~line 422): `localeText("settings.sections.screenshotButton.title")`
   now throws (key removed). Repoint the legend locator to
   `localeText("settings.sections.buttons.title")`. Mechanics still work: filtering
   "screenshot" keeps the Buttons section via its `screenshotButton` featureId;
   `playlistLength` legend locator is unchanged (key kept).
9. **Re-translate test** (~line 511): `playerQuality.title` key removed. Repoint to
   `localeText("settings.sections.miscellaneous.title")` - guaranteed present, and its
   de-DE value differs ("Weitere Einstellungen" vs "Miscellaneous settings").
   **Do not use `keywordBlocklist.title`: its de-DE value is untranslated English
   ("Keyword blocklist settings"), so the `not.toBeAttached()` assertion would fail.**
   `customCSS`, `deepDarkCSS`, `miniPlayer`, `videoHistory` are also valid (translated).
10. Section-titles test (~line 252): passes unchanged - 13 unique metadata `sectionTitle`
    values (6 new + customFontFamily + 6 kept) > 10, all render, misc still renders. This
    test is also the safety net for a missed re-point: a stale `sectionTitle` pointing at
    a removed key yields `undefined` and fails here.
11. Unit tests referencing `settings.sections.miscellaneous.settings.*` label paths: **no
    changes** (paths do not move, even for features whose section does).

### Phase 5 - verify

12. `pnpm run typecheck` (regenerates locale types; confirms new section keys typecheck).
13. `pnpm run lint` (includes `lint:readme`; run `pnpm run build` first to regenerate the
    README feature list and commit `README.md` with the change).
14. `pnpm run test:unit`, then `pnpm run test` (E2E needs a fresh dev build; one
    Playwright command at a time). Commit `generatedFeatureLightManifest.ts` too if the
    build regenerates it (unlikely: section fields do not affect feature IDs).

## Files touched

- ~61 feature `index.metadata.ts` files (section fields + 16 `sectionTitle` edits)
- `src/features/_registry/sectionOrder.ts` (new)
- `src/features/_registry/featureMetadataValidation.ts` (+7 allowlist IDs)
- `src/components/Settings/SettingsGenerator.tsx` (shared sort)
- `src/pipeline/steps/updateReadmeFeatures.ts` (shared sort)
- `src/pages/options/Options.spec.ts` (two locator repoints)
- **All 23 `public/locales/*.json`** (+6 title keys, -12 orphaned title keys, English
  placeholders in the 22 non-en locales)
- Generated: `README.md`, `public/locales/en-US.json.d.ts` (gitignored)
- **No existing translated string is moved or edited.**

## Risks

- **Missed `sectionTitle` re-point** -> wrong or empty header (order-dependent). Mitigated
  by the explicit table; the section-titles E2E test catches stale pointers (undefined).
- **Locale parity**: an add/remove missed in even one file fails the release build's
  `checkLocalesForMissingKeys`. Mitigated by applying ops to all 23 files via one script
  and diff-reviewing each file.
- **Allowlist miss** fails `validateFeatureMetadata` at build - caught immediately in
  Phase 5, fix is mechanical (add the ID).
- **Formatting churn**: a parse/stringify script that does not match the files' exact
  indent/newline would produce a whole-file diff. Gate on "diff shows only +/-18 lines
  per locale file".
- **New headers English-only until Crowdin translates** the 6 new keys. Existing
  translations unaffected.
- **Path/UI mismatch** for moved features (labels under old paths) is deliberate and
  documented above; not a defect.
