#!/usr/bin/env python3
"""
Compiles SCS Commons rule dictionary (81 Star 3 criteria + 12 Scope questions)
and the 5 standard policy/ledger templates (SCS-DOC-01..05) together with the
20-Question (5-Minute) Light Diagnosis & Actionable 'How' Prescription Cards
into web/scs_bundle_data.js (zero external fetch required).
"""
import glob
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

# Verify partitioning of all 81 criteria across our 14 status questions (Q7..Q20)
# Part A = 6 IT Environment questions (Q1..Q6)
# Part B = 14 Current Status questions (Q7..Q20) -> Total = 20 questions!
ENV_QUESTIONS = [
    {
        "id": "cloudSuite",
        "stepNo": 1,
        "title": "メインで使っているメール・ファイル共有（クラウド）は？",
        "hint": "選んだ環境専用の「どこを押してどう設定するか」の具体的な手順に切り替わります。",
        "options": [
            {"value": "M365_BIZ_STANDARD", "label": "Microsoft 365（Business Basic / Standard / Apps）", "sub": "中小企業で最多。標準機能（セキュリティ既定値群）で無料MFA強制が可能"},
            {"value": "M365_BIZ_PREMIUM", "label": "Microsoft 365 Business Premium（Intune / Defender付）", "sub": "端末管理・次世代保護まで追加費用なしでフル活用可能"},
            {"value": "GOOGLE_WORKSPACE", "label": "Google Workspace（Gmail / Googleドライブ）", "sub": "管理コンソールから全社員2段階認証・共有ドライブ制限が無料で可能"},
            {"value": "OTHER_SAAS", "label": "その他のクラウド／レンタルメールサーバ中心", "sub": "Box、Dropbox、サイボウズ、さくら/Xserverメール等の組み合わせ"}
        ]
    },
    {
        "id": "endpointOs",
        "stepNo": 2,
        "title": "社員が使っている主な業務用パソコンの環境は？",
        "hint": "高額なセキュリティソフトを買い足さずOS標準機能でクリアできる手順を優先案内します。",
        "options": [
            {"value": "WIN11_DEFENDER", "label": "Windows 11（OS標準の Microsoft Defender を利用）", "sub": "実は標準Defenderの適切な設定だけで★3のマルウェア・端末検知要件に適合可能"},
            {"value": "WIN11_EDR", "label": "Windows 11（法人向けウイルス対策／EDR製品を導入済）", "sub": "SKYSEA、ESET、TrendMicro、CrowdStrike、お助け隊EDR等"},
            {"value": "MACOS_STANDARD", "label": "Mac（macOS中心）", "sub": "XProtect・FileVault・自動ロック・標準権限運用"},
            {"value": "MIXED_WIN_MAC", "label": "Windows と Mac が混在している", "sub": "両OSそれぞれの設定手順を表示します"}
        ]
    },
    {
        "id": "serverInfra",
        "stepNo": 3,
        "title": "自社で管理・保守するサーバ（オンプレサーバ・仮想サーバ）はありますか？",
        "hint": "フルSaaS（自社サーバなし）の場合、サーバ管理系の評価基準を正当に「対象外」として除外できます。",
        "options": [
            {"value": "NO_ONPREM_SERVER", "label": "自社管理サーバはない（クラウド・SaaSのみ利用）", "sub": "サーバ台帳等の該当基準を自動対象外化（SCS-410準拠）"},
            {"value": "ONPREM_SERVER", "label": "社内にファイルサーバ（NAS含む）や業務サーバがある", "sub": "オンプレ機器のOSサポート・パッチ・特権管理を含めて診断"},
            {"value": "CLOUD_IAAS", "label": "AWS / Azure / さくらVPS等のクラウド仮想サーバを自社運用している", "sub": "IaaS上のOS・FW（セキュリティグループ）管理を含めて診断"}
        ]
    },
    {
        "id": "networkBoundary",
        "stepNo": 4,
        "title": "オフィスとインターネットの境界にあるルータ／FW機器は？",
        "hint": "ランサムウェア侵入の最大経路である境界機器の具体的な塞ぎ方を出し分けます。",
        "options": [
            {"value": "ROUTER_FW_STANDARD", "label": "業務用ルータ（YAMAHA RTX、バッファロー法人機など）", "sub": "UTM未導入でも「ルータFW＋端末側Defender保護」の組み合わせで★3突破可能"},
            {"value": "UTM_MANAGED", "label": "UTM／次世代FWを導入している（FortiGate、保守会社お助け隊UTM等）", "sub": "IPS・C2通信遮断・アラート速報通知を活用した回答を自動構成"},
            {"value": "HOME_OR_UNKNOWN", "label": "家電量販店の家庭用ルータ／回線付属ルータのみ（機種不明含む）", "sub": "初期PW変更・WAN側管理OFF・ファーム自動更新の緊急点検手順を表示"}
        ]
    },
    {
        "id": "hasInHouseDev",
        "stepNo": 5,
        "title": "自社内でソフトウェアやシステムの開発環境を持っていますか？",
        "hint": "非IT企業など開発環境がない場合、「本番と開発の管理者権限分離（4-1-2-4）」を対象外にできます。",
        "options": [
            {"value": "NO", "label": "いいえ（自社開発環境はない／市販ソフト・SaaSのみ利用）", "sub": "開発環境分離の基準を自動対象外化"},
            {"value": "YES", "label": "はい（自社サービス・受託開発などの開発環境がある）", "sub": "本番環境と開発環境のID・権限分離チェックを有効化"}
        ]
    },
    {
        "id": "scopeFlags",
        "stepNo": 6,
        "isMulti": True,
        "title": "あなたの会社の取引・働き方に当てはまるものを選んでください（複数選択）",
        "hint": "該当しない項目はIPA公式ルールに基づき「対象外（N/A）」として不要なToDoから自動除外されます。",
        "options": [
            {"value": "sharesConfidentialWithPartners", "label": "取引先や協力会社と機密情報（図面・仕様・顧客情報など）のやり取りがある", "defaultChecked": True},
            {"value": "storesHighConfidentialInCloud", "label": "クラウド（M365・Googleドライブ・業務SaaS等）に重要な機密情報を置いている", "defaultChecked": True},
            {"value": "hasBcpCriticalSystem", "label": "サイバー攻撃で止まると業務が回らなくなる重要なシステム・クラウドがある", "defaultChecked": True},
            {"value": "hasDispatchOrSeconded", "label": "パート・派遣社員・受入出向者など正社員以外のスタッフも働いている", "defaultChecked": True},
            {"value": "hasGuestWifi", "label": "オフィスに来客用Wi-Fiや、社内業務LANと切り離した工場設備などがある", "defaultChecked": True}
        ]
    }
]

ACTION_CLUSTERS = [
    {
        "clusterId": "CL-01",
        "qNo": 7,
        "howType": "TECH",
        "priority": "CRITICAL",
        "priorityLabel": "最優先（乗っ取り直結）",
        "estimatedMinutes": 20,
        "title": "クラウドの多要素認証（MFA）強制と8文字以上パスワード",
        "question": "重要な機密情報を扱うクラウド（M365 / Google等）で、社長から現場まで「全員」に多要素認証（MFA）と8文字以上パスワードを強制していますか？",
        "criteriaIds": ["4-1-3-1", "4-1-3-2", "4-1-3-3", "4-1-3-4"],
        "whyItMatters": "中小企業の情報漏洩・不正侵入の最大原因が「ID・パスワードだけのクラウドへの不正ログイン」です。SCS★3では重要な機密情報を扱うクラウドへの常時2要素以上MFA＋8文字以上PWが絶対条件です。",
        "zeroCostNote": "高価なSSO製品を別途買う必要はありません。Microsoft 365 も Google Workspace も標準プランの追加費用0円で全社員にMFAを強制できます。",
        "prescriptions": {
            "M365": [
                "Microsoft Entra 管理センター（entra.microsoft.com）に全体管理者でサインインし、左メニュー「概要 ＞ プロパティ」最下部の『セキュリティ既定値群の管理』を開いて「有効（Enabled）」にして保存します（Business Basic/Standardでも完全無料・全ユーザにMicrosoft Authenticator MFAが強制されます）。",
                "Business Premiumの場合は「保護 ＞ 条件付きアクセス」で『すべてのユーザーに多要素認証を要求する』ポリシーをONにします。",
                "全スタッフのスマホに無料の『Microsoft Authenticator』アプリを入れて初回登録を完了させ、パスワード最小文字数が8文字以上（推奨12文字以上）であることを確認します（※通話・SMS・MFAアプリ専用で使う私物スマホはSCS-620解説書により適用範囲から除外できるため私物端末管理の負担は増えません！）。"
            ],
            "GOOGLE_WORKSPACE": [
                "Google 管理コンソール（admin.google.com）＞「セキュリティ ＞ 認証 ＞ 2段階認証プロセス」を開きます。",
                "『ユーザーに2段階認証プロセスの有効化を許可する』にチェックを入れ、適用を「オン（強制適用）」に設定します（新規ユーザー猶予期間を7日程度に設定）。",
                "「セキュリティ ＞ 認証 ＞ パスワード管理」を開き、パスワードの最小文字数を『8文字以上（推奨12文字）』に設定して保存します。"
            ],
            "DEFAULT": [
                "重要な機密情報を保存・送受信しているすべてのクラウドサービスの管理画面を開き、「2段階認証／多要素認証（MFA）の全ユーザー必須化」をONにします。",
                "認証要素が「パスワード（知識情報）＋ スマホ認証アプリOTPまたはプッシュ通知・セキュリティキー（所有情報）」など異なる2種類以上になっていることを確認します。",
                "パスワード最低文字数を8文字以上（推奨12文字以上）に設定します。"
            ]
        }
    },
    {
        "clusterId": "CL-02",
        "qNo": 8,
        "howType": "TECH",
        "priority": "CRITICAL",
        "priorityLabel": "最優先（ランサム全滅防止）",
        "estimatedMinutes": 30,
        "title": "ネットワーク分離（遠隔地/オフライン）バックアップと復旧手順",
        "question": "重要な機密情報について、社内PCがランサムウェア感染しても道連れで暗号化されない「分離された遠隔地（または普段抜いてある外付け媒体）バックアップ」とリストア手順書がありますか？",
        "criteriaIds": ["4-3-4-1", "4-3-4-2", "4-3-4-3", "7-1-1-1"],
        "whyItMatters": "PCと常時同期しているクラウドフォルダや繋ぎっぱなしのNASだけでは、ランサムウェア感染時にバックアップごと一斉に暗号化されて会社が止まります。SCS★3では『ネットワーク的に分離されたクラウド領域』または『物理的に切り離された媒体』への遠隔地相当バックアップが必須です。",
        "zeroCostNote": "専用の高額バックアップアプライアンスは不要です。週次・日次でバックアップ後にケーブルを抜いて金庫保管する外付けSSD（1〜2万円）や、一般社員アカウントから切り離された別テナント／法人クラウドバックアップで完全に適合します。",
        "prescriptions": {
            "DEFAULT": [
                "【分離バックアップの確保（4-3-4-2）】重要な機密情報（図面・受発注・顧客・財務データ）について、①一般社員PCと同期しない別クラウドバックアップ領域（またはImmutable世代保管）、または②バックアップ取得時以外は物理的にケーブルを抜いて施錠保管する外付けSSD/HDDを用意し、定期バックアップを開始します。",
                "【対象・頻度・保管期間の定義（4-3-4-1）】パパっと規程メーカー（SCS-DOC-02 第13条・SCS-DOC-04 台帳1）で「日次取得・30日以上世代保管」を定義します。",
                "【目標復旧時間とリストア手順（4-3-4-3, 7-1-1-1）】『感染PCには絶対にバックアップ媒体を直接挿さない（クリーン端末へ復元する）』ルールを明記したSCS-DOC-03 第5章（目標復旧レベルRTO/RPO・リストア手順書）を生成し、1ファイル試しに復元できるかテストします。"
            ]
        }
    },
    {
        "clusterId": "CL-03",
        "qNo": 9,
        "howType": "TECH",
        "priority": "CRITICAL",
        "priorityLabel": "最優先（侵入経路封鎖）",
        "estimatedMinutes": 25,
        "title": "境界ルータ／FWの初期PW変更・WAN側管理画面OFF・未認証通信の全遮断",
        "question": "オフィスのルータ／FWで「初期管理パスワードの変更」「インターネット側からの管理画面ログイン無効化」「外部からの不要なインバウンド通信の全遮断」をすべて確認済みですか？",
        "criteriaIds": ["4-5-1-1", "4-5-1-2", "4-5-1-3", "4-5-1-4", "4-5-1-5", "4-5-1-6", "4-5-1-7"],
        "whyItMatters": "国内中小企業のランサムウェア被害の約半数以上が、ルータやVPN機器の初期パスワード放置・WAN側管理ポート露出・脆弱性放置からの侵入です。",
        "zeroCostNote": "今ある業務用ルータの設定見直しだけで0円で完了します。無理に数百万円のUTMリース契約を結ぶ必要はありません。",
        "prescriptions": {
            "ROUTER_FW_STANDARD": [
                "社内LANからルータ（YAMAHA RTX / バッファロー法人機等）の管理画面にログインし、管理者パスワードを初期値から『15文字以上の英大小文字・数字・記号混在（使い回しなし）』へ変更し、パスワード管理アプリに保管します（4-5-1-1〜3）。",
                "インターネット（WAN）側からの管理画面アクセス（HTTP/HTTPS/SSH/Telnet）およびUPnP・DMZ機能をすべて『無効（社内LAN内限定）』に設定します（4-5-1-1, 4-5-1-7）。",
                "WAN→LAN方向のインバウンドフィルタが『原則すべて遮断（Deny All）』になっていることを確認し、不要なポート開放ルールがあれば即削除した上で、SCS-DOC-04 台帳3-Cに「外部未認証インバウンド全面遮断（開放ポート0件）」と記録します（4-5-1-4〜6）。"
            ],
            "UTM_MANAGED": [
                "UTM管理画面（または保守事業者の設定シート）にて、①デフォルト管理PWが15文字以上の固有PWに変更済であること、②WAN側からの直接ログインが無効（またはクラウド管理コンソールにMFA＋固定IP制限が適用済）であることを確認します（4-5-1-1〜3, 4-5-1-7）。",
                "外部からの未認証インバウンド通信がすべて遮断（Deny All）されていることを確認し、許可ルール一覧（0件またはVPNのみ）をSCS-DOC-04 台帳3-Cに記録・不要ルールを削除します（4-5-1-4〜6）。"
            ],
            "DEFAULT": [
                "オフィスの全ルータ管理画面を開き、初期パスワード（admin/password等）を『15文字以上の固有パスワード』へ変更します。",
                "設定メニューの『リモート管理（インターネット側からの設定画面アクセス）』および『UPnP』を必ずOFFにします。",
                "外部からのインバウンド通信遮断（ファイアウォール機能ON・ポート開放なし）を確認し、SCS-DOC-04 台帳3-Cに記録します。"
            ]
        }
    },
    {
        "clusterId": "CL-04",
        "qNo": 10,
        "howType": "TECH",
        "priority": "HIGH",
        "priorityLabel": "重要（脆弱性悪用防止）",
        "estimatedMinutes": 20,
        "title": "サポート切れOS/機器の排除と「重大脆弱性の14日以内パッチ適用」",
        "question": "サポート終了OS（古いWindows 10等）や機器をゼロにして自動更新をONにし、重大な脆弱性（CVSS 7.0以上等）が出た際に「14日以内」にアップデートする仕組みがありますか？",
        "criteriaIds": ["4-4-4-1", "4-4-4-2"],
        "whyItMatters": "SCS★3の評価基準（4-4-4-2）では、重大・高リスク（CVSS 7.0以上）または悪用が確認された脆弱性に対し『14日以内のパッチ適用（適用できない場合は通信遮断等の緩和策）』が明確に求められます。",
        "zeroCostNote": "IPAの無料メールニュース購読とOS/ルータの自動アップデート設定だけで0円で構築できます。",
        "prescriptions": {
            "DEFAULT": [
                "【EOL排除と自動更新（4-4-4-1）】全PCのWindows Update / macOS自動更新、ブラウザ（Chrome/Edge）、Officeの自動更新をONにします。サポート終了機器があれば廃棄するかインターネットから完全遮断して適用範囲外へ隔離します。",
                "【ルータのファーム自動更新】境界ルータ（YAMAHA/バッファロー等）の「ファームウェア自動更新（深夜帯）」機能を有効にするか、保守会社の自動適用対象であることを確認します。",
                "【脆弱性情報の無料購読と14日ルール（4-4-4-2）】セキュリティ担当部署のメールで『IPA 重要なセキュリティ情報メールニュース』および利用ルータメーカーのセキュリティ通知を購読登録し、CVSS 7.0以上の重大脆弱性通知が来たら台帳（SCS-DOC-04）と照合して14日以内に適用するルール（SCS-DOC-02 第11条）を運用開始します。"
            ]
        }
    },
    {
        "clusterId": "CL-05",
        "qNo": 11,
        "howType": "TECH",
        "priority": "HIGH",
        "priorityLabel": "重要（高額UTM不要の急所）",
        "estimatedMinutes": 20,
        "title": "全PCのマルウェア対策と「不正通信のリアルタイム検知・遮断＆アラート通知」",
        "question": "全PCにウイルス対策ソフト（標準Defender等）を入れ、さらに不正な外部通信をリアルタイム検知・遮断して異常時に担当者へアラート・速報通知が届く設定になっていますか？",
        "criteriaIds": ["4-4-5-1", "4-4-5-2", "4-4-5-3", "5-1-1-1", "5-1-1-2", "5-1-1-3"],
        "whyItMatters": "「5-1-1-1（リアルタイム検知・遮断）」を口実に100万円超のUTMを売り込む業者が急増していますが、IPAの公式適合基準は『社内外ネットワークの境界【又は端末】において』双方向の不正通信を検知・遮断すれば適合と定めています！",
        "zeroCostNote": "UTMがなくても、境界ルータFW＋Windows 11標準のMicrosoft Defender（リアルタイム保護＋ネットワーク保護／SmartScreen悪性サイト・C2遮断）＋ルータ/クラウドの異常アラートメール通知＋判断手順（SCS-DOC-03）で追加費用を抑えてクリア可能です。",
        "prescriptions": {
            "WIN11_DEFENDER": [
                "【マルウェア保護＆定義自動更新（4-4-5-1〜3）】全Windows 11 PCの「Windows セキュリティ ＞ ウイルスと脅威の防止」で『リアルタイム保護』『クラウド提供の保護』がONであること、Windows Updateで定義ファイルが自動更新されていることを確認します。",
                "【端末での双方向不正通信遮断（5-1-1-1）】同じく「Windows セキュリティ ＞ アプリとブラウザーコントロール ＞ 評価ベースの保護（SmartScreen）」および「ファイアウォールとネットワーク保護」をすべてONにし、悪性サイト・C2サーバへの通信をリアルタイム遮断します（M365 Business Premiumの場合はMicrosoft Defender for Businessのネットワーク保護を有効化）。",
                "【異常アラート通知と判断手順（5-1-1-2, 5-1-1-3）】境界ルータの不正アクセス検知メール通知機能およびMicrosoft 365セキュリティアラート通知先を担当部署メール（{{dept_email}}）に設定し、アラート受信時はSCS-DOC-03 第2章2-1の4基準でインシデント判定を行います。"
            ],
            "UTM_MANAGED": [
                "全PC・サーバでマルウェア対策ソフト（リアルタイム保護・定義自動更新・週次スキャン）が稼働していることを確認します（4-4-5-1〜3）。",
                "境界UTMのIPS（侵入防止）・アンチマルウェア・C2不正通信遮断機能が有効であることを確認します（5-1-1-1）。",
                "UTM（または保守監視サービス）から異常検知時に担当部署へ即時アラートメールおよびインシデント速報レポートが通知される設定を確認し、SCS-DOC-03 第2章2-1の判断フローと紐づけます（5-1-1-2〜3）。"
            ],
            "DEFAULT": [
                "全PC・サーバにマルウェア対策ソフトを導入し、リアルタイム保護と定義ファイル自動更新をONにします（4-4-5-1〜3）。",
                "境界機器（UTM/FW）または端末保護機能（ネットワーク保護／EDR）で外→内および内→不正サーバのリアルタイム検知・遮断を有効にします（5-1-1-1）。",
                "異常検知時に担当部署へアラートと速報レポートメールが飛ぶ設定を有効化し、SCS-DOC-03 第2章の判断基準に従ってトリアージする体制を整えます（5-1-1-2〜3）。"
            ]
        }
    },
    {
        "clusterId": "CL-06",
        "qNo": 12,
        "howType": "TECH",
        "priority": "HIGH",
        "priorityLabel": "重要（4桁PINの罠に注意）",
        "estimatedMinutes": 15,
        "title": "PC・スマホの画面ロック（6桁以上PIN/PW＋10回失敗ロック）",
        "question": "すべての業務PC・業務スマホで、離席時の自動画面ロックと「6文字（6桁）以上のパスワードまたはPIN」および連続失敗時のロック制御が設定されていますか？",
        "criteriaIds": ["4-1-4-1", "4-1-4-2"],
        "whyItMatters": "【超頻出の審査落ちトラップ】SCS★3（4-1-4-2）は端末ロック解除に『6文字（6桁）以上のパスワード又はPIN』を要求しています。Windows HelloやiPhoneの初期4桁PINのままだと不適合になります！",
        "zeroCostNote": "全社員に「PINを6桁以上に変更」「離席5〜10分で自動スリープ・ロック」をアナウンスして設定確認するだけで0円でクリアできます。",
        "prescriptions": {
            "DEFAULT": [
                "全業務PC（Windows「設定 ＞ アカウント ＞ サインインオプション ＞ PIN」／Mac「ロック画面」）で、PINまたはパスワードを必ず『6桁（6文字）以上』に変更し、無操作5〜10分で自動画面ロックがかかるよう設定します（4-1-4-2）。",
                "Windows 11標準のアカウントロックアウトしきい値（10回連続失敗でロックアウト：ローカルセキュリティポリシーまたはIntuneで確認可能）およびスマホの連続失敗ロック（iOS/Android標準の試行間隔延長・10回制限）が有効であることを確認します（4-1-4-1）。"
            ]
        }
    },
    {
        "clusterId": "CL-07",
        "qNo": 13,
        "howType": "TECH",
        "priority": "MEDIUM",
        "priorityLabel": "技術設定（マルウェア実行防止）",
        "estimatedMinutes": 20,
        "title": "勝手なフリーソフト導入制限（標準ユーザー運用）とUSB自動再生OFF",
        "question": "社員の日常PCアカウントから管理者権限を外して勝手なソフト導入を制限し、USB等の自動実行（Auto-run）・自動再生を無効化していますか？",
        "criteriaIds": ["4-4-1-1", "4-4-1-2", "4-4-1-3"],
        "whyItMatters": "社員全員がPCのローカル管理者（Administrator）だと、不審ファイルを開いた瞬間にマルウェアがシステム深部へインストールされます。",
        "zeroCostNote": "高価なIT資産管理ソフト（MDM）がなくても、情報システム担当者用のローカル管理者アカウントを1つ作り、社員の普段使いアカウントをWindows標準の『標準ユーザー』に変えるだけで0円で強力なインストール制限がかかります！",
        "prescriptions": {
            "WIN11_DEFENDER": [
                "【標準ユーザー化＆不要ソフト削除（4-4-1-1）】各PCに情シス管理用のローカル管理者アカウントを作成した上で、社員が日常使うアカウントの種類を『標準ユーザー』に変更し、業務に不要なフリーソフト等をアンインストールします。",
                "【自動再生OFF（4-4-1-2）】Windows 11の「設定 ＞ Bluetoothとデバイス ＞ 自動再生」を開き、『すべてのメディアとデバイスで自動再生を使う』を【オフ】に切り替えます。",
                "【サーバ・NW機器変更の承認制（4-4-1-3）】ルータやサーバの設定変更を担当部署の事前承認制とするルール（SCS-DOC-02 第11条第2項）を適用します。"
            ],
            "DEFAULT": [
                "業務端末の一般利用者アカウントを『標準ユーザー（管理者権限なし）』にして許可外ソフトの自由なインストールを制限し、不要ソフトを削除します（4-4-1-1）。",
                "OS設定で外部メディア挿入時の自動実行（auto-run）・自動再生（auto-play）をオフにします（4-4-1-2）。",
                "サーバ・NW機器の設定変更を申請・承認制とします（4-4-1-3 / SCS-DOC-02 第11条）。"
            ]
        }
    },
    {
        "clusterId": "CL-08",
        "qNo": 14,
        "howType": "TECH",
        "priority": "MEDIUM",
        "priorityLabel": "技術＋台帳（特権乗っ取り防止）",
        "estimatedMinutes": 20,
        "title": "管理者（特権）IDの最小限絞り込み・日常IDとの分離・台帳管理",
        "question": "クラウドやルータの「管理者ID」を持つ人を必要最小限（1〜2名等）に絞って台帳で把握し、日常業務アカウントとの分離や不要時の即時削除を行っていますか？",
        "criteriaIds": ["4-1-2-1", "4-1-2-2", "4-1-2-3", "4-1-2-4", "4-1-2-5", "4-1-2-6", "4-1-2-7", "4-1-2-8"],
        "whyItMatters": "「とりあえず役員と古参社員5人に全体管理者権限がついている」「普段メールを読むアカウントに全体管理者権限がつきっぱなし」は、フィッシング1発で全社テナントを乗っ取られる最悪のパターンです。",
        "zeroCostNote": "M365 / Google Workspace上で管理者専用の別ユーザー（ライセンス不要のクラウド管理専用アカウント作成可！）を作るだけで0円で分離できます。",
        "prescriptions": {
            "DEFAULT": [
                "M365 / Google Workspace の管理者一覧を開き、不要な全体管理者権限をすべて外して担当部署の指名管理者（1〜2名）のみに絞ります（4-1-2-3, 4-1-2-8）。可能であれば日常メール用IDとは別に管理作業専用ID（例：admin-sec@...、ライセンス付与不要）を作成してMFAを設定します。",
                "パパっと規程メーカーの『統合管理台帳（SCS-DOC-04）台帳5』に「どの機器・クラウドの管理者IDを誰が保持しているか」を記載し、共有禁止（ルータ等の単一adminはPW管理庫ログで操作者特定）・申請承認制・退職異動時即時削除（SCS-DOC-02 第9条）を適用します（4-1-2-1〜2, 4-1-2-5〜7）。",
                "（※自社開発環境がある企業のみ：4-1-2-4）開発環境の管理者IDで本番環境を操作できないようアカウント・テナントを分離します（開発環境なし企業は自動対象外）。"
            ]
        }
    },
    {
        "clusterId": "CL-09",
        "qNo": 15,
        "howType": "POLICY",
        "priority": "HIGH",
        "priorityLabel": "パパっと規程で一発解消",
        "estimatedMinutes": 10,
        "title": "セキュリティ体制（統括役員・担当窓口）の決定と基本方針の社内公開",
        "question": "セキュリティ統括役員と担当窓口（連絡先リスト含む）を定め、派遣・出向者も含めた全員がいつでも見られる場所に『情報セキュリティ基本方針』を掲載していますか？",
        "criteriaIds": ["1-2-1-1", "1-2-1-2", "1-3-1-1", "1-3-1-2", "1-3-1-3"],
        "whyItMatters": "SCS★3のガバナンス基盤となる5基準です。コンサルに頼むとこれだけで1〜2ヶ月かけて会議をしますが、実態に合った1枚の基本方針を作って社内共有ドライブに置くだけで今日完了します。",
        "zeroCostNote": "本アプリの『パパっと規程メーカー』で会社名と責任者を入れるだけで SCS-DOC-01（基本方針）と連絡網が即完成します。",
        "prescriptions": {
            "DEFAULT": [
                "『パパっと規程メーカー』に会社名・代表者名・統括役員（社長や担当役員）・担当部署を入力し、『情報セキュリティ基本方針（SCS-DOC-01）』と連絡先リスト（SCS-DOC-03 別表1）を生成します。",
                "生成した基本方針を社内ポータル（SharePoint / Google共有ドライブのトップ）または事業所掲示板に置き、全スタッフ（役員・社員・パート・派遣・出向者）へ「ここに常時掲載しました」とメール/チャットで1本周知します（改定時も同様に通知）。"
            ]
        }
    },
    {
        "clusterId": "CL-10",
        "qNo": 16,
        "howType": "POLICY",
        "priority": "MEDIUM",
        "priorityLabel": "パパっと規程で一発解消",
        "estimatedMinutes": 10,
        "title": "全スタッフ（派遣・出向含む）の守秘義務ルールと受入れ初日説明",
        "question": "正社員だけでなく「役員・パート・派遣社員・受入出向者」全員を対象にした守秘義務ルールを定め、入社・受入れ時に説明していますか？",
        "criteriaIds": ["1-2-3-1", "1-2-3-2"],
        "whyItMatters": "「就業規則があるからOK」と思っても、就業規則は正社員しか対象になっておらず『役員・派遣社員・受入出向者』が漏れて審査指摘されるケースが多発します。",
        "zeroCostNote": "SCS-DOC-02 第3条（全従業者等対象の守秘義務＋受入れ初日オリエンテーション説明）とSCS-DOC-05 記録3を使うだけで完璧にカバーできます。",
        "prescriptions": {
            "DEFAULT": [
                "役員・従業員・派遣社員・受入出向者の全員を適用対象と明記した『情報セキュリティ管理規程（SCS-DOC-02）』第3条を制定します（1-2-3-1）。",
                "今後メンバーが入社・受入れする際は、業務開始初日にSCS-DOC-02の守秘義務・パスワードルールを10分説明し、SCS-DOC-05 記録3（受入れオリエンテーション記録）にチェックを残します（1-2-3-2）。"
            ]
        }
    },
    {
        "clusterId": "CL-11",
        "qNo": 17,
        "howType": "POLICY",
        "priority": "HIGH",
        "priorityLabel": "パパっと覚書ひな形で解消",
        "estimatedMinutes": 15,
        "title": "取引先とのNDA（機密取決め）＋「事故発生時の役割・責任」の合意",
        "question": "外部接続先・クラウドを把握した上で、機密情報を共有する取引先と「秘密保持（NDA）」だけでなく「セキュリティ事故発生時の連絡・役割分担」まで取り決めていますか？",
        "criteriaIds": ["2-1-1-1", "2-1-2-1", "2-1-4-1"],
        "whyItMatters": "【超重要】昔結んだ一般的なNDAには『2-1-4-1：インシデント発生時の自社と取引先の役割及び責任』が入っていないことがほとんどです！",
        "zeroCostNote": "弁護士に数十万円払って契約書を作り直さなくても、SCS-DOC-02 巻末付録の『取引先向け情報セキュリティ・インシデント対応1枚覚書』を主要共有先と取り交わすだけでクリアできます。",
        "prescriptions": {
            "DEFAULT": [
                "取引先ポータル（EDI等）や外部SaaSとの接続一覧を『統合管理台帳（SCS-DOC-04）台帳4』に記載します（2-1-1-1）。",
                "機密情報を共有する主要取引先との既存NDA・基本契約書を確認し、①定義・②利用/保管/複製/再提供制限・③返還廃棄（2-1-2-1）に加え、④インシデント発生時の速報と役割責任（2-1-4-1）が含まれているか確認します。不足している先にはSCS-DOC-02 別紙の『1枚覚書ひな形』を取り交わします。"
            ]
        }
    },
    {
        "clusterId": "CL-12",
        "qNo": 18,
        "howType": "POLICY",
        "priority": "HIGH",
        "priorityLabel": "パパっと台帳＆規程で解消",
        "estimatedMinutes": 25,
        "title": "IT機器・NW・クラウド要件・重要な機密情報（6項目）の統合台帳と管理ルール",
        "question": "PC/サーバ・NW機器・利用クラウドの台帳と管理ルールに加え、「重要な機密情報ごとの6項目（管理者・部署・保管場所・期限・開示先・連絡先）」を一覧整理していますか？",
        "criteriaIds": ["3-1-1-1", "3-1-1-2", "3-1-1-3", "3-1-2-1", "3-1-2-2", "3-1-3-1", "3-1-3-2", "3-1-4-1", "3-1-4-3"],
        "whyItMatters": "バラバラのエクセルで管理しようとすると項目漏れ（特に3-1-4-3の必須6カラムや3-1-2-2のNW機器保守事業者カラム漏れ）が起きます。",
        "zeroCostNote": "IPAの要求カラムと100%一致させた『統合管理台帳（SCS-DOC-04）』に手持ちのPC台数・ルータ型番・主要クラウド・重要機密3〜4件を書き込むだけで9基準が一気に片付きます。",
        "prescriptions": {
            "DEFAULT": [
                "『パパっと規程メーカー』でSCS-DOC-02 第5条〜第7条（機器管理4原則・クラウド選定要件・機密区分4要件）および『統合管理台帳（SCS-DOC-04）』を生成します。",
                "SCS-DOC-04の台帳1（重要な機密情報：必須6項目）、台帳2（PC・サーバの製造元・OS・台数）、台帳3（NW所在地・用途、ルータ製造元・型番・保守会社）、台帳4（利用クラウドの規約/DPA確認済チェック）の空欄を自社の実態に合わせて埋めます。"
            ]
        }
    },
    {
        "clusterId": "CL-13",
        "qNo": 19,
        "howType": "POLICY",
        "priority": "MEDIUM",
        "priorityLabel": "パパっと規程＆周知で解消",
        "estimatedMinutes": 15,
        "title": "ユーザID申請承認・退職時即削除・入室制限とパスワード保護ルールの策定・周知",
        "question": "ユーザIDや機密区画入室の「申請承認制・共有禁止・退職時即削除」と、パスワード管理（使い回し禁止・付箋禁止・漏洩疑い時の即時変更手順）を規程化して全員に周知していますか？",
        "criteriaIds": ["4-1-1-1", "4-1-1-2", "4-1-1-3", "4-1-1-4", "4-1-5-1", "4-1-5-2", "4-1-5-3", "4-1-5-4", "4-1-5-5", "4-1-6-1", "4-1-6-2", "4-1-6-3", "4-1-7-1"],
        "whyItMatters": "なんとこの1つのルール整備＋社内周知だけで、★3全81基準のうち『13基準（約16%）』が一気に適合になります！",
        "zeroCostNote": "SCS-DOC-02 第8条・第10条およびSCS-DOC-03 第2章に全13基準の必須条項が完全収録されています。",
        "prescriptions": {
            "DEFAULT": [
                "『パパっと規程メーカー』で生成したSCS-DOC-02 第8条（ユーザID申請承認・共有禁止・退職異動時の速やかな削除・機密エリア入室制限）および第10条（パスワード設定4原則・パスワード管理アプリ/施錠保管・漏洩疑い時の即時変更手順）を社内ポータルに掲載して全員へ周知します。",
                "実際に退職済み社員の古いアカウントがM365 / Google Workspaceに残っていないか今すぐ一度チェックし、残っていれば無効化・削除します。"
            ]
        }
    },
    {
        "clusterId": "CL-14",
        "qNo": 20,
        "howType": "DRILL",
        "priority": "HIGH",
        "priorityLabel": "15分ランナーで今日完了",
        "estimatedMinutes": 15,
        "title": "インシデント手順書整備と「年1回の机上訓練＆6項目統合点検」の実施・記録",
        "question": "5段階インシデント対応手順書（緊急連絡網・報告様式含む）を用意し、直近1年以内に「全社インシデント教育・訓練」と「各ルールの年次点検」を実施して日付入りの記録を残していますか？",
        "criteriaIds": [
            "6-1-1-1", "6-1-1-2", "6-1-1-3", "6-1-1-4", "6-1-1-5", "6-1-1-6",
            "4-2-2-1", "4-2-2-2", "4-2-2-3",
            "1-2-1-3", "2-1-1-2", "3-1-1-4", "3-1-4-2"
        ],
        "whyItMatters": "SCS★3では『直近1年以内に実施した点検日・教育訓練日』を具体的に回答する必要があり（SCS-410 表3「適時性」）、規程だけ作って一度も点検・訓練をしていない会社はここで必ず止まります。",
        "zeroCostNote": "本アプリの『15分机上訓練＆年次統合点検ランナー』を画面上で実施するだけで、実際に初動確認と全6項目の年次点検が完了し、本日日付入りの記録簿（SCS-DOC-05）と13基準分の回答が一発で揃います！",
        "prescriptions": {
            "DEFAULT": [
                "『パパっと規程メーカー』でSCS-DOC-03（5段階インシデント対応手順・当局/取引先連絡ルート・報告書様式）を生成します（6-1-1-1〜3, 6-1-1-5）。",
                "本アプリの『15分机上訓練＆年次統合点検ランナー』を開き、ランサムウェア感染時の初動4ステップ確認（LAN抜線→電話報告→ID隔離→当局/取引先連絡＆分離リストア）および年次6項目点検チェックを実行して、今日の日付入りの『SCS-DOC-05 記録簿』を発行・保存します（残り全基準クリア！）。"
            ]
        }
    }
]

# Verify mathematically that ACTION_CLUSTERS covers ALL 81 criteria with 0 duplicates and 0 omissions!
all_rule_ids = [r["criterionId"] for r in star3_data["rules"]]
clustered_ids = [cid for cl in ACTION_CLUSTERS for cid in cl["criteriaIds"]]
assert len(clustered_ids) == 81, f"Expected 81 clustered IDs, got {len(clustered_ids)}"
assert set(clustered_ids) == set(all_rule_ids), f"Mismatch: {set(all_rule_ids) ^ set(clustered_ids)}"

bundle = {
    "generatedBy": "SCS Commons Bundle Compiler v1.0",
    "envQuestions": ENV_QUESTIONS,
    "actionClusters": ACTION_CLUSTERS,
    "scopeQuestions": scope_qs,
    "star3": star3_data,
    "templates": templates
}

js_out = "window.SCS_COMMONS_DATA = " + json.dumps(bundle, ensure_ascii=False, indent=2) + ";\n"
with open(f"{REPO}/web/scs_bundle_data.js", "w", encoding="utf-8") as f:
    f.write(js_out)

print("Compiled web/scs_bundle_data.js successfully! Size:", len(js_out), "bytes. 20 questions -> 81 criteria verified 100%.")
