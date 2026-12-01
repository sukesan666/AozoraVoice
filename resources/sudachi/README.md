# Bundled Sudachi Resources

This directory holds the `sudachi` (`sudachi.exe` on Windows) CLI binary built from
[WorksApplications/sudachi.rs](https://github.com/WorksApplications/sudachi.rs),
along with `LICENSE-SUDACHI.txt` and `LEGAL-SUDACHIDICT.txt`.

- In CI (`.github/workflows/release.yml`), `sudachi-cli` is compiled automatically for
  Windows, macOS, and Linux and copied into this directory before `electron-builder` runs.
- `SudachiDict full` (`system_full.dic`) is downloaded on demand inside the app into
  Electron's `userData/sudachi/` directory (or can be placed manually here for offline dev).
