# Chrome Extension Template

MV3 の最小テンプレートです。`gpt-code-saver-extension` で実際に回した Playwright 運用の知見をベースに、`Codex` が追いやすい構造化ログ、テスト資産の分離、証跡保存を最初から含めています。

## 目的

このテンプレートは、完成済みの実用拡張を提供するものではなく、Chrome 拡張を安全に開発し始めるための土台です。主な目的は次の 3 つです。

- `popup`、`background`、`content script` の接続確認
- Playwright からの自動実行と証跡回収
- `Codex` が画面を直接見なくても追える構造化ログの保存

つまり、「拡張の最小機能を持ったデバッグ可能な開発テンプレート」を最初に作り、ここから本来の機能へ差し替えていく前提です。

## 構成

- `extension/`: 拡張本体
- `tests/e2e/`: Playwright の E2E spec
- `tests/fixtures/`: content script を当てる固定ページ
- `tests/helpers/`: E2E 共通ヘルパー
- `tests/tools/`: fixture サーバや Playwright 実行ラッパー
- `tests/artifacts/`: テスト実行時に証跡を保存する出力先
- `tests/playwright.config.js`: 実際の Playwright 設定

```text
chrome-extension-template/
├── extension/
├── tests/
│   ├── artifacts/
│   ├── e2e/
│   ├── fixtures/
│   ├── helpers/
│   ├── tools/
│   └── playwright.config.js
├── package.json
└── playwright.config.js
```

ルートの [playwright.config.js](/mnt/c/_Codex/chrome-extension-template/playwright.config.js) は、`tests/playwright.config.js` を読むだけの薄い入口です。実運用のテスト資産は `tests/` 配下へ閉じ込めます。

## セットアップ

事前に必要なもの:

- `Node.js` と `npm`
- Playwright が管理する `Chromium`
- Linux / WSL では、Playwright Chromium が要求する共有ライブラリ

標準セットアップ:

```bash
npm install
npx playwright install chromium
```

### Linux / WSL の補助ライブラリ

Ubuntu / WSL で `libnspr4.so`、`libnss3.so`、`libasound.so.2` などが不足して Playwright Chromium が起動できない場合があります。

まずはシステム側へ入れられるなら、通常のパッケージで解決するのが基本です。

```bash
sudo apt-get update
sudo apt-get install -y libnspr4 libnss3 libasound2 || sudo apt-get install -y libnspr4 libnss3 libasound2t64
```

システムへ入れたくない場合は、必要な `.deb` を取得してローカル展開しても動きます。

```bash
mkdir -p .local-libs
apt download libnspr4 libnss3 libasound2 || apt download libnspr4 libnss3 libasound2t64
dpkg-deb -x libnspr4_*.deb .local-libs
dpkg-deb -x libnss3_*.deb .local-libs
dpkg-deb -x libasound2*.deb .local-libs
```

このテンプレートの [tests/tools/run-playwright.js](/mnt/c/_Codex/chrome-extension-template/tests/tools/run-playwright.js) は、次の順でライブラリ配置を自動検出します。

- `tests/.local-libs/usr/lib/x86_64-linux-gnu`
- `.local-libs/usr/lib/x86_64-linux-gnu`

## 実行

```bash
npm run test:e2e
```

`npm run test:e2e` は `tests/tools/run-playwright.js` 経由で Playwright を起動します。Linux / WSL では `tests/.local-libs/usr/lib/x86_64-linux-gnu` を優先し、なければ従来配置の `.local-libs/usr/lib/x86_64-linux-gnu` も見に行って `LD_LIBRARY_PATH` を自動で補います。

```bash
npm run test:e2e
```

ヘッド付きで確認する場合:

```bash
npm run test:e2e:headed
```

## 手動確認

1. 別ターミナルで `npm run serve:fixtures` を起動する
1. Chrome で `chrome://extensions` を開く
2. デベロッパーモードを有効化する
3. `extension/` を「パッケージ化されていない拡張機能を読み込む」で読み込む
4. `http://127.0.0.1:3100/page.html` を開く
5. ポップアップを開いて `Ping Content Script` を押す

Playwright から拡張付き persistent context を起動できない環境では、E2E は異常終了ではなくスキップ理由を明示します。これは `gpt-code-saver-extension` で環境差分を吸収するために使っていたやり方をテンプレートへ落としたものです。

## 収集される証跡

- `tests/artifacts/extension-smoke/console/*.log`
- `tests/artifacts/extension-smoke/state/*.json`
- `tests/artifacts/extension-smoke/dom/*.html`
- `tests/artifacts/extension-smoke/screenshots/*.png`
- `tests/artifacts/extension-smoke/traces/*.zip`

構造化ログは `chrome.storage.local` の `codexDebugLog` に保存され、Playwright がテスト後に吸い出します。

## このテンプレートで今できること

- fixture ページ上の `data-codex-target` 要素を content script が収集する
- popup から active tab に対して再スキャンを依頼する
- background が状態確認用メッセージに応答する
- 各レイヤーの処理結果を `chrome.storage.local` に記録する
- Playwright が screenshot、trace、DOM、storage dump を `tests/artifacts/` に保存する
