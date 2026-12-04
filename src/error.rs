use axum::{
    Json,
    http::StatusCode,
    response::{IntoResponse, Response},
};
use serde_json::json;

pub enum AppError {
    BadRequest(String),
    Unauthorized,
    Forbidden,
    NotFound,
    Conflict(String),
    TooManyRequests,
    Db(sqlx::Error),
}

impl From<sqlx::Error> for AppError {
    fn from(e: sqlx::Error) -> Self {
        AppError::Db(e)
    }
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let (status, message) = match self {
            AppError::BadRequest(m) => (StatusCode::BAD_REQUEST, m),
            AppError::Unauthorized => (StatusCode::UNAUTHORIZED, "로그인이 필요합니다.".into()),
            AppError::Forbidden => (StatusCode::FORBIDDEN, "권한이 없습니다.".into()),
            AppError::NotFound => (StatusCode::NOT_FOUND, "찾을 수 없습니다.".into()),
            AppError::Conflict(m) => (StatusCode::CONFLICT, m),
            AppError::TooManyRequests => (
                StatusCode::TOO_MANY_REQUESTS,
                "로그인 시도가 너무 많습니다. 10분 뒤에 다시 시도하세요.".into(),
            ),
            AppError::Db(e) => {
                eprintln!("DB 오류: {e}");
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "서버 오류가 났습니다.".into(),
                )
            }
        };
        (status, Json(json!({ "error": message }))).into_response()
    }
}

pub type ApiResult<T> = Result<Json<T>, AppError>;

pub fn bad(message: impl Into<String>) -> AppError {
    AppError::BadRequest(message.into())
}
