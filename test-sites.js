/**
 * 站點可用性測試腳本
 * 測試多個小說網站的可訪問性和爬取可行性
 */

const puppeteer = require('puppeteer');

const testSites = [
  {
    name: '69 書吧',
    url: 'https://www.69shuba.com/book/58960.htm',
    expected: { hasTitle: true, hasChapters: true }
  },
  {
    name: '起點中文網',
    url: 'https://www.qidian.com/',
    expected: { hasTitle: true, hasChapters: false }
  }
];

async function testSite(site) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`測試：${site.name}`);
  console.log(`URL: ${site.url}`);
  console.log('='.repeat(60));
  
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });
  
  try {
    console.log('\n[1/4] 加載頁面...');
    await page.goto(site.url, {
      waitUntil: 'domcontentloaded',
      timeout: 30000
    });
    await new Promise(r => setTimeout(r, 3000));
    
    console.log('[2/4] 檢查頁面狀態...');
    const pageInfo = await page.evaluate(() => {
      return {
        title: document.title,
        bodyText: document.body.innerText.substring(0, 200),
        hasCloudflare: document.body.innerText.includes('Cloudflare') || 
                       document.body.innerText.includes('安全驗證') ||
                       document.body.innerText.includes('機器人'),
        linkCount: document.querySelectorAll('a').length,
        bodyLength: document.body.innerHTML.length
      };
    });
    
    console.log('頁面標題:', pageInfo.title);
    console.log('內容預覽:', pageInfo.bodyText.replace(/\n/g, ' ').substring(0, 100));
    console.log('鏈接數量:', pageInfo.linkCount);
    console.log('頁面大小:', pageInfo.bodyLength, 'bytes');
    
    if (pageInfo.hasCloudflare) {
      console.log('\n❌ 狀態：Cloudflare 保護 - 無法爬取');
      await browser.close();
      return { site: site.name, status: 'fail', reason: 'Cloudflare protection' };
    }
    
    console.log('\n[3/4] 查找章節鏈接...');
    const chapters = await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll('a'));
      return links
        .filter(a => {
          const text = a.textContent.trim();
          const href = a.href;
          return text.match(/第.*章/) || text.match(/^\d+/) || 
                 href.includes('chapter') || href.includes('read');
        })
        .map(a => ({ text: a.textContent.trim(), href: a.href }))
        .slice(0, 5);
    });
    
    console.log('找到的章節鏈接:', chapters.length);
    chapters.forEach((c, i) => {
      console.log(`  ${i+1}. ${c.text}`);
    });
    
    console.log('\n[4/4] 測試結果:');
    if (chapters.length > 0) {
      console.log('✅ 成功 - 可以爬取');
      await browser.close();
      return { site: site.name, status: 'success', chapters: chapters.length };
    } else {
      console.log('⚠️  部分成功 - 頁面可訪問但無章節');
      await browser.close();
      return { site: site.name, status: 'partial', reason: 'No chapters found' };
    }
    
  } catch (error) {
    console.log('\n❌ 錯誤:', error.message);
    await browser.close();
    return { site: site.name, status: 'fail', reason: error.message };
  }
}

async function runTests() {
  console.log('🧪 Novel Crawler - 站點可用性測試');
  console.log('測試時間:', new Date().toISOString());
  
  const results = [];
  for (const site of testSites) {
    const result = await testSite(site);
    results.push(result);
  }
  
  console.log(`\n${'='.repeat(60)}`);
  console.log('測試總結');
  console.log('='.repeat(60));
  
  const success = results.filter(r => r.status === 'success').length;
  const partial = results.filter(r => r.status === 'partial').length;
  const fail = results.filter(r => r.status === 'fail').length;
  
  console.log(`\n總計：${results.length} 個站點`);
  console.log(`✅ 成功：${success}`);
  console.log(`⚠️  部分成功：${partial}`);
  console.log(`❌ 失敗：${fail}`);
  
  console.log('\n詳細結果:');
  results.forEach(r => {
    console.log(`  ${r.site}: ${r.status} ${r.reason ? '(' + r.reason + ')' : ''}`);
  });
}

runTests().catch(console.error);
