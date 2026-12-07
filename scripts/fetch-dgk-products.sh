#!/bin/bash
export PATH="${NODE_BIN_DIR:-$HOME/.nvm/versions/node/v24.11.1/bin}:$PATH"
cd "${ECOMMERCE_ROOT:-$PWD}"

: "${DGK_TOKEN:?DGK_TOKEN must be provided through the environment}"
export DGK_TOKEN

node -e "
const fs = require('fs');
const axios = require('axios');

const DGK_TOKEN = process.env.DGK_TOKEN;
const BASE = process.env.DGK_BASE_URL || 'https://seller.digikala.com/open-api/v1';

let rateLimit = { max: 200, current: 0, resetTime: null };
let statsFile = '/tmp/dgk_fetch_stats.txt';

function log(msg) {
  console.log(msg);
  fs.appendFileSync(statsFile, msg + '\\n');
}

async function dgkFetch(url) {
  if (rateLimit.current >= rateLimit.max - 10) {
    const now = Date.now();
    const resetTime = rateLimit.resetTime ? new Date(rateLimit.resetTime.date).getTime() : now + 60000;
    const waitMs = Math.max(resetTime - now + 1000, 1000);
    log('   ⏳ Rate limit, waiting ' + Math.ceil(waitMs/1000) + 's...');
    await new Promise(r => setTimeout(r, waitMs));
  }
  const res = await axios.get(url, { headers: { 'Authorization': 'Bearer ' + DGK_TOKEN } });
  const data = res.data;
  if (data.data?.rate_limit) rateLimit = data.data.rate_limit;
  return data;
}

async function fetchAll() {
  const p1 = await dgkFetch(BASE + '/variants?page=1');
  const totalPages = p1.data?.pager?.total_pages || 1;
  const totalItems = p1.data?.pager?.total_rows || 0;
  log('Total pages: ' + totalPages + ', Total items: ' + totalItems);
  
  const allItems = [...(p1.data?.items || [])];
  log('Page 1: ' + (p1.data?.items?.length || 0) + ' items');
  
  for (let start = 2; start <= totalPages; start += 10) {
    const end = Math.min(start + 9, totalPages);
    const promises = [];
    for (let p = start; p <= end; p++) {
      promises.push(dgkFetch(BASE + '/variants?page=' + p).then(d => d.data?.items || []));
    }
    const results = await Promise.all(promises);
    let count = 0;
    for (const items of results) {
      allItems.push(...items);
      count += items.length;
    }
    log('Pages ' + start + '-' + end + ': ' + count + ' items (total: ' + allItems.length + ')');
  }
  
  log('\\nTotal items fetched: ' + allItems.length);
  
  const productMap = {};
  for (const item of allItems) {
    if (!productMap[item.product_id]) {
      productMap[item.product_id] = {
        product_id: item.product_id,
        product_title: item.product_title,
        category_id: item.category_id,
        category_title: item.main_category_title,
        variants: []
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
      active: item.active
    });
  }
  
  const products = Object.values(productMap);
  log('Unique products: ' + products.length);
  
  fs.writeFileSync('/tmp/dgk_all_products.json', JSON.stringify(products, null, 2));
  const size = (fs.statSync('/tmp/dgk_all_products.json').size / 1024 / 1024).toFixed(2);
  log('Data saved to /tmp/dgk_all_products.json (' + size + ' MB)');
  log('DONE!');
}

fetchAll().catch(e => log('Error: ' + e.message));
" 2>&1
