# Operations and rollout

1. Rotate the Nexfon SIP and panel credentials that were shared outside the secret manager.
2. Obtain written provider confirmation for SIP transport, port, codecs, caller ID, recording, and retention.
3. Deploy the gateway with `UnconfiguredPbxAdapter` and verify `/healthz` is `200` and `/readyz` is `503`.
4. Configure the approved PBX adapter on a separate voice host; do not expose ARI or SIP to the public browser.
5. Verify MongoDB backup, encryption key backup, callback HMAC secrets, and per-site permissions.
6. Add the Faratamas API key only if its Swagger-backed capabilities are needed; verify its provider readiness separately from PBX readiness.
7. Set a controlled internal test number in runtime-only configuration and run one supervised test call.
8. Confirm callback signature, final state, duration, signed recording URL, and retention deletion before enabling admins.

## Failure handling

- `PBX_UNAVAILABLE`, provider timeout, and DNS failures are `pending_reconciliation`; they never trigger an automatic second originate.
- `400`/`401`/invalid phone/recording policy failures are not retried automatically.
- A repeated idempotency key returns the existing call and never originates another call.
- A site must treat `healthz=200` without `readyz=200` as unavailable.
- A timeout after provider acceptance is `pending_reconciliation`; do not click-to-call again until the call is reconciled or terminal.
- A `429` response is returned with the provider's bounded `Retry-After` value when present; callers must wait for that value and must not originate a second call automatically.
- Provider capabilities are authoritative for the UI. Unsupported actions must remain disabled and return `PROVIDER_UNSUPPORTED` if called directly.
- Faratamas voice-message creation must use `multipart/form-data` fields `Name`, `Description`, and `File`; JSON is rejected at the gateway boundary.
