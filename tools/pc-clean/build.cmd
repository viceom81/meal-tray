@echo off
rem Builds everything with the C# compiler that ships with Windows. Nothing to install.
rem   PcClean.exe      full version (gathers into one folder; never deletes)       /define:REAL
rem   PcCleanLook.exe  look-only version (scan + practice mode)
setlocal
cd /d "%~dp0"
set FW=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319
set CSC="%FW%\csc.exe" /nologo /codepage:65001 /optimize+ /lib:"%FW%\WPF"
set REF=/r:System.dll /r:System.Core.dll /r:System.Xaml.dll /r:WindowsBase.dll /r:PresentationCore.dll /r:PresentationFramework.dll /r:System.Windows.Forms.dll /r:System.Drawing.dll
set RES=/resource:src\Ui.xaml,Ui.xaml /resource:src\app.ico,app.ico
set APP=/win32manifest:src\app.manifest /win32icon:src\app.ico %REF% %RES% src\Core.cs src\App.cs
if not exist out mkdir out
%CSC% /define:REAL /target:winexe /out:out\PcClean.exe %APP% || exit /b 1
%CSC% /target:winexe /out:out\PcCleanLook.exe %APP% || exit /b 1
%CSC% /target:exe /out:out\SelfTest.exe %REF% src\Core.cs test\SelfTest.cs || exit /b 1
%CSC% /define:REAL /target:exe /out:out\RealRun.exe %REF% src\Core.cs test\RealRun.cs || exit /b 1
%CSC% /target:exe /main:Shots /out:out\Shots.exe %APP% test\Shots.cs || exit /b 1
%CSC% /define:REAL /target:exe /main:Shots /out:out\ShotsReal.exe %APP% test\Shots.cs || exit /b 1
