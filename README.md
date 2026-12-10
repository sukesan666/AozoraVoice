<div align="center">
  <img src="build/icon.png" alt="AozoraVoice Icon" width="112" height="112" />
  <h1>AozoraVoice</h1>
  <p><strong>Aozora Bunko Audiobook, Literary Translation &amp; Reading Studio</strong></p>
  <p>
    Turn Japanese classic literature from <a href="https://www.aozora.gr.jp/">Aozora Bunko</a> into multi-voice audiobooks (MP3 / M4B), synced subtitles (.srt), and bilingual ebooks — right on your desktop.
  </p>
  <p>
    <a href="https://github.com/sukesan666/AozoraVoice/releases"><img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-indigo" alt="Platforms" /></a>
    <img src="https://img.shields.io/badge/UI%20Languages-10-sky" alt="10 UI Languages" />
    <img src="https://img.shields.io/badge/TTS%20Engines-11-emerald" alt="11 TTS Engines" />
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-slate" alt="MIT License" /></a>
  </p>
</div>

---

## Features

### Aozora Bunko Reader & Script Studio
- **Built-in Official Catalog & 50-on Index Browser**: Downloads and caches Aozora Bunko's official full catalog (`list_person_all_extended_utf8.zip`) for instant offline search by title/author (kanji or kana) and browsing by Japanese 50-on syllabary. Public-domain filter is enabled by default.
- **Direct Import**: Load from Aozora book card URLs, XHTML, ZIP, or local `.txt` / `.html` / `.zip` / `.epub` files with automatic Shift_JIS (CP932) / UTF-8 encoding detection. DRM-protected EPUB files are not supported.
- **Smart Ruby & Note Parser**: Automatically cleans Aozora ruby (`《》`, `｜`) and editorial notes (`［＃...］`) into clean display text and accurate TTS reading text, while preserving bibliographic colophon metadata.
- **Horizontal 3-Tier Cards & Vertical Reading Mode**:
  - Switch between 3-tier cards (**Text / Reading / Translation**) and a **traditional Japanese vertical paperback view** (`writing-mode: vertical-rl` with wheel scrolling and click-to-play).
  - **Morphological Ruby (`kuromoji`)**: Display **Furigana** or **Hepburn Romaji ruby** above words (with proper particle pronunciation `は → wa`, `へ → e`, `を → o`) for Japanese learners.
- **My Library & Unsaved Guard**: Save books along with readings, character casts, voice assignments, custom pronunciation dictionaries, and translations (`Ctrl+S`).

### For Japanese Learners
- **Hover Dictionary**: Hover any word to see its reading, English meaning, and JLPT level (N5–N1), powered by a bundled 36,742-entry learner dictionary — no network needed. Inflected forms (走った, 食べた, 美しかった) are resolved to their dictionary form automatically.
- **Pitch Accent Display**: Vocabulary cards show the Tokyo pitch-accent pattern as a step-line graph over the reading, so you can see exactly where the pitch drops.
- **Vocabulary Book & Anki Export**: Right-click any word to save it with its sentence, meaning, pitch accent, and JLPT level auto-filled. Export your collection as an Anki-ready TSV, optionally with example-sentence audio.
- **Vocabulary Level Gauge**: Each book shows the JLPT level needed to understand ~90% of its vocabulary, with a full N5–N1 distribution bar — pick a classic that matches your level before you start.
- **Whole-Library Download & Level Index**: Optionally cache the entire Aozora Bunko catalog (~17,700 works) for offline reading, and batch-judge every cached book's vocabulary level to filter the catalog by difficulty.

### 11 Supported TTS Engines
Choose from free local engines, free cloud neural voices, or paid APIs:

| Engine | Type | Default Endpoint / Notes |
| :--- | :--- | :--- |
| **VOICEVOX** | Local (Free) | `http://127.0.0.1:50021` |
| **VOICEVOX Nemo** | Local (Free) | `http://127.0.0.1:50121` |
| **AivisSpeech** | Local (Free) | `http://127.0.0.1:10101` (includes 1-click AivisHub model installer) |
| **SHAREVOX** | Local (Free) | `http://127.0.0.1:50025` |
| **COEIROINK v2** | Local (Free) | `http://127.0.0.1:50032` |
| **Style-Bert-VITS2** | Local (Free) | `http://127.0.0.1:5000` (with `style_weight` control) |
| **Kokoro-FastAPI** | Local / Colab (Free) | `http://127.0.0.1:8880/v1` (OpenAI-compatible multilingual TTS) |
| **Voiceger** | Local (Free) | `http://127.0.0.1:9880` (GPT-SoVITS-based multilingual TTS; Voiceger API or VOICEVOX-compatible connector) |
| **Edge TTS** | Cloud (Free, No API Key) | Built-in `msedge-tts` with multilingual neural voices. Unofficial endpoint, so it may stop working after upstream changes |
| **Google TTS** | Cloud (Free, No API Key) | Google Translate voice endpoint. Unofficial, so it may stop working after upstream changes |
| **OpenAI TTS** | Cloud (BYOK) | Uses your encrypted OpenAI API key |

### AI Auto-Casting & Literary Translation (BYOK / Local / Colab)
- **Automatic Character Casting**: Detects speakers in dialogue lines and assigns distinct TTS voices per character.
- **Context-Aware Batch Translation**: Translates full books into **8 target languages** (`en`, `zh`, `ko`, `fr`, `es`, `de`, `it`, `pt`) with automatic retry, chunk fallback, and partial-progress preservation.
- **Flexible AI Backends**: Supports **Google Gemini**, **OpenAI**, **DeepL** (Free & Pro), and **Local / Google Colab OpenAI-compatible servers** (Ollama, LM Studio, Cloudflare Tunnel, ngrok with SSE streaming).
- **Secure Local Key Storage**: API keys are encrypted locally via Electron `safeStorage` (OS Keychain / DPAPI / libsecret).

### Export Audiobooks, Subtitles & Translated Books
- **Audiobook & Subtitle Export** (bundled FFmpeg, per-line SHA-256 WAV disk cache):
  - **M4B** and **MP3 (192kbps)**, both with chapter markers (`FFMETADATA1`), plus optional chapter-split MP3s.
  - **FLAC** and **WAV** (uncompressed). These formats cannot hold chapter markers, so chapter positions are written to a `.cue` sheet next to the audio file.
  - **Chapter selection**: export only the chapters you choose.
  - **Audio cache**: check how much audio is cached and clear it from the export screen. Audio is generated again on the next export.
  - **Loudness Normalization** (`loudnorm`) to balance volume across different character voices.
  - **Synced Subtitles (`.srt`)**: Original, translation, or bilingual with optional character names and line wrapping.
  - Automatic `_credits.txt` generation.
- **Translated Book Export**:
  - Export as **HTML** (styled ebook layout with `@media print` for saving to PDF), **Markdown (`.md`)**, or **Plain Text (`.txt`)**.
  - Choose **Bilingual**, **Translation only**, or **Original Japanese**.
  - Automatically appends Aozora Bunko source attribution, original colophon, and AI translation notice in compliance with [Aozora Bunko's File Handling Guidelines](https://www.aozora.gr.jp/guide/kijyunn.html).

### UI, Themes & Accessibility
- **10 UI Languages** (synced across the GUI, native menu bar, right-click menu, and dialogs):
  Japanese, English, Simplified Chinese, Traditional Chinese, Korean, French, Spanish, German, Italian, Portuguese.
- **3 High-Contrast Themes**: Default (Navy), Black (Onyx), and Pink (Rose).
- **Zoom Control**: 50%–200% in 10% increments (`Ctrl +` / `Ctrl -` / `Ctrl 0` or `View → Zoom`), persisted across restarts.

---

## Google Colab Notebooks (Free / Cloud GPU Support)

If you want to run high-accuracy open-weight LLMs for casting or literary translation without local GPU hardware, ready-to-use notebooks are included in [`colab/`](colab/):

- [`colab/A100_plamo3_translate.ipynb`](colab/A100_plamo3_translate.ipynb) — Auto-selects PLaMo-3 Translate GGUF based on VRAM (A100 / L4 / T4) via Ollama + Cloudflare Tunnel
- [`colab/T4_casting.ipynb`](colab/T4_casting.ipynb) — Character casting on T4 GPU (`qwen3:14b`)
- [`colab/L4_casting.ipynb`](colab/L4_casting.ipynb) — Character casting on L4 GPU (`gemma4:26b`)
- [`colab/A100_casting.ipynb`](colab/A100_casting.ipynb) — Character casting on A100 GPU (`gemma4:31b`)
- [`colab/G4_90gb_casting.ipynb`](colab/G4_90gb_casting.ipynb) — Character casting on 90GB GPU (`gemma4:31b-it-bf16`)

---

## Download

Pre-built binaries for **Windows**, **macOS**, and **Linux** are published on the [GitHub Releases](https://github.com/sukesan666/AozoraVoice/releases) page:

- **Windows**: `AozoraVoice Setup x.y.z.exe` (installer) or `AozoraVoice-x.y.z-Portable-win-x64.exe` (portable)
- **macOS**: `.dmg` / `.zip` (Apple Silicon `arm64` & Intel `x64`)
- **Linux**: `.AppImage` / `.deb` (`x64`)

> **macOS note**: Unsigned open-source builds may trigger Gatekeeper on first launch. Right-click the app and select **Open** to launch.

---

## Development & Building from Source

### Prerequisites
- **Node.js** 20 or later (22 recommended)
- **npm**

### Setup & Run
```bash
git clone https://github.com/sukesan666/AozoraVoice.git
cd AozoraVoice
npm install
npm run dev
```

### Tests & Type Check
```bash
npm run test
npm run typecheck
```

### Package Installers
```bash
npm run dist:win    # Windows (.exe installer + portable)
npm run dist:mac    # macOS (.dmg + .zip)
npm run dist:linux  # Linux (.AppImage + .deb)
```

Pushing a version tag (`git tag v1.0.0 && git push origin v1.0.0`) automatically triggers the GitHub Actions workflow ([`.github/workflows/release.yml`](.github/workflows/release.yml)) to build and publish all three platforms to GitHub Releases.

---

## Support Aozora Bunko

The vast collection of Japanese literary classics accessible through this app is made possible by the volunteers and maintainers of **Aozora Bunko**. If you enjoy AozoraVoice, please consider supporting them via the **Hon no Mirai Fund**:

- **Donate / Support**: [Hon no Mirai Fund (honnomirai.net)](https://honnomirai.net/)
- **Aozora Bunko Official Site**: [aozora.gr.jp](https://www.aozora.gr.jp/)
- **File Handling Guidelines**: [kijyunn.html](https://www.aozora.gr.jp/guide/kijyunn.html)

---

## Acknowledgements

AozoraVoice would not be possible without the incredible open-source projects, tools, and pioneering creators whose work powers or inspired this application. Heartfelt thanks to all of them:

- **Aozora Bunko Volunteers & Maintainers** — for digitizing, proofreading, and preserving Japanese literary heritage for everyone.
- **Bundled Core Libraries & Tools**:
  - [**Electron**](https://www.electronjs.org/), [**React**](https://react.dev/), [**Vite**](https://vite.dev/), [**Tailwind CSS**](https://tailwindcss.com/), and [**Lucide Icons**](https://lucide.dev/)
  - [**Sudachi (sudachi.rs)**](https://github.com/WorksApplications/sudachi.rs) & [**SudachiDict**](https://github.com/WorksApplications/SudachiDict) (Apache License 2.0; incorporates UniDic & NEologd lexical data) — high-accuracy Japanese morphological analysis
  - [**kuromoji.js**](https://github.com/takuyaa/kuromoji.js) (by [takuyaa](https://github.com/takuyaa)) & **IPADIC** — built-in fallback Japanese morphological analysis powering the Furigana and Romaji ruby features
  - [**FFmpeg**](https://ffmpeg.org/) & [**ffmpeg-static**](https://github.com/eugeneware/ffmpeg-static) — audio encoding, chaptered M4B/MP3 export, and loudness normalization
  - [**msedge-tts**](https://github.com/Migushthe2nd/MsEdgeTTS) — free built-in multilingual neural TTS
  - [**cheerio**](https://cheerio.js.org/), [**iconv-lite**](https://github.com/ashtuchkin/iconv-lite), and [**adm-zip**](https://github.com/cthackers/adm-zip) — Aozora XHTML, Shift_JIS, and ZIP parsing
  - **JMdict** (Electronic Dictionary Research and Development Group) — English glosses in the bundled learner dictionary, used under the EDRDG licence
  - **kanjium** — pitch-accent data in the bundled learner dictionary
  - **OpenJLPT** — JLPT level assignments, licensed under CC BY-SA 4.0
- **Supported TTS Engines & Open-Weight AI Ecosystems**:
  - Creators and communities behind **VOICEVOX / VOICEVOX Nemo**, **AivisSpeech / AivisHub**, **SHAREVOX**, **COEIROINK**, **Style-Bert-VITS2**, **Kokoro / Kokoro-FastAPI**, **Ollama**, **LM Studio**, **PLaMo-3**, **Qwen**, and **Gemma**.
- **Pioneering Inspiration**:
  - All creators of Japanese-learning ruby typography (such as [**Furifont**](https://github.com/antfu/furifont)), Aozora Bunko readers, and audiobook tools whose pioneering work inspired the design and learning features of AozoraVoice.

---

## License

This project is licensed under the [MIT License](LICENSE).
When publishing audio generated with third-party TTS voices, please follow the license and credit terms of each respective TTS engine and voice character.
