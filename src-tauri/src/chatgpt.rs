use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use jsonwebtoken::{decode, decode_header, jwk::JwkSet, Algorithm, DecodingKey, Validation};
use ring::{
  aead,
  rand::{SecureRandom, SystemRandom},
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{fs, io::Write, path::PathBuf, time::Duration};
use tauri::{AppHandle, Manager, State};
use tauri_plugin_opener::OpenerExt;
use tokio::{
  io::{AsyncBufReadExt, AsyncWriteExt, BufReader},
  net::TcpListener,
  sync::Mutex,
  time::timeout,
};
use uuid::Uuid;

const ISSUER: &str = "https://auth.openai.com";
const RESOURCE: &str = "https://api.openai.com/v1";
const SCOPE: &str = "openid profile email offline_access resource.invoke chatgpt.tokens.use.direct";
const PLAN_PERMISSION: &str = "chatgpt.tokens.use.direct";
const CALLBACK: &str = "/auth/callback";
pub(crate) const TRANSLATION_MODEL: &str = "gpt-6-luna";

#[derive(Default)]
pub struct ChatGpt {
  credentials: Mutex<()>,
  cancel_sign_in: tokio::sync::Notify,
  cancel_translation: tokio::sync::Notify,
}

#[derive(Deserialize)]
struct Identity {
  sub: String,
  email: Option<String>,
  nonce: String,
}

#[derive(Deserialize)]
struct Tokens {
  access_token: String,
  refresh_token: Option<String>,
  id_token: Option<String>,
  expires_in: i64,
  scope: Option<String>,
}

#[derive(Deserialize, Serialize)]
struct Connection {
  client_id: String,
  subject: String,
  email: Option<String>,
  id_token: String,
  access_token: String,
  refresh_token: String,
  scope: String,
  expires_at: i64,
}

fn state_path(app: &AppHandle) -> Result<PathBuf, String> {
  let dir = app.path().app_local_data_dir().map_err(|_| "chatgpt_storage")?;
  fs::create_dir_all(&dir).map_err(|_| "chatgpt_storage")?;
  Ok(dir)
}

fn store_secret(name: &str, generate: impl FnOnce() -> Result<String, String>) -> Result<String, String> {
  let entry = keyring::Entry::new("dev.ryuzu.minecraftmodslocalizer", name).map_err(|_| "chatgpt_storage")?;
  match entry.get_password() {
    Ok(value) => Ok(value),
    Err(keyring::Error::NoEntry) => {
      let value = generate()?;
      entry.set_password(&value).map_err(|_| "chatgpt_storage")?;
      Ok(value)
    }
    Err(_) => Err("chatgpt_storage".into()),
  }
}

fn random<const N: usize>() -> Result<[u8; N], String> {
  let mut bytes = [0; N];
  SystemRandom::new().fill(&mut bytes).map_err(|_| "chatgpt_random")?;
  Ok(bytes)
}

fn cipher() -> Result<aead::LessSafeKey, String> {
  let encoded = store_secret("chatgpt-storage-key", || Ok(URL_SAFE_NO_PAD.encode(random::<32>()?)))?;
  let bytes = URL_SAFE_NO_PAD.decode(encoded).map_err(|_| "chatgpt_storage")?;
  let key = aead::UnboundKey::new(&aead::AES_256_GCM, &bytes).map_err(|_| "chatgpt_storage")?;
  Ok(aead::LessSafeKey::new(key))
}

fn load(app: &AppHandle) -> Result<Option<Connection>, String> {
  let mut bytes = match fs::read(state_path(app)?.join("chatgpt-connection")) {
    Ok(bytes) => bytes,
    Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(None),
    Err(_) => return Err("chatgpt_storage".into()),
  };
  let nonce =
    aead::Nonce::try_assume_unique_for_key(bytes.get(..12).ok_or("chatgpt_storage")?).map_err(|_| "chatgpt_storage")?;
  let decrypted = cipher()?
    .open_in_place(nonce, aead::Aad::empty(), &mut bytes[12..])
    .map_err(|_| "chatgpt_storage")?;
  serde_json::from_slice(decrypted)
    .map(Some)
    .map_err(|_| "chatgpt_storage".into())
}

fn save(app: &AppHandle, connection: &Connection) -> Result<(), String> {
  let dir = state_path(app)?;
  let nonce = random::<12>()?;
  let mut bytes = serde_json::to_vec(connection).map_err(|_| "chatgpt_storage")?;
  cipher()?
    .seal_in_place_append_tag(
      aead::Nonce::assume_unique_for_key(nonce),
      aead::Aad::empty(),
      &mut bytes,
    )
    .map_err(|_| "chatgpt_storage")?;
  let mut file = tempfile::NamedTempFile::new_in(&dir).map_err(|_| "chatgpt_storage")?;
  file
    .write_all(&nonce)
    .and_then(|_| file.write_all(&bytes))
    .and_then(|_| file.as_file().sync_all())
    .map_err(|_| "chatgpt_storage")?;
  file
    .persist(dir.join("chatgpt-connection"))
    .map_err(|_| "chatgpt_storage")?;
  Ok(())
}

fn http() -> Result<reqwest::Client, String> {
  // The updater brings in rustls without a crypto provider, so choose the OS TLS explicitly.
  reqwest::Client::builder()
    .tls_backend_native()
    .redirect(reqwest::redirect::Policy::none())
    .timeout(Duration::from_secs(120))
    .build()
    .map_err(|_| "chatgpt_network".into())
}

async fn wait_for_callback(listener: TcpListener, state: &str) -> Result<(String, Option<String>), String> {
  timeout(Duration::from_secs(600), async {
        loop {
            let (stream, _) = listener.accept().await.map_err(|_| "chatgpt_callback")?;
            let mut reader = BufReader::new(stream);
            let mut request = Vec::new();
            use tokio::io::AsyncReadExt;
            let read = timeout(Duration::from_secs(5), (&mut reader).take(8192).read_until(b'\n', &mut request)).await;
            if !matches!(read, Ok(Ok(_))) { continue; }
            let target = std::str::from_utf8(&request).ok().and_then(|line| {
                let mut parts = line.split_whitespace();
                (parts.next()? == "GET").then(|| parts.next()).flatten()
            });
            let callback = target.filter(|target| target.starts_with("/auth/callback?"))
                .and_then(|target| reqwest::Url::parse(&format!("http://127.0.0.1{target}")).ok());
            let Some(callback) = callback else { continue; };
            let query: std::collections::HashMap<_, _> = callback.query_pairs().into_owned().collect();
            if query.get("state").map(String::as_str) != Some(state) { continue; }
            let message = if query.contains_key("error") {
                "ログインをキャンセルしました。Minecraft Mods Localizer に戻ってください。\nSign-in was cancelled. Return to Minecraft Mods Localizer."
            } else {
                "許可を受け取りました。Minecraft Mods Localizer に戻ってください。\nPermission received. Return to Minecraft Mods Localizer."
            };
            let response = format!("HTTP/1.1 200 OK\r\nContent-Type: text/plain; charset=utf-8\r\nCache-Control: no-store\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{message}", message.len());
            let _ = reader.get_mut().write_all(response.as_bytes()).await;
            let _ = reader.get_mut().shutdown().await;
            if query.contains_key("error") { return Err("chatgpt_cancelled".into()); }
            return Ok((query.get("code").cloned().ok_or("chatgpt_cancelled")?, query.get("client_id").cloned()));
        }
    }).await.map_err(|_| "chatgpt_timeout")?
}

/// An outage must not make people sign in again; only a rejected grant needs that.
fn token_error(status: u16) -> &'static str {
  if status == 408 || status == 429 || status >= 500 {
    "chatgpt_unavailable"
  } else {
    "chatgpt_reconnect"
  }
}

async fn tokens(client: &reqwest::Client, form: &[(&str, &str)]) -> Result<Tokens, String> {
  let response = client
    .post(format!("{ISSUER}/api/accounts/oauth/token"))
    .form(form)
    .send()
    .await
    .map_err(|_| "chatgpt_network")?;
  let status = response.status().as_u16();
  if !(200..300).contains(&status) {
    return Err(token_error(status).into());
  }
  response.json().await.map_err(|_| "chatgpt_reconnect".into())
}

/// The light model this account can use: the known one, or the newest of its line once it is retired.
fn light_model(models: &[Value]) -> Option<String> {
  let listed = || {
    models
      .iter()
      .filter(|model| model["visibility"] == "list")
      .filter_map(|model| model["slug"].as_str())
  };
  listed()
    .find(|slug| *slug == TRANSLATION_MODEL)
    .or_else(|| {
      listed()
        .filter(|slug| slug.ends_with("-luna"))
        .max_by_key(|slug| model_version(slug))
    })
    .map(str::to_owned)
}

/// The numbers in a model name, so that 10 sorts after 9.
pub(crate) fn model_version(name: &str) -> Vec<u32> {
  name
    .split(|character: char| !character.is_ascii_digit())
    .filter_map(|part| part.parse().ok())
    .collect()
}

async fn available_model(client: &reqwest::Client, token: &str) -> Result<String, String> {
  let response = client
    .get(format!("{RESOURCE}/models"))
    .bearer_auth(token)
    .send()
    .await
    .map_err(|_| "chatgpt_network")?;
  let status = response.status().as_u16();
  if !(200..300).contains(&status) {
    return Err(plan_error(status, &response.json::<Value>().await.unwrap_or_default()));
  }
  let response: Value = response.json().await.map_err(|_| "chatgpt_models")?;
  response["models"]
    .as_array()
    .and_then(|models| light_model(models))
    .ok_or_else(|| "chatgpt_models".into())
}

#[tauri::command]
pub fn chatgpt_connected(app: AppHandle) -> Result<bool, String> {
  Ok(load(&app)?.is_some())
}

#[tauri::command]
pub async fn chatgpt_connect(app: AppHandle, service: State<'_, ChatGpt>) -> Result<(), String> {
  let _lock = service.credentials.try_lock().map_err(|_| "chatgpt_busy")?;
  let previous = load(&app)?;
  let client_id = previous
    .as_ref()
    .map_or("dynamic_agent_client", |saved| saved.client_id.as_str());
  let host_id = store_secret("chatgpt-host-id", || Ok(format!("urn:uuid:{}", Uuid::new_v4())))?;
  let state = URL_SAFE_NO_PAD.encode(random::<32>()?);
  let nonce = URL_SAFE_NO_PAD.encode(random::<32>()?);
  let verifier = URL_SAFE_NO_PAD.encode(random::<32>()?);
  let challenge = URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
  // The first sign-in registers this app, and OpenAI documents port 1455 for it.
  // Later sign-ins may use any loopback port.
  let preferred = if previous.is_none() { 1455 } else { 0 };
  let listener = match TcpListener::bind(("127.0.0.1", preferred)).await {
    Ok(listener) => listener,
    Err(_) => TcpListener::bind(("127.0.0.1", 0))
      .await
      .map_err(|_| "chatgpt_callback")?,
  };
  let port = listener.local_addr().map_err(|_| "chatgpt_callback")?.port();
  let redirect = format!("http://127.0.0.1:{port}{CALLBACK}");
  let mut url = reqwest::Url::parse(&format!("{ISSUER}/api/accounts/authorize")).map_err(|_| "chatgpt_browser")?;
  url.query_pairs_mut().extend_pairs([
    ("client_id", client_id),
    ("ext_agent_host_id", &host_id),
    ("response_type", "code"),
    ("redirect_uri", &redirect),
    ("scope", SCOPE),
    ("resource", RESOURCE),
    ("state", &state),
    ("nonce", &nonce),
    ("code_challenge_method", "S256"),
    ("code_challenge", &challenge),
  ]);
  if previous.is_none() {
    url
      .query_pairs_mut()
      .append_pair("agent_name_hint", "Minecraft Mods Localizer");
  }
  app
    .opener()
    .open_url(url.as_str(), None::<&str>)
    .map_err(|_| "chatgpt_browser")?;
  let (code, issued_id) = tokio::select! {
      result = wait_for_callback(listener, &state) => result?,
      _ = service.cancel_sign_in.notified() => return Err("chatgpt_cancelled".into()),
  };
  let client_id = match previous.as_ref() {
    Some(saved) if issued_id.as_ref().is_none_or(|id| id == &saved.client_id) => saved.client_id.clone(),
    Some(_) => return Err("chatgpt_registration".into()),
    None => issued_id
      .filter(|id| !id.is_empty() && id != "dynamic_agent_client")
      .ok_or("chatgpt_registration")?,
  };
  let client = http()?;
  let token = tokens(
    &client,
    &[
      ("grant_type", "authorization_code"),
      ("client_id", &client_id),
      ("code", &code),
      ("code_verifier", &verifier),
      ("redirect_uri", &redirect),
      ("resource", RESOURCE),
    ],
  )
  .await?;
  let id_token = token.id_token.ok_or("chatgpt_identity")?;
  let header = decode_header(&id_token).map_err(|_| "chatgpt_identity")?;
  let jwks: JwkSet = client
    .get(format!("{ISSUER}/.well-known/jwks.json"))
    .send()
    .await
    .map_err(|_| "chatgpt_network")?
    .error_for_status()
    .map_err(|_| "chatgpt_identity")?
    .json()
    .await
    .map_err(|_| "chatgpt_identity")?;
  let key = jwks
    .find(header.kid.as_deref().ok_or("chatgpt_identity")?)
    .ok_or("chatgpt_identity")?;
  let mut validation = Validation::new(Algorithm::RS256);
  validation.set_issuer(&[ISSUER]);
  validation.set_audience(&[&client_id]);
  validation.set_required_spec_claims(&["exp", "iss", "aud", "sub"]);
  let identity = decode::<Identity>(
    &id_token,
    &DecodingKey::from_jwk(key).map_err(|_| "chatgpt_identity")?,
    &validation,
  )
  .map_err(|_| "chatgpt_identity")?
  .claims;
  if identity.nonce != nonce {
    return Err("chatgpt_identity".into());
  }
  if previous.as_ref().is_some_and(|old| identity.sub != old.subject) {
    return Err("chatgpt_account_changed".into());
  }
  let scope = token.scope.unwrap_or_default();
  if !scope.split_whitespace().any(|value| value == PLAN_PERMISSION) {
    return Err("chatgpt_permission".into());
  }
  available_model(&client, &token.access_token).await?;
  save(
    &app,
    &Connection {
      client_id,
      subject: identity.sub,
      email: identity.email,
      id_token,
      access_token: token.access_token,
      refresh_token: token.refresh_token.ok_or("chatgpt_reconnect")?,
      scope,
      expires_at: chrono::Utc::now().timestamp() + token.expires_in,
    },
  )?;
  if let Some(window) = app.get_webview_window("main") {
    let _ = window.set_focus();
  }
  Ok(())
}

#[tauri::command]
pub fn chatgpt_cancel(service: State<'_, ChatGpt>) {
  service.cancel_sign_in.notify_waiters();
}

#[tauri::command]
pub fn chatgpt_cancel_translation(service: State<'_, ChatGpt>) {
  service.cancel_translation.notify_waiters();
}

#[tauri::command]
pub async fn chatgpt_disconnect(app: AppHandle, service: State<'_, ChatGpt>) -> Result<bool, String> {
  let _lock = service.credentials.try_lock().map_err(|_| "chatgpt_busy")?;
  let mut revoked = true;
  if let Some(connection) = load(&app)? {
    revoked = revoke_session(&connection).await;
    if !revoked {
      tokio::time::sleep(Duration::from_millis(500)).await;
      revoked = revoke_session(&connection).await;
    }
  }
  match fs::remove_file(state_path(&app)?.join("chatgpt-connection")) {
    Ok(()) => Ok(revoked),
    Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(revoked),
    Err(_) => Err("chatgpt_storage".into()),
  }
}

async fn revoke_session(connection: &Connection) -> bool {
  timeout(Duration::from_secs(6), async {
    let client = http().ok()?;
    let document: Value = client
      .get(format!("{ISSUER}/.well-known/openid-configuration"))
      .send()
      .await
      .ok()?
      .error_for_status()
      .ok()?
      .json()
      .await
      .ok()?;
    let url = reqwest::Url::parse(document["revocation_endpoint"].as_str()?).ok()?;
    if url.origin().ascii_serialization() != ISSUER || !url.username().is_empty() || url.password().is_some() {
      return None;
    }
    let response = client
      .post(url)
      .form(&[
        ("token", connection.refresh_token.as_str()),
        ("token_type_hint", "refresh_token"),
        ("client_id", connection.client_id.as_str()),
      ])
      .send()
      .await
      .ok()?;
    Some(response.status().is_success())
  })
  .await
  .ok()
  .flatten()
  .unwrap_or(false)
}

/// Status 200 means the failure arrived inside an already accepted stream.
fn plan_error(status: u16, body: &Value) -> String {
  let code = [
    &body["code"],
    &body["error"]["code"],
    &body["response"]["error"]["code"],
    &body["detail"]["code"],
    &body["detail"],
  ]
  .into_iter()
  .find_map(Value::as_str)
  .unwrap_or_default();
  match code {
    "subscription_sharing_usage_unavailable" => "chatgpt_unavailable",
    "subscription_sharing_user_not_eligible" => "chatgpt_not_eligible",
    "subscription_sharing_route_not_supported" => "chatgpt_response",
    "model_not_found" | "model_not_available" => "chatgpt_models",
    _ if code.contains("usage_limit") || code == "insufficient_quota" => "chatgpt_usage_limit",
    _ if code.contains("scope") => "chatgpt_permission",
    _ => match status {
      401 => "chatgpt_reconnect",
      403 => "chatgpt_permission",
      429 | 500.. => "chatgpt_unavailable",
      _ if matches!(code, "server_error" | "rate_limit_exceeded") => "chatgpt_unavailable",
      _ => "chatgpt_response",
    },
  }
  .into()
}

#[tauri::command]
pub async fn chatgpt_translate(
  app: AppHandle,
  service: State<'_, ChatGpt>,
  instructions: String,
  prompt: String,
) -> Result<String, String> {
  tokio::select! {
      result = translate(&app, instructions, prompt) => result,
      _ = service.cancel_translation.notified() => Err("chatgpt_cancelled".into()),
  }
}

async fn access_token(app: &AppHandle) -> Result<String, String> {
  let service = app.state::<ChatGpt>();
  let _lock = service.credentials.lock().await;
  let mut saved = load(app)?.ok_or("chatgpt_reconnect")?;
  if saved.expires_at > chrono::Utc::now().timestamp() + 60 {
    return Ok(saved.access_token);
  }
  let refreshed = tokens(
    &http()?,
    &[
      ("grant_type", "refresh_token"),
      ("client_id", &saved.client_id),
      ("refresh_token", &saved.refresh_token),
      ("resource", RESOURCE),
    ],
  )
  .await?;
  saved.access_token = refreshed.access_token;
  if let Some(refresh) = refreshed.refresh_token {
    saved.refresh_token = refresh;
  }
  if let Some(scope) = refreshed.scope {
    saved.scope = scope;
  }
  saved.expires_at = chrono::Utc::now().timestamp() + refreshed.expires_in;
  save(app, &saved)?;
  if !saved.scope.split_whitespace().any(|scope| scope == PLAN_PERMISSION) {
    return Err("chatgpt_permission".into());
  }
  Ok(saved.access_token)
}

async fn translate(app: &AppHandle, instructions: String, prompt: String) -> Result<String, String> {
  // Refresh tokens are single use: finish storing the new one even if the translation is cancelled.
  let owner = app.clone();
  let access_token = tauri::async_runtime::spawn(async move { access_token(&owner).await })
    .await
    .map_err(|_| "chatgpt_response")??;
  let client = http()?;
  match respond(&client, &access_token, TRANSLATION_MODEL, &instructions, &prompt).await {
    Err(error) if error == "chatgpt_models" => {
      let model = available_model(&client, &access_token).await?;
      respond(&client, &access_token, &model, &instructions, &prompt).await
    }
    result => result,
  }
}

async fn respond(
  client: &reqwest::Client,
  access_token: &str,
  model: &str,
  instructions: &str,
  prompt: &str,
) -> Result<String, String> {
  let mut response = client
    .post(format!("{RESOURCE}/responses"))
    .bearer_auth(access_token)
    .json(&json!({
        "model": model, "instructions": instructions,
        "input": [{"role": "user", "content": prompt}], "store": false, "stream": true
    }))
    .send()
    .await
    .map_err(|_| "chatgpt_network")?;
  let status = response.status().as_u16();
  if !(200..300).contains(&status) {
    return Err(plan_error(status, &response.json::<Value>().await.unwrap_or_default()));
  }
  let mut output = String::new();
  let mut pending = Vec::new();
  while let Some(chunk) = response.chunk().await.map_err(|_| "chatgpt_network")? {
    pending.extend_from_slice(&chunk);
    if pending.len() + output.len() > 4_000_000 {
      return Err("chatgpt_response".into());
    }
    while let Some(end) = pending.iter().position(|byte| *byte == b'\n') {
      let line: Vec<_> = pending.drain(..=end).collect();
      let Some(payload) = line.strip_prefix(b"data: ") else {
        continue;
      };
      let Ok(event) = serde_json::from_slice::<Value>(payload) else {
        continue;
      };
      match event["type"].as_str() {
        Some("response.output_text.delta") => output.push_str(event["delta"].as_str().unwrap_or_default()),
        Some("response.completed") if !output.is_empty() => return Ok(output),
        Some("response.failed" | "response.incomplete" | "error") => return Err(plan_error(200, &event)),
        _ => {}
      }
    }
  }
  Err("chatgpt_response".into())
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn follows_the_light_model_line_after_a_retirement() {
    let model = |slug: &str, visibility: &str| json!({ "slug": slug, "visibility": visibility });
    let known = [model("gpt-7-luna", "list"), model(TRANSLATION_MODEL, "list")];
    assert_eq!(light_model(&known).as_deref(), Some(TRANSLATION_MODEL));
    let retired = [
      model("gpt-9-luna", "list"),
      model("gpt-10-luna", "list"),
      model("gpt-11-luna", "hide"),
      model("gpt-12-astra", "list"),
    ];
    assert_eq!(light_model(&retired).as_deref(), Some("gpt-10-luna"));
    assert_eq!(light_model(&[model("gpt-12-astra", "list")]), None);
  }

  #[test]
  fn plan_errors_tell_limits_outages_and_accounts_apart() {
    let code = |value: &str| json!({ "error": { "code": value } });
    for (status, body, expected) in [
      (
        429,
        code("subscription_sharing_usage_limit_exceeded"),
        "chatgpt_usage_limit",
      ),
      (
        503,
        code("subscription_sharing_usage_unavailable"),
        "chatgpt_unavailable",
      ),
      (
        403,
        code("subscription_sharing_user_not_eligible"),
        "chatgpt_not_eligible",
      ),
      (
        403,
        json!({ "detail": { "code": "missing_scope" } }),
        "chatgpt_permission",
      ),
      (401, json!({ "detail": "Unauthorized" }), "chatgpt_reconnect"),
      (429, Value::Null, "chatgpt_unavailable"),
      (502, Value::Null, "chatgpt_unavailable"),
      (404, code("model_not_found"), "chatgpt_models"),
      (400, Value::Null, "chatgpt_response"),
      (
        200,
        json!({ "response": { "error": { "code": "server_error" } } }),
        "chatgpt_unavailable",
      ),
    ] {
      assert_eq!(plan_error(status, &body), expected, "{status} {body}");
    }
  }

  #[test]
  fn only_a_rejected_grant_asks_for_a_new_sign_in() {
    assert_eq!(token_error(400), "chatgpt_reconnect");
    assert_eq!(token_error(401), "chatgpt_reconnect");
    assert_eq!(token_error(429), "chatgpt_unavailable");
    assert_eq!(token_error(503), "chatgpt_unavailable");
  }

  #[tokio::test]
  async fn callback_ignores_foreign_requests_and_returns_the_matching_code() {
    let listener = TcpListener::bind(("127.0.0.1", 0)).await.unwrap();
    let address = listener.local_addr().unwrap();
    let waiting = tokio::spawn(async move { wait_for_callback(listener, "expected").await });
    for target in [
      "/favicon.ico",
      "/auth/callback?state=other&code=stolen",
      "/auth/callback?state=expected&code=good&client_id=issued",
    ] {
      let mut stream = tokio::net::TcpStream::connect(address).await.unwrap();
      stream
        .write_all(format!("GET {target} HTTP/1.1\r\n\r\n").as_bytes())
        .await
        .unwrap();
    }
    assert_eq!(waiting.await.unwrap(), Ok(("good".into(), Some("issued".into()))));
  }

  #[test]
  fn the_http_client_builds_without_a_global_crypto_provider() {
    assert!(http().is_ok());
  }
}
