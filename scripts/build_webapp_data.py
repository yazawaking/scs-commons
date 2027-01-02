#!/usr/bin/env python3
"""
Compiles SCS Commons rule dictionary (81 Star 3 criteria + 12 Scope questions)
and the 5 standard policy/ledger templates (SCS-DOC-01..05) together with
calm, clear, human-written Japanese guidance for SME administrators into
web/scs_bundle_data.js.
"""
import glob
import hashlib
import json
import os

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.makedirs(f"{REPO}/web", exist_ok=True)

with open(f"{REPO}/data/star3_rules_v1.json", encoding="utf-8") as f:
    star3_data = json.load(f)

with open(f"{REPO}/data/scope_questions_v1.json", encoding="utf-8") as f:
    scope_qs = json.load(f)

templates = {}
for p in sorted(glob.glob(f"{REPO}/templates/SCS-DOC-*.md")):
    doc_id = os.path.basename(p).split("_")[0]
    with open(p, encoding="utf-8") as f:
        templates[doc_id] = f.read()

ENV_QUESTIONS = [
    {
        "id": "cloudSuite",
        "stepNo": 1,
        "title": "普段の業務メールやファイル共有で使っているサービスはどれですか？",
        "hint": "選んだサービスに合わせて設定手順を切り替えます。プラン名が分からない場合は一番上の「Microsoft 365（Business Basic / Standard など）」または「その他のクラウド」を選んで進めてOKです（後からいつでも変更可）。",
        "options": [
            {"value": "M365_BIZ_STANDARD", "label": "Microsoft 365（Business Basic / Standard など）", "sub": "Outlook・Teams・SharePoint・OneDrive を利用"},
            {"value": "M365_BIZ_PREMIUM", "label": "Microsoft 365 Business Premium", "sub": "Intune（端末管理）や Defender for Business を含むプラン"},
            {"value": "GOOGLE_WORKSPACE", "label": "Google Workspace", "sub": "業務用 Gmail・Google ドライブ・共有ドライブを利用"},
            {"value": "OTHER_SAAS", "label": "その他のクラウド・レンタルメールサーバ", "sub": "Box、Dropbox、サイボウズ、さくら／Xserverメールなど"}
        ]
    },
    {
        "id": "endpointOs",
        "stepNo": 2,
        "title": "社内で使っている業務用パソコンのOSとウイルス対策ソフトは？",
        "hint": "パソコン購入時からの標準機能か、会社で別ソフトを入れているかを選びます。迷ったら一番上の標準設定を選んで先へ進めます。",
        "options": [
            {"value": "WIN11_DEFENDER", "label": "Windows 11（OS標準の Microsoft Defender）", "sub": "市販ウイルス対策ソフトを追加購入していない構成"},
            {"value": "WIN11_EDR", "label": "Windows 11（法人向けウイルス対策ソフト・監視ソフトを導入済み）", "sub": "ESET、ウイルスバスターCorp、SKYSEA、お助け隊サービス、EDRなど"},
            {"value": "MACOS_STANDARD", "label": "Mac（macOS）が中心", "sub": "macOS標準の保護機能または法人用管理ツールを利用"},
            {"value": "MIXED_WIN_MAC", "label": "Windows と Mac の両方がある", "sub": "両方のOS向けの設定手順を表示します"}
        ]
    },
    {
        "id": "serverInfra",
        "stepNo": 3,
        "title": "自社で管理しているサーバ（社内のファイルサーバ・業務サーバ等）はありますか？",
        "hint": "自社管理のサーバがない会社は、サーバ関連の審査項目が自動で「対策不要（対象外）」になります。※OneDrive・SharePoint・Googleドライブのみ利用の場合は一番上の「ない」を選んでください。",
        "options": [
            {"value": "NO_ONPREM_SERVER", "label": "ない（クラウドサービスのみ利用）", "sub": "OneDrive・Googleドライブ等のクラウドのみ利用（サーバ項目を自動で対象外にします）"},
            {"value": "ONPREM_SERVER", "label": "社内にファイルサーバや共有ハードディスク（NAS）を置いている", "sub": "社内サーバのOS更新・管理者ID・バックアップも確認対象に含めます"},
            {"value": "CLOUD_IAAS", "label": "AWS・Azure・レンタルVPS等で自社専用サーバを構築・運用している", "sub": "クラウド上の仮想サーバ管理を確認対象に含めます"}
        ]
    },
    {
        "id": "networkBoundary",
        "stepNo": 4,
        "title": "オフィスのインターネット出入口にあるルータ・セキュリティ機器は？",
        "hint": "オフィスのネット回線の出入口にある機器です。機種が分からない・業者任せの場合は、一番下の「機種不明」を選んでおけば後から業者への確認メールを自動作成できます。",
        "options": [
            {"value": "ROUTER_FW_STANDARD", "label": "法人向けルータ（YAMAHA、バッファロー法人機など）", "sub": "UTM（統合脅威管理機器）は入れていない一般的な構成"},
            {"value": "UTM_MANAGED", "label": "UTM・次世代ファイアウォールを設置している", "sub": "FortiGate、保守会社提供のセキュリティ機器・お助け隊UTMなど"},
            {"value": "HOME_OR_UNKNOWN", "label": "市販の家庭用ルータ／回線事業者の貸与ルータ／機種不明", "sub": "最低限確認すべき初期パスワードや外部アクセス設定から案内します"}
        ]
    },
    {
        "id": "hasInHouseDev",
        "stepNo": 5,
        "title": "社内にシステムやソフトウェアの「開発環境」がありますか？",
        "hint": "自社でプログラム開発をしていない一般企業では「開発環境と本番環境の分離（基準 4-1-2-4）」が自動で対象外になります。※Excelマクロや市販ソフトの利用のみなら「ない」を選んでください。",
        "options": [
            {"value": "NO", "label": "ない（自社開発はしていない）", "sub": "製造・卸・サービス業など、市販ソフトやクラウドのみ利用する場合"},
            {"value": "YES", "label": "ある（自社開発・受託開発の環境を持っている）", "sub": "本番環境と開発環境の権限分離もチェック項目に含めます"}
        ]
    },
    {
        "id": "scopeFlags",
        "stepNo": 6,
        "isMulti": True,
        "title": "取引や働き方について、当てはまるものにチェックを入れてください",
        "hint": "当てはまらない項目のチェックを外すと、関係ない審査項目が自動で「対策不要（対象外）」になります。迷う項目はチェックを入れたままで大丈夫です。",
        "options": [
            {"value": "sharesConfidentialWithPartners", "label": "取引先・協力会社と機密情報（図面、仕様書、顧客データ等）をやり取りしている", "defaultChecked": True},
            {"value": "storesHighConfidentialInCloud", "label": "重要な機密情報をクラウド（Microsoft 365、Google ドライブ、業務SaaS等）に保存している", "defaultChecked": True},
            {"value": "hasBcpCriticalSystem", "label": "サイバー攻撃で数日間止まると業務継続に支障が出る重要システムがある", "defaultChecked": True},
            {"value": "hasDispatchOrSeconded", "label": "正社員以外に、パート・派遣社員・受入出向者も業務に携わっている", "defaultChecked": True},
            {"value": "hasGuestWifi", "label": "来客用Wi-Fiや、事務用ネットワークから切り離した工場設備などがある", "defaultChecked": True}
        ]
    }
]

ACTION_CLUSTERS = [
    {
        "clusterId": "CL-01",
        "qNo": 7,
        "howType": "TECH",
        "questionKind": "TECH",
        "priority": "CRITICAL",
        "priorityLabel": "優先度：高（不正ログイン対策）",
        "whoAnswers": "クラウド管理画面を触れる担当者",
        "estimatedMinutes": 20,
        "title": "クラウドサービスの多要素認証（2段階認証）とパスワード文字数",
        "question": "重要な機密情報を扱うクラウドサービスで、全利用者に「多要素認証（スマホ認証アプリ等）」と「8文字以上のパスワード」を設定していますか？",
        "okCriteriaNote": "OKの目安：管理者だけでなく一般社員も含め全員に2段階認証が必須化されており、パスワードが8文字以上になっている状態。",
        "criteriaIds": ["4-1-3-1", "4-1-3-2", "4-1-3-3", "4-1-3-4"],
        "whyItMatters": "SCS ★3では、重要な機密情報を扱うクラウドサービスへのログインに「パスワード（知識）＋スマホ認証アプリ等（所有または生体）」の2要素以上の認証と、8文字以上のパスワード設定が必須とされています。",
        "zeroCostNote": "Microsoft 365 や Google Workspace では、標準契約のまま追加費用なしで全員に2段階認証を必須化できます。なお、認証アプリ専用として個人のスマートフォンを使う場合、その私物スマホ自体はSCSの適用範囲（管理対象）に含めなくてよいとIPA解説書（SCS-620）で明記されています。",
        "vendorMailNote": "Microsoft 365 / Google Workspace の管理を外部業者に委託している場合は、「全ユーザーの多要素認証（2段階認証）の強制適用と、パスワード最小文字数8文字以上（推奨12文字以上）への設定をお願いします」と依頼してください。",
        "prescriptions": {
            "M365": [
                "Microsoft Entra 管理センター（entra.microsoft.com）に全体管理者でサインインし、左メニュー「概要 ＞ プロパティ」一番下の「セキュリティ既定値群の管理」を開いて「有効」にし保存します（これで全ユーザーに Microsoft Authenticator での多要素認証が必須になります）。",
                "Business Premium 契約の場合は、「保護 ＞ 条件付きアクセス」から全ユーザー対象の多要素認証ポリシーを有効にしても構いません。",
                "パスワード文字数制限が8文字以上（推奨12文字以上）になっていることを確認し、各社員のスマートフォンに Microsoft Authenticator アプリを入れて初回登録を済ませます。"
            ],
            "GOOGLE_WORKSPACE": [
                "Google 管理コンソール（admin.google.com）を開き、「セキュリティ ＞ 認証 ＞ 2段階認証プロセス」へ進みます。",
                "「ユーザーに2段階認証プロセスの有効化を許可する」にチェックを入れ、適用を「オン（必須）」に設定します（移行期間として1週間程度の猶予期間を設定すると業務が止まりません）。",
                "「セキュリティ ＞ 認証 ＞ パスワード管理」を開き、最小文字数を「8文字以上（推奨12文字以上）」に設定して保存します。"
            ],
            "DEFAULT": [
                "重要な機密情報を保存・利用している各クラウドサービスの管理者設定画面を開き、全ユーザーの2段階認証（多要素認証）を必須に設定します。",
                "認証の組み合わせが「パスワード＋スマホのワンタイムパスワード／プッシュ承認／パスキー」など異なる2種類以上の要素になっていることを確認します。",
                "パスワードの最低文字数を8文字以上（推奨12文字以上）に設定します。"
            ]
        }
    },
    {
        "clusterId": "CL-02",
        "qNo": 8,
        "howType": "TECH",
        "questionKind": "TECH",
        "priority": "CRITICAL",
        "priorityLabel": "優先度：高（データ消失・身代金対策）",
        "whoAnswers": "情報システム担当・業務システム管理者",
        "estimatedMinutes": 30,
        "title": "社内PCから切り離したバックアップの確保と復元手順",
        "question": "重要な機密情報について、社内PCがウイルス感染しても同時に暗号化されない場所（別クラウドや、普段ケーブルを抜いてある外付け媒体）にバックアップを取り、復元手順を用意していますか？",
        "okCriteriaNote": "OKの目安：PCと常時同期しているフォルダとは別に、ネットワーク的または物理的に切り離されたバックアップがあり、戻し方の手順書がある状態。",
        "criteriaIds": ["4-3-4-1", "4-3-4-2", "4-3-4-3", "7-1-1-1"],
        "whyItMatters": "パソコンと常時つながっている外付けHDDや同期フォルダだけでは、ランサムウェア感染時にバックアップまで一緒に暗号化されてしまいます。SCS ★3（基準 4-3-4-2）では「遠隔地バックアップ（ネットワーク分離されたクラウド領域、または物理的に切り離した媒体も可）」と「リストア手順書」「重要システムの目標復旧時間」が求められます。",
        "zeroCostNote": "高価な専用バックアップサーバを導入しなくても、バックアップ時以外はケーブルを抜いて施錠保管する外付けSSDや、一般社員のPCから直接書き換えられない別クラウドストレージへの定期保存で基準を満たせます。",
        "vendorMailNote": "",
        "prescriptions": {
            "DEFAULT": [
                "重要な機密情報（図面、顧客・受発注、人事財務データ等）について、①一般ユーザーのPCと同期しない分離クラウドバックアップ、または②バックアップ作業後すぐにケーブルを抜いて金庫・施錠棚に保管する外付けSSDを用意し、定期取得を開始します。",
                "『3. 規程作成（STEP 3）』画面で、バックアップの対象・頻度・保管期間（管理規程 第13条）と、重要システムの目標復旧時間・リストア手順書（緊急・BCP手順書 第5章）を作成します。",
                "実際にバックアップからテストファイルを1つ別フォルダへ復元（リストア）できるか一度試して確認します（感染が疑われるPCにはバックアップ媒体を絶対に直接挿さないルールを徹底します）。"
            ]
        }
    },
    {
        "clusterId": "CL-03",
        "qNo": 9,
        "howType": "TECH",
        "questionKind": "TECH",
        "priority": "CRITICAL",
        "priorityLabel": "優先度：高（外部からの侵入防止）",
        "whoAnswers": "ネットワーク担当 または ルータ保守業者に確認",
        "estimatedMinutes": 25,
        "title": "オフィスのルータ・ファイアウォールの基本防御設定",
        "question": "インターネット出入口のルータ（またはFW/UTM）で、「初期パスワードの変更」「インターネット側からの管理画面アクセス禁止」「外部からの不要な通信の遮断」ができていますか？",
        "okCriteriaNote": "OKの目安：工場出荷時の管理パスワードから変更済みで、社外からルータ設定画面に入れず、不要なポート開放をしていない状態。",
        "criteriaIds": ["4-5-1-1", "4-5-1-2", "4-5-1-3", "4-5-1-4", "4-5-1-5", "4-5-1-6", "4-5-1-7"],
        "whyItMatters": "中小企業への不正侵入の多くは、オフィスのルータやVPN機器の初期パスワード放置や、インターネット側に開いたままの管理画面から起きています。★3では境界機器の基本設定7項目が確認されます。",
        "zeroCostNote": "現在お使いの法人向けルータの設定確認・変更だけで対応できます。この基準のためだけに高額な専用機器へ買い替える必要はありません。",
        "vendorMailNote": "ルータの管理を外部業者に任せている場合は、この文面をそのまま送って確認してください：「経産省SCS評価制度（★3）の確認のため、弊社ルータについて ①初期管理パスワードを15文字以上の固有パスワードへ変更済か、②WAN（インターネット）側からの管理画面ログインが無効か、③未認証の外部インバウンド通信が遮断（不要ポート開放なし）になっているか、の3点をご確認いただけますでしょうか」",
        "prescriptions": {
            "ROUTER_FW_STANDARD": [
                "社内ネットワークからルータ設定画面を開き、管理者パスワードを初期値から「15文字以上の推測されにくい固有パスワード（他サービスとの使い回しなし）」に変更し、パスワード管理アプリ等に控えます。",
                "インターネット（WAN）側からの設定画面ログイン（HTTP/HTTPS/SSH/Telnet）および UPnP・DMZ 機能を「無効（社内LANからのみ変更可）」に設定します。",
                "外部から社内への通信（インバウンド）が原則すべて遮断（Deny All）になっていることを確認し、過去に使っていた不要なポート開放ルールがあれば削除した上で、統合台帳（台帳3-C）に記録します。"
            ],
            "UTM_MANAGED": [
                "UTMの管理画面または保守会社の管理設定書で、①初期管理パスワードが15文字以上の固有パスワードに変更済みか、②WAN側からの直接ログインが無効（クラウド管理画面を使う場合は多要素認証または接続元固定IP制限が有効）かを確認します。",
                "外部からの未認証インバウンド通信がすべて遮断されていることを確認し、許可ルール一覧（0件またはVPN用途のみ）を統合台帳（台帳3-C）に控え、不要ルールがないか確認します。"
            ],
            "DEFAULT": [
                "ルータの設定画面を開き、管理用パスワードを初期値から15文字以上の固有パスワードに変更します。",
                "「リモート管理（外部からの設定画面アクセス）」および「UPnP」をオフにします。",
                "ファイアウォール機能（外部からの未認証通信遮断）が有効で、不要なポート開放がないことを確認します。"
            ]
        }
    },
    {
        "clusterId": "CL-04",
        "qNo": 10,
        "howType": "TECH",
        "questionKind": "TECH",
        "priority": "HIGH",
        "priorityLabel": "優先度：中〜高（古いOS・脆弱性対策）",
        "whoAnswers": "パソコン・機器の管理担当者",
        "estimatedMinutes": 20,
        "title": "サポート切れ機器の廃止と、重大な脆弱性の14日以内アップデート",
        "question": "サポートが切れた古いOSやソフトを使わず自動更新をオンにし、危険度の高い脆弱性情報が出た際に「14日以内」に更新する体制になっていますか？",
        "okCriteriaNote": "OKの目安：全PC・機器がメーカーサポート期間内で自動更新が有効になっており、IPAやメーカーの緊急更新情報を担当者が受け取れる状態。",
        "criteriaIds": ["4-4-4-1", "4-4-4-2"],
        "whyItMatters": "SCS ★3（基準 4-4-4-2）では、メーカーが「重大・高リスク（CVSS 7.0以上）」と発表した脆弱性や悪用が確認された脆弱性について、原則14日以内にアップデートを適用すること（難しい場合は通信遮断などの緩和策をとること）が求められます。",
        "zeroCostNote": "OSの自動更新設定と、IPA（情報処理推進機構）が無料配信しているセキュリティ注意喚起メールの購読登録で体制を作れます。",
        "vendorMailNote": "",
        "prescriptions": {
            "DEFAULT": [
                "社内にあるパソコン・サーバ・ルータにサポート終了品（古いWindowsや古いルータ等）が残っていないか台帳で確認し、Windows Update / macOS自動更新・ブラウザ・Officeの自動更新をすべてオンにします（万一設備都合で古いOSを残す場合はインターネットから完全に切り離します）。",
                "ルータの「ファームウェア自動更新（深夜自動適用）」機能があればオンにします。",
                "担当部署のメールアドレスで IPAの「重要なセキュリティ情報」配信（またはJPCERT/CC注意喚起）とルータメーカーのお知らせメールを購読し、重大な脆弱性通知が来たら14日以内に更新確認する運用（管理規程 第11条）を開始します。"
            ]
        }
    },
    {
        "clusterId": "CL-05",
        "qNo": 11,
        "howType": "TECH",
        "questionKind": "TECH",
        "priority": "HIGH",
        "priorityLabel": "優先度：中〜高（ウイルス・不正通信検知）",
        "whoAnswers": "パソコン・ネットワークの管理担当者",
        "estimatedMinutes": 20,
        "title": "全PCのウイルス対策と、不正通信の自動遮断・アラート確認",
        "question": "すべてのPCにウイルス対策ソフト（Windows標準Defender等）が入り、不正な外部通信の自動遮断と、異常検知時の担当者への通知・判断手順が整っていますか？",
        "okCriteriaNote": "OKの目安：全PCでリアルタイム保護と悪性サイト遮断がオンになっており、機器やクラウドの警告メールを担当窓口で受け取って判断できる状態。",
        "criteriaIds": ["4-4-5-1", "4-4-5-2", "4-4-5-3", "5-1-1-1", "5-1-1-2", "5-1-1-3"],
        "whyItMatters": "★3の「不正アクセスのリアルタイム検知・遮断（5-1-1-1）」は高額なUTM機器がないと通らないと誤解されがちですが、IPAの適合基準原文では「ネットワークの境界【又は端末】において」外部からの侵入と外部不正サーバへの通信を検知・遮断できれば適合と定められています。",
        "zeroCostNote": "UTMが未導入でも、境界ルータのファイアウォール機能と、Windows 11標準の Microsoft Defender（リアルタイム保護＋SmartScreenネットワーク保護）およびアラートメール通知を組み合わせることで対応可能です。",
        "vendorMailNote": "",
        "prescriptions": {
            "WIN11_DEFENDER": [
                "全Windows 11 PCの「Windows セキュリティ」を開き、「ウイルスと脅威の防止（リアルタイム保護）」と定義ファイルの自動更新がオンになっていることを確認します。",
                "同じく「アプリとブラウザーコントロール ＞ 評価ベースの保護（SmartScreen）」と「ファイアウォールとネットワーク保護」をすべてオンにし、危険な外部サーバへの通信が端末側でリアルタイム遮断される状態にします。",
                "ルータの異常検知メール通知およびクラウド側（Microsoft 365等）のセキュリティ警告通知先を担当窓口メールアドレスに設定し、警告が届いた際は『緊急・BCP手順書（SCS-DOC-03）第2章』の基準に沿ってインシデントかどうかの判断を行います。"
            ],
            "UTM_MANAGED": [
                "全PC・サーバでウイルス対策ソフトのリアルタイム保護と定義ファイルの自動更新が有効になっていることを確認します。",
                "設置しているUTMの不正侵入防止（IPS）・不正通信（C2サーバ等）遮断機能が有効であることを保守設定書等で確認します。",
                "UTMまたは監視サービスからのアラート発報・速報レポートの通知先が担当部署メールアドレスになっていることを確認し、『緊急・BCP手順書 第2章』の判断手順と紐づけます。"
            ],
            "DEFAULT": [
                "全PC・サーバでウイルス対策ソフトのリアルタイム保護と定義自動更新を有効にします。",
                "境界機器（UTM/FW）または各端末のネットワーク保護機能で、不正侵入および不正外部サーバへの通信遮断を有効にします。",
                "異常検知時のアラート通知メールを担当部署で受け取り、手順書に沿ってインシデント該当性を判断する運用にします。"
            ]
        }
    },
    {
        "clusterId": "CL-06",
        "qNo": 12,
        "howType": "TECH",
        "questionKind": "TECH",
        "priority": "HIGH",
        "priorityLabel": "優先度：中（4桁PINの見落とし注意）",
        "whoAnswers": "社内PCの設定を確認できる担当者",
        "estimatedMinutes": 15,
        "title": "パソコン・業務スマホの画面ロック（6桁以上）と連続失敗ロック",
        "question": "業務で使うPCやスマートフォンに離席時の自動ロックを設定し、解除用のPINやパスワードを「6文字（6桁）以上」かつ連続失敗時にロックされる設定にしていますか？",
        "okCriteriaNote": "OKの目安：Windows Hello の PIN やスマホのパスコードが「4桁」ではなく「6桁以上（または8文字以上のパスワード）」になっている状態。",
        "criteriaIds": ["4-1-4-1", "4-1-4-2"],
        "whyItMatters": "見落としが非常に多い項目です。SCS ★3（基準 4-1-4-2）では、端末ログオンやロック解除に「6文字以上のパスワード又はPIN」が明確に求められているため、Windowsの4桁PINのままだと基準未達になります。",
        "zeroCostNote": "社内にアナウンスして各自のPC設定からPINを6桁以上に変更してもらうだけで、費用はかかりません。",
        "vendorMailNote": "",
        "prescriptions": {
            "DEFAULT": [
                "全業務PC（Windows「設定 ＞ アカウント ＞ サインインオプション ＞ PIN」またはMac「ロック画面」）で、PINを6桁以上（パスワードの場合は8文字以上）に変更し、離席時（無操作5〜10分）に自動ロックがかかるよう設定します。",
                "認証に10回連続で失敗した際に端末ロック（または試行待機時間の延長）がかかるOS標準設定が有効になっていることを確認します。"
            ]
        }
    },
    {
        "clusterId": "CL-07",
        "qNo": 13,
        "howType": "TECH",
        "questionKind": "TECH",
        "priority": "MEDIUM",
        "priorityLabel": "優先度：中（不正ソフト実行防止）",
        "whoAnswers": "パソコンの管理担当者",
        "estimatedMinutes": 20,
        "title": "無断ソフト導入の制限（標準ユーザー運用）とUSB自動再生オフ",
        "question": "社員が業務に関係ないフリーソフト等を勝手に入れられないよう制限し、USBメモリ等を挿した際の「自動再生・自動実行」をオフにしていますか？",
        "okCriteriaNote": "OKの目安：日常業務で使うPCアカウントから管理者権限を外している（または管理ツールで制限している）ほか、Windowsの「自動再生」がオフの状態。",
        "criteriaIds": ["4-4-1-1", "4-4-1-2", "4-4-1-3"],
        "whyItMatters": "社員が普段使うPCアカウントが「管理者（Administrator）」のままだと、不審なファイルを開いた際にウイルスが制限なくシステムへ組み込まれてしまいます。",
        "zeroCostNote": "資産管理ソフトを購入しなくても、各PCにシステム担当者用の管理者アカウントを1つ作り、社員の普段使いアカウントをWindows標準の「標準ユーザー」に切り替えるだけでインストール制限がかかります。",
        "vendorMailNote": "",
        "prescriptions": {
            "WIN11_DEFENDER": [
                "各PCに情報システム担当用の管理者アカウントがあることを確認した上で、社員が日常使うアカウントを「標準ユーザー（管理者権限なし）」に変更し、不要なソフトがあればアンインストールします。",
                "Windows 11の「設定 ＞ Bluetooth とデバイス ＞ 自動再生」を開き、「すべてのメディアとデバイスで自動再生を使う」をオフにします。",
                "サーバやネットワーク機器の設定変更を事前承認制とするルール（管理規程 第11条第2項）を適用します。"
            ],
            "DEFAULT": [
                "業務端末の一般利用者アカウントを標準ユーザー権限にして無断インストールを制限し、許可外の不要ソフトを削除します。",
                "OSの設定で外部記憶媒体（USB等）接続時の自動実行・自動再生をオフにします。",
                "サーバ・ネットワーク機器の設定変更を担当部署の承認制とします。"
            ]
        }
    },
    {
        "clusterId": "CL-08",
        "qNo": 14,
        "howType": "TECH",
        "questionKind": "TECH",
        "priority": "MEDIUM",
        "priorityLabel": "優先度：中（管理者権限の整理）",
        "whoAnswers": "クラウド・機器の管理者",
        "estimatedMinutes": 20,
        "title": "管理者ID（特権アカウント）の人数絞り込みと台帳管理",
        "question": "クラウドやルータの「管理者権限」を持つ人を必要最小限（1〜2名等）に絞って台帳に控え、異動・退職時にすぐ削除する運用になっていますか？",
        "okCriteriaNote": "OKの目安：誰が管理者IDを持っているか一覧表で分かり、不要な人に管理者権限がつきっぱなしになっていない状態。",
        "criteriaIds": ["4-1-2-1", "4-1-2-2", "4-1-2-3", "4-1-2-4", "4-1-2-5", "4-1-2-6", "4-1-2-7", "4-1-2-8"],
        "whyItMatters": "普段メールのやり取りに使う一般アカウントに全体管理者権限がついたままだと、万一フィッシング被害に遭った際に全社システムの設定まで書き換えられてしまいます。",
        "zeroCostNote": "Microsoft 365 等では、ライセンスを追加購入しなくても管理作業専用のアカウント（メールボックスなし）を無料で作成して日常アカウントと分けることができます。",
        "vendorMailNote": "",
        "prescriptions": {
            "DEFAULT": [
                "Microsoft 365 / Google Workspace の管理者一覧を確認し、実務上不要な人から管理者権限を外して担当部署の1〜2名のみに絞ります（可能な限り、日常メール用アカウントとは別に管理専用IDを作成します）。",
                "『3. 規程作成（STEP 3）』で出力される統合台帳（台帳5：特権ID管理台帳）に、クラウドやルータの管理者ID保持者を記載し、ID共有禁止・申請承認制・退職時の即時削除を運用します。",
                "（自社開発環境がある会社のみ）開発環境の管理者権限で本番環境を操作できないようアカウントを分離します。"
            ]
        }
    },
    {
        "clusterId": "CL-09",
        "qNo": 15,
        "howType": "POLICY",
        "questionKind": "RULE",
        "priority": "HIGH",
        "priorityLabel": "規程ひな形で作成可能（5基準分）",
        "whoAnswers": "経営層・総務担当",
        "estimatedMinutes": 10,
        "title": "セキュリティ責任者の決定と「情報セキュリティ基本方針」の社内掲示",
        "question": "社内のセキュリティ統括役員と担当窓口（連絡先リスト含む）を決め、全スタッフがいつでも読める場所に「情報セキュリティ基本方針」を掲示していますか？",
        "okCriteriaNote": "OKの目安：基本方針の文書があり、正社員だけでなくパート・派遣・出向者も共有フォルダや掲示板でいつでも見られる状態。",
        "criteriaIds": ["1-2-1-1", "1-2-1-2", "1-3-1-1", "1-3-1-2", "1-3-1-3"],
        "whyItMatters": "SCS ★3の土台となる組織体制の項目です。まだ文書がない場合でも、『3. 規程作成（STEP 3）』画面で会社名と担当者名を入れればその場で作成できます。",
        "zeroCostNote": "作成した基本方針（SCS-DOC-01）を社内共有ドライブや掲示板に置き、全スタッフへ場所を案内するだけで完了します。",
        "vendorMailNote": "",
        "prescriptions": {
            "DEFAULT": [
                "上部メニュー『3. 規程作成（STEP 3）』を開き、統括役員（社長や担当役員）と担当窓口を入力して『① 情報セキュリティ基本方針』と連絡先リストを作成します。",
                "作成した基本方針PDFを社内ポータル（共有ドライブ）または事務所内に常時掲示し、パート・派遣・出向者を含む全員に周知します（改定時も同様に通知します）。"
            ]
        }
    },
    {
        "clusterId": "CL-10",
        "qNo": 16,
        "howType": "POLICY",
        "questionKind": "RULE",
        "priority": "MEDIUM",
        "priorityLabel": "規程ひな形で作成可能（2基準分）",
        "whoAnswers": "総務・人事労務担当",
        "estimatedMinutes": 10,
        "title": "全スタッフ（役員・派遣・出向含む）の守秘義務ルールと受入れ時の説明",
        "question": "正社員向けの就業規則だけでなく、役員・パート・派遣社員・受入出向者も含めた守秘義務ルールを定め、入社・受入れ時に説明していますか？",
        "okCriteriaNote": "OKの目安：派遣や出向の方も含めて守秘義務の対象になっており、働き始める初日にルールを説明している状態。",
        "criteriaIds": ["1-2-3-1", "1-2-3-2"],
        "whyItMatters": "一般的な就業規則は「正社員」のみを対象としていることが多く、役員や派遣社員・出向者が対象から漏れていると確認時に指摘を受けます。",
        "zeroCostNote": "本ツールの管理規程ひな形（SCS-DOC-02 第3条）では、最初から役員・従業員・派遣社員・受入出向者の全員を対象として明記しています。",
        "vendorMailNote": "",
        "prescriptions": {
            "DEFAULT": [
                "全従業者等を適用対象とした『② 情報セキュリティ管理規程（SCS-DOC-02）』第3条（守秘義務）を社内規程として制定します。",
                "新しい社員や派遣・出向スタッフを受け入れる際は、初日に守秘義務と情報管理ルールを説明し、『⑤ 点検・訓練記録簿（記録3）』に説明日と氏名を控えます。"
            ]
        }
    },
    {
        "clusterId": "CL-11",
        "qNo": 17,
        "howType": "POLICY",
        "questionKind": "RULE",
        "priority": "HIGH",
        "priorityLabel": "覚書ひな形で補完可能（3基準分）",
        "whoAnswers": "総務・法務・営業管理担当",
        "estimatedMinutes": 15,
        "title": "取引先との秘密保持契約（NDA）と、事故発生時の役割分担の取り決め",
        "question": "機密情報をやり取りする取引先との契約書（NDA等）に、秘密保持の条件だけでなく「サイバー事故が起きた時の連絡・役割分担」まで記載されていますか？",
        "okCriteriaNote": "OKの目安：機密情報の定義・保管・返還廃棄に加え、万一漏洩や不正アクセスが起きた際の連絡義務・役割分担まで合意できている状態。",
        "criteriaIds": ["2-1-1-1", "2-1-2-1", "2-1-4-1"],
        "whyItMatters": "従来の一般的なNDA（秘密保持契約書）には、「セキュリティ事故発生時の双方の役割・責任（基準 2-1-4-1）」が入っていないケースが多く見られます。",
        "zeroCostNote": "既存の契約書をすべて作り直さなくても、『② 情報セキュリティ管理規程』の巻末に付けた「取引先向け1枚覚書ひな形」を主要な機密共有先と取り交わすことで補完できます。",
        "vendorMailNote": "",
        "prescriptions": {
            "DEFAULT": [
                "取引先の受発注システムや利用中の外部クラウドを『④ 統合管理台帳（台帳4）』に書き出して一覧化します。",
                "機密情報を共有している取引先とのNDAを確認し、事故発生時の連絡・役割分担の記載がない場合は、『② 管理規程』末尾にある1枚覚書ひな形を使って合意書面を取り交わします。"
            ]
        }
    },
    {
        "clusterId": "CL-12",
        "qNo": 18,
        "howType": "POLICY",
        "questionKind": "RULE",
        "priority": "HIGH",
        "priorityLabel": "台帳ひな形で作成可能（9基準分）",
        "whoAnswers": "総務・情報システム担当",
        "estimatedMinutes": 25,
        "title": "PC・ルータ・利用クラウド・重要な機密情報の台帳整備",
        "question": "社内のPC台数、ネットワーク機器の型番・保守会社、利用クラウド、および「重要な機密情報ごとの管理者・保管場所・期限・開示先」を台帳にまとめていますか？",
        "okCriteriaNote": "OKの目安：審査基準が求める必須項目（特に重要機密の管理者・部署・保管場所・保管期限・開示先・連絡先の6項目）が漏れなく台帳にある状態。",
        "criteriaIds": ["3-1-1-1", "3-1-1-2", "3-1-1-3", "3-1-2-1", "3-1-2-2", "3-1-3-1", "3-1-3-2", "3-1-4-1", "3-1-4-3"],
        "whyItMatters": "独自のエクセル台帳を使っている会社でも、「NW機器の保守事業者名」や「重要な機密情報の保管期限・開示先」などの必須カラムが抜けていて差し戻されることがあります。",
        "zeroCostNote": "『3. 規程作成（STEP 3）』にある『④ 統合管理台帳（SCS-DOC-04）』は、IPAの必須カラムと最初から一致させてあるため、空欄を埋めるだけで9基準分が揃います。",
        "vendorMailNote": "",
        "prescriptions": {
            "DEFAULT": [
                "『3. 規程作成（STEP 3）』で『② 管理規程（第5条〜第7条）』と『④ 統合管理台帳』を作成します。",
                "統合管理台帳の4つの表（重要な機密情報、PC・サーバ台数、ネットワーク・ルータ情報、利用クラウドサービス）を自社の実態に合わせて記入・確認します。"
            ]
        }
    },
    {
        "clusterId": "CL-13",
        "qNo": 19,
        "howType": "POLICY",
        "questionKind": "RULE",
        "priority": "MEDIUM",
        "priorityLabel": "規程ひな形で作成可能（13基準分）",
        "whoAnswers": "総務・情報システム担当",
        "estimatedMinutes": 15,
        "title": "ID管理（申請承認・退職時削除）・入室管理・パスワード管理ルールの明文化と周知",
        "question": "ID発行や重要区画への入室を申請承認制（使い回し禁止・退職時すぐ削除）とし、パスワードの保管・漏洩時の変更ルールを文書に定めて社内に周知していますか？",
        "okCriteriaNote": "OKの目安：口頭や慣習だけでなく文書になったルールがあり、退職者の古いIDが残っておらず、全スタッフにルールが共有されている状態。",
        "criteriaIds": ["4-1-1-1", "4-1-1-2", "4-1-1-3", "4-1-1-4", "4-1-5-1", "4-1-5-2", "4-1-5-3", "4-1-5-4", "4-1-5-5", "4-1-6-1", "4-1-6-2", "4-1-6-3", "4-1-7-1"],
        "whyItMatters": "★3の全81基準のうち、13基準がこの「ID・入室・パスワードのルール明文化と周知」に関する項目です。ここを整えるだけで達成度が大きく進みます。",
        "zeroCostNote": "『② 情報セキュリティ管理規程（第8条・第10条）』に必要な全条文が入っているため、制定して社内共有するだけで13基準すべてに対応できます。",
        "vendorMailNote": "",
        "prescriptions": {
            "DEFAULT": [
                "『3. 規程作成（STEP 3）』で生成した管理規程（第8条：ID管理・入室制限、第10条：パスワード設定・保管・漏洩疑い時の即時変更）を社内ポータルに掲載し、全員へ周知します。",
                "実際にすでに退職・契約終了した人の古いアカウントがクラウド等に残っていないか一度確認し、残っていれば削除・無効化します。"
            ]
        }
    },
    {
        "clusterId": "CL-14",
        "qNo": 20,
        "howType": "DRILL",
        "questionKind": "DRILL",
        "priority": "HIGH",
        "priorityLabel": "15分点検・訓練シートで作成可能（13基準分）",
        "whoAnswers": "セキュリティ統括役員・担当窓口",
        "estimatedMinutes": 15,
        "title": "緊急時の対応手順書と、直近1年以内の「教育訓練・年次点検」の実施記録",
        "question": "サイバー事故発生時の対応手順書・緊急連絡網を用意した上で、直近1年以内に「全社向けの教育・初動訓練」と「社内体制・台帳の年次点検」を行い、日付入りの記録を残していますか？",
        "okCriteriaNote": "OKの目安：手順書があるだけでなく、「いつ点検し、いつ誰が教育・訓練を受けたか」の直近1年以内の実施日が記録として残っている状態。",
        "criteriaIds": [
            "6-1-1-1", "6-1-1-2", "6-1-1-3", "6-1-1-4", "6-1-1-5", "6-1-1-6",
            "4-2-2-1", "4-2-2-2", "4-2-2-3",
            "1-2-1-3", "2-1-1-2", "3-1-1-4", "3-1-4-2"
        ],
        "whyItMatters": "SCS ★3のアセスメントシートでは、6箇所の点検項目と教育訓練項目で「実施頻度（年1回以上）」と「直近の実施日（1年以内の日付）」の記入が必須です。規程だけ作って一度も訓練・点検をしていないと申請できません。",
        "zeroCostNote": "上部メニュー『4. 点検・ファイル作成（STEP 4）』にある確認リストに沿って15分ほど初動手順の読み合わせと台帳点検を行えば、その場で今日の日付入りの実施記録簿（SCS-DOC-05）が完成します。",
        "vendorMailNote": "",
        "prescriptions": {
            "DEFAULT": [
                "『3. 規程作成（STEP 3）』で『③ セキュリティインシデント対応・事業継続手順書（緊急連絡網・報告様式つき）』を作成します。",
                "『4. 点検・ファイル作成（STEP 4）』画面に進み、ランサムウェア感染時の初動4ステップ確認と年次6項目点検を実施して、本日の日付で記録簿を確定します。"
            ]
        }
    }
]

all_rule_ids = [r["criterionId"] for r in star3_data["rules"]]
clustered_ids = [cid for cl in ACTION_CLUSTERS for cid in cl["criteriaIds"]]
assert len(clustered_ids) == 81 and set(clustered_ids) == set(all_rule_ids)

bundle = {
    "generatedBy": "SCS Commons Bundle Compiler v1.1",
    "envQuestions": ENV_QUESTIONS,
    "actionClusters": ACTION_CLUSTERS,
    "scopeQuestions": scope_qs,
    "star3": star3_data,
    "templates": templates
}

js_out = "window.SCS_COMMONS_DATA = " + json.dumps(bundle, ensure_ascii=False, indent=2) + ";\n"
with open(f"{REPO}/web/scs_bundle_data.js", "w", encoding="utf-8") as f:
    f.write(js_out)

print("Compiled web/scs_bundle_data.js v1.1 successfully! Bytes:", len(js_out))


# Compile web/index.html with strict CSP-compatible external assets (zero inline CSS/JS injection)
src_dir = f"{REPO}/web/src"
if os.path.isdir(src_dir):
    with open(f"{src_dir}/template.html", encoding="utf-8") as f:
        tpl_html = f.read()
    with open(f"{src_dir}/styles.css", encoding="utf-8") as f:
        css_text = f.read()
    with open(f"{src_dir}/app.js", encoding="utf-8") as f:
        app_js = f.read()

    # Write standalone UTF-8 assets in web/
    with open(f"{REPO}/web/styles.css", "w", encoding="utf-8") as f:
        f.write(css_text)
    with open(f"{REPO}/web/app.js", "w", encoding="utf-8") as f:
        f.write(app_js)

    css_hash = hashlib.sha256(css_text.encode("utf-8")).hexdigest()[:8]
    data_hash = hashlib.sha256(js_out.encode("utf-8")).hexdigest()[:8]
    js_hash = hashlib.sha256(app_js.encode("utf-8")).hexdigest()[:8]

    built_html = (
        tpl_html
        .replace('href="./styles.css"', f'href="./styles.css?v={css_hash}"')
        .replace('src="./scs_bundle_data.js"', f'src="./scs_bundle_data.js?v={data_hash}"')
        .replace('src="./app.js"', f'src="./app.js?v={js_hash}"')
    )
    assert "/*__INLINE_" not in built_html, "Found unreplaced /*__INLINE_ placeholder in web/index.html"
    assert f"styles.css?v={css_hash}" in built_html, "Expected external styles.css link in template.html"
    assert f"scs_bundle_data.js?v={data_hash}" in built_html, "Expected external scs_bundle_data.js script in template.html"
    assert f"app.js?v={js_hash}" in built_html, "Expected external app.js script in template.html"

    with open(f"{REPO}/web/index.html", "w", encoding="utf-8") as f:
        f.write(built_html)
    print(
        f"Compiled external-asset web/index.html! Size: {len(built_html)} bytes "
        f"(styles={css_hash}, data={data_hash}, app={js_hash})"
    )
