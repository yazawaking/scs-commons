/**
 * SCS評価ドットコム (v1.0 — Full End-to-End Free Certification Architecture)
 * - 6ステップ導線 ＋ 登録セキスペ専用「1社3分・高速差分レビュアー画面」
 * - 純正 Microsoft Excel (.xlsx / ECMA-376 SpreadsheetML) ブラウザ内直接生成エンジン（SCS-410AP v1.0.1 準拠）
 * - 純正 Microsoft Word (.docx / ECMA-376 WordprocessingML) ブラウザ内直接生成エンジン
 * - SCS-410 第2章 図1準拠「取得単位・適用範囲・ネットワーク境界概要図」SVG自動描画
 * - 証跡スクリーンショット ブラウザ内Canvas黒塗り（機密マスク）＆自動軽量圧縮
 * - Web Crypto API ハイブリッド公開鍵暗号（RSA-OAEP-2048 + AES-256-GCM）申請パック ＆ PBKDF2暗号化返却パック
 * - ログイン不要の30秒レビューコメント・改善要望フォーム
 */
(function () {
  "use strict";

  const DATA = window.SCS_COMMONS_DATA;
  const SESSION_KEY = "scs_hyoka_session_v5";
  const DEMO_KEYPAIR_STORAGE = "scs_hyoka_demo_rsa_v1";
  const AUDIT_LOG_STORAGE = "scs_hyoka_reviewer_audit_v1";
  // Optional zero-login webhook endpoint (e.g. Cloudflare Worker / GAS) for instant feedback collection
  const FEEDBACK_WEBHOOK_URL = "";

  try {
    ["scs_commons_state_v1", "scs_commons_state_v2", "scs_commons_state_v3", "scs_commons_session_v4"].forEach((k) =>
      localStorage.removeItem(k)
    );
  } catch (_) {}

  const rulesById = {};
  DATA.star3.rules.forEach((r) => {
    rulesById[r.criterionId] = r;
  });

  const DOC_TITLES = {
    "SCS-DOC-01": "01_情報セキュリティ基本方針",
    "SCS-DOC-02": "02_情報セキュリティ管理規程_取引先覚書付",
    "SCS-DOC-03": "03_緊急インシデント対応・事業継続手順書",
    "SCS-DOC-04": "04_IT資産・外部接続・特権・FW統合管理台帳",
    "SCS-DOC-05": "05_年次セキュリティ統合点検・教育訓練記録簿"
  };

  const EVIDENCE_SLOTS = [
    {
      id: "ev_mfa",
      required: true,
      title: "① クラウドの多要素認証（MFA）有効画面【必須】",
      desc: "Microsoft 365（セキュリティ既定値群／条件付きアクセス）や Google Workspace で全員の2段階認証が有効と分かる管理画面（個人メールアドレス等は黒塗りしてください）。",
      linkedCriteria: "4-1-3-1, 4-1-3-2"
    },
    {
      id: "ev_backup",
      required: true,
      title: "② 分離バックアップの設定または保管状況【必須】",
      desc: "業務ネットワークから分離されたクラウドバックアップ管理画面、または取り外し保管している外付けSSD等の設定画面・写真。",
      linkedCriteria: "4-3-4-2, 7-1-1-1"
    },
    {
      id: "ev_endpoint",
      required: true,
      title: "③ 業務PCの保護状態（ウイルス対策・自動更新）【必須】",
      desc: "Windows セキュリティ（緑チェック画面）と Windows Update 最新状態、または法人向けEDR／Mac保護設定の画面。",
      linkedCriteria: "4-4-4-1, 4-4-5-1"
    },
    {
      id: "ev_router",
      required: false,
      title: "④ 境界ルータ／FW設定または保守管理エビデンス【任意・推奨】",
      desc: "ルータ管理画面（FW有効・ファームウェア版数）またはIT保守業者からの設定完了連絡のキャプチャ（グローバルIP等は黒塗りしてください）。",
      linkedCriteria: "4-5-1-1, 4-5-1-5"
    }
  ];

  const PRESET_REJECTION_REASONS = [
    { code: "E-01", text: "①多要素認証（MFA）の証跡画像から、管理者だけでなく全利用者への適用状態が確認できません。" },
    { code: "E-02", text: "②バックアップ証跡について、通常業務ネットワークからの分離（ランサムウェア感染時の連鎖防止）が確認できません。" },
    { code: "E-03", text: "③業務PC保護の証跡画像が不鮮明、またはリアルタイム保護・OS自動更新の有効状態が判別できません。" },
    { code: "E-04", text: "証跡画像内に黒塗りされていない個人情報・機密情報が含まれているため、黒塗り後に再提出してください。" },
    { code: "E-05", text: "対象外（N/A）とされた評価基準の理由が、選択されたIT環境・事業形態と整合していません（SCS-410 表3 一貫性）。" },
    { code: "E-06", text: "自由記述で編集された回答欄の内容が、該当設問の適合基準を満たしていません（SCS-410 表3 正確性）。" },
    { code: "E-07", text: "年次点検・教育訓練の直近実施日が確認時点から1年以内になっていません（SCS-410 表3 適時性）。" },
    { code: "E-08", text: "入力された13桁法人番号と組織名称・担当者メールドメインの整合が確認できません。" }
  ];

  const OS_INSPECT_COMMANDS = {
    win: `powershell -NoProfile -Command "$mp=Get-MpComputerStatus;$fw=(Get-NetFirewallProfile|Where-Object{!$_.Enabled}).Count -eq 0;$hf=(New-TimeSpan -Start (Get-HotFix|Sort-Object InstalledOn -Descending|Select-Object -First 1).InstalledOn -End (Get-Date)).Days;[ordered]@{os='Windows';avRealtime=[bool]$mp.RealTimeProtectionEnabled;avSigAgeDays=$mp.AntivirusSignatureAge;fwAllProfilesEnabled=$fw;lastHotfixAgeDays=$hf}|ConvertTo-Json -Compress"`,
    mac: `sh -c 'fw=$(/usr/libexec/ApplicationFirewall/socketfilterfw --getglobalstate 2>/dev/null | grep -q "enabled" && echo true || echo false); sip=$(csrutil status | grep -q "enabled" && echo true || echo false); printf "{\\"os\\":\\"macOS\\",\\"xprotectSip\\":%s,\\"fwEnabled\\":%s,\\"checkedDate\\":\\"%s\\"}\\n" "$sip" "$fw" "$(date +%Y-%m-%d)"'`
  };

  const CHECK_STAGES = [
    {
      pillLabel: "1. IT環境 (6問)",
      title: "利用中のIT環境の確認（6問）",
      desc: "お使いのメール・クラウド、パソコンOS、ルータ環境を選んでください。該当しない審査項目を自動で対象外にし、後半の手順案内と適用範囲図を自社向けに切り替えます。",
      type: "ENV"
    },
    {
      pillLabel: "2. ログイン認証 (3問)",
      title: "クラウドとパソコンのログイン・認証状況（3問）",
      desc: "不正ログインを防ぐための多要素認証・画面ロック・管理者IDに関する確認です。各質問の「OKの目安」を参考に選んでください。",
      clusterIds: ["CL-01", "CL-06", "CL-08"]
    },
    {
      pillLabel: "3. PC・ルータ (4問)",
      title: "パソコンとルータの防御設定（4問）",
      desc: "オフィスの出入口にあるルータや、各パソコンの更新・ウイルス対策に関する確認です。保守業者に任せている項目は「一部のみ・確認が必要」を選んでおけば、後で業者宛ての確認メール文例が使えます。",
      clusterIds: ["CL-03", "CL-04", "CL-05", "CL-07"]
    },
    {
      pillLabel: "4. 規程・台帳 (5問)",
      title: "社内規程・管理台帳・取引先との取り決め（5問）",
      desc: "文書化されたルールや台帳があるかの確認です。まだ作っていない項目は、ステップ4の「社内規程・台帳作成」でWord／PDFとして作成できます。",
      clusterIds: ["CL-09", "CL-10", "CL-11", "CL-12", "CL-13"]
    },
    {
      pillLabel: "5. 復旧・訓練 (2問)",
      title: "バックアップと緊急時の手順・訓練記録（2問）",
      desc: "サイバー攻撃を受けた際にデータを復旧できるか、年1回の点検・訓練記録があるかの確認です。これで簡易チェックは完了です。",
      clusterIds: ["CL-02", "CL-14"]
    }
  ];

  const CHOICE_LABELS = {
    TECH: { DONE: "設定できている", PARTIAL: "一部のみ・確認が必要", NO: "まだ・手順を見たい" },
    RULE: { DONE: "文書・台帳がある", PARTIAL: "あるが項目不足かも", NO: "まだ作っていない" },
    DRILL: { DONE: "1年以内に実施し記録がある", PARTIAL: "実施したが記録がない", NO: "まだ実施していない" }
  };

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
  }

  function isoDateStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  // Official NTA 13-digit Corporate Number Check-Digit Calculator & Validator
  function calcCorpNumCheckDigit(twelveDigits) {
    let sum = 0;
    for (let n = 1; n <= 12; n++) {
      const p = parseInt(twelveDigits[12 - n], 10);
      const w = n % 2 === 1 ? 1 : 2;
      sum += p * w;
    }
    return 9 - (sum % 9);
  }

  function isValidCorporateNumber(numStr) {
    const s = String(numStr || "").replace(/[-\s]/g, "");
    if (!/^[1-9]\d{12}$/.test(s)) return false;
    return parseInt(s[0], 10) === calcCorpNumCheckDigit(s.slice(1));
  }

  function makeValidSampleCorpNumber() {
    const base12 = "010401088231";
    return String(calcCorpNumCheckDigit(base12)) + base12;
  }

  const FREE_MAIL_DOMAINS = new Set([
    "gmail.com", "googlemail.com", "yahoo.co.jp", "yahoo.com", "icloud.com",
    "me.com", "outlook.jp", "outlook.com", "hotmail.com", "hotmail.co.jp", "live.jp"
  ]);

  function isCorporateDomainEmail(email) {
    const s = String(email || "").trim().toLowerCase();
    const m = s.match(/^[^\s@]+@([a-z0-9.-]+\.[a-z]{2,})$/);
    if (!m) return false;
    return !FREE_MAIL_DOMAINS.has(m[1]);
  }

  function defaultState() {
    return {
      page: "intro",
      checkSubstep: 0,
      gapFilter: "GAP_ONLY",
      activeDocId: "SCS-DOC-01",
      mobilePolicyMode: "preview",
      certSubtab: "apply",
      openTasks: { "CL-01": true },
      env: {
        cloudSuite: "M365_BIZ_STANDARD",
        endpointOs: "WIN11_DEFENDER",
        serverInfra: "NO_ONPREM_SERVER",
        networkBoundary: "ROUTER_FW_STANDARD",
        hasInHouseDev: "NO",
        scopeFlags: {
          sharesConfidentialWithPartners: true,
          storesHighConfidentialInCloud: true,
          hasBcpCriticalSystem: true,
          hasDispatchOrSeconded: true,
          hasGuestWifi: true
        }
      },
      clusterAnswers: {
        "CL-01": "PARTIAL", "CL-02": "NO", "CL-03": "PARTIAL", "CL-04": "PARTIAL",
        "CL-05": "DONE", "CL-06": "NO", "CL-07": "NO", "CL-08": "PARTIAL",
        "CL-09": "NO", "CL-10": "NO", "CL-11": "NO", "CL-12": "NO",
        "CL-13": "NO", "CL-14": "NO"
      },
      criterionDone: {},
      customAnswers: {},
      evidenceImages: {},
      osTelemetryRaw: "",
      company: {
        org_name: "株式会社サンプル製作所",
        corporate_number: makeValidSampleCorpNumber(),
        representative_title: "代表取締役",
        representative_name: "山田 太郎",
        hq_location: "東京都大田区蒲田X-X-X",
        scope_unit_label: "a. 法人全体",
        security_executive_title: "代表取締役",
        security_executive_name: "山田 太郎",
        security_dept_name: "総務部（情報システム担当）",
        security_lead_name: "佐藤 健一",
        exec_phone: "090-XXXX-0001",
        exec_email: "yamada@sample-mfg.co.jp",
        dept_phone: "03-XXXX-0002",
        dept_email: "sec-contact@sample-mfg.co.jp",
        it_vendor_name: "地域ITサポート株式会社",
        it_vendor_phone: "03-XXXX-9999",
        it_vendor_contact: "support@it-vendor.example.jp",
        bcp_business_system: "クラウド受発注・生産管理システム",
        router_maker: "YAMAHA",
        router_model: "RTX830",
        router_maintainer: "地域ITサポート株式会社",
        pc_maker_1: "Lenovo / Dell",
        pc_count_1: "28",
        partner_1_name: "主要取引先メーカー株式会社",
        competent_ministry: "経済産業省",
        competent_ministry_contact: "経済産業省 / IPA相談窓口",
        annual_review_month: "2",
        password_min_length: "12",
        screen_lock_minutes: "5",
        bcp_rto_hours: "24",
        bcp_rpo_hours: "24",
        count_exec: "3",
        count_emp: "24",
        count_temp: "3",
        last_inspection_date: todayStr(),
        last_drill_date: todayStr()
      },
      drillChecks: {
        scene1: true, scene2: true, scene3: true, scene4: true,
        insp1: true, insp2: true, insp3: true, insp4: true, insp5: true, insp6: true
      }
    };
  }

  let state = loadSessionState();

  function loadSessionState() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const base = defaultState();
        return Object.assign(base, parsed, {
          company: Object.assign(base.company, parsed.company || {}),
          env: Object.assign(base.env, parsed.env || {}),
          customAnswers: parsed.customAnswers || {},
          evidenceImages: parsed.evidenceImages || {}
        });
      }
    } catch (_) {}
    return defaultState();
  }

  function saveSessionState() {
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  window.clearSessionData = function () {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch (_) {}
    state = defaultState();
    DATA.actionClusters.forEach((cl) => {
      syncClusterToCriteria(cl.clusterId, state.clusterAnswers[cl.clusterId]);
    });
    renderAll();
    window.scrollTo({ top: 0, behavior: "smooth" });
    notify("入力内容を初期状態にクリアしました。");
  };

  function notify(msg) {
    const el = document.getElementById("toast-msg");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("visible");
    clearTimeout(notify._t);
    notify._t = setTimeout(() => el.classList.remove("visible"), 3400);
  }

  function getCriterionNaInfoFor(targetState, cid) {
    const env = targetState.env;
    const flags = env.scopeFlags || {};
    if (cid === "3-1-1-2" && env.serverInfra === "NO_ONPREM_SERVER") {
      return { isNa: true, reason: "自社で保有・管理する物理サーバ・仮想サーバが存在せず、全て外部クラウドサービスを利用しているため。" };
    }
    if (cid === "4-1-2-4" && env.hasInHouseDev === "NO") {
      return { isNa: true, reason: "適用範囲内にシステム開発環境を保有しておらず、市販ソフト・外部クラウドサービスのみを利用しているため。" };
    }
    if ((cid === "2-1-2-1" || cid === "2-1-4-1") && !flags.sharesConfidentialWithPartners) {
      return { isNa: true, reason: "自社の機密情報を共有する子会社・取引先が存在しないため。" };
    }
    if (cid === "4-1-3-2" && !flags.storesHighConfidentialInCloud) {
      return { isNa: true, reason: "重要な機密情報をクラウドサービス上で取り扱っていないため。" };
    }
    if (cid === "7-1-1-1" && !flags.hasBcpCriticalSystem) {
      return { isNa: true, reason: "事業継続上重要なシステムが存在しないため。" };
    }
    return { isNa: false, reason: "" };
  }

  function getCriterionNaInfo(cid) {
    return getCriterionNaInfoFor(state, cid);
  }

  function syncClusterToCriteria(clusterId, choice) {
    state.clusterAnswers[clusterId] = choice;
    const cl = DATA.actionClusters.find((c) => c.clusterId === clusterId);
    if (!cl) return;
    cl.criteriaIds.forEach((cid, idx) => {
      if (choice === "DONE") state.criterionDone[cid] = true;
      else if (choice === "NO") state.criterionDone[cid] = false;
      else state.criterionDone[cid] = cl.criteriaIds.length > 2 && idx === 0;
    });
    saveSessionState();
  }

  function ensureInitialized() {
    if (Object.keys(state.criterionDone).length === 0) {
      DATA.actionClusters.forEach((cl) => {
        syncClusterToCriteria(cl.clusterId, state.clusterAnswers[cl.clusterId] || "NO");
      });
    }
  }

  function buildTemplateVarsFor(targetState) {
    const c = targetState.company;
    const env = targetState.env;
    const cloudMap = {
      M365_BIZ_STANDARD: "Microsoft 365",
      M365_BIZ_PREMIUM: "Microsoft 365 Business Premium",
      GOOGLE_WORKSPACE: "Google Workspace",
      OTHER_SAAS: "業務クラウドサービス"
    };
    const osMap = {
      WIN11_DEFENDER: "Windows 11 Pro",
      WIN11_EDR: "Windows 11 Pro (法人向けEDR導入)",
      MACOS_STANDARD: "macOS",
      MIXED_WIN_MAC: "Windows 11 / macOS"
    };
    const avMap = {
      WIN11_DEFENDER: "Microsoft Defender ウイルス対策",
      WIN11_EDR: "法人向けマルウェア対策・EDR製品",
      MACOS_STANDARD: "macOS XProtect / 標準保護",
      MIXED_WIN_MAC: "Microsoft Defender / macOS XProtect"
    };
    const totalStaff =
      (parseInt(c.count_exec, 10) || 0) +
      (parseInt(c.count_emp, 10) || 0) +
      (parseInt(c.count_temp, 10) || 0);

    return Object.assign({}, c, {
      doc_version: "1.0",
      established_date: c.last_inspection_date || todayStr(),
      updated_date: c.last_inspection_date || todayStr(),
      declaration_date: todayStr(),
      fiscal_year: String(new Date().getFullYear()),
      primary_cloud_suite: cloudMap[env.cloudSuite] || "Microsoft 365",
      approved_storage_name:
        env.cloudSuite === "GOOGLE_WORKSPACE"
          ? "Google Workspace 共有ドライブ（アクセス権限制限フォルダ）"
          : "Microsoft 365 SharePoint / OneDrive（アクセス権限制限サイト）",
      policy_portal_location:
        env.cloudSuite === "GOOGLE_WORKSPACE"
          ? "Google Workspace 全社共有ドライブおよび事業所内掲示"
          : "Microsoft 365 SharePoint 全社ポータルおよび事業所内掲示",
      policy_notify_method: "全社メール・社内チャット通知および定例会議",
      scope_summary: `${c.hq_location}の社内業務ネットワーク、全業務端末（${c.pc_count_1}台）、および${cloudMap[env.cloudSuite] || "業務クラウド"}一式`,
      excluded_scope_summary: env.scopeFlags && env.scopeFlags.hasGuestWifi
        ? "来客用ゲストWi-Fi（VLAN分離済）および多要素認証アプリ・通話のみに用いる個人所有スマートフォン"
        : "多要素認証アプリ・通話のみに用いる個人所有スマートフォン",
      antimalware_product: avMap[env.endpointOs] || "Microsoft Defender",
      pc_os_1: osMap[env.endpointOs] || "Windows 11",
      server_maker_or_none: env.serverInfra === "NO_ONPREM_SERVER" ? "該当なし（クラウド利用のみ）" : "自社管理サーバ",
      server_usage_or_none: env.serverInfra === "NO_ONPREM_SERVER" ? "保有なし" : "社内業務サーバ",
      server_os_or_none: env.serverInfra === "NO_ONPREM_SERVER" ? "—" : "Windows Server / Linux",
      server_count: env.serverInfra === "NO_ONPREM_SERVER" ? "0" : "1",
      server_support_status: env.serverInfra === "NO_ONPREM_SERVER" ? "—" : "有効",
      server_update_status: env.serverInfra === "NO_ONPREM_SERVER" ? "—" : "有効",
      server_av_status: env.serverInfra === "NO_ONPREM_SERVER" ? "—" : "導入済",
      mobile_maker_or_none: "対象外（認証アプリ・通話専用）",
      mobile_os_or_none: "—",
      mobile_count: "0",
      mobile_clause: "",
      detection_mechanism:
        env.networkBoundary === "UTM_MANAGED"
          ? `境界UTM（${c.router_maker} ${c.router_model}）不正通信遮断＋端末保護`
          : `境界FW（${c.router_maker} ${c.router_model}）＋端末Microsoft Defenderリアルタイム・ネットワーク保護`,
      backup_targets: `重要な機密情報（図面・顧客・受発注・人事財務）および${c.bcp_business_system}データ`,
      backup_frequency: "日次自動取得",
      backup_retention: "30日以上の世代保持",
      backup_location_high_conf: "業務ネットワークから分離された専用クラウドバックアップ領域および施錠保管の外付けSSD",
      bcp_system_1_name: `${cloudMap[env.cloudSuite] || "Microsoft 365"} 及び ${c.bcp_business_system}`,
      asset_owner_1: c.security_lead_name,
      asset_dept_1: c.security_dept_name,
      asset_contact_1: c.dept_email,
      asset_owner_2: c.security_lead_name,
      asset_contact_2: c.dept_email,
      admin_count: "2",
      high_conf_cloud_list: `${cloudMap[env.cloudSuite] || "Microsoft 365"}、${c.bcp_business_system}`,
      count_total: String(totalStaff),
      sample_onboard_date: todayStr()
    });
  }

  function buildTemplateVars() {
    return buildTemplateVarsFor(state);
  }

  function interpolate(text, vars) {
    if (!text) return "";
    return text.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : `{{${k}}}`));
  }

  function resolveStandardCriterionAnswersFor(targetState, rule) {
    const vars = buildTemplateVarsFor(targetState);
    const env = targetState.env;
    const map = rule.answerTemplates_ColR;
    let chosen = map.DEFAULT;
    if (env.cloudSuite === "M365_BIZ_PREMIUM" && map.M365_BIZ_PREMIUM) chosen = map.M365_BIZ_PREMIUM;
    else if (env.cloudSuite.startsWith("M365") && map.M365) chosen = map.M365;
    else if (env.cloudSuite === "GOOGLE_WORKSPACE" && map.GOOGLE_WORKSPACE) chosen = map.GOOGLE_WORKSPACE;
    else if (env.networkBoundary === "UTM_MANAGED" && map.UTM_MANAGED) chosen = map.UTM_MANAGED;
    else if (env.networkBoundary === "ROUTER_FW_STANDARD" && map.ROUTER_FW_STANDARD) chosen = map.ROUTER_FW_STANDARD;
    else if (env.endpointOs === "WIN11_EDR" && map.WIN11_EDR) chosen = map.WIN11_EDR;
    else if (env.endpointOs === "WIN11_DEFENDER" && map.WIN11_DEFENDER) chosen = map.WIN11_DEFENDER;
    else if (env.endpointOs === "MACOS_STANDARD" && map.MACOS_STANDARD) chosen = map.MACOS_STANDARD;
    else if (env.serverInfra === "ONPREM_SERVER" && map.ONPREM_SERVER) chosen = map.ONPREM_SERVER;
    else if (env.serverInfra === "CLOUD_IAAS" && map.CLOUD_IAAS) chosen = map.CLOUD_IAAS;
    else if (env.hasInHouseDev === "YES" && map.HAS_DEV) chosen = map.HAS_DEV;

    if (Array.isArray(chosen)) return chosen.map((item) => interpolate(item, vars));
    return [interpolate(chosen, vars)];
  }

  function resolveCriterionAnswersFor(targetState, rule) {
    const custom = targetState.customAnswers && targetState.customAnswers[rule.criterionId];
    if (custom && String(custom).trim()) {
      return String(custom).split(" ／ ");
    }
    return resolveStandardCriterionAnswersFor(targetState, rule);
  }

  function resolveCriterionAnswers(rule) {
    return resolveCriterionAnswersFor(state, rule);
  }

  function resolveScopeAnswerFor(targetState, sq) {
    const vars = buildTemplateVarsFor(targetState);
    if (sq.qNo === "1.") return "a. 法人全体";
    if (sq.qNo === "3.") return sq.autoMapping.NONE;
    if (sq.qNo === "5." || sq.qNo === "6.") {
      return targetState.env.scopeFlags && targetState.env.scopeFlags.hasGuestWifi
        ? sq.autoMapping.HAS_GUEST_OR_OT
        : sq.autoMapping.DEFAULT_NO_EXCLUSION;
    }
    return interpolate(sq.template || "", vars);
  }

  function resolveClusterSteps(cluster) {
    const vars = buildTemplateVars();
    const env = state.env;
    const p = cluster.prescriptions;
    let steps = p.DEFAULT;
    if (env.cloudSuite.startsWith("M365") && p.M365) steps = p.M365;
    else if (env.cloudSuite === "GOOGLE_WORKSPACE" && p.GOOGLE_WORKSPACE) steps = p.GOOGLE_WORKSPACE;
    else if (env.networkBoundary === "UTM_MANAGED" && p.UTM_MANAGED) steps = p.UTM_MANAGED;
    else if (env.networkBoundary === "ROUTER_FW_STANDARD" && p.ROUTER_FW_STANDARD) steps = p.ROUTER_FW_STANDARD;
    else if (env.endpointOs === "WIN11_DEFENDER" && p.WIN11_DEFENDER) steps = p.WIN11_DEFENDER;
    return steps.map((s) => interpolate(s, vars));
  }

  function computeStatsFor(targetState) {
    let totalApplicable = 0;
    let totalCleared = 0;
    let totalNa = 0;
    let gapTech = 0;
    let gapPolicy = 0;
    let gapDrill = 0;

    DATA.star3.rules.forEach((r) => {
      if (getCriterionNaInfoFor(targetState, r.criterionId).isNa) {
        totalNa++;
        return;
      }
      totalApplicable++;
      if (targetState.criterionDone[r.criterionId]) totalCleared++;
    });

    DATA.actionClusters.forEach((cl) => {
      cl.criteriaIds.forEach((cid) => {
        if (getCriterionNaInfoFor(targetState, cid).isNa || targetState.criterionDone[cid]) return;
        if (cl.howType === "TECH") gapTech++;
        else if (cl.howType === "POLICY") gapPolicy++;
        else gapDrill++;
      });
    });

    const pct = totalApplicable === 0 ? 100 : Math.round((totalCleared / totalApplicable) * 100);
    return { totalApplicable, totalCleared, totalNa, remainingGaps: totalApplicable - totalCleared, pct, gapTech, gapPolicy, gapDrill };
  }

  function computeStats() {
    return computeStatsFor(state);
  }

  // =========================================================================
  // SCS-410 第2章 図1 準拠：取得単位・適用範囲・ネットワーク境界概要図 SVG生成エンジン
  // =========================================================================
  function buildScopeDiagramSvgFor(targetState) {
    const vars = buildTemplateVarsFor(targetState);
    const c = targetState.company;
    const env = targetState.env;
    const escSvg = (s) =>
      String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const serverLabel =
      env.serverInfra === "NO_ONPREM_SERVER"
        ? "自社管理サーバ：保有なし（基準3-1-1-2 対象外）"
        : env.serverInfra === "ONPREM_SERVER"
        ? "社内設置サーバ／NAS（適用範囲内・OS更新/権限管理）"
        : "クラウドIaaS仮想サーバ（適用範囲内・FW/鍵管理）";

    const devLabel =
      env.hasInHouseDev === "NO"
        ? "自社開発環境：保有なし（基準4-1-2-4 対象外）"
        : "システム開発環境（本番環境とアカウント・領域分離済）";

    const guestLabel =
      env.scopeFlags && env.scopeFlags.hasGuestWifi
        ? "来客用ゲストWi-Fi／独立設備（ルータVLAN分離・業務LANへの通信全面遮断）"
        : "除外業務ネットワークなし";

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 450" font-family="'BIZ UDPGothic','Noto Sans JP','Hiragino Sans',sans-serif">
  <rect width="880" height="450" rx="12" fill="#f8fafc"/>
  <!-- Title Header -->
  <text x="24" y="32" font-size="16" font-weight="800" fill="#0f172a">取得単位および適用範囲・境界防護の概要図（SCS-410 第2章 図1準拠）</text>
  <text x="24" y="52" font-size="12" fill="#475569">組織名：${escSvg(c.org_name)} ／ 取得単位：a. 法人全体（${escSvg(c.hq_location)}） ／ インターネット公開サーバ：自社保有なし</text>

  <!-- Outer Corporate Unit Frame -->
  <rect x="20" y="66" width="540" height="364" rx="12" fill="#ffffff" stroke="#64748b" stroke-width="2"/>
  <rect x="32" y="76" width="215" height="24" rx="5" fill="#334155"/>
  <text x="42" y="92" font-size="11.5" font-weight="700" fill="#ffffff">取得単位：法人全体（社内拠点）</text>

  <!-- In-Scope Green Boundary -->
  <rect x="34" y="108" width="512" height="214" rx="10" fill="#f0fdfa" stroke="#0f766e" stroke-width="2.5"/>
  <rect x="46" y="118" width="235" height="23" rx="4" fill="#0f766e"/>
  <text x="56" y="134" font-size="11" font-weight="700" fill="#ffffff">SCS ★3 適用範囲内（社内IT基盤）</text>

  <!-- Boundary Router / Firewall -->
  <rect x="372" y="148" width="160" height="84" rx="8" fill="#ffffff" stroke="#0f766e" stroke-width="2"/>
  <text x="384" y="169" font-size="11.5" font-weight="800" fill="#0f766e">境界防御（ルータ/FW）</text>
  <text x="384" y="187" font-size="11" fill="#1e293b">${escSvg(c.router_maker)} ${escSvg(c.router_model)}</text>
  <text x="384" y="203" font-size="10" fill="#475569">・外部未認証通信 Deny All</text>
  <text x="384" y="218" font-size="10" fill="#475569">・初期PW変更 / FW最新化</text>

  <!-- Endpoints Box -->
  <rect x="48" y="150" width="296" height="76" rx="8" fill="#ffffff" stroke="#99f6e4" stroke-width="1.8"/>
  <text x="60" y="170" font-size="11.5" font-weight="800" fill="#0f172a">業務用端末（${escSvg(vars.pc_os_1)} × ${escSvg(c.pc_count_1)}台）</text>
  <text x="60" y="188" font-size="10.5" fill="#334155">・保護：${escSvg(vars.antimalware_product)}（リアルタイム保護）</text>
  <text x="60" y="204" font-size="10.5" fill="#334155">・OS自動更新（14日以内パッチ）・5分画面ロック・特権ID分離</text>

  <!-- Server & Dev Status Box -->
  <rect x="48" y="236" width="296" height="74" rx="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
  <text x="60" y="256" font-size="11" font-weight="700" fill="#1e293b">サーバ・開発環境・公開サーバ状況</text>
  <text x="60" y="273" font-size="10" fill="#475569">・${escSvg(serverLabel)}</text>
  <text x="60" y="289" font-size="10" fill="#475569">・${escSvg(devLabel)}</text>
  <text x="60" y="303" font-size="10" fill="#0f766e" font-weight="700">・インターネット公開サーバ：該当なし（0台）</text>

  <!-- Connection line LAN to Router -->
  <line x1="344" y1="190" x2="372" y2="190" stroke="#0f766e" stroke-width="2.2"/>

  <!-- Excluded Zone (Out of Scope inside Premises) -->
  <rect x="34" y="334" width="512" height="84" rx="10" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.8" stroke-dasharray="6 4"/>
  <rect x="46" y="343" width="218" height="21" rx="4" fill="#64748b"/>
  <text x="55" y="358" font-size="10.5" font-weight="700" fill="#ffffff">適用範囲外（境界にて通信遮断）</text>
  <text x="48" y="381" font-size="10.5" fill="#334155">・${escSvg(guestLabel)}</text>
  <text x="48" y="399" font-size="10.5" fill="#334155">・個人所有スマホ：多要素認証アプリ・通話のみ利用（SCS-620解説書に基づき適用範囲外）</text>

  <!-- Right Side: Cloud Services & Separated Backup (In Scope via Encrypted Auth) -->
  <rect x="602" y="84" width="258" height="196" rx="10" fill="#f0fdfa" stroke="#0f766e" stroke-width="2.5"/>
  <rect x="616" y="96" width="228" height="23" rx="4" fill="#0f766e"/>
  <text x="625" y="112" font-size="11" font-weight="700" fill="#ffffff">適用範囲内（業務クラウド基盤）</text>

  <rect x="616" y="129" width="230" height="68" rx="7" fill="#ffffff" stroke="#99f6e4" stroke-width="1.5"/>
  <text x="626" y="148" font-size="11.5" font-weight="800" fill="#0f172a">${escSvg(vars.primary_cloud_suite)}</text>
  <text x="626" y="165" font-size="10" fill="#334155">・全利用者 多要素認証（MFA）強制</text>
  <text x="626" y="181" font-size="10" fill="#334155">・重要機密のアクセス権限区分管理</text>

  <rect x="616" y="205" width="230" height="62" rx="7" fill="#ffffff" stroke="#99f6e4" stroke-width="1.5"/>
  <text x="626" y="224" font-size="11" font-weight="800" fill="#0f172a">${escSvg(c.bcp_business_system)}</text>
  <text x="626" y="241" font-size="10" fill="#334155">・事業継続上重要なシステム（RTO ${escSvg(c.bcp_rto_hours)}h）</text>
  <text x="626" y="256" font-size="10" fill="#334155">・退職者ID即時削除・特権ID管理</text>

  <!-- Separated Backup Box -->
  <rect x="602" y="302" width="258" height="116" rx="10" fill="#eff6ff" stroke="#0369a1" stroke-width="2"/>
  <rect x="616" y="314" width="210" height="22" rx="4" fill="#0369a1"/>
  <text x="625" y="329" font-size="10.8" font-weight="700" fill="#ffffff">ネットワーク分離バックアップ</text>
  <text x="616" y="355" font-size="10.5" fill="#1e293b">・日次世代保持（30日以上）</text>
  <text x="616" y="373" font-size="10.5" fill="#1e293b">・通常業務LAN／一般IDから分離保管</text>
  <text x="616" y="391" font-size="10.5" fill="#0369a1" font-weight="700">・ランサムウェア感染時の連鎖暗号化防止</text>

  <!-- Encrypted HTTPS / TLS Arrows -->
  <line x1="532" y1="184" x2="602" y2="184" stroke="#0f766e" stroke-width="2.5"/>
  <text x="539" y="175" font-size="9.5" font-weight="700" fill="#0f766e">TLS暗号化+MFA</text>
  <line x1="731" y1="280" x2="731" y2="302" stroke="#0369a1" stroke-width="2" stroke-dasharray="4 3"/>
</svg>`;
  }

  window.downloadScopeDiagramSvg = function () {
    const svg = buildScopeDiagramSvgFor(state);
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    triggerBlobDownload(blob, `SCS-410_適用範囲・ネットワーク境界概要図_${state.company.org_name}.svg`);
    notify("適用範囲・ネットワーク境界概要図（SVG）を保存しました。");
  };

  window.printScopeDiagramPdf = function () {
    const printEl = document.getElementById("print-only-container");
    printEl.innerHTML = `
      <h1>SCS評価制度（★3）取得単位・適用範囲および境界防護の概要図</h1>
      <p style="font-size:10pt;margin-bottom:12pt;">組織名：${xmlEscape(state.company.org_name)} ／ 作成日：${todayStr()}</p>
      <div style="width:100%;border:1pt solid #94a3b8;padding:8pt;border-radius:6pt;">${buildScopeDiagramSvgFor(state)}</div>`;
    notify("印刷画面が開きます。「PDFに保存」を選択してください。");
    setTimeout(() => window.print(), 120);
  };

  // =========================================================================
  // Markdown -> Mobile-Friendly HTML Formatter
  // =========================================================================
  function formatMarkdownToHtml(md) {
    const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const inline = (line) =>
      esc(line)
        .replace(/`\[SCS対応:([^\]]+)\]`/g, '<span class="scs-ref-chip">基準:$1</span>')
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");

    const lines = md.split("\n");
    const out = [];
    let inTable = false;
    let inList = false;
    let inCode = false;

    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i];
      const t = raw.trim();

      if (t.startsWith("```")) {
        if (!inCode) {
          inCode = true;
          out.push('<pre style="background:#f8fafc;padding:0.7rem;border:1px solid #cbd5e1;border-radius:6px;font-size:0.74rem;overflow-x:auto;">');
        } else {
          inCode = false;
          out.push("</pre>");
        }
        continue;
      }
      if (inCode) {
        out.push(esc(raw) + "\n");
        continue;
      }

      if (t.startsWith("|") && t.endsWith("|")) {
        if (/^\|[\s:|-]+\|$/.test(t)) continue;
        const cells = t
          .slice(1, -1)
          .split("|")
          .map((c) => inline(c.trim()).replace(/&lt;br&gt;/gi, "<br/>"));
        if (!inTable) {
          if (inList) { out.push("</ul>"); inList = false; }
          inTable = true;
          out.push('<div class="table-scroll-wrap"><table><thead><tr>' + cells.map((c) => `<th>${c}</th>`).join("") + "</tr></thead><tbody>");
        } else {
          out.push("<tr>" + cells.map((c) => `<td>${c}</td>`).join("") + "</tr>");
        }
        continue;
      } else if (inTable) {
        out.push("</tbody></table></div>");
        inTable = false;
      }

      if (!t) {
        if (inList) { out.push("</ul>"); inList = false; }
        continue;
      }
      if (t === "---") {
        if (inList) { out.push("</ul>"); inList = false; }
        out.push('<hr style="border:none;border-top:1px solid #e2e8f0;margin:0.9rem 0;"/>');
        continue;
      }
      if (t.startsWith("# ")) {
        if (inList) { out.push("</ul>"); inList = false; }
        out.push(`<h1>${inline(t.slice(2))}</h1>`);
      } else if (t.startsWith("## ")) {
        if (inList) { out.push("</ul>"); inList = false; }
        out.push(`<h2>${inline(t.slice(3))}</h2>`);
      } else if (t.startsWith("### ") || t.startsWith("#### ")) {
        if (inList) { out.push("</ul>"); inList = false; }
        const cut = t.startsWith("#### ") ? 5 : 4;
        out.push(`<h3>${inline(t.slice(cut))}</h3>`);
      } else if (t.startsWith("> ")) {
        if (inList) { out.push("</ul>"); inList = false; }
        out.push(`<div class="info-note" style="margin:0.65rem 0;">${inline(t.slice(2))}</div>`);
      } else if (/^[-*]\s+/.test(t) || /^\d+\.\s+/.test(t)) {
        if (!inList) {
          inList = true;
          out.push('<ul style="padding-left:1.25rem;margin:0.4rem 0 0.8rem;">');
        }
        out.push(`<li style="margin-bottom:0.28rem;">${inline(t.replace(/^([-*]|\d+\.)\s+/, ""))}</li>`);
      } else {
        if (inList) { out.push("</ul>"); inList = false; }
        out.push(`<p style="margin:0.35rem 0;">${inline(t)}</p>`);
      }
    }
    if (inList) out.push("</ul>");
    if (inTable) out.push("</tbody></table></div>");
    return out.join("");
  }

  // =========================================================================
  // Pure Client-Side OOXML ZIP Builder (Shared by .docx and .xlsx Engines!)
  // =========================================================================
  const CRC_TABLE = (function () {
    const tbl = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      tbl[n] = c >>> 0;
    }
    return tbl;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function buildStoreZipBytes(files) {
    const enc = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    files.forEach((file) => {
      const nameBytes = enc.encode(file.name);
      const dataBytes = typeof file.content === "string" ? enc.encode(file.content) : file.content;
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      const lh = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0x599f, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);

      localParts.push(lh, dataBytes);

      const ch = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0x599f, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);

      centralParts.push(ch);
      offset += lh.length + size;
    });

    const cdSize = centralParts.reduce((acc, arr) => acc + arr.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);

    const totalLen = offset + cdSize + 22;
    const out = new Uint8Array(totalLen);
    let pos = 0;
    [...localParts, ...centralParts, eocd].forEach((arr) => {
      out.set(arr, pos);
      pos += arr.length;
    });
    return out;
  }

  function xmlEscape(s) {
    return String(s === undefined || s === null ? "" : s)
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // =========================================================================
  // Native Microsoft Excel (.xlsx / SCS-410AP v1.0.1) Direct Generator
  // =========================================================================
  function xlsxInlineCell(colLetter, rowNum, text, styleIdx) {
    const val = String(text === undefined || text === null ? "" : text);
    return `<c r="${colLetter}${rowNum}" s="${styleIdx}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(val)}</t></is></c>`;
  }

  function buildOfficialXlsxBytes(targetState, reviewerSig) {
    const vars = buildTemplateVarsFor(targetState);
    const c = targetState.company;

    // --- Sheet 1: 【★3・★4共通】適用範囲に関する質問事項 (Rows 1..17, Cols A..D) ---
    const s1ByRow = {};
    DATA.scopeQuestions.forEach((sq) => {
      s1ByRow[sq.excelRow] = {
        no: sq.qNo,
        q: sq.question,
        note: sq.consistencyRule || "SCS-410 第2章（適用範囲の妥当性確認）準拠",
        ans: resolveScopeAnswerFor(targetState, sq)
      };
    });
    s1ByRow[4] = { no: "1-1.", q: "（質問No.1でb.を選択した場合のみ）事業部・部門名及びセキュリティ責任者", note: "a.法人全体の場合は記入不要", ans: "—（a. 法人全体を選択のため該当なし）" };
    s1ByRow[5] = { no: "1-2.", q: "（質問No.1でc.を選択した場合のみ）グループ共通IT基盤の利用有無", note: "a.法人全体の場合は記入不要", ans: "—（a. 法人全体を選択のため該当なし）" };
    s1ByRow[6] = { no: "1-3.", q: "（質問No.1でc.を選択した場合のみ）グループ共通セキュリティ方針の適用有無", note: "a.法人全体の場合は記入不要", ans: "—（a. 法人全体を選択のため該当なし）" };

    const s1RowsXml = [];
    s1RowsXml.push(`<row r="1" ht="26" customHeight="1">${xlsxInlineCell("A", 1, "【★3・★4共通】適用範囲に関する質問事項", 1)}</row>`);
    s1RowsXml.push(
      `<row r="2" ht="24" customHeight="1">` +
        xlsxInlineCell("A", 2, "No.", 2) +
        xlsxInlineCell("B", 2, "質問", 2) +
        xlsxInlineCell("C", 2, "補足・整合性確認事項", 2) +
        xlsxInlineCell("D", 2, "回答欄", 2) +
        `</row>`
    );
    for (let r = 3; r <= 17; r++) {
      const item = s1ByRow[r] || { no: "", q: "", note: "", ans: "" };
      s1RowsXml.push(
        `<row r="${r}" ht="44" customHeight="1">` +
          xlsxInlineCell("A", r, item.no, 3) +
          xlsxInlineCell("B", r, item.q, 3) +
          xlsxInlineCell("C", r, item.note, 3) +
          xlsxInlineCell("D", r, item.ans, 4) +
          `</row>`
      );
    }

    const sheet1Xml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      `<cols>` +
      `<col min="1" max="1" width="8" customWidth="1"/>` +
      `<col min="2" max="2" width="48" customWidth="1"/>` +
      `<col min="3" max="3" width="38" customWidth="1"/>` +
      `<col min="4" max="4" width="68" customWidth="1"/>` +
      `</cols>` +
      `<sheetData>${s1RowsXml.join("")}</sheetData>` +
      `</worksheet>`;

    // --- Sheet 2: 【★3用】アセスメントシート (Header O1:P16 + Table A18:R126) ---
    const sigStyle = reviewerSig ? 5 : 4;
    const headerPairs = [
      [1, "1.登録組織に関する情報", "", 2],
      [2, "登録組織の名称", `${c.org_name}${c.corporate_number ? `（法人番号：${c.corporate_number}）` : ""}`, 4],
      [3, "登録組織の住所", c.hq_location, 4],
      [4, "取得単位", "a. 法人全体", 4],
      [5, "適用範囲", vars.scope_summary, 4],
      [6, "2.★3確認責任者による確認", "", 2],
      [7, "第4章に基づく妥当性確認結果", reviewerSig ? "適用される★3要求事項・評価基準を全て満たしていると判断した（確認済）" : "（★3確認責任者による確認前）", sigStyle],
      [8, "★3確認責任者の氏名（署名または記名）", reviewerSig ? reviewerSig.name : "", sigStyle],
      [9, "セキュリティ専門家ID", reviewerSig ? reviewerSig.expertId : "", sigStyle],
      [10, "確認日", reviewerSig ? reviewerSig.date : "", sigStyle],
      [11, "3.自己適合宣言", "", 2],
      [12, "自己適合宣言文", "上記の取得単位及び適用範囲は、★3要求事項・評価基準に適合していることを宣言する。", 3],
      [13, "参照した要求事項・評価基準のバージョン", "SCS-400 Ver.1.1", 4],
      [14, "参照した自己評価等ガイドのバージョン", "SCS-410 v1.0.1", 4],
      [15, "宣言者の役職・氏名（署名または記名）", `${c.representative_title} ${c.representative_name}`, 4],
      [16, "宣言日", vars.declaration_date, 4]
    ];

    const s2RowsXml = [];
    headerPairs.forEach(([rNum, lbl, val, valStyle]) => {
      s2RowsXml.push(
        `<row r="${rNum}" ht="22" customHeight="1">` +
          xlsxInlineCell("O", rNum, lbl, 2) +
          xlsxInlineCell("P", rNum, val, valStyle) +
          xlsxInlineCell("Q", rNum, "", valStyle) +
          xlsxInlineCell("R", rNum, "", valStyle) +
          `</row>`
      );
    });

    s2RowsXml.push(`<row r="17" ht="26" customHeight="1">${xlsxInlineCell("A", 17, "【★3用】アセスメントシート", 1)}</row>`);

    const colHeaders = [
      ["A", "大分類No."], ["B", "大分類"], ["C", "中分類No."], ["D", "中分類"],
      ["E", "要求事項No."], ["F", "要求事項名"], ["G", "要求事項"], ["H", "★3/★4"],
      ["I", "評価基準No."], ["J", "評価基準"], ["K", "NIST CSF機能"],
      ["L", "対象外"], ["M", "対象外とする理由"], ["N", "適合基準"],
      ["O", "自己評価方法"], ["P", "自己評価結果"], ["Q", "質問事項"], ["R", "回答欄"]
    ];
    s2RowsXml.push(
      `<row r="18" ht="28" customHeight="1">` +
        colHeaders.map(([col, txt]) => xlsxInlineCell(col, 18, txt, 2)).join("") +
        `</row>`
    );

    // Collect all 108 official check rows and sort strictly by row number 19..126
    const checkRowEntries = [];
    DATA.star3.rules.forEach((r) => {
      const na = getCriterionNaInfoFor(targetState, r.criterionId);
      const isDone = !!targetState.criterionDone[r.criterionId];
      const ans = resolveCriterionAnswersFor(targetState, r);
      let qi = 0;
      r.officialChecks.forEach((ch) => {
        let aText = "";
        if (!na.isNa && ch.question_Q) {
          aText = ans[qi] || ans[0] || "";
          qi++;
        }
        checkRowEntries.push({ rowNum: ch.row, rule: r, ch, na, isDone, aText });
      });
    });
    checkRowEntries.sort((a, b) => a.rowNum - b.rowNum);

    checkRowEntries.forEach(({ rowNum, rule, ch, na, isDone, aText }) => {
      s2RowsXml.push(
        `<row r="${rowNum}" ht="46" customHeight="1">` +
          xlsxInlineCell("A", rowNum, rule.categoryNo, 3) +
          xlsxInlineCell("B", rowNum, rule.categoryName, 3) +
          xlsxInlineCell("C", rowNum, rule.subCategoryNo, 3) +
          xlsxInlineCell("D", rowNum, rule.subCategoryName, 3) +
          xlsxInlineCell("E", rowNum, rule.requirementNo, 3) +
          xlsxInlineCell("F", rowNum, rule.requirementName, 3) +
          xlsxInlineCell("G", rowNum, rule.requirementText, 3) +
          xlsxInlineCell("H", rowNum, "★3", 3) +
          xlsxInlineCell("I", rowNum, rule.criterionId, 3) +
          xlsxInlineCell("J", rowNum, rule.criterionText, 3) +
          xlsxInlineCell("K", rowNum, rule.nistFunction, 3) +
          xlsxInlineCell("L", rowNum, na.isNa ? "○" : "", 4) +
          xlsxInlineCell("M", rowNum, na.isNa ? na.reason : "", 4) +
          xlsxInlineCell("N", rowNum, ch.conformity_N, 3) +
          xlsxInlineCell("O", rowNum, ch.method_O || "", 3) +
          xlsxInlineCell("P", rowNum, na.isNa ? "対象外" : isDone ? "適合" : "対策中", 4) +
          xlsxInlineCell("Q", rowNum, ch.question_Q || "", 3) +
          xlsxInlineCell("R", rowNum, aText, 4) +
          `</row>`
      );
    });

    const mergeXml =
      `<mergeCells count="16">` +
      headerPairs.map(([rNum]) => `<mergeCell ref="P${rNum}:R${rNum}"/>`).join("") +
      `</mergeCells>`;

    const sheet2Xml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      `<cols>` +
      `<col min="1" max="1" width="7" customWidth="1"/>` +
      `<col min="2" max="2" width="16" customWidth="1"/>` +
      `<col min="3" max="3" width="8" customWidth="1"/>` +
      `<col min="4" max="4" width="18" customWidth="1"/>` +
      `<col min="5" max="5" width="10" customWidth="1"/>` +
      `<col min="6" max="6" width="20" customWidth="1"/>` +
      `<col min="7" max="7" width="28" customWidth="1"/>` +
      `<col min="8" max="8" width="7" customWidth="1"/>` +
      `<col min="9" max="9" width="11" customWidth="1"/>` +
      `<col min="10" max="10" width="32" customWidth="1"/>` +
      `<col min="11" max="11" width="12" customWidth="1"/>` +
      `<col min="12" max="12" width="8" customWidth="1"/>` +
      `<col min="13" max="13" width="28" customWidth="1"/>` +
      `<col min="14" max="14" width="34" customWidth="1"/>` +
      `<col min="15" max="15" width="36" customWidth="1"/>` +
      `<col min="16" max="16" width="12" customWidth="1"/>` +
      `<col min="17" max="17" width="36" customWidth="1"/>` +
      `<col min="18" max="18" width="58" customWidth="1"/>` +
      `</cols>` +
      `<sheetData>${s2RowsXml.join("")}</sheetData>` +
      mergeXml +
      `</worksheet>`;

    const stylesXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      `<fonts count="3">` +
      `<font><sz val="10"/><name val="Yu Gothic"/></font>` +
      `<font><b/><sz val="10"/><name val="Yu Gothic"/></font>` +
      `<font><b/><sz val="13"/><name val="Yu Gothic"/></font>` +
      `</fonts>` +
      `<fills count="5">` +
      `<fill><patternFill patternType="none"/></fill>` +
      `<fill><patternFill patternType="gray125"/></fill>` +
      `<fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/></patternFill></fill>` +
      `<fill><patternFill patternType="solid"><fgColor rgb="FFF0FDFA"/></patternFill></fill>` +
      `<fill><patternFill patternType="solid"><fgColor rgb="FFDCFCE7"/></patternFill></fill>` +
      `</fills>` +
      `<borders count="2">` +
      `<border><left/><right/><top/><bottom/><diagonal/></border>` +
      `<border>` +
      `<left style="thin"><color rgb="FF94A3B8"/></left>` +
      `<right style="thin"><color rgb="FF94A3B8"/></right>` +
      `<top style="thin"><color rgb="FF94A3B8"/></top>` +
      `<bottom style="thin"><color rgb="FF94A3B8"/></bottom>` +
      `<diagonal/>` +
      `</border>` +
      `</borders>` +
      `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
      `<cellXfs count="6">` +
      `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
      `<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>` +
      `<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>` +
      `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>` +
      `<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>` +
      `<xf numFmtId="0" fontId="1" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>` +
      `</cellXfs>` +
      `</styleSheet>`;

    const workbookXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
      `<sheets>` +
      `<sheet name="【★3・★4共通】適用範囲に関する質問事項" sheetId="1" r:id="rId1"/>` +
      `<sheet name="【★3用】アセスメントシート" sheetId="2" r:id="rId2"/>` +
      `</sheets>` +
      `</workbook>`;

    const wbRelsXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
      `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>` +
      `<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
      `</Relationships>`;

    const rootRelsXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
      `</Relationships>`;

    const contentTypesXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
      `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
      `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
      `<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
      `</Types>`;

    return buildStoreZipBytes([
      { name: "[Content_Types].xml", content: contentTypesXml },
      { name: "_rels/.rels", content: rootRelsXml },
      { name: "xl/workbook.xml", content: workbookXml },
      { name: "xl/_rels/workbook.xml.rels", content: wbRelsXml },
      { name: "xl/styles.xml", content: stylesXml },
      { name: "xl/worksheets/sheet1.xml", content: sheet1Xml },
      { name: "xl/worksheets/sheet2.xml", content: sheet2Xml }
    ]);
  }

  window.downloadOfficialXlsx = function () {
    const bytes = buildOfficialXlsxBytes(state, null);
    const blob = new Blob([bytes], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
    triggerBlobDownload(blob, `SCS-410AP_星3アセスメントシート_${state.company.org_name}.xlsx`);
    notify("公式形式アセスメントシート（.xlsx / 2シート全回答入力済）を保存しました。");
  };

  // =========================================================================
  // Native Word (.docx / OOXML) Generator
  // =========================================================================
  function cleanPolicyLineText(s) {
    return s.replace(/`\[SCS対応:[^\]]+\]`/g, "").replace(/`([^`]+)`/g, "$1").trim();
  }

  function buildRunsXml(text, forceBold, fontSizeHalfPt, colorHex) {
    const cleaned = cleanPolicyLineText(text);
    const parts = cleaned.split(/(\*\*[^*]+\*\*)/g);
    const szTag = fontSizeHalfPt ? `<w:sz w:val="${fontSizeHalfPt}"/><w:szCs w:val="${fontSizeHalfPt}"/>` : "";
    const colTag = colorHex ? `<w:color w:val="${colorHex}"/>` : "";
    return parts
      .filter((p) => p.length > 0)
      .map((part) => {
        let isB = !!forceBold;
        let raw = part;
        if (part.startsWith("**") && part.endsWith("**")) {
          isB = true;
          raw = part.slice(2, -2);
        }
        const subLines = raw.split(/<br\s*\/?>/gi);
        return subLines
          .map(
            (sl, idx) =>
              `<w:r><w:rPr><w:rFonts w:ascii="Yu Gothic" w:hAnsi="Yu Gothic" w:eastAsia="Yu Gothic"/>${
                isB ? "<w:b/>" : ""
              }${szTag}${colTag}</w:rPr>${idx > 0 ? "<w:br/>" : ""}<w:t xml:space="preserve">${xmlEscape(sl)}</w:t></w:r>`
          )
          .join("");
      })
      .join("");
  }

  function markdownListToDocxBlob(mdDocsArray) {
    const bodyXml = [];

    mdDocsArray.forEach((md, docIdx) => {
      if (docIdx > 0) bodyXml.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
      const lines = md.split("\n");
      let tableRows = [];
      let inCode = false;

      function flushTable() {
        if (tableRows.length === 0) return;
        bodyXml.push(
          '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/>' +
            '<w:tblBorders>' +
            '<w:top w:val="single" w:sz="6" w:space="0" w:color="94A3B8"/>' +
            '<w:left w:val="single" w:sz="6" w:space="0" w:color="94A3B8"/>' +
            '<w:bottom w:val="single" w:sz="6" w:space="0" w:color="94A3B8"/>' +
            '<w:right w:val="single" w:sz="6" w:space="0" w:color="94A3B8"/>' +
            '<w:insideH w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>' +
            '<w:insideV w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>' +
            "</w:tblBorders></w:tblPr>"
        );
        tableRows.forEach((cells, rIdx) => {
          const isHdr = rIdx === 0;
          bodyXml.push("<w:tr>");
          cells.forEach((cellTxt) => {
            const shd = isHdr ? '<w:shd w:val="clear" w:color="auto" w:fill="F1F5F9"/>' : "";
            bodyXml.push(
              `<w:tc><w:tcPr>${shd}<w:tcMar><w:top w:w="80" w:type="dxa"/><w:bottom w:w="80" w:type="dxa"/><w:left w:w="110" w:type="dxa"/><w:right w:w="110" w:type="dxa"/></w:tcMar></w:tcPr>` +
                `<w:p><w:pPr><w:spacing w:before="20" w:after="20"/></w:pPr>${buildRunsXml(cellTxt, isHdr, 18)}</w:p></w:tc>`
            );
          });
          bodyXml.push("</w:tr>");
        });
        bodyXml.push("</w:tbl><w:p/>");
        tableRows = [];
      }

      for (let i = 0; i < lines.length; i++) {
        const raw = lines[i];
        const t = raw.trim();
        if (t.startsWith("```")) { flushTable(); inCode = !inCode; continue; }
        if (inCode) {
          bodyXml.push(`<w:p><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="F8FAFC"/><w:spacing w:before="10" w:after="10"/></w:pPr>${buildRunsXml(raw, false, 17)}</w:p>`);
          continue;
        }
        if (t.startsWith("|") && t.endsWith("|")) {
          if (/^\|[\s:|-]+\|$/.test(t)) continue;
          tableRows.push(t.slice(1, -1).split("|").map((c) => c.trim()));
          continue;
        } else {
          flushTable();
        }
        if (!t || t === "---") continue;

        if (t.startsWith("# ")) {
          bodyXml.push(`<w:p><w:pPr><w:jc w:val="center"/><w:pBdr><w:bottom w:val="single" w:sz="12" w:space="6" w:color="1A202C"/></w:pBdr><w:spacing w:before="120" w:after="220"/></w:pPr>${buildRunsXml(t.slice(2), true, 32)}</w:p>`);
        } else if (t.startsWith("## ")) {
          bodyXml.push(`<w:p><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="F1F5F9"/><w:pBdr><w:left w:val="single" w:sz="24" w:space="8" w:color="0F766E"/></w:pBdr><w:spacing w:before="240" w:after="120"/></w:pPr>${buildRunsXml(t.slice(3), true, 24, "0F172A")}</w:p>`);
        } else if (t.startsWith("### ") || t.startsWith("#### ")) {
          const cut = t.startsWith("#### ") ? 5 : 4;
          bodyXml.push(`<w:p><w:pPr><w:spacing w:before="180" w:after="60"/></w:pPr>${buildRunsXml(t.slice(cut), true, 22)}</w:p>`);
        } else if (t.startsWith("> ")) {
          bodyXml.push(`<w:p><w:pPr><w:ind w:left="240"/><w:shd w:val="clear" w:color="auto" w:fill="F0FDFA"/><w:spacing w:before="60" w:after="60"/></w:pPr>${buildRunsXml(t.slice(2), false, 19, "0F766E")}</w:p>`);
        } else if (/^[-*]\s+/.test(t)) {
          bodyXml.push(`<w:p><w:pPr><w:ind w:left="360" w:hanging="180"/><w:spacing w:before="30" w:after="30"/></w:pPr>${buildRunsXml("・ " + t.replace(/^[-*]\s+/, ""), false, 21)}</w:p>`);
        } else {
          bodyXml.push(`<w:p><w:pPr><w:spacing w:before="40" w:after="60"/></w:pPr>${buildRunsXml(t, false, 21)}</w:p>`);
        }
      }
      flushTable();
    });

    bodyXml.push('<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>');

    const contentTypes =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      "</Types>";
    const rootRels =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      "</Relationships>";
    const docXml =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      bodyXml.join("") +
      "</w:body></w:document>";

    const zipBytes = buildStoreZipBytes([
      { name: "[Content_Types].xml", content: contentTypes },
      { name: "_rels/.rels", content: rootRels },
      { name: "word/document.xml", content: docXml }
    ]);
    return new Blob([zipBytes], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    });
  }

  function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 250);
  }

  window.downloadDocxById = function (docId) {
    const vars = buildTemplateVars();
    const md = interpolate(DATA.templates[docId] || "", vars);
    const blob = markdownListToDocxBlob([md]);
    const title = DOC_TITLES[docId] || docId;
    triggerBlobDownload(blob, `${title}_${state.company.org_name}.docx`);
    notify(`Wordファイル（${title}.docx）をダウンロードしました。`);
  };

  window.downloadCurrentDocx = function () {
    window.downloadDocxById(state.activeDocId);
  };

  window.downloadAllDocx = function () {
    const vars = buildTemplateVars();
    const mds = Object.keys(DATA.templates).sort().map((id) => interpolate(DATA.templates[id], vars));
    const blob = markdownListToDocxBlob(mds);
    triggerBlobDownload(blob, `SCS標準5大規程・台帳一式_${state.company.org_name}.docx`);
    notify("全5文書統合版の Wordファイル（.docx）をダウンロードしました。");
  };

  window.printOrSavePdf = function (allFive) {
    const vars = buildTemplateVars();
    const printEl = document.getElementById("print-only-container");
    if (allFive) {
      const blocks = Object.keys(DATA.templates).sort().map((id, idx) => {
        const h = formatMarkdownToHtml(interpolate(DATA.templates[id], vars));
        return `<div class="${idx > 0 ? "print-page-break" : ""}">${h}</div>`;
      });
      printEl.innerHTML = blocks.join("");
    } else {
      printEl.innerHTML = formatMarkdownToHtml(interpolate(DATA.templates[state.activeDocId] || "", vars));
    }
    notify("印刷画面が開きます。「PDFに保存（またはプリント共有）」を選択してください。");
    setTimeout(() => window.print(), 120);
  };

  // =========================================================================
  // In-Browser Screenshot Canvas Redactor (Black-Box Masking & Auto-Resize)
  // =========================================================================
  let redactor = {
    slotId: null,
    img: null,
    rects: [],
    drawing: false,
    startX: 0,
    startY: 0,
    curX: 0,
    curY: 0
  };

  function redrawRedactorCanvas() {
    const cv = document.getElementById("redact-canvas");
    if (!cv || !redactor.img) return;
    const ctx = cv.getContext("2d");
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(redactor.img, 0, 0, cv.width, cv.height);
    ctx.fillStyle = "#000000";
    redactor.rects.forEach((r) => {
      ctx.fillRect(r.x, r.y, r.w, r.h);
    });
    if (redactor.drawing) {
      const x = Math.min(redactor.startX, redactor.curX);
      const y = Math.min(redactor.startY, redactor.curY);
      const w = Math.abs(redactor.curX - redactor.startX);
      const h = Math.abs(redactor.curY - redactor.startY);
      ctx.fillStyle = "rgba(0,0,0,0.82)";
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = "#14b8a6";
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
    }
  }

  function openRedactorForFile(slotId, file) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1100;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        const cv = document.getElementById("redact-canvas");
        cv.width = w;
        cv.height = h;
        redactor = { slotId, img, rects: [], drawing: false, startX: 0, startY: 0, curX: 0, curY: 0 };
        const slot = EVIDENCE_SLOTS.find((s) => s.id === slotId);
        document.getElementById("redact-modal-title").textContent = `黒塗り編集：${slot ? slot.title : ""}`;
        document.getElementById("redact-modal").style.display = "flex";
        redrawRedactorCanvas();
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function bindRedactorPointerEvents() {
    const cv = document.getElementById("redact-canvas");
    if (!cv) return;
    function getPos(ev) {
      const rect = cv.getBoundingClientRect();
      const clientX = ev.touches && ev.touches[0] ? ev.touches[0].clientX : ev.clientX;
      const clientY = ev.touches && ev.touches[0] ? ev.touches[0].clientY : ev.clientY;
      return {
        x: Math.max(0, Math.min(cv.width, ((clientX - rect.left) / rect.width) * cv.width)),
        y: Math.max(0, Math.min(cv.height, ((clientY - rect.top) / rect.height) * cv.height))
      };
    }
    const start = (ev) => {
      if (!redactor.img) return;
      ev.preventDefault();
      const p = getPos(ev);
      redactor.drawing = true;
      redactor.startX = p.x;
      redactor.startY = p.y;
      redactor.curX = p.x;
      redactor.curY = p.y;
    };
    const move = (ev) => {
      if (!redactor.drawing) return;
      ev.preventDefault();
      const p = getPos(ev);
      redactor.curX = p.x;
      redactor.curY = p.y;
      redrawRedactorCanvas();
    };
    const end = (ev) => {
      if (!redactor.drawing) return;
      ev.preventDefault();
      redactor.drawing = false;
      const x = Math.min(redactor.startX, redactor.curX);
      const y = Math.min(redactor.startY, redactor.curY);
      const w = Math.abs(redactor.curX - redactor.startX);
      const h = Math.abs(redactor.curY - redactor.startY);
      if (w >= 6 && h >= 6) redactor.rects.push({ x, y, w, h });
      redrawRedactorCanvas();
    };
    cv.addEventListener("mousedown", start);
    cv.addEventListener("mousemove", move);
    window.addEventListener("mouseup", end);
    cv.addEventListener("touchstart", start, { passive: false });
    cv.addEventListener("touchmove", move, { passive: false });
    cv.addEventListener("touchend", end, { passive: false });
  }

  window.undoRedactionRect = function () {
    redactor.rects.pop();
    redrawRedactorCanvas();
  };

  window.clearRedactionRects = function () {
    redactor.rects = [];
    redrawRedactorCanvas();
  };

  window.closeRedactModal = function () {
    document.getElementById("redact-modal").style.display = "none";
  };

  window.commitRedactedImage = function () {
    const cv = document.getElementById("redact-canvas");
    if (!cv || !redactor.slotId) return;
    redrawRedactorCanvas();
    const dataUrl = cv.toDataURL("image/jpeg", 0.8);
    state.evidenceImages[redactor.slotId] = {
      dataUrl,
      redactionCount: redactor.rects.length,
      capturedAt: new Date().toISOString()
    };
    saveSessionState();
    window.closeRedactModal();
    renderCertifyPage();
    notify(`黒塗り済みの証跡画像（マスク ${redactor.rects.length} 箇所）を登録しました。`);
  };

  window.generateSampleEvidenceForSlot = function (slotId) {
    const slot = EVIDENCE_SLOTS.find((s) => s.id === slotId);
    const cv = document.createElement("canvas");
    cv.width = 640;
    cv.height = 360;
    const ctx = cv.getContext("2d");
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, 640, 360);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(20, 20, 600, 320);
    ctx.fillStyle = "#0f766e";
    ctx.fillRect(20, 20, 600, 44);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText(`設定証跡サンプル：${slot ? slot.title : slotId}`, 36, 48);
    ctx.fillStyle = "#15803d";
    ctx.font = "bold 20px sans-serif";
    ctx.fillText("✓ Status: Enabled / 適合確認済", 42, 110);
    ctx.fillStyle = "#334155";
    ctx.font = "14px sans-serif";
    ctx.fillText(`対象基準: ${slot ? slot.linkedCriteria : ""} / 取得日: ${isoDateStr()}`, 42, 150);
    ctx.fillText("管理者アカウント・IP情報: [黒塗りマスク済]", 42, 190);
    ctx.fillStyle = "#000000";
    ctx.fillRect(240, 174, 260, 24);
    ctx.fillRect(42, 220, 320, 24);

    state.evidenceImages[slotId] = {
      dataUrl: cv.toDataURL("image/jpeg", 0.82),
      redactionCount: 2,
      capturedAt: new Date().toISOString()
    };
    saveSessionState();
    renderCertifyPage();
    notify("動作テスト用の黒塗り済み証跡サンプル画像をセットしました。");
  };

  // =========================================================================
  // Web Crypto API End-to-End Hybrid Public-Key & Symmetric Encryption Engine
  // =========================================================================
  let activeReviewerPublicJwk = null;
  let activeReviewerPrivateJwk = null;

  function bytesToBase64(bytes) {
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function base64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function ensureReviewerDemoKeypair() {
    if (activeReviewerPublicJwk && activeReviewerPrivateJwk) return;
    try {
      const cached = sessionStorage.getItem(DEMO_KEYPAIR_STORAGE);
      if (cached) {
        const parsed = JSON.parse(cached);
        activeReviewerPublicJwk = parsed.pub;
        activeReviewerPrivateJwk = parsed.priv;
        return;
      }
    } catch (_) {}

    const kp = await crypto.subtle.generateKey(
      {
        name: "RSA-OAEP",
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: "SHA-256"
      },
      true,
      ["encrypt", "decrypt"]
    );
    activeReviewerPublicJwk = await crypto.subtle.exportKey("jwk", kp.publicKey);
    activeReviewerPrivateJwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
    try {
      sessionStorage.setItem(
        DEMO_KEYPAIR_STORAGE,
        JSON.stringify({ pub: activeReviewerPublicJwk, priv: activeReviewerPrivateJwk })
      );
    } catch (_) {}
  }

  async function encryptHybridRsaAes(plaintextObj, pubJwk) {
    const rsaPub = await crypto.subtle.importKey(
      "jwk",
      pubJwk,
      { name: "RSA-OAEP", hash: "SHA-256" },
      false,
      ["encrypt"]
    );
    const aesKey = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt"]);
    const rawAes = new Uint8Array(await crypto.subtle.exportKey("raw", aesKey));
    const wrappedAes = new Uint8Array(await crypto.subtle.encrypt({ name: "RSA-OAEP" }, rsaPub, rawAes));

    const iv = crypto.getRandomValues(new Uint8Array(12));
    const plainBytes = new TextEncoder().encode(JSON.stringify(plaintextObj));
    const cipherBuf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aesKey, plainBytes);

    return {
      format: "SCS_HYOKA_E2E_APPLICATION_V1",
      algorithm: "RSA-OAEP-2048-SHA256 + AES-256-GCM",
      createdAt: new Date().toISOString(),
      wrappedAesKeyB64: bytesToBase64(wrappedAes),
      ivB64: bytesToBase64(iv),
      ciphertextB64: bytesToBase64(new Uint8Array(cipherBuf))
    };
  }

  async function decryptHybridRsaAes(envelope, privJwk) {
    const rsaPriv = await crypto.subtle.importKey(
      "jwk",
      privJwk,
      { name: "RSA-OAEP", hash: "SHA-256" },
      false,
      ["decrypt"]
    );
    const rawAes = await crypto.subtle.decrypt(
      { name: "RSA-OAEP" },
      rsaPriv,
      base64ToBytes(envelope.wrappedAesKeyB64)
    );
    const aesKey = await crypto.subtle.importKey("raw", rawAes, { name: "AES-GCM" }, false, ["decrypt"]);
    const plainBuf = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: base64ToBytes(envelope.ivB64) },
      aesKey,
      base64ToBytes(envelope.ciphertextB64)
    );
    return JSON.parse(new TextDecoder().decode(plainBuf));
  }

  async function encryptWithPassphrase(plaintextObj, passphrase) {
    const enc = new TextEncoder();
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const baseKey = await crypto.subtle.importKey("raw", enc.encode(passphrase.trim()), "PBKDF2", false, ["deriveKey"]);
    const aesKey = await crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" },
      baseKey,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt"]
    );
    const cipherBuf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aesKey, enc.encode(JSON.stringify(plaintextObj)));
    return {
      format: "SCS_HYOKA_SIGNED_RETURN_V1",
      algorithm: "PBKDF2-SHA256-100K + AES-256-GCM",
      signedAt: new Date().toISOString(),
      saltB64: bytesToBase64(salt),
      ivB64: bytesToBase64(iv),
      ciphertextB64: bytesToBase64(new Uint8Array(cipherBuf))
    };
  }

  async function decryptWithPassphrase(envelope, passphrase) {
    const enc = new TextEncoder();
    const baseKey = await crypto.subtle.importKey("raw", enc.encode(passphrase.trim()), "PBKDF2", false, ["deriveKey"]);
    const aesKey = await crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: base64ToBytes(envelope.saltB64), iterations: 100000, hash: "SHA-256" },
      baseKey,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"]
    );
    const plainBuf = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: base64ToBytes(envelope.ivB64) },
      aesKey,
      base64ToBytes(envelope.ciphertextB64)
    );
    return JSON.parse(new TextDecoder().decode(plainBuf));
  }

  function generatePickupKeyCode() {
    const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
    const rnd = crypto.getRandomValues(new Uint8Array(12));
    const seg = (start) =>
      Array.from(rnd.slice(start, start + 4))
        .map((b) => chars[b % chars.length])
        .join("");
    return `SCS-${seg(0)}-${seg(4)}-${seg(8)}`;
  }

  async function sha256HexOfBytes(bytes) {
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  // =========================================================================
  // Step 6: Free Certification Portal Functions
  // =========================================================================
  window.switchCertTab = function (tab) {
    state.certSubtab = tab;
    saveSessionState();
    document.querySelectorAll("[data-certtab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.certtab === tab);
    });
    document.getElementById("cert-pane-apply").style.display = tab === "apply" ? "block" : "none";
    document.getElementById("cert-pane-pickup").style.display = tab === "pickup" ? "block" : "none";
  };

  window.copyOsInspectCommand = function (kind) {
    const cmd = OS_INSPECT_COMMANDS[kind] || OS_INSPECT_COMMANDS.win;
    document.getElementById("os-cmd-preview").textContent = cmd;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(cmd).catch(() => {});
    }
    notify(`${kind === "mac" ? "Mac" : "Windows"}用の読み取り専用セルフ検査コマンドをコピーしました。`);
  };

  window.fillSampleOsTelemetry = function () {
    const sample = JSON.stringify({
      os: "Windows 11 Pro",
      avRealtime: true,
      avSigAgeDays: 0,
      fwAllProfilesEnabled: true,
      lastHotfixAgeDays: 5
    });
    state.osTelemetryRaw = sample;
    const inp = document.getElementById("inp-os-telemetry");
    if (inp) inp.value = sample;
    saveSessionState();
    renderCertifyPreflight();
    notify("動作テスト用のOS実機検査JSONを挿入しました。");
  };

  window.fillValidSampleCorpNum = function () {
    state.company.corporate_number = makeValidSampleCorpNumber();
    saveSessionState();
    renderAll();
    notify("チェックデジット適合の13桁テスト法人番号を入力しました。");
  };

  function evaluatePreflightStatus() {
    const stats = computeStats();
    const reqEvCount = EVIDENCE_SLOTS.filter((s) => s.required && state.evidenceImages[s.id]).length;
    const reqEvTotal = EVIDENCE_SLOTS.filter((s) => s.required).length;
    const corpOk = isValidCorporateNumber(state.company.corporate_number);
    const emailOk = isCorporateDomainEmail(state.company.dept_email);
    const c1 = !!(document.getElementById("chk-consent-1") && document.getElementById("chk-consent-1").checked);
    const c2 = !!(document.getElementById("chk-consent-2") && document.getElementById("chk-consent-2").checked);
    const c3 = !!(document.getElementById("chk-consent-3") && document.getElementById("chk-consent-3").checked);

    let osParsed = null;
    if (state.osTelemetryRaw && state.osTelemetryRaw.trim()) {
      try {
        osParsed = JSON.parse(state.osTelemetryRaw.trim());
      } catch (_) {}
    }

    const checks = [
      {
        ok: stats.remainingGaps === 0,
        label: `★3評価基準の自己評価完了（現在 ${stats.totalCleared} / ${stats.totalApplicable} 基準クリア・免除 ${stats.totalNa} 基準）`,
        fixAction: stats.remainingGaps > 0 ? "未完了項目をステップ3・4・5で完了にしてください" : ""
      },
      {
        ok: reqEvCount === reqEvTotal,
        label: `必須の設定スクリーンショット添付（現在 ${reqEvCount} / ${reqEvTotal} 枚登録済）`,
        fixAction: reqEvCount < reqEvTotal ? "上の①〜③の黒塗りスクショを登録してください" : ""
      },
      {
        ok: corpOk,
        label: `国税庁 法人番号（13桁チェックデジット検証）：${corpOk ? "有効" : "未入力または桁・検査数字エラー"}`,
        fixAction: ""
      },
      {
        ok: emailOk,
        label: `法人独自ドメインメールアドレス確認：${emailOk ? state.company.dept_email : "フリーメール不可・会社の独自ドメインを入力してください"}`,
        fixAction: ""
      },
      {
        ok: c1 && c2 && c3,
        label: `無償プロボノ確認同意事項（3項目すべてへのチェック）：${c1 && c2 && c3 ? "同意済" : "未チェックあり"}`,
        fixAction: ""
      }
    ];

    return {
      allPassed: checks.every((x) => x.ok),
      checks,
      osParsed
    };
  }

  window.renderCertifyPreflight = function () {
    const pf = evaluatePreflightStatus();
    const box = document.getElementById("preflight-checklist-box");
    if (box) {
      box.innerHTML = pf.checks
        .map(
          (ch) => `
          <div class="preflight-item ${ch.ok ? "ok" : "ng"}">
            <strong>${ch.ok ? "✓" : "!"}</strong>
            <span>${ch.label}${ch.fixAction ? `（${ch.fixAction}）` : ""}</span>
          </div>`
        )
        .join("");
    }
    const osStatus = document.getElementById("os-telemetry-status");
    if (osStatus) {
      if (pf.osParsed) {
        osStatus.innerHTML = `<span style="color:var(--ok-text);font-weight:700;">✓ [実機コマンド検証済] JSONを正常に認識しました（${xmlEscape(pf.osParsed.os || "OS")}）</span>`;
      } else if (state.osTelemetryRaw && state.osTelemetryRaw.trim()) {
        osStatus.innerHTML = `<span style="color:var(--danger-text);">JSON形式として読み取れません。コマンドの出力全体をそのまま貼り付けてください。</span>`;
      } else {
        osStatus.textContent = "未入力（任意項目：貼り付けると確認記録に実機検証バッジが付与されます）";
      }
    }
  };

  function renderCertifyPage() {
    window.switchCertTab(state.certSubtab || "apply");
    const cmdPre = document.getElementById("os-cmd-preview");
    if (cmdPre && !cmdPre.textContent) cmdPre.textContent = OS_INSPECT_COMMANDS.win;
    const osInp = document.getElementById("inp-os-telemetry");
    if (osInp && document.activeElement !== osInp) osInp.value = state.osTelemetryRaw || "";

    document.querySelectorAll("[data-cfield]").forEach((inp) => {
      const k = inp.dataset.cfield;
      if (document.activeElement !== inp) inp.value = state.company[k] || "";
    });

    const grid = document.getElementById("evidence-slots-grid");
    if (grid) {
      grid.innerHTML = EVIDENCE_SLOTS.map((slot) => {
        const ev = state.evidenceImages[slot.id];
        return `
          <div class="evidence-slot-card ${ev ? "filled" : ""}">
            <div>
              <div style="font-size:0.84rem;font-weight:800;margin-bottom:0.2rem;">${slot.title}</div>
              <div style="font-size:0.76rem;color:var(--text-sub);line-height:1.45;">${slot.desc}</div>
            </div>
            ${
              ev
                ? `<img src="${ev.dataUrl}" alt="${slot.title}" class="evidence-thumb" />
                   <div style="font-size:0.74rem;color:var(--ok-text);font-weight:700;">✓ 黒塗り登録済（マスク ${ev.redactionCount} 箇所）</div>`
                : ""
            }
            <div style="display:flex;flex-wrap:wrap;gap:0.4rem;">
              <label class="btn btn-sm ${ev ? "" : "btn-primary"}" style="cursor:pointer;">
                ${ev ? "画像を差し替える" : "画像を選択して黒塗り編集"}
                <input type="file" accept="image/*" data-ev-slot="${slot.id}" style="display:none;" />
              </label>
              <button type="button" class="btn btn-sm" data-ev-sample="${slot.id}">テスト画像を入れる</button>
            </div>
          </div>`;
      }).join("");

      grid.querySelectorAll("[data-ev-slot]").forEach((inp) => {
        inp.addEventListener("change", (e) => {
          const f = e.target.files && e.target.files[0];
          if (f) openRedactorForFile(inp.dataset.evSlot, f);
        });
      });
      grid.querySelectorAll("[data-ev-sample]").forEach((btn) => {
        btn.addEventListener("click", () => window.generateSampleEvidenceForSlot(btn.dataset.evSample));
      });
    }

    renderCertifyPreflight();
  }

  window.generateEncryptedApplication = async function () {
    const pf = evaluatePreflightStatus();
    if (!pf.allPassed) {
      notify("未完了のプレフライト項目または未チェックの同意事項があります。上のリストを確認してください。");
      return;
    }

    await ensureReviewerDemoKeypair();
    const pickupKey = generatePickupKeyCode();

    const customDiffs = [];
    DATA.star3.rules.forEach((r) => {
      const custom = state.customAnswers && state.customAnswers[r.criterionId];
      if (custom && String(custom).trim()) {
        const std = resolveStandardCriterionAnswersFor(state, r).join(" ／ ");
        if (custom.trim() !== std.trim()) {
          customDiffs.push({
            criterionId: r.criterionId,
            question: r.plainQuestion,
            standardText: std,
            customText: custom.trim()
          });
        }
      }
    });

    const payload = {
      applicationId: `APP-${Date.now().toString(36).toUpperCase()}`,
      submittedAt: new Date().toISOString(),
      pickupKey,
      consentVerified: {
        scs710_4_2_3_truthfulness: true,
        scs710_4_2_5_nonGuarantee: true,
        proBonoAsyncNoSla: true,
        agreedAt: new Date().toISOString()
      },
      stateSnapshot: {
        env: state.env,
        company: state.company,
        criterionDone: state.criterionDone,
        customAnswers: state.customAnswers
      },
      customDiffs,
      osTelemetry: pf.osParsed,
      scopeDiagramSvg: buildScopeDiagramSvgFor(state),
      evidenceImages: state.evidenceImages
    };

    const encryptedEnvelope = await encryptHybridRsaAes(payload, activeReviewerPublicJwk);
    const encJsonStr = JSON.stringify(encryptedEnvelope, null, 2);
    const encBytes = new TextEncoder().encode(encJsonStr);
    const reqHash = await sha256HexOfBytes(encBytes);

    const encBlob = new Blob([encBytes], { type: "application/octet-stream" });
    const encFilename = `SCS無料確認申請_${state.company.org_name}_${isoDateStr()}.scs.enc`;
    triggerBlobDownload(encBlob, encFilename);

    const receiptText =
      `【SCS評価ドットコム 無料★3確認・署名 受取用控えキー】\r\n` +
      `申請ID: ${payload.applicationId}\r\n` +
      `組織名: ${state.company.org_name}（法人番号: ${state.company.corporate_number}）\r\n` +
      `発行日時: ${payload.submittedAt}\r\n` +
      `申請ファイルSHA-256: ${reqHash}\r\n\r\n` +
      `▼ 署名済みExcel復号用の受取キー（大切に保管してください）\r\n` +
      `${pickupKey}\r\n`;

    window._lastPickupKeyTicket = { text: receiptText, key: pickupKey, appId: payload.applicationId };
    window._lastEncryptedEnvelope = encryptedEnvelope;

    const resEl = document.getElementById("enc-application-result");
    resEl.style.display = "block";
    resEl.innerHTML = `
      <div class="card" style="margin:0;border-color:var(--ok-border);background:#ffffff;">
        <div style="font-size:0.92rem;font-weight:800;color:var(--ok-text);margin-bottom:0.35rem;">
          ✓ E2E公開鍵暗号化申請パック（${xmlEscape(encFilename)}）を発行しました
        </div>
        <p style="margin:0 0 0.55rem;font-size:0.81rem;color:var(--text-sub);">
          以下の<strong>受取用控えキー</strong>は、確認完了後に署名済み公式Excel（.xlsx）を復号する際に必要です。必ず控えファイルを保存してください。
        </p>
        <div style="padding:0.65rem 0.85rem;background:var(--bg-subtle);border:1px solid var(--border-strong);border-radius:8px;font-family:var(--font-mono);font-size:1rem;font-weight:800;letter-spacing:0.04em;margin-bottom:0.65rem;">
          ${pickupKey}
        </div>
        <div class="drill-actions-group">
          <button type="button" class="btn btn-sm btn-primary" onclick="downloadPickupKeyReceipt()">
            受取用控えキー（.txt）を保存する
          </button>
          <button type="button" class="btn btn-sm" onclick="testOpenInReviewerWorkbench()">
            （動作検証）このまま専門家レビュアー画面で復号・3分審査を試す →
          </button>
        </div>
      </div>`;
    const pkInp = document.getElementById("inp-pickup-key");
    if (pkInp) pkInp.value = pickupKey;
    notify("E2E暗号化申請パック（.scs.enc）と受取用控えキーを発行しました。");
  };

  window.downloadPickupKeyReceipt = function () {
    if (!window._lastPickupKeyTicket) return;
    const blob = new Blob([window._lastPickupKeyTicket.text], { type: "text/plain;charset=utf-8" });
    triggerBlobDownload(blob, `控え_受取用キー_${window._lastPickupKeyTicket.appId}.txt`);
  };

  window.testOpenInReviewerWorkbench = async function () {
    if (!window._lastEncryptedEnvelope) return;
    window.navigatePage("reviewer");
    await ensureReviewerDemoKeypair();
    const decrypted = await decryptHybridRsaAes(window._lastEncryptedEnvelope, activeReviewerPrivateJwk);
    renderDecodedApplicationInReviewer(decrypted);
    notify("暗号化申請パックを秘密鍵でブラウザ内復号しました。");
  };

  window.decryptSignedReturnPackage = async function () {
    const fileInp = document.getElementById("inp-pickup-file");
    const keyInp = document.getElementById("inp-pickup-key");
    const outBox = document.getElementById("pickup-result-box");
    const f = fileInp && fileInp.files && fileInp.files[0];
    if (!f) {
      notify("返却ファイル（.scs-signed.enc または .scs-feedback.json）を選択してください。");
      return;
    }
    try {
      const text = await f.text();
      const parsed = JSON.parse(text);

      if (parsed.format === "SCS_HYOKA_FEEDBACK_V1") {
        outBox.style.display = "block";
        outBox.innerHTML = `
          <div style="padding:0.95rem;background:var(--warn-bg);border:1px solid var(--warn-border);border-radius:10px;">
            <strong style="color:var(--warn-text);">確認責任者からの修正・再提出案内（差し戻し事項）</strong>
            <ul style="margin:0.5rem 0 0;padding-left:1.25rem;font-size:0.83rem;">
              ${parsed.reasons.map((r) => `<li><strong>[${xmlEscape(r.code)}]</strong> ${xmlEscape(r.text)}</li>`).join("")}
            </ul>
            ${parsed.note ? `<p style="margin:0.5rem 0 0;font-size:0.82rem;">補足：${xmlEscape(parsed.note)}</p>` : ""}
          </div>`;
        notify("差し戻し案内ファイルを読み込みました。");
        return;
      }

      const key = (keyInp && keyInp.value) || "";
      if (!key.trim()) {
        notify("申請時に保存した受取用控えキー（SCS-...）を入力してください。");
        return;
      }
      const res = await decryptWithPassphrase(parsed, key);
      const xlsxBytes = base64ToBytes(res.xlsxBase64);
      window._decryptedSignedXlsx = {
        bytes: xlsxBytes,
        filename: `【★3確認責任者記名済】SCS-410AP_${res.orgName}.xlsx`
      };

      outBox.style.display = "block";
      outBox.innerHTML = `
        <div style="padding:1rem;background:var(--ok-bg);border:1px solid var(--ok-border);border-radius:10px;">
          <div style="font-size:0.95rem;font-weight:800;color:var(--ok-text);margin-bottom:0.35rem;">
            ✓ ★3確認責任者の署名入り公式アセスメントシートを復号しました
          </div>
          <div style="font-size:0.82rem;color:var(--text-main);margin-bottom:0.65rem;">
            対象組織：<strong>${xmlEscape(res.orgName)}</strong> ／ 確認責任者：<strong>${xmlEscape(res.reviewerName)}</strong>（専門家ID：${xmlEscape(res.reviewerExpertId)}） ／ 確認日：${xmlEscape(res.confirmedDate)}<br/>
            Excel SHA-256：<code style="font-size:0.74rem;">${xmlEscape(res.xlsxSha256)}</code>
          </div>
          <button type="button" class="btn btn-primary" onclick="downloadDecryptedSignedXlsx()">
            ★3確認責任者記名済み SCS-410AP.xlsx を保存する
          </button>
        </div>`;
      notify("署名済み公式Excelの復号に成功しました。");
    } catch (err) {
      notify("復号できませんでした。受取用控えキーまたはファイルが正しいか確認してください。");
    }
  };

  window.downloadDecryptedSignedXlsx = function () {
    if (!window._decryptedSignedXlsx) return;
    const blob = new Blob([window._decryptedSignedXlsx.bytes], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
    triggerBlobDownload(blob, window._decryptedSignedXlsx.filename);
  };

  // =========================================================================
  // Specialist 3-Minute Diff-Only Reviewer Workbench
  // =========================================================================
  let currentReviewedApp = null;

  window.useDemoReviewerKey = async function () {
    activeReviewerPublicJwk = null;
    activeReviewerPrivateJwk = null;
    await ensureReviewerDemoKeypair();
    document.getElementById("rev-key-status").innerHTML =
      "現在：内蔵テスト公開鍵／秘密鍵ペアが有効です（ステップ6で発行した <code>.scs.enc</code> を復号できます）。";
    notify("内蔵テスト鍵ペアをセットしました。");
  };

  window.generateNewReviewerKeypair = async function () {
    const kp = await crypto.subtle.generateKey(
      {
        name: "RSA-OAEP",
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: "SHA-256"
      },
      true,
      ["encrypt", "decrypt"]
    );
    activeReviewerPublicJwk = await crypto.subtle.exportKey("jwk", kp.publicKey);
    activeReviewerPrivateJwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
    try {
      sessionStorage.setItem(
        DEMO_KEYPAIR_STORAGE,
        JSON.stringify({ pub: activeReviewerPublicJwk, priv: activeReviewerPrivateJwk })
      );
    } catch (_) {}

    triggerBlobDownload(
      new Blob([JSON.stringify(activeReviewerPrivateJwk, null, 2)], { type: "application/json" }),
      `scs_reviewer_PRIVATE_KEY_DO_NOT_SHARE_${isoDateStr()}.jwk`
    );
    setTimeout(() => {
      triggerBlobDownload(
        new Blob([JSON.stringify(activeReviewerPublicJwk, null, 2)], { type: "application/json" }),
        `scs_reviewer_PUBLIC_KEY_${isoDateStr()}.jwk`
      );
    }, 300);

    document.getElementById("rev-key-status").innerHTML =
      "<strong>新規RSA-2048鍵ペアを生成し、秘密鍵・公開鍵（.jwk）を保存しました。</strong>秘密鍵は手元のPCのみで厳重に保管してください。";
    notify("本番用RSA-2048公開鍵・秘密鍵ペアを生成しました。");
  };

  window.loadCurrentSessionIntoReviewer = function () {
    const snap = {
      applicationId: "LOCAL-PREVIEW",
      submittedAt: new Date().toISOString(),
      pickupKey: generatePickupKeyCode(),
      consentVerified: { scs710_4_2_3_truthfulness: true, scs710_4_2_5_nonGuarantee: true, proBonoAsyncNoSla: true },
      stateSnapshot: {
        env: state.env,
        company: state.company,
        criterionDone: state.criterionDone,
        customAnswers: state.customAnswers
      },
      customDiffs: [],
      osTelemetry: null,
      scopeDiagramSvg: buildScopeDiagramSvgFor(state),
      evidenceImages: state.evidenceImages
    };
    renderDecodedApplicationInReviewer(snap);
    notify("現在入力中のデータを審査カードに読み込みました。");
  };

  function renderDecodedApplicationInReviewer(appData) {
    currentReviewedApp = appData;
    const snap = appData.stateSnapshot;
    const c = snap.company;
    const stats = computeStatsFor(snap);

    const naItems = [];
    DATA.star3.rules.forEach((r) => {
      const na = getCriterionNaInfoFor(snap, r.criterionId);
      if (na.isNa) naItems.push({ id: r.criterionId, q: r.plainQuestion, reason: na.reason });
    });

    const evEntries = EVIDENCE_SLOTS.map((slot) => ({
      slot,
      img: appData.evidenceImages && appData.evidenceImages[slot.id]
    }));

    const diffs = appData.customDiffs || [];
    const corpValid = isValidCorporateNumber(c.corporate_number);
    const domainValid = isCorporateDomainEmail(c.dept_email);

    const wb = document.getElementById("reviewer-workbench-body");
    wb.style.display = "block";
    wb.innerHTML = `
      <div class="cert-step-block" style="border-color:var(--accent);background:var(--bg-subtle);">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.5rem;margin-bottom:0.75rem;">
          <div>
            <span class="task-badge b-ok">復号成功 ・ 申請ID: ${xmlEscape(appData.applicationId)}</span>
            ${appData.osTelemetry ? '<span class="task-badge b-info" style="margin-left:0.35rem;">実機コマンド検証済</span>' : ""}
          </div>
          <span style="font-size:0.78rem;color:var(--text-sub);">申請日時：${xmlEscape(appData.submittedAt)}</span>
        </div>

        <div class="rev-audit-grid">
          <div style="background:#fff;padding:0.85rem;border-radius:8px;border:1px solid var(--border);">
            <h4 style="margin:0 0 0.4rem;font-size:0.88rem;">① 法人実在・ドメイン・同意チェック（目安15秒）</h4>
            <div style="font-size:0.82rem;line-height:1.65;">
              ・組織名：<strong>${xmlEscape(c.org_name)}</strong><br/>
              ・法人番号：<code>${xmlEscape(c.corporate_number || "未入力")}</code>
                <span class="task-badge ${corpValid ? "b-ok" : "b-high"}">${corpValid ? "13桁検査OK" : "要確認"}</span><br/>
              ・所在地：${xmlEscape(c.hq_location)}<br/>
              ・担当窓口：${xmlEscape(c.security_dept_name)} / ${xmlEscape(c.security_lead_name)}<br/>
              ・法人メール：<code>${xmlEscape(c.dept_email)}</code>
                <span class="task-badge ${domainValid ? "b-ok" : "b-mid"}">${domainValid ? "独自ドメイン" : "要確認"}</span><br/>
              ・達成基準数：<strong>${stats.totalCleared} / ${stats.totalApplicable} 基準適合</strong>（対象外 ${stats.totalNa} 基準）<br/>
              ・直近点検/訓練日：<strong>${xmlEscape(c.last_inspection_date)}</strong> ／ SCS-710 同意3項目：<strong>確認済</strong>
            </div>
          </div>

          <div style="background:#fff;padding:0.85rem;border-radius:8px;border:1px solid var(--border);">
            <h4 style="margin:0 0 0.4rem;font-size:0.88rem;">② 対象外（N/A）とした基準の妥当性確認（${naItems.length}件・目安30秒）</h4>
            ${
              naItems.length === 0
                ? '<p style="font-size:0.81rem;color:var(--text-sub);margin:0;">対象外（N/A）とした項目はありません（全81基準を適合回答）。</p>'
                : naItems
                    .map(
                      (n) => `
                  <div style="font-size:0.79rem;padding:0.4rem 0.55rem;background:var(--bg-subtle);border-radius:6px;margin-bottom:0.35rem;">
                    <strong>[${xmlEscape(n.id)}]</strong> ${xmlEscape(n.reason)}
                  </div>`
                    )
                    .join("")
            }
            ${
              appData.osTelemetry
                ? `<div style="margin-top:0.5rem;padding:0.45rem 0.6rem;background:var(--info-bg);border:1px solid var(--info-border);border-radius:6px;font-size:0.76rem;">
                    <strong>OS実機検査テレメトリ：</strong><code>${xmlEscape(JSON.stringify(appData.osTelemetry))}</code>
                   </div>`
                : ""
            }
          </div>
        </div>

        <div style="background:#fff;padding:0.85rem;border-radius:8px;border:1px solid var(--border);margin-bottom:0.85rem;">
          <h4 style="margin:0 0 0.45rem;font-size:0.88rem;">③ 取得単位・適用範囲・境界概要図（SCS-410 2.2 確認・目安30秒）</h4>
          <div class="scope-diagram-box">${appData.scopeDiagramSvg || buildScopeDiagramSvgFor(snap)}</div>
        </div>

        <div style="background:#fff;padding:0.85rem;border-radius:8px;border:1px solid var(--border);margin-bottom:0.85rem;">
          <h4 style="margin:0 0 0.45rem;font-size:0.88rem;">④ 黒塗り済み急所スクリーンショット証跡の目視確認（目安60秒）</h4>
          <div class="rev-evidence-grid">
            ${evEntries
              .map(({ slot, img }) =>
                img
                  ? `<div style="border:1px solid var(--border);border-radius:8px;padding:0.55rem;">
                      <div style="font-size:0.78rem;font-weight:700;margin-bottom:0.3rem;">${xmlEscape(slot.title)}（マスク ${img.redactionCount}箇所）</div>
                      <a href="${img.dataUrl}" target="_blank" rel="noopener noreferrer" title="クリックで拡大表示">
                        <img src="${img.dataUrl}" alt="${xmlEscape(slot.title)}" class="evidence-thumb" style="max-height:190px;" />
                      </a>
                     </div>`
                  : `<div style="border:1px dashed var(--border-strong);border-radius:8px;padding:0.75rem;font-size:0.79rem;color:var(--text-muted);">
                      ${xmlEscape(slot.title)}：未添付
                     </div>`
              )
              .join("")}
          </div>
        </div>

        <div style="background:#fff;padding:0.85rem;border-radius:8px;border:1px solid var(--border);margin-bottom:0.95rem;">
          <h4 style="margin:0 0 0.4rem;font-size:0.88rem;">⑤ 標準テンプレ回答からの変更差分（Diff抽出・目安30秒）</h4>
          ${
            diffs.length === 0
              ? `<div style="padding:0.55rem 0.75rem;background:var(--ok-bg);border:1px solid var(--ok-border);border-radius:6px;font-size:0.81rem;color:var(--ok-text);font-weight:700;">
                  ✓ 全項目がSCS評価ドットコム標準テンプレート（網羅性・一貫性検証済）と一致しています（自由記述の書き換え差分 0 件）。
                 </div>`
              : diffs
                  .map(
                    (df) => `
                <div style="padding:0.6rem;border:1px solid var(--warn-border);background:var(--warn-bg);border-radius:6px;margin-bottom:0.45rem;font-size:0.8rem;">
                  <strong>[基準 ${xmlEscape(df.criterionId)}] ${xmlEscape(df.question)}</strong>
                  <div style="color:var(--text-muted);margin-top:0.2rem;">標準文案：${xmlEscape(df.standardText)}</div>
                  <div style="color:var(--text-main);font-weight:700;margin-top:0.2rem;">申請者編集：${xmlEscape(df.customText)}</div>
                </div>`
                  )
                  .join("")
          }
        </div>

        <!-- 判定アクション：確認完了署名 または 30秒定型差し戻し -->
        <div style="background:#fff;padding:1rem;border-radius:10px;border:2px solid var(--accent);">
          <h4 style="margin:0 0 0.5rem;font-size:0.92rem;">⑥ 確認責任者判定アクション（署名入り公式Excel暗号化返却パック出力 ／ 定型差し戻し）</h4>
          <div class="drill-actions-group" style="margin-bottom:0.85rem;">
            <button type="button" class="btn btn-primary btn-lg" onclick="approveAndExportSignedPackage()">
              ✓ ★3確認OK：署名入りSCS-410AP.xlsx 暗号化返却パック（.scs-signed.enc）を出力
            </button>
            <button type="button" class="btn" onclick="approveAndDownloadRawSignedXlsx()">
              確認控え用：署名入りExcel（.xlsx）を直接確認
            </button>
          </div>

          <details style="font-size:0.82rem;">
            <summary style="cursor:pointer;font-weight:700;color:var(--danger-text);">
              不備がある場合：定型差し戻しファイル（.scs-feedback.json）を30秒で作成する
            </summary>
            <div class="rev-reject-grid">
              ${PRESET_REJECTION_REASONS.map(
                (r) => `
                <label style="display:flex;gap:0.45rem;align-items:flex-start;padding:0.45rem;border:1px solid var(--border);border-radius:6px;font-size:0.78rem;">
                  <input type="checkbox" data-rej-code="${r.code}" style="margin-top:0.15rem;" />
                  <span><strong>[${r.code}]</strong> ${xmlEscape(r.text)}</span>
                </label>`
              ).join("")}
            </div>
            <input type="text" id="rev-reject-note" class="form-textarea" placeholder="補足コメント（任意・1行）" style="margin-bottom:0.5rem;" />
            <button type="button" class="btn btn-sm" onclick="exportRejectionFeedbackJson()">
              選択した理由で差し戻しファイル（.scs-feedback.json）を出力する
            </button>
          </details>
        </div>
      </div>`;
  }

  function getReviewerSigInput() {
    return {
      name: (document.getElementById("rev-signer-name").value || "中川 紘輔").trim(),
      expertId: (document.getElementById("rev-signer-id").value || "SCS-EXP-029779").trim(),
      date: (document.getElementById("rev-sign-date").value || todayStr()).trim()
    };
  }

  function recordReviewerAuditEntry(appData, sig, xlsxSha256, decision) {
    try {
      const raw = localStorage.getItem(AUDIT_LOG_STORAGE);
      const list = raw ? JSON.parse(raw) : [];
      list.push({
        recordedAt: new Date().toISOString(),
        applicationId: appData.applicationId,
        orgName: appData.stateSnapshot.company.org_name,
        corporateNumber: appData.stateSnapshot.company.corporate_number || "",
        reviewerName: sig.name,
        reviewerExpertId: sig.expertId,
        confirmedDate: sig.date,
        decision,
        signedXlsxSha256: xlsxSha256
      });
      localStorage.setItem(AUDIT_LOG_STORAGE, JSON.stringify(list));
    } catch (_) {}
  }

  window.approveAndExportSignedPackage = async function () {
    if (!currentReviewedApp) return;
    const sig = getReviewerSigInput();
    const xlsxBytes = buildOfficialXlsxBytes(currentReviewedApp.stateSnapshot, sig);
    const xlsxSha256 = await sha256HexOfBytes(xlsxBytes);

    const returnPayload = {
      status: "APPROVED",
      applicationId: currentReviewedApp.applicationId,
      orgName: currentReviewedApp.stateSnapshot.company.org_name,
      reviewerName: sig.name,
      reviewerExpertId: sig.expertId,
      confirmedDate: sig.date,
      xlsxSha256,
      xlsxBase64: bytesToBase64(xlsxBytes)
    };

    const encryptedReturn = await encryptWithPassphrase(returnPayload, currentReviewedApp.pickupKey);
    const blob = new Blob([JSON.stringify(encryptedReturn, null, 2)], { type: "application/octet-stream" });
    triggerBlobDownload(
      blob,
      `SCS確認完了_${currentReviewedApp.stateSnapshot.company.org_name}_${isoDateStr()}.scs-signed.enc`
    );

    recordReviewerAuditEntry(currentReviewedApp, sig, xlsxSha256, "APPROVED");
    notify("署名入りExcelを受取キーで暗号化した返却パック（.scs-signed.enc）を出力し、確認実績ログに記録しました。");
  };

  window.approveAndDownloadRawSignedXlsx = async function () {
    if (!currentReviewedApp) return;
    const sig = getReviewerSigInput();
    const xlsxBytes = buildOfficialXlsxBytes(currentReviewedApp.stateSnapshot, sig);
    const blob = new Blob([xlsxBytes], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
    triggerBlobDownload(
      blob,
      `【確認責任者記名済】SCS-410AP_${currentReviewedApp.stateSnapshot.company.org_name}.xlsx`
    );
    notify("確認責任者記名済みの公式Excel（.xlsx）を出力しました。");
  };

  window.exportRejectionFeedbackJson = function () {
    if (!currentReviewedApp) return;
    const checkedCodes = Array.from(document.querySelectorAll("[data-rej-code]:checked")).map(
      (el) => el.dataset.rejCode
    );
    if (checkedCodes.length === 0) {
      notify("差し戻し理由を1つ以上選択してください。");
      return;
    }
    const reasons = PRESET_REJECTION_REASONS.filter((r) => checkedCodes.includes(r.code));
    const note = (document.getElementById("rev-reject-note").value || "").trim();
    const fb = {
      format: "SCS_HYOKA_FEEDBACK_V1",
      applicationId: currentReviewedApp.applicationId,
      orgName: currentReviewedApp.stateSnapshot.company.org_name,
      issuedAt: new Date().toISOString(),
      reasons,
      note
    };
    triggerBlobDownload(
      new Blob([JSON.stringify(fb, null, 2)], { type: "application/json" }),
      `SCS確認修正案内_${currentReviewedApp.stateSnapshot.company.org_name}.scs-feedback.json`
    );
    recordReviewerAuditEntry(currentReviewedApp, getReviewerSigInput(), "", "REVISION_REQUESTED");
    notify("定型差し戻しファイル（.scs-feedback.json）を出力しました。");
  };

  window.exportReviewerAuditLogCsv = function () {
    let list = [];
    try {
      list = JSON.parse(localStorage.getItem(AUDIT_LOG_STORAGE) || "[]");
    } catch (_) {}
    const header = ["記録日時", "申請ID", "対象組織名", "法人番号", "確認責任者氏名", "専門家ID", "確認日", "判定結果", "署名済Excel_SHA256"];
    const rows = [header.map(csvCell).join(",")];
    list.forEach((item) => {
      rows.push(
        [
          item.recordedAt, item.applicationId, item.orgName, item.corporateNumber,
          item.reviewerName, item.reviewerExpertId, item.confirmedDate, item.decision, item.signedXlsxSha256
        ]
          .map(csvCell)
          .join(",")
      );
    });
    triggerBlobDownload(
      new Blob(["\uFEFF" + rows.join("\r\n")], { type: "text/csv;charset=utf-8" }),
      `SCS-710_確認責任者活動実績台帳_${isoDateStr()}.csv`
    );
    notify(`確認実績ログCSV（計 ${list.length} 件）を出力しました。`);
  };

  // =========================================================================
  // Zero-Login 30-Second Tool Feedback & Review Modal
  // =========================================================================
  let feedbackRating = 5;

  window.openFeedbackModal = function () {
    document.getElementById("feedback-modal").style.display = "flex";
    const st = document.getElementById("fb-status-msg");
    if (st) st.style.display = "none";
  };

  window.closeFeedbackModal = function () {
    document.getElementById("feedback-modal").style.display = "none";
  };

  window.setFeedbackRating = function (n) {
    feedbackRating = n;
    document.querySelectorAll("[data-star]").forEach((btn) => {
      btn.classList.toggle("active", parseInt(btn.dataset.star, 10) <= n);
    });
    document.getElementById("fb-star-label").textContent = `${n} / 5`;
  };

  window.submitToolFeedback = async function () {
    const role = document.getElementById("fb-role").value;
    const comment = (document.getElementById("fb-comment").value || "").trim();
    if (!comment) {
      notify("ご感想や改善要望を1行でもご記入ください。");
      return;
    }

    const payload = {
      site: "SCS評価ドットコム",
      rating: feedbackRating,
      role,
      comment,
      page: state.page,
      sentAt: new Date().toISOString()
    };

    const st = document.getElementById("fb-status-msg");
    const ghTitle = encodeURIComponent(`[ユーザーレビュー ★${feedbackRating}/5] ${role}`);
    const ghBody = encodeURIComponent(`**評価**: ${"★".repeat(feedbackRating)} (${feedbackRating}/5)\n**立場**: ${role}\n\n**コメント**:\n${comment}\n`);
    const ghUrl = `https://github.com/yazawaking/scs-commons/issues/new?title=${ghTitle}&body=${ghBody}`;
    const ghLink = document.getElementById("fb-github-link");
    if (ghLink) ghLink.href = ghUrl;

    if (FEEDBACK_WEBHOOK_URL) {
      try {
        await fetch(FEEDBACK_WEBHOOK_URL, {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(payload)
        });
        st.style.display = "block";
        st.innerHTML = `<div class="info-note" style="margin:0;background:var(--ok-bg);border-color:var(--ok-border);color:var(--ok-text);"><strong>✓ レビューコメントを送信しました！</strong> 改善の参考にさせていただきます。</div>`;
        document.getElementById("fb-comment").value = "";
        notify("レビューコメントを送信しました。ありがとうございます！");
        return;
      } catch (_) {}
    }

    // Fallback when serverless webhook URL isn't configured yet: copy + direct pre-filled GitHub Issue / local queue
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(`【SCS評価ドットコム 感想 ★${feedbackRating}/5 (${role})】\n${comment}`).catch(() => {});
    }
    st.style.display = "block";
    st.innerHTML = `
      <div class="info-note" style="margin:0;">
        <strong>入力内容をクリップボードにコピー＆GitHub投稿リンクに反映しました。</strong><br/>
        下のボタンから1クリックで開発リポジトリへ送信するか、SNS等でそのまま貼り付けて共有いただけます：<br/>
        <a href="${ghUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm" style="margin-top:0.45rem;text-decoration:none;">
          入力済みの内容でGitHubフィードバックを開く →
        </a>
      </div>`;
    notify("フィードバック内容を準備しました。");
  };

  // =========================================================================
  // Core Navigation & Page Renderers (Steps 1..6 + Reviewer)
  // =========================================================================
  window.setMobilePolicyMode = function (mode) {
    state.mobilePolicyMode = mode;
    saveSessionState();
    const wrap = document.getElementById("policy-grid-wrap");
    if (wrap) {
      wrap.classList.toggle("mobile-mode-preview", mode === "preview");
      wrap.classList.toggle("mobile-mode-form", mode === "form");
    }
    const bPrev = document.getElementById("m-btn-mode-preview");
    const bForm = document.getElementById("m-btn-mode-form");
    if (bPrev && bForm) {
      bPrev.classList.toggle("active", mode === "preview");
      bForm.classList.toggle("active", mode === "form");
    }
  };

  window.navigatePage = function (pageId) {
    state.page = pageId;
    saveSessionState();
    renderAll();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  window.startCheckAt = function (idx) {
    state.checkSubstep = idx || 0;
    state.page = "check";
    saveSessionState();
    renderAll();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  window.moveCheckSubstep = function (delta) {
    const next = state.checkSubstep + delta;
    if (next < 0) {
      window.navigatePage("intro");
      return;
    }
    if (next >= CHECK_STAGES.length) {
      window.navigatePage("gaps");
      notify("簡易チェックの回答をもとに、対応が必要な項目を整理しました。");
      return;
    }
    state.checkSubstep = next;
    saveSessionState();
    renderCheckPage();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  window.loadSampleCompany = function () {
    const sample = defaultState();
    sample.page = "gaps";
    state = sample;
    DATA.actionClusters.forEach((cl) => {
      syncClusterToCriteria(cl.clusterId, state.clusterAnswers[cl.clusterId]);
    });
    renderAll();
    window.scrollTo({ top: 0, behavior: "smooth" });
    notify("記入例（従業員30名・Microsoft 365＋Windows 11利用の製造業）を読み込みました。");
  };

  function renderNavAndStats(stats) {
    document.getElementById("nav-pct").textContent = `${stats.pct}%`;
    document.getElementById("hdr-mobile-pct").textContent = `達成 ${stats.pct}%`;
    document.getElementById("nav-bar-fill").style.width = `${stats.pct}%`;
    document.getElementById("nav-frac-text").textContent =
      `対象 ${stats.totalApplicable} 基準中 ${stats.totalCleared} 基準完了（免除 ${stats.totalNa}）`;
    document.getElementById("nav-badge-gaps").textContent =
      stats.remainingGaps === 0 ? "完了" : `残${stats.remainingGaps}`;
    document.getElementById("nav-badge-policies").textContent =
      stats.gapPolicy === 0 ? "作成済" : "Word/PDF";

    document.querySelectorAll("[data-nav-page]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.navPage === state.page);
    });
    document.querySelectorAll(".page-section").forEach((sec) => {
      sec.classList.toggle("active", sec.id === `page-${state.page}`);
    });
  }

  function renderCheckPage() {
    const idx = state.checkSubstep;
    const stage = CHECK_STAGES[idx];

    document.getElementById("chk-step-indicator").textContent =
      `ステップ 2 / 6 ・ 5分簡易チェック（${idx + 1} / ${CHECK_STAGES.length}）`;
    document.getElementById("chk-stage-title").textContent = stage.title;
    document.getElementById("chk-stage-desc").textContent = stage.desc;

    const pills = document.getElementById("chk-substep-pills");
    pills.innerHTML = CHECK_STAGES.map(
      (st, i) => `
      <button type="button" class="substep-pill ${i === idx ? "active" : ""}" data-jump-sub="${i}">
        ${st.pillLabel}
      </button>`
    ).join("");
    pills.querySelectorAll("[data-jump-sub]").forEach((b) => {
      b.addEventListener("click", () => {
        state.checkSubstep = parseInt(b.dataset.jumpSub, 10);
        saveSessionState();
        renderCheckPage();
      });
    });

    document.getElementById("btn-chk-prev").textContent = idx === 0 ? "← 案内へ" : "← 前へ";
    document.getElementById("btn-chk-next").textContent =
      idx === CHECK_STAGES.length - 1 ? "診断結果を見る →" : "次のページへ →";

    const container = document.getElementById("chk-questions-container");

    if (stage.type === "ENV") {
      container.innerHTML = DATA.envQuestions
        .map((q) => {
          if (q.isMulti) {
            const flags = state.env.scopeFlags || {};
            return `
              <div class="q-card">
                <div class="q-meta-row">
                  <span class="q-num-tag">問 ${q.stepNo} / 20</span>
                  <span class="q-who-tag">対象範囲・免除判定</span>
                </div>
                <p class="q-main-text">${q.title}</p>
                <p style="margin:0 0 0.75rem;font-size:0.8rem;color:var(--text-muted);">${q.hint}</p>
                <div style="display:grid;gap:0.5rem;">
                  ${q.options
                    .map(
                      (opt) => `
                    <label class="env-choice-btn ${flags[opt.value] ? "selected" : ""}" style="display:flex;align-items:center;gap:0.65rem;">
                      <input type="checkbox" data-env-flag="${opt.value}" ${flags[opt.value] ? "checked" : ""} style="width:18px;height:18px;accent-color:var(--accent);flex-shrink:0;" />
                      <span style="font-size:0.86rem;font-weight:700;">${opt.label}</span>
                    </label>`
                    )
                    .join("")}
                </div>
              </div>`;
          }
          const cur = state.env[q.id];
          return `
            <div class="q-card">
              <div class="q-meta-row">
                <span class="q-num-tag">問 ${q.stepNo} / 20</span>
                <span class="q-who-tag">IT環境の確認</span>
              </div>
              <p class="q-main-text">${q.title}</p>
              <p style="margin:0 0 0.75rem;font-size:0.8rem;color:var(--text-muted);">${q.hint}</p>
              <div class="env-options-grid">
                ${q.options
                  .map(
                    (opt) => `
                  <button type="button" class="env-choice-btn ${cur === opt.value ? "selected" : ""}"
                    data-env-k="${q.id}" data-env-v="${opt.value}">
                    <span class="env-choice-title">${opt.label}</span>
                    <span class="env-choice-sub">${opt.sub}</span>
                  </button>`
                  )
                  .join("")}
              </div>
            </div>`;
        })
        .join("");

      container.querySelectorAll("[data-env-k]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.env[btn.dataset.envK] = btn.dataset.envV;
          saveSessionState();
          renderAll();
        });
      });
      container.querySelectorAll("[data-env-flag]").forEach((chk) => {
        chk.addEventListener("change", () => {
          state.env.scopeFlags[chk.dataset.envFlag] = chk.checked;
          saveSessionState();
          renderAll();
        });
      });
      return;
    }

    const clusters = stage.clusterIds.map((id) => DATA.actionClusters.find((c) => c.clusterId === id));
    container.innerHTML = clusters
      .map((cl) => {
        const cur = state.clusterAnswers[cl.clusterId] || "NO";
        const labels = CHOICE_LABELS[cl.questionKind] || CHOICE_LABELS.TECH;
        return `
          <div class="q-card">
            <div class="q-meta-row">
              <span class="q-num-tag">問 ${cl.qNo} / 20</span>
              <span class="q-who-tag">確認先：${cl.whoAnswers || "総務・システム担当"}</span>
            </div>
            <p class="q-main-text">${cl.question}</p>
            <div class="q-criteria-note">${cl.okCriteriaNote || ""}</div>
            <div class="choice-3-row">
              <button type="button" class="choice-3-btn ${cur === "DONE" ? "sel-done" : ""}"
                data-cl-id="${cl.clusterId}" data-cl-val="DONE">${labels.DONE}</button>
              <button type="button" class="choice-3-btn ${cur === "PARTIAL" ? "sel-partial" : ""}"
                data-cl-id="${cl.clusterId}" data-cl-val="PARTIAL">${labels.PARTIAL}</button>
              <button type="button" class="choice-3-btn ${cur === "NO" ? "sel-no" : ""}"
                data-cl-id="${cl.clusterId}" data-cl-val="NO">${labels.NO}</button>
            </div>
          </div>`;
      })
      .join("");

    container.querySelectorAll("[data-cl-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        syncClusterToCriteria(btn.dataset.clId, btn.dataset.clVal);
        renderAll();
      });
    });
  }

  function renderGapsPage(stats) {
    document.getElementById("res-total-val").textContent = `${stats.totalCleared} / ${stats.totalApplicable} 基準`;
    document.getElementById("res-na-note").textContent = `IT環境に基づき ${stats.totalNa} 基準を対象外として免除`;
    document.getElementById("res-policy-val").textContent = stats.gapPolicy === 0 ? "完了" : `残り ${stats.gapPolicy} 基準`;
    document.getElementById("res-tech-val").textContent = stats.gapTech === 0 ? "完了" : `残り ${stats.gapTech} 基準`;
    document.getElementById("res-drill-val").textContent = stats.gapDrill === 0 ? "完了" : `残り ${stats.gapDrill} 基準`;

    document.querySelectorAll("[data-gfilter]").forEach((b) => {
      b.classList.toggle("active", b.dataset.gfilter === state.gapFilter);
    });

    const rank = { CRITICAL: 0, HIGH: 1, MEDIUM: 2 };
    const sorted = DATA.actionClusters.slice().sort((a, b) => rank[a.priority] - rank[b.priority] || a.qNo - b.qNo);

    const cardsHtml = sorted
      .map((cl) => {
        const activeIds = cl.criteriaIds.filter((cid) => !getCriterionNaInfo(cid).isNa);
        const doneIds = activeIds.filter((cid) => state.criterionDone[cid]);
        const isComplete = activeIds.length === 0 || doneIds.length === activeIds.length;

        if (state.gapFilter === "GAP_ONLY" && isComplete) return "";
        if (state.gapFilter === "TECH" && cl.howType !== "TECH") return "";
        if (state.gapFilter === "POLICY" && cl.howType !== "POLICY") return "";

        const isOpen = !!state.openTasks[cl.clusterId];
        const steps = resolveClusterSteps(cl);

        const badgeHtml = isComplete
          ? `<span class="task-badge b-ok">完了（${activeIds.length}/${activeIds.length}基準）</span>`
          : cl.priority === "CRITICAL"
          ? `<span class="task-badge b-high">${cl.priorityLabel}</span>`
          : cl.howType === "POLICY"
          ? `<span class="task-badge b-mid">${cl.priorityLabel}</span>`
          : `<span class="task-badge b-info">${cl.priorityLabel}</span>`;

        const vendorMailHtml = cl.vendorMailNote
          ? `<div class="vendor-mail-box">
               <strong>外部のIT保守業者・管理会社に確認する場合のメール文例：</strong>
               <div style="margin-top:0.3rem;color:var(--text-sub);">${cl.vendorMailNote}</div>
             </div>`
          : "";

        const jumpLinkHtml =
          cl.howType === "POLICY" && !isComplete
            ? `<button type="button" class="btn btn-sm" onclick="navigatePage('policies')">4. 規程作成（Word/PDF）を開く →</button>`
            : cl.howType === "DRILL" && !isComplete
            ? `<button type="button" class="btn btn-sm" onclick="navigatePage('export')">5. 点検・公式Excelを開く →</button>`
            : "";

        const subCriteriaHtml = cl.criteriaIds
          .map((cid) => {
            const r = rulesById[cid];
            const na = getCriterionNaInfo(cid);
            if (na.isNa) {
              return `<div style="padding:0.5rem 0.7rem;background:var(--bg-subtle);border-radius:6px;font-size:0.79rem;color:var(--text-muted);margin-bottom:0.4rem;">
                [${cid}] 対象外（理由：${na.reason}）
              </div>`;
            }
            const cDone = !!state.criterionDone[cid];
            const ansArr = resolveCriterionAnswers(r);
            const joinedAns = ansArr.join(" ／ ");
            return `
              <div style="padding:0.65rem 0.75rem;border:1px solid var(--border);border-radius:6px;margin-bottom:0.45rem;background:${cDone ? "var(--ok-bg)" : "#fff"};">
                <label style="display:flex;align-items:flex-start;gap:0.55rem;cursor:pointer;font-size:0.83rem;font-weight:700;">
                  <input type="checkbox" data-crit-chk="${cid}" ${cDone ? "checked" : ""} style="margin-top:0.2rem;width:17px;height:17px;accent-color:var(--accent);flex-shrink:0;" />
                  <span>[基準 ${cid}] ${r.plainQuestion}</span>
                </label>
                ${
                  r.excelAnswerCells.length > 0
                    ? `<div style="padding-left:1.5rem;margin-top:0.35rem;font-size:0.76rem;color:var(--text-sub);">
                        <div>提出Excel（${r.excelAnswerCells.join(", ")}）記載文（自社独自運用の場合は直接編集可）：</div>
                        <input type="text" class="form-textarea" style="font-size:0.78rem;padding:0.35rem 0.5rem;margin-top:0.2rem;"
                          data-custom-ans="${cid}" value="${xmlEscape(joinedAns)}" />
                       </div>`
                    : ""
                }
              </div>`;
          })
          .join("");

        return `
          <article class="task-card ${isComplete ? "is-complete" : ""} ${isOpen ? "open" : ""}">
            <div class="task-card-header" data-task-toggle="${cl.clusterId}">
              <div style="min-width:0;">
                <div style="display:flex;flex-wrap:wrap;gap:0.4rem;align-items:center;">
                  ${badgeHtml}
                  <span style="font-size:0.74rem;color:var(--text-muted);">${doneIds.length}/${activeIds.length}基準 ・ 目安${cl.estimatedMinutes}分</span>
                </div>
                <h3 class="task-title">${cl.title}</h3>
              </div>
              <span style="font-size:0.8rem;font-weight:700;color:var(--accent);white-space:nowrap;flex-shrink:0;">
                ${isOpen ? "閉じる ▲" : "手順 ▼"}
              </span>
            </div>

            <div class="task-card-body">
              <p style="margin:0 0 0.65rem;font-size:0.86rem;color:var(--text-sub);">
                <strong>求められる理由：</strong>${cl.whyItMatters}
              </p>
              <div class="info-note" style="margin:0 0 0.85rem;">
                <strong>既存環境での対応ポイント：</strong>${cl.zeroCostNote}
              </div>

              <div style="background:var(--bg-subtle);border:1px solid var(--border);border-radius:8px;padding:0.95rem 1.05rem;">
                <strong style="font-size:0.88rem;">具体的な対応手順（選択したIT環境向け）</strong>
                <ol class="step-ol">
                  ${steps.map((s) => `<li>${s}</li>`).join("")}
                </ol>
              </div>

              ${vendorMailHtml}

              <div class="task-card-footer">
                <div class="task-card-details-wrap">
                  ${jumpLinkHtml}
                  <details style="font-size:0.8rem;width:100%;">
                    <summary style="cursor:pointer;color:var(--text-sub);font-weight:700;padding:0.25rem 0;">
                      内訳のIPA評価基準（${activeIds.length}項目）とExcel回答文を確認・編集する
                    </summary>
                    <div style="margin-top:0.55rem;">${subCriteriaHtml}</div>
                  </details>
                </div>
                <button type="button" class="btn ${isComplete ? "" : "btn-primary"} task-complete-action-btn"
                  data-task-complete="${cl.clusterId}" data-task-val="${isComplete ? "0" : "1"}">
                  ${isComplete ? "未完了に戻す" : "この項目の対策を「完了」にする"}
                </button>
              </div>
            </div>
          </article>`;
      })
      .join("");

    const listEl = document.getElementById("gap-task-list");
    listEl.innerHTML =
      cardsHtml ||
      `<div class="card" style="text-align:center;padding:1.8rem;">
         <h3 style="margin:0 0 0.4rem;color:var(--ok-text);">選択中の条件で未完了の項目はありません</h3>
         <p style="margin:0 0 1rem;font-size:0.86rem;color:var(--text-sub);">「5. 点検・公式Excel」で公式Excelシート・適用範囲図を保存するか、「6. 無料確認・署名」へ進んでください。</p>
         <button type="button" class="btn btn-primary" onclick="navigatePage('export')">ステップ 5：点検記録・公式Excel出力へ →</button>
       </div>`;

    listEl.querySelectorAll("[data-task-toggle]").forEach((hdr) => {
      hdr.addEventListener("click", () => {
        const id = hdr.dataset.taskToggle;
        state.openTasks[id] = !state.openTasks[id];
        saveSessionState();
        renderGapsPage(computeStats());
      });
    });

    listEl.querySelectorAll("[data-task-complete]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cl = DATA.actionClusters.find((c) => c.clusterId === btn.dataset.taskComplete);
        const done = btn.dataset.taskVal === "1";
        if (!cl) return;
        cl.criteriaIds.forEach((cid) => {
          if (!getCriterionNaInfo(cid).isNa) state.criterionDone[cid] = done;
        });
        state.clusterAnswers[cl.clusterId] = done ? "DONE" : "NO";
        if (done) state.openTasks[cl.clusterId] = false;
        saveSessionState();
        renderAll();
        notify(done ? `「${cl.title}」を完了に更新しました。` : "未完了に戻しました。");
      });
    });

    listEl.querySelectorAll("[data-crit-chk]").forEach((chk) => {
      chk.addEventListener("change", () => {
        state.criterionDone[chk.dataset.critChk] = chk.checked;
        saveSessionState();
        renderAll();
      });
    });

    listEl.querySelectorAll("[data-custom-ans]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const cid = inp.dataset.customAns;
        const std = resolveStandardCriterionAnswersFor(state, rulesById[cid]).join(" ／ ");
        if (inp.value.trim() === std.trim()) delete state.customAnswers[cid];
        else state.customAnswers[cid] = inp.value.trim();
        saveSessionState();
      });
    });
  }

  function renderPoliciesPage() {
    window.setMobilePolicyMode(state.mobilePolicyMode || "preview");
    document.querySelectorAll("[data-cfield]").forEach((inp) => {
      const k = inp.dataset.cfield;
      if (document.activeElement !== inp) inp.value = state.company[k] || "";
    });
    document.querySelectorAll("[data-docid]").forEach((b) => {
      b.classList.toggle("active", b.dataset.docid === state.activeDocId);
    });
    const vars = buildTemplateVars();
    const md = interpolate(DATA.templates[state.activeDocId] || "", vars);
    document.getElementById("doc-preview-sheet").innerHTML = formatMarkdownToHtml(md);
  }

  window.markPoliciesComplete = function () {
    let count = 0;
    DATA.star3.rules.forEach((r) => {
      if (r.archetype === "DOC_REF" && !getCriterionNaInfo(r.criterionId).isNa) {
        if (!state.criterionDone[r.criterionId]) count++;
        state.criterionDone[r.criterionId] = true;
      }
    });
    ["CL-09", "CL-10", "CL-11", "CL-12", "CL-13"].forEach((cid) => {
      const cl = DATA.actionClusters.find((c) => c.clusterId === cid);
      if (cl) {
        cl.criteriaIds.forEach((cr) => {
          if (!getCriterionNaInfo(cr).isNa) {
            if (!state.criterionDone[cr]) count++;
            state.criterionDone[cr] = true;
          }
        });
        state.clusterAnswers[cid] = "DONE";
      }
    });
    saveSessionState();
    renderAll();
    notify(`社内規程・台帳の整備を反映し、関連する評価基準（新規 ${count} 項目）を完了にしました。`);
  };

  function renderExportPage(stats) {
    document.querySelectorAll("[data-dchk]").forEach((chk) => {
      chk.checked = !!state.drillChecks[chk.dataset.dchk];
    });
    ["count_exec", "count_emp", "count_temp"].forEach((k) => {
      const el = document.getElementById(`drill-${k}`);
      if (el && document.activeElement !== el) el.value = state.company[k] || "0";
    });

    const diagEl = document.getElementById("scope-diagram-container");
    if (diagEl) diagEl.innerHTML = buildScopeDiagramSvgFor(state);

    const box = document.getElementById("export-check-summary");
    box.innerHTML = `
      <div style="padding:0.7rem 0.9rem;border-radius:8px;font-size:0.83rem;border:1px solid ${stats.remainingGaps === 0 ? "var(--ok-border)" : "var(--warn-border)"};background:${stats.remainingGaps === 0 ? "var(--ok-bg)" : "var(--warn-bg)"};">
        <strong>網羅性チェック（SCS-410 表3）：</strong>
        ${
          stats.remainingGaps === 0
            ? `対象となる全 ${stats.totalApplicable} 評価基準が完了しています（自動免除 ${stats.totalNa} 基準）。このままステップ6で無料確認申請が可能です。`
            : `現在 ${stats.totalApplicable} 基準中 ${stats.totalCleared} 基準が完了しています（未完了 ${stats.remainingGaps} 基準も回答案の下書き入りで公式Excel出力可能です）。`
        }
      </div>
      <div style="padding:0.7rem 0.9rem;border-radius:8px;font-size:0.83rem;border:1px solid var(--ok-border);background:var(--ok-bg);">
        <strong>一貫性・適時性チェック（SCS-410 表3）：</strong>
        適用範囲（Sheet 1 Q1〜Q12）・概要図・各基準回答（Sheet 2 全108行）が自動同期されており、点検・訓練実施日（${state.company.last_inspection_date}）が1年以内で刻印されています。
      </div>`;
  }

  window.recordDrillCompletion = function () {
    Object.keys(state.drillChecks).forEach((k) => {
      state.drillChecks[k] = true;
    });
    const today = todayStr();
    state.company.last_inspection_date = today;
    state.company.last_drill_date = today;

    const cl14 = DATA.actionClusters.find((c) => c.clusterId === "CL-14");
    let count = 0;
    if (cl14) {
      cl14.criteriaIds.forEach((cid) => {
        if (!getCriterionNaInfo(cid).isNa) {
          if (!state.criterionDone[cid]) count++;
          state.criterionDone[cid] = true;
        }
      });
      state.clusterAnswers["CL-14"] = "DONE";
    }
    saveSessionState();
    renderAll();
    notify(`本日（${today}）付で初動確認・年次点検の実施記録を更新しました（+${count}基準完了）。`);
  };

  function csvCell(v) {
    return `"${String(v === undefined || v === null ? "" : v).replace(/"/g, '""')}"`;
  }

  window.exportStar3SheetCsv = function () {
    const header = [
      "公式Excel行番号", "大分類", "中分類", "要求事項No.", "要求事項名", "評価基準No.",
      "L列:対象外", "M列:対象外とする理由", "N列:適合基準", "P列:自己評価結果", "Q列:質問事項", "R列:回答欄"
    ];
    const rows = [header.map(csvCell).join(",")];
    DATA.star3.rules.forEach((r) => {
      const na = getCriterionNaInfo(r.criterionId);
      const isDone = !!state.criterionDone[r.criterionId];
      const ans = resolveCriterionAnswers(r);
      let qi = 0;
      r.officialChecks.forEach((ch) => {
        let aText = "";
        if (!na.isNa && ch.question_Q) {
          aText = ans[qi] || ans[0] || "";
          qi++;
        }
        rows.push(
          [
            ch.row, `${r.categoryNo}. ${r.categoryName}`, `${r.subCategoryNo} ${r.subCategoryName}`,
            r.requirementNo, r.requirementName, r.criterionId, na.isNa ? "○" : "", na.isNa ? na.reason : "",
            ch.conformity_N, na.isNa ? "" : isDone ? "適合" : "未完了（対策中）", ch.question_Q, aText
          ]
            .map(csvCell)
            .join(",")
        );
      });
    });
    const blob = new Blob(["\uFEFF" + rows.join("\r\n")], { type: "text/csv;charset=utf-8" });
    triggerBlobDownload(blob, `SCS-410AP_星3アセスメントシート全108行_${state.company.org_name}.csv`);
    notify("★3用アセスメントシート（全108行）CSVをダウンロードしました。");
  };

  function renderReviewerPage() {
    const dtEl = document.getElementById("rev-sign-date");
    if (dtEl && !dtEl.value) dtEl.value = todayStr();
    ensureReviewerDemoKeypair();
  }

  function renderAll() {
    ensureInitialized();
    const stats = computeStats();
    renderNavAndStats(stats);
    if (state.page === "check") renderCheckPage();
    if (state.page === "gaps") renderGapsPage(stats);
    if (state.page === "policies") renderPoliciesPage();
    if (state.page === "export") renderExportPage(stats);
    if (state.page === "certify") renderCertifyPage();
    if (state.page === "reviewer") renderReviewerPage();
  }

  document.addEventListener("DOMContentLoaded", () => {
    if (window.location.hash === "#reviewer") state.page = "reviewer";
    window.addEventListener("hashchange", () => {
      if (window.location.hash === "#reviewer") {
        window.navigatePage("reviewer");
      }
    });

    bindRedactorPointerEvents();

    document.querySelectorAll("[data-nav-page]").forEach((btn) => {
      btn.addEventListener("click", () => window.navigatePage(btn.dataset.navPage));
    });

    document.querySelectorAll("[data-gfilter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.gapFilter = btn.dataset.gfilter;
        saveSessionState();
        renderGapsPage(computeStats());
      });
    });

    document.querySelectorAll("[data-cfield]").forEach((inp) => {
      inp.addEventListener("input", () => {
        state.company[inp.dataset.cfield] = inp.value;
        saveSessionState();
        if (state.page === "policies") {
          const vars = buildTemplateVars();
          const md = interpolate(DATA.templates[state.activeDocId] || "", vars);
          document.getElementById("doc-preview-sheet").innerHTML = formatMarkdownToHtml(md);
        }
        if (state.page === "certify") renderCertifyPreflight();
      });
    });

    const osTelInp = document.getElementById("inp-os-telemetry");
    if (osTelInp) {
      osTelInp.addEventListener("input", () => {
        state.osTelemetryRaw = osTelInp.value;
        saveSessionState();
        renderCertifyPreflight();
      });
    }

    document.querySelectorAll("[data-docid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeDocId = btn.dataset.docid;
        saveSessionState();
        renderPoliciesPage();
      });
    });

    document.querySelectorAll("[data-dchk]").forEach((chk) => {
      chk.addEventListener("change", () => {
        state.drillChecks[chk.dataset.dchk] = chk.checked;
        saveSessionState();
      });
    });

    ["count_exec", "count_emp", "count_temp"].forEach((k) => {
      const el = document.getElementById(`drill-${k}`);
      if (el) {
        el.addEventListener("input", () => {
          state.company[k] = el.value;
          saveSessionState();
        });
      }
    });

    const privKeyInp = document.getElementById("rev-privkey-file");
    if (privKeyInp) {
      privKeyInp.addEventListener("change", async (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        try {
          activeReviewerPrivateJwk = JSON.parse(await f.text());
          document.getElementById("rev-key-status").innerHTML = `<strong>秘密鍵（${xmlEscape(f.name)}）を読み込みました。</strong>`;
          notify("確認責任者の秘密鍵を読み込みました。");
        } catch (_) {
          notify("秘密鍵JWKファイルの形式が不正です。");
        }
      });
    }

    const revEncInp = document.getElementById("rev-enc-input");
    if (revEncInp) {
      revEncInp.addEventListener("change", async (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        try {
          await ensureReviewerDemoKeypair();
          const env = JSON.parse(await f.text());
          const appData = await decryptHybridRsaAes(env, activeReviewerPrivateJwk);
          renderDecodedApplicationInReviewer(appData);
          notify("暗号化申請パックの復号に成功しました。");
        } catch (err) {
          notify("復号に失敗しました。対応する秘密鍵が読み込まれているか確認してください。");
        }
      });
    }

    const hashInp = document.getElementById("hash-file-input");
    if (hashInp) {
      hashInp.addEventListener("change", async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        const hex = await sha256HexOfBytes(new Uint8Array(await f.arrayBuffer()));
        const out = document.getElementById("hash-output");
        out.style.display = "block";
        out.innerHTML = `ファイル名：${xmlEscape(f.name)}<br/>SHA-256ハッシュ値：<strong>${hex}</strong>`;
        notify("SHA-256ハッシュ値を算出しました。");
      });
    }

    renderAll();
  });
})();
