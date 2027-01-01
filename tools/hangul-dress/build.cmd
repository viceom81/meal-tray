@echo off
rem Builds with the C# compiler that ships with Windows. Nothing to install.
setlocal
cd /d "%~dp0"
set FW=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319
set CSC="%FW%\csc.exe" /nologo /codepage:65001 /optimize+ /lib:"%FW%\WPF"
set REF=/r:System.dll /r:System.Core.dll /r:Microsoft.CSharp.dll /r:System.Xaml.dll /r:WindowsBase.dll /r:PresentationCore.dll /r:PresentationFramework.dll /r:System.Windows.Forms.dll
set APP=/win32manifest:src\app.manifest /win32icon:src\app.ico %REF% /resource:src\Ui.xaml,Ui.xaml /resource:src\app.ico,app.ico src\Core.cs src\App.cs
if not exist out mkdir out
%CSC% /target:winexe /out:out\HangulDress.exe %APP% || exit /b 1
%CSC% /target:exe /out:out\SelfTest.exe %REF% src\Core.cs test\FakeHwp.cs test\SelfTest.cs || exit /b 1
%CSC% /target:exe /main:Shots /out:out\Shots.exe %APP% test\FakeHwp.cs test\Shots.cs || exit /b 1
