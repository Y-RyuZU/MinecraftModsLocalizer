# Minecraft Mods Localizer

[English](README.md) | [日本語](README.ja.md)

[![Build and Release](https://github.com/Y-RyuZU/MinecraftModsLocalizer/actions/workflows/build.yml/badge.svg)](https://github.com/Y-RyuZU/MinecraftModsLocalizer/actions/workflows/build.yml)
[![GitHub release (latest by date)](https://img.shields.io/github/v/release/Y-RyuZU/MinecraftModsLocalizer)](https://github.com/Y-RyuZU/MinecraftModsLocalizer/releases/latest)
[![License](https://img.shields.io/github/license/Y-RyuZU/MinecraftModsLocalizer)](LICENSE)

**Translate Minecraft mods and modpacks with the ChatGPT, Gemini or Claude plan you already have.** No API key needed. A desktop app for Windows, macOS and Linux that translates mod language files, FTB Quests, Patchouli guidebooks and supported JSON/SNBT files into Japanese or another target language.

**[Download](https://github.com/Y-RyuZU/MinecraftModsLocalizer/releases/latest)** · [How to use](docs/getting-started.md) · [Troubleshooting](docs/translation-help.md) · [日本語](README.ja.md)

Upgrading from v2? Install v3 with its installer.

**ATM10 SKY quests loaded in the English interface**

![ATM10 SKY quests in light mode](docs/assets/v3-quests-light-en.png)

**Mods detected in the same modpack**

![ATM10 SKY mods in the English interface, light mode](docs/assets/v3-mods-light-en.png)

## How to use

1. [Download](https://github.com/Y-RyuZU/MinecraftModsLocalizer/releases/latest) and open the app, then click **Choose folder** and pick your Minecraft folder, the one containing `mods` and `config`.
2. Check what you want to translate and click **Translate**. The first time, your browser opens; sign in to ChatGPT and allow access.
3. When it finishes, turn on the new pack in Minecraft under **Options → Resource Packs**.

See [How to use](docs/getting-started.md) for pictures. Try one or two items first. Quest files may be changed in place, so back up your instance before translating them.

## Which AI you can use

Switch under **Settings → AI for translation**. Translation uses the allowance of your own plan.

| AI | What you need |
| --- | --- |
| **OpenAI (ChatGPT)** — recommended | A ChatGPT account |
| **Google (Gemini)** | A personal Google account. Uses the official Antigravity app, which MML can install for you |
| **Anthropic (Claude)** | A paid Claude plan. Uses the official Claude Code app, which MML can install for you |

When your allowance runs out, translation stops; MML never moves you to paid usage by itself. Availability can depend on your plan, region and workspace settings.

You can also pay per use with an [API key](docs/api-key-setup.md).

## What it translates

- Mod item names and descriptions (creates a resource pack; the mods are not modified)
- Quests (FTB Quests, Better Quest)
- In-game guidebooks (Patchouli)
- Other JSON and SNBT files

Works with Minecraft 1.11 and later. You can use folders from Prism Launcher, CurseForge, the official launcher and others.

Built-in target languages are Japanese, Simplified Chinese, Korean, German, French, Spanish, Italian, Brazilian Portuguese and Russian. Add others by their Minecraft language ID.

## Minecraft translation in your language

The interface supports the 10 languages below. Translation targets also accept custom Minecraft language IDs.

| Language | Minecraft Mods Localizer |
| --- | --- |
| English | Translate Minecraft mods, modpacks, FTB Quests and Patchouli guidebooks with AI. |
| 日本語 | マイクラのMod・Modpack・クエスト・ガイドブックをAIで翻訳・日本語化できます。 |
| 简体中文 | 使用 AI 翻译 Minecraft（我的世界）模组、整合包、任务和指南书，制作中文汉化。 |
| 한국어 | AI로 마인크래프트 모드, 모드팩, 퀘스트와 가이드북을 번역하고 한국어화할 수 있습니다. |
| Deutsch | Minecraft-Mods, Modpacks, Quests und Handbücher mit KI ins Deutsche und in andere Sprachen übersetzen. |
| Español | Traduce mods, modpacks, misiones y libros guía de Minecraft al español y a otros idiomas con IA. |
| Français | Traduisez les mods, modpacks, quêtes et guides Minecraft en français et dans d’autres langues avec l’IA. |
| Italiano | Traduci mod, modpack, missioni e guide di Minecraft in italiano e in altre lingue con l’IA. |
| Português (Brasil) | Traduza mods, modpacks, missões e guias do Minecraft para português e outros idiomas com IA. |
| Русский | Переводите моды, сборки, квесты и руководства Minecraft на русский и другие языки с помощью ИИ. |

## Contributing

Setup and tests are in the [development guide](docs/DEVELOPMENT.md), and releases in [CI and release](docs/ci-cd.md) and [updater signing](docs/updater.md).

Contributions are welcome! Please feel free to submit a Pull Request.

You can help make the app easier to discover and use worldwide by contributing a README or UI translation. The source of truth for interface strings is `public/locales/en/common.json`; Japanese translations are in `public/locales/ja/common.json`. The other eight UI locales are machine-generated from English. When updating strings, keep every locale's key structure and `{{...}}` interpolation variables in sync; review and improve machine-translated wording in pull requests.

## Code Rabbit
![CodeRabbit Pull Request Reviews](https://img.shields.io/coderabbit/prs/github/Y-RyuZU/MinecraftModsLocalizer?utm_source=oss&utm_medium=github&utm_campaign=Y-RyuZU%2FMinecraftModsLocalizer&labelColor=171717&color=FF570A&link=https%3A%2F%2Fcoderabbit.ai&label=CodeRabbit+Reviews)

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
