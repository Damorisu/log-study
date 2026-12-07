//! 원본 이미지 업로드. 디코더 없이 각 컨테이너의 크기 헤더만 읽는다.
use crate::{
    AppState,
    auth::Auth,
    error::{ApiResult, AppError},
};
use axum::{
    Json, Router,
    body::{Bytes, to_bytes},
    extract::{Request, State},
    routing::post,
};
use serde_json::json;
const LIMIT: usize = 10 * 1024 * 1024;
pub fn router() -> Router<AppState> {
    Router::new()
        .route("/uploads", post(upload))
        .layer(axum::extract::DefaultBodyLimit::disable())
}
fn number<const N: usize>(b: &[u8], at: usize) -> Option<[u8; N]> {
    b.get(at..at.checked_add(N)?)?.try_into().ok()
}
fn image(b: &[u8]) -> Option<(&'static str, &'static str, u32, u32)> {
    let (ext, mime, w, h) = if b.starts_with(b"\x89PNG\r\n\x1a\n")
        && b.get(8..16) == Some(&b"\0\0\0\rIHDR"[..])
    {
        (
            "png",
            "image/png",
            u32::from_be_bytes(number(b, 16)?),
            u32::from_be_bytes(number(b, 20)?),
        )
    } else if b.starts_with(b"GIF87a") || b.starts_with(b"GIF89a") {
        (
            "gif",
            "image/gif",
            u32::from(u16::from_le_bytes(number(b, 6)?)),
            u32::from(u16::from_le_bytes(number(b, 8)?)),
        )
    } else if b.starts_with(&[0xff, 0xd8]) {
        let mut at = 2;
        let mut dimensions = None;
        while at < b.len() {
            if *b.get(at)? != 0xff {
                return None;
            }
            while b.get(at) == Some(&0xff) {
                at += 1;
            }
            let marker = *b.get(at)?;
            at += 1;
            if marker == 0xd9 || marker == 0xda {
                break;
            }
            if marker == 0x01 || (0xd0..=0xd7).contains(&marker) {
                continue;
            }
            let len = usize::from(u16::from_be_bytes(number(b, at)?));
            if len < 2 || at.checked_add(len)? > b.len() {
                return None;
            }
            if matches!(marker,0xc0..=0xc3|0xc5..=0xc7|0xc9..=0xcb|0xcd..=0xcf) {
                if len < 8 {
                    return None;
                }
                dimensions = Some((
                    u32::from(u16::from_be_bytes(number(b, at + 5)?)),
                    u32::from(u16::from_be_bytes(number(b, at + 3)?)),
                ));
                break;
            }
            at += len;
        }
        let (w, h) = dimensions?;
        ("jpg", "image/jpeg", w, h)
    } else if b.starts_with(b"RIFF") && b.get(8..12) == Some(&b"WEBP"[..]) {
        let end = usize::try_from(u32::from_le_bytes(number(b, 4)?))
            .ok()?
            .checked_add(8)?;
        if end > b.len() {
            return None;
        }
        let mut at: usize = 12;
        let mut dim = None;
        while at.checked_add(8)? <= end {
            let tag = b.get(at..at + 4)?;
            let len = usize::try_from(u32::from_le_bytes(number(b, at + 4)?)).ok()?;
            let start = at + 8;
            let stop = start.checked_add(len)?;
            if stop > end {
                return None;
            }
            let data = b.get(start..stop)?;
            let u24 = |i| -> Option<u32> {
                let a: [u8; 3] = number(data, i)?;
                Some(u32::from(a[0]) | (u32::from(a[1]) << 8) | (u32::from(a[2]) << 16))
            };
            if tag == b"VP8X" && len == 10 {
                dim = Some((u24(4)? + 1, u24(7)? + 1));
            } else if tag == b"VP8L" && len >= 5 && data[0] == 0x2f {
                let bits = u32::from_le_bytes(number(data, 1)?);
                dim = Some(((bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1));
            } else if tag == b"VP8 " && len >= 10 && data.get(3..6) == Some(&[0x9d, 0x01, 0x2a][..])
            {
                dim = Some((
                    u32::from(u16::from_le_bytes(number(data, 6)?) & 0x3fff),
                    u32::from(u16::from_le_bytes(number(data, 8)?) & 0x3fff),
                ));
            }
            if dim.is_some() {
                break;
            }
            at = stop.checked_add(len % 2)?;
        }
        let (w, h) = dim?;
        ("webp", "image/webp", w, h)
    } else {
        return None;
    };
    (w > 0 && h > 0 && w <= i32::MAX as u32 && h <= i32::MAX as u32).then_some((ext, mime, w, h))
}
fn validate_dimensions(width: u32, height: u32) -> Result<(), AppError> {
    if width > 16_384 || height > 16_384 || u64::from(width) * u64::from(height) > 40_000_000 {
        return Err(AppError::BadRequest("이미지가 너무 큽니다.".into()));
    }
    Ok(())
}

async fn upload(
    State(s): State<AppState>,
    Auth(user): Auth,
    req: Request,
) -> ApiResult<serde_json::Value> {
    let bytes = to_bytes(req.into_body(), LIMIT)
        .await
        .map_err(|_| AppError::PayloadTooLarge)?;
    let (ext, mime, width, height) = image(&bytes).ok_or(AppError::UnsupportedMediaType)?;
    validate_dimensions(width, height)?;
    let url = save(&s, user.id, &bytes, ext, mime, width, height).await?;
    Ok(Json(
        json!({"url":url,"mime":mime,"size":bytes.len(),"width":width,"height":height}),
    ))
}
async fn save(
    s: &AppState,
    member: i64,
    bytes: &Bytes,
    ext: &str,
    mime: &str,
    width: u32,
    height: u32,
) -> Result<String, AppError> {
    let mut tx = s.db.begin().await?;
    sqlx::query("SELECT id FROM members WHERE id=$1 FOR UPDATE")
        .bind(member)
        .execute(&mut *tx)
        .await?;
    let count: i64 = sqlx::query_scalar(
        "SELECT count(*) FROM uploads WHERE member_id=$1 AND created_at>now()-interval '1 hour'",
    )
    .bind(member)
    .fetch_one(&mut *tx)
    .await?;
    if count >= 60 {
        return Err(AppError::TooManyRequests);
    }
    let hash: String = sqlx::query_scalar("SELECT encode(digest($1::bytea,'sha256'),'hex')")
        .bind(bytes.as_ref())
        .fetch_one(&mut *tx)
        .await?;
    // 다른 회원이 같은 바이트를 동시에 올려도 파일은 한 번만 쓴다.
    sqlx::query("SELECT pg_advisory_xact_lock(hashtextextended($1, 338))")
        .bind(&hash)
        .execute(&mut *tx)
        .await?;
    let nonce: String = sqlx::query_scalar("SELECT encode(gen_random_bytes(16),'hex')")
        .fetch_one(&mut *tx)
        .await?;
    let dir = std::path::PathBuf::from(
        std::env::var("UPLOAD_DIR").unwrap_or_else(|_| "data/uploads".into()),
    );
    let name = format!("{hash}.{ext}");
    let data = bytes.clone();
    let filename = name.clone();
    tokio::task::spawn_blocking(move || -> std::io::Result<()> {
        std::fs::create_dir_all(&dir)?;
        let destination = dir.join(filename);
        if destination.exists() {
            return Ok(());
        }
        let temp = dir.join(format!(".upload-{nonce}.tmp"));
        let result = (|| {
            use std::io::Write;
            let mut f = std::fs::OpenOptions::new()
                .write(true)
                .create_new(true)
                .open(&temp)?;
            f.write_all(&data)?;
            f.sync_all()?;
            std::fs::rename(&temp, destination)
        })();
        if result.is_err() {
            let _ = std::fs::remove_file(temp);
        }
        result
    })
    .await
    .map_err(|e| AppError::Io(std::io::Error::other(e)))?
    .map_err(AppError::Io)?;
    sqlx::query(
        "INSERT INTO uploads(sha256,member_id,mime,size,width,height) VALUES($1,$2,$3,$4,$5,$6)",
    )
    .bind(hash)
    .bind(member)
    .bind(mime)
    .bind(bytes.len() as i64)
    .bind(width as i32)
    .bind(height as i32)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(format!("/uploads/{name}"))
}
#[cfg(test)]
mod tests {
    use super::*;
    #[tokio::test]
    async fn pixel_limits_reject_oversized_images_with_bad_request() {
        use axum::{http::StatusCode, response::IntoResponse};

        for (width, height) in [(16_384, 1), (1, 16_384), (8_000, 5_000)] {
            assert!(validate_dimensions(width, height).is_ok());
        }
        for (width, height) in [
            (16_385, 1),
            (1, 16_385),
            (8_001, 5_000),
            (u32::MAX, u32::MAX),
        ] {
            let mut png = b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR".to_vec();
            png.extend(width.to_be_bytes());
            png.extend(height.to_be_bytes());
            if width <= i32::MAX as u32 && height <= i32::MAX as u32 {
                let (_, _, w, h) = image(&png).unwrap();
                assert_eq!((w, h), (width, height));
            }
            let error = match validate_dimensions(width, height) {
                Err(error) => error,
                Ok(()) => panic!("oversized image accepted"),
            };
            let response = error.into_response();
            assert_eq!(response.status(), StatusCode::BAD_REQUEST);
            let body = to_bytes(response.into_body(), 1024).await.unwrap();
            assert_eq!(
                serde_json::from_slice::<serde_json::Value>(&body).unwrap(),
                json!({"error": "이미지가 너무 큽니다."})
            );
        }
    }

    #[test]
    fn webp_variants_and_truncation() {
        let mut lossless = b"RIFF\x12\0\0\0WEBPVP8L\x05\0\0\0\x2f".to_vec();
        lossless.extend((1u32 | (2 << 14)).to_le_bytes());
        lossless.push(0);
        assert_eq!(image(&lossless), Some(("webp", "image/webp", 2, 3)));
        let lossy = b"RIFF\x16\0\0\0WEBPVP8 \x0a\0\0\0\0\0\0\x9d\x01\x2a\x02\0\x03\0";
        assert_eq!(image(lossy), Some(("webp", "image/webp", 2, 3)));
        for n in 0..lossy.len() {
            assert!(image(&lossy[..n]).is_none());
        }
        let jpeg = [
            0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc2, 0, 8, 8, 0, 3, 0, 2, 0,
        ];
        assert_eq!(image(&jpeg), Some(("jpg", "image/jpeg", 2, 3)));
        for n in 0..jpeg.len() {
            assert!(image(&jpeg[..n]).is_none());
        }
    }
    #[test]
    fn malformed_lengths_and_short_headers_do_not_panic() {
        for header in [
            b"\x89PNG\r\n\x1a\n".as_slice(),
            b"GIF89a",
            b"\xff\xd8",
            b"RIFF",
        ] {
            for n in 0..64 {
                let mut bytes = header.to_vec();
                bytes.extend(vec![0xff; n]);
                let _ = image(&bytes);
                for end in 0..bytes.len() {
                    let _ = image(&bytes[..end]);
                }
            }
        }
        assert!(image(b"RIFF\xff\xff\xff\xffWEBPVP8X\xff\xff\xff\xff").is_none());
    }
    #[test]
    fn headers() {
        let mut png = b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR".to_vec();
        png.extend(2u32.to_be_bytes());
        png.extend(3u32.to_be_bytes());
        assert_eq!(image(&png), Some(("png", "image/png", 2, 3)));
        assert_eq!(
            image(b"GIF89a\x02\0\x03\0"),
            Some(("gif", "image/gif", 2, 3))
        );
        let jpeg = [0xff, 0xd8, 0xff, 0xc0, 0, 8, 8, 0, 3, 0, 2, 0];
        assert_eq!(image(&jpeg), Some(("jpg", "image/jpeg", 2, 3)));
        let mut webp = b"RIFF\x16\0\0\0WEBPVP8X\x0a\0\0\0\0\0\0\0\x01\0\0\x02\0\0".to_vec();
        assert_eq!(image(&webp), Some(("webp", "image/webp", 2, 3)));
        webp.truncate(25);
        assert_eq!(image(&webp), None);
        for b in [b"<svg/>".as_slice(), b"\xff\xd8\xff", b"GIF89a\0\0\0\0"] {
            assert!(image(b).is_none());
        }
    }
}
