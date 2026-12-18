# ARTIFACT

A private, local-first desktop gallery and AI art organizer for images you already own. Connect your folders, browse a fast virtualized contact sheet, search by tags or semantic meaning (CLIP), organize characters, find visual duplicates, and build smart collections — all locally on Windows.

**Bilingual UI (English & Russian):** ARTIFACT automatically matches your system language and includes an instant **EN / RU** switcher in the top-right bar and in Settings.

## Highlights

- **Non-destructive folder indexing** — your original files stay in place; ARTIFACT stores metadata in a local SQLite database and caches thumbnails locally.
- **Built-in Guide & Menu** — open **Guide** in the top-right corner for a walkthrough of every section, or **Menu (⋯)** for Import, Settings, Local AI, Duplicates, Art Cleanup, and display density.
- **Instant Tag Search & Semantic Search (CLIP)** — search instantaneously by tags, characters, and filenames, or toggle **Semantic (CLIP)** next to the search bar to find artworks by free-form scene or mood descriptions.
- **Local AI Models (Optional, 100% Offline After Download)** — download **WD Tagger** (~361 MB) for detailed auto-tags, characters, and content ratings, and **CLIP** for visual styles (`anime`, `sketch`, `oil painting`, etc.) and semantic/visual similarity. Weights are checksum-verified from Hugging Face; your images are never uploaded.
- **Discover, Characters & Unnamed Review** — find visually similar artworks, train custom character or art-style sample sets, and cluster unnamed images for fast review.
- **Exact & Visual Duplicate Detection** — compare duplicates side by side, transfer metadata to the kept original, and move unwanted copies to Windows Recycle Bin only after explicit confirmation.
- **Optional LAN Phone Intake** — transfer new images from Android over local Wi-Fi via QR pairing (disabled by default on launch).

## Windows Portable (x64)

1. Download `ARTIFACT-v0.1.0-win-x64-portable.zip` and `SHA256SUMS.txt` from the same release. Compare the ZIP's SHA-256 with the published value before extracting.
2. Extract **the whole folder**. Start `ARTIFACT.exe` from inside it. The executable needs its sibling files. No installer is required.
3. On the first screen choose **Add folder** (**Добавить папку**) to index a folder, **Try demo** (**Попробовать демо**) to preview three built-in geometric studies, or **Guide** (**Гайд**) for a quick tour. The demo never enters your library.

> **Note:** “Portable” describes the program files, not a removable user database. ARTIFACT creates a separate **ARTIFACT-Public** profile under the current Windows user's application data. The executable is currently unsigned, so Windows SmartScreen may show a warning on first launch.

## Privacy & What Stays on This Computer

- Importing a folder indexes images in place without moving originals.
- **Private** hides an item from ordinary gallery views; it does not encrypt the file or thumbnail on disk.
- Desktop browsing requires no account and makes no cloud uploads. Phone intake is off by default on launch; enable it only on a trusted home network.
- CLIP and WD weights are not bundled. Downloading models requires your explicit click and an internet connection; their upstream licenses apply.
- The demo is a separate, read-only viewer for Orbit, Arc, and Phase.

## Build from Source

Use Node.js 26 and npm on Windows x64. From a clean checkout:

```sh
npm ci
npm test
npm run build
npm run desktop
```

To build the portable Windows package from a clean checkout:

```sh
npm run package:win-portable
```

This creates a versioned folder, ZIP archive, and `SHA256SUMS.txt` under `out/` (or `ARTIFACT_OUTPUT_DIR`).

## License

ARTIFACT's own code is licensed under [MIT](LICENSE). Third-party software, the Electron runtime, and optional model weights retain their respective licenses; see [Third-party notices](THIRD_PARTY_NOTICES.md). The three demo studies are dedicated to [CC0 1.0](public/assets/NOTICE.txt).

## По-русски

ARTIFACT — локальная галерея и органайзер артов для Windows с интерфейсом на **русском и английском языках** (мгновенное переключение `RU / EN` в правом верхнем углу и в Настройках).

Распакуйте весь ZIP и запустите `ARTIFACT.exe`. «Добавить папку» подключает коллекцию, не перемещая оригиналы. «Попробовать демо» открывает три этюда без записи в библиотеку. В правом верхнем углу находятся **«Гайд»** и **«Меню»** (настройки, импорт, скачивание локальных AI-моделей WD + CLIP, поиск по смыслу, дубликаты и разбор артов). Миниатюры и база остаются на компьютере; метка Private не шифрует файлы; приём с телефона и загрузка AI-моделей по умолчанию выключены.
