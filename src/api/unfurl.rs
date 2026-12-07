//! 리다이렉트마다 DNS를 검사하고 검증한 주소로만 연결하는 링크 미리보기.
use crate::{
    AppState,
    auth::Viewer,
    error::{ApiResult, AppError, bad},
};
use axum::{
    Json, Router,
    extract::{Query, State},
    routing::get,
};
use reqwest::Url;
use serde::Deserialize;
use serde_json::{Value, json};
use std::{
    collections::HashMap,
    net::{IpAddr, Ipv4Addr, SocketAddr},
    sync::Mutex,
    time::Duration,
};
const MAX_BODY: usize = 1024 * 1024;
type Rates = Mutex<HashMap<i64, (u32, std::time::Instant)>>;

pub fn router() -> Router<AppState> {
    Router::new().route("/unfurl", get(unfurl))
}
#[derive(Deserialize)]
struct Input {
    url: String,
}
fn allowed_v4(ip: Ipv4Addr) -> bool {
    let [a, b, c, _] = ip.octets();
    !(a == 0
        || a == 10
        || a == 127
        || a >= 224
        || (a == 100 && (64..=127).contains(&b))
        || (a == 169 && b == 254)
        || (a == 172 && (16..=31).contains(&b))
        || (a == 192 && ((b == 168) || (b == 0 && (c == 0 || c == 2)) || (b == 88 && c == 99)))
        || (a == 198 && (b == 18 || b == 19 || (b == 51 && c == 100)))
        || (a == 203 && b == 0 && c == 113))
}
fn public_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v) => allowed_v4(v),
        IpAddr::V6(v) => {
            if let Some(v4) = v.to_ipv4_mapped() {
                return allowed_v4(v4);
            }
            let s = v.segments();
            (s[0] & 0xe000) == 0x2000
                && !(s[0] == 0x2001 && (s[1] < 0x200 || s[1] == 0xdb8))
                && s[0] != 0x2002
                && !(s[0] == 0x3fff && s[1] < 0x1000)
        }
    }
}
fn validate(url: &Url) -> Result<(), AppError> {
    if !matches!(url.scheme(), "http" | "https")
        || !matches!(url.port_or_known_default(), Some(80 | 443))
        || url.host_str().is_none()
        || !url.username().is_empty()
        || url.password().is_some()
    {
        return Err(bad("허용되지 않는 URL입니다."));
    }
    Ok(())
}
fn rate(rates: &Rates, member: i64) -> Result<(), AppError> {
    crate::rate_limit::reserve(rates, member, 30, Duration::from_secs(60))
}
async fn unfurl(
    State(s): State<AppState>,
    Viewer(viewer): Viewer,
    Query(input): Query<Input>,
) -> ApiResult<Value> {
    if input.url.len() > 8192 {
        return Err(bad("URL이 너무 깁니다."));
    }
    let mut url = Url::parse(&input.url).map_err(|_| bad("올바른 URL을 입력하세요."))?;
    validate(&url)?;
    url.set_fragment(None);
    let key = url.as_str();
    let cached:Option<String>=sqlx::query_scalar("SELECT data::text FROM link_previews WHERE url=$1 AND fetched_at>now()-CASE WHEN data='null'::jsonb THEN interval '1 hour' ELSE interval '7 days' END")
        .bind(key).fetch_optional(&s.db).await?;
    if let Some(data) = cached {
        let value: Value = serde_json::from_str(&data).unwrap_or_default();
        return if value.is_null() {
            Err(AppError::NotFound)
        } else {
            Ok(Json(value))
        };
    }
    let user = viewer.ok_or(AppError::NotFound)?;
    rate(&s.unfurl_rates, user.id)?;
    let result = tokio::time::timeout(Duration::from_secs(5), preview(&url))
        .await
        .ok()
        .and_then(Result::ok);
    let data = result.as_ref().unwrap_or(&Value::Null).to_string();
    sqlx::query("INSERT INTO link_previews(url,data) VALUES($1,$2::text::jsonb) ON CONFLICT(url) DO UPDATE SET data=excluded.data,fetched_at=now()")
        .bind(key).bind(data).execute(&s.db).await?;
    result.map(Json).ok_or(AppError::NotFound)
}
/// No proxy, no automatic redirects, and no second DNS lookup inside reqwest.
async fn fetch(mut url: Url, github: bool) -> Result<(Url, Vec<u8>), AppError> {
    for hop in 0..=3 {
        validate(&url)?;
        let host = url
            .host_str()
            .ok_or(AppError::NotFound)?
            .trim_matches(['[', ']']);
        let port = url.port_or_known_default().ok_or(AppError::NotFound)?;
        let addresses: Vec<SocketAddr> = tokio::net::lookup_host((host, port))
            .await
            .map_err(|_| AppError::NotFound)?
            .collect();
        if addresses.is_empty() || addresses.iter().any(|a| !public_ip(a.ip())) {
            return Err(AppError::NotFound);
        }
        let client = reqwest::Client::builder()
            .no_proxy()
            .redirect(reqwest::redirect::Policy::none())
            .timeout(Duration::from_secs(5))
            .resolve_to_addrs(host, &addresses)
            .build()
            .map_err(|_| AppError::NotFound)?;
        let mut request = client
            .get(url.clone())
            .header("User-Agent", "log-study")
            .header(
                "Accept",
                if github {
                    "application/vnd.github+json"
                } else {
                    "text/html"
                },
            );
        if github
            && url.host_str() == Some("api.github.com")
            && url.scheme() == "https"
            && url.port_or_known_default() == Some(443)
            && let Ok(token) = std::env::var("GITHUB_TOKEN")
        {
            request = request.bearer_auth(token);
        }
        let mut response = request.send().await.map_err(|_| AppError::NotFound)?;
        if response.status().is_redirection() {
            if hop == 3 {
                return Err(AppError::NotFound);
            }
            let location = response
                .headers()
                .get("location")
                .and_then(|h| h.to_str().ok())
                .ok_or(AppError::NotFound)?;
            url = url.join(location).map_err(|_| AppError::NotFound)?;
            continue;
        }
        if !response.status().is_success() {
            return Err(AppError::NotFound);
        }
        let mime = response
            .headers()
            .get("content-type")
            .and_then(|v| v.to_str().ok())
            .unwrap_or("")
            .split(';')
            .next()
            .unwrap_or("")
            .trim();
        if if github {
            mime != "application/json" && mime != "application/vnd.github+json"
        } else {
            !mime.eq_ignore_ascii_case("text/html")
        } {
            return Err(AppError::NotFound);
        }
        if response
            .content_length()
            .is_some_and(|n| n > MAX_BODY as u64)
        {
            return Err(AppError::NotFound);
        }
        let mut bytes = Vec::new();
        while let Some(chunk) = response.chunk().await.map_err(|_| AppError::NotFound)? {
            if chunk.len() > MAX_BODY - bytes.len() {
                return Err(AppError::NotFound);
            }
            bytes.extend_from_slice(&chunk);
        }
        return Ok((url, bytes));
    }
    Err(AppError::NotFound)
}
fn entities(text: &str) -> String {
    let mut out = String::new();
    let mut rest = text;
    while let Some(i) = rest.find('&') {
        out.push_str(&rest[..i]);
        rest = &rest[i + 1..];
        if let Some(end) = rest.as_bytes().iter().take(13).position(|&b| b == b';') {
            let name = &rest[..end];
            let ch = match name {
                "amp" => Some('&'),
                "lt" => Some('<'),
                "gt" => Some('>'),
                "quot" => Some('"'),
                "apos" | "#39" => Some('\''),
                "nbsp" => Some(' '),
                _ => name
                    .strip_prefix("#x")
                    .or_else(|| name.strip_prefix("#X"))
                    .and_then(|v| u32::from_str_radix(v, 16).ok())
                    .or_else(|| name.strip_prefix('#').and_then(|v| v.parse().ok()))
                    .and_then(char::from_u32),
            };
            if let Some(ch) = ch {
                out.push(ch);
                rest = &rest[end + 1..];
                continue;
            }
        }
        out.push('&');
    }
    out.push_str(rest);
    out.trim().to_string()
}
/// Quoted attributes may contain >. Names are ASCII case insensitive.
fn tags(html: &str) -> Vec<(String, HashMap<String, String>, usize)> {
    let b = html.as_bytes();
    let mut at = 0;
    let mut out = Vec::new();
    let lower = html.to_ascii_lowercase();
    while at < b.len() {
        let Some(offset) = html[at..].find('<') else {
            break;
        };
        at += offset;
        if html[at..].starts_with("<!--") {
            at = html[at + 4..]
                .find("-->")
                .map_or(b.len(), |i| at + 4 + i + 3);
            continue;
        }
        let start = at + 1;
        at = start;
        while at < b.len() && b[at].is_ascii_alphanumeric() {
            at += 1;
        }
        if at == start {
            at += html[at..].chars().next().map_or(0, char::len_utf8);
            continue;
        }
        let name = html[start..at].to_ascii_lowercase();
        let mut attrs = HashMap::new();
        while at < b.len() && b[at] != b'>' {
            while at < b.len() && (b[at].is_ascii_whitespace() || b[at] == b'/') {
                at += 1;
            }
            if at >= b.len() || b[at] == b'>' {
                break;
            }
            let start = at;
            while at < b.len()
                && !b[at].is_ascii_whitespace()
                && !matches!(b[at], b'=' | b'>' | b'/')
            {
                at += 1;
            }
            if at == start {
                at += 1;
                continue;
            }
            let key = html[start..at].to_ascii_lowercase();
            while at < b.len() && b[at].is_ascii_whitespace() {
                at += 1;
            }
            let mut value = String::new();
            if b.get(at) == Some(&b'=') {
                at += 1;
                while at < b.len() && b[at].is_ascii_whitespace() {
                    at += 1;
                }
                let quote = b.get(at).copied().filter(|q| matches!(q, b'\'' | b'"'));
                if quote.is_some() {
                    at += 1;
                }
                let start = at;
                while at < b.len()
                    && if let Some(q) = quote {
                        b[at] != q
                    } else {
                        !b[at].is_ascii_whitespace() && b[at] != b'>'
                    }
                {
                    at += 1;
                }
                value = entities(&html[start..at]);
                if quote.is_some() && at < b.len() {
                    at += 1;
                }
            }
            attrs.entry(key).or_insert(value);
        }
        at = (at + 1).min(b.len());
        out.push((name.clone(), attrs, at));
        if matches!(name.as_str(), "script" | "style" | "textarea" | "title") {
            at = lower[at..]
                .find(&format!("</{name}"))
                .map_or(b.len(), |i| at + i);
        }
    }
    out
}
fn asset(base: &Url, value: Option<&String>) -> Value {
    value
        .and_then(|s| base.join(s).ok())
        .filter(|u| u.scheme() == "https" && u.username().is_empty() && u.password().is_none())
        .map_or(Value::Null, |u| json!(u.as_str()))
}
fn parse_html(base: &Url, html: &str) -> Value {
    let mut meta = HashMap::new();
    let mut title = String::new();
    let lower = html.to_ascii_lowercase();
    let mut icon = None;
    for (tag, attrs, end) in tags(html) {
        if tag == "title" && title.is_empty() {
            let tail = &html[end..];
            if let Some(stop) = lower[end..].find("</title") {
                title = entities(&tail[..stop]).trim().to_string();
            }
        }
        if tag == "meta"
            && let (Some(key), Some(content)) = (
                attrs.get("property").or_else(|| attrs.get("name")),
                attrs.get("content"),
            )
        {
            let content = content.trim();
            if !content.is_empty() {
                meta.entry(key.to_ascii_lowercase())
                    .or_insert_with(|| content.to_string());
            }
        }
        if tag == "link"
            && attrs.get("rel").is_some_and(|s| {
                s.split_ascii_whitespace()
                    .any(|v| v.eq_ignore_ascii_case("icon"))
            })
            && icon.is_none()
        {
            icon = attrs.get("href").cloned();
        }
    }
    json!({"url":base.as_str(),"kind":"page","site_name":meta.get("og:site_name"),"title":meta.get("og:title").cloned().unwrap_or(title),
        "description":meta.get("og:description").or_else(||meta.get("description")),"image":asset(base,meta.get("og:image")),"icon":asset(base,icon.as_ref()),"github":null})
}
#[derive(Debug, PartialEq)]
struct Github {
    kind: &'static str,
    owner: String,
    repo: Option<String>,
    number: Option<u64>,
    path: Option<String>,
    reference: Option<String>,
    sha: Option<String>,
}
fn classify(url: &Url) -> Option<Github> {
    if url.host_str() != Some("github.com") {
        return None;
    }
    let parts: Vec<_> = url.path_segments()?.filter(|s| !s.is_empty()).collect();
    let Some(first) = parts.first() else {
        return Some(Github {
            kind: "other",
            owner: String::new(),
            repo: None,
            number: None,
            path: None,
            reference: None,
            sha: None,
        });
    };
    let owner = first.to_string();
    if !owner
        .bytes()
        .all(|b| b.is_ascii_alphanumeric() || b == b'-')
    {
        return None;
    }
    let mut g = Github {
        kind: "user",
        owner,
        repo: None,
        number: None,
        path: None,
        reference: None,
        sha: None,
    };
    if parts.len() > 1 {
        g.repo = Some(parts[1].trim_end_matches(".git").to_string());
        g.kind = "repo";
        if parts.len() > 2 {
            g.kind = "other";
            match parts[2] {
                "issues" | "pull" if parts.len() == 4 => {
                    g.number = parts[3].parse::<u64>().ok().filter(|n| *n > 0);
                    if g.number.is_some() {
                        g.kind = if parts[2] == "pull" { "pull" } else { "issue" };
                    }
                }
                "commit"
                    if parts.len() == 4
                        && parts[3].len() >= 7
                        && parts[3].len() <= 40
                        && parts[3].bytes().all(|b| b.is_ascii_hexdigit()) =>
                {
                    g.kind = "commit";
                    g.sha = Some(parts[3].into());
                }
                "blob" | "tree" if parts.len() >= 4 => {
                    g.kind = "file";
                    g.reference = Some(parts[3].into());
                    g.path = Some(parts[4..].join("/"));
                }
                _ => {}
            }
        }
    }
    Some(g)
}
fn api_url(g: &Github) -> Option<Url> {
    let mut url = Url::parse("https://api.github.com/").ok()?;
    {
        let mut p = url.path_segments_mut().ok()?;
        p.clear();
        if g.kind == "user" {
            p.push("users").push(&g.owner);
        } else {
            p.push("repos").push(&g.owner).push(g.repo.as_deref()?);
            match g.kind {
                "repo" => {}
                "issue" | "pull" => {
                    p.push(if g.kind == "pull" { "pulls" } else { "issues" })
                        .push(&g.number?.to_string());
                }
                "commit" => {
                    p.push("commits").push(g.sha.as_deref()?);
                }
                _ => return None,
            }
        }
    }
    Some(url)
}
async fn preview(url: &Url) -> Result<Value, AppError> {
    if let Some(g) = classify(url) {
        let data = if let Some(api) = api_url(&g) {
            let (_, bytes) = fetch(api, true).await?;
            serde_json::from_slice::<Value>(&bytes).map_err(|_| AppError::NotFound)?
        } else {
            Value::Null
        };
        let title = match g.kind {
            "repo" => json!(format!("{}/{}", g.owner, g.repo.as_deref().unwrap_or(""))),
            "user" => data
                .get("name")
                .filter(|v| !v.is_null())
                .cloned()
                .unwrap_or(json!(g.owner)),
            "commit" => json!(
                data["commit"]["message"]
                    .as_str()
                    .unwrap_or("")
                    .lines()
                    .next()
                    .unwrap_or("")
            ),
            "file" => json!(g.path),
            _ => data["title"].clone(),
        };
        let state = if g.kind == "pull" {
            if !data["merged_at"].is_null() {
                json!("merged")
            } else if data["state"] == "closed" {
                json!("closed")
            } else if data["draft"].as_bool() == Some(true) {
                json!("draft")
            } else {
                data["state"].clone()
            }
        } else if g.kind == "issue" {
            data["state"].clone()
        } else {
            Value::Null
        };
        let github = json!({"type":g.kind,"owner":if g.owner.is_empty(){None}else{Some(&g.owner)},"repo":g.repo,"number":g.number,"title":title,"state":state,"stars":data["stargazers_count"],"forks":data["forks_count"],"language":data["language"],"description":data["description"],"path":g.path,"ref":g.reference,"sha":g.sha,"avatar":data["avatar_url"]});
        return Ok(
            json!({"url":url.as_str(),"kind":"github","site_name":"GitHub","title":title,"description":data["description"],"image":asset(url,data["avatar_url"].as_str().map(String::from).as_ref()),"icon":null,"github":github}),
        );
    }
    let (final_url, bytes) = fetch(url.clone(), false).await?;
    let mut result = parse_html(&final_url, &String::from_utf8_lossy(&bytes));
    result["url"] = json!(url.as_str());
    Ok(result)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn ip_policy() {
        for s in [
            "127.0.0.1",
            "10.0.0.1",
            "172.31.2.3",
            "192.168.1.1",
            "169.254.169.254",
            "100.64.0.1",
            "100.127.255.255",
            "0.0.0.0",
            "224.0.0.1",
            "192.0.2.1",
            "198.51.100.2",
            "203.0.113.2",
            "198.19.0.1",
            "::1",
            "::",
            "fc00::1",
            "fe80::1",
            "ff02::1",
            "::ffff:192.168.1.1",
            "2001:db8::1",
            "2002:7f00:1::",
            "3fff::1",
        ] {
            assert!(!public_ip(s.parse().unwrap()), "{s}");
        }
        for s in [
            "8.8.8.8",
            "1.1.1.1",
            "100.128.0.1",
            "2606:4700:4700::1111",
            "::ffff:8.8.8.8",
        ] {
            assert!(public_ip(s.parse().unwrap()), "{s}");
        }
    }
    #[test]
    fn html() {
        let url = Url::parse("https://example.com/a/page").unwrap();
        let v = parse_html(
            &url,
            r#"<!-- <meta property='og:title' content='bad'> --><script>"<meta property='og:title' content='bad'>"</script><TITLE>A &amp; B</TITLE><META content='best > &#x1f600;' PROPERTY='og:title'><meta name=description content='hello &quot;world&quot;'><meta property='og:image' content='../pic.png'><link rel='shortcut icon' href='/favicon.ico'>"#,
        );
        assert_eq!(v["title"], "best > 😀");
        assert_eq!(v["description"], "hello \"world\"");
        assert_eq!(v["image"], "https://example.com/pic.png");
        assert_eq!(v["icon"], "https://example.com/favicon.ico");
        assert!(
            parse_html(&url, "<meta property=og:image content=http://bad.test/x>")["image"]
                .is_null()
        );
    }
    #[test]
    fn malformed_html_and_rate_limit() {
        let url = Url::parse("https://example.com/").unwrap();
        for html in [
            "<é",
            "<",
            "<meta content='x > y",
            "<title>한글 &amp; 😀</title>",
            "<meta / = >",
            "<!--",
        ] {
            for end in html
                .char_indices()
                .map(|(i, _)| i)
                .chain(std::iter::once(html.len()))
            {
                let _ = parse_html(&url, &html[..end]);
            }
        }
        let rates = Rates::default();
        for _ in 0..30 {
            assert!(rate(&rates, -1).is_ok());
        }
        assert!(matches!(rate(&rates, -1), Err(AppError::TooManyRequests)));
        rates.lock().unwrap().insert(
            -1,
            (30, std::time::Instant::now() - Duration::from_secs(61)),
        );
        assert!(rate(&rates, -1).is_ok());
    }
    #[test]
    fn numeric_hosts_and_unicode_boundaries() {
        for raw in [
            "http://2130706433/",
            "http://0177.0.0.1/",
            "http://0x7f000001/",
            "http://[::ffff:127.0.0.1]/",
        ] {
            let url = Url::parse(raw).unwrap();
            let host = url.host_str().unwrap().trim_matches(['[', ']']);
            assert!(!public_ip(host.parse().unwrap()), "{raw}");
        }
        let base = Url::parse("https://example.com/").unwrap();
        for a in ["한", "😀", "é", "=", "/", "'", "\"", "<", ">"] {
            for b in ["", "한", "😀", "=", "'", ">"] {
                let _ = parse_html(
                    &base,
                    &format!("<meta {a}{b} content={a}{b}><title>{a}</title>"),
                );
            }
        }
    }
    #[test]
    fn entity_scan_is_bounded_for_unterminated_ampersands() {
        let input = "&".repeat(MAX_BODY);
        assert_eq!(entities(&input), input);
        assert_eq!(
            entities("&abcdefghijkl; &amp; &#x1f600; &한글;"),
            "&abcdefghijkl; & 😀 &한글;"
        );
        assert_eq!(entities("&#00000000065;"), "A");
        assert_eq!(entities("&#000000000065;"), "&#000000000065;");
    }

    #[test]
    fn github_urls() {
        for (path, kind) in [
            ("a", "user"),
            ("a/b", "repo"),
            ("a/b/issues/12", "issue"),
            ("a/b/pull/2", "pull"),
            ("a/b/commit/abcdef123", "commit"),
            ("a/b/blob/main/src/main.rs", "file"),
            ("a/b/tree/main", "file"),
            ("a/b/actions", "other"),
        ] {
            let u = Url::parse(&format!("https://github.com/{path}")).unwrap();
            let g = classify(&u).unwrap();
            assert_eq!(g.kind, kind);
            if kind == "file" {
                assert!(api_url(&g).is_none());
            }
        }
        assert!(classify(&Url::parse("https://github.com.evil.test/a/b").unwrap()).is_none());
        for u in ["file:///etc/passwd", "http://a:8080/", "https://user@a/"] {
            assert!(validate(&Url::parse(u).unwrap()).is_err());
        }
    }
}
