use laravel::testing::prelude::*;

#[laravel::test]
async fn the_api_reports_laravels_version(app: Application) {
    app.get("/api/version")
        .await
        .assert_ok()
        .assert_json(json!({ "laravel": laravel::VERSION }));
}

#[laravel::test]
async fn the_music_api_lists_tracks_as_json(app: Application) {
    app.get("/api/music").await.assert_ok();
}

#[laravel::test]
async fn the_music_stream_rejects_paths_outside_the_music_folder(app: Application) {
    app.get("/api/music/..%2Fsecret.mp3/stream").await.assert_status(404);
}

#[laravel::test]
async fn the_music_stream_rejects_unknown_tracks(app: Application) {
    app.get("/api/music/missing.mp3/stream").await.assert_status(404);
}

#[laravel::test]
async fn the_music_cover_rejects_paths_outside_the_music_folder(app: Application) {
    app.get("/api/music/..%2Fsecret.mp3/cover").await.assert_status(404);
}

#[laravel::test]
async fn the_music_cover_rejects_unknown_tracks(app: Application) {
    app.get("/api/music/missing.mp3/cover").await.assert_status(404);
}
