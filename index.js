/**
 * Novel Crawler - 多站點小說爬蟲
 * 
 * 功能:
 * 1. 爬取全部章節
 * 2. 支持多頁章節（自動爬取所有分頁）
 * 3. 章節自動排序
 * 4. 支持多個小說網站
 * 
 * 作者：王阳
 * 版本：2.0.0
 */

const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

// 站點適配器配置
const siteAdapters = {
  '00shu': {
    name: '00 小說網',
    patterns: ['00shu.la', '00shu.com'],
    catalogUrl: (bookUrl) => {
      // 從 book URL 轉換為目錄 URL
      const match = bookUrl.match(/\/book\/(\d+)\/?/);
      if (match) {
        const bookId = match[1];
        return `https://www.00shu.la/${bookId.substring(0, 3)}/${bookId}/`;
      }
      return bookUrl;
    },
    selectors: {
      title: 'h1',
      chapterList: '#list a',
      chapterContent: '#content',
      nextChapter: null,
      hasMultiPage: false
    },
    sortChapters: 'auto' // auto, asc, desc
  },
  'qqxsw': {
    name: 'QQ 閱讀書城',
    patterns: ['qqxsw.com', 'qqxsww.com'],
    catalogUrl: (bookUrl) => bookUrl,
    selectors: {
      title: '#info h1',
      chapterList: '#list dl dd a',
      chapterContent: '#content',
      nextChapter: null,
      hasMultiPage: false
    },
    sortChapters: 'asc'
  }
};

class NovelCrawler {
  constructor() {
    this.currentAdapter = null;
    this.baseUrl = '';
    this.catalogUrl = '';
    this.browser = null;
    this.page = null;
  }

  // 初始化瀏覽器
  async init() {
    if (!this.browser) {
      console.log('🚀 啟動瀏覽器...');
      this.browser = await puppeteer.launch({
        headless: 'new',
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-gpu',
          '--window-size=1920,1080'
        ]
      });
      this.page = await this.browser.newPage();
      await this.page.setViewport({ width: 1920, height: 1080 });
      await this.page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36');
    }
  }

  // 關閉瀏覽器
  async close() {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
      this.page = null;
      console.log('瀏覽器已關閉');
    }
  }

  // 檢測站點
  detectAdapter(url) {
    for (const [key, adapter] of Object.entries(siteAdapters)) {
      if (adapter.patterns.some(pattern => url.includes(pattern))) {
        this.currentAdapter = adapter;
        console.log(`✓ 檢測到站點：${adapter.name}`);
        return adapter;
      }
    }
    throw new Error(`不支持的站點：${url}\n支持的站點：${Object.keys(siteAdapters).join(', ')}`);
  }

  // 獲取目錄 URL
  getCatalogUrl(bookUrl) {
    if (this.currentAdapter.catalogUrl) {
      return this.currentAdapter.catalogUrl(bookUrl);
    }
    return bookUrl;
  }

  // 獲取網頁內容（帶重試機制）
  async fetchPage(url, waitTime = 2000, retries = 3) {
    await this.init();
    
    let lastError = null;
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        if (attempt > 1) {
          console.log(`    重試第 ${attempt} 次...`);
          await this.sleep(3000 * attempt); // 遞增等待時間
        }
        
        console.log(`  加載頁面：${url}`);
        await this.page.goto(url, {
          waitUntil: 'domcontentloaded',
          timeout: 30000
        });
        await this.sleep(waitTime);
        
        // 檢查是否被反爬蟲
        const pageContent = await this.page.content();
        if (pageContent.includes('安全驗證') || pageContent.includes('Cloudflare')) {
          throw new Error('觸發反爬蟲機制');
        }
        
        const cheerio = require('cheerio');
        return cheerio.load(pageContent);
      } catch (error) {
        lastError = error;
        console.log(`    失敗：${error.message}`);
        if (attempt < retries) {
          await this.sleep(2000);
        }
      }
    }
    
    throw new Error(`頁面加載失敗（已重試${retries}次）: ${lastError.message}`);
  }

  // 提取小說信息
  async getNovelInfo(url) {
    const $ = await this.fetchPage(url, 3000);
    const title = $(this.currentAdapter.selectors.title).first().text().trim();
    
    if (!title) {
      throw new Error('無法提取小說標題');
    }

    console.log(`✓ 小說標題：${title}`);
    return { title, url };
  }

  // 提取章節列表
  async getChapterList(catalogUrl) {
    const $ = await this.fetchPage(catalogUrl, 3000);
    const chapters = [];
    
    $(this.currentAdapter.selectors.chapterList).each((i, elem) => {
      const title = $(elem).text().trim();
      const link = $(elem).attr('href');
      
      // 過濾有效章節
      if (title && link) {
        const isChapter = title.match(/第.*章/) || 
                         title.match(/第.*節/) || 
                         title.match(/第.*回/) ||
                         title.match(/^\d+/) ||
                         link.match(/\/\d+\.html$/);
        
        const isNotChapter = title.match(/^(咕咕咕 | 请假 | 請假 | 休息 | 更新 | 說明 | 公告 | 致歉 | 感謝)$/i) ||
                            title.match(/^(请|請) 假一天$/) ||
                            title === '咕咕咕';
        
        if (isChapter && !isNotChapter) {
          const fullUrl = link.startsWith('http') ? link : new URL(link, catalogUrl).href;
          if (!chapters.find(c => c.url === fullUrl)) {
            chapters.push({ title, url: fullUrl, index: chapters.length });
          }
        }
      }
    });

    // 章節排序
    if (this.currentAdapter.sortChapters === 'asc') {
      chapters.sort((a, b) => {
        const numA = this.extractChapterNumber(a.title);
        const numB = this.extractChapterNumber(b.title);
        return numA - numB;
      });
    } else if (this.currentAdapter.sortChapters === 'desc') {
      chapters.sort((a, b) => {
        const numA = this.extractChapterNumber(a.title);
        const numB = this.extractChapterNumber(b.title);
        return numB - numA;
      });
    }

    console.log(`✓ 提取到 ${chapters.length} 個章節`);
    return chapters;
  }

  // 提取章節編號（用於排序）
  extractChapterNumber(title) {
    // 支持中文數字和阿拉伯數字
    const match = title.match(/第 ([零一二三四五六七八九十百千萬 0-9]+) 章/);
    if (match) {
      return this.chineseToNumber(match[1]);
    }
    const numMatch = title.match(/^(\d+)/);
    if (numMatch) {
      return parseInt(numMatch[1]);
    }
    return 0;
  }

  // 中文數字轉阿拉伯數字
  chineseToNumber(chinese) {
    const charToNum = {
      '零': 0, '一': 1, '二': 2, '三': 3, '四': 4,
      '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10,
      '百': 100, '千': 1000, '萬': 10000
    };
    
    // 如果是阿拉伯數字直接返回
    if (/^\d+$/.test(chinese)) {
      return parseInt(chinese);
    }
    
    // 簡單的中文數字轉換
    let result = 0;
    let temp = 0;
    let section = 0;
    let number = 0;
    
    for (let i = 0; i < chinese.length; i++) {
      const char = chinese[i];
      const num = charToNum[char];
      
      if (num >= 0 && num <= 10) {
        number = num;
      } else if (num === 10) {
        if (number === 0) {
          number = 1;
        }
        temp += number * 10;
        number = 0;
      } else if (num >= 100) {
        if (number === 0) {
          number = 1;
        }
        temp += number * num;
        number = 0;
      }
    }
    
    return temp + number;
  }

  // 提取章節內容（支持多頁）
  async getChapterContent(url) {
    let $ = await this.fetchPage(url, 2000);
    let content = $(this.currentAdapter.selectors.chapterContent).text();
    
    // 如果有多頁，繼續爬取
    if (this.currentAdapter.selectors.nextChapter) {
      let nextPage = $(this.currentAdapter.selectors.nextChapter).attr('href');
      let pageCount = 1;
      
      while (nextPage && pageCount < 10) { // 最多 10 頁
        const nextUrl = nextPage.startsWith('http') ? nextPage : new URL(nextPage, url).href;
        console.log(`    第${pageCount + 1}頁...`);
        
        $ = await this.fetchPage(nextUrl, 1500);
        const nextContent = $(this.currentAdapter.selectors.chapterContent).text();
        content += '\n\n' + nextContent;
        
        nextPage = $(this.currentAdapter.selectors.nextChapter).attr('href');
        pageCount++;
      }
    }
    
    // 清理內容
    content = content
      .replace(/\s+/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    
    return content;
  }

  // 爬取整本小說
  async crawl(bookUrl, outputDir = './output') {
    console.log('\n📖 開始爬取小說...\n');
    
    try {
      // 檢測站點
      this.detectAdapter(bookUrl);
      this.baseUrl = bookUrl;
      this.catalogUrl = this.getCatalogUrl(bookUrl);
      
      console.log(`📚 目錄 URL: ${this.catalogUrl}`);

      // 獲取小說信息
      const novelInfo = await this.getNovelInfo(bookUrl);
      
      // 獲取章節列表
      const chapters = await this.getChapterList(this.catalogUrl);
      
      if (chapters.length === 0) {
        throw new Error('未找到任何章節');
      }

      // 創建輸出目錄
      const safeTitle = novelInfo.title.replace(/[\/\\:*?"<>|]/g, '');
      const outputPath = path.join(outputDir, safeTitle);
      fs.mkdirSync(outputPath, { recursive: true });

      // 準備內容
      const novelContent = [];
      novelContent.push(`小說：${novelInfo.title}`);
      novelContent.push(`來源：${novelInfo.url}`);
      novelContent.push(`爬取時間：${new Date().toISOString()}`);
      novelContent.push(`總章節數：${chapters.length}`);
      novelContent.push('='.repeat(50));
      novelContent.push('');

      // 失敗章節記錄
      const failedChapters = [];
      
      // 爬取章節
      console.log('\n開始下載章節...\n');
      console.log('💡 提示：如遇網站限制，會自動重試並跳過失敗章節\n');
      
      for (let i = 0; i < chapters.length; i++) {
        const chapter = chapters[i];
        const progress = ((i + 1) / chapters.length * 100).toFixed(1);
        
        try {
          process.stdout.write(`\r[${String(i + 1).padStart(3, '0')}/${chapters.length}] ${progress}% - ${chapter.title}   `);
          
          const content = await this.getChapterContent(chapter.url);
          if (content.length > 0) {
            novelContent.push(`${chapter.title}\n\n${content}\n\n`);
          }
          
          // 每 50 章保存一次
          if ((i + 1) % 50 === 0) {
            this.saveToFile(outputPath, novelContent.join('\n'));
            // 保存失敗記錄
            if (failedChapters.length > 0) {
              this.saveFailedList(outputPath, failedChapters);
            }
            console.log('\n  [已保存進度]');
          }
          
          // 動態調整延遲（避免被檢測）
          const delay = 500 + Math.random() * 500; // 500-1000ms 隨機
          await this.sleep(delay);
          
          // 每 100 章額外休息
          if ((i + 1) % 100 === 0) {
            console.log('\n  [休息 5 秒...]');
            await this.sleep(5000);
          }
        } catch (error) {
          console.error(`\n✗ 章節下載失敗：${chapter.title} - ${error.message}`);
          failedChapters.push({
            index: i + 1,
            title: chapter.title,
            url: chapter.url,
            error: error.message
          });
          
          // 連續失敗 5 次，休息更久
          if (failedChapters.length >= 5 && failedChapters.slice(-5).every(f => f.error.includes('CONNECTION'))) {
            console.log('\n⚠️  檢測到連續失敗，休息 30 秒...');
            await this.sleep(30000);
          }
        }
      }

      // 保存最終文件
      this.saveToFile(outputPath, novelContent.join('\n'));
      
      // 保存失敗記錄
      if (failedChapters.length > 0) {
        this.saveFailedList(outputPath, failedChapters);
        console.log(`\n⚠️  有 ${failedChapters.length} 個章節下載失敗，已保存到 failed-chapters.txt`);
      }
      
      console.log(`\n\n✓ 爬取完成！`);
      console.log(`📁 保存位置：${outputPath}.txt`);
      console.log(`📊 總章節：${chapters.length}`);
      console.log(`✅ 成功：${chapters.length - failedChapters.length}`);
      console.log(`❌ 失敗：${failedChapters.length}`);
      
      return {
        title: novelInfo.title,
        chapters: chapters.length,
        failed: failedChapters.length,
        outputPath: `${outputPath}.txt`
      };
    } finally {
      await this.close();
    }
  }

  saveFailedList(outputPath, failedChapters) {
    const content = `失敗章節列表\n生成時間：${new Date().toISOString()}\n總數：${failedChapters.length}\n\n` +
      failedChapters.map((f, i) => `${i + 1}. [${f.index}] ${f.title}\n   URL: ${f.url}\n   錯誤：${f.error}`).join('\n\n');
    fs.writeFileSync(`${outputPath}-failed-chapters.txt`, content, 'utf-8');
  }

  saveToFile(path, content) {
    fs.writeFileSync(`${path}.txt`, content, 'utf-8');
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// CLI 入口
if (require.main === module) {
  const url = process.argv[2];
  
  if (!url) {
    console.log('用法：node index.js <小說 URL>');
    console.log('\n示例:');
    console.log('  node index.js "https://www.00shu.la/book/138679/"');
    console.log('\n支持的站點:');
    Object.values(siteAdapters).forEach(adapter => {
      console.log(`  - ${adapter.name}: ${adapter.patterns.join(', ')}`);
    });
    process.exit(1);
  }

  const crawler = new NovelCrawler();
  crawler.crawl(url)
    .then(result => {
      console.log('\n✅ 任務完成！');
      process.exit(0);
    })
    .catch(error => {
      console.error('\n❌ 錯誤:', error.message);
      process.exit(1);
    });
}

module.exports = NovelCrawler;
