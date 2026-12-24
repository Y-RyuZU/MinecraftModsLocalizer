# Using an API key (optional)

[Back to How to use](getting-started.md) · [日本語](ja/api-key-setup.md)

**You do not need an API key to translate with your ChatGPT, Gemini or Claude plan.** This page is for people who would rather pay per use through an API. Monthly plans such as ChatGPT's do not include API usage.

## Set it up

1. Create a key on the provider's page and copy it: [OpenAI](https://platform.openai.com/api-keys) · [Anthropic](https://platform.claude.com/settings/keys) · [Google](https://aistudio.google.com/app/apikey)
2. In the app, choose **Settings → AI for translation → API key**.
3. Choose the provider, paste the key and click **Save Settings**.

![The API key settings](assets/v3-settings-en.png)

Check your billing settings and spending limit with the provider before translating a large modpack.

## Models

You can leave this alone. The default is an inexpensive, fast model that suits translation.

| Provider | Default | Other choices (later ones are more capable and cost more) |
| --- | --- | --- |
| [OpenAI](https://developers.openai.com/api/docs/models) | `gpt-6-luna` | `gpt-6.1-terra`, `gpt-6.2-sol`, `gpt-6.3-astra` |
| [Anthropic](https://platform.claude.com/docs/en/about-claude/models/overview) | `claude-haiku-5-5` | `claude-sonnet-5-6`, `claude-opus-5-6` |
| [Google](https://ai.google.dev/gemini-api/docs/models) | `gemini-4-hydrogen` | `gemini-3.5-flash-lite`, `gemini-helium`, `gemini-4-neon`, `gemini-4-carbon` |

You can type any other model ID. Unless you picked a model yourself, the app follows its new defaults when you update.

## Pay less with Batch

You choose this when you start a translation.

- **Lower cost — Batch**: processed together at a lower price, but it can take up to 24 hours. Good for large packs.
- **Start right away — Standard API**: for when you want the result now.

If you close the app during a batch, continue with **Resume Batch results** in the same tab. Leave the source files unchanged until then. Entries with a faulty result may be translated again through the standard API at the regular price.

## Where the key is stored

The key is kept in your computer's credential store (Credential Manager on Windows) and sent, with the text to translate, directly to the provider you chose. It goes nowhere else. Never share a key or paste it into an issue.
