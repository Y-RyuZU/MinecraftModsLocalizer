# Changelog

Notable user-facing changes are recorded here. The release notes for a published version should be reviewed against its final artifacts.

## Unreleased

- Translate with the ChatGPT, Gemini or Claude plan you already have. No API key is needed; API keys remain available as an option.
- Simplify the app into four steps, with clearer AI selection, connection screens and messages in all ten interface languages.
- Mark finished mods as translated right away, so translating again does not spend your allowance twice. A translation of one mod no longer makes other mods look translated.
- Tell the AI exactly which entries were wrong and ask only for those again; nothing is saved if the result is still invalid.
- Create resource packs that load on Minecraft 1.11 and later, including future versions, and detect the version from Prism Launcher, CurseForge, game logs or installed mods.
- Update the selectable models for OpenAI and Gemini.
- Show quests translated in place, and guidebooks, as translated, and do not translate them again unless asked.
- After a modpack update, translate the new quest text instead of restoring the old backup over it.
- Cancelling stops every remaining file. A file that already failed no longer uses up more requests.
- Explain a used-up allowance for quests and custom files too, and split very large files for Gemini instead of stopping.
- Choosing another folder clears the lists of the previous one, and "select all" follows the search.

## 3.0.0 candidate

- Add OpenAI, Anthropic, and Gemini translation providers, with optional provider-native asynchronous Batch API settings.
- Translate mod language resources into an instance resource pack without rewriting source mod JARs; support explicit per-target replacement when a locale already exists.
- Cover multiple quest layouts, including localized SNBT outputs where supported and backed-up in-place replacement for legacy inline quest text.
- Add structural/key-set validation and retry handling for model responses, plus fixture-based tests for extraction and output application.
- Improve translation logs and add scan-only and real-app end-to-end test paths.
- Prepare signed updater artifacts, updater manifests, and SHA-256 checksums in the release workflow.
