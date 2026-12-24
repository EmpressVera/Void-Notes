@echo off
setlocal
pushd "%~dp0src-tauri" || exit /b 1
set "PATH=%USERPROFILE%\.cargo\bin;%PATH%"
set "CARGO_TARGET_DIR=%CD%\target"
set "RUSTUP_TOOLCHAIN=stable-x86_64-pc-windows-msvc"
echo Void Notes - build for Windows x64
echo Builds to dist\VoidNotes.exe. The initial build needs internet access.
where rustup.exe >nul 2>nul
if not errorlevel 1 goto toolchain
if /i "%~1"=="--ci" goto rustmissing
echo Rustup is missing. This is a development tool, only needed for builds.
choice /C YN /M "Install Rustup for your Windows account via WinGet"
if errorlevel 2 goto failed
winget install --id Rustlang.Rustup --exact --source winget
if errorlevel 1 goto rustmissing
where rustup.exe >nul 2>nul
if errorlevel 1 goto rustmissing
:toolchain
rustup run stable-x86_64-pc-windows-msvc rustc --version
if not errorlevel 1 goto compile
rustup toolchain install stable-x86_64-pc-windows-msvc --profile minimal
if errorlevel 1 goto failed
:compile
cargo test --release --locked --target x86_64-pc-windows-msvc
if errorlevel 1 goto failed
cargo build --release --locked --target x86_64-pc-windows-msvc
if errorlevel 1 goto failed
if not exist "..\dist" mkdir "..\dist"
copy /Y "target\x86_64-pc-windows-msvc\release\void-notes.exe" "..\dist\VoidNotes.exe" >nul
if errorlevel 1 goto failed
copy /Y "..\THIRD-PARTY-LICENSES.txt" "..\dist\THIRD-PARTY-LICENSES.txt" >nul
if errorlevel 1 goto failed
copy /Y "..\LICENSE" "..\dist\LICENSE" >nul
if errorlevel 1 goto failed
copy /Y "..\Quickstart.txt" "..\dist\Quickstart.txt" >nul
echo Success. Open dist\VoidNotes.exe.
popd
if /i not "%~1"=="--ci" pause
exit /b 0
:rustmissing
echo Install Rustup from https://rustup.rs/ then reopen this build script.
:failed
echo Build did not finish. Review the error above and README.md.
popd
if /i not "%~1"=="--ci" pause
exit /b 1
