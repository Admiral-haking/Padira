# SEO and AI Search Visibility Framework

This document is the operating contract for making a store crawlable,
indexable, understandable and citable. It is reusable for any online store;
the examples use the current Persian RTL storefront only where an implementation
detail matters.

## Reusable Master Prompt

> Audit and improve this online store for Google, Bing, Yandex and AI search
> systems including ChatGPT, Perplexity, Gemini, Copilot and AI Overviews.
> Inspect the live HTML, response headers, rendered metadata, robots rules,
> sitemap files, canonical URLs, redirects, structured data, internal links,
> product availability, variant handling, faceted navigation, content quality,
> accessibility, server logs, Search Console and analytics evidence. Preserve
> the framework and business rules. For every finding provide URL or code
> evidence, severity (Critical/High/Medium/Low), user and crawl impact, the
> smallest durable fix, an owner and a verification command. Implement shared
> fixes instead of one-off page edits. Never invent prices, stock, reviews,
> ratings, authors, availability or claims. Ensure every indexable page has one
> canonical URL, a useful title/H1/description, semantic content and valid
> schema. Keep filtered, private, duplicate and empty states out of the index
> unless they have deliberate search value. Validate JSON-LD, sitemap URLs,
> redirects, robots behavior, mobile rendering, Core Web Vitals and AI-readable
> facts before release. Compare before/after crawl and Search Console data;
> treat HTTP 200 as transport success, not SEO success.

## Prioritized Checklist

### P0: Crawl and Index Safety

- Serve one HTTPS canonical host; redirect every alternate host, scheme and
  duplicate slash form with a single 301 hop. Use 410 only for permanently
  removed URLs with no replacement.
- Keep `/robots.txt`, sitemap index and child sitemaps reachable with `200` and
  absolute HTTPS URLs. Include only canonical, public, indexable URLs.
- Use one canonical tag per page. Product, category, blog and static pages must
  emit self-canonical URLs after normalization; query filters must not silently
  change the canonical.
- Block admin, API, cart, order, payment and account surfaces. Decide
  deliberately whether search results and empty/filtered pages are `noindex`.
- Ensure deleted products resolve to a relevant replacement with `301`, or a
  real `410`; never serve a soft-404 page with `200`.
- Keep sitemap `lastmod` tied to meaningful content or offer changes, not every
  request. Split large sitemaps and keep a stable index.

### P1: Page and Product Relevance

- Map one primary intent and keyword family to every indexable template. Do not
  stuff marketplace names or repeated variant text into titles.
- Render one useful H1, descriptive title and unique meta description per
  product/category/content page. Keep Persian copy natural and include the
  product facts users need to choose.
- Link category -> subcategory -> product and related products with descriptive
  anchors. Make important pages reachable without search or infinite scroll.
- Give every meaningful image a truthful alt, stable filename and responsive
  dimensions. Decorative images use empty alt; never place SKU/keyword stuffing
  in alt text.
- Treat variants as one product when they share the same intent and page value;
  use variant selectors and stable URLs. Create separate indexable variant URLs
  only when each has distinct search demand and unique content.
- For out-of-stock products preserve the page when demand/history remains;
  expose availability honestly and link to alternatives. Redirect only when
  the product is permanently gone.

### P1: Structured Data and AI Facts

- Product JSON-LD must agree with visible name, image, SKU, brand, offers,
  currency, price, availability and URL. Never emit an offer for an absent or
  unverifiable marketplace listing.
- Add BreadcrumbList, Organization/WebSite and ItemList where their visible
  counterparts exist. Add AggregateRating/Review only from genuine published
  records and keep counts synchronized.
- FAQPage, HowTo and VideoObject require visible, qualifying content; schema is
  not a place to hide marketing copy.
- Keep semantic HTML headings, lists, tables, labels and product facts in the
  server-rendered document so AI systems can quote the source without executing
  private APIs.
- Maintain `llms.txt` as a concise map to canonical store, category, policy and
  product sources. It complements, never replaces, robots or sitemap.
- Provide a stable product/feed/API surface for approved agents with clear
  freshness, units, currency and availability semantics; redact private data.

### P1: Facets, Pagination and Duplication

- Allow crawlable category paths with real demand. Canonicalize or `noindex`
  combinations with no unique content; block crawl traps such as arbitrary
  sort, internal search, tracking and unbounded attribute combinations.
- Use ordinary links for pagination and ensure every page has unique content and
  a canonical URL. Do not hide the only product links behind client-only state.
- Keep marketplace descriptions, titles and images from becoming the only
  source of store copy. Add original buying guidance, policies and ownership
  signals to establish source identity.

### P2: Content, Authority and Local Signals

- Maintain an editorial calendar by intent: buying guides, comparisons,
  category education and after-purchase guidance. Each article has an author,
  reviewed/updated date and source or experience signal.
- Monitor thin, duplicate, decayed and cannibalizing pages monthly; merge,
  improve, redirect or noindex based on evidence.
- Audit backlinks and brand mentions without buying links or mass disavowing
  uncertain domains. Disavow only documented, clearly toxic patterns.
- Keep NAP, service area, phone, returns, shipping and Organization/LocalBusiness
  facts consistent across approved profiles and channels.

### P2: Measurement and Governance

- Connect Google Search Console, Bing Webmaster, Yandex where relevant, GA4,
  server access logs and rank tracking. Segment by template, device, query,
  country and canonical URL.
- Alert on sitemap errors, indexed URL drops, 404/5xx spikes, canonical changes,
  rich-result losses, CTR/position anomalies, organic conversion drops and
  sudden crawl-rate changes.
- Require an SEO preflight for every new template, migration and bulk catalog
  change; record the owner, evidence, release, rollback and post-launch result.

## Audit Template

```text
SEO-YYYY-NNN
Area: crawl | index | on-page | schema | ecommerce | content | AI | authority | local | measurement
Severity: Critical | High | Medium | Low
URL/template:
Evidence: command, raw HTML, header, log sample, screenshot or platform report
Expected:
Observed:
Impact: crawl | index | ranking | citation | conversion | trust
Fix / owner / release:
Verification command and acceptance threshold:
Status: open | fixed | verified | accepted-risk
```

Critical: private data exposed, canonical/indexing failure at scale, broken
checkout/product identity, invalid price/availability claims, or site-wide
robots/sitemap outage. High: repeated template metadata/schema errors,
soft-404s, crawl traps, mobile rendering failure or major content duplication.
Medium: localized missing fields, weak internal links or stale content. Low:
optional copy, polish or authority improvement.

## Scoring Model

Score each dimension from 0 to 5 using current evidence, then multiply by the
weight. `score = sum((points / 5) * weight)`:

| Dimension | Weight |
| --- | ---: |
| Technical crawl/index safety | 25 |
| On-page and internal linking | 15 |
| Product/ecommerce correctness | 15 |
| Structured data and entity clarity | 15 |
| Content quality and authority | 10 |
| AI crawlability and citation readiness | 10 |
| Measurement and governance | 5 |
| Accessibility/performance overlap | 5 |

Any Critical finding caps the score at 49. Any unresolved High finding in a
shared template caps it at 79. A release is SEO-ready at 85+ only when all P0
checks pass and at least one live HTML and JSON-LD sample per important template
has been verified.

## Exact Verification Commands

```bash
BASE=http://62.3.41.87
curl -fsS "$BASE/robots.txt"
curl -fsS "$BASE/sitemap-index.xml"
curl -fsS "$BASE/llms.txt"
curl -fsSIL "$BASE/"
curl -fsSL "$BASE/product/example" | rg -n '<title>|canonical|application/ld\+json|<h1'
curl -fsSL "$BASE/store" | rg -n 'canonical|ItemList|BreadcrumbList|<h1'
```

For a full crawl, use Screaming Frog or Sitebulb with JavaScript rendering
enabled, export response codes/canonicals/noindex/hreflang and compare the
canonical URL set to the sitemap URL set. Validate JSON-LD with Schema Markup
Validator and Google Rich Results Test. Use Lighthouse mobile plus CrUX/RUM for
LCP, INP and CLS. Use GSC URL Inspection and Page Indexing exports for index
truth; use Bing Webmaster URL Inspection and IndexNow only for eligible
changes. Parse access logs with GoAccess or a small daily job grouped by bot,
status, URL, response bytes and crawl waste.

## Release and Migration Runbook

1. Snapshot the current sitemap URL set, canonical/robots responses, top landing
   pages, organic conversions and 404/5xx baseline.
2. Deploy template or redirect changes behind a reversible release. Never use a
   blanket `noindex` or robots disallow as a migration shortcut.
3. Run the commands above, a representative rendered crawl, schema validation
   and mobile performance checks. Verify products in stock, out of stock,
   variants, categories, pagination and deleted URLs separately.
4. Submit the sitemap index and changed canonical URLs to the relevant consoles;
   do not request indexing for every URL without evidence.
5. Recheck at 24 hours, 7 days and 28 days: indexed pages, canonical-selected
   URLs, impressions, CTR, rankings, organic revenue, crawl waste and AI
   citations. Roll back only the faulty change, preserving valid new URLs.

## Edge Cases and Common Mistakes

- A `200` response can still be a soft-404, duplicate, empty category or failed
  product page; inspect content and schema, not just transport status.
- Do not place `noindex` and a sitemap entry on the same URL, and remember that
  robots blocking can prevent crawlers from seeing a noindex directive.
- Do not publish zero-price, stale-stock or unverified marketplace offers in
  Product schema. Visible facts, JSON-LD and feeds must agree.
- Do not use `hreflang` without truly distinct language/region URLs and mutual
  return links. Persian-only stores should omit it rather than emit guesses.
- Do not let session, tracking, sort, filter or pagination parameters create
  unlimited crawlable URLs.
- Do not claim AI visibility from a chatbot answer alone. Record the query,
  date, locale, cited URL, cited fact and whether the answer was correct.
- Do not overwrite meaningful `lastmod` with the deployment timestamp; stale
  timestamps weaken sitemap signals and make change detection noisy.
