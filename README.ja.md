# Minecraft Mods Localizer

[English](README.md) | [日本語](README.ja.md)

**いつも使っているChatGPT・Gemini・Claudeのプランで、MinecraftのModやModpackをそのまま翻訳できます。** APIキーはいりません。Windows・macOS・Linux対応のデスクトップアプリです。Modの言語ファイル、FTB Quests、Patchouliのガイドブック、対応するJSON/SNBTファイルを日本語などの任意の言語へ翻訳します。

**[ダウンロード](https://github.com/Y-RyuZU/MinecraftModsLocalizer/releases/latest)** · [使い方](docs/ja/getting-started.md) · [困ったとき](docs/ja/translation-help.md) · [English](README.md)

v2をお使いの方は、v3のインストーラーで入れ直してください。

**ATM10 SKYのクエストを読み込んだ画面**

![ライトモードで表示したATM10 SKYのクエスト一覧](docs/assets/v3-quests-light-ja.png)

**同じModpackのMod一覧**

![ライトモードで表示したATM10 SKYのMod一覧](docs/assets/v3-mods-light-ja.png)

## 使い方

1. [ダウンロード](https://github.com/Y-RyuZU/MinecraftModsLocalizer/releases/latest)して起動し、**フォルダーを選択**でMinecraftのフォルダー（`mods`と`config`が入っている場所）を選びます。
2. 翻訳したいものにチェックを入れて、**翻訳する**を押します。初回はブラウザが開くので、ChatGPTにログインして許可します。
3. 翻訳が終わったら、Minecraftの**設定 → リソースパック**で、できたパックを有効にします。

画像つきの説明は[使い方](docs/ja/getting-started.md)にあります。最初は1〜2個で試してください。クエストは元のファイルを書き換えることがあるので、先にバックアップをおすすめします。

## 使えるAI

右上の**設定 → 翻訳に使うAI**で切り替えられます。お使いのプランの利用枠で翻訳します。

| 選ぶAI | 必要なもの |
| --- | --- |
| **OpenAI（ChatGPT）** おすすめ | ChatGPTのアカウント |
| **Google（Gemini）** | Googleの個人アカウント。公式のAntigravityを使います（なければアプリが入れます） |
| **Anthropic（Claude）** | Claudeの有料プラン。公式のClaude Codeを使います（なければアプリが入れます） |

枠を使い切ったら止まり、勝手に有料へ切り替わることはありません。プランや地域、組織の設定によっては使えない場合があります。

使った分だけ支払う[APIキー](docs/ja/api-key-setup.md)にも対応しています。

## 翻訳できるもの

- Modのアイテム名や説明（元のModは書き換えず、リソースパックを作ります）
- クエスト（FTB Quests、Better Quest）
- ゲーム内のガイドブック（Patchouli）
- そのほかのJSON・SNBTファイル

Minecraft 1.11以降に対応しています。Prism Launcher、CurseForge、公式ランチャーなどのフォルダーをそのまま選べます。

翻訳先は、日本語・簡体字中国語・韓国語・ドイツ語・フランス語・スペイン語・イタリア語・ブラジルポルトガル語・ロシア語のほか、Minecraftの言語IDを指定して追加できます。

## さまざまな言語でMinecraftを翻訳

アプリの表示は以下の10言語に対応。翻訳先には独自のMinecraft言語IDも指定できます。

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

## 開発に参加する

環境の準備とテストは[Development guide](docs/DEVELOPMENT.md)、リリースは[Updaterとリリース署名](docs/ja/updater.md)を参照してください。

## 翻訳への協力

世界中の利用者が使いやすくなるよう、READMEやアプリ表示の翻訳を歓迎します。英語の原文は`public/locales/en/common.json`、日本語訳は`public/locales/ja/common.json`です。他の8言語は英語からの機械翻訳です。文言を追加・変更するときは、各言語ファイルのキー構造と`{{...}}`形式の変数を一致させてください。機械翻訳の修正もPull Requestで歓迎します。

## ライセンス

[MIT License](LICENSE)
