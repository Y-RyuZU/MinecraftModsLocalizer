# APIキーで使う（必要な方だけ）

[使い方に戻る](getting-started.md) · [English](../api-key-setup.md)

**ChatGPT・Gemini・Claudeのプランで翻訳する場合、APIキーは不要です。** このページは、使った分だけ支払うAPIで翻訳したい方向けです。ChatGPTなどの月額プランにAPIの料金は含まれません。

## 設定する

1. 使う会社のページでAPIキーを作り、コピーします：[OpenAI](https://platform.openai.com/api-keys) · [Anthropic](https://platform.claude.com/settings/keys) · [Google](https://aistudio.google.com/app/apikey)
2. アプリで**設定 → 翻訳に使うAI → APIキー**を選びます。
3. 会社を選んでキーを貼り付け、**設定を保存**を押します。

![APIキーの設定画面](../assets/v3-settings-ja.png)

大きなModpackを翻訳する前に、各社のページで支払い設定と利用上限を確認してください。

## モデル

そのままで大丈夫です。翻訳に向いた、安くて速いモデルが選ばれています。

| 会社 | 既定 | 選べるもの（下ほど高性能で高い） |
| --- | --- | --- |
| [OpenAI](https://developers.openai.com/api/docs/models) | `gpt-6-luna` | `gpt-6.1-terra`、`gpt-6.2-sol`、`gpt-6.3-astra` |
| [Anthropic](https://platform.claude.com/docs/en/about-claude/models/overview) | `claude-haiku-5-5` | `claude-sonnet-5-6`、`claude-opus-5-6` |
| [Google](https://ai.google.dev/gemini-api/docs/models) | `gemini-4-hydrogen` | `gemini-3.5-flash-lite`、`gemini-helium`、`gemini-4-neon`、`gemini-4-carbon` |

ほかのモデルはIDを入力して使えます。自分で選んでいなければ、アプリの更新で既定が変わったときに自動で切り替わります。

## 料金を抑える（Batch）

翻訳を始める画面で選べます。

- **料金を抑える — Batch**：まとめて処理するので安くなりますが、最大24時間かかることがあります。量が多いときに。
- **すぐに進める — 通常API**：結果をすぐ見たいときに。

Batchの途中でアプリを閉じても、同じタブの**Batchの結果取得を再開**から続けられます。その間、元のファイルは変えないでください。結果に問題があった分は通常APIで訳し直すことがあり、その分は通常料金です。

## キーの保存場所

キーはパソコンの資格情報ストア（Windowsなら資格情報マネージャー）に保存し、翻訳する文章と一緒に選んだ会社へ直接送ります。ほかの場所には送りません。キーは人に見せたり、issueに貼ったりしないでください。
