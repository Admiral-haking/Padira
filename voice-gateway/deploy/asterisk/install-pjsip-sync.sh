#!/usr/bin/env bash
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "Run as root." >&2
  exit 1
fi

GATEWAY_USER="${1:-javad}"
GATEWAY_ROOT="${2:-/home/${GATEWAY_USER}/ecommerce}"
NODE_BIN="${VOICE_GATEWAY_NODE_BIN:-$(command -v node || true)}"
if [ -z "$NODE_BIN" ] || [ ! -x "$NODE_BIN" ]; then
  echo "A usable node binary is required; set VOICE_GATEWAY_NODE_BIN." >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
install -o root -g root -m 0750 \
  <(sed -e "s|__NODE_BIN__|$NODE_BIN|g" -e "s|__GATEWAY_ROOT__|$GATEWAY_ROOT|g" "$SCRIPT_DIR/voice-gateway-asterisk-sync") \
  /usr/local/sbin/voice-gateway-asterisk-sync

cat > /etc/sudoers.d/voice-gateway-asterisk-sync <<EOF
${GATEWAY_USER} ALL=(root) NOPASSWD: /usr/local/sbin/voice-gateway-asterisk-sync
EOF
chmod 0440 /etc/sudoers.d/voice-gateway-asterisk-sync
visudo -cf /etc/sudoers.d/voice-gateway-asterisk-sync

echo "Installed PJSIP sync wrapper for ${GATEWAY_USER}."
echo "Set ASTERISK_PJSIP_SYNC_COMMAND=/usr/bin/sudo"
echo "Set ASTERISK_PJSIP_SYNC_COMMAND_ARGS=-n /usr/local/sbin/voice-gateway-asterisk-sync"
echo "in the private voice-gateway environment, then restart the gateway."
