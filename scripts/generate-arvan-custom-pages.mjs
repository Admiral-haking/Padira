import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'public', 'arvan-custom-pages');

const icons = {
  package: `
    <svg viewBox="0 0 240 240" aria-hidden="true">
      <path class="svg-soft" d="M40 86 120 42l80 44v88l-80 44-80-44V86Z" />
      <path class="svg-line" d="m40 86 80 44 80-44M120 130v88M77 66l82 45" />
      <path class="svg-fill" d="M94 56 174 99l-26 15-82-44 28-14Z" />
    </svg>`,
  cloud: `
    <svg viewBox="0 0 240 240" aria-hidden="true">
      <path class="svg-soft" d="M74 172h92c26 0 46-18 46-43 0-23-17-40-39-42-10-27-35-45-65-45-36 0-66 27-69 62-19 7-32 23-32 42 0 16 13 26 67 26Z" />
      <path class="svg-line" d="M70 172h99c24 0 43-18 43-43 0-23-17-40-39-42-10-27-35-45-65-45-36 0-66 27-69 62-19 7-32 23-32 42 0 17 14 26 63 26Z" />
      <path class="svg-line" d="m88 121 25 25 44-55" />
    </svg>`,
  lockTime: `
    <svg viewBox="0 0 240 240" aria-hidden="true">
      <path class="svg-soft" d="M58 105h124v88H58z" />
      <path class="svg-line" d="M58 105h124v88H58zM82 105V80c0-27 17-46 38-46s38 19 38 46v25" />
      <circle class="svg-fill" cx="120" cy="148" r="12" />
      <path class="svg-line" d="M180 50v32l-20 18M154 50h52M154 100h52" />
    </svg>`,
  lockBroken: `
    <svg viewBox="0 0 240 240" aria-hidden="true">
      <path class="svg-soft" d="M54 107h128v90H54z" />
      <path class="svg-line" d="M54 107h128v90H54zM83 107V80c0-27 18-46 40-46 19 0 35 13 39 35M116 107l24-32-18-9 24-32" />
      <path class="svg-line" d="m89 145 62 28M151 145l-62 28" />
    </svg>`,
  robot: `
    <svg viewBox="0 0 240 240" aria-hidden="true">
      <path class="svg-soft" d="M62 82h116c16 0 28 13 28 28v55c0 16-12 28-28 28H62c-16 0-28-12-28-28v-55c0-15 12-28 28-28Z" />
      <path class="svg-line" d="M62 82h116c16 0 28 13 28 28v55c0 16-12 28-28 28H62c-16 0-28-12-28-28v-55c0-15 12-28 28-28ZM120 82V47M91 47h58" />
      <circle class="svg-fill" cx="84" cy="132" r="12" />
      <circle class="svg-fill" cx="156" cy="132" r="12" />
      <path class="svg-line" d="M92 164c17 14 39 14 56 0" />
    </svg>`,
  browser: `
    <svg viewBox="0 0 240 240" aria-hidden="true">
      <path class="svg-soft" d="M36 55h168v130c0 13-11 24-24 24H60c-13 0-24-11-24-24V55Z" />
      <path class="svg-line" d="M36 55h168v130c0 13-11 24-24 24H60c-13 0-24-11-24-24V55ZM36 91h168" />
      <path class="svg-line" d="m80 151 27 27 55-70" />
      <circle class="svg-fill" cx="63" cy="73" r="6" />
      <circle class="svg-fill" cx="84" cy="73" r="6" />
      <circle class="svg-fill" cx="105" cy="73" r="6" />
    </svg>`,
  shield: `
    <svg viewBox="0 0 240 240" aria-hidden="true">
      <path class="svg-soft" d="M120 28 194 58v58c0 47-30 86-74 100-44-14-74-53-74-100V58l74-30Z" />
      <path class="svg-line" d="M120 28 194 58v58c0 47-30 86-74 100-44-14-74-53-74-100V58l74-30Z" />
      <path class="svg-line" d="M84 125h72M120 89v72" />
    </svg>`,
  waf: `
    <svg viewBox="0 0 240 240" aria-hidden="true">
      <path class="svg-soft" d="M38 58h164v124H38z" />
      <path class="svg-line" d="M38 58h164v124H38zM38 99h164M38 140h164M79 58v124M120 58v124M161 58v124" />
      <path class="svg-line" d="M92 138c9 20 25 32 48 36 28-8 47-32 52-71" />
    </svg>`,
  speed: `
    <svg viewBox="0 0 240 240" aria-hidden="true">
      <path class="svg-soft" d="M36 164a84 84 0 1 1 168 0c0 14-5 26-14 35H50c-9-9-14-21-14-35Z" />
      <path class="svg-line" d="M36 164a84 84 0 1 1 168 0c0 14-5 26-14 35H50c-9-9-14-21-14-35Z" />
      <path class="svg-line" d="M120 164 168 96M69 164h18M153 164h18M77 111l14 14M120 84v22" />
      <circle class="svg-fill" cx="120" cy="164" r="12" />
    </svg>`,
  stop: `
    <svg viewBox="0 0 240 240" aria-hidden="true">
      <path class="svg-soft" d="m82 32 76 0 50 50v76l-50 50H82l-50-50V82l50-50Z" />
      <path class="svg-line" d="m82 32 76 0 50 50v76l-50 50H82l-50-50V82l50-50Z" />
      <path class="svg-line" d="M82 120h76" />
    </svg>`,
  certificate: `
    <svg viewBox="0 0 240 240" aria-hidden="true">
      <path class="svg-soft" d="M60 35h92l28 28v142H60z" />
      <path class="svg-line" d="M60 35h92l28 28v142H60zM152 35v31h28M82 91h76M82 121h76M82 151h42" />
      <path class="svg-line" d="m140 158 18 18 34-45" />
    </svg>`,
  globe: `
    <svg viewBox="0 0 240 240" aria-hidden="true">
      <circle class="svg-soft" cx="120" cy="120" r="88" />
      <circle class="svg-line" cx="120" cy="120" r="88" />
      <path class="svg-line" d="M32 120h176M120 32c24 22 36 51 36 88s-12 66-36 88M120 32c-24 22-36 51-36 88s12 66 36 88M60 67c34 16 86 16 120 0M60 173c34-16 86-16 120 0" />
      <path class="svg-line" d="m72 72 96 96" />
    </svg>`,
};

const pages = [
  {
    file: 'under-construction.html',
    arvanPage: 'under_construction',
    title: 'ویترین در حال به روزرسانی است',
    eyebrow: 'صفحه در حال به روزرسانی',
    code: 'UPDATE',
    headline: 'چند دقیقه تا برگشت ویترین',
    lead: 'تیم فنی در حال مرتب کردن قفسه ها، سریع تر کردن مسیر خرید و برق انداختن ویترین فروشگاه است.',
    note: 'سفارش های ثبت شده محفوظ هستند و پس از پایان به روزرسانی دوباره در دسترس خواهند بود.',
    icon: icons.package,
    palette: ['#050505', '#ff1744', '#ff6a00', '#fff1f2'],
    stickers: ['چیدمان تازه', 'پرداخت امن', 'ارسال سریع'],
    chips: ['به روزرسانی فعال', 'داده ها امن هستند', 'بازگشت خودکار'],
  },
  {
    file: 'origin-error.html',
    arvanPage: 'error_500',
    title: 'ارتباط با سرور اصلی برقرار نشد',
    eyebrow: 'خطا در زمان اتصال به سرور اصلی',
    code: '5XX',
    headline: 'راه ارتباط با انبار مرکزی شلوغ شده',
    lead: 'درخواست شما به CDN رسیده اما سرور اصلی فروشگاه فعلا پاسخ کامل نمی دهد. کمی بعد دوباره تلاش کنید.',
    note: 'اگر در مرحله پرداخت بودید، قبل از ثبت سفارش دوباره وضعیت سبد خرید را بررسی کنید.',
    icon: icons.cloud,
    palette: ['#050505', '#ff003d', '#ff6a00', '#fff1f2'],
    stickers: ['مسیر پشتیبان', 'مانیتورینگ', 'تلاش دوباره'],
    chips: ['خطای 500/502/503/504', 'درخواست ثبت شد', 'نیاز به تلاش مجدد'],
  },
  {
    file: 'secure-link-expired.html',
    arvanPage: 'secure_link_expired',
    title: 'لینک امن منقضی شده است',
    eyebrow: 'انقضای لینک امن',
    code: '403',
    headline: 'زمان اعتبار این لینک تمام شد',
    lead: 'برای حفاظت از محتوا، لینک های امن فقط مدت محدودی فعال می مانند. لطفا لینک تازه دریافت کنید.',
    note: 'اگر لینک را از پیامک یا پنل کاربری دریافت کرده اید، دوباره از همان مسیر وارد شوید.',
    icon: icons.lockTime,
    palette: ['#050505', '#ff1744', '#ff2f6d', '#fff1f2'],
    stickers: ['زمان بندی', 'کلید تازه', 'حریم امن'],
    chips: ['Secure Link', 'زمان منقضی شده', 'دریافت لینک جدید'],
  },
  {
    file: 'secure-link-invalid.html',
    arvanPage: 'secure_link_invalid',
    title: 'لینک امن معتبر نیست',
    eyebrow: 'نادرست بودن لینک امن',
    code: '403',
    headline: 'این کلید به قفل نمی خورد',
    lead: 'آدرس وارد شده معتبر نیست یا امضای لینک با درخواست شما هماهنگ نیست. از لینک اصلی و کامل استفاده کنید.',
    note: 'کپی ناقص لینک، تغییر پارامترها یا استفاده از لینک شخص دیگری می تواند این خطا را ایجاد کند.',
    icon: icons.lockBroken,
    palette: ['#050505', '#ff003d', '#ff6a00', '#fff1f2'],
    stickers: ['امضای نامعتبر', 'قفل شکسته', 'مسیر امن'],
    chips: ['Secure Link', 'امضا نامعتبر', 'بررسی آدرس'],
  },
  {
    file: 'ddos-captcha.html',
    arvanPage: 'ddos_captcha',
    title: 'تایید کپچا برای ادامه',
    eyebrow: 'چالش Captcha برای DDoS Protection',
    code: 'DDoS',
    headline: 'یک تایید کوچک، ادامه خرید امن',
    lead: 'برای جدا کردن کاربران واقعی از ترافیک مشکوک، لطفا چالش زیر را کامل کنید و سپس وارد فروشگاه شوید.',
    note: 'این بررسی کوتاه است و فقط برای حفاظت از تجربه خرید شما انجام می شود.',
    icon: icons.robot,
    palette: ['#050505', '#ff1744', '#ff6a00', '#fff1f2'],
    stickers: ['ربات سنج', 'عبور امن', 'فروشگاه آماده'],
    chips: ['Captcha فعال', 'محافظت DDoS', 'کاربر واقعی'],
    challenge: 'captcha',
  },
  {
    file: 'ddos-js.html',
    arvanPage: 'ddos_js',
    title: 'بررسی مرورگر در حال انجام است',
    eyebrow: 'چالش JavaScript برای DDoS Protection',
    code: 'JS',
    headline: 'مرورگر شما را سریع بررسی می کنیم',
    lead: 'برای محافظت در برابر ترافیک غیرعادی، چند لحظه صبر کنید تا بررسی خودکار مرورگر کامل شود.',
    note: 'اگر این صفحه طولانی ماند، جاوااسکریپت مرورگر را فعال کنید و دوباره تلاش کنید.',
    icon: icons.browser,
    palette: ['#050505', '#ff003d', '#ff8a00', '#fff1f2'],
    stickers: ['اسکن مرورگر', 'عبور خودکار', 'چند ثانیه'],
    chips: ['JavaScript Challenge', 'بدون کپچا', 'انتقال خودکار'],
    challenge: 'js',
  },
  {
    file: 'firewall-error.html',
    arvanPage: 'firewall_error',
    title: 'درخواست توسط فایروال متوقف شد',
    eyebrow: 'خطاهای Firewall',
    code: '403',
    headline: 'نگهبان ورودی این درخواست را نگه داشت',
    lead: 'قانون امنیتی فعال شده و اجازه عبور این درخواست را نداده است. اگر فکر می کنید اشتباه است، با پشتیبانی تماس بگیرید.',
    note: 'آدرس IP، شناسه درخواست و زمان خطا در پایین صفحه برای پیگیری ثبت شده است.',
    icon: icons.shield,
    palette: ['#050505', '#ff1744', '#ff6a00', '#fff1f2'],
    stickers: ['دیوار آتش', 'گزارش امنیتی', 'ورود کنترل شده'],
    chips: ['Firewall', 'درخواست مسدود شد', 'قابل پیگیری'],
  },
  {
    file: 'waf-protection.html',
    arvanPage: 'waf_protection',
    title: 'درخواست مشکوک شناسایی شد',
    eyebrow: 'خطاهای WAF',
    code: 'WAF',
    headline: 'فیلتر وب یک رفتار غیرعادی دید',
    lead: 'سامانه WAF برای محافظت از فروشگاه درخواست را بررسی و متوقف کرده است. مسیر یا فرم را بدون تغییر غیرمعمول دوباره امتحان کنید.',
    note: 'اگر کاربر واقعی هستید و خطا تکرار می شود، شناسه درخواست را برای پشتیبانی ارسال کنید.',
    icon: icons.waf,
    palette: ['#050505', '#ff003d', '#ff2f6d', '#fff1f2'],
    stickers: ['لایه هفت', 'فیلتر هوشمند', 'نشانه مشکوک'],
    chips: ['WAF', 'بررسی امنیتی', 'شناسه درخواست'],
  },
  {
    file: 'rate-limit-exceeded.html',
    arvanPage: 'rate_limit_exceeded',
    title: 'تعداد درخواست ها زیاد است',
    eyebrow: 'خطاهای RateLimit',
    code: '429',
    headline: 'کمی آهسته تر حرکت کنیم',
    lead: 'در مدت کوتاه درخواست های زیادی ارسال شده است. برای حفظ کیفیت سرویس، چند لحظه صبر کنید و دوباره تلاش کنید.',
    note: 'رفرش پشت سر هم، ربات ها یا افزونه های مرورگر می توانند باعث این محدودیت شوند.',
    icon: icons.speed,
    palette: ['#050505', '#ff1744', '#ff8a00', '#fff1f2'],
    stickers: ['ترافیک زیاد', 'صف آرام', 'تلاش بعدی'],
    chips: ['Rate Limit', 'کد 429', 'صبر کوتاه'],
  },
  {
    file: 'access-denied.html',
    arvanPage: 'access_denied',
    title: 'دسترسی محدود شده است',
    eyebrow: 'خطای محدودیت دسترسی',
    code: '403',
    headline: 'این مسیر برای شما باز نیست',
    lead: 'دسترسی به این بخش بر اساس سیاست های امنیتی، موقعیت، شبکه یا سطح دسترسی فعلی محدود شده است.',
    note: 'اگر باید به این بخش دسترسی داشته باشید، اطلاعات پایین صفحه را برای پیگیری نگه دارید.',
    icon: icons.stop,
    palette: ['#050505', '#ff003d', '#ff6a00', '#fff1f2'],
    stickers: ['ایست کنترل', 'سطح دسترسی', 'پیگیری امن'],
    chips: ['Access Control', 'محدودیت فعال', 'کد 403'],
  },
  {
    file: 'sni-host-mismatch.html',
    arvanPage: 'sni_host_mismatch',
    title: 'دامنه SNI و Host هماهنگ نیست',
    eyebrow: 'خطای تطابق نداشتن دامنه SNI و Host',
    code: '403',
    headline: 'نشانی روی گواهی با مقصد یکی نیست',
    lead: 'برای جلوگیری از سوءاستفاده از CDN، درخواست هایی که دامنه SNI و Host یکسانی ندارند متوقف می شوند.',
    note: 'اگر مدیر فنی هستید، تنظیمات DNS، گواهی و Host Header را با دامنه فعال روی CDN تطبیق دهید.',
    icon: icons.certificate,
    palette: ['#050505', '#ff1744', '#ff2f6d', '#fff1f2'],
    stickers: ['گواهی', 'Host Header', 'SNI'],
    chips: ['SNI mismatch', 'Host mismatch', 'امنیت CDN'],
  },
  {
    file: 'domain-not-allowed.html',
    arvanPage: 'domain_not_allowed',
    title: 'دامنه درخواستی مجاز نیست',
    eyebrow: 'خطای درخواست مبتنی بر دامنه غیرمجاز',
    code: '412',
    headline: 'این دامنه برای این مسیر فعال نشده',
    lead: 'درخواست به دامنه ای اشاره می کند که روی CDN برای این سرویس مجاز یا فعال نیست.',
    note: 'اگر مدیر سایت هستید، رکورد DNS و دامنه های فعال روی پنل CDN را بررسی کنید.',
    icon: icons.globe,
    palette: ['#050505', '#ff003d', '#ff8a00', '#fff1f2'],
    stickers: ['دامنه', 'DNS', 'پیش شرط'],
    chips: ['Domain check', 'کد 412', 'تنظیم CDN'],
  },
];

const escapeHtml = (value) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const stickerSvg = `
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <path d="M9 4h14l6 6v12l-6 6H9l-6-6V10l6-6Z" />
    <path d="m18 7-9 11h7l-2 7 9-11h-7l2-7Z" />
  </svg>`;

function renderChallenge(page) {
  if (page.challenge === 'captcha') {
    return `
      <section class="challenge-card" aria-label="چالش کپچا">
        <span class="challenge-label">چالش امنیتی</span>
        <div class="challenge-slot">#CHALLENGE#</div>
      </section>`;
  }

  if (page.challenge === 'js') {
    return `
      <section class="js-check" aria-label="بررسی خودکار مرورگر">
        <div class="loader" aria-hidden="true"><span></span><span></span><span></span></div>
        <p>در حال انجام بررسی خودکار...</p>
      </section>
      <div class="challenge-slot challenge-slot-hidden">#CHALLENGE#</div>`;
  }

  return '';
}

function renderPage(page) {
  const [bg, accent, accent2, paper] = page.palette;
  const stickers = page.stickers
    .map(
      (item, index) => `
        <div class="sticker sticker-${index + 1}">
          ${stickerSvg}
          <span>${escapeHtml(item)}</span>
        </div>`,
    )
    .join('');
  const chips = page.chips.map((item) => `<span class="chip">${escapeHtml(item)}</span>`).join('');
  const challenge = renderChallenge(page);
  const htmlClass = page.challenge ? ` class="challenge-${page.challenge}"` : '';

  return `<!doctype html>
<html lang="fa" dir="rtl"${htmlClass}>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex,nofollow" />
    <meta name="theme-color" content="${bg}" />
    <title>${escapeHtml(page.title)} | پادیرا</title>
    <style>
      @font-face {
        font-family: Peyda;
        src: url("/fonts/Peyda-Regular.woff2") format("woff2");
        font-display: swap;
        font-weight: 400;
      }

      @font-face {
        font-family: Peyda;
        src: url("/fonts/Peyda-Bold.woff2") format("woff2");
        font-display: swap;
        font-weight: 800;
      }

      :root {
        --bg: ${bg};
        --accent: ${accent};
        --accent-2: ${accent2};
        --paper: ${paper};
        --text: #f8fafc;
        --muted: rgba(255, 228, 232, 0.75);
        --line: rgba(255, 23, 68, 0.35);
        --line-hot: rgba(255, 106, 0, 0.42);
        --glass: rgba(24, 6, 10, 0.72);
        --shadow: rgba(0, 0, 0, 0.82);
        --glow: rgba(255, 23, 68, 0.5);
        --glow-2: rgba(255, 106, 0, 0.34);
      }

      * {
        box-sizing: border-box;
      }

      html {
        min-height: 100%;
        background: var(--bg);
      }

      body {
        min-height: 100vh;
        margin: 0;
        color: var(--text);
        font-family: Peyda, Vazirmatn, "Segoe UI", Tahoma, sans-serif;
        background:
          radial-gradient(circle at 13% 17%, rgba(255, 23, 68, 0.3), transparent 28rem),
          radial-gradient(circle at 88% 10%, rgba(255, 106, 0, 0.2), transparent 26rem),
          radial-gradient(circle at 44% 96%, rgba(255, 0, 61, 0.2), transparent 28rem),
          linear-gradient(145deg, #050505 0%, #140307 48%, #050505 100%);
        overflow-x: hidden;
      }

      body::before,
      body::after {
        position: fixed;
        inset: 0;
        z-index: 0;
        pointer-events: none;
        content: "";
      }

      body::before {
        opacity: 0.24;
        background-image:
          linear-gradient(rgba(255, 23, 68, 0.14) 1px, transparent 1px),
          linear-gradient(90deg, rgba(255, 23, 68, 0.14) 1px, transparent 1px);
        background-size: 42px 42px;
        mask-image: radial-gradient(circle at center, #000 0%, transparent 72%);
        animation: grid-drift 18s linear infinite;
      }

      body::after {
        opacity: 0.22;
        background:
          linear-gradient(115deg, transparent 0 44%, rgba(255, 23, 68, 0.46) 50%, transparent 56% 100%);
        transform: translateX(-80%);
        animation: light-sweep 7s ease-in-out infinite;
      }

      a {
        color: inherit;
      }

      .page {
        position: relative;
        z-index: 1;
        display: grid;
        min-height: 100vh;
        place-items: center;
        padding: 28px;
      }

      .page::before {
        position: fixed;
        inset: 0;
        z-index: -1;
        pointer-events: none;
        background:
          repeating-linear-gradient(
            0deg,
            rgba(255, 255, 255, 0.045) 0,
            rgba(255, 255, 255, 0.045) 1px,
            transparent 1px,
            transparent 5px
          );
        content: "";
        mix-blend-mode: screen;
        opacity: 0.32;
      }

      .shell {
        position: relative;
        display: grid;
        width: min(1120px, 100%);
        min-height: min(760px, calc(100vh - 56px));
        grid-template-columns: minmax(0, 1.04fr) minmax(310px, 0.96fr);
        gap: 26px;
        overflow: hidden;
        border: 1px solid var(--line);
        border-radius: 42px;
        background:
          linear-gradient(135deg, rgba(255, 23, 68, 0.16), rgba(255, 106, 0, 0.07) 34%, rgba(7, 7, 7, 0.9) 72%),
          rgba(8, 8, 8, 0.92);
        box-shadow:
          0 0 0 1px rgba(255, 255, 255, 0.04) inset,
          0 0 36px rgba(255, 23, 68, 0.18),
          0 32px 110px var(--shadow);
        isolation: isolate;
      }

      .shell::before {
        position: absolute;
        inset: -22% auto auto -16%;
        width: 470px;
        height: 470px;
        border-radius: 999px;
        background: rgba(255, 23, 68, 0.24);
        filter: blur(10px);
        content: "";
      }

      .shell::after {
        position: absolute;
        right: -90px;
        bottom: -120px;
        width: 340px;
        height: 340px;
        border: 1px solid rgba(255, 106, 0, 0.24);
        border-radius: 999px;
        background: radial-gradient(circle, rgba(255, 23, 68, 0.22), transparent 65%);
        content: "";
      }

      .copy,
      .visual {
        position: relative;
        z-index: 1;
      }

      .copy {
        display: flex;
        flex-direction: column;
        justify-content: center;
        padding: clamp(28px, 6vw, 72px);
      }

      .brand {
        display: inline-flex;
        width: fit-content;
        align-items: center;
        gap: 10px;
        margin-bottom: 34px;
        padding: 9px 14px;
        border: 1px solid var(--line);
        border-radius: 999px;
        background: rgba(255, 23, 68, 0.08);
        color: var(--muted);
        font-size: 0.94rem;
        letter-spacing: -0.01em;
        box-shadow: 0 0 24px rgba(255, 23, 68, 0.12);
      }

      .brand-mark {
        display: grid;
        width: 30px;
        height: 30px;
        place-items: center;
        border-radius: 10px;
        background: linear-gradient(135deg, var(--accent), var(--accent-2));
        box-shadow: 0 0 22px var(--glow);
        color: #fff;
        font-weight: 900;
      }

      .eyebrow {
        display: inline-flex;
        width: fit-content;
        align-items: center;
        gap: 10px;
        margin-bottom: 18px;
        color: var(--paper);
        font-size: 0.98rem;
        font-weight: 800;
        text-shadow: 0 0 18px var(--glow);
      }

      .eyebrow::before {
        width: 40px;
        height: 4px;
        border-radius: 999px;
        background: linear-gradient(90deg, var(--accent-2), var(--accent));
        box-shadow: 0 0 28px var(--glow-2);
        content: "";
      }

      h1 {
        max-width: 700px;
        margin: 0;
        font-size: clamp(2.45rem, 7vw, 5.65rem);
        font-weight: 950;
        letter-spacing: -0.075em;
        line-height: 0.96;
        color: #fff;
        text-shadow:
          0 0 1px #fff,
          0 0 18px rgba(255, 23, 68, 0.42),
          0 0 46px rgba(255, 0, 61, 0.28);
        text-wrap: balance;
      }

      .lead {
        max-width: 620px;
        margin: 24px 0 0;
        color: var(--muted);
        font-size: clamp(1.05rem, 2vw, 1.34rem);
        line-height: 2.05;
      }

      .note {
        max-width: 620px;
        margin: 20px 0 0;
        padding: 16px 18px;
        border: 1px solid var(--line);
        border-radius: 22px;
        background: rgba(255, 23, 68, 0.075);
        color: rgba(255, 241, 242, 0.9);
        line-height: 1.9;
        box-shadow: 0 0 28px rgba(255, 23, 68, 0.09) inset;
      }

      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        margin-top: 28px;
      }

      .button {
        display: inline-flex;
        min-height: 48px;
        align-items: center;
        justify-content: center;
        gap: 10px;
        border: 0;
        border-radius: 16px;
        padding: 0 20px;
        color: inherit;
        cursor: pointer;
        font: inherit;
        font-weight: 900;
        text-decoration: none;
        transition: transform 180ms ease, border-color 180ms ease, background 180ms ease, box-shadow 180ms ease;
      }

      .button:hover {
        transform: translateY(-2px);
      }

      .button-primary {
        background: linear-gradient(135deg, var(--accent-2), var(--accent));
        color: #fff;
        box-shadow:
          0 0 22px rgba(255, 23, 68, 0.38),
          0 16px 40px rgba(255, 0, 61, 0.24);
      }

      .button-ghost {
        border: 1px solid var(--line);
        background: rgba(255, 23, 68, 0.08);
        box-shadow: 0 0 22px rgba(255, 23, 68, 0.08) inset;
      }

      .button-ghost:hover {
        border-color: rgba(255, 106, 0, 0.62);
        box-shadow: 0 0 30px rgba(255, 23, 68, 0.16);
      }

      .retry-form {
        margin: 0;
      }

      .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        margin-top: 28px;
      }

      .chip {
        border: 1px solid rgba(255, 23, 68, 0.28);
        border-radius: 999px;
        padding: 8px 12px;
        background: rgba(255, 23, 68, 0.075);
        color: var(--muted);
        font-size: 0.88rem;
        box-shadow: 0 0 18px rgba(255, 23, 68, 0.08);
      }

      .visual {
        display: grid;
        min-height: 620px;
        place-items: center;
        padding: 28px;
      }

      .orb {
        position: relative;
        display: grid;
        width: min(420px, 78vw);
        aspect-ratio: 1;
        place-items: center;
      }

      .orb::before,
      .orb::after {
        position: absolute;
        inset: 0;
        border: 1px solid rgba(255, 23, 68, 0.32);
        border-radius: 38% 62% 64% 36% / 48% 40% 60% 52%;
        background:
          radial-gradient(circle at 35% 25%, rgba(255, 106, 0, 0.18), transparent 26%),
          radial-gradient(circle at center, rgba(255, 23, 68, 0.06), transparent 68%);
        box-shadow: 0 0 46px rgba(255, 23, 68, 0.14);
        content: "";
        animation: morph 8s ease-in-out infinite;
      }

      .orb::after {
        inset: 28px;
        border-color: rgba(255, 106, 0, 0.34);
        animation-duration: 10s;
        animation-direction: reverse;
      }

      .status-card {
        position: relative;
        display: grid;
        width: min(310px, 70vw);
        aspect-ratio: 1;
        place-items: center;
        border: 1px solid var(--line);
        border-radius: 42px;
        background:
          radial-gradient(circle at 25% 18%, rgba(255, 106, 0, 0.22), transparent 36%),
          linear-gradient(150deg, rgba(255, 23, 68, 0.18), rgba(8, 8, 8, 0.82));
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.18),
          inset 0 0 54px rgba(255, 0, 61, 0.1),
          0 0 48px rgba(255, 23, 68, 0.22),
          0 24px 70px rgba(0, 0, 0, 0.42);
        animation: float-main 5.5s ease-in-out infinite;
      }

      .code {
        position: absolute;
        top: 20px;
        right: 20px;
        display: inline-block;
        overflow: hidden;
        border-radius: 999px;
        padding: 8px 13px;
        border: 1px solid rgba(255, 23, 68, 0.32);
        background: rgba(8, 8, 8, 0.72);
        color: #fff;
        font-size: 0.86rem;
        font-weight: 950;
        direction: ltr;
        letter-spacing: 0.08em;
        text-shadow: 0 0 12px rgba(255, 23, 68, 0.8);
        box-shadow: 0 0 24px rgba(255, 23, 68, 0.18);
      }

      .code::before,
      .code::after {
        position: absolute;
        inset: 8px 13px;
        pointer-events: none;
        content: attr(data-code);
        opacity: 0.55;
      }

      .code::before {
        color: #ff6a00;
        transform: translateX(1px);
        animation: glitch-a 2.7s infinite steps(2, end);
      }

      .code::after {
        color: #ff1744;
        transform: translateX(-1px);
        animation: glitch-b 3.1s infinite steps(2, end);
      }

      .hero-icon {
        width: 72%;
        color: var(--paper);
        filter:
          drop-shadow(0 0 12px rgba(255, 255, 255, 0.16))
          drop-shadow(0 0 28px rgba(255, 23, 68, 0.45))
          drop-shadow(0 24px 24px rgba(0, 0, 0, 0.32));
      }

      .svg-soft {
        fill: rgba(255, 23, 68, 0.18);
      }

      .svg-fill {
        fill: var(--accent-2);
        filter: drop-shadow(0 0 12px rgba(255, 106, 0, 0.55));
      }

      .svg-line {
        fill: none;
        stroke: currentColor;
        stroke-linecap: round;
        stroke-linejoin: round;
        stroke-width: 10;
      }

      .sticker {
        position: absolute;
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 132px;
        border: 1px solid rgba(255, 23, 68, 0.36);
        border-radius: 18px;
        padding: 11px 13px;
        background: rgba(11, 11, 11, 0.76);
        box-shadow:
          0 0 24px rgba(255, 23, 68, 0.16),
          0 18px 36px rgba(0, 0, 0, 0.32);
        color: var(--paper);
        font-size: 0.9rem;
        font-weight: 850;
        backdrop-filter: blur(18px);
        animation: sticker-float 4.8s ease-in-out infinite;
      }

      .sticker svg {
        width: 26px;
        height: 26px;
        flex: 0 0 auto;
        fill: rgba(255, 106, 0, 0.24);
        stroke: currentColor;
        stroke-linecap: round;
        stroke-linejoin: round;
        stroke-width: 2.4;
        filter: drop-shadow(0 0 10px rgba(255, 23, 68, 0.5));
      }

      .sticker-1 {
        top: 10%;
        right: 3%;
      }

      .sticker-2 {
        bottom: 16%;
        right: 0;
        animation-delay: -1.6s;
      }

      .sticker-3 {
        bottom: 6%;
        left: 4%;
        animation-delay: -3s;
      }

      .challenge-card,
      .js-check {
        position: relative;
        z-index: 2;
        width: min(420px, 100%);
        margin: 22px auto 0;
        border: 1px solid rgba(255, 106, 0, 0.44);
        border-radius: 26px;
        padding: 18px;
        background:
          linear-gradient(135deg, rgba(255, 23, 68, 0.14), rgba(255, 106, 0, 0.07)),
          rgba(9, 9, 9, 0.82);
        box-shadow:
          0 0 36px rgba(255, 23, 68, 0.16),
          0 22px 50px rgba(0, 0, 0, 0.34);
      }

      .challenge-label {
        display: block;
        margin-bottom: 12px;
        color: var(--paper);
        font-weight: 950;
      }

      .challenge-slot {
        display: grid;
        min-height: 80px;
        place-items: center;
        overflow: hidden;
      }

      .challenge-slot-hidden {
        position: absolute;
        width: 1px;
        height: 1px;
        min-height: 0;
        opacity: 0;
        overflow: hidden;
        pointer-events: none;
      }

      .loader {
        display: flex;
        justify-content: center;
        gap: 10px;
        margin-bottom: 10px;
      }

      .loader span {
        width: 13px;
        height: 13px;
        border-radius: 999px;
        background: var(--accent-2);
        box-shadow: 0 0 24px rgba(255, 106, 0, 0.72);
        animation: pulse 900ms ease-in-out infinite;
      }

      .loader span:nth-child(2) {
        animation-delay: 150ms;
      }

      .loader span:nth-child(3) {
        animation-delay: 300ms;
      }

      .js-check p {
        margin: 0;
        color: var(--muted);
        text-align: center;
      }

      .meta {
        position: relative;
        z-index: 2;
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 10px;
        width: min(1120px, 100%);
        margin-top: 16px;
      }

      .meta-item {
        min-width: 0;
        border: 1px solid var(--line);
        border-radius: 18px;
        padding: 12px 14px;
        background: rgba(12, 12, 12, 0.72);
        color: var(--muted);
        box-shadow: 0 0 22px rgba(255, 23, 68, 0.08) inset;
      }

      .meta-item span {
        display: block;
        margin-bottom: 4px;
        color: rgba(255, 241, 242, 0.82);
        font-size: 0.78rem;
      }

      .meta-item b {
        display: block;
        overflow: hidden;
        font-size: 0.88rem;
        font-weight: 800;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      @keyframes grid-drift {
        to {
          background-position: 44px 44px;
        }
      }

      @keyframes light-sweep {
        0%,
        38% {
          transform: translateX(-80%);
        }
        68%,
        100% {
          transform: translateX(80%);
        }
      }

      @keyframes morph {
        0%,
        100% {
          border-radius: 38% 62% 64% 36% / 48% 40% 60% 52%;
          transform: rotate(0deg) scale(1);
        }
        50% {
          border-radius: 62% 38% 42% 58% / 38% 62% 38% 62%;
          transform: rotate(8deg) scale(1.035);
        }
      }

      @keyframes float-main {
        0%,
        100% {
          transform: translateY(0) rotate(-1deg);
        }
        50% {
          transform: translateY(-14px) rotate(1deg);
        }
      }

      @keyframes sticker-float {
        0%,
        100% {
          transform: translate3d(0, 0, 0) rotate(-1deg);
        }
        50% {
          transform: translate3d(0, -12px, 0) rotate(2deg);
        }
      }

      @keyframes pulse {
        0%,
        100% {
          transform: translateY(0) scale(0.78);
          opacity: 0.5;
        }
        50% {
          transform: translateY(-7px) scale(1);
          opacity: 1;
        }
      }

      @keyframes glitch-a {
        0%,
        86%,
        100% {
          clip-path: inset(0 0 0 0);
          opacity: 0;
        }
        88% {
          clip-path: inset(0 0 64% 0);
          opacity: 0.75;
        }
        92% {
          clip-path: inset(55% 0 0 0);
          opacity: 0.55;
        }
      }

      @keyframes glitch-b {
        0%,
        80%,
        100% {
          clip-path: inset(0 0 0 0);
          opacity: 0;
        }
        82% {
          clip-path: inset(28% 0 44% 0);
          opacity: 0.7;
        }
        85% {
          clip-path: inset(70% 0 0 0);
          opacity: 0.5;
        }
      }

      @media (max-width: 900px) {
        .page {
          padding: 18px;
        }

        .shell {
          grid-template-columns: 1fr;
          min-height: auto;
          border-radius: 30px;
        }

        .copy {
          padding: 28px 24px 6px;
        }

        .brand {
          margin-bottom: 22px;
        }

        .visual {
          min-height: 430px;
          padding: 8px 18px 30px;
        }

        .sticker {
          min-width: 118px;
          font-size: 0.82rem;
        }

        .meta {
          grid-template-columns: 1fr;
        }
      }

      @media (max-width: 560px) {
        h1 {
          font-size: clamp(2.2rem, 16vw, 4rem);
        }

        .lead {
          line-height: 1.9;
        }

        .actions {
          flex-direction: column;
        }

        .button {
          width: 100%;
        }

        .sticker-1 {
          top: 4%;
          right: -8px;
        }

        .sticker-2 {
          right: -8px;
          bottom: 10%;
        }

        .sticker-3 {
          left: -8px;
          bottom: -2%;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        *,
        *::before,
        *::after {
          animation-duration: 1ms !important;
          animation-iteration-count: 1 !important;
          scroll-behavior: auto !important;
          transition: none !important;
        }
      }
    </style>
  </head>
  <body>
    <main class="page">
      <section class="shell" aria-labelledby="page-title">
        <div class="copy">
          <div class="brand" aria-label="پادیرا">
            <span class="brand-mark">ق</span>
            <span>فروشگاه پادیرا</span>
          </div>
          <span class="eyebrow">${escapeHtml(page.eyebrow)}</span>
          <h1 id="page-title">${escapeHtml(page.headline)}</h1>
          <p class="lead">${escapeHtml(page.lead)}</p>
          <p class="note">${escapeHtml(page.note)}</p>
          ${challenge}
          <div class="actions" aria-label="اقدام های پیشنهادی">
            <a class="button button-primary" href="/">بازگشت به فروشگاه</a>
            <form class="retry-form" method="get">
              <button class="button button-ghost" type="submit">تلاش دوباره</button>
            </form>
          </div>
          <div class="chips" aria-label="وضعیت">${chips}</div>
        </div>

        <div class="visual" aria-hidden="true">
          <div class="orb">
            <div class="status-card">
              <span class="code" data-code="${escapeHtml(page.code)}">${escapeHtml(page.code)}</span>
              <div class="hero-icon">${page.icon}</div>
            </div>
            ${stickers}
          </div>
        </div>
      </section>

      <aside class="meta" aria-label="جزئیات فنی خطا">
        <div class="meta-item"><span>IP</span><b dir="ltr">#IP#</b></div>
        <div class="meta-item"><span>Request ID</span><b dir="ltr">#REQUEST_ID#</b></div>
        <div class="meta-item"><span>Domain</span><b dir="ltr">#DOMAIN#</b></div>
        <div class="meta-item"><span>Server ID</span><b dir="ltr">#SID#</b></div>
        <div class="meta-item"><span>Error Code</span><b dir="ltr">#ERRCODE#</b></div>
        <div class="meta-item"><span>Time</span><b dir="ltr">#TIME#</b></div>
      </aside>
    </main>
  </body>
</html>
`;
}

function renderIndex() {
  const cards = pages
    .map(
      (page) => `
        <a class="card" href="./${page.file}">
          <span>${escapeHtml(page.eyebrow)}</span>
          <strong>${escapeHtml(page.title)}</strong>
          <em>شناسه داخلی: ${escapeHtml(page.arvanPage)}</em>
        </a>`,
    )
    .join('');

  return `<!doctype html>
<html lang="fa" dir="rtl">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex,nofollow" />
    <title>صفحات اختصاصی آروان | پادیرا</title>
    <style>
      @font-face {
        font-family: Peyda;
        src: url("/fonts/Peyda-Regular.woff2") format("woff2");
        font-display: swap;
        font-weight: 400;
      }

      @font-face {
        font-family: Peyda;
        src: url("/fonts/Peyda-Bold.woff2") format("woff2");
        font-display: swap;
        font-weight: 800;
      }

      * { box-sizing: border-box; }
      body {
        margin: 0;
        min-height: 100vh;
        padding: 34px;
        color: #f8fafc;
        font-family: Peyda, Vazirmatn, "Segoe UI", Tahoma, sans-serif;
        background:
          radial-gradient(circle at 12% 10%, rgba(255, 23, 68, 0.32), transparent 28rem),
          radial-gradient(circle at 88% 6%, rgba(255, 106, 0, 0.22), transparent 26rem),
          linear-gradient(145deg, #050505 0%, #150307 52%, #050505 100%);
      }
      body::before {
        position: fixed;
        inset: 0;
        pointer-events: none;
        background:
          repeating-linear-gradient(0deg, rgba(255,255,255,0.04) 0, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 5px),
          linear-gradient(rgba(255,23,68,0.1) 1px, transparent 1px),
          linear-gradient(90deg, rgba(255,23,68,0.1) 1px, transparent 1px);
        background-size: auto, 42px 42px, 42px 42px;
        content: "";
        opacity: 0.34;
      }
      main { position: relative; z-index: 1; width: min(1120px, 100%); margin: 0 auto; }
      h1 {
        margin: 0;
        font-size: clamp(2.4rem, 7vw, 5rem);
        letter-spacing: -0.065em;
        text-shadow: 0 0 30px rgba(255,23,68,0.42);
      }
      p { max-width: 760px; color: rgba(255,228,232,0.76); line-height: 2; font-size: 1.1rem; }
      .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; margin-top: 28px; }
      .card {
        position: relative;
        min-height: 170px;
        overflow: hidden;
        padding: 20px;
        border: 1px solid rgba(255,23,68,0.3);
        border-radius: 28px;
        background:
          linear-gradient(135deg, rgba(255,23,68,0.12), rgba(255,106,0,0.06)),
          rgba(8,8,8,0.82);
        color: inherit;
        text-decoration: none;
        box-shadow: 0 0 28px rgba(255,23,68,0.08);
        transition: transform 180ms ease, background 180ms ease, box-shadow 180ms ease;
      }
      .card::after {
        position: absolute;
        inset: auto -40px -72px auto;
        width: 150px;
        height: 150px;
        border-radius: 999px;
        background: rgba(255,23,68,0.18);
        content: "";
        filter: blur(2px);
      }
      .card:hover {
        transform: translateY(-4px);
        background: rgba(255,23,68,0.12);
        box-shadow: 0 0 42px rgba(255,23,68,0.18);
      }
      .card span { display: block; color: #ff8a00; font-weight: 850; text-shadow: 0 0 16px rgba(255,106,0,0.44); }
      .card strong { display: block; margin-top: 14px; font-size: 1.3rem; line-height: 1.7; }
      .card em { display: block; margin-top: 12px; color: rgba(255,228,232,0.62); direction: ltr; font-style: normal; }
      @media (max-width: 820px) { body { padding: 18px; } .grid { grid-template-columns: 1fr; } }
    </style>
  </head>
  <body>
    <main>
      <h1>صفحات اختصاصی آروان برای پادیرا</h1>
      <p>این فایل فقط برای پیش نمایش داخلی است. برای پنل آروان، فایل HTML متناظر هر کارت را بر اساس عنوان فارسی در همان بخش بارگذاری کنید یا URL آن را قرار دهید.</p>
      <section class="grid" aria-label="لیست صفحات">
        ${cards}
      </section>
    </main>
  </body>
</html>
`;
}

function renderReadme() {
  const rows = pages
    .map((page) => `| ${page.arvanPage} | ${page.file} | ${page.eyebrow} |`)
    .join('\n');

  return `# Arvan custom pages

Generated standalone HTML files for ArvanCloud CDN custom pages.

Run this after changing \`scripts/generate-arvan-custom-pages.mjs\`:

\`\`\`bash
node scripts/generate-arvan-custom-pages.mjs
\`\`\`

| Internal id | File | Purpose |
| --- | --- | --- |
${rows}

Notes:
- Match each file to the Arvan panel by the Persian purpose/title; internal ids are naming helpers for this repository.
- The DDoS challenge pages keep the Arvan dynamic placeholder \`#CHALLENGE#\`.
- Other pages include \`#IP#\`, \`#SID#\`, \`#DOMAIN#\`, \`#ERRCODE#\`, \`#TIME#\`, and \`#REQUEST_ID#\`.
- The HTML uses a black/red neon theme with inline SVG illustrations, animated stickers, scanlines, and glitch effects.
`;
}

fs.mkdirSync(outDir, { recursive: true });

for (const page of pages) {
  fs.writeFileSync(path.join(outDir, page.file), renderPage(page), 'utf8');
}

fs.writeFileSync(path.join(outDir, 'index.html'), renderIndex(), 'utf8');
fs.writeFileSync(path.join(outDir, 'README.md'), renderReadme(), 'utf8');

console.log(`Generated ${pages.length + 2} files in ${path.relative(rootDir, outDir)}`);
