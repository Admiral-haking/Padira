# Arvan custom pages

Generated standalone HTML files for ArvanCloud CDN custom pages.

Run this after changing `scripts/generate-arvan-custom-pages.mjs`:

```bash
node scripts/generate-arvan-custom-pages.mjs
```

| Internal id | File | Purpose |
| --- | --- | --- |
| under_construction | under-construction.html | صفحه در حال به روزرسانی |
| error_500 | origin-error.html | خطا در زمان اتصال به سرور اصلی |
| secure_link_expired | secure-link-expired.html | انقضای لینک امن |
| secure_link_invalid | secure-link-invalid.html | نادرست بودن لینک امن |
| ddos_captcha | ddos-captcha.html | چالش Captcha برای DDoS Protection |
| ddos_js | ddos-js.html | چالش JavaScript برای DDoS Protection |
| firewall_error | firewall-error.html | خطاهای Firewall |
| waf_protection | waf-protection.html | خطاهای WAF |
| rate_limit_exceeded | rate-limit-exceeded.html | خطاهای RateLimit |
| access_denied | access-denied.html | خطای محدودیت دسترسی |
| sni_host_mismatch | sni-host-mismatch.html | خطای تطابق نداشتن دامنه SNI و Host |
| domain_not_allowed | domain-not-allowed.html | خطای درخواست مبتنی بر دامنه غیرمجاز |

Notes:
- Match each file to the Arvan panel by the Persian purpose/title; internal ids are naming helpers for this repository.
- The DDoS challenge pages keep the Arvan dynamic placeholder `#CHALLENGE#`.
- Other pages include `#IP#`, `#SID#`, `#DOMAIN#`, `#ERRCODE#`, `#TIME#`, and `#REQUEST_ID#`.
- The HTML uses a black/red neon theme with inline SVG illustrations, animated stickers, scanlines, and glitch effects.
