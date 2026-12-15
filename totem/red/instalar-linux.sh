#!/usr/bin/env bash
# Instala el programa central de Elvis en esta PC Linux: arranca solo al prender la PC.
#   bash instalar-linux.sh            (instala y arranca)
#   bash instalar-linux.sh --kiosco   (además abre el tótem en Chrome a pantalla completa al iniciar sesión)
set -e
AQUI="$(cd "$(dirname "$0")" && pwd)"
if ! command -v node >/dev/null; then echo "Falta Node.js 22 o más nuevo: https://nodejs.org (o: sudo apt install nodejs)"; exit 1; fi
V=$(node -p 'process.versions.node.split(".")[0]')
if [ "$V" -lt 22 ]; then echo "Este Node.js es el $V; hace falta el 22 o más nuevo (sin eso no se conecta por internet, pero en el local funciona)."; fi
DEST="$HOME/.local/share/elvis-central"
mkdir -p "$DEST" "$HOME/.config/systemd/user"
cp -r "$AQUI/elvis-central.mjs" "$AQUI/publico" "$DEST/"
cat > "$HOME/.config/systemd/user/elvis-central.service" <<UNIT
[Unit]
Description=Elvis Automotores - programa central del tótem
After=network-online.target

[Service]
ExecStart=$(command -v node) $DEST/elvis-central.mjs
Restart=always
RestartSec=3

[Install]
WantedBy=default.target
UNIT
systemctl --user daemon-reload
systemctl --user enable --now elvis-central.service
loginctl enable-linger "$USER" 2>/dev/null || true
if [ "$1" = "--kiosco" ]; then
  CH=$(command -v google-chrome || command -v chromium || command -v chromium-browser || true)
  if [ -n "$CH" ]; then
    mkdir -p "$HOME/.config/autostart"
    cat > "$HOME/.config/autostart/elvis-totem.desktop" <<DESK
[Desktop Entry]
Type=Application
Name=Tótem Elvis
Exec=$CH --kiosk --noerrdialogs --disable-session-crashed-bubble --check-for-update-interval=31536000 http://localhost:8787
DESK
    echo "El tótem se abre solo en Chrome al iniciar sesión."
  else echo "No encontré Chrome: abrí http://localhost:8787 a mano."; fi
fi
sleep 1
echo "Listo. El programa central ya está andando y arranca solo con la PC."
echo "En esta PC: http://localhost:8787"
for ip in $(hostname -I 2>/dev/null); do case "$ip" in *:*) ;; *) echo "Desde otros equipos del local: http://$ip:8787";; esac; done
echo "Para ver qué hace: journalctl --user -u elvis-central -f"
