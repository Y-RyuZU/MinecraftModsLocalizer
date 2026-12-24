# How to use

[Download](https://github.com/Y-RyuZU/MinecraftModsLocalizer/releases/latest) · [Troubleshooting](translation-help.md) · [日本語](ja/getting-started.md)

Translate with the ChatGPT, Gemini or Claude plan you already have. You do not need an API key.
The four steps below are the ones shown at the top of the app.

## 1. Choose a folder

Click **Choose folder** and pick your Minecraft folder, the one that contains `mods` and `config`. The list appears by itself.

| Launcher | Where the folder is |
| --- | --- |
| Prism Launcher | Right-click the instance → **Folder** → `minecraft` inside it |
| CurseForge | **⋮** on the profile → **Open Folder** |
| Official launcher | `%APPDATA%\.minecraft` |

## 2. Choose what to translate

Pick a kind of content in the tabs and check what you want. Try one or two items first.

![The mod list, with the mods to translate checked](assets/v3-mods-light-en.png)

Items marked **Translated** are skipped, so you never spend your allowance twice on the same thing. To redo one, check **Translate again**.

## 3. Translate

Click **Translate**. The first time, you connect an AI: click **Sign in in your browser**, sign in to ChatGPT and allow access. The app then moves on by itself.

To use Gemini or Claude, choose it under **Settings → AI for translation**.

![Choosing which AI to use](assets/v3-ai-en.png)

| AI | What you need |
| --- | --- |
| **OpenAI (ChatGPT)** — recommended | A ChatGPT account |
| **Google (Gemini)** | A personal Google account. Uses the official Antigravity app, which MML can install for you |
| **Anthropic (Claude)** | A paid Claude plan. Uses the official Claude Code app, which MML can install for you |

Translation uses the allowance of your own plan. When it runs out, translation stops; MML never moves you to paid usage by itself.

## 4. Check it in the game

**Mod** translations are saved as a resource pack.

1. Launch Minecraft and open **Options → Resource Packs**.
2. Enable **MinecraftModsLocalizer**.
3. Set the game to the language you translated into.

**Quests** and **guidebooks** are ready to read after you restart the game.

<img src="assets/v3-tutorial-result-ja.png" alt="ATM10 SKY's Sieves and Meshes quest translated into Japanese" width="540">

---

Quest files may be changed in place, so back up your instance before translating them.

[Translation not showing?](translation-help.md) · [Using an API key instead](api-key-setup.md)
