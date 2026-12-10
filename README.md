# music-visualizer

ローカルの音楽ファイルを再生しながら、ビートや音程に連動したビジュアライザーを表示するアプリです。

- **バックエンド:** Rust(laravel-rust / Axum)。音楽ファイルの一覧、メタデータ、カバー画像、ストリーミングを提供します。
- **フロントエンド:** Remix v3。音声の解析(Web Audio API)、ビジュアライザー、イコライザーを担当します。
- **データベース:** PostgreSQL 17。

## 主な機能

- `music/` に置いた音楽ファイルの再生(タイトル・アーティスト・長さをバックエンドで読み取ります)
- ビートとピッチに連動するビジュアライザー(12 種類、ギャラリーでプレビュー可能)
- 10 バンドのイコライザー、リバーブ、コンプレッサー、パン、再生速度
- 検索、Up next、シャッフル、リピート、波形シークバー
- シアターモード、フルスクリーン、キーボードショートカット(`?` で一覧を表示)

## 必要なもの

- [Docker Desktop](https://www.docker.com/products/docker-desktop/)(Rust や Node.js をホストに入れる必要はありません)
- 音声再生ができるブラウザ(Chrome で動作確認しています)

## セットアップ

### 1. リポジトリを取得する

```bash
git clone https://github.com/Teep-m/music-visualizer.git
cd music-visualizer
```

### 2. 環境変数ファイルを作る

```bash
cp .env.example .env
cp backend/.env.example backend/.env
```

ルートの `.env` で、データベースのパスワードを設定します。

```
DB_PASSWORD=ここに好きなパスワード
```

`DB_PASSWORD` が未設定だと、`docker compose` が「set DB_PASSWORD in .env」と表示して止まります。

`.env` は Git の管理対象外です。パスワードや API キーは、このファイルにだけ書いてください。

### 3. 音楽ファイルを置く

`music/` フォルダに音声ファイルを入れます。

```bash
mkdir -p music
# ここに mp3 / wav / flac / ogg / m4a / aac のファイルをコピー
```

- 音楽ファイルは **Git の管理対象外**です(著作権の関係で、リポジトリには含めていません)。
- サブフォルダは読み込まれません。`music/` の直下に置いてください。
- `music/` はバックエンドのコンテナに読み取り専用でマウントされます。

### 4. コンテナを起動する

```bash
docker compose up -d
```

初回は Rust の依存関係をビルドするため、数分かかります。進捗は次で確認できます。

```bash
docker compose logs -f backend
```

`Server running at http://0.0.0.0:8000` が表示されたら起動完了です。

### 5. ブラウザで開く

| サービス | URL |
|---|---|
| フロントエンド(プレイヤー) | http://localhost:3000 |
| バックエンド API | http://localhost:8000 |
| PostgreSQL | localhost:5432 |

http://localhost:3000 を開き、曲を選んで再生ボタンを押してください。ブラウザの仕様により、音声は最初の操作(クリックやキー入力)の後に再生されます。

## よく使うコマンド

```bash
# 起動 / 停止
docker compose up -d
docker compose down

# ログの確認
docker compose logs -f frontend
docker compose logs -f backend

# バックエンドのテスト(リンクのメモリ不足を避けるため -j 1 を付けます)
docker compose exec backend cargo test -j 1

# フロントエンドの型チェックとテスト
docker compose exec frontend npm run typecheck
docker compose exec frontend npm test
```

## API

| メソッド | パス | 内容 |
|---|---|---|
| GET | `/api/health` | 死活確認 |
| GET | `/api/version` | laravel-rust のバージョン |
| GET | `/api/music` | 音楽ファイルの一覧(メタデータ付き) |
| GET | `/api/music/{file}/stream` | 音声のストリーミング(Range リクエストに対応) |
| GET | `/api/music/{file}/cover` | 埋め込みカバー画像(なければ 404) |

## ディレクトリ構成

```
.
├── backend/          Rust バックエンド(laravel-rust)
│   ├── src/          ハンドラーとルーティング
│   └── tests/        API と音楽ファイルのテスト
├── frontend/         Remix フロントエンド
│   └── app/actions/public/
│       ├── player.tsx        プレイヤー本体
│       ├── player/           UI パーツ、キーボード操作、イコライザー、波形など
│       └── visualizer/       解析、ビジュアライザー、テーマ
├── music/            音楽ファイル(Git 管理対象外)
└── compose.yml       Docker Compose の定義
```

## トラブルシューティング

- **`set DB_PASSWORD in .env` と表示される:** ルートの `.env` を作成し、`DB_PASSWORD` を設定してください。
- **曲が一覧に出ない:** `music/` の直下に対応する拡張子のファイルがあるか確認してください。変更後はブラウザを再読み込みします。
- **DB のパスワードを変えたら接続できない:** PostgreSQL のデータは初回起動時のパスワードで作られます。変えたい場合は `docker compose down -v` でデータを消してから起動し直してください(データはすべて消えます)。
