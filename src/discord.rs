use std::{env, sync::Arc, time::Duration};

use reqwest::{Client, Url, header::CONTENT_TYPE, redirect::Policy};
use serde_json::{Value, json};

const HOSTS: [&str; 4] = [
    "discord.com",
    "discordapp.com",
    "ptb.discord.com",
    "canary.discord.com",
];

pub struct Webhook {
    client: Client,
    url: Url,
    site: Option<String>,
}

pub struct NewChallenge {
    pub id: i64,
    pub title: String,
    pub summary: String,
    pub category: String,
    pub difficulty: i16,
    pub tags: Vec<String>,
    pub author: String,
    pub author_login: String,
    pub created_at: String,
}

impl Webhook {
    pub fn from_env() -> Option<Arc<Self>> {
        let raw = env::var("DISCORD_WEBHOOK_URL").ok()?;
        let raw = raw.trim();
        if raw.is_empty() {
            return None;
        }
        let Some(url) = webhook_url(raw) else {
            eprintln!(
                "log-study: DISCORD_WEBHOOK_URL이 디스코드 웹훅 주소 형식이 아니어서 알림을 끕니다."
            );
            return None;
        };
        let site = env::var("SITE_URL").ok().and_then(|s| site_url(&s));
        println!("log-study: 디스코드 챌린지 알림을 켭니다.");
        Some(Arc::new(Self::new(url, site)))
    }

    fn new(url: Url, site: Option<String>) -> Self {
        let client = Client::builder()
            .redirect(Policy::none())
            .timeout(Duration::from_secs(5))
            .build()
            .expect("HTTP 클라이언트를 만들지 못했습니다");
        Self { client, url, site }
    }

    pub fn announce(self: &Arc<Self>, challenge: NewChallenge) {
        let hook = Arc::clone(self);
        tokio::spawn(async move {
            let body = payload(&challenge, hook.site.as_deref());
            if let Err(reason) = hook.send(&body).await {
                eprintln!("디스코드 알림 실패 (챌린지 {}): {reason}", challenge.id);
            }
        });
    }

    async fn send(&self, body: &Value) -> Result<(), String> {
        let response = self
            .client
            .post(self.url.clone())
            .header(CONTENT_TYPE, "application/json")
            .body(body.to_string())
            .send()
            .await
            .map_err(|e| e.without_url().to_string())?;
        let status = response.status();
        if status.is_success() {
            Ok(())
        } else {
            Err(format!("HTTP {}", status.as_u16()))
        }
    }
}

fn webhook_url(raw: &str) -> Option<Url> {
    let url = Url::parse(raw).ok()?;
    let valid = url.scheme() == "https"
        && url.host_str().is_some_and(|h| HOSTS.contains(&h))
        && url.port().is_none()
        && url.username().is_empty()
        && url.password().is_none()
        && url.path().starts_with("/api/webhooks/");
    valid.then_some(url)
}

fn site_url(raw: &str) -> Option<String> {
    let site = raw.trim().trim_end_matches('/');
    let url = Url::parse(site).ok()?;
    matches!(url.scheme(), "https" | "http").then(|| site.to_string())
}

fn category_name(category: &str) -> &str {
    match category {
        "algorithm" => "알고리즘",
        "implementation" => "구현",
        "math" => "수학",
        "ai" => "AI",
        "web" => "웹",
        "systems" => "시스템",
        "security" => "보안",
        "data" => "데이터",
        "etc" => "기타",
        other => other,
    }
}

fn difficulty_bar(level: i16) -> String {
    const TIERS: [&str; 6] = ["Bit", "Byte", "Kilo", "Mega", "Giga", "Tera"];
    const STEPS: [&str; 5] = ["V", "IV", "III", "II", "I"];
    let index = (level.clamp(1, 30) - 1) as usize;
    let on = index % 5 + 1;
    format!(
        "{}{} {} {}",
        "▰".repeat(on),
        "▱".repeat(5 - on),
        TIERS[index / 5],
        STEPS[index % 5]
    )
}

fn payload(c: &NewChallenge, site: Option<&str>) -> Value {
    let mut fields = vec![
        json!({ "name": "분야", "value": category_name(&c.category), "inline": true }),
        json!({ "name": "난이도", "value": difficulty_bar(c.difficulty), "inline": true }),
    ];
    if !c.tags.is_empty() {
        let tags: Vec<String> = c
            .tags
            .iter()
            .map(|t| format!("`{}`", t.replace('`', "'")))
            .collect();
        fields.push(json!({ "name": "태그", "value": tags.join(" "), "inline": false }));
    }
    let mut embed = json!({
        "title": c.title,
        "description": c.summary,
        "color": 0x2433ff,
        "author": { "name": format!("{} (@{})", c.author, c.author_login) },
        "fields": fields,
        "footer": { "text": ".log 챌린지" },
        "timestamp": c.created_at,
    });
    if let Some(site) = site {
        embed["url"] = json!(format!("{site}/challenges/{}", c.id));
    }
    json!({
        "content": "새 챌린지가 올라왔습니다.",
        "allowed_mentions": { "parse": [] },
        "embeds": [embed],
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn challenge() -> NewChallenge {
        NewChallenge {
            id: 7,
            title: "로그 속 침입자를 찾아라".into(),
            summary: "@everyone 침입자를 찾는다".into(),
            category: "algorithm".into(),
            difficulty: 1,
            tags: vec!["구현".into(), "a`b".into()],
            author: "민호".into(),
            author_login: "minho".into(),
            created_at: "2026-12-09T01:02:03Z".into(),
        }
    }

    #[test]
    fn only_discord_webhook_urls_are_accepted() {
        for ok in [
            "https://discord.com/api/webhooks/1/abc",
            "https://discordapp.com/api/webhooks/1/abc",
            "https://canary.discord.com/api/webhooks/1/abc?wait=true",
        ] {
            assert!(webhook_url(ok).is_some(), "{ok}");
        }
        for bad in [
            "http://discord.com/api/webhooks/1/abc",
            "https://discord.com.evil.example/api/webhooks/1/abc",
            "https://evil.example/api/webhooks/1/abc",
            "https://discord.com/channels/1/2",
            "https://user@discord.com/api/webhooks/1/abc",
            "https://discord.com:8443/api/webhooks/1/abc",
            "discord.com/api/webhooks/1/abc",
        ] {
            assert!(webhook_url(bad).is_none(), "{bad}");
        }
        assert_eq!(
            site_url(" https://log.example/ ").as_deref(),
            Some("https://log.example")
        );
        assert!(site_url("log.example").is_none());
    }

    #[test]
    fn payload_links_challenge_and_blocks_mentions() {
        let body = payload(&challenge(), Some("https://log.example"));
        assert_eq!(body["allowed_mentions"]["parse"], json!([]));
        let embed = &body["embeds"][0];
        assert_eq!(embed["url"], "https://log.example/challenges/7");
        assert_eq!(embed["title"], "로그 속 침입자를 찾아라");
        assert_eq!(embed["author"]["name"], "민호 (@minho)");
        assert_eq!(embed["fields"][0]["value"], "알고리즘");
        assert_eq!(embed["fields"][1]["value"], "▰▱▱▱▱ Bit V");
        assert_eq!(embed["fields"][2]["value"], "`구현` `a'b`");
        let mut plain = challenge();
        plain.tags.clear();
        let body = payload(&plain, None);
        assert!(body["embeds"][0].get("url").is_none());
        assert_eq!(body["embeds"][0]["fields"].as_array().unwrap().len(), 2);
    }

    #[tokio::test]
    async fn send_posts_json_and_reports_status_without_url() {
        use std::io::{Read, Write};
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let addr = listener.local_addr().unwrap();
        let server = std::thread::spawn(move || {
            let mut bodies = Vec::new();
            for status in ["204 No Content", "429 Too Many Requests"] {
                let (mut socket, _) = listener.accept().unwrap();
                let mut buf = Vec::new();
                let mut chunk = [0u8; 4096];
                loop {
                    let n = socket.read(&mut chunk).unwrap();
                    buf.extend_from_slice(&chunk[..n]);
                    let text = String::from_utf8_lossy(&buf).into_owned();
                    let Some(head_end) = text.find("\r\n\r\n") else {
                        continue;
                    };
                    let length: usize = text[..head_end]
                        .lines()
                        .find_map(|l| {
                            l.to_ascii_lowercase()
                                .strip_prefix("content-length:")
                                .map(|v| v.trim().parse().unwrap())
                        })
                        .unwrap();
                    if buf.len() >= head_end + 4 + length {
                        bodies.push(String::from_utf8(buf[head_end + 4..].to_vec()).unwrap());
                        break;
                    }
                }
                let reply =
                    format!("HTTP/1.1 {status}\r\ncontent-length: 0\r\nconnection: close\r\n\r\n");
                socket.write_all(reply.as_bytes()).unwrap();
            }
            bodies
        });
        let url = Url::parse(&format!("http://{addr}/api/webhooks/1/secret-token")).unwrap();
        let hook = Webhook::new(url, None);
        let body = payload(&challenge(), None);
        assert_eq!(hook.send(&body).await, Ok(()));
        assert_eq!(hook.send(&body).await, Err("HTTP 429".into()));
        let received = server.join().unwrap();
        assert_eq!(serde_json::from_str::<Value>(&received[0]).unwrap(), body);
        let error = hook.send(&body).await.unwrap_err();
        assert!(!error.contains("secret-token"), "{error}");
    }
}
