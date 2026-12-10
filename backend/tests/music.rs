use std::fs;
use std::path::PathBuf;

use app::http::handlers::music::tracks_in;
use app::http::handlers::music_covers::embedded_cover;

struct ScratchDir(PathBuf);

impl ScratchDir {
    fn new(name: &str) -> Self {
        let path = std::env::temp_dir().join(format!("music-{}-{name}", std::process::id()));
        fs::create_dir_all(&path).unwrap();

        Self(path)
    }

    fn write(&self, file: &str, bytes: &[u8]) {
        fs::write(self.0.join(file), bytes).unwrap();
    }
}

impl Drop for ScratchDir {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

#[laravel::test]
async fn tracks_show_title_artist_and_duration_from_tags() {
    let dir = ScratchDir::new("tags");
    dir.write("Song.wav", &wav(&[info_chunk("Night Drive", "Test Artist")]));

    let tracks = tracks_in(&dir.0).await;

    assert_eq!(tracks.len(), 1);
    assert_eq!(tracks[0].title, "Night Drive");
    assert_eq!(tracks[0].artist.as_deref(), Some("Test Artist"));
    assert!((tracks[0].duration - 1.0).abs() < 0.01);
    assert!(!tracks[0].cover);
}

#[laravel::test]
async fn tracks_without_tags_use_the_file_name_as_title() {
    let dir = ScratchDir::new("plain");
    dir.write("Plain Track.wav", &wav(&[]));

    let tracks = tracks_in(&dir.0).await;

    assert_eq!(tracks[0].title, "Plain Track");
    assert_eq!(tracks[0].artist, None);
}

#[laravel::test]
async fn unreadable_audio_is_listed_by_its_file_name() {
    let dir = ScratchDir::new("broken");
    dir.write("broken.mp3", b"not audio");

    let tracks = tracks_in(&dir.0).await;

    assert_eq!(tracks.len(), 1);
    assert_eq!(tracks[0].title, "broken");
    assert_eq!(tracks[0].duration, 0.0);
}

#[laravel::test]
async fn only_audio_files_are_listed() {
    let dir = ScratchDir::new("filter");
    dir.write("notes.txt", b"not music");
    dir.write("Song.wav", &wav(&[]));

    let ids: Vec<String> = tracks_in(&dir.0).await.into_iter().map(|track| track.id).collect();

    assert_eq!(ids, ["Song.wav"]);
}

#[laravel::test]
async fn embedded_pictures_are_reported_and_returned() {
    let dir = ScratchDir::new("cover");
    dir.write("Art.wav", &wav(&[id3_cover_chunk("image/png", b"\x89PNG test")]));

    let tracks = tracks_in(&dir.0).await;
    let cover = embedded_cover(&dir.0.join("Art.wav")).expect("the track has an embedded cover");

    assert!(tracks[0].cover);
    assert_eq!(cover.mime, "image/png");
    assert_eq!(cover.data, b"\x89PNG test".to_vec());
}

fn chunk(id: &[u8; 4], body: &[u8]) -> Vec<u8> {
    let mut bytes = id.to_vec();
    bytes.extend((body.len() as u32).to_le_bytes());
    bytes.extend(body);
    if body.len() % 2 == 1 {
        bytes.push(0);
    }

    bytes
}

/// A mono 8 kHz, 16-bit WAV with one second of silence and the given extra chunks.
fn wav(extra: &[Vec<u8>]) -> Vec<u8> {
    let mut fmt = Vec::new();
    fmt.extend(1u16.to_le_bytes());
    fmt.extend(1u16.to_le_bytes());
    fmt.extend(8_000u32.to_le_bytes());
    fmt.extend(16_000u32.to_le_bytes());
    fmt.extend(2u16.to_le_bytes());
    fmt.extend(16u16.to_le_bytes());

    let mut body = b"WAVE".to_vec();
    body.extend(chunk(b"fmt ", &fmt));
    for extra_chunk in extra {
        body.extend(extra_chunk);
    }
    body.extend(chunk(b"data", &vec![0u8; 16_000]));

    let mut bytes = b"RIFF".to_vec();
    bytes.extend((body.len() as u32).to_le_bytes());
    bytes.extend(body);

    bytes
}

fn info_chunk(title: &str, artist: &str) -> Vec<u8> {
    let mut body = b"INFO".to_vec();
    body.extend(chunk(b"INAM", &nul_terminated(title)));
    body.extend(chunk(b"IART", &nul_terminated(artist)));

    chunk(b"LIST", &body)
}

/// An ID3v2.3 tag in a WAV `id3 ` chunk, holding one front-cover APIC frame.
fn id3_cover_chunk(mime: &str, picture: &[u8]) -> Vec<u8> {
    let mut apic = vec![0u8];
    apic.extend(nul_terminated(mime));
    apic.push(3);
    apic.push(0);
    apic.extend(picture);

    let mut frame = b"APIC".to_vec();
    frame.extend((apic.len() as u32).to_be_bytes());
    frame.extend([0u8, 0u8]);
    frame.extend(apic);

    let mut tag = b"ID3".to_vec();
    tag.extend([3u8, 0u8, 0u8]);
    tag.extend(syncsafe(frame.len() as u32));
    tag.extend(frame);

    chunk(b"id3 ", &tag)
}

fn syncsafe(size: u32) -> [u8; 4] {
    [
        (size >> 21) as u8 & 0x7f,
        (size >> 14) as u8 & 0x7f,
        (size >> 7) as u8 & 0x7f,
        size as u8 & 0x7f,
    ]
}

fn nul_terminated(text: &str) -> Vec<u8> {
    let mut bytes = text.as_bytes().to_vec();
    bytes.push(0);

    bytes
}
