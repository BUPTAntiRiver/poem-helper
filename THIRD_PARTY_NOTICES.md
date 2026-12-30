# 第三方数据与许可证

拾韵的 `src/data/rhymes.json` 与 `src/data/cipai.json` 是从下列上游数据转换而来的衍生数据文件。转换只做字段归一、去重、截取常用词牌、补入缺韵和默认句读，不改变原数据的开源许可。

## chinese_word_rhyme

- 项目：<https://github.com/charlesix59/chinese_word_rhyme>
- 固定提交：`ff0e9c13fb037c43e0eaa5dc929c0fe4fa2ffb18`
- 使用文件：`data/Pingshui_Rhyme.json`、`data/Cilin_Rhyme.json`、`data/Xinyun_Rhyme.json`、`data/Ci_Tunes.json`
- 仓库声明许可证：MIT

```text
MIT License

Copyright (c) 2023 Charles 闵

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## pingshui_rhyme

- 项目：<https://github.com/rbnyng/pingshui_rhyme>
- 固定提交：`0d6b05a932ff1828d8403e7a0de67dd1f6bd81d0`
- 使用文件：`pingshui_rhyme/data/organized_ping_ze_rhyme_dict.json`
- 用途：核对平水韵韵部数量，并补齐上游简体表缺失的“上声三讲”字表。
- 仓库声明许可证：MIT

```text
MIT License

Copyright (c) 2024 rbnyng

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

上游项目所列韵书参考了 Wikisource 的《平水韵》《词林正韵》等传统韵书整理成果，词谱参考《钦定词谱》。如发现具体字读、韵部或句式归属有误，欢迎按 [CONTRIBUTING.md](CONTRIBUTING.md) 提交可核查的来源与测试。
