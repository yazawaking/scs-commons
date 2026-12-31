# SCS Commons（SCSコモンズ）

> **日本のサプライチェーン防衛は、不安を煽る高額コンサルの食い物ではなく、すべての企業がアクセスできる「共有財（コモンズ）」であるべきだ。**

- **公開Webツール（PC・スマホ対応 / 無料・登録不要）**：**https://yazawaking.github.io/scs-commons/**

`SCS Commons` は、経済産業省・内閣官房およびIPA（情報処理推進機構）が推進する **「サプライチェーン強化に向けたセキュリティ対策評価制度（SCS評価制度）」** において、中小企業が高額なコンサル費用を払うことなく、**完全無料**で実質的なセキュリティ強化・社内規程整備・★3取得準備（および2027年3月申請開始に合わせた**登録セキスペによる無料★3確認・署名**）まで一気通貫で完結できるデジタル公共財（Digital Public Goods）オープンソースプロジェクトです。

---

## 運営・監修者（発起人）

- **中川 紘輔（ナカガワ コウスケ）**
- **保有資格**：情報処理安全確保支援士（登録セキスペ・登録番号：第029779号）
- **略歴・運営趣旨**：2021年東京大学工学部卒、2023年東京大学大学院情報理工学系研究科電子情報学専攻修了、修士（情報理工学）。日系大手企業の情報システム部門でセキュリティ対策業務に従事。「日本のサイバーセキュリティを向上させたい」という志から、営業電話・製品販売・有償コンサル勧誘を一切行わない個人発の公益プロジェクトとして無償公開しています。

---

## 4つのプロジェクト憲章（Manifesto）

1. **「書類代」ではなく「本当の守り」に予算を回そう（No More FUD Tax）**  
   中小企業の貴重な資金は、ガイドラインを解読してExcelを埋める100万円のコンサル代ではなく、多要素認証（MFA）・分離バックアップ・パッチ管理という「本当に会社を守る対策」に使われるべきである。
2. **ハリボテの★3は1社も作らない（Higher Assurance than Paid Paperwork）**  
   口頭ヒアリングと作文代行で審査だけ通すツールは作らない。論理矛盾ゼロの機械検証と急所の設定証跡確認を組み合わせ、「有償コンサル以上の実効防御水準を、完全無料で達成する」ことで日本の産業基盤を底上げする。
3. **ゼロ知識・機密非保持・永久無料（Zero-Knowledge Public Good）**  
   簡易チェック・規程作成はブラウザ内完結（外部送信0バイト・タブを閉じると自動消去）で動作し、確認申請時もブラウザ内エンドツーエンド（E2E）暗号化によりサーバー上に平文機密を一切保持しない。広告も営業リスト化も一切存在しないことをオープンソースコードで証明する。
4. **対策から「★3確認責任者の署名」まで一気通貫で無料化する（End-to-End Free Certification）**  
   ソフトウェアが棚卸し・標準5大規程整備・網羅性/一貫性検証（`SCS-410` 表3）・適用範囲図描画を自動化することで、人間の確認作業を「本質的な妥当性判断の3分」へ圧縮し、実名の登録セキスペ（SCSセキュリティ専門家）による無料・非同期・高品質な★3確認・署名を実現する。

---

## リポジトリ構成

| パス | 内容 |
| :--- | :--- |
| [`web/index.html`](web/index.html) | **SCS Commons Webアプリ（Quick-Win公開版）**：5分簡易チェック（20問）→ ★3ギャップ分析・環境別設定手順 → 標準5大規程メーカー（Word `.docx` / PDF出力）→ 15分訓練記録・公式シート回答CSV＆SHA-256出力 |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | **Quick-Win公開から一気通貫の無料★3認定・デファクト標準化までの全体ロードマップ** |
| [`docs/BLUEPRINT.md`](docs/BLUEPRINT.md) | **IPA公開資料（`SCS-400`/`410`/`410AP`/`610`/`710`）構造解剖 ＆ Web完結E2E暗号化・3分高速レビュアー設計書** |
| [`docs/STAR3_81_REVERSE_LOOKUP_DICTIONARY.md`](docs/STAR3_81_REVERSE_LOOKUP_DICTIONARY.md) | **★3 全81評価基準（全108チェック行・89回答セル）＋適用範囲12問の完全逆引き辞書** |
| [`templates/SCS-DOC-01_basic_policy.md`](templates/SCS-DOC-01_basic_policy.md) | 標準文書①：**情報セキュリティ基本方針**（`1-3-1-1`〜`1-3-1-3` 完全準拠） |
| [`templates/SCS-DOC-02_management_regulations.md`](templates/SCS-DOC-02_management_regulations.md) | 標準文書②：**情報セキュリティ管理規程＋別紙『取引先機密・インシデント覚書』** |
| [`templates/SCS-DOC-03_incident_bcp_manual.md`](templates/SCS-DOC-03_incident_bcp_manual.md) | 標準文書③：**セキュリティインシデント対応・事業継続（BCP）手順書** |
| [`templates/SCS-DOC-04_integrated_asset_ledgers.md`](templates/SCS-DOC-04_integrated_asset_ledgers.md) | 標準文書④：**IT資産・ネットワーク・外部接続・特権・FW統合管理台帳** |
| [`templates/SCS-DOC-05_annual_inspection_and_drill_log.md`](templates/SCS-DOC-05_annual_inspection_and_drill_log.md) | 標準文書⑤：**年次セキュリティ統合点検・教育訓練記録簿** |
| [`data/star3_rules_v1.json`](data/star3_rules_v1.json) | 機械可読ルールエンジン辞書（`SCS-410AP v1.0.1` の全セル座標 `R19`〜`R126` 1対1バインディング済） |
| [`scripts/build_webapp_data.py`](scripts/build_webapp_data.py) | ルール辞書・標準5大規程・UIソース（`web/src/*`）から単一配信バンドルを生成するビルドスクリプト |
| [`scripts/validate_commons_spec.py`](scripts/validate_commons_spec.py) | 公式Excelセル座標・全81基準網羅性・5大文書参照整合性の自動検証テスト |

## ビルド・仕様検証の実行方法

```bash
python3 scripts/build_rules_dictionary.py
python3 scripts/validate_commons_spec.py
python3 scripts/build_webapp_data.py
```

## 免責事項

本ツールおよびリポジトリ内の文書テンプレートは、経済産業省・IPA公開資料に基づき個人で開発・無償公開している支援ツールであり、経済産業省・IPAの公式ツールではありません。各組織の実態に合わせた確認・調整および記載内容の真実性に関する責任は利用組織に帰属し、本ツールの利用により完全なセキュリティ確保や審査適合を保証するものではありません。
