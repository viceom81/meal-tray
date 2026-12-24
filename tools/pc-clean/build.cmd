@echo off
rem Builds the app with the C# compiler that ships with Windows. Nothing to install.
setlocal
cd /d "%~dp0"
set CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe
set REF=/r:System.dll /r:System.Core.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll
if not exist out mkdir out
"%CSC%" /nologo /codepage:65001 /optimize+ /target:winexe /win32manifest:src\app.manifest /out:out\PcClean.exe %REF% src\Core.cs src\MainForm.cs || exit /b 1
"%CSC%" /nologo /codepage:65001 /target:exe /out:out\SelfTest.exe %REF% src\Core.cs test\SelfTest.cs || exit /b 1
"%CSC%" /nologo /codepage:65001 /target:exe /main:Shots /win32manifest:src\app.manifest /out:out\Shots.exe %REF% src\Core.cs src\MainForm.cs test\Shots.cs || exit /b 1
