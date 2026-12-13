# 豆格 Douge

[**在线试用豆格**](https://terrybuilds.github.io/douge/) · [图文教程](docs/GUIDE.md) · [反馈问题](https://github.com/Terrybuilds/douge/issues)

把照片做成一张能照着拼的图纸。选好板子和色卡，逐格修改，再导出带色号、坐标和用量的 PNG。

**无需注册，图片在本机处理。** 下载 [index.html](index.html) 后，用现代浏览器打开即可。源码和色卡都在这一个文件里，离线也能使用。

![豆格桌面界面，一只系红领巾的橘猫和 12 色用豆清单](docs/desktop.png)

[高清示例图纸](docs/cat.png) · [示例用量表](docs/cat.csv) · [可编辑示例工程](docs/cat.douge)

## 第一次试用

1. 点「导入照片」，也可以直接拖入图片或粘贴截图。第一次打开时能看到内置的橘猫示例。
2. 选一块板、四块板或自定义宽高。照片会按图纸比例居中裁切。
3. 选手上的豆子品牌。点「色号」查看每一格，想改细节就用画笔、取色或擦除。
4. 在「移动」模式点一个色块，只看这一色。拼完后勾选右侧的方框。
5. 点「导出图纸」保存 PNG、CSV 或可继续编辑的工程。**刷新和关闭前请保存工程。**

## 功能

| 功能 | 范围 |
| --- | --- |
| 图纸尺寸 | 宽、高分别 1–116 格。29 × 29 和 58 × 58 为快捷预设 |
| 自动配色 | 2–32 色为上限，可手动补到 48 色。相近颜色会合并 |
| 颜色来源 | MARD 221、优肯 Artkal M 221、照片原色。品牌色卡各有 220 个不透明色号可选 |
| 修图 | 单格点涂、连续画线、吸色、擦除、按笔撤销与重做、透明背景留空 |
| 看图 | 双指缩放、拖动、按色号高亮。每 5 格加深网线，每 29 格分板 |
| 记录进度 | 按色号勾选，按已拼颗数算进度。修改图纸后，只重置涉及的颜色 |
| 导出 | PNG 图纸、CSV 清单、可重新导入的 `.douge` 工程 |

## 色卡与隐私

MARD 采用社区整理的参考色值。优肯 M 系列使用品牌 RGB 表中的不透明颜色。H1 和 MH1 是透明豆，不参与自动选色。屏幕颜色、不同批次和实物观感可能有差异，买豆时请核对品牌及实物色卡。「照片原色」中的 P1、P2 等是单张图内的编号。

网页没有外部脚本、分析统计、远程模型或上传接口。工程只保存图纸数据和进度，不包含原始照片。图纸本身仍可能让人认出照片内容，分享前请留意。网页由第三方托管时，访问网页可能产生常规访问日志。

## 源码与测试

打开发布包的 `index.html` 就能用，无需安装 Node.js。改代码时请使用 Node.js 18 或以上版本。

```sh
node build.mjs
node --test tests/engine.test.mjs
node build.mjs --check
```

| 文件 | 内容 |
| --- | --- |
| [src/template.html](src/template.html) | HTML、样式、原生对话框和导出面板 |
| [src/engine.js](src/engine.js) | 图片采样、Oklab 配色、计数和工程校验 |
| [src/palettes.json](src/palettes.json) | 色号、HEX 和上游数据版本 |
| [src/draw.js](src/draw.js) | 画布、桌面与移动布局、点击区域 |
| [src/actions.js](src/actions.js) | 画笔、勾选、高亮、撤销和重做 |
| [src/app.js](src/app.js) | 本地文件、触控、键盘和原生按钮 |
| [src/export.js](src/export.js) | 图纸、清单和工程还原 |
| [src/example.js](src/example.js) | 内置的「晴天小橘」示例 |

界面图由应用的 Canvas 绘制代码导出。可选的 [重绘脚本](tests/render.cjs) 使用 `@napi-rs/canvas` 和本地中文字体。运行应用与核心测试均无需这个绘图库。适配情况见[验证记录](docs/TESTING.md)。

## 在 GitHub Pages 使用

把本目录里的文件放在仓库根目录，确保入口是 `index.html`。在仓库 Settings → Pages 选择 Deploy from a branch，选择包含入口文件的分支和 `/ (root)`，保存后等待发布完成。没有构建和后端服务要求。详见 [GitHub Pages 官方文档](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)。

## 参与改进

欢迎提交复现步骤、设备和浏览器版本，以及不含个人信息的小样。提交色卡更正时，请附可核对的品牌、系列和公开来源。

**特里智办** · 使用 AI 辅助开发。代码和项目内置示例按 [MIT](LICENSE) 许可发布。色卡来自 [HansBug / pindou-color-data](https://github.com/HansBug/pindou-color-data)，请保留[数据许可与来源](THIRD_PARTY_NOTICES.md)。
