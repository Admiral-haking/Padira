const fs = require('fs');
const { request } = require('./lib/digikala-request.cjs');

const BASE = process.env.DGK_BASE_URL;
if (!BASE)
  throw new Error('DGK_BASE_URL is required; marketplace endpoint must come from the environment');

function log(msg) {
  console.log(msg);
}

async function dgkFetch(url) {
  const parsed = new URL(url);
  return request(parsed.pathname.replace(/^.*open-api\/v1\/?/, ''), {
    params: Object.fromEntries(parsed.searchParams.entries()),
  });
}

async function fetchAll() {
  const p1 = await dgkFetch(BASE + '/variants?page=1');
  const totalPages = p1.data?.pager?.total_pages || 1;
  const totalItems = p1.data?.pager?.total_rows || 0;
  log('Total pages: ' + totalPages + ', Total items: ' + totalItems);

  const allItems = [...(p1.data?.items || [])];
  log('Page 1: ' + (p1.data?.items?.length || 0) + ' items');

  // Keep page reads serialized; the seller API rate-limits bursty reads.
  for (let start = 2; start <= totalPages; start += 1) {
    const end = start;
    const promises = [];
    for (let p = start; p <= end; p++) {
      promises.push(dgkFetch(BASE + '/variants?page=' + p).then((d) => d.data?.items || []));
    }
    const results = await Promise.all(promises);
    let count = 0;
    for (const items of results) {
      allItems.push(...items);
      count += items.length;
    }
    log('Pages ' + start + '-' + end + ': ' + count + ' items (total: ' + allItems.length + ')');
  }

  log('Total items fetched: ' + allItems.length);

  const productMap = {};
  for (const item of allItems) {
    if (!productMap[item.product_id]) {
      productMap[item.product_id] = {
        product_id: item.product_id,
        product_title: item.product_title,
        category_id: item.category_id,
        category_title: item.main_category_title,
        variants: [],
      };
    }
    productMap[item.product_id].variants.push({
      id: item.id,
      product_variant_id: item.product_variant_id,
      supplier_code: item.supplier_code,
      title: item.title,
      price_sale: item.price_sale,
      stock: item.marketplace_seller_stock,
      image_src: item.image_src,
      sku_config: item.sku_config,
      active: item.active,
    });
  }

  const products = Object.values(productMap);
  log('Unique products: ' + products.length);

  fs.writeFileSync('/tmp/dgk_all_products.json', JSON.stringify(products, null, 2));
  const size = (fs.statSync('/tmp/dgk_all_products.json').size / 1024 / 1024).toFixed(2);
  log('Data saved to /tmp/dgk_all_products.json (' + size + ' MB)');
  log('DONE!');
}

fetchAll().catch((e) => log('Error: ' + e.message));
