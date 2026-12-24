# Void Notes

A local Markdown editor for Windows x64. Write in a split view, preview equations and tables, follow links, and run Python snippets when you choose.

![Void Notes start screen](docs/start.png)

## Get started

1. In **Releases**, download **VoidNotes-Windows-x64.zip** when available. GitHub's automatic source archives contain code, not the compiled application.
2. Extract the ZIP to a writable folder. Run **VoidNotes.exe**.
3. Select **New file**, **Open file**, or **Browse folder**. Type in the folder filter and press Enter to open the first match.

The portable build uses the [WebView2 Evergreen Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) on Windows. It does not need Rust, Office, Node or a separate .NET installation. WebView2 uses a per-user profile on the machine. The editor keeps the folder listing in memory and does not maintain a recent-files list.

## Working with notes

| Action | Shortcut |
| --- | --- |
| New file | Ctrl+N |
| Open file | Ctrl+O |
| Browse folder | Ctrl+Shift+O |
| Home | Ctrl+H or the planet logo |
| Resume from Home | Esc |
| Save / Save as | Ctrl+S / Ctrl+Shift+S |
| Insert link | Ctrl+K |

Open edits a UTF-8 file in place. Dropping a Markdown or text file opens a copy. Browse folder lists .md, .markdown and .mdown files directly inside the selected folder. You can also pass a path to the executable. Only one document is active per window. Save before closing. A change detected on disk blocks a normal save so you can save a separate copy.

Live math uses MathML and a subset of LaTeX. Try `$x^2 + y^2 = r^2$` inline or `$$\frac{a}{b}$$` on a line of its own. Advanced environments and custom macros are unsupported. Repair math applies common fixes to escaped syntax. Check changes before saving. Raw HTML is escaped. External images are shown as text.

## Optional Python support

Fenced code marked python, python3 or py and unlabelled code blocks offer a Run as Python action. Expand Standard input for input lines. The runner starts a fresh process per execution. Results are temporary.

**Run only code you trust.** Scripts can read and change files and access the network with your account permissions. A temporary working directory, output limit and 20-second timeout do not sandbox code or its child processes. Opening a note never runs its code.

The runner checks VOIDNOTES_PYTHON for an absolute interpreter path, then python/python.exe beside the program, then common Windows Python installation paths for versions 3.11 through 3.15. Python is not included in the portable ZIP.

## Build locally

Install [Tauri's Windows prerequisites](https://v2.tauri.app/start/prerequisites/) including Visual Studio C++ build tools, the Windows SDK and WebView2. Double-click **Build-Windows.cmd**. It can offer to install Rustup with WinGet. The first build needs internet access to acquire dependencies. A successful build writes dist/VoidNotes.exe.

The Rust desktop host is in src-tauri. Static frontend files are in ui. No JavaScript build step is needed. The repository includes Cargo.lock and the Marked license.

### Testing

Run `cargo test --release --locked` inside src-tauri. Configure VOIDNOTES_PYTHON and add `-- --include-ignored` for the Python integration test. The optional UI test uses Node.js with Playwright, installed Chrome and a trusted Python runtime. Run `node tests/editor.cjs` from the repository root. It simulates native dialogs and exercises the real Python helper.

### Publishing a Windows release

The included Windows workflow runs manually or on a version tag matching v*. It produces a portable package with a SHA-256 checksum and separately attempts an NSIS installer using the Tauri CLI. The installer can fetch WebView2 if missing. Download the workflow artifacts, test them, and attach the inner ZIP and setup EXE to a GitHub release. The workflow does not publish or sign releases.
