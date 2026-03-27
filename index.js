/**
 * Novel Crawler - 多站點小說爬蟲
 * 使用 Puppeteer 繞過反爬蟲機制，支持多個小說網站
 * 
 * 支持的站點:
 * - 69 書吧 (69shuba.com) - 需通過 Cloudflare 驗證
 * - 起點中文網 (qidian.com)
 * - QQ 閱讀 (m.qidian.com)
 * - QQ 閱讀書城 (qqxsw.com)
 */

const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

// 站點適配器配置 - 使用多種選擇器以提高兼容性
const siteAdapters = {
  '00shu': {
    name: '00 小說網',
    patterns: ['00shu.la', '00shu.com'],
    selectors: {
      title: ['h1', '.book-title', '#book-title', 'title'],
      chapterList: ['#list a', '.chapter-list a', '.catalog-list a'],
      chapterContent: ['#content', '.content', '.chapter-content']
    }
  },
  '69shuba': {
    name: '69 書吧',
    patterns: ['69shuba.com', '69shu.com'],
    selectors: {
      title: ['h1', '.book-title', '#book-title', 'title'],
      chapterList: ['.catalog-list a', '.chapter-list a', '#catalog a', '.list a[href*="/chapter/"]', 'a[href*="/chapter/"]'],
      chapterContent: ['#bookcontent', '.bookcontent', '.content', '#content', '.chapter-content']
    }
  },
  'qidian': {
    name: '起點中文網',
    patterns: ['qidian.com'],
    selectors: {
      title: ['.book-info h1 em', 'h1', '.book-title', 'title'],
      chapterList: ['.chapter-list a', '#chapter-list a', '.catalog-list a', 'a[href*="/chapter/"]'],
      chapterContent: ['.read-content', '.content', '#content', '.chapter-content']
    }
  },
  'qqxsw': {
    name: 'QQ 閱讀書城',
    patterns: ['qqxsw.com', 'qqxsww.com'],
    selectors: {
      title: ['#info h1', 'h1', '.book-title', 'title'],
      chapterList: ['#list dl dd a', '.chapter-list a', '.catalog-list a', 'a[href*="/chapter/"]'],
      chapterContent: ['#content', '.content', '.chapter-content']
    }
  }
};

class NovelCrawler {
  constructor() {
    this.currentAdapter = null;
    this.baseUrl = '';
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
          '--disable-accelerated-2d-canvas',
          '--disable-gpu',
          '--window-size=1920,1080'
        ]
      });
      this.page = await this.browser.newPage();
      
      // 設置視口和 User-Agent
      await this.page.setViewport({ width: 1920, height: 1080 });
      await this.page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36');
      
      // 設置額外的頭信息
      await this.page.setExtraHTTPHeaders({
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8'
      });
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

  // 檢測並選擇合適的站點適配器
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

  // 獲取網頁內容（使用 Puppeteer）
  async fetchPage(url, waitTime = 3000) {
    await this.init();
    
    try {
      console.log(`  加載頁面：${url}`);
      await this.page.goto(url, {
        waitUntil: 'domcontentloaded',
        timeout: 30000
      });
      
      // 等待頁面加載
      await this.sleep(waitTime);
      
      // 獲取頁面 HTML
      const html = await this.page.content();
      const cheerio = require('cheerio');
      return cheerio.load(html);
    } catch (error) {
      if (error.message.includes('timeout')) {
        throw new Error('頁面加載超時，請檢查網絡連接');
      }
      throw new Error(`頁面加載失敗：${error.message}`);
    }
  }

  // 靈活選擇器 - 嘗試多個選擇器直到成功
  selectOne($, selectors) {
    for (const selector of selectors) {
      const elem = $(selector);
      if (elem.length > 0 && elem.text().trim().length > 0) {
        return elem;
      }
    }
    return $();
  }

  // 提取小說信息
  async getNovelInfo(url) {
    const $ = await this.fetchPage(url, 3000);
    const titleElem = this.selectOne($, this.currentAdapter.selectors.title);
    const title = titleElem.first().text().trim();
    
    if (!title) {
      throw new Error('無法提取小說標題，可能 HTML 結構已變化');
    }

    console.log(`✓ 小說標題：${title}`);
    return { title, url };
  }

  // 提取章節列表
  async getChapterList(url) {
    const $ = await this.fetchPage(url, 3000);
    const chapters = [];
    
    // 嘗試多個選擇器
    for (const selector of this.currentAdapter.selectors.chapterList) {
      $(selector).each((i, elem) => {
        const title = $(elem).text().trim();
        const link = $(elem).attr('href');
        
        // 過濾章節鏈接 - 支持中文數字格式（如"第八百一十七章"）和阿拉伯數字
        const isChapter = title.match(/第.*章/) || 
                         title.match(/第.*節/) || 
                         title.match(/第.*回/) ||
                         title.match(/^\d+/) || 
                         link.includes('chapter') || 
                         link.includes('read') ||
                         link.match(/\/\d+\.html$/);
        
        // 排除非章節內容（如"咕咕咕"、"请假"、"更新說明"等）
        const isNotChapter = title.match(/^(咕咕咕 | 请假 | 請假 | 休息 | 更新 | 說明 | 公告 | 致歉 | 感謝)$/i) ||
                            title.match(/^(请|請) 假一天$/) ||
                            title.match(/^(请|請) 假$/) ||
                            (title.length < 3 && !title.match(/第/));
        
        if (title && link && isChapter && !isNotChapter) {
          const fullUrl = link.startsWith('http') ? link : new URL(link, url).href;
          if (!chapters.find(c => c.url === fullUrl)) {
            chapters.push({ title, url: fullUrl });
          }
        }
      });
      
      if (chapters.length > 0) break;
    }

    console.log(`✓ 提取到 ${chapters.length} 個章節`);
    return chapters;
  }

  // 提取章節內容
  async getChapterContent(url) {
    const $ = await this.fetchPage(url, 2000);
    const content = this.selectOne($, this.currentAdapter.selectors.chapterContent);
    
    // 提取文本並清理
    let text = content.text()
      .replace(/\s+/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    return text;
  }

  // 爬取整本小說
  async crawl(novelUrl, outputDir = './output') {
    console.log('\n📖 開始爬取小說...\n');
    
    try {
      // 檢測站點
      this.detectAdapter(novelUrl);
      this.baseUrl = novelUrl;

      // 獲取小說信息
      const novelInfo = await this.getNovelInfo(novelUrl);
      
      // 獲取章節列表
      const chapters = await this.getChapterList(novelUrl);
      
      if (chapters.length === 0) {
        console.log('⚠️  警告：未找到標準章節列表，嘗試使用備用方法...');
        // 可以在這裡添加備用方法
      }

      // 創建輸出目錄
      const safeTitle = novelInfo.title.replace(/[\/\\:*?"<>|]/g, '');
      const outputPath = path.join(outputDir, safeTitle);
      fs.mkdirSync(outputPath, { recursive: true });

      // 爬取章節內容
      const novelContent = [];
      novelContent.push(`小說：${novelInfo.title}\n`);
      novelContent.push(`來源：${novelInfo.url}\n`);
      novelContent.push(`爬取時間：${new Date().toISOString()}\n`);
      novelContent.push('='.repeat(50) + '\n\n');

      if (chapters.length > 0) {
        console.log('\n開始下載章節...\n');
        
        for (let i = 0; i < chapters.length; i++) {
          const chapter = chapters[i];
          const progress = ((i + 1) / chapters.length * 100).toFixed(1);
          
          try {
            process.stdout.write(`\r[${progress}%] 下載：${chapter.title}   `);
            
            const content = await this.getChapterContent(chapter.url);
            if (content.length > 0) {
              novelContent.push(`${chapter.title}\n\n${content}\n\n`);
            }
            
            // 每 10 章保存一次，防止丟失
            if ((i + 1) % 10 === 0) {
              this.saveToFile(outputPath, novelContent.join(''));
            }
            
            // 避免請求過快
            await this.sleep(500);
          } catch (error) {
            console.error(`\n✗ 章節下載失敗：${chapter.title} - ${error.message}`);
            novelContent.push(`${chapter.title}\n\n[下載失敗：${error.message}]\n\n`);
          }
        }
      }

      // 保存最終文件
      this.saveToFile(outputPath, novelContent.join(''));
      
      console.log(`\n\n✓ 爬取完成！`);
      console.log(`📁 保存位置：${outputPath}.txt`);
      
      return {
        title: novelInfo.title,
        chapters: chapters.length,
        outputPath: `${outputPath}.txt`
      };
    } finally {
      await this.close();
    }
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
    console.log('  node index.js https://www.69shuba.com/book/58960.htm');
    console.log('  node index.js https://www.qidian.com/book/123456');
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
