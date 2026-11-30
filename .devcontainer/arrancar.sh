#!/usr/bin/env bash
# Cada vez que abres el Codespace: inicia el servidor de desarrollo si no está corriendo.
if ! (echo > /dev/tcp/localhost/3000) 2>/dev/null; then
  nohup npm run dev > /tmp/sagi-dev.log 2>&1 &
  echo "Iniciando SAGI en el puerto 3000 (registro: /tmp/sagi-dev.log)…"
fi
