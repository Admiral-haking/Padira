# Voice gateway safety rules

- This service is a separate trust boundary between the two storefronts and the PBX.
- Never log or persist a raw customer number, SIP password, API key, recording URL, or callback body.
- Store agent destinations only in encrypted form using `VOICE_DATA_ENCRYPTION_KEY`.
- Do not enable a live PBX adapter until Nexfon confirms SIP transport, port, codecs, recording policy, and lawful recording notice.
- Keep `/healthz` and `/readyz` separate. Readiness must remain non-200 while MongoDB, the PBX, or recording storage is unavailable.
- Use idempotency keys for every originate request. Reconciliation is explicit and must not auto-originate a second call.
- Do not run a live call from tests or CI. A controlled test number must be supplied only through runtime secrets.
