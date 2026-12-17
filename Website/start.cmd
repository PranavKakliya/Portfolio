@echo off
setlocal
pushd "%~dp0.."
set "RUNTIME="
for %%N in (node.exe) do set "RUNTIME=%%~$PATH:N"
if not defined RUNTIME if exist ".local\NodePath.txt" set /p RUNTIME=<".local\NodePath.txt"
if not defined RUNTIME goto missing
if not exist "%RUNTIME%" goto missing
"%RUNTIME%" -e "process.exit(Number(process.versions.node.split('.')[0])>=22?0:1)"
if errorlevel 1 goto missing
if /I "%~1"=="preview" goto preview
"%RUNTIME%" Website\editor.mjs %1
if errorlevel 1 goto failed
goto done
:preview
"%RUNTIME%" Website\build.mjs
if errorlevel 1 goto failed
start "" "%CD%\site\index.html"
goto done
:missing
echo Install Node.js 24 LTS from https://nodejs.org/ and reopen this shortcut.
:failed
pause
popd
exit /b 1
:done
popd
endlocal
