@ECHO OFF
REM ---------------------------------------------------------------------------
REM iwilllearn-api Maven bootstrap script (NOT the official Maven Wrapper).
REM
REM The official wrapper binary jar is not committed in this repo, so this
REM small script does the same job: it downloads the pinned Maven 3.9.9 zip
REM into %USERPROFILE%\.m2\wrapper\dists\ on first run and runs it. If the
REM download is impossible but a system `mvn` exists, it falls back to that
REM (with a warning, since the version may differ).
REM Requires curl.exe and tar.exe (both ship with Windows 10 1803+ / 11).
REM
REM To replace this with the official wrapper, run once:
REM   mvn wrapper:wrapper -Dmaven=3.9.9
REM ---------------------------------------------------------------------------
SETLOCAL

SET "MAVEN_VERSION=3.9.9"
SET "DIST_HOME=%USERPROFILE%\.m2\wrapper\dists\apache-maven-%MAVEN_VERSION%"
SET "MVN_CMD=%DIST_HOME%\apache-maven-%MAVEN_VERSION%\bin\mvn.cmd"
SET "ZIP_URL=https://archive.apache.org/dist/maven/maven-3/%MAVEN_VERSION%/binaries/apache-maven-%MAVEN_VERSION%-bin.zip"

IF EXIST "%MVN_CMD%" GOTO :run_pinned

ECHO mvnw: downloading Apache Maven %MAVEN_VERSION% ... 1>&2
IF NOT EXIST "%DIST_HOME%" MKDIR "%DIST_HOME%"
SET "TMP_ZIP=%TEMP%\apache-maven-%MAVEN_VERSION%-bin.zip"
curl.exe -fsSL "%ZIP_URL%" -o "%TMP_ZIP%"
IF EXIST "%TMP_ZIP%" tar.exe -xf "%TMP_ZIP%" -C "%DIST_HOME%"
IF EXIST "%TMP_ZIP%" DEL /Q "%TMP_ZIP%"

IF EXIST "%MVN_CMD%" GOTO :run_pinned

WHERE mvn >NUL 2>NUL
IF %ERRORLEVEL% EQU 0 (
  ECHO mvnw: WARNING could not download Maven %MAVEN_VERSION%; using system mvn. 1>&2
  CALL mvn %*
  EXIT /B %ERRORLEVEL%
)

ECHO mvnw: ERROR no Maven available. Install Maven %MAVEN_VERSION% or check network access to archive.apache.org. 1>&2
EXIT /B 1

:run_pinned
CALL "%MVN_CMD%" %*
EXIT /B %ERRORLEVEL%
