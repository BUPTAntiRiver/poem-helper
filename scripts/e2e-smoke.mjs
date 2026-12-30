#!/usr/bin/env node
import { existsSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:5173/';
const outputDir = process.env.SCREENSHOT_DIR || '/tmp/shiyun-screenshots';
const chromeCandidates = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean);
const executablePath = chromeCandidates.find((candidate) => existsSync(candidate));
if (!executablePath) throw new Error('未找到 Chrome。请用 CHROME_PATH 指定浏览器可执行文件。');

mkdirSync(outputDir, { recursive: true });
const browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox'] });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  deviceScaleFactor: 1,
  locale: 'zh-CN',
  permissions: ['clipboard-read', 'clipboard-write'],
});
const page = await context.newPage();
const consoleErrors = [];
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text());
});
page.on('pageerror', (error) => consoleErrors.push(error.message));

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

await page.goto(baseUrl, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);

assert((await page.locator('input.char-input').count()) === 20, '默认五言绝句应显示 20 个字格');
assert((await page.locator('.verdict-card h2').textContent())?.includes('格律稳当'), '示例应通过校验');
assert((await page.locator('input[aria-label="诗词题目"]').inputValue()) === '登鹳雀楼', '示例题目应载入');
assert((await page.locator('select[aria-label="选择韵书"]').inputValue()) === 'pingshui', '诗体默认应使用平水韵');
assert((await page.locator('.actual-rhyme').allTextContents()).join('|') === '十一尤|十一尤', '两个韵脚应显示十一尤');

await page.screenshot({ path: `${outputDir}/desktop-home.png`, fullPage: true });

// 纯文本直接显示在页面内，可复制，不触发文件下载。
await page.getByRole('button', { name: '纯文本', exact: true }).click();
const expectedPlainText = '登鹳雀楼\n\n白日依山尽，黄河入海流。\n欲穷千里目，更上一层楼。\n';
const plainTextOutput = page.locator('.plain-text-output');
assert((await plainTextOutput.inputValue()) === expectedPlainText, '纯文本窗口应实时显示题目、分联和正文');
await page.screenshot({ path: `${outputDir}/desktop-plain-text.png`, fullPage: true });
await page.getByRole('button', { name: '复制全文', exact: true }).click();
await page.getByRole('button', { name: '已复制全文', exact: true }).waitFor();
assert((await page.evaluate(() => navigator.clipboard.readText())) === expectedPlainText, '复制全文应把纯文本写入剪贴板');
await page.getByRole('button', { name: '关闭纯文本窗口' }).click();

// 点击韵脚，直接展开十一尤的可选字，并可点字替换韵脚。
const firstRhymeFoot = page.locator('input.char-input').nth(9);
await firstRhymeFoot.click();
const candidatePanel = page.locator('.rhyme-suggestions.is-active');
assert((await candidatePanel.textContent())?.includes('十一尤'), '点击韵脚应显示该字所属韵部');
const candidateQiu = candidatePanel.getByRole('button', { name: '填入“秋”', exact: true });
await candidateQiu.waitFor();
await candidateQiu.click();
assert((await firstRhymeFoot.inputValue()) === '秋', '点击同韵字应直接替换当前韵脚');
assert((await page.locator('.verdict-card h2').textContent())?.includes('格律稳当'), '同韵字替换后仍应合律');
await page.screenshot({ path: `${outputDir}/desktop-rhyme-candidates.png`, fullPage: true });

// 替换末字，检验即时定位：楼（十一尤）改为峰（二冬）应被标为出韵。
const lastCell = page.locator('input.char-input').nth(19);
await lastCell.click();
await lastCell.press('Backspace');
assert((await lastCell.inputValue()) === '', '退格应清空当前格');
await lastCell.pressSequentially('峰');
assert((await lastCell.inputValue()) === '峰', '输入汉字后字格应显示该字');
assert((await page.locator('.issue-item').first().textContent())?.includes('出韵'), '不同韵部应即时报告出韵');
assert((await page.locator('.issue-item').first().textContent())?.includes('十一尤'), '出韵说明应包含首韵韵部');
assert((await page.locator('.issue-item').first().textContent())?.includes('二冬'), '出韵说明应包含实际韵部');
await page.screenshot({ path: `${outputDir}/desktop-rhyme-error.png`, fullPage: true });

// 标点直接修改，且不改变格律结论。
const punctuation = page.locator('select[aria-label="第 1 句标点"]');
await punctuation.selectOption('？');
assert((await punctuation.inputValue()) === '？', '句末标点应可修改为问号');

// 切到词体，默认铺开浣溪沙并自动推荐词林正韵。
await page.getByRole('tab', { name: '词', exact: true }).click();
assert((await page.locator('input.char-input').count()) === 42, '浣溪沙应铺开 42 个字格');
assert((await page.locator('select[aria-label="选择韵书"]').inputValue()) === 'cilin', '切到词体应推荐词林正韵');

// 苏幕遮使用范仲淹正体，双调六十二字。
await page.locator('select[aria-label="选择词牌"]').selectOption('苏幕遮');
assert((await page.locator('input.char-input').count()) === 62, '苏幕遮应铺开 62 个字格');
assert((await page.locator('.paper-topline').textContent())?.includes('双调六十二字'), '苏幕遮应显示正体字数说明');
await page.screenshot({ path: `${outputDir}/desktop-sumuzhe.png`, fullPage: true });

// 切换清平乐，再用导入窗口铺入整首例词。
await page.locator('select[aria-label="选择词牌"]').selectOption('清平乐');
assert((await page.locator('input.char-input').count()) === 46, '清平乐应铺开 46 个字格');
await page.getByRole('button', { name: '导入诗稿' }).click();
const qingpingyue = '禁庭春昼，莺羽披新绣。百草巧求花下斗，只赌珠玑满斗。日晚却理残妆，御前闲舞霓裳。谁道腰肢窈窕，折旋笑得君王。';
await page.locator('.import-dialog textarea').fill(qingpingyue);
await page.getByRole('button', { name: '铺入字格' }).click();
assert((await page.locator('input.char-input').nth(0).inputValue()) === '禁', '整首导入应从第一格开始');
assert((await page.locator('input.char-input').nth(45).inputValue()) === '王', '整首导入应填满最后一格');
assert((await page.locator('select[aria-label="第 1 句标点"]').inputValue()) === '，', '导入时应保留原文标点');
assert((await page.locator('.issue-item.issue-error').count()) === 0, '清平乐例词不应有平仄或用韵错误');
await page.screenshot({ path: `${outputDir}/desktop-ci.png`, fullPage: true });

// 回到诗体，验证自动跳格、方向键/退格移动与清空。
await page.getByRole('tab', { name: '诗', exact: true }).click();
assert((await page.locator('input.char-input').count()) === 20, '切回诗体应恢复五言绝句');
assert((await page.locator('select[aria-label="选择韵书"]').inputValue()) === 'pingshui', '切回诗体应推荐平水韵');
await page.getByRole('button', { name: '清空', exact: true }).click();

// 一格一次输入多个字时，从当前格起依次顺延，不覆盖顺延范围之外的内容。
const firstCell = page.locator('input.char-input').nth(0);
await firstCell.click();
await page.keyboard.insertText('白日依山尽');
assert((await page.locator('input.char-input').evaluateAll((inputs) => inputs.slice(0, 5).map((input) => input.value).join(''))) === '白日依山尽', '一格输入多字应从当前格依次顺延');
assert((await page.locator('input.char-input').nth(5).evaluate((element) => element === document.activeElement)), '多字顺延后光标应落在下一个空格');
await firstCell.click();
assert(await firstCell.evaluate((element) => element.selectionStart === 1), '重新进入已有字格时光标应位于字末');
await page.keyboard.insertText('天地');
assert((await page.locator('input.char-input').evaluateAll((inputs) => inputs.slice(0, 5).map((input) => input.value).join(''))) === '天地依山尽', '已有字格多字输入应替换当前格并保留后续字格');
assert((await page.locator('input.char-input').nth(2).evaluate((element) => element === document.activeElement)), '已有字格多字顺延后应聚焦下一个未改动字格');

await page.getByRole('button', { name: '清空', exact: true }).click();
await firstCell.click();
await firstCell.pressSequentially('白');
assert((await page.locator('input.char-input').nth(1).evaluate((element) => element === document.activeElement)), '填入一字后应自动跳到下一格');
await page.keyboard.press('Backspace');
assert((await page.locator('input.char-input').nth(0).evaluate((element) => element === document.activeElement)), '空格退格应回到上一格');
const caretAtEnd = await firstCell.evaluate((element) => element.selectionStart === 1 && element.selectionEnd === 1);
assert(caretAtEnd, '退格回到已有字格时光标应在字的右侧');
await page.keyboard.type('青');
assert((await firstCell.inputValue()) === '青', '光标在字末时直接输入应替换原字');
assert((await page.locator('input.char-input').nth(1).evaluate((element) => element === document.activeElement)), '替换后应自动跳到下一格');
await page.keyboard.press('ArrowLeft');
assert(await firstCell.evaluate((element) => element === document.activeElement && element.selectionStart === 1 && element.selectionEnd === 1), '方向键进入已有字格时光标应在字的右侧');
await page.keyboard.press('Backspace');
assert((await firstCell.inputValue()) === '', '已填格退格应清空该字');

// 手机宽度：无横向溢出，字格与主面板仍完整可见。
const mobile = await context.newPage();
await mobile.setViewportSize({ width: 390, height: 844 });
await mobile.goto(baseUrl, { waitUntil: 'networkidle' });
await mobile.evaluate(() => document.fonts.ready);
const overflow = await mobile.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
assert(overflow.scrollWidth <= overflow.innerWidth, `手机页出现横向溢出：${JSON.stringify(overflow)}`);
const mobileWidths = await mobile.evaluate(() => {
  const inspector = document.querySelector('.inspector')?.getBoundingClientRect();
  const sections = Array.from(document.querySelectorAll('.inspector-section')).map((node) => node.getBoundingClientRect().width);
  return { inspector: inspector?.width ?? 0, sections };
});
assert(mobileWidths.sections.every((width) => width >= mobileWidths.inspector - 2), '手机检查面板卡片应占满可用宽度');
await mobile.screenshot({ path: `${outputDir}/mobile-home.png`, fullPage: true });

await mobile.setViewportSize({ width: 320, height: 700 });
const narrowOverflow = await mobile.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
assert(narrowOverflow.scrollWidth <= narrowOverflow.innerWidth, `320px 窄屏出现横向溢出：${JSON.stringify(narrowOverflow)}`);

assert(consoleErrors.length === 0, `浏览器控制台出现错误：${consoleErrors.join(' | ')}`);
console.log(`E2E 冒烟检查通过；截图保存在 ${outputDir}`);
await browser.close();
