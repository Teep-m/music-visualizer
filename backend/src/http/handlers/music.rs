use std::borrow::Cow;
use std::collections::HashMap;
use std::fs::Metadata;
use std::path::{Path, PathBuf};
use std::sync::{LazyLock, Mutex};
use std::time::UNIX_EPOCH;

use laravel::prelude::*;
use lofty::prelude::*;
use serde::Serialize;

const AUDIO_EXTENSIONS: &[&str] = &["mp3", "wav", "flac", "ogg", "m4a", "aac"];

static TRACKS: LazyLock<Mutex<HashMap<PathBuf, Track>>> = LazyLock::new(|| Mutex::new(HashMap::new()));

#[derive(Clone, Serialize)]
pub struct Track {
    pub id: String,
    pub title: String,
    pub artist: Option<String>,
    pub album: Option<String>,
    pub year: Option<u16>,
    pub duration: f64,
    pub size: u64,
    pub modified: u64,
    pub cover: bool,
    pub ext: String,
}

/// The folder holding the music. Docker mounts `./music` at `/music`; locally the default is `../music`.
pub fn music_dir() -> PathBuf {
    PathBuf::from(std::env::var("MUSIC_DIR").unwrap_or_else(|_| "../music".to_owned()))
}

/// Returns the lowercase extension when the name is a supported audio file.
pub fn audio_extension(name: &str) -> Option<String> {
    let ext = Path::new(name).extension()?.to_str()?.to_ascii_lowercase();

    AUDIO_EXTENSIONS.contains(&ext.as_str()).then_some(ext)
}

/// Resolves a track id to its file, refusing anything outside the music folder.
pub async fn resolve_track(file: &str) -> laravel::Result<PathBuf> {
    let dir = tokio::fs::canonicalize(music_dir())
        .await
        .map_err(|_| laravel::abort(404))?;

    audio_extension(file).ok_or_else(|| laravel::abort(404))?;

    let path = tokio::fs::canonicalize(dir.join(file))
        .await
        .map_err(|_| laravel::abort(404))?;

    // Reject anything that resolves outside the music folder, such as `../` or a symlink.
    laravel::abort_if(path.parent() != Some(dir.as_path()), 404)?;
    laravel::abort_if(!tokio::fs::metadata(&path).await.is_ok_and(|meta| meta.is_file()), 404)?;

    Ok(path)
}

/// `GET /api/music` lists the audio files at the top level of the music folder.
/// The id is the file name, which the stream and cover routes take back.
pub async fn index() -> Json<Vec<Track>> {
    Json(tracks_in(&music_dir()).await)
}

pub async fn tracks_in(dir: &Path) -> Vec<Track> {
    let Ok(mut entries) = tokio::fs::read_dir(dir).await else {
        return Vec::new();
    };

    let mut tracks = Vec::new();
    while let Ok(Some(entry)) = entries.next_entry().await {
        let name = entry.file_name().to_string_lossy().into_owned();
        let Some(ext) = audio_extension(&name) else { continue };

        let Ok(meta) = tokio::fs::metadata(entry.path()).await else {
            continue;
        };
        if !meta.is_file() {
            continue;
        }

        tracks.push(cached_track(entry.path(), name, ext, &meta).await);
    }

    tracks.sort_by(|a, b| a.id.cmp(&b.id));

    tracks
}

/// Tags are parsed once per file; a changed size or modified time parses it again.
async fn cached_track(path: PathBuf, id: String, ext: String, meta: &Metadata) -> Track {
    let size = meta.len();
    let modified = modified_seconds(meta);

    let cached = TRACKS.lock().ok().and_then(|tracks| {
        tracks
            .get(&path)
            .filter(|track| track.size == size && track.modified == modified)
            .cloned()
    });
    if let Some(track) = cached {
        return track;
    }

    let track = read_track(path.clone(), id, ext, size, modified).await;
    if let Ok(mut tracks) = TRACKS.lock() {
        tracks.insert(path, track.clone());
    }

    track
}

async fn read_track(path: PathBuf, id: String, ext: String, size: u64, modified: u64) -> Track {
    let fields = tokio::task::spawn_blocking(move || read_fields(&path))
        .await
        .unwrap_or_default();

    Track {
        title: fields.title.unwrap_or_else(|| title_from_file_name(&id)),
        id,
        artist: fields.artist,
        album: fields.album,
        year: fields.year,
        duration: fields.duration,
        size,
        modified,
        cover: fields.cover,
        ext,
    }
}

#[derive(Default)]
struct TagFields {
    title: Option<String>,
    artist: Option<String>,
    album: Option<String>,
    year: Option<u16>,
    duration: f64,
    cover: bool,
}

fn read_fields(path: &Path) -> TagFields {
    let Ok(file) = lofty::read_from_path(path) else {
        return TagFields::default();
    };

    let tag = file.primary_tag().or_else(|| file.first_tag());

    TagFields {
        title: tag.and_then(|tag| text(tag.title())),
        artist: tag.and_then(|tag| text(tag.artist())),
        album: tag.and_then(|tag| text(tag.album())),
        year: tag.and_then(|tag| tag.date()).map(|date| date.year),
        duration: file.properties().duration().as_secs_f64(),
        cover: file.tags().iter().any(|tag| !tag.pictures().is_empty()),
    }
}

fn text(value: Option<Cow<'_, str>>) -> Option<String> {
    let trimmed = value?.trim().to_owned();

    (!trimmed.is_empty()).then_some(trimmed)
}

fn title_from_file_name(name: &str) -> String {
    Path::new(name)
        .file_stem()
        .map(|stem| stem.to_string_lossy().into_owned())
        .unwrap_or_else(|| name.to_owned())
}

fn modified_seconds(meta: &Metadata) -> u64 {
    meta.modified()
        .ok()
        .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
        .map_or(0, |since_epoch| since_epoch.as_secs())
}
