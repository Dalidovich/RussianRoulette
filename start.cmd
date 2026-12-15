@echo off
cd /d "%~dp0"
if not exist node_modules\three (
  call npm install --silent
)
node server.js
