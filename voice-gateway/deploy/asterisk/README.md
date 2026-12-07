# Asterisk/PJSIP deployment boundary

This directory deliberately contains no live SIP account, password, or provider-specific dialplan. The production adapter is enabled only after Nexfon confirms:

- SIP domain and transport (TLS, TCP, or UDP)
- signaling and media ports
- codecs and DTMF mode
- caller ID and outbound number policy
- attended click-to-call flow (agent first, customer second)
- recording announcement, storage encryption, and 30-day deletion

The gateway calls Asterisk through a private ARI network. Do not expose ARI, AMI, PJSIP, or SIP credentials to either storefront or the browser. Install the root-owned sync helper once, then set these non-secret runtime values:

```text
ASTERISK_PJSIP_SYNC_COMMAND=/usr/bin/sudo
ASTERISK_PJSIP_SYNC_COMMAND_ARGS=-n /usr/local/sbin/voice-gateway-asterisk-sync
```

The helper receives validated configuration on stdin, writes the managed PJSIP include with mode `0640`, reloads PJSIP, and never logs the SIP password. Store the rotated SIP password only through the authenticated site configuration screen; it is encrypted in MongoDB and is never returned to the browser.

After the gateway is rebuilt/restarted, verify `/readyz` and `/v1/readiness`. Readiness is green only when MongoDB, ARI, the configured PJSIP endpoint, and recording are available. Use `directOutbound` only for a confirmed one-leg trunk; an agent-first flow still requires a provisioned agent destination. Do not run a production call until the endpoint is online and a supervised canary has a provider ID, callback, and verified recording.
