use std::path::Path;

use laravel::http::header;
use laravel::prelude::*;
use lofty::prelude::*;

use super::music::resolve_track;

pub struct Cover {
    pub mime: String,
    pub data: Vec<u8>,
}

/// `GET /api/music/{file}/cover` sends the picture embedded in a track's tags, or 404 when it has none.
pub async fn show(Params(file): Params<String>) -> laravel::Result<([(header::HeaderName, String); 1], Vec<u8>)> {
    let path = resolve_track(&file).await?;
    let cover = tokio::task::spawn_blocking(move || embedded_cover(&path))
        .await
        .ok()
        .flatten()
        .ok_or_else(|| laravel::abort(404))?;

    Ok(([(header::CONTENT_TYPE, cover.mime)], cover.data))
}

pub fn embedded_cover(path: &Path) -> Option<Cover> {
    let file = lofty::read_from_path(path).ok()?;

    file.tags()
        .iter()
        .find_map(|tag| tag.pictures().first())
        .map(|picture| Cover {
            mime: picture.mime_type().map_or_else(
                || "application/octet-stream".to_owned(),
                |mime| mime.as_str().to_owned(),
            ),
            data: picture.data().to_vec(),
        })
}
