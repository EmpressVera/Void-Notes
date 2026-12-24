# Void Notes

A local Markdown editor for Windows x64. Write in a split view, preview equations and tables, follow links, and run Python snippets when you choose.

![Void Notes start screen](docs/start.png)

## License

Void Notes is distributed under the MIT + NO CLAUDE License (MITNC-1.0).

This license provides broad permissions for personal, educational, commercial, and community use, modification, and redistribution, subject to its terms and explicit exclusions concerning Anthropic, PBC and its affiliated entities.

Third-party components remain subject to their respective original licenses. The MITNC-1.0 restrictions do not supersede or modify independently granted third-party rights.

See [LICENSE](LICENSE) and [THIRD-PARTY-LICENSES.txt](THIRD-PARTY-LICENSES.txt) for complete licensing information.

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

## Security and Transparency

Void Notes is an independently developed Markdown editor. The source code is publicly available for inspection and local compilation.

### Windows Security

Void Notes is currently distributed without a paid code-signing certificate. Windows SmartScreen may display an unfamiliar application or unknown publisher warning when launching the executable.

Only download official releases from this repository. SHA-256 checksums are provided with releases to help verify file integrity.

### Python Execution

Void Notes supports the execution of Python code embedded in Markdown documents. Code execution requires explicit user confirmation and is never triggered automatically when opening a document.

Python scripts execute locally with your user account's permissions. Only execute code you trust.

### Privacy

Void Notes operates locally and requires no account or subscription. The application does not include advertising, analytics, or telemetry. Documents are not uploaded to external servers by the editor.
