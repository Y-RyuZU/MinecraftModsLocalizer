# 使い方

[ダウンロード](https://github.com/Y-RyuZU/MinecraftModsLocalizer/releases/latest) · [困ったとき](translation-help.md) · [English](../getting-started.md)

ふだん使っているChatGPT・Gemini・Claudeのプランで、そのまま翻訳できます。APIキーはいりません。
手順はアプリの上部に出る4段階と同じです。

## 1. フォルダーを選ぶ

**フォルダーを選択**を押し、Minecraftのフォルダー（`mods`と`config`が入っている場所）を選びます。自動で一覧が出ます。

| ランチャー | フォルダーの場所 |
| --- | --- |
| Prism Launcher | 起動構成を右クリック → **フォルダー** → 中の`minecraft` |
| CurseForge | プロファイルの**⋮** → **Open Folder** |
| 公式ランチャー | `%APPDATA%\.minecraft` |

## 2. 翻訳するものを選ぶ

上のタブで種類を選び、翻訳したいものにチェックを入れます。最初は1〜2個で試すのがおすすめです。

![Modの一覧。翻訳するものにチェックを入れる](../assets/v3-mods-light-ja.png)

「翻訳済み」のものは自動でとばすので、同じものを何度も翻訳して利用枠を減らすことはありません。やり直したいときは**再翻訳する**にチェックを入れます。

## 3. 翻訳する

**翻訳する**を押します。初回だけ、AIへの接続があります。**ブラウザでログイン**を押し、開いたページでChatGPTにログインして許可すれば、アプリが自動で次へ進みます。

GeminiやClaudeを使うときは、右上の**設定 → 翻訳に使うAI**で選びます。

![使うAIを選ぶ画面](../assets/v3-ai-ja.png)

| 選ぶAI | 必要なもの |
| --- | --- |
| **OpenAI（ChatGPT）** おすすめ | ChatGPTのアカウント |
| **Google（Gemini）** | Googleの個人アカウント。公式のAntigravityを使います（なければアプリが入れます） |
| **Anthropic（Claude）** | Claudeの有料プラン。公式のClaude Codeを使います（なければアプリが入れます） |

翻訳にはお使いのプランの利用枠を使います。使い切ったら止まり、勝手に有料へ切り替わることはありません。

## 4. ゲームで確認する

**Mod**の翻訳はリソースパックになります。

1. Minecraftを起動し、**設定 → リソースパック**を開きます。
2. **MinecraftModsLocalizer**を有効にします。
3. ゲームの言語を**日本語**にします。

**クエスト**と**ガイドブック**は、ゲームを再起動するとそのまま読めます。

<img src="../assets/v3-tutorial-result-ja.png" alt="ATM10 SKYの「ふるいとメッシュ」が日本語で読めるゲーム画面" width="540">

---

クエストは元のファイルを書き換えることがあるので、先にバックアップをおすすめします。

[翻訳が反映されないとき](translation-help.md) · [APIキーで使いたい方へ](api-key-setup.md)
