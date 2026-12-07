# Voice gateway

`voice-gateway` is the server-side boundary for click-to-call from the `padira` and `saraye-hamid` admin panels. It does not expose SIP credentials to a browser. Sites authenticate with a per-site HMAC secret; agent destinations are encrypted at rest; calls are idempotent and can be reconciled without originating a second call.

## Current state

The HTTP boundary, Mongo persistence, HMAC verification, idempotency, redaction, provider-neutral call states, Faratamas originate/cancel/reconciliation adapter, Asterisk ARI originate/action adapter, callback boundary, and health/readiness endpoints are implemented and tested. The default runtime uses `UnconfiguredPbxAdapter`, so readiness intentionally remains `503` until an approved Asterisk/PJSIP/ARI adapter, recording store, and Nexfon transport are configured. A live call has not been verified.

Faratamas is limited to the capabilities documented by its public Swagger: outbound calls, cancel, history/live calls, recording lookup, extensions, extension stats, and voice messages. Voice-message creation is forwarded as the documented `multipart/form-data` upload and is never sent as guessed JSON. Hold, mute, transfer, DTMF, queues, IVR, inbound routing, and WebRTC are not inferred from that API. The current Asterisk adapter exposes only the ARI operations it actually implements; queue/IVR/WebRTC and recording-store integration remain disabled until their separate readiness checks are added.

Before enabling production calls, Nexfon must confirm SIP transport, TLS/WSS or UDP/TCP port, codecs, caller ID, recording policy, and whether a recording notice is required. Rotate any credentials previously shared in chat before placing them in a secret manager.

## Local verification

```bash
npm ci
npm test
npm run typecheck
npm run build
```

## Runtime requirements

- Node.js 22
- MongoDB with a dedicated database and backup policy
- Asterisk/FreeSWITCH voice host configured separately
- `VOICE_DATA_ENCRYPTION_KEY` as a 32-byte hex/base64 key
- `VOICE_SITES_JSON` with one secret and callback URL per storefront
- `ASTERISK_ARI_*` only in the private voice host secret store
- `FARATAMAS_API_KEY` only in the gateway secret store

Never place populated `.env` files in GitHub. `readyz` is the rollout gate; a process that only answers `healthz` is not ready to place calls.
