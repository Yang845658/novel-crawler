/**
 * Novel Crawler 測試腳本
 * 測試不同小說站點的適配性
 */

const NovelCrawler = require('./index.js');

const testCases = [
  {
    name: '69 書吧',
    url: 'https://www.69shuba.com/book/58960.htm',
    expected: {
      site: '69shuba',
      shouldWork: true
    }
  },
  {
    name: 'QQ 閱讀',
    url: 'https://m.qidian.com/book/123456',
    expected: {
      site: 'qidian',
      shouldWork: true
    }
  }
];

async function runTests() {
  console.log('🧪 開始運行測試套件\n');
  console.log('='.repeat(50));
  
  let passed = 0;
  let failed = 0;

  for (const testCase of testCases) {
    console.log(`\n測試：${testCase.name}`);
    console.log(`URL: ${testCase.url}`);
    console.log('-'.repeat(50));
    
    const crawler = new NovelCrawler();
    
    try {
      // 測試站點檢測
      const adapter = crawler.detectAdapter(testCase.url);
      console.log(`✓ 站點檢測：${adapter.name}`);
      
      if (adapter.name !== testCase.expected.site) {
        throw new Error(`站點檢測錯誤：預期${testCase.expected.site}，實際${adapter.name}`);
      }
      
      // 測試頁面獲取（只測試首頁，不下載全文）
      const novelInfo = await crawler.getNovelInfo(testCase.url);
      console.log(`✓ 小說標題提取：${novelInfo.title.substring(0, 30)}...`);
      
      const chapters = await crawler.getChapterList(testCase.url);
      console.log(`✓ 章節列表提取：${chapters.length} 個章節`);
      
      if (chapters.length > 0) {
        // 測試第一個章節內容
        const content = await crawler.getChapterContent(chapters[0].url);
        console.log(`✓ 章節內容提取：${content.length} 字符`);
      }
      
      console.log(`✅ 測試通過\n`);
      passed++;
      
    } catch (error) {
      console.log(`✗ 測試失敗：${error.message}\n`);
      failed++;
    }
  }

  console.log('='.repeat(50));
  console.log(`\n測試結果：${passed} 通過，${failed} 失敗`);
  
  if (failed > 0) {
    console.log('\n⚠️  需要改進代碼以支持失敗的站點');
    process.exit(1);
  } else {
    console.log('\n✅ 所有測試通過！');
    process.exit(0);
  }
}

runTests();
