#!/usr/bin/env node
/**
 * 从固定版本的上游开源数据生成本项目自用的精简数据。
 *
 * 默认读取 POEM_DATA_DIR（或 /tmp）中的 JSON；文件不存在时再从 GitHub 下载。
 * 上游文件与许可证信息见 THIRD_PARTY_NOTICES.md。
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'src', 'data');
const sourceDir = process.env.POEM_DATA_DIR || join(tmpdir(), 'shiyun-upstream-data');

const CHARLES_COMMIT = 'ff0e9c13fb037c43e0eaa5dc929c0fe4fa2ffb18';
const RBNYNG_COMMIT = '0d6b05a932ff1828d8403e7a0de67dd1f6bd81d0';
const sourceUrls = {
  pingshui: `https://raw.githubusercontent.com/charlesix59/chinese_word_rhyme/${CHARLES_COMMIT}/data/Pingshui_Rhyme.json`,
  cilin: `https://raw.githubusercontent.com/charlesix59/chinese_word_rhyme/${CHARLES_COMMIT}/data/Cilin_Rhyme.json`,
  xinyun: `https://raw.githubusercontent.com/charlesix59/chinese_word_rhyme/${CHARLES_COMMIT}/data/Xinyun_Rhyme.json`,
  cipai: `https://raw.githubusercontent.com/charlesix59/chinese_word_rhyme/${CHARLES_COMMIT}/data/Ci_Tunes.json`,
  pingshuiCheck: `https://raw.githubusercontent.com/rbnyng/pingshui_rhyme/${RBNYNG_COMMIT}/pingshui_rhyme/data/organized_ping_ze_rhyme_dict.json`,
};

async function loadJson(key) {
  const localNames = {
    pingshui: 'Pingshui_Rhyme.json',
    cilin: 'Cilin_Rhyme.json',
    xinyun: 'Xinyun_Rhyme.json',
    cipai: 'Ci_Tunes.json',
    pingshuiCheck: 'pingshui_rb.json',
  };
  const localPath = join(sourceDir, localNames[key]);
  let raw;
  try {
    raw = await readFile(localPath, 'utf8');
  } catch {
    const response = await fetch(sourceUrls[key]);
    if (!response.ok) throw new Error(`下载 ${key} 失败：HTTP ${response.status}`);
    raw = await response.text();
  }
  return JSON.parse(raw);
}

const unique = (chars) => [...new Set(chars)];

function buildPingshui(raw, checkRaw) {
  const sectionNames = {
    上平声部: '上平声',
    下平声部: '下平声',
    上声部: '上声',
    去声部: '去声',
    入声部: '入声',
  };
  const groups = [];
  for (const [sourceSection, rhymes] of Object.entries(raw)) {
    const section = sectionNames[sourceSection];
    const tone = sourceSection.includes('平声') ? '平' : '仄';
    for (const [sourceName, chars] of Object.entries(rhymes)) {
      const short = sourceName.replace(/^入声/, '');
      groups.push({
        id: `${section}·${short}`,
        label: `${section}·${short}`,
        short,
        entries: [{ tone, section, chars: unique(chars) }],
      });
    }
  }

  // 上游简体表漏了「三讲」；用 MIT 许可的繁体表补齐，并保留简繁两种写法。
  const upstreamCheck = checkRaw?.ze?.['上聲部']?.['上聲三講'];
  if (!Array.isArray(upstreamCheck) || upstreamCheck.length === 0) {
    throw new Error('平水韵核对数据缺少上聲三講');
  }
  const sanjiang = {
    id: '上声·三讲',
    label: '上声·三讲',
    short: '三讲',
    entries: [
      {
        tone: '仄',
        section: '上声',
        chars: unique(['讲', '港', '棒', '蚌', '项', '缿', '玤', '傋', '耩', ...upstreamCheck]),
      },
    ],
  };
  const insertion = groups.findIndex((group) => group.id === '上声·二肿');
  groups.splice(insertion + 1, 0, sanjiang);
  if (groups.length !== 106) throw new Error(`平水韵应有 106 韵，实际 ${groups.length}`);
  return {
    name: '平水韵',
    fullName: '平水韵（106 韵）',
    unit: '韵',
    description: '传统近体诗用韵，按平、上、去、入四声分韵。',
    groups,
  };
}

function buildCilin(raw) {
  const groups = Object.entries(raw).map(([name, sections]) => ({
    id: name,
    label: name,
    short: name,
    entries: Object.entries(sections).map(([section, chars]) => ({
      tone: section === '平声' ? '平' : '仄',
      section,
      chars: unique(chars),
    })),
  }));
  if (groups.length !== 19) throw new Error(`词林正韵应有 19 部，实际 ${groups.length}`);
  return {
    name: '词林正韵',
    fullName: '词林正韵（19 部）',
    unit: '部',
    description: '传统词韵，平仄可同部相押，入声另立五部。',
    groups,
  };
}

function buildXinyun(raw) {
  const groups = Object.entries(raw).map(([name, sections]) => ({
    id: name,
    label: name,
    short: name,
    entries: Object.entries(sections).map(([section, chars]) => ({
      tone: section,
      section,
      chars: unique(chars),
    })),
  }));
  if (groups.length !== 14) throw new Error(`中华新韵应有 14 韵，实际 ${groups.length}`);
  return {
    name: '中华新韵',
    fullName: '中华新韵（十四韵）',
    unit: '韵',
    description: '以普通话读音分部的现代诗韵，适合新声新韵创作。',
    groups,
  };
}

// 从《钦定词谱》数据中选出的常用正体。第二项是各阕所含句段数。
const cipaiSelection = [
  ['忆江南', 0, [5]],
  ['如梦令', 0, [7]],
  ['长相思', 0, [4, 4]],
  ['清平乐', 0, [4, 4]],
  ['苏幕遮', 0, [7, 7]],
  ['浣溪沙', 0, [3, 3]],
  ['卜算子', 0, [4, 4]],
  ['鹧鸪天', 0, [4, 5]],
  ['临江仙', 5, [5, 5]],
  ['蝶恋花', 0, [5, 5]],
  ['一剪梅', 0, [6, 6]],
  ['青玉案', 0, [7, 6]],
  ['水调歌头', 0, [9, 10]],
  ['满江红', 0, [11, 11]],
  ['念奴娇', 0, [10, 10]],
];

const rhymeMarkers = new Set(['韵', '叠', '叶']);
const validTones = new Set(['平', '仄', '中']);

function buildCipai(raw) {
  return cipaiSelection.map(([name, index, stanzaCounts]) => {
    const entry = raw[name];
    const format = entry?.formats?.[index];
    if (!format) throw new Error(`词谱缺少 ${name} #${index}`);
    const rawSegments = [];
    let buffer = '';
    let rhythm = '句';
    for (const slot of format.tunes) {
      if (!validTones.has(slot.tune)) throw new Error(`${name} 出现未知平仄「${slot.tune}」`);
      buffer += slot.tune;
      if (slot.rhythm) {
        rhythm = slot.rhythm;
        rawSegments.push({ tones: buffer, marker: rhythm, rhyme: rhymeMarkers.has(rhythm) });
        buffer = '';
      }
    }
    if (buffer) throw new Error(`${name} 末尾有未标记句读的字`);
    if (rawSegments.length !== stanzaCounts.reduce((sum, count) => sum + count, 0)) {
      throw new Error(`${name} 句段数与分阕配置不符`);
    }
    const stanzas = [];
    let cursor = 0;
    for (const count of stanzaCounts) {
      const stanza = rawSegments.slice(cursor, cursor + count).map((segment, segmentIndex) => ({
        tones: segment.tones,
        rhyme: segment.rhyme,
        marker: segment.marker,
        punctuation: segment.marker === '读' ? '、' : segmentIndex === count - 1 ? '。' : '，',
      }));
      stanzas.push(stanza);
      cursor += count;
    }
    return {
      id: name,
      name,
      author: format.author || '',
      summary: format.sketch || '',
      stanzas,
    };
  });
}

async function main() {
  await mkdir(outDir, { recursive: true });
  const [pingshuiRaw, cilinRaw, xinyunRaw, cipaiRaw, pingshuiCheck] = await Promise.all([
    loadJson('pingshui'),
    loadJson('cilin'),
    loadJson('xinyun'),
    loadJson('cipai'),
    loadJson('pingshuiCheck'),
  ]);
  const rhymes = {
    pingshui: buildPingshui(pingshuiRaw, pingshuiCheck),
    cilin: buildCilin(cilinRaw),
    xinyun: buildXinyun(xinyunRaw),
  };
  const cipai = buildCipai(cipaiRaw);
  await writeFile(join(outDir, 'rhymes.json'), JSON.stringify(rhymes));
  await writeFile(join(outDir, 'cipai.json'), JSON.stringify(cipai));
  console.log(`已生成 ${Object.keys(rhymes).length} 部韵书、${cipai.length} 个词牌。`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
