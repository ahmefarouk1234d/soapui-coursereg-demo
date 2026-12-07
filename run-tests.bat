@echo off
REM Runs the whole SoapUI project from the command line and builds an HTML report.
REM Needs: SoapUI 5.7 or newer installed, the SUT running (cd sut ^&^& npm start).
REM If SoapUI is installed somewhere else, set SOAPUI_HOME first, e.g.
REM   set SOAPUI_HOME=D:\Tools\SoapUI-5.10.1
setlocal
cd /d "%~dp0"

if "%SOAPUI_HOME%"=="" set "SOAPUI_HOME=C:\Program Files\SmartBear\SoapUI-5.10.1"
set "RUNNER=%SOAPUI_HOME%\bin\testrunner.bat"
if not exist "%RUNNER%" (
  echo testrunner.bat not found at "%RUNNER%" - set SOAPUI_HOME to your SoapUI folder.
  exit /b 2
)

if exist reports rmdir /s /q reports
mkdir reports
REM  -r print a summary   -j write JUnit XML   -f output folder
call "%RUNNER%" -r -j -f "%CD%\reports" %* "%CD%\soapui\CourseReg-soapui-project.xml"
set STATUS=%ERRORLEVEL%

node scripts\junit-report.js reports
exit /b %STATUS%
