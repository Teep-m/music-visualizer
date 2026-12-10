use laravel::http::File;
use laravel::prelude::*;

use super::music::resolve_track;

/// `GET /api/music/{file}/stream` sends one track. `File` answers HTTP Range requests,
/// which the browser needs to seek.
pub async fn show(Params(file): Params<String>) -> laravel::Result<File> {
    Ok(File::new(resolve_track(&file).await?))
}
