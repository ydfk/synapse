@echo off
setlocal
set ROOT=%~dp0..

call "%~dp0check-cgo.bat" || exit /b 1

pushd "%ROOT%"
go test ./...
if errorlevel 1 goto :fail
go vet ./...
set EXIT=%errorlevel%
popd

exit /b %EXIT%

:fail
set EXIT=%errorlevel%
popd
exit /b %EXIT%
