use laravel::prelude::*;
use serde_json::json;

use crate::http::handlers::{music, music_covers, music_streams};

pub fn routes(route: &mut Router) {
    route.get("/version", async || Json(json!({ "laravel": laravel::VERSION })));
    route.get("/health", async || {
        Json(json!({ "status": "ok", "service": "laravel-rust" }))
    });

    route.get("/music", music::index);
    route.get("/music/{file}/stream", music_streams::show);
    route.get("/music/{file}/cover", music_covers::show);

    route.fallback(async || laravel::abort(404));
}
