/**
 * SCS評価ドットコム (v3.1 — Customer Success Guided Outcome & Win-Win Give-to-Get Commons)
 * - 3モード共通オープンワークベンチ（企業自走モード / 登録セキスペ確認モード / 発注元一括集計＆全国統計モード）
 * - ゼロ認証・個人情報非保持（社名・連絡先・規程・証跡は100%ブラウザRAM完結、2ゾーン物理分離＆エアギャップ制限設定搭載）
 * - Give-to-Get コモンズ連携（実利用時のみASCII統計コードで同業ベンチマーク＆支援士PDCAを相互還元、サンプルは送信除外）
 * - 純正 Microsoft Excel (.xlsx / SCS-410AP v1.0.1 準拠) ＆ Word (.docx) ブラウザ内直接生成エンジン
 */
(function () {
  "use strict";

  const DATA = window.SCS_COMMONS_DATA;
  const SESSION_KEY = "scs_hyoka_session_v5";
  const ALLOWED_PAGES = new Set(["intro", "check", "gaps", "policies", "export", "apply", "riss", "buyer"]);
  const HANDOFF_MAX_BYTES = 512 * 1024;
  const TELEMETRY_API_BASE = "https://scs-cert-portal-779828330890.asia-east1.run.app";

  const INDUSTRY_LABELS = {
    AUTO_TRANSPORT: "自動車・輸送機器製造",
    MACHINERY_METAL: "一般機械・金属加工・金型",
    ELECTRONICS_PRECISION: "電機・電子部品・精密機器",
    CHEMICAL_MATERIAL: "化学・素材・樹脂・窯業",
    FOOD_DAILY: "食品・飲料・日用品製造",
    CONSTRUCTION_FACILITY: "建設・設備工事・エンジニアリング",
    IT_SAAS: "情報通信・受託開発・SaaS",
    TELECOM_MEDIA: "通信・放送・メディア",
    LOGISTICS_WAREHOUSE: "運輸・物流・倉庫",
    WHOLESALE_TRADING: "商社・卸売",
    RETAIL_EC: "小売・EC",
    MEDICAL_WELFARE: "医療・介護・福祉",
    FINANCE_INSURANCE: "金融・保険",
    PRO_SERVICES: "専門サービス・人材・BPO",
    PUBLIC_EDUCATION: "自治体関連・教育・非営利",
    OTHER: "その他"
  };

  const LEGACY_INDUSTRY_MAP = {
    MANUFACTURING: "MACHINERY_METAL",
    IT_SOFTWARE: "IT_SAAS",
    CONSTRUCTION: "CONSTRUCTION_FACILITY",
    LOGISTICS: "LOGISTICS_WAREHOUSE",
    WHOLESALE_RETAIL: "WHOLESALE_TRADING",
    MEDICAL_WELFARE: "MEDICAL_WELFARE",
    SERVICES: "PRO_SERVICES",
    OTHER: "OTHER"
  };

  const EMPLOYEE_BAND_SET = new Set(["1-10", "11-20", "21-50", "51-100", "101-300", "301+"]);
  const SUPPLY_TIER_SET = new Set(["PRIME_BUYER", "TIER_1", "TIER_2_PLUS", "INDEPENDENT"]);
  const REGION_BLOCK_SET = new Set([
    "HOKKAIDO_TOHOKU", "KANTO", "CHUBU", "KINKI", "CHUGOKU_SHIKOKU", "KYUSHU_OKINAWA"
  ]);

  const CLOUD_LABELS = {
    M365_BIZ_STANDARD: "Microsoft 365 (Standard等)",
    M365_BIZ_PREMIUM: "Microsoft 365 Business Premium",
    GOOGLE_WORKSPACE: "Google Workspace",
    OTHER_SAAS: "その他クラウド・メール"
  };

  const PDCA_SIGNAL_LABELS = {
    COMMON_FAKE_POINT: "形骸化・勘違い要注意",
    CRITERION_AMBIGUOUS: "基準解釈・対象外迷い",
    GUIDE_NEEDS_UPDATE: "手順・画面名の更新要望",
    UI_FRICTION: "UI・出力改善要望",
    TIME_SAVED_GOOD: "実査短縮に有効"
  };

  function normalizeCompanyTelemetryAttrs(comp) {
    if (!comp) return;
    if (!comp.industry || !Object.prototype.hasOwnProperty.call(INDUSTRY_LABELS, comp.industry)) {
      const mapped = LEGACY_INDUSTRY_MAP[comp.industry_coarse];
      comp.industry = mapped || "MACHINERY_METAL";
    }
    if (comp.employee_band === "1-20") comp.employee_band = "11-20";
    if (!EMPLOYEE_BAND_SET.has(comp.employee_band)) comp.employee_band = "21-50";
    if (!SUPPLY_TIER_SET.has(comp.supply_tier)) comp.supply_tier = "TIER_1";
    if (!REGION_BLOCK_SET.has(comp.region_block)) comp.region_block = "KANTO";
  }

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

  const CHECK_STAGES = [
    {
      pillLabel: "1. IT環境",
      title: "まずは使っているIT環境を教えてください（6問）",
      desc: "会社名の入力は不要です。あなたの会社に関係ない項目を自動で「対策不要」にし、画面に合った手順に切り替えます。",
      type: "ENV"
    },
    {
      pillLabel: "2. ログイン",
      title: "ログイン・パスワードの設定状況（3問）",
      desc: "各質問の「OKの目安」を見ながら選んでください。分からないときは「わからない」で次に進めます。",
      clusterIds: ["CL-01", "CL-06", "CL-08"]
    },
    {
      pillLabel: "3. PC・ルータ",
      title: "パソコンやルータの守り方（4問）",
      desc: "業者に任せている機器で状況が不明な場合は「わからない」を選べば、後から確認メールを自動で作れます。",
      clusterIds: ["CL-03", "CL-04", "CL-05", "CL-07"]
    },
    {
      pillLabel: "4. 規程・台帳",
      title: "社内ルール・規程・一覧表の有無（5問）",
      desc: "まだ作っていない文書は「未作成」でOKです。次の画面で会社名を入れるだけで5文書を一括作成できます。",
      clusterIds: ["CL-09", "CL-10", "CL-11", "CL-12", "CL-13"]
    },
    {
      pillLabel: "5. 復旧・点検",
      title: "バックアップと年1回の点検（2問）",
      desc: "最後の2問です。押し終えると「診断結果カルテ」とおすすめの順番が表示されます。",
      clusterIds: ["CL-02", "CL-14"]
    }
  ];

  const CHOICE_LABELS = {
    TECH: {
      DONE: "✓ できている",
      PARTIAL: "△ 一部だけできている",
      NO: "− まだできていない",
      UNKNOWN: "？ わからない（後でIT担当・業者に確認）"
    },
    RULE: {
      DONE: "✓ 文書として整備済",
      PARTIAL: "△ あるが項目不足かも",
      NO: "− まだ作っていない",
      UNKNOWN: "？ わからない（後で社内に確認）"
    },
    DRILL: {
      DONE: "✓ 実施して記録がある",
      PARTIAL: "△ やったが記録がない",
      NO: "− まだ実施していない",
      UNKNOWN: "？ わからない（後で社内に確認）"
    }
  };

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
  }

  function isoDateStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function formatSlashDate(raw) {
    const s = String(raw || "").trim();
    if (!s) return "";
    let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) return `${m[1]}/${m[2]}/${m[3]}`;
    m = s.match(/^(\d{4})年(\d{1,2})月(\d{1,2})日$/);
    if (m) return `${m[1]}/${String(m[2]).padStart(2, "0")}/${String(m[3]).padStart(2, "0")}`;
    return s;
  }

  function calcOneMonthLaterSlash(raw) {
    const norm = formatSlashDate(raw);
    const m = norm.match(/^(\d{4})\/(\d{2})\/(\d{2})$/);
    if (!m) return "確認日から原則1か月以内";
    const dt = new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
    dt.setMonth(dt.getMonth() + 1);
    return `${dt.getFullYear()}/${String(dt.getMonth() + 1).padStart(2, "0")}/${String(dt.getDate()).padStart(2, "0")}`;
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
      diagnosticStarted: false,
      telemetryConsent: false,
      offlineMode: false,
      isSampleData: false,
      initialGapIds: [],
      checkSubstep: 0,
      gapFilter: "GAP_ONLY",
      activeDocId: "SCS-DOC-01",
      mobilePolicyMode: "preview",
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
        industry: "MACHINERY_METAL",
        industry_coarse: "MANUFACTURING",
        employee_band: "21-50",
        supply_tier: "TIER_1",
        region_block: "KANTO",
        last_inspection_date: todayStr(),
        last_drill_date: todayStr(),
        riss_reviewer_name: "",
        riss_expert_id: "",
        riss_affiliation: "社外",
        riss_involvement: "関与なし",
        riss_confirm_date: "",
        hash_report_author: "",
        hash_target_pdf_name: "",
        hash_target_sha256: "",
        hash_calc_date: ""
      },
      drillChecks: {
        scene1: true, scene2: true, scene3: true, scene4: true,
        insp1: true, insp2: true, insp3: true, insp4: true, insp5: true, insp6: true
      }
    };
  }

  let state = loadSessionState();
  let stateDirty = false;
  let rissCriteriaFilter = "ISSUES_OR_NA";
  let buyerTriageFilter = "ALL";
  let activeCollabDocTitle = "連携文書";

  function updateDirtyIndicator() {
    const dot = document.getElementById("hdr-dirty-dot");
    if (dot) dot.style.display = stateDirty && state.diagnosticStarted ? "inline-block" : "none";
  }

  function markDirty() {
    stateDirty = true;
    updateDirtyIndicator();
  }

  function clearDirty() {
    stateDirty = false;
    updateDirtyIndicator();
  }

  function loadSessionState() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const base = defaultState();
        const merged = Object.assign(base, parsed, {
          company: Object.assign(base.company, parsed.company || {}),
          env: Object.assign(base.env, parsed.env || {}),
          customAnswers: parsed.customAnswers || {},
          telemetryConsent: Boolean(parsed.telemetryConsent),
          offlineMode: Boolean(parsed.offlineMode),
          isSampleData: Boolean(parsed.isSampleData),
          initialGapIds: Array.isArray(parsed.initialGapIds)
            ? parsed.initialGapIds.filter((cid) => typeof cid === "string")
            : []
        });
        normalizeCompanyTelemetryAttrs(merged.company);
        if (!ALLOWED_PAGES.has(merged.page)) merged.page = "intro";
        return merged;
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
    const keepOffline = Boolean(state && state.offlineMode);
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch (_) {}
    state = defaultState();
    state.offlineMode = keepOffline;
    clearDirty();
    DATA.actionClusters.forEach((cl) => {
      syncClusterToCriteria(cl.clusterId, state.clusterAnswers[cl.clusterId]);
    });
    saveSessionState();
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
      else if (choice === "NO" || choice === "UNKNOWN") state.criterionDone[cid] = false;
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
    const isSample = Boolean(targetState.isSampleData) || String(c.org_name || "").trim() === "株式会社サンプル製作所";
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

    const rawHq = String(c.hq_location || "").trim();
    const cleanHq = !isSample && rawHq === "東京都大田区蒲田X-X-X" ? "本社・各事業所" : (rawHq || "本社・各事業所");
    const rawOrg = String(c.org_name || "").trim();
    const cleanOrg = rawOrg || "当社";
    const rawMaker = String(c.router_maker || "").trim();
    const rawModel = String(c.router_model || "").trim();
    const cleanRouterMaker = !isSample && rawMaker === "YAMAHA" && !rawModel
      ? ""
      : rawMaker;
    const cleanRouterModel = rawModel;
    const defaultRouterLabel = env.networkBoundary === "UTM_MANAGED" ? "業務用UTM（FW機能付）" : "業務用ルータ（FW機能付標準機）";
    const routerFullLabel = [cleanRouterMaker, cleanRouterModel].filter(Boolean).join(" ") || defaultRouterLabel;
    const cleanRouterMaintainer = String(c.router_maintainer || "").trim() || "社内管理担当（および保守契約先）";
    const rawVendor = String(c.it_vendor_name || "").trim();
    const cleanVendorName = !isSample && rawVendor === "地域ITサポート株式会社"
      ? cleanRouterMaintainer
      : (rawVendor || cleanRouterMaintainer);
    const rawVendorPhone = String(c.it_vendor_phone || "").trim();
    const cleanVendorPhone = !isSample && /XXXX/.test(rawVendorPhone)
      ? "（保守契約窓口一覧に記載）"
      : (rawVendorPhone || "（保守契約窓口一覧に記載）");
    const rawVendorContact = String(c.it_vendor_contact || "").trim();
    const cleanVendorContact = !isSample && /example\.jp/.test(rawVendorContact)
      ? "（保守契約窓口一覧に記載）"
      : (rawVendorContact || "（保守契約窓口一覧に記載）");
    const rawExecPhone = String(c.exec_phone || "").trim();
    const cleanDeptPhone = String(c.dept_phone || "").trim() || "（社内緊急連絡網に記載）";
    const cleanExecPhone = !isSample && /XXXX/.test(rawExecPhone)
      ? cleanDeptPhone
      : (rawExecPhone || cleanDeptPhone);
    const rawExecEmail = String(c.exec_email || "").trim();
    const cleanDeptEmail = String(c.dept_email || "").trim() || "（社内緊急連絡網に記載）";
    const cleanExecEmail = !isSample && /sample-mfg\.co\.jp/.test(rawExecEmail)
      ? cleanDeptEmail
      : (rawExecEmail || cleanDeptEmail);
    const rawPartner = String(c.partner_1_name || "").trim();
    const cleanPartner = !isSample && rawPartner === "主要取引先メーカー株式会社"
      ? "主要取引先各社"
      : (rawPartner || "主要取引先各社");
    const cleanPcMaker = String(c.pc_maker_1 || "").trim() || "業務用標準PC";
    const cleanPcCount = String(c.pc_count_1 || "").trim() || "全対象";
    const cleanBcpSys = String(c.bcp_business_system || "").trim() || "基幹業務・受発注管理システム";
    const cleanDept = String(c.security_dept_name || "").trim() || "情報セキュリティ担当部署";
    const cleanLead = String(c.security_lead_name || "").trim() || "情報セキュリティ実務担当者";
    const cleanRepTitle = String(c.representative_title || "").trim() || "代表取締役";
    const cleanRepName = String(c.representative_name || "").trim() || "代表者";
    const cleanExecTitle = String(c.security_executive_title || "").trim() || cleanRepTitle;
    const cleanExecName = String(c.security_executive_name || "").trim() || cleanRepName;
    const cloudLabel = cloudMap[env.cloudSuite] || "業務クラウドサービス";

    return Object.assign({}, c, {
      org_name: cleanOrg,
      hq_location: cleanHq,
      representative_title: cleanRepTitle,
      representative_name: cleanRepName,
      security_executive_title: cleanExecTitle,
      security_executive_name: cleanExecName,
      security_dept_name: cleanDept,
      security_lead_name: cleanLead,
      dept_phone: cleanDeptPhone,
      dept_email: cleanDeptEmail,
      exec_phone: cleanExecPhone,
      exec_email: cleanExecEmail,
      it_vendor_name: cleanVendorName,
      it_vendor_phone: cleanVendorPhone,
      it_vendor_contact: cleanVendorContact,
      partner_1_name: cleanPartner,
      bcp_business_system: cleanBcpSys,
      router_maker: cleanRouterMaker,
      router_model: cleanRouterModel,
      router_full_label: routerFullLabel,
      router_maintainer: cleanRouterMaintainer,
      pc_maker_1: cleanPcMaker,
      pc_count_1: cleanPcCount,
      doc_version: "1.0",
      established_date: c.last_inspection_date || todayStr(),
      updated_date: c.last_inspection_date || todayStr(),
      declaration_date: todayStr(),
      fiscal_year: String(new Date().getFullYear()),
      primary_cloud_suite: cloudLabel,
      approved_storage_name:
        env.cloudSuite === "GOOGLE_WORKSPACE"
          ? "Google Workspace 共有ドライブ（アクセス権限制限フォルダ）"
          : env.cloudSuite === "OTHER_SAAS"
          ? "業務クラウドストレージ（アクセス権限制限フォルダ）"
          : "Microsoft 365 SharePoint / OneDrive（アクセス権限制限サイト）",
      policy_portal_location:
        env.cloudSuite === "GOOGLE_WORKSPACE"
          ? "Google Workspace 全社共有ドライブおよび事業所内掲示"
          : env.cloudSuite === "OTHER_SAAS"
          ? "社内ポータル・業務クラウドおよび事業所内掲示"
          : "Microsoft 365 SharePoint 全社ポータルおよび事業所内掲示",
      policy_notify_method: "全社メール・社内チャット通知および定例会議",
      scope_summary: `${cleanHq}の社内業務ネットワーク、全業務端末（${cleanPcCount}台）、および${cloudLabel}一式`,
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
          ? `境界UTM（${routerFullLabel}）不正通信遮断＋端末保護`
          : `境界FW（${routerFullLabel}）＋端末${avMap[env.endpointOs] || "標準保護"}リアルタイム・ネットワーク保護`,
      backup_targets: `重要な機密情報（図面・顧客・受発注・人事財務）および${cleanBcpSys}データ`,
      backup_frequency: "日次自動取得",
      backup_retention: "30日以上の世代保持",
      backup_location_high_conf: "業務ネットワークから分離された専用クラウドバックアップ領域および施錠保管の外付けSSD",
      bcp_system_1_name: `${cloudLabel} 及び ${cleanBcpSys}`,
      asset_owner_1: cleanLead,
      asset_dept_1: cleanDept,
      asset_contact_1: cleanDeptEmail,
      asset_owner_2: cleanLead,
      asset_contact_2: cleanDeptEmail,
      admin_count: "2",
      high_conf_cloud_list: `${cloudLabel}、${cleanBcpSys}`,
      count_total: String(totalStaff),
      sample_onboard_date: todayStr()
    });
  }

  function buildTemplateVars() {
    return buildTemplateVarsFor(state);
  }

  function interpolate(text, vars) {
    if (!text) return "";
    const normalized =
      vars && vars.router_full_label !== undefined
        ? text.replace(/\{\{router_maker\}\}\s+\{\{router_model\}\}/g, vars.router_full_label)
        : text;
    return normalized.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : `{{${k}}}`));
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
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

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
    const esc = (s) =>
      String(s)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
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
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function sanitizeSpreadsheetCell(val) {
    const s = String(val === undefined || val === null ? "" : val);
    if (/^[\s]*[=+\-@\t\r＝＋－＠]/.test(s)) {
      return "'" + s;
    }
    return s;
  }

  // =========================================================================
  // Native Microsoft Excel (.xlsx / SCS-410AP v1.0.1) Direct Generator
  // =========================================================================
  function xlsxInlineCell(colLetter, rowNum, text, styleIdx) {
    const val = sanitizeSpreadsheetCell(text);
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
    const repLabel = `${c.representative_title || "代表取締役"} ${c.representative_name || ""}`.trim();
    const confSlash = reviewerSig ? formatSlashDate(reviewerSig.date) : "";
    const todaySlash = formatSlashDate(isoDateStr());
    const isIsoConf = /^\d{4}\/\d{2}\/\d{2}$/.test(confSlash);
    const declSlash = reviewerSig
      ? (reviewerSig.declarationDate
          ? formatSlashDate(reviewerSig.declarationDate)
          : (isIsoConf && todaySlash < confSlash ? confSlash : todaySlash))
      : "";
    const headerPairs = [
      [1, "1.登録組織に関する情報", "", 2],
      [2, "登録組織の名称", `${vars.org_name}${c.corporate_number ? `（法人番号：${c.corporate_number}）` : ""}`, 4],
      [3, "登録組織の住所", vars.hq_location, 4],
      [4, "取得単位", "a. 法人全体", 4],
      [5, "適用範囲", vars.scope_summary, 4],
      [6, "2.★3確認責任者による確認", "", 2],
      [7, "第4章に基づく妥当性確認結果", reviewerSig ? "適用される★3要求事項・評価基準を全て満たしていると判断した（確認済）" : "（★3確認責任者による確認前）", sigStyle],
      [8, "★3確認責任者の氏名（署名または記名）", reviewerSig ? reviewerSig.name : "", sigStyle],
      [9, "セキュリティ専門家ID", reviewerSig ? reviewerSig.expertId : "", sigStyle],
      [10, "確認日", reviewerSig ? confSlash : "", sigStyle],
      [11, "3.自己適合宣言", "", 2],
      [12, "自己適合宣言文", "上記の取得単位及び適用範囲は、★3要求事項・評価基準に適合していることを宣言する。", 3],
      [13, "参照した要求事項・評価基準のバージョン", "SCS-400 Ver.1.1", 4],
      [14, "参照した自己評価等ガイドのバージョン", "SCS-410 v1.0.1", 4],
      [15, "宣言者の役職・氏名（署名または記名）", reviewerSig ? repLabel : `（★3確認責任者の確認完了後に代表者が確認・記名予定：${repLabel}）`, 4],
      [16, "宣言日", reviewerSig ? declSlash : "（確認責任者の確認完了後に記入）", 4]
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
    triggerBlobDownload(blob, `SCS-410AP_星3アセスメントシート_${state.company.org_name || "評価対象組織"}.xlsx`);
    notify("確認・保管用アセスメントシート（.xlsx / 2シート全回答入力済・確認責任者確認前）を保存しました。");
  };

  // =========================================================================
  // Official IPA SCS-610 (2026/12/24) 様式-1: ハッシュ値報告書（★3） Generator
  // =========================================================================
  function getHashReportDataFor(targetState, overrides) {
    const st = targetState || state;
    const c = st.company || {};
    const vars = buildTemplateVarsFor(st);
    const ov = overrides || {};
    const todaySlash = formatSlashDate(isoDateStr());
    const shaRaw = ov.sha256 !== undefined ? ov.sha256 : (c.hash_target_sha256 || "");
    const shaClean = String(shaRaw || "").replace(/\s+/g, "");
    const rawPdfName = ov.pdfFileName !== undefined ? ov.pdfFileName : (c.hash_target_pdf_name || "");
    const rawAuthor = ov.authorName !== undefined ? ov.authorName : (c.hash_report_author || c.security_lead_name || c.representative_name || "");
    const rawExpert = ov.expertName !== undefined ? ov.expertName : (c.riss_reviewer_name || "");
    const rawExpertId = ov.expertId !== undefined ? ov.expertId : (c.riss_expert_id || "");
    const rawAff = ov.affiliation !== undefined ? ov.affiliation : (c.riss_affiliation || "社外");
    const rawInv = ov.involvement !== undefined ? ov.involvement : (c.riss_involvement || "関与なし");
    const rawCalcDate = ov.calcDate !== undefined ? ov.calcDate : (c.hash_calc_date || todaySlash);
    const rawReportDate = ov.reportDate !== undefined ? ov.reportDate : todaySlash;
    const rawOrgName = ov.orgName !== undefined ? ov.orgName : (String(c.org_name || "").trim() || vars.org_name);
    const rawScope = ov.scopeSummary !== undefined ? ov.scopeSummary : vars.scope_summary;
    const rawTool = ov.toolName !== undefined ? ov.toolName : "Webブラウザ標準 Web Crypto API (SHA-256)";
    return {
      reportDate: formatSlashDate(rawReportDate),
      authorName: String(rawAuthor || ""),
      orgName: String(rawOrgName || ""),
      scopeUnit: "全社（a. 法人全体）",
      scopeSummary: String(rawScope || ""),
      expertName: String(rawExpert || ""),
      expertId: String(rawExpertId || ""),
      affiliation: rawAff === "社内" ? "社内" : "社外",
      involvement: rawInv === "関与あり" ? "関与あり" : "関与なし",
      pdfFileName: String(rawPdfName || ""),
      sha256: shaClean,
      sha256Length: String(shaClean.length),
      calcDate: formatSlashDate(rawCalcDate),
      toolName: String(rawTool || "")
    };
  }

  function buildOfficialHashReportXlsxBytes(targetState, overrides) {
    const d = getHashReportDataFor(targetState, overrides);
    const rowsXml = [
      `<row r="2" ht="24" customHeight="1">${xlsxInlineCell("B", 2, "様式-1", 1)}</row>`,
      `<row r="4" ht="28" customHeight="1">${xlsxInlineCell("B", 4, "SCS評価制度 ハッシュ値報告書（★3）", 1)}</row>`,
      `<row r="5" ht="20" customHeight="1">${xlsxInlineCell("B", 5, "（2026/12/24版）", 3)}</row>`,
      `<row r="8" ht="24" customHeight="1">${xlsxInlineCell("B", 8, "記入日", 2)}${xlsxInlineCell("C", 8, d.reportDate, 4)}</row>`,
      `<row r="9" ht="24" customHeight="1">${xlsxInlineCell("B", 9, "記入者名", 2)}${xlsxInlineCell("C", 9, d.authorName, 4)}</row>`,
      `<row r="12" ht="24" customHeight="1">${xlsxInlineCell("B", 12, "1. 登録希望組織の情報", 2)}${xlsxInlineCell("C", 12, "", 2)}${xlsxInlineCell("D", 12, "", 2)}${xlsxInlineCell("E", 12, "", 2)}</row>`,
      `<row r="13" ht="24" customHeight="1">${xlsxInlineCell("B", 13, "登録希望組織名", 2)}${xlsxInlineCell("C", 13, d.orgName, 4)}</row>`,
      `<row r="14" ht="24" customHeight="1">${xlsxInlineCell("B", 14, "取得単位", 2)}${xlsxInlineCell("C", 14, d.scopeUnit, 4)}</row>`,
      `<row r="15" ht="40" customHeight="1">${xlsxInlineCell("B", 15, "適用範囲", 2)}${xlsxInlineCell("C", 15, d.scopeSummary, 4)}</row>`,
      `<row r="17" ht="24" customHeight="1">${xlsxInlineCell("B", 17, "2. ★３確認責任者の情報", 2)}${xlsxInlineCell("C", 17, "", 2)}${xlsxInlineCell("D", 17, "", 2)}${xlsxInlineCell("E", 17, "", 2)}</row>`,
      `<row r="18" ht="24" customHeight="1">${xlsxInlineCell("B", 18, "★３確認責任者氏名", 2)}${xlsxInlineCell("C", 18, d.expertName, 4)}</row>`,
      `<row r="19" ht="24" customHeight="1">${xlsxInlineCell("B", 19, "SCSセキュリティ専門家ID", 2)}${xlsxInlineCell("C", 19, d.expertId, 4)}</row>`,
      `<row r="20" ht="24" customHeight="1">${xlsxInlineCell("B", 20, "社内／社外", 2)}${xlsxInlineCell("C", 20, d.affiliation, 4)}</row>`,
      `<row r="21" ht="24" customHeight="1">${xlsxInlineCell("B", 21, "構築・運用への関与", 2)}${xlsxInlineCell("C", 21, d.involvement, 4)}</row>`,
      `<row r="23" ht="24" customHeight="1">${xlsxInlineCell("B", 23, "3. ハッシュ値の情報", 2)}${xlsxInlineCell("C", 23, "", 2)}${xlsxInlineCell("D", 23, "", 2)}${xlsxInlineCell("E", 23, "", 2)}</row>`,
      `<row r="24" ht="26" customHeight="1">${xlsxInlineCell("B", 24, "対象のPDFファイル名", 2)}${xlsxInlineCell("C", 24, d.pdfFileName, 4)}</row>`,
      `<row r="25" ht="34" customHeight="1">${xlsxInlineCell("B", 25, "ハッシュ値（※）（SHA-256）", 2)}${xlsxInlineCell("C", 25, d.sha256, 4)}${xlsxInlineCell("D", 25, "文字数", 2)}${xlsxInlineCell("E", 25, d.sha256Length, 4)}</row>`,
      `<row r="26" ht="24" customHeight="1">${xlsxInlineCell("B", 26, "ハッシュ値算出日", 2)}${xlsxInlineCell("C", 26, d.calcDate, 4)}</row>`,
      `<row r="27" ht="24" customHeight="1">${xlsxInlineCell("B", 27, "算出に使用したツール（任意）", 2)}${xlsxInlineCell("C", 27, d.toolName, 4)}</row>`,
      `<row r="28" ht="20" customHeight="1">${xlsxInlineCell("B", 28, "※ハッシュ値は、対象PDFファイルに対して算出された値を、空白や改行を加えずに記入してください。", 3)}</row>`,
      `<row r="29" ht="20" customHeight="1">${xlsxInlineCell("B", 29, "※ハッシュ値が64文字であることを確認してください。", 3)}</row>`,
      `<row r="30" ht="20" customHeight="1">${xlsxInlineCell("B", 30, "※ハッシュ値の算出に使用したPDFファイルは、ハッシュ値計算日から登録有効期間の満了日まで、", 3)}</row>`,
      `<row r="31" ht="20" customHeight="1">${xlsxInlineCell("B", 31, "組織内で保管してください。", 3)}</row>`
    ];

    const sheetXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      `<cols>` +
      `<col min="1" max="1" width="4" customWidth="1"/>` +
      `<col min="2" max="2" width="30" customWidth="1"/>` +
      `<col min="3" max="3" width="66" customWidth="1"/>` +
      `<col min="4" max="4" width="10" customWidth="1"/>` +
      `<col min="5" max="5" width="8" customWidth="1"/>` +
      `</cols>` +
      `<sheetData>${rowsXml.join("")}</sheetData>` +
      `<mergeCells count="3">` +
      `<mergeCell ref="B12:E12"/><mergeCell ref="B17:E17"/><mergeCell ref="B23:E23"/>` +
      `</mergeCells>` +
      `</worksheet>`;

    const stylesXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      `<fonts count="3">` +
      `<font><sz val="10"/><name val="Yu Gothic"/></font>` +
      `<font><b/><sz val="10"/><name val="Yu Gothic"/></font>` +
      `<font><b/><sz val="14"/><name val="Yu Gothic"/></font>` +
      `</fonts>` +
      `<fills count="4">` +
      `<fill><patternFill patternType="none"/></fill>` +
      `<fill><patternFill patternType="gray125"/></fill>` +
      `<fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/></patternFill></fill>` +
      `<fill><patternFill patternType="solid"><fgColor rgb="FFF0FDFA"/></patternFill></fill>` +
      `</fills>` +
      `<borders count="2">` +
      `<border><left/><right/><top/><bottom/><diagonal/></border>` +
      `<border><left style="thin"><color rgb="FF94A3B8"/></left><right style="thin"><color rgb="FF94A3B8"/></right><top style="thin"><color rgb="FF94A3B8"/></top><bottom style="thin"><color rgb="FF94A3B8"/></bottom><diagonal/></border>` +
      `</borders>` +
      `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
      `<cellXfs count="5">` +
      `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
      `<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>` +
      `<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>` +
      `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyFont="1"/>` +
      `<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>` +
      `</cellXfs>` +
      `</styleSheet>`;

    const workbookXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
      `<sheets><sheet name="★3" sheetId="1" r:id="rId1"/></sheets>` +
      `</workbook>`;

    const wbRelsXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
      `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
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
      `</Types>`;

    return buildStoreZipBytes([
      { name: "[Content_Types].xml", content: contentTypesXml },
      { name: "_rels/.rels", content: rootRelsXml },
      { name: "xl/workbook.xml", content: workbookXml },
      { name: "xl/_rels/workbook.xml.rels", content: wbRelsXml },
      { name: "xl/styles.xml", content: stylesXml },
      { name: "xl/worksheets/sheet1.xml", content: sheetXml }
    ]);
  }

  window.downloadHashReportXlsx = function () {
    const d = getHashReportDataFor(state);
    if (!/^[0-9a-fA-F]{64}$/.test(d.sha256)) {
      notify("先に手順1で記名・宣言済PDFを選択し、64文字のSHA-256ハッシュ値を算出してください。");
      return;
    }
    const bytes = buildOfficialHashReportXlsxBytes(state);
    const blob = new Blob([bytes], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
    triggerBlobDownload(blob, `SCS-610_様式-1_ハッシュ値報告書_星3_${state.company.org_name || "申請組織"}.xlsx`);
    notify("IPA提出用「様式-1 ハッシュ値報告書（★3）.xlsx」を保存しました。内容を確認のうえPDF化してIPAへ提出してください。");
  };

  window.printHashReportPdf = function () {
    const d = getHashReportDataFor(state);
    const printEl = document.getElementById("print-only-container");
    if (!printEl) return;
    printEl.innerHTML = `
      <div>
        <div style="font-size:10pt;color:#475569;margin-bottom:4px;">様式-1（SCS-610 2026/12/24版準拠）</div>
        <h1 style="margin:0 0 10px;">SCS評価制度 ハッシュ値報告書（★3）</h1>
        <table style="margin-bottom:14px;">
          <tbody>
            <tr><th style="width:30%;">記入日</th><td>${xmlEscape(d.reportDate)}</td></tr>
            <tr><th>記入者名</th><td>${xmlEscape(d.authorName)}</td></tr>
          </tbody>
        </table>
        <h2>1. 登録希望組織の情報</h2>
        <table>
          <tbody>
            <tr><th style="width:30%;">登録希望組織名</th><td>${xmlEscape(d.orgName)}</td></tr>
            <tr><th>取得単位</th><td>${xmlEscape(d.scopeUnit)}</td></tr>
            <tr><th>適用範囲</th><td>${xmlEscape(d.scopeSummary)}</td></tr>
          </tbody>
        </table>
        <h2>2. ★３確認責任者の情報</h2>
        <table>
          <tbody>
            <tr><th style="width:30%;">★３確認責任者氏名</th><td>${xmlEscape(d.expertName || "（未記入）")}</td></tr>
            <tr><th>SCSセキュリティ専門家ID</th><td>${xmlEscape(d.expertId || "（未記入）")}</td></tr>
            <tr><th>社内／社外</th><td>${xmlEscape(d.affiliation)}</td></tr>
            <tr><th>構築・運用への関与</th><td>${xmlEscape(d.involvement)}</td></tr>
          </tbody>
        </table>
        <h2>3. ハッシュ値の情報</h2>
        <table>
          <tbody>
            <tr><th style="width:30%;">対象のPDFファイル名</th><td>${xmlEscape(d.pdfFileName || "（未記入）")}</td></tr>
            <tr><th>ハッシュ値（※）（SHA-256）</th><td style="font-family:monospace;font-size:9pt;word-break:break-all;">${xmlEscape(d.sha256 || "（未算出）")}（${xmlEscape(d.sha256Length)}文字）</td></tr>
            <tr><th>ハッシュ値算出日</th><td>${xmlEscape(d.calcDate)}</td></tr>
            <tr><th>算出に使用したツール（任意）</th><td>${xmlEscape(d.toolName)}</td></tr>
          </tbody>
        </table>
        <p style="font-size:8.5pt;color:#334155;line-height:1.65;margin-top:14px;">
          ※ハッシュ値は、対象PDFファイルに対して算出された値を、空白や改行を加えずに記入してください。<br/>
          ※ハッシュ値が64文字であることを確認してください。<br/>
          ※ハッシュ値の算出に使用したPDFファイルは、ハッシュ値計算日から登録有効期間の満了日まで、組織内で保管してください。
        </p>
      </div>`;
    notify("様式-1 ハッシュ値報告書（★3）のPDF保存・印刷画面を開きます。");
    setTimeout(() => window.print(), 120);
  };

  window.downloadFinalDeclaredXlsx = function () {
    const c = state.company || {};
    const rName = String(c.riss_reviewer_name || "").trim();
    const rId = String(c.riss_expert_id || "").trim();
    if (!rName || !rId) {
      notify("先に支援士からの記名済ファイル（.json）を読み込むか、下の確認責任者氏名・SCSセキュリティ専門家IDを入力してください。");
      return;
    }
    const rDate = String(c.riss_confirm_date || isoDateStr()).trim();
    const bytes = buildOfficialXlsxBytes(state, {
      name: rName,
      expertId: rId,
      date: rDate
    });
    const blob = new Blob([bytes], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
    triggerBlobDownload(blob, `SCS-410AP_最終自己適合宣言済_${c.org_name || "評価対象組織"}.xlsx`);
    notify("確認責任者記名・代表者自己適合宣言日入りの最終アセスメントシート（.xlsx）を保存しました。全2シートを1つのPDFにしてSHA-256を計算してください。");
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
  // SHA-256 Digest Helper (PDF Form-1 Hash & Handoff Package Integrity)
  // =========================================================================
  async function sha256HexOfBytes(bytes) {
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  // =========================================================================
  // Product 2 Handoff Gate & Local Save/Resume Engine (scs-handoff/v1)
  // =========================================================================
  function isInspectionWithin365Days(dateStr) {
    const s = String(dateStr || "").trim();
    const m = s.match(/^(\d{4})(?:年|[-/])(\d{1,2})(?:月|[-/])(\d{1,2})日?$/);
    if (!m) return false;
    const y = parseInt(m[1], 10);
    const mo = parseInt(m[2], 10);
    const d = parseInt(m[3], 10);
    const dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return false;
    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const ageDays = (todayMidnight.getTime() - dt.getTime()) / 86400000;
    return ageDays >= -1 && ageDays <= 365;
  }

  function evaluateHandoffPreflightFor(targetState) {
    const stats = computeStatsFor(targetState);
    const c = targetState.company || {};
    const orgName = String(c.org_name || "").trim();
    const orgOk = orgName.length > 0 && orgName !== "〇〇株式会社";
    const isSampleOrg = orgName === "株式会社サンプル製作所";
    const corpOk = isValidCorporateNumber(c.corporate_number);
    const emailOk = isCorporateDomainEmail(c.dept_email);
    const inspOk = isInspectionWithin365Days(c.last_inspection_date);
    const repVal = String(c.representative_name || "").trim();
    const hqVal = String(c.hq_location || "").trim();
    const repHqOk = repVal.length > 0 && hqVal.length > 0;

    const checks = [
      {
        ok: stats.remainingGaps === 0,
        label:
          stats.remainingGaps === 0
            ? `全★3基準クリア（${stats.totalCleared}/${stats.totalApplicable}・免除${stats.totalNa}）`
            : `未完了の★3基準あり（残 ${stats.remainingGaps}）`,
        fixType: "nav",
        fixTarget: "gaps",
        fixLabel: "修正 →"
      },
      {
        ok: orgOk,
        label: !orgOk
          ? "会社名（未入力）"
          : isSampleOrg
          ? `会社名：${orgName}（記入例）`
          : `会社名：${orgName}`,
        fixType: "focus",
        fixTarget: "exp-org_name",
        fixLabel: "入力 →"
      },
      {
        ok: corpOk,
        label: corpOk
          ? `法人番号：${String(c.corporate_number || "").replace(/[-\s]/g, "")}`
          : "法人番号（13桁チェックデジット）",
        fixType: "focus",
        fixTarget: "exp-corporate_number",
        fixLabel: "入力 →"
      },
      {
        ok: repHqOk,
        label: repHqOk
          ? `代表者・所在地：${repVal} ／ ${hqVal}`
          : "代表者氏名・本社所在地（自己適合宣言・公式Excel必須）",
        fixType: "focus",
        fixTarget: repVal.length === 0 ? "exp-representative_name" : "exp-hq_location",
        fixLabel: "入力 →"
      },
      {
        ok: emailOk,
        label: emailOk
          ? `独自ドメインメール：${String(c.dept_email || "").trim()}`
          : "法人独自ドメインメール（フリー不可）",
        fixType: "focus",
        fixTarget: "exp-dept_email",
        fixLabel: "入力 →"
      },
      {
        ok: inspOk,
        label: inspOk
          ? `直近点検日：${String(c.last_inspection_date || "").trim()}`
          : "直近365日以内の点検実施日",
        fixType: "scroll",
        fixTarget: "export-card-1",
        fixLabel: "記録へ ↑"
      }
    ];

    return {
      allPassed: checks.every((x) => x.ok),
      checks,
      stats,
      orgOk,
      corpOk,
      repHqOk,
      emailOk,
      inspOk
    };
  }

  function renderHandoffPreflight(stats) {
    const listEl = document.getElementById("handoff-preflight-list");
    const btnEl = document.getElementById("btn-export-cert-handoff");
    if (!listEl) return;
    const pf = evaluateHandoffPreflightFor(state);
    listEl.innerHTML = pf.checks
      .map((item) => {
        let fixHtml = "";
        if (!item.ok) {
          if (item.fixType === "nav") {
            fixHtml = `<button type="button" class="btn btn-sm preflight-fix-btn" data-nav-page="${xmlEscape(item.fixTarget)}">${xmlEscape(item.fixLabel)}</button>`;
          } else if (item.fixType === "focus") {
            fixHtml = `<button type="button" class="btn btn-sm preflight-fix-btn" data-action="focus-cfield" data-target-id="${xmlEscape(item.fixTarget)}">${xmlEscape(item.fixLabel)}</button>`;
          } else {
            fixHtml = `<button type="button" class="btn btn-sm preflight-fix-btn" data-action="scroll-export-sec" data-target="${xmlEscape(item.fixTarget)}">${xmlEscape(item.fixLabel)}</button>`;
          }
        }
        return `
      <div class="preflight-item ${item.ok ? "ok" : "ng"}">
        <div class="preflight-item-main">
          <span aria-hidden="true">${item.ok ? "✓" : "△"}</span>
          <span>${xmlEscape(item.label)}</span>
        </div>
        ${fixHtml}
      </div>`;
      })
      .join("");
    if (btnEl) {
      btnEl.disabled = !pf.allPassed;
    }
  }

  function computeGapListsFor(targetState) {
    const remainingGapIds = [];
    const naCriteriaIds = [];
    DATA.star3.rules.forEach((r) => {
      const na = getCriterionNaInfoFor(targetState, r.criterionId);
      if (na.isNa) {
        naCriteriaIds.push(r.criterionId);
      } else if (!targetState.criterionDone[r.criterionId]) {
        remainingGapIds.push(r.criterionId);
      }
    });
    return { remainingGapIds, naCriteriaIds };
  }

  function captureInitialGapsIfEmpty(targetState) {
    if (!targetState) return;
    if (!Array.isArray(targetState.initialGapIds) || targetState.initialGapIds.length === 0) {
      const { remainingGapIds } = computeGapListsFor(targetState);
      targetState.initialGapIds = remainingGapIds;
    }
  }

  function clonePayloadForHandoff(targetState) {
    normalizeCompanyTelemetryAttrs(targetState.company);
    return {
      env: JSON.parse(JSON.stringify(targetState.env || {})),
      clusterAnswers: JSON.parse(JSON.stringify(targetState.clusterAnswers || {})),
      criterionDone: JSON.parse(JSON.stringify(targetState.criterionDone || {})),
      customAnswers: JSON.parse(JSON.stringify(targetState.customAnswers || {})),
      company: JSON.parse(JSON.stringify(targetState.company || {})),
      drillChecks: JSON.parse(JSON.stringify(targetState.drillChecks || {})),
      initialGapIds: Array.isArray(targetState.initialGapIds)
        ? targetState.initialGapIds.filter((cid) => Object.prototype.hasOwnProperty.call(rulesById, cid))
        : []
    };
  }

  async function buildHandoffPackageFor(targetState, packageType) {
    const isCert = packageType === "CERTIFICATION_HANDOFF";
    if (packageType !== "CERTIFICATION_HANDOFF" && packageType !== "LOCAL_DRAFT") {
      throw new Error("不正なパッケージ種別です。");
    }
    const pf = evaluateHandoffPreflightFor(targetState);
    if (isCert && !pf.allPassed) {
      throw new Error("引き継ぎパッケージのプレフライト検証（全5項目）を完了してください。");
    }
    const payload = clonePayloadForHandoff(targetState);
    const payloadBytes = new TextEncoder().encode(JSON.stringify(payload));
    const payloadSha256 = await sha256HexOfBytes(payloadBytes);

    return {
      schemaVersion: "scs-handoff/v1",
      packageType,
      readyForCertification: isCert && pf.allPassed,
      exportedAt: new Date().toISOString(),
      ruleDictionaryVersion: "SCS-400_v1.1_SCS-410_v1.0.1",
      preflight: {
        applicableCriteria: pf.stats.totalApplicable,
        clearedCriteria: pf.stats.totalCleared,
        naCriteria: pf.stats.totalNa,
        remainingGaps: pf.stats.remainingGaps,
        corporateNumberMod9Valid: pf.corpOk,
        corporateDomainEmailValid: pf.emailOk,
        inspectionWithin365Days: pf.inspOk
      },
      payload,
      payloadSha256
    };
  }

  function isPlainObject(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
  }

  function truncateString(v, maxLen) {
    return String(v === undefined || v === null ? "" : v).slice(0, maxLen);
  }

  async function parseAndValidateHandoffJson(rawText) {
    if (typeof rawText !== "string") {
      throw new Error("ファイル形式が不正です。");
    }
    const rawBytes = new TextEncoder().encode(rawText);
    if (rawBytes.length > HANDOFF_MAX_BYTES) {
      throw new Error("ファイルサイズが上限（512KB）を超えています。");
    }

    let doc;
    try {
      doc = JSON.parse(rawText, (key, value) => {
        if (key === "__proto__" || key === "constructor" || key === "prototype") {
          throw new Error("不正なプロパティ名を含むため読み込みを拒否しました。");
        }
        return value;
      });
    } catch (err) {
      if (err && /不正なプロパティ名/.test(err.message)) throw err;
      throw new Error("JSONの形式が不正なため読み込めませんでした。");
    }

    if (!isPlainObject(doc)) {
      throw new Error("JSONのルート構造が不正です。");
    }
    if (doc.schemaVersion !== "scs-handoff/v1") {
      throw new Error("非対応のスキーマバージョンです（scs-handoff/v1 のみ対応）。");
    }
    if (doc.packageType !== "CERTIFICATION_HANDOFF" && doc.packageType !== "LOCAL_DRAFT") {
      throw new Error("パッケージ種別（packageType）が不正です。");
    }
    if (doc.readyForCertification === true && doc.packageType !== "CERTIFICATION_HANDOFF") {
      throw new Error("パッケージ整合性フラグが不正です。");
    }
    if (!isPlainObject(doc.payload)) {
      throw new Error("payload が欠損または不正です。");
    }
    if (typeof doc.payloadSha256 !== "string" || !/^[0-9a-f]{64}$/.test(doc.payloadSha256)) {
      throw new Error("整合性ダイジェスト（payloadSha256）が不正です。");
    }

    const recomputed = await sha256HexOfBytes(new TextEncoder().encode(JSON.stringify(doc.payload)));
    if (recomputed !== doc.payloadSha256) {
      throw new Error("ファイルが破損または改ざんされています（SHA-256不一致）。");
    }

    const fresh = defaultState();
    fresh.offlineMode = Boolean(state && state.offlineMode);
    fresh.telemetryConsent = Boolean(state && state.telemetryConsent);
    const p = doc.payload;

    // Whitelist-only merge for env
    if (isPlainObject(p.env)) {
      DATA.envQuestions.forEach((q) => {
        if (q.isMulti) {
          if (isPlainObject(p.env.scopeFlags)) {
            q.options.forEach((opt) => {
              if (Object.prototype.hasOwnProperty.call(p.env.scopeFlags, opt.value)) {
                fresh.env.scopeFlags[opt.value] = Boolean(p.env.scopeFlags[opt.value]);
              }
            });
          }
          return;
        }
        if (Object.prototype.hasOwnProperty.call(p.env, q.id)) {
          const allowedVals = new Set(q.options.map((o) => o.value));
          const candidate = truncateString(p.env[q.id], 64);
          if (allowedVals.has(candidate)) {
            fresh.env[q.id] = candidate;
          }
        }
      });
    }

    // Whitelist-only merge for clusterAnswers
    const allowedClusters = new Set(DATA.actionClusters.map((c) => c.clusterId));
    const allowedChoices = new Set(["DONE", "PARTIAL", "NO", "UNKNOWN"]);
    if (isPlainObject(p.clusterAnswers)) {
      Object.keys(p.clusterAnswers).forEach((cid) => {
        if (allowedClusters.has(cid)) {
          const val = truncateString(p.clusterAnswers[cid], 16);
          if (allowedChoices.has(val)) fresh.clusterAnswers[cid] = val;
        }
      });
    }

    // Whitelist-only merge for criterionDone
    fresh.criterionDone = {};
    if (isPlainObject(p.criterionDone)) {
      Object.keys(p.criterionDone).forEach((cid) => {
        if (Object.prototype.hasOwnProperty.call(rulesById, cid)) {
          fresh.criterionDone[cid] = Boolean(p.criterionDone[cid]);
        }
      });
    }

    // Whitelist-only merge for customAnswers
    fresh.customAnswers = {};
    if (isPlainObject(p.customAnswers)) {
      Object.keys(p.customAnswers).forEach((cid) => {
        if (Object.prototype.hasOwnProperty.call(rulesById, cid)) {
          fresh.customAnswers[cid] = truncateString(p.customAnswers[cid], 2000);
        }
      });
    }

    // Whitelist-only merge for company
    if (isPlainObject(p.company)) {
      Object.keys(fresh.company).forEach((k) => {
        if (Object.prototype.hasOwnProperty.call(p.company, k)) {
          fresh.company[k] = truncateString(p.company[k], 2000);
        }
      });
    }
    normalizeCompanyTelemetryAttrs(fresh.company);

    // Whitelist-only merge for drillChecks
    if (isPlainObject(p.drillChecks)) {
      Object.keys(fresh.drillChecks).forEach((k) => {
        if (Object.prototype.hasOwnProperty.call(p.drillChecks, k)) {
          fresh.drillChecks[k] = Boolean(p.drillChecks[k]);
        }
      });
    }

    // Whitelist-only merge for initialGapIds
    if (Array.isArray(p.initialGapIds)) {
      fresh.initialGapIds = p.initialGapIds
        .map((x) => truncateString(x, 24))
        .filter((cid) => Object.prototype.hasOwnProperty.call(rulesById, cid));
    }
    captureInitialGapsIfEmpty(fresh);

    fresh.isSampleData = false;
    fresh.diagnosticStarted = true;
    return { mergedState: fresh, doc };
  }

  window.exportCertificationHandoff = async function () {
    try {
      const pkg = await buildHandoffPackageFor(state, "CERTIFICATION_HANDOFF");
      const jsonText = JSON.stringify(pkg, null, 2);
      const blob = new Blob([jsonText], { type: "application/json;charset=utf-8" });
      triggerBlobDownload(blob, `SCS_支援士確認引き継ぎ_${state.company.org_name}_${isoDateStr()}.scs-handoff.json`);
      clearDirty();
      notify("共有ファイル（完成版 .scs-handoff.json）を保存しました。登録セキスペ・取引先への送付、または後日の再開に使えます。");
      sendTelemetryIfConsented("COMPANY_EXPORT", state, false).catch(() => {});
    } catch (err) {
      notify(err && err.message ? err.message : "共有ファイルの出力に失敗しました。");
    }
  };

  window.exportLocalDraft = async function () {
    try {
      const pkg = await buildHandoffPackageFor(state, "LOCAL_DRAFT");
      const jsonText = JSON.stringify(pkg, null, 2);
      const blob = new Blob([jsonText], { type: "application/json;charset=utf-8" });
      triggerBlobDownload(blob, `SCS_作業途中データ_${state.company.org_name}_${isoDateStr()}.scs-draft.json`);
      clearDirty();
      notify("共有ファイル（途中経過版 .scs-draft.json）を保存しました。取引先への報告や後日の作業再開に使えます。");
    } catch (err) {
      notify(err && err.message ? err.message : "共有ファイルの保存に失敗しました。");
    }
  };

  window.exportSmartPackage = async function () {
    const pf = evaluateHandoffPreflightFor(state);
    if (pf.allPassed) {
      await window.exportCertificationHandoff();
    } else {
      await window.exportLocalDraft();
    }
  };

  // =========================================================================
  // Zero-Login 30-Second Tool Feedback & Review Modal (Zero Network Egress)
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

  window.submitToolFeedback = function () {
    const role = document.getElementById("fb-role").value;
    const comment = (document.getElementById("fb-comment").value || "").trim();
    if (!comment) {
      notify("ご感想や改善要望を1行でもご記入ください。");
      return;
    }

    const st = document.getElementById("fb-status-msg");
    const ghTitle = encodeURIComponent(`[ユーザーレビュー ★${feedbackRating}/5] ${role}`);
    const ghBody = encodeURIComponent(
      `**評価**: ${"★".repeat(feedbackRating)} (${feedbackRating}/5)\n**立場**: ${role}\n**画面**: ${state.page}\n\n**コメント**:\n${comment}\n`
    );
    const ghUrl = `https://github.com/yazawaking/scs-commons/issues/new?title=${ghTitle}&body=${ghBody}`;
    const ghLink = document.getElementById("fb-github-link");
    if (ghLink) ghLink.href = ghUrl;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(`【SCS評価ドットコム 感想 ★${feedbackRating}/5 (${role})】\n${comment}`)
        .catch(() => {});
    }
    st.style.display = "block";
    st.innerHTML = `
      <div class="info-note" style="margin:0;">
        <strong>外部通信を行わないため、入力内容をクリップボードにコピー＆GitHub投稿リンクへ反映しました。</strong><br/>
        下のボタンから別タブで開発リポジトリを開き、そのまま送信いただけます：<br/>
        <a id="fb-prepared-link" href="${xmlEscape(ghUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm" style="margin-top:0.45rem;text-decoration:none;">
          入力済みの内容でGitHubフィードバックを開く →
        </a>
      </div>`;
    const prepared = document.getElementById("fb-prepared-link");
    if (prepared && typeof prepared.focus === "function") prepared.focus();
    notify("フィードバック投稿リンクを準備しました。");
  };

  // =========================================================================
  // Core Navigation & Page Renderers (Steps 1..5 Only)
  // =========================================================================
  window.setMobilePolicyMode = function (mode) {
    state.mobilePolicyMode = mode === "form" ? "form" : "preview";
    saveSessionState();
    const wrap = document.getElementById("policy-grid-wrap");
    if (wrap) {
      wrap.classList.toggle("mobile-mode-preview", state.mobilePolicyMode === "preview");
      wrap.classList.toggle("mobile-mode-form", state.mobilePolicyMode === "form");
    }
    const bPrev = document.getElementById("m-btn-mode-preview");
    const bForm = document.getElementById("m-btn-mode-form");
    if (bPrev && bForm) {
      bPrev.classList.toggle("active", state.mobilePolicyMode === "preview");
      bForm.classList.toggle("active", state.mobilePolicyMode === "form");
    }
  };

  window.navigatePage = function (pageId) {
    const nextPage = ALLOWED_PAGES.has(pageId) ? pageId : "intro";
    if (nextPage !== "riss") rissOpenedFromBuyer = false;
    state.page = nextPage;
    saveSessionState();
    renderAll();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  window.startCheckAt = function (idx) {
    const n = parseInt(idx, 10);
    state.diagnosticStarted = true;
    state.isSampleData = false;
    if (!state.offlineMode) state.telemetryConsent = true;
    state.checkSubstep = Number.isNaN(n) || n < 0 || n >= CHECK_STAGES.length ? 0 : n;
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
      state.diagnosticStarted = true;
      captureInitialGapsIfEmpty(state);
      saveSessionState();
      window.navigatePage("gaps");
      notify("簡易チェックの回答をもとに、対応が必要な項目と次の一手を整理しました。");
      sendTelemetryIfConsented("COMPANY_DIAG", state, false).catch(() => {});
      return;
    }
    state.checkSubstep = next;
    saveSessionState();
    renderCheckPage();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  window.loadSampleCompany = function () {
    const keepOffline = Boolean(state && state.offlineMode);
    const keepConsent = Boolean(state && state.telemetryConsent);
    const sample = defaultState();
    sample.offlineMode = keepOffline;
    sample.telemetryConsent = keepConsent;
    sample.isSampleData = true;
    sample.diagnosticStarted = true;
    sample.page = "gaps";
    state = sample;
    clearDirty();
    DATA.actionClusters.forEach((cl) => {
      syncClusterToCriteria(cl.clusterId, state.clusterAnswers[cl.clusterId]);
    });
    captureInitialGapsIfEmpty(state);
    saveSessionState();
    renderAll();
    window.scrollTo({ top: 0, behavior: "smooth" });
    notify("記入例（従業員30名・Microsoft 365＋Windows 11利用の製造業）を読み込みました（統計送信対象外）。");
  };

  function computeNextBestActionFor(targetState) {
    const st = targetState || state;
    const stats = computeStatsFor(st);
    const pf = evaluateHandoffPreflightFor(st);

    if (stats.gapPolicy > 0) {
      return {
        stageKey: "ADOPT_POLICIES",
        badge: "おすすめの次の1手",
        title: `まずは規程5文書を作成（一括 -${stats.gapPolicy} 項目）`,
        btnLabel: "STEP 3：規程メーカーへ →",
        btnType: "nav",
        btnTarget: "policies",
        shortHint: `次：規程作成 (-${stats.gapPolicy})`
      };
    }

    if (stats.gapTech > 0) {
      const rank = { CRITICAL: 0, HIGH: 1, MEDIUM: 2 };
      const topTech = DATA.actionClusters
        .filter((cl) => cl.howType === "TECH")
        .sort((a, b) => rank[a.priority] - rank[b.priority] || a.qNo - b.qNo)
        .find((cl) => {
          const activeIds = cl.criteriaIds.filter((cid) => !getCriterionNaInfoFor(st, cid).isNa);
          return activeIds.some((cid) => !st.criterionDone[cid]);
        });
      const techTitle = topTech ? topTech.title : "機器・クラウド設定";
      const clusterId = topTech ? topTech.clusterId : "";
      return {
        stageKey: "RESOLVE_TECH",
        badge: "おすすめの次の1手",
        title: `「${techTitle}」（残り ${stats.gapTech} 項目）`,
        btnLabel: "対策手順をひらく ↓",
        btnType: "open-cluster",
        btnTarget: clusterId,
        shortHint: `次：設定確認 (残${stats.gapTech})`
      };
    }

    if (stats.gapDrill > 0 || !pf.inspOk) {
      return {
        stageKey: "RECORD_DRILL",
        badge: "おすすめの次の1手",
        title: `15分の年次点検記録を確定（残り ${stats.gapDrill} 項目）`,
        btnLabel: "STEP 4：点検記録へ →",
        btnType: "nav",
        btnTarget: "export",
        shortHint: "次：15分点検を記録"
      };
    }

    if (!pf.allPassed) {
      return {
        stageKey: "COMPLETE_PREFLIGHT",
        badge: "おすすめの次の1手",
        title: "会社名・法人番号・窓口メールを確認して出力準備",
        btnLabel: "STEP 4：出力画面へ →",
        btnType: "nav",
        btnTarget: "export",
        shortHint: "次：法人情報を確認"
      };
    }

    return {
      stageKey: "READY_FOR_HANDOFF",
      badge: "準備完了",
      title: "★3全基準クリア。公式Excelと共有データを出力できます",
      btnLabel: "STEP 4：出力画面へ →",
      btnType: "nav",
      btnTarget: "export",
      shortHint: "完了：出力可能"
    };
  }

  function renderNavAndStats(stats) {
    const topBadgeGaps = document.getElementById("top-badge-gaps");
    if (!state.diagnosticStarted) {
      document.getElementById("nav-pct").textContent = "未診断";
      document.getElementById("hdr-mobile-pct").textContent = "未診断";
      document.getElementById("nav-bar-fill").style.width = "0%";
      document.getElementById("nav-frac-text").textContent = "STEP 1の20問で自動計算";
      document.getElementById("nav-badge-gaps").textContent = "診断後";
      document.getElementById("nav-badge-policies").textContent = "5文書";
      if (topBadgeGaps) topBadgeGaps.textContent = "未診断";
    } else {
      const gapBadgeText = stats.remainingGaps === 0 ? "完了" : `残${stats.remainingGaps}`;
      document.getElementById("nav-pct").textContent = `${stats.pct}%`;
      document.getElementById("hdr-mobile-pct").textContent = `達成 ${stats.pct}%`;
      document.getElementById("nav-bar-fill").style.width = `${stats.pct}%`;
      document.getElementById("nav-frac-text").textContent =
        `${stats.totalCleared} / ${stats.totalApplicable} 完了（免除 ${stats.totalNa}）`;
      document.getElementById("nav-badge-gaps").textContent = gapBadgeText;
      document.getElementById("nav-badge-policies").textContent =
        stats.gapPolicy === 0 ? "作成済" : "5文書";
      if (topBadgeGaps) topBadgeGaps.textContent = gapBadgeText;
    }

    const nbaHintEl = document.getElementById("side-nba-hint");
    if (nbaHintEl) {
      nbaHintEl.textContent = state.diagnosticStarted
        ? computeNextBestActionFor(state).shortHint
        : "STEP 1から開始";
    }

    const pf = evaluateHandoffPreflightFor(state);
    const doneSteps = {
      intro: false,
      check: Boolean(state.diagnosticStarted),
      gaps: Boolean(state.diagnosticStarted && stats.remainingGaps === 0),
      policies: Boolean(state.diagnosticStarted && stats.gapPolicy === 0),
      export: Boolean(pf.allPassed),
      apply: false
    };
    document.querySelectorAll(".step-menu-btn[data-step-key], .pnav-step-btn[data-step-key]").forEach((btn) => {
      const k = btn.dataset.stepKey;
      btn.classList.toggle("is-done", Boolean(doneSteps[k]));
    });

    const isCompanyPage = state.page !== "riss" && state.page !== "buyer";
    document.querySelectorAll("[data-nav-page]").forEach((btn) => {
      if (btn.classList.contains("mode-tab-btn") || btn.classList.contains("pnav-pro-btn")) return;
      btn.classList.toggle("active", btn.dataset.navPage === state.page);
    });
    const mComp = document.getElementById("mode-btn-company");
    const mRiss = document.getElementById("mode-btn-riss");
    const mBuyer = document.getElementById("mode-btn-buyer");
    if (mComp) {
      mComp.classList.toggle("active", isCompanyPage);
      mComp.classList.toggle("is-company-subtle", isCompanyPage);
      mComp.classList.toggle("is-return", !isCompanyPage);
    }
    if (mRiss) mRiss.classList.toggle("active", state.page === "riss");
    if (mBuyer) mBuyer.classList.toggle("active", state.page === "buyer");

    const spComp = document.getElementById("side-panel-company");
    const spRiss = document.getElementById("side-panel-riss");
    const spBuyer = document.getElementById("side-panel-buyer");
    if (spComp) spComp.classList.toggle("active", isCompanyPage);
    if (spRiss) spRiss.classList.toggle("active", state.page === "riss");
    if (spBuyer) spBuyer.classList.toggle("active", state.page === "buyer");

    const mobileNav = document.getElementById("mobile-bottom-nav");
    if (mobileNav) mobileNav.classList.toggle("is-hidden-mode", !isCompanyPage);
    const layoutWrap = document.getElementById("main-layout-wrap");
    if (layoutWrap) {
      layoutWrap.classList.toggle("is-non-company-mode", !isCompanyPage);
      layoutWrap.classList.toggle("is-intro-landing", state.page === "intro");
    }
    const quickSaveBtn = document.getElementById("btn-quick-save-draft");
    if (quickSaveBtn) {
      quickSaveBtn.style.display = state.page === "intro" && !state.diagnosticStarted ? "none" : "";
    }

    const rissStatusEl = document.getElementById("side-riss-status");
    if (rissStatusEl) {
      const rTarget = getActiveRissState();
      const rLinter = evaluateRissPreAuditLinter(rTarget);
      rissStatusEl.innerHTML =
        `<strong>🛡️ 登録セキスペ確認モード</strong>` +
        `${xmlEscape((rTarget.company && rTarget.company.org_name) || "未入力")}<br/>` +
        `達成 <strong>${rLinter.stats.pct}%</strong> ／ 要確認 <strong>${rLinter.items.length}件</strong>`;
    }

    const buyerStatusEl = document.getElementById("side-buyer-status");
    if (buyerStatusEl) {
      if (buyerCohortItems.length === 0) {
        buyerStatusEl.innerHTML = `<strong>📊 発注元・調達モード</strong>案内 → 一括集計 → 支援士案内`;
      } else {
        const bAvg = Math.round(buyerCohortItems.reduce((a, x) => a + x.stats.pct, 0) / buyerCohortItems.length);
        const bReady = buyerCohortItems.filter((x) => x.stats.remainingGaps === 0).length;
        buyerStatusEl.innerHTML =
          `<strong>📊 ${buyerCohortItems.length}社 集計中</strong>` +
          `平均 <strong>${bAvg}%</strong> ／ 完了 <strong>${bReady}社</strong>`;
      }
    }

    document.querySelectorAll(".page-section").forEach((sec) => {
      sec.classList.toggle("active", sec.id === `page-${state.page}`);
    });
    updateDirtyIndicator();
    renderConsentStrip();
  }

  function updateChkLiveNaPreview() {
    const naBox = document.getElementById("chk-live-na-preview");
    if (!naBox) return;
    if ((state.checkSubstep || 0) !== 0) {
      naBox.style.display = "none";
      return;
    }
    const naIds = [];
    DATA.star3.rules.forEach((r) => {
      if (getCriterionNaInfoFor(state, r.criterionId).isNa) naIds.push(r.criterionId);
    });
    const applicable = DATA.star3.rules.length - naIds.length;
    const reasons = [];
    if (state.env && state.env.serverInfra === "NO_ONPREM_SERVER") reasons.push("社内サーバなし");
    if (state.env && state.env.hasInHouseDev === "NO") reasons.push("自社開発なし");
    const flags = (state.env && state.env.scopeFlags) || {};
    if (!flags.sharesConfidentialWithPartners) reasons.push("取引先への機密共有なし");
    if (!flags.storesHighConfidentialInCloud) reasons.push("クラウドに重要機密なし");
    if (!flags.hasBcpCriticalSystem) reasons.push("重要継続システムなし");
    const reasonText = reasons.length > 0 ? `（理由：${reasons.join("・")}）` : "";
    naBox.style.display = "block";
    naBox.innerHTML =
      `🎉 今の選択により、全81項目中 <strong>${naIds.length} 項目が「対策不要（対象外）」</strong>になりました${xmlEscape(reasonText)}。残りの <strong>${applicable} 項目</strong>を確認すればOKです。`;
  }

  function renderCheckPage() {
    const idx = Math.max(0, Math.min(CHECK_STAGES.length - 1, state.checkSubstep || 0));
    state.checkSubstep = idx;
    const stage = CHECK_STAGES[idx];

    document.getElementById("chk-step-indicator").textContent =
      `STEP 1 / 5 ・ パート ${idx + 1} / ${CHECK_STAGES.length}`;
    document.getElementById("chk-stage-title").textContent = stage.title;
    document.getElementById("chk-stage-desc").textContent = stage.desc;

    const progLabel = document.getElementById("chk-progress-label");
    const progEta = document.getElementById("chk-progress-eta");
    const progFill = document.getElementById("chk-progress-fill");
    const pctDone = Math.round(((idx + 1) / CHECK_STAGES.length) * 100);
    const remainMins = [5, 4, 3, 2, 1][idx] || 1;
    if (progLabel) progLabel.textContent = `${idx + 1} / ${CHECK_STAGES.length}（${pctDone}%）`;
    if (progEta) progEta.textContent = idx === CHECK_STAGES.length - 1 ? "あと約1分で完了" : `残り約${remainMins}分`;
    if (progFill) progFill.style.width = `${pctDone}%`;

    const profileCard = document.getElementById("chk-stage1-profile");
    if (profileCard) profileCard.style.display = idx === 0 ? "block" : "none";
    document.querySelectorAll("#chk-stage1-profile [data-cfield]").forEach((sel) => {
      const k = sel.dataset.cfield;
      if (document.activeElement !== sel) sel.value = state.company[k] || "";
    });
    updateChkLiveNaPreview();

    const pills = document.getElementById("chk-substep-pills");
    pills.innerHTML = CHECK_STAGES.map(
      (st, i) => `
      <button type="button" class="substep-pill ${i === idx ? "active" : ""}" data-jump-sub="${i}">
        ${xmlEscape(st.pillLabel)}
      </button>`
    ).join("");
    pills.querySelectorAll("[data-jump-sub]").forEach((b) => {
      b.addEventListener("click", () => {
        state.checkSubstep = parseInt(b.dataset.jumpSub, 10);
        saveSessionState();
        renderCheckPage();
      });
    });

    document.getElementById("btn-chk-prev").textContent = idx === 0 ? "← 全体の案内へ戻る" : "← 前の質問へ";
    document.getElementById("btn-chk-next").textContent =
      idx === CHECK_STAGES.length - 1 ? "診断結果カルテを見る →" : "次の質問へ進む →";

    const container = document.getElementById("chk-questions-container");

    if (stage.type === "ENV") {
      container.innerHTML = DATA.envQuestions
        .map((q) => {
          const hintHtml = q.hint
            ? `<div class="q-hint-line">💡 ポイント：${xmlEscape(q.hint)}</div>`
            : "";
          if (q.isMulti) {
            const flags = state.env.scopeFlags || {};
            return `
              <div class="q-card">
                <div class="q-meta-row">
                  <span class="q-num-tag">質問 ${xmlEscape(q.stepNo)} / 20</span>
                  <span class="q-who-tag">対策不要（対象外）の自動判定</span>
                </div>
                <p class="q-main-text">${xmlEscape(q.title)}</p>
                ${hintHtml}
                <div style="display:grid;gap:0.45rem;">
                  ${q.options
                    .map(
                      (opt) => `
                    <label class="env-choice-btn ${flags[opt.value] ? "selected" : ""}" style="display:flex;align-items:center;gap:0.6rem;padding:0.65rem 0.85rem;">
                      <input type="checkbox" data-env-flag="${xmlEscape(opt.value)}" ${flags[opt.value] ? "checked" : ""} style="width:17px;height:17px;accent-color:var(--accent);flex-shrink:0;" />
                      <span style="font-size:0.87rem;font-weight:700;">${xmlEscape(opt.label)}</span>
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
                <span class="q-num-tag">質問 ${xmlEscape(q.stepNo)} / 20</span>
                <span class="q-who-tag">IT環境の確認</span>
              </div>
              <p class="q-main-text">${xmlEscape(q.title)}</p>
              ${hintHtml}
              <div class="env-options-grid">
                ${q.options
                  .map(
                    (opt) => `
                  <button type="button" class="env-choice-btn ${cur === opt.value ? "selected" : ""}"
                    data-env-k="${xmlEscape(q.id)}" data-env-v="${xmlEscape(opt.value)}">
                    <span class="env-choice-title">${xmlEscape(opt.label)}</span>
                    <span class="env-choice-sub">${xmlEscape(opt.sub)}</span>
                  </button>`
                  )
                  .join("")}
              </div>
            </div>`;
        })
        .join("");

      container.querySelectorAll("[data-env-k]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.diagnosticStarted = true;
          state.env[btn.dataset.envK] = btn.dataset.envV;
          markDirty();
          saveSessionState();
          renderAll();
        });
      });
      container.querySelectorAll("[data-env-flag]").forEach((chk) => {
        chk.addEventListener("change", () => {
          state.diagnosticStarted = true;
          state.env.scopeFlags[chk.dataset.envFlag] = chk.checked;
          markDirty();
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
              <span class="q-num-tag">質問 ${xmlEscape(cl.qNo)} / 20</span>
              <span class="q-who-tag">答えやすい人：${xmlEscape(cl.whoAnswers || "ご担当者")}</span>
            </div>
            <p class="q-main-text">${xmlEscape(cl.question)}</p>
            <div class="q-criteria-note">${xmlEscape(cl.okCriteriaNote || "")}</div>
            <div class="choice-4-grid">
              <button type="button" class="choice-3-btn ${cur === "DONE" ? "sel-done" : ""}"
                data-cl-id="${xmlEscape(cl.clusterId)}" data-cl-val="DONE">${xmlEscape(labels.DONE)}</button>
              <button type="button" class="choice-3-btn ${cur === "PARTIAL" ? "sel-partial" : ""}"
                data-cl-id="${xmlEscape(cl.clusterId)}" data-cl-val="PARTIAL">${xmlEscape(labels.PARTIAL)}</button>
              <button type="button" class="choice-3-btn ${cur === "NO" ? "sel-no" : ""}"
                data-cl-id="${xmlEscape(cl.clusterId)}" data-cl-val="NO">${xmlEscape(labels.NO)}</button>
              <button type="button" class="choice-3-btn ${cur === "UNKNOWN" ? "sel-unknown" : ""}"
                data-cl-id="${xmlEscape(cl.clusterId)}" data-cl-val="UNKNOWN">${xmlEscape(labels.UNKNOWN)}</button>
            </div>
          </div>`;
      })
      .join("");

    container.querySelectorAll("[data-cl-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.diagnosticStarted = true;
        syncClusterToCriteria(btn.dataset.clId, btn.dataset.clVal);
        markDirty();
        renderAll();
      });
    });
  }

  function renderGapsPage(stats) {
    const nbaEl = document.getElementById("cs-nba-card");
    if (nbaEl) {
      const nba = computeNextBestActionFor(state);
      const btnHtml =
        nba.btnType === "open-cluster"
          ? `<button type="button" class="btn btn-primary btn-sm" data-action="open-nba-cluster" data-cluster-id="${xmlEscape(nba.btnTarget)}">${xmlEscape(nba.btnLabel)}</button>`
          : `<button type="button" class="btn btn-primary btn-sm" data-nav-page="${xmlEscape(nba.btnTarget)}">${xmlEscape(nba.btnLabel)}</button>`;
      nbaEl.innerHTML = `
        <div class="nba-hero-main">
          <span class="nba-badge">${xmlEscape(nba.badge)}</span>
          <h3>${xmlEscape(nba.title)}</h3>
        </div>
        ${btnHtml}`;
    }

    document.getElementById("res-total-val").textContent = `${stats.totalCleared} / ${stats.totalApplicable} 項目クリア`;
    document.getElementById("res-na-note").textContent = `あなたのIT環境により ${stats.totalNa} 項目が対策不要（対象外）になりました`;
    document.getElementById("res-policy-val").textContent = stats.gapPolicy === 0 ? "作成済" : `残り ${stats.gapPolicy} 項目`;
    document.getElementById("res-tech-val").textContent = stats.gapTech === 0 ? "完了" : `残り ${stats.gapTech} 項目`;
    document.getElementById("res-drill-val").textContent = stats.gapDrill === 0 ? "完了" : `残り ${stats.gapDrill} 項目`;

    renderBenchmarkBoxes();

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
        const isUnknown = state.clusterAnswers[cl.clusterId] === "UNKNOWN";

        if (state.gapFilter === "GAP_ONLY" && isComplete) return "";
        if (state.gapFilter === "UNKNOWN_ONLY" && !isUnknown) return "";
        if (state.gapFilter === "TECH" && cl.howType !== "TECH") return "";
        if (state.gapFilter === "POLICY" && cl.howType !== "POLICY") return "";

        const isOpen = !!state.openTasks[cl.clusterId];
        const steps = resolveClusterSteps(cl);

        const badgeHtml = isComplete
          ? `<span class="task-badge b-ok">✓ 完了</span>`
          : cl.priority === "CRITICAL"
          ? `<span class="task-badge b-high">${xmlEscape(cl.priorityLabel)}</span>`
          : cl.howType === "POLICY"
          ? `<span class="task-badge b-mid">${xmlEscape(cl.priorityLabel)}</span>`
          : `<span class="task-badge b-info">${xmlEscape(cl.priorityLabel)}</span>`;

        const unknownPillHtml =
          isUnknown && !isComplete
            ? `<span class="unknown-answer-pill">？「わからない（担当・業者に確認）」を選択中</span>`
            : "";

        const vendorMailHtml = cl.vendorMailNote
          ? `<div class="vendor-mail-box" style="margin-top:0.65rem;">
               <strong>✉️ IT保守業者に任せる場合の伝え方：</strong>
               <div style="margin-top:0.2rem;color:var(--text-sub);">${xmlEscape(cl.vendorMailNote)}</div>
             </div>`
          : "";

        const jumpLinkHtml =
          cl.howType === "POLICY" && !isComplete
            ? `<button type="button" class="btn btn-sm" data-nav-page="policies">STEP 3：規程メーカーへ →</button>`
            : cl.howType === "DRILL" && !isComplete
            ? `<button type="button" class="btn btn-sm" data-nav-page="export">STEP 4：点検・出力へ →</button>`
            : "";

        const subCriteriaHtml = cl.criteriaIds
          .map((cid) => {
            const r = rulesById[cid];
            const na = getCriterionNaInfo(cid);
            if (na.isNa) {
              return `<div style="padding:0.45rem 0.65rem;background:var(--bg-subtle);border-radius:6px;font-size:0.78rem;color:var(--text-muted);margin-bottom:0.35rem;">
                [${xmlEscape(cid)}] 対象外：${xmlEscape(na.reason)}
              </div>`;
            }
            const cDone = !!state.criterionDone[cid];
            const ansArr = resolveCriterionAnswers(r);
            const joinedAns = ansArr.join(" ／ ");
            return `
              <div style="padding:0.55rem 0.7rem;border:1px solid var(--border);border-radius:6px;margin-bottom:0.4rem;background:${cDone ? "var(--ok-bg)" : "#fff"};">
                <label style="display:flex;align-items:flex-start;gap:0.5rem;cursor:pointer;font-size:0.82rem;font-weight:700;">
                  <input type="checkbox" data-crit-chk="${xmlEscape(cid)}" ${cDone ? "checked" : ""} style="margin-top:0.2rem;width:16px;height:16px;accent-color:var(--accent);flex-shrink:0;" />
                  <span>[${xmlEscape(cid)}] ${xmlEscape(r.plainQuestion)}</span>
                </label>
                ${
                  r.excelAnswerCells.length > 0
                    ? `<div style="padding-left:1.4rem;margin-top:0.3rem;font-size:0.75rem;color:var(--text-sub);">
                        <input type="text" class="form-textarea" style="font-size:0.77rem;padding:0.3rem 0.45rem;"
                          data-custom-ans="${xmlEscape(cid)}" value="${xmlEscape(joinedAns)}" />
                       </div>`
                    : ""
                }
              </div>`;
          })
          .join("");

        return `
          <article id="task-card-${xmlEscape(cl.clusterId)}" class="task-card ${isComplete ? "is-complete" : ""} ${isOpen ? "open" : ""}">
            <div class="task-card-header" data-task-toggle="${xmlEscape(cl.clusterId)}">
              <div style="min-width:0;">
                <div style="display:flex;flex-wrap:wrap;gap:0.4rem;align-items:center;">
                  ${badgeHtml}
                  ${unknownPillHtml}
                  <span style="font-size:0.75rem;color:var(--text-muted);">${doneIds.length}/${activeIds.length}項目クリア ・ 目安 約${xmlEscape(cl.estimatedMinutes)}分</span>
                </div>
                <h3 class="task-title">${xmlEscape(cl.title)}</h3>
              </div>
              <span style="font-size:0.8rem;font-weight:700;color:var(--accent);white-space:nowrap;flex-shrink:0;">
                ${isOpen ? "閉じる ▲" : "やり方を見る ▼"}
              </span>
            </div>

            <div class="task-card-body">
              <div class="task-recipe-grid">
                <div class="recipe-info-box">
                  <strong>💡 なぜこれが必要？</strong>
                  ${xmlEscape(cl.whyItMatters)}
                </div>
                <div class="recipe-info-box is-cost">
                  <strong>💰 お金をかけずにクリアするコツ</strong>
                  ${xmlEscape(cl.zeroCostNote)}
                </div>
              </div>

              <div style="background:var(--bg-subtle);border:1px solid var(--border);border-radius:8px;padding:0.85rem 1rem;">
                <div style="font-size:0.83rem;font-weight:800;margin-bottom:0.4rem;color:#0f172a;">具体的な進め方（あなたのIT環境向け）</div>
                <ol class="step-ol" style="margin:0;">
                  ${steps.map((s) => `<li>${xmlEscape(s)}</li>`).join("")}
                </ol>
              </div>

              ${vendorMailHtml}

              <div class="task-card-footer" style="margin-top:0.8rem;padding-top:0.65rem;">
                <div style="display:flex;flex-wrap:wrap;gap:0.45rem;align-items:center;">
                  ${jumpLinkHtml}
                </div>
                <button type="button" class="btn btn-sm ${isComplete ? "" : "btn-primary"} task-complete-action-btn"
                  data-task-complete="${xmlEscape(cl.clusterId)}" data-task-val="${isComplete ? "0" : "1"}">
                  ${isComplete ? "未完了に戻す" : "✓ この対策を完了にする"}
                </button>
              </div>

              <details class="task-extra-details">
                <summary>専門向け：IPA評価基準番号（${activeIds.length}項目）・Excel回答文の個別編集</summary>
                <div style="margin-top:0.45rem;">${subCriteriaHtml}</div>
              </details>
            </div>
          </article>`;
      })
      .join("");

    const listEl = document.getElementById("gap-task-list");
    listEl.innerHTML =
      cardsHtml ||
      `<div class="card" style="text-align:center;padding:1.5rem;">
         <h3 style="margin:0 0 0.45rem;color:var(--ok-text);">${state.gapFilter === "UNKNOWN_ONLY" ? "「わからない」を選んだ項目はありません" : "この条件に該当する未完了項目はありません"}</h3>
         <p style="margin:0 0 0.85rem;font-size:0.85rem;color:var(--text-sub);">${state.gapFilter === "UNKNOWN_ONLY" ? "タブを「未完了のみ」に戻すと、残りの進め方を確認できます。" : "すべての対策が整いました。点検記録と書類出力へ進みましょう。"}</p>
         <button type="button" class="btn btn-primary" data-nav-page="export">STEP 4：点検・ファイル作成へ進む →</button>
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
        state.diagnosticStarted = true;
        cl.criteriaIds.forEach((cid) => {
          if (!getCriterionNaInfo(cid).isNa) state.criterionDone[cid] = done;
        });
        state.clusterAnswers[cl.clusterId] = done ? "DONE" : "NO";
        if (done) state.openTasks[cl.clusterId] = false;
        markDirty();
        saveSessionState();
        renderAll();
        notify(done ? `「${cl.title}」を完了に更新しました。` : "未完了に戻しました。");
      });
    });

    listEl.querySelectorAll("[data-crit-chk]").forEach((chk) => {
      chk.addEventListener("change", () => {
        state.diagnosticStarted = true;
        state.criterionDone[chk.dataset.critChk] = chk.checked;
        markDirty();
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
        markDirty();
        saveSessionState();
      });
    });
  }

  function updatePolicySampleNotice() {
    const notice = document.getElementById("policy-sample-notice");
    if (!notice) return;
    const isSample = String(state.company.org_name || "").trim() === "株式会社サンプル製作所";
    if (isSample) {
      notice.style.display = "block";
      notice.textContent = "記入例を表示中（「白紙にする」または入力変更で全5文書・Excelに反映）";
    } else {
      notice.style.display = "none";
      notice.textContent = "";
    }
  }

  function updateLiveCompanyValidation() {
    const corpEl = document.getElementById("val-corp-num");
    if (corpEl) {
      const val = String((state.company && state.company.corporate_number) || "").trim();
      if (!val) {
        corpEl.className = "val-pill";
        corpEl.textContent = "";
      } else if (isValidCorporateNumber(val)) {
        corpEl.className = "val-pill ok";
        corpEl.textContent = "✓ 13桁適合";
      } else {
        corpEl.className = "val-pill ng";
        corpEl.textContent = "△ 13桁・検査数字を確認";
      }
    }
    const mailEl = document.getElementById("val-dept-email");
    if (mailEl) {
      const val = String((state.company && state.company.dept_email) || "").trim();
      if (!val) {
        mailEl.className = "val-pill";
        mailEl.textContent = "";
      } else if (isCorporateDomainEmail(val)) {
        mailEl.className = "val-pill ok";
        mailEl.textContent = "✓ 法人ドメインOK";
      } else {
        mailEl.className = "val-pill ng";
        mailEl.textContent = "△ フリーメール不可";
      }
    }
  }

  function clearSampleCompanyFields() {
    const clearKeys = [
      "org_name", "corporate_number", "representative_name", "hq_location",
      "security_executive_name", "security_dept_name", "security_lead_name",
      "exec_phone", "exec_email", "dept_phone", "dept_email",
      "it_vendor_name", "it_vendor_phone", "it_vendor_contact",
      "bcp_business_system", "router_maker", "router_model", "router_maintainer",
      "pc_maker_1", "partner_1_name",
      "riss_reviewer_name", "riss_expert_id", "riss_confirm_date",
      "hash_report_author", "hash_target_pdf_name", "hash_target_sha256", "hash_calc_date"
    ];
    clearKeys.forEach((k) => {
      state.company[k] = "";
    });
    state.company.riss_affiliation = "社外";
    state.company.riss_involvement = "関与なし";
    state.isSampleData = false;
    markDirty();
    saveSessionState();
    renderAll();
    const firstInp = document.getElementById("inp-org_name");
    if (firstInp && typeof firstInp.focus === "function") firstInp.focus();
    notify("サンプルの会社・取引先・機器情報を白紙にしました。自社情報をご入力ください。");
  }

  function resetSampleCompanyFields() {
    const sampleCo = defaultState().company;
    Object.keys(sampleCo).forEach((k) => {
      state.company[k] = sampleCo[k];
    });
    saveSessionState();
    renderAll();
    notify("記入例（株式会社サンプル製作所）の会社情報を戻しました。");
  }

  function copyRepToExec() {
    state.company.security_executive_title = state.company.representative_title || "";
    state.company.security_executive_name = state.company.representative_name || "";
    markDirty();
    saveSessionState();
    renderAll();
    notify("代表者の役職・氏名を統括役員欄へコピーしました。");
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
    updatePolicySampleNotice();
    updateLiveCompanyValidation();
    const vars = buildTemplateVars();
    const md = interpolate(DATA.templates[state.activeDocId] || "", vars);
    document.getElementById("doc-preview-sheet").innerHTML = formatMarkdownToHtml(md);
  }

  window.markPoliciesComplete = function () {
    state.diagnosticStarted = true;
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
    markDirty();
    saveSessionState();
    renderAll();
    notify(`社内規程・台帳の整備を反映し、関連する評価基準（新規 ${count} 項目）を完了にしました。`);
  };

  function renderExportPage(stats) {
    document.querySelectorAll("[data-cfield]").forEach((inp) => {
      const k = inp.dataset.cfield;
      if (document.activeElement !== inp) inp.value = state.company[k] || "";
    });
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
    const isAllClear = stats.remainingGaps === 0;
    box.innerHTML = `
      <div style="padding:0.55rem 0.85rem;border-radius:8px;font-size:0.83rem;border:1px solid ${isAllClear ? "var(--ok-border)" : "var(--warn-border)"};background:${isAllClear ? "var(--ok-bg)" : "var(--warn-bg)"};">
        <strong>${isAllClear ? "✓ 全基準完了" : `未完了 ${stats.remainingGaps} 基準`}：</strong>
        ${stats.totalCleared}/${stats.totalApplicable} 基準完了・免除 ${stats.totalNa}・点検日 ${xmlEscape(state.company.last_inspection_date || "未記録")}（下書きでもExcel出力可）
      </div>`;

    const pf = evaluateHandoffPreflightFor(state);
    const smartLine = document.getElementById("smart-package-status-line");
    const smartBtn = document.getElementById("btn-export-smart-package");
    const pfDetails = document.getElementById("export-preflight-details");
    if (smartLine) {
      if (pf.allPassed) {
        smartLine.innerHTML =
          `<span class="status-chip is-ready">確認提出OK（完成版）</span>` +
          `全6項目クリア。このファイル1つで<strong>登録セキスペの確認・記名</strong>と<strong>取引先提出</strong>の両方に使えます。`;
      } else {
        const ngCount = pf.checks.filter((ch) => !ch.ok).length;
        smartLine.innerHTML =
          `<span class="status-chip is-draft">途中経過版（未完了 ${ngCount}項目）</span>` +
          `今のままでも<strong>取引先への現状報告</strong>や<strong>後日の再開用</strong>として保存できます（完成版は下の6項目クリアで解放）。`;
      }
    }
    if (smartBtn) {
      smartBtn.textContent = pf.allPassed
        ? "📤 提出・確認用ファイルを保存する（完成版 .json）"
        : "📤 提出・共有ファイルを保存する（途中経過版 .json）";
    }
    if (pfDetails) {
      pfDetails.open = !pf.allPassed;
    }

    renderHandoffPreflight(stats);
  }

  window.recordDrillCompletion = function () {
    state.diagnosticStarted = true;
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
    markDirty();
    saveSessionState();
    renderAll();
    notify(`本日（${today}）付で初動確認・年次点検の実施記録を更新しました（+${count}基準完了）。`);
  };

  function csvCell(v) {
    const safe = sanitizeSpreadsheetCell(v);
    return `"${safe.replace(/"/g, '""')}"`;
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

  // =========================================================================
  // v3.1: Give-to-Get Commons, Zero-PII ASCII Telemetry, PoW & Benchmarks
  // =========================================================================
  let cachedBenchmarks = null;
  let cachedPdcaBacklog = null;
  let lastSentTelemetrySig = "";
  let rissLoadedState = null;
  let rissLoadedSourceLabel = "";
  let rissZoomChecks = {};
  let buyerCohortItems = [];
  let rissOpenedFromBuyer = false;

  function renderConsentStrip() {
    const strip = document.getElementById("consent-strip");
    const badge = document.getElementById("consent-status-badge");
    const text = document.getElementById("consent-status-text");
    const btnAccept = document.getElementById("btn-accept-telemetry");
    const btnOffline = document.getElementById("btn-toggle-offline");
    const hdrPrivacyChip = document.getElementById("hdr-privacy-chip");
    const modalToggleOffline = document.getElementById("btn-modal-toggle-offline");
    const pdcaInlineConsent = document.getElementById("btn-pdca-inline-consent");

    if (hdrPrivacyChip) {
      hdrPrivacyChip.textContent = state.offlineMode
        ? "📴 通信停止モード中"
        : "🔒 入力データの保護について";
    }
    if (modalToggleOffline) {
      modalToggleOffline.textContent = state.offlineMode
        ? "通信停止モードを解除して業界比較に戻す"
        : "通信停止モードへ切り替える";
    }
    if (pdcaInlineConsent) {
      pdcaInlineConsent.style.display = !state.telemetryConsent && !state.offlineMode ? "" : "none";
    }

    if (!strip || !badge || !text) return;

    strip.classList.toggle("is-hidden", !state.offlineMode);
    strip.classList.toggle("is-restricted", Boolean(state.offlineMode));

    if (state.offlineMode) {
      strip.classList.add("is-offline");
      badge.className = "consent-status-badge offline";
      badge.textContent = "通信停止中";
      text.textContent = "業界平均との比較や全国ランキングは非表示になっています。";
      if (btnAccept) btnAccept.style.display = "";
      if (btnOffline) btnOffline.textContent = "解除する";
      return;
    }

    strip.classList.remove("is-offline");
    if (btnOffline) btnOffline.textContent = "制限切替";
    if (btnAccept) btnAccept.style.display = "none";
  }

  function evaluateRissPreAuditLinter(targetState) {
    const st = targetState || state;
    const stats = computeStatsFor(st);
    const c = st.company || {};
    const env = st.env || {};
    const orgName = String(c.org_name || "").trim();
    const orgOk = orgName.length > 0 && orgName !== "〇〇株式会社";
    const corpOk = isValidCorporateNumber(c.corporate_number);
    const emailOk = isCorporateDomainEmail(c.dept_email);
    const inspOk = isInspectionWithin365Days(c.last_inspection_date);

    const items = [];
    const flags = [];

    if (stats.remainingGaps > 0) {
      flags.push("REMAINING_GAPS_EXIST");
      items.push({
        code: "REMAINING_GAPS_EXIST",
        severity: "err",
        title: `未完了の★3評価基準が ${stats.remainingGaps} 項目残っています`,
        detail: `対象 ${stats.totalApplicable} 基準中 ${stats.totalCleared} 基準完了。確認署名前に未完了項目の是正またはエビデンス確認が必要です。`
      });
    }

    if (!inspOk) {
      flags.push("INSPECTION_DATE_STALE");
      items.push({
        code: "INSPECTION_DATE_STALE",
        severity: "err",
        title: "年次点検・初動訓練の実施日が直近365日以内ではありません",
        detail: `記録値「${c.last_inspection_date || "未記入"}」。SCS-410の適時性要件（直近1年以内の実施記録）を満たすか確認してください。`
      });
    }

    if (!orgOk || orgName === "株式会社サンプル製作所") {
      flags.push("SAMPLE_ORG_UNEDITED");
      items.push({
        code: "SAMPLE_ORG_UNEDITED",
        severity: "warn",
        title: "法人名がサンプル（記入例）または未入力のままです",
        detail: `現在値「${orgName || "空欄"}」。正式な登録組織名称への書き換え漏れがないか確認してください。`
      });
    }

    if (!corpOk || !emailOk) {
      flags.push("CORP_NUM_OR_DOMAIN_WARN");
      items.push({
        code: "CORP_NUM_OR_DOMAIN_WARN",
        severity: "warn",
        title: "法人番号（13桁）または会社の独自ドメインメールが未入力・形式不一致です",
        detail: `法人番号適合:${corpOk ? "OK" : "NG"} ／ 法人ドメインメール:${emailOk ? "OK" : "NG（フリーメール等）"}`
      });
    }

    if (stats.totalNa >= 5) {
      flags.push("HIGH_NA_EXEMPTION_COUNT");
      items.push({
        code: "HIGH_NA_EXEMPTION_COUNT",
        severity: "warn",
        title: `対象外（免除）基準が ${stats.totalNa} 項目選択されています`,
        detail: "SCS-410 第2章に基づき、オンプレサーバ無し・自社開発無し・取引先機密共有無し等の前提が実態と一致するか重点確認してください。"
      });
    }

    if (env.serverInfra !== "NO_ONPREM_SERVER" && !st.criterionDone["3-1-1-2"]) {
      flags.push("SERVER_PATCH_UNVERIFIED");
      items.push({
        code: "SERVER_PATCH_UNVERIFIED",
        severity: "warn",
        title: "自社管理サーバ／IaaS保有ありですがサーバ脆弱性管理（3-1-1-2）が未完了",
        detail: "サーバOSのサポート期限・定期パッチ適用体制を画面共有で確認してください。"
      });
    }

    const customKeys = Object.keys(st.customAnswers || {});
    const shortCustom = customKeys.filter((cid) => {
      const txt = String(st.customAnswers[cid] || "").trim();
      return txt.length > 0 && txt.length < 12;
    });
    if (shortCustom.length > 0) {
      flags.push("SHORT_CUSTOM_ANSWER");
      items.push({
        code: "SHORT_CUSTOM_ANSWER",
        severity: "warn",
        title: `手動編集された回答欄に短文（12文字未満）が ${shortCustom.length} 件あります`,
        detail: `該当基準: ${shortCustom.join(", ")}。具体性不足（「実施している」のみ等）になっていないか確認してください。`
      });
    }

    if (c.router_maker === "YAMAHA" && c.router_model === "RTX830" && orgName !== "株式会社サンプル製作所") {
      flags.push("DEFAULT_ROUTER_MODEL");
      items.push({
        code: "DEFAULT_ROUTER_MODEL",
        severity: "warn",
        title: "ルータ機器型番が初期サンプル値（YAMAHA RTX830）のままです",
        detail: "実際にYAMAHA RTX830を運用しているか、台帳の書き換え忘れでないか口頭確認してください。"
      });
    }

    const repName = String(c.representative_name || "").trim();
    const hqAddr = String(c.hq_location || "").trim();
    if (!repName || !hqAddr || (orgName !== "株式会社サンプル製作所" && hqAddr === "東京都大田区蒲田X-X-X")) {
      flags.push("REP_OR_ADDRESS_UNSET");
      items.push({
        code: "REP_OR_ADDRESS_UNSET",
        severity: "warn",
        title: "代表者氏名または本社所在地が未設定・サンプル値のままです",
        detail: "自己適合宣言欄およびSheet 2ヘッダ（住所）にそのまま反映されるため、正式な代表者氏名・登記住所へ修正してください。"
      });
    }

    if (env.networkBoundary === "HOME_OR_UNKNOWN") {
      flags.push("HOME_OR_UNKNOWN_ROUTER");
      items.push({
        code: "HOME_OR_UNKNOWN_ROUTER",
        severity: "warn",
        title: "境界ルータが「家庭用ルータ／機種不明」で申告されています",
        detail: "SCS-400 4-5-1-1〜5（ステートフルFW・不要インバウンド遮断・初期PW変更・サポート期限内ファームウェア）を満たすか実機確認してください。"
      });
    }

    return { flags, items, stats };
  }

  function buildTelemetryPayload(actorEvent, targetState) {
    const st = targetState || state;
    normalizeCompanyTelemetryAttrs(st.company);
    const stats = computeStatsFor(st);
    const gaps = computeGapListsFor(st);
    const linter = evaluateRissPreAuditLinter(st);
    const allowedEvents = new Set(["COMPANY_DIAG", "COMPANY_EXPORT", "RISS_REVIEW_DONE", "BUYER_COHORT_CHECK"]);
    const evCode = allowedEvents.has(actorEvent) ? actorEvent : "COMPANY_DIAG";

    const initialList =
      Array.isArray(st.initialGapIds) && st.initialGapIds.length > 0
        ? st.initialGapIds.filter((cid) => Object.prototype.hasOwnProperty.call(rulesById, cid))
        : gaps.remainingGapIds;

    return {
      consentConfirmed: Boolean(state.telemetryConsent && !state.offlineMode),
      actor_event: evCode,
      industry: st.company.industry,
      employee_band: st.company.employee_band,
      supply_tier: st.company.supply_tier,
      region_block: st.company.region_block,
      it_stack: {
        cloudSuite: ["M365_BIZ_STANDARD", "M365_BIZ_PREMIUM", "GOOGLE_WORKSPACE", "OTHER_SAAS"].includes(st.env.cloudSuite)
          ? st.env.cloudSuite
          : "M365_BIZ_STANDARD",
        endpointOs: ["WIN11_DEFENDER", "WIN11_EDR", "MACOS_STANDARD", "MIXED_WIN_MAC"].includes(st.env.endpointOs)
          ? st.env.endpointOs
          : "WIN11_DEFENDER",
        networkBoundary: st.env.networkBoundary === "UTM_MANAGED" ? "UTM_MANAGED" : "ROUTER_FW_STANDARD",
        serverInfra: ["NO_ONPREM_SERVER", "ONPREM_SERVER", "CLOUD_IAAS"].includes(st.env.serverInfra)
          ? st.env.serverInfra
          : "NO_ONPREM_SERVER",
        hasInHouseDev: st.env.hasInHouseDev === "YES" ? "YES" : "NO"
      },
      applicable_count: stats.totalApplicable,
      cleared_count: stats.totalCleared,
      initial_gap_ids: initialList.slice(0, 81),
      remaining_gap_ids: gaps.remainingGapIds.slice(0, 81),
      na_criteria_ids: gaps.naCriteriaIds.slice(0, 15),
      linter_flags: linter.flags.slice(0, 15)
    };
  }

  function hasLeadingZeroBitsBytes(bytes, bits) {
    const fullBytes = Math.floor(bits / 8);
    const remBits = bits % 8;
    for (let i = 0; i < fullBytes; i++) {
      if (bytes[i] !== 0) return false;
    }
    if (remBits > 0) {
      const mask = (0xff << (8 - remBits)) & 0xff;
      if ((bytes[fullBytes] & mask) !== 0) return false;
    }
    return true;
  }

  async function solvePowBrowser(kind, canonicalJson, difficultyBits) {
    const bits = typeof difficultyBits === "number" ? difficultyBits : 12;
    const enc = new TextEncoder();
    const payloadSha256 = await sha256HexOfBytes(enc.encode(canonicalJson));
    const randArr = new Uint8Array(4);
    crypto.getRandomValues(randArr);
    const salt = Array.from(randArr)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    let counter = 0;
    while (counter < 250000) {
      const candNonce = `${salt}-${counter}`;
      const preimage = `scs-v3:${kind}:${payloadSha256}:${candNonce}`;
      const digestBuf = await crypto.subtle.digest("SHA-256", enc.encode(preimage));
      if (hasLeadingZeroBitsBytes(new Uint8Array(digestBuf), bits)) {
        return candNonce;
      }
      counter += 1;
    }
    throw new Error("送信前のスパム防止確認がタイムアウトしました。もう一度お試しください。");
  }

  function renderBenchmarkBoxes() {
    const gapsBox = document.getElementById("gaps-benchmark-banner");
    const compBox = document.getElementById("company-benchmark-content");
    const buyerBox = document.getElementById("buyer-national-benchmarks");

    if (state.offlineMode) {
      const lockHtml = `
        <div class="give-to-get-lock">
          <span>📴 通信停止モード中のため、業界平均との比較は非表示になっています。</span>
          <button type="button" class="btn btn-sm btn-primary" data-action="accept-telemetry-consent">業界比較を有効に戻す</button>
        </div>`;
      if (gapsBox) gapsBox.innerHTML = lockHtml;
      if (compBox) compBox.innerHTML = lockHtml;
      if (buyerBox) buyerBox.innerHTML = lockHtml;
      return;
    }

    if (!state.telemetryConsent) {
      const lockHtml = `
        <div class="give-to-get-lock">
          <span>📊 同じ業種・規模の全国平均と比べてみましょう（会社名や個人情報の送信ゼロ）。</span>
          <div style="display:flex;flex-wrap:wrap;gap:0.4rem;">
            <button type="button" class="btn btn-sm btn-primary" data-action="accept-telemetry-consent">業界平均と比較する</button>
            <button type="button" class="btn btn-sm" data-action="open-telemetry-preview">データ保護の仕組み</button>
          </div>
        </div>`;
      if (gapsBox) gapsBox.innerHTML = lockHtml;
      if (compBox) compBox.innerHTML = lockHtml;
      if (buyerBox) buyerBox.innerHTML = lockHtml;
      return;
    }

    if (!cachedBenchmarks) {
      const promptHtml = `
        <div class="give-to-get-lock">
          <span>📊 同じ業種・規模の平均データ（会社名の送信ゼロ）を読み込めます。</span>
          <button type="button" class="btn btn-sm btn-primary" data-action="sync-and-load-benchmarks">最新データと比較する</button>
        </div>`;
      if (gapsBox) gapsBox.innerHTML = promptHtml;
      if (compBox) compBox.innerHTML = promptHtml;
      if (buyerBox) buyerBox.innerHTML = promptHtml;
      return;
    }

    const b = cachedBenchmarks;
    const myStats = computeStats();
    const myInd = state.company.industry || "MACHINERY_METAL";
    const myIndLabel = INDUSTRY_LABELS[myInd] || myInd;
    const indBucket = b.industry_readiness_k_safe && b.industry_readiness_k_safe[myInd];

    if (gapsBox) {
      const indBarPct = indBucket ? Math.max(0, Math.min(100, Number(indBucket.avgReadinessPct) || 0)) : 0;
      const natBarPct = Math.max(0, Math.min(100, Number(b.avg_readiness_pct) || 0));
      const myBarPct = Math.max(0, Math.min(100, Number(myStats.pct) || 0));
      const gapDiff = myBarPct - natBarPct;
      const diffLabel = gapDiff >= 0 ? `全国平均より +${gapDiff}pt` : `全国平均まであと ${Math.abs(gapDiff)}pt`;
      gapsBox.innerHTML = `
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.4rem;">
          <strong>📊 同業ベンチマーク比較（${xmlEscape(myIndLabel)}・社名送信ゼロ）</strong>
          <span class="linter-pill ${gapDiff >= 0 ? "ok" : "warn"}">${xmlEscape(diffLabel)}</span>
        </div>
        <div class="bench-bar-grid">
          <div class="bench-bar-item">
            <div class="bench-bar-head"><span>現在の自社達成率</span><strong>${myBarPct}%</strong></div>
            <div class="bar-track"><div class="bar-fill" style="width:${myBarPct}%;"></div></div>
          </div>
          <div class="bench-bar-item">
            <div class="bench-bar-head"><span>全国平均 (n=${xmlEscape(String(b.total_samples))})</span><strong>${natBarPct}%</strong></div>
            <div class="bar-track"><div class="bar-fill" style="width:${natBarPct}%;background:#0369a1;"></div></div>
          </div>
          <div class="bench-bar-item">
            <div class="bench-bar-head"><span>${xmlEscape(myIndLabel)} 平均</span><strong>${indBucket ? `${indBarPct}%` : "5社未満（集計中）"}</strong></div>
            <div class="bar-track"><div class="bar-fill" style="width:${indBucket ? indBarPct : 0}%;background:#475569;"></div></div>
          </div>
        </div>`;
    }

    const topGapsHtml =
      Array.isArray(b.top_initial_gap_criteria) && b.top_initial_gap_criteria.length > 0
        ? b.top_initial_gap_criteria
            .slice(0, 6)
            .map((g) => {
              const rule = rulesById[g.criterionId];
              const title = rule ? rule.requirementName : g.criterionId;
              return `<li><strong>[${xmlEscape(g.criterionId)}]</strong> ${xmlEscape(title)} — 未達率 <strong>${xmlEscape(String(g.pct))}%</strong>（${xmlEscape(String(g.count))}件）</li>`;
            })
            .join("")
        : "<li>まだ集計サンプルが蓄積中です（最初の統計協力データとして記録されます）。</li>";

    const cloudEntries = Object.entries(b.cloud_suite_share || {});
    const cloudHtml =
      cloudEntries.length > 0
        ? cloudEntries
            .map(([k, cnt]) => `${xmlEscape(CLOUD_LABELS[k] || k)}: <strong>${xmlEscape(String(cnt))}</strong>件`)
            .join(" ／ ")
        : "集計中";

    const indTableEntries = Object.entries(b.industry_readiness_k_safe || {});
    const indRowsHtml =
      indTableEntries.length > 0
        ? indTableEntries
            .map(
              ([indKey, info]) =>
                `<span>${xmlEscape(INDUSTRY_LABELS[indKey] || indKey)}: 平均 <strong>${xmlEscape(String(info.avgReadinessPct))}%</strong> (n=${xmlEscape(String(info.sampleCount))})</span>`
            )
            .join(" ・ ")
        : "同じ業種で5社以上のデータが集まり次第、業種別平均が自動公開されます。";

    const summaryHtml = `
      <div class="stat-kpi-row">
        <div class="stat-kpi-card">
          <div class="stat-kpi-num">${xmlEscape(String(myStats.pct))}%</div>
          <div class="stat-kpi-lbl">現在の自社達成率</div>
        </div>
        <div class="stat-kpi-card">
          <div class="stat-kpi-num">${xmlEscape(String(b.avg_readiness_pct))}%</div>
          <div class="stat-kpi-lbl">全国平均達成率 (n=${xmlEscape(String(b.total_samples))})</div>
        </div>
        <div class="stat-kpi-card">
          <div class="stat-kpi-num">${indBucket ? `${xmlEscape(String(indBucket.avgReadinessPct))}%` : "5社未満（集計中）"}</div>
          <div class="stat-kpi-lbl">${xmlEscape(myIndLabel)} 平均</div>
        </div>
      </div>
      <div style="margin-top:0.45rem;">
        <strong>全国で初期つまずきが多い弱点評価基準 TOP6：</strong>
        <ul style="margin:0.3rem 0 0.45rem 1.2rem;padding:0;line-height:1.6;">${topGapsHtml}</ul>
        <div style="font-size:0.77rem;color:var(--text-sub);">
          <strong>クラウド基盤分布：</strong>${cloudHtml}<br/>
          <strong>業種別平均（5社以上で公開）：</strong>${indRowsHtml}
        </div>
      </div>`;

    if (compBox) compBox.innerHTML = summaryHtml;
    if (buyerBox) buyerBox.innerHTML = summaryHtml;
  }

  async function sendTelemetryIfConsented(actorEvent, targetState, forceSend) {
    const st = targetState || state;
    if (state.offlineMode || !state.telemetryConsent || st.isSampleData === true) {
      return cachedBenchmarks;
    }
    if (typeof fetch !== "function") {
      return null;
    }
    const payload = buildTelemetryPayload(actorEvent, st);
    const canonicalJson = JSON.stringify(payload);
    if (!forceSend && canonicalJson === lastSentTelemetrySig) {
      return cachedBenchmarks;
    }
    const powNonce = await solvePowBrowser("telemetry", canonicalJson, 12);
    const resp = await fetch(`${TELEMETRY_API_BASE}/api/v3/telemetry`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payload, powNonce })
    });
    const data = await resp.json();
    if (!resp.ok || !data.ok) {
      throw new Error((data && data.message) || "匿名統計の同期に失敗しました。");
    }
    lastSentTelemetrySig = canonicalJson;
    cachedBenchmarks = data.benchmarks || null;
    renderBenchmarkBoxes();
    return cachedBenchmarks;
  }

  async function fetchBenchmarksFromHub() {
    if (state.offlineMode) {
      notify("通信停止モード中のため外部通信を行いません。");
      renderBenchmarkBoxes();
      return null;
    }
    if (typeof fetch !== "function") return null;
    const resp = await fetch(`${TELEMETRY_API_BASE}/api/v3/benchmarks`, { method: "GET" });
    const data = await resp.json();
    if (!resp.ok || !data.ok) {
      throw new Error((data && data.message) || "ベンチマーク統計の取得に失敗しました。");
    }
    cachedBenchmarks = data.benchmarks || null;
    renderBenchmarkBoxes();
    return cachedBenchmarks;
  }

  window.acceptTelemetryConsent = async function () {
    state.offlineMode = false;
    state.telemetryConsent = true;
    captureInitialGapsIfEmpty(state);
    saveSessionState();
    window.closeTelemetryPreviewModal();
    renderAll();
    notify("業界平均との比較機能を有効にしました（会社名・個人情報は送信されません）。");
    try {
      if (state.diagnosticStarted && !state.isSampleData) {
        await sendTelemetryIfConsented("COMPANY_DIAG", state, true);
      } else {
        await fetchBenchmarksFromHub();
      }
    } catch (_) {}
  };

  window.toggleOfflineMode = function () {
    state.offlineMode = !state.offlineMode;
    saveSessionState();
    window.closeTelemetryPreviewModal();
    renderAll();
    notify(
      state.offlineMode
        ? "通信停止モード（外部通信全面遮断）に切り替えました。"
        : "通信停止モードを解除し、業界比較できる標準モードへ戻しました。"
    );
  };

  window.openTelemetryPreviewModal = function () {
    const modal = document.getElementById("telemetry-preview-modal");
    const pre = document.getElementById("telemetry-preview-json");
    if (pre) {
      const previewPayload = buildTelemetryPayload("COMPANY_DIAG", state);
      pre.textContent = JSON.stringify(previewPayload, null, 2);
    }
    if (modal) modal.style.display = "flex";
  };

  window.closeTelemetryPreviewModal = function () {
    const modal = document.getElementById("telemetry-preview-modal");
    if (modal) modal.style.display = "none";
  };

  // =========================================================================
  // v3.0 Mode 2: 登録セキスペ確認コックピット ＆ 10秒PDCAループ
  // =========================================================================
  function getActiveRissState() {
    return rissLoadedState || state;
  }

  function buildZoomLiveCheckSteps(targetState) {
    const st = targetState || state;
    const env = st.env || {};
    const c = st.company || {};
    const gaps = computeGapListsFor(st);
    const steps = [];

    if (env.cloudSuite === "GOOGLE_WORKSPACE") {
      steps.push({
        id: "ZOOM_01_CLOUD_MFA",
        slot: "0〜5分",
        title: "Google Workspace 2段階認証・退職者ID",
        detail: "管理コンソール ＞ ディレクトリ ＞ ユーザーで全ユーザーの2段階認証強制・退職者削除を確認（4-1-1-1, 4-1-2-1）。"
      });
    } else if (env.cloudSuite === "OTHER_SAAS") {
      steps.push({
        id: "ZOOM_01_CLOUD_MFA",
        slot: "0〜5分",
        title: "クラウド・メール MFA強制・不要ID削除",
        detail: "グループウェア管理画面で管理者・利用者のMFA有効化と退職者ID削除を確認（4-1-1-1, 4-1-2-1）。"
      });
    } else {
      steps.push({
        id: "ZOOM_01_CLOUD_MFA",
        slot: "0〜5分",
        title: "M365 / Entra MFA強制・管理者分離",
        detail: "M365 管理センター ＞ アクティブユーザー／Entraで全MFA有効化・全体管理者最小化・退職者削除を確認（4-1-1-1, 4-1-2-1）。"
      });
    }

    if (env.endpointOs === "MACOS_STANDARD") {
      steps.push({
        id: "ZOOM_02_ENDPOINT",
        slot: "5〜10分",
        title: "代表Mac 自動更新・5分画面ロック",
        detail: "システム設定 ＞ 一般 ＞ ソフトウェアアップデート（自動オン）とロック画面（5分以内）を確認（3-1-1-1, 4-3-1-1）。"
      });
    } else {
      steps.push({
        id: "ZOOM_02_ENDPOINT",
        slot: "5〜10分",
        title: "代表Windows 更新・Defender・5分ロック",
        detail: "Windows Update最新・Defenderリアルタイム保護オン・サインインオプション5分以内を確認（3-1-1-1, 4-3-1-1）。"
      });
    }

    steps.push({
      id: "ZOOM_03_BOUNDARY",
      slot: "10〜15分",
      title: `境界ルータ／UTM（${c.router_maker || "機器"} ${c.router_model || ""}）`,
      detail: `管理画面または${c.router_maintainer || "保守業者"}報告書でWAN閉鎖・初期PW変更・最新ファーム${env.scopeFlags && env.scopeFlags.hasGuestWifi ? "・ゲストWi-Fi分離" : ""}を確認（4-1-2-3, 4-3-2-1）。`
    });

    steps.push({
      id: "ZOOM_04_BACKUP",
      slot: "15〜20分",
      title: "機密フォルダ権限・分離バックアップ",
      detail: `共有ストレージの権限制限と分離バックアップ（${c.bcp_business_system || "重要データ"}）の直近成功日時を確認（3-1-4-1, 7-1-1-2）。`
    });

    steps.push({
      id: "ZOOM_05_NA_SCOPE",
      slot: "20〜25分",
      title: `対象外（免除 ${gaps.naCriteriaIds.length} 基準）・境界図整合`,
      detail:
        gaps.naCriteriaIds.length > 0
          ? `免除基準（${gaps.naCriteriaIds.join(", ")}）の該当環境非存在を境界図と突合確認（SCS-410 第2章）。`
          : `対象外 0 件（全81基準適用）。境界図と端末台数（${c.pc_count_1 || "—"}台）の一致を確認。`
    });

    steps.push({
      id: "ZOOM_06_DOCS_DRILL",
      slot: "25〜30分",
      title: "標準5大規程・年次点検訓練記録",
      detail: `社内ポータル掲示済の5文書と点検・訓練記録簿（実施日：${c.last_inspection_date || "未記録"}）の承認を確認。`
    });

    return steps;
  }

  function populatePdcaTargetOptions() {
    const typeSel = document.getElementById("pdca-target-type");
    const idSel = document.getElementById("pdca-target-id");
    if (!typeSel || !idSel) return;
    const t = typeSel.value || "CRITERION";
    let opts = [];

    if (t === "CRITERION") {
      opts = DATA.star3.rules.map((r) => ({
        val: r.criterionId,
        lbl: `${r.criterionId}：${r.requirementName}`
      }));
    } else if (t === "CLUSTER_GUIDE") {
      opts = DATA.actionClusters.map((cl) => ({
        val: cl.clusterId,
        lbl: `${cl.clusterId}：${cl.title}`
      }));
    } else if (t === "ZOOM_CHECKLIST") {
      opts = [
        { val: "ZOOM_01_CLOUD_MFA", lbl: "ZOOM_01：クラウドMFA・退職者ID確認" },
        { val: "ZOOM_02_ENDPOINT", lbl: "ZOOM_02：端末OS更新・マルウェア保護確認" },
        { val: "ZOOM_03_BOUNDARY", lbl: "ZOOM_03：境界ルータ・UTM・ゲストWi-Fi確認" },
        { val: "ZOOM_04_BACKUP", lbl: "ZOOM_04：機密権限・分離バックアップ確認" },
        { val: "ZOOM_05_NA_SCOPE", lbl: "ZOOM_05：対象外（免除）・境界図整合確認" },
        { val: "ZOOM_06_DOCS_DRILL", lbl: "ZOOM_06：5大規程・点検訓練記録確認" }
      ];
    } else if (t === "LINTER_RULE") {
      opts = [
        { val: "LINTER_NA_ABUSE", lbl: "自動チェック：対象外（免除）濫用・矛盾検知" },
        { val: "LINTER_SHORT_ANS", lbl: "自動チェック：回答欄の具体性不足検知" },
        { val: "LINTER_STALE_DRILL", lbl: "自動チェック：点検・訓練日の期限切れ検知" },
        { val: "LINTER_NEW_RULE_REQ", lbl: "自動チェック：新しい自動チェック項目の追加要望" }
      ];
    } else {
      opts = [
        { val: "UI_RISS_COCKPIT", lbl: "画面：登録セキスペ確認画面全般" },
        { val: "UI_XLSX_OUTPUT", lbl: "出力：SCS-410AP.xlsx 公式Excel出力" },
        { val: "UI_DOCX_POLICY", lbl: "出力：標準5大規程・台帳 Word/PDF" },
        { val: "UI_BUYER_COHORT", lbl: "UI：発注元一括集計モード" }
      ];
    }

    idSel.innerHTML = opts
      .map((o) => `<option value="${xmlEscape(o.val)}">${xmlEscape(o.lbl)}</option>`)
      .join("");
  }

  function renderPdcaBacklogBoard() {
    const board = document.getElementById("pdca-backlog-board");
    if (!board) return;
    if (state.offlineMode) {
      board.innerHTML = `<div class="give-to-get-lock"><span>📴 通信停止モード中のため全国改善ランキングは非表示になっています。</span><button type="button" class="btn btn-sm btn-primary" data-action="accept-telemetry-consent">有効に戻す</button></div>`;
      return;
    }
    if (!cachedPdcaBacklog) return;

    const items = cachedPdcaBacklog.priority_items || [];
    if (items.length === 0) {
      board.innerHTML = `<div style="font-size:0.8rem;color:var(--text-sub);">現在集計された改善フィードバックは 0 件です。最初の現場からの声をお寄せください！</div>`;
      return;
    }

    const rowsHtml = items
      .slice(0, 8)
      .map((it, idx) => {
        const rule = rulesById[it.target_id];
        const cl = DATA.actionClusters.find((c) => c.clusterId === it.target_id);
        const label = rule ? rule.requirementName : cl ? cl.title : it.target_id;
        const breakdown = Object.entries(it.by_signal || {})
          .map(([code, cnt]) => `${xmlEscape(PDCA_SIGNAL_LABELS[code] || code)}:${xmlEscape(String(cnt))}`)
          .join(" / ");
        return `
          <tr>
            <td style="padding:0.35rem 0.45rem;border-bottom:1px solid var(--border);font-weight:700;">#${idx + 1}</td>
            <td style="padding:0.35rem 0.45rem;border-bottom:1px solid var(--border);"><code>${xmlEscape(it.target_id)}</code> ${xmlEscape(label)}</td>
            <td style="padding:0.35rem 0.45rem;border-bottom:1px solid var(--border);">計 <strong>${xmlEscape(String(it.total_signals))}</strong>件（支援士 ${xmlEscape(String(it.riss_signals))}件）</td>
            <td style="padding:0.35rem 0.45rem;border-bottom:1px solid var(--border);font-size:0.75rem;color:var(--text-sub);">${breakdown}</td>
          </tr>`;
      })
      .join("");

    board.innerHTML = `
      <div style="font-size:0.8rem;font-weight:700;margin-bottom:0.4rem;">
        全国の優先改善ランキング（累計 ${xmlEscape(String(cachedPdcaBacklog.total_signals))} 件・登録セキスペ優先集計）
      </div>
      <div style="overflow-x:auto;">
        <table style="width:100%;border-collapse:collapse;font-size:0.78rem;">
          <thead>
            <tr style="background:var(--bg-subtle);text-align:left;">
              <th style="padding:0.35rem 0.45rem;">順位</th>
              <th style="padding:0.35rem 0.45rem;">対象項目</th>
              <th style="padding:0.35rem 0.45rem;">件数</th>
              <th style="padding:0.35rem 0.45rem;">内訳</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>`;
  }

  function updateRissZoomProgress(steps) {
    const el = document.getElementById("riss-zoom-progress");
    if (!el) return;
    const list = steps || buildZoomLiveCheckSteps(getActiveRissState());
    const checkedCount = list.filter((s) => Boolean(rissZoomChecks[s.id])).length;
    el.textContent = `確認済 ${checkedCount} / ${list.length}`;
    el.className = `linter-pill ${checkedCount === list.length ? "ok" : "warn"}`;
  }

  function toggleAllZoomChecks() {
    const steps = buildZoomLiveCheckSteps(getActiveRissState());
    const allChecked = steps.every((s) => Boolean(rissZoomChecks[s.id]));
    steps.forEach((s) => {
      rissZoomChecks[s.id] = !allChecked;
    });
    renderRissPage();
    notify(!allChecked ? "Zoom実画面チェック項目（6点）をすべて確認済にしました。" : "チェックを解除しました。");
  }

  function loadRissDemoCase() {
    const demo = defaultState();
    demo.isSampleData = true;
    demo.diagnosticStarted = true;
    demo.env.serverInfra = "ONPREM_SERVER";
    demo.env.networkBoundary = "UTM_MANAGED";
    demo.company.org_name = "大和精密パーツ株式会社（デモ案件）";
    demo.company.industry = "AUTO_TRANSPORT";
    demo.company.employee_band = "51-100";
    demo.company.supply_tier = "TIER_1";
    demo.company.region_block = "CHUBU";
    demo.company.router_maker = "Fortinet";
    demo.company.router_model = "FortiGate 60F";
    demo.company.pc_count_1 = "62";
    DATA.star3.rules.forEach((r) => {
      demo.criterionDone[r.criterionId] = true;
    });
    ["3-1-1-2", "7-1-1-2", "6-1-1-4", "4-2-2-3"].forEach((cid) => {
      demo.criterionDone[cid] = false;
    });
    demo.customAnswers["4-1-3-1"] = "実施している";

    rissLoadedState = demo;
    rissLoadedSourceLabel = "demo_yamato_parts.scs-draft.json（サンプル案件）";
    rissZoomChecks = {};
    rissOpenedFromBuyer = false;
    rissCriteriaFilter = "ISSUES_OR_NA";
    window.navigatePage("riss");
    notify("要確認項目付きのサンプル企業データを支援士用画面に読み込みました。");
  }

  function renderRissPage() {
    const target = getActiveRissState();
    normalizeCompanyTelemetryAttrs(target.company);
    const linter = evaluateRissPreAuditLinter(target);
    const stats = linter.stats;
    const c = target.company || {};
    const indName = INDUSTRY_LABELS[c.industry] || c.industry;

    const retBar = document.getElementById("riss-buyer-return-bar");
    if (retBar) {
      if (rissOpenedFromBuyer && buyerCohortItems.length > 0) {
        retBar.style.display = "flex";
        retBar.innerHTML =
          `<span>📊 <strong>発注元の一括集計</strong>から取引先「<strong>${xmlEscape(c.org_name || "名称未設定")}</strong>」の回答詳細を表示中</span>` +
          `<button type="button" class="btn btn-primary btn-sm" data-action="return-to-buyer">← 発注元の一括集計一覧へ戻る</button>`;
      } else {
        retBar.style.display = "none";
        retBar.innerHTML = "";
      }
    }

    const sumEl = document.getElementById("riss-target-summary");
    if (sumEl) {
      const srcText = rissLoadedState
        ? `読込ファイル：${rissLoadedSourceLabel}`
        : "現在このブラウザで入力中の企業データ";
      sumEl.innerHTML =
        `<strong>対象組織：${xmlEscape(c.org_name || "未入力")}</strong>（${xmlEscape(indName)} ／ 従業員 ${xmlEscape(c.employee_band)}名 ／ 達成率 <strong>${xmlEscape(String(stats.pct))}%</strong> [${stats.totalCleared}/${stats.totalApplicable}基準・免除${stats.totalNa}]） — <em>${xmlEscape(srcText)}</em>`;
    }

    const dateInp = document.getElementById("riss-date-input");
    if (dateInp && !dateInp.value) {
      dateInp.value = isoDateStr();
    }
    const affInp = document.getElementById("riss-affiliation-input");
    if (affInp && !affInp.value) {
      affInp.value = c.riss_affiliation === "社内" ? "社内" : "社外";
    }
    const invInp = document.getElementById("riss-involvement-input");
    if (invInp && !invInp.value) {
      invInp.value = c.riss_involvement === "関与あり" ? "関与あり" : "関与なし";
    }

    const linterBox = document.getElementById("riss-linter-box");
    if (linterBox) {
      if (linter.items.length === 0) {
        linterBox.innerHTML = `
          <div style="padding:0.7rem;background:#dcfce7;border:1px solid #86efac;border-radius:6px;font-size:0.82rem;color:#166534;">
            <span class="linter-pill ok">PASS</span>
            <strong>要確認項目 0 件（すべてクリア）：</strong>全対象基準の完了・法人番号（13桁）・法人ドメイン・点検日（1年以内）・回答文具体性のすべてで形式上の不備は見つかりませんでした。右の30分Zoom画面確認へ進んでください。
          </div>`;
      } else {
        linterBox.innerHTML = linter.items
          .map(
            (it) => `
            <div style="padding:0.55rem 0.65rem;margin-bottom:0.45rem;background:#ffffff;border:1px solid var(--border);border-radius:6px;font-size:0.8rem;">
              <div>
                <span class="linter-pill ${it.severity === "err" ? "err" : "warn"}">${it.severity === "err" ? "要是正" : "要確認"}</span>
                <strong>${xmlEscape(it.title)}</strong>
              </div>
              <div style="margin-top:0.22rem;color:var(--text-sub);font-size:0.77rem;">${xmlEscape(it.detail)}</div>
            </div>`
          )
          .join("");
      }
    }

    const zoomBox = document.getElementById("riss-zoom-guide");
    const steps = buildZoomLiveCheckSteps(target);
    updateRissZoomProgress(steps);
    if (zoomBox) {
      zoomBox.innerHTML = steps
        .map((st) => {
          const checked = Boolean(rissZoomChecks[st.id]);
          return `
            <label class="zoom-check-item" style="cursor:pointer;">
              <input type="checkbox" data-zoom-chk="${xmlEscape(st.id)}" ${checked ? "checked" : ""} style="margin-top:0.2rem;width:17px;height:17px;accent-color:var(--accent);flex-shrink:0;" />
              <div>
                <div><span class="linter-pill ok">${xmlEscape(st.slot)}</span><strong>${xmlEscape(st.title)}</strong></div>
                <div style="color:var(--text-sub);font-size:0.77rem;margin-top:0.18rem;">${xmlEscape(st.detail)}</div>
              </div>
            </label>`;
        })
        .join("");

      zoomBox.querySelectorAll("[data-zoom-chk]").forEach((chk) => {
        chk.addEventListener("change", () => {
          rissZoomChecks[chk.dataset.zoomChk] = chk.checked;
          updateRissZoomProgress(steps);
        });
      });
    }

    document.querySelectorAll("[data-rfilter]").forEach((b) => {
      b.classList.toggle("active", b.dataset.rfilter === rissCriteriaFilter);
    });

    const critBox = document.getElementById("riss-criteria-overview");
    if (critBox) {
      const filteredRules = DATA.star3.rules.filter((r) => {
        const na = getCriterionNaInfoFor(target, r.criterionId);
        const done = Boolean(target.criterionDone[r.criterionId]);
        if (rissCriteriaFilter === "ALL") return true;
        if (rissCriteriaFilter === "NA_ONLY") return na.isNa;
        if (rissCriteriaFilter === "GAP_ONLY") return !na.isNa && !done;
        return na.isNa || !done;
      });
      if (filteredRules.length === 0) {
        critBox.innerHTML = `<div style="padding:0.75rem;font-size:0.82rem;color:var(--text-sub);">選択中の絞り込み条件に該当する評価基準はありません（全81基準を見るには「全81基準を表示」タブを選んでください）。</div>`;
      } else {
        const rows = filteredRules
          .map((r) => {
            const na = getCriterionNaInfoFor(target, r.criterionId);
            const done = Boolean(target.criterionDone[r.criterionId]);
            const ans = na.isNa ? `【対象外】${na.reason}` : resolveCriterionAnswersFor(target, r).join(" ／ ");
            const statusLabel = na.isNa ? "対象外" : done ? "適合" : "未完了";
            const pillCls = na.isNa ? "warn" : done ? "ok" : "err";
            return `
              <tr>
                <td style="padding:0.35rem 0.45rem;border-bottom:1px solid var(--border);white-space:nowrap;"><code>${xmlEscape(r.criterionId)}</code></td>
                <td style="padding:0.35rem 0.45rem;border-bottom:1px solid var(--border);">${xmlEscape(r.requirementName)}</td>
                <td style="padding:0.35rem 0.45rem;border-bottom:1px solid var(--border);white-space:nowrap;"><span class="linter-pill ${pillCls}">${statusLabel}</span></td>
                <td style="padding:0.35rem 0.45rem;border-bottom:1px solid var(--border);font-size:0.76rem;color:var(--text-sub);">${xmlEscape(ans)}</td>
              </tr>`;
          })
          .join("");
        critBox.innerHTML = `
          <table style="width:100%;border-collapse:collapse;font-size:0.79rem;">
            <thead>
              <tr style="background:var(--bg-subtle);text-align:left;">
                <th style="padding:0.4rem;">基準ID</th>
                <th style="padding:0.4rem;">要求事項</th>
                <th style="padding:0.4rem;">判定</th>
                <th style="padding:0.4rem;">回答欄・対象外理由</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>`;
      }
    }

    const rissStatusEl = document.getElementById("side-riss-status");
    if (rissStatusEl) {
      rissStatusEl.innerHTML =
        `<strong>🛡️ 登録セキスペ確認モード</strong>` +
        `対象：${xmlEscape((c && c.org_name) || "未入力")}<br/>` +
        `達成率 <strong>${stats.pct}%</strong> ／ 要確認 <strong>${linter.items.length}件</strong>`;
    }

    const idSel = document.getElementById("pdca-target-id");
    if (idSel && idSel.options.length === 0) {
      populatePdcaTargetOptions();
    }
    renderPdcaBacklogBoard();
  }

  function readRissReviewerInputs() {
    const rName = String((document.getElementById("riss-name-input") || {}).value || "").trim();
    const rReg = String((document.getElementById("riss-regno-input") || {}).value || "").trim();
    const rAffRaw = String((document.getElementById("riss-affiliation-input") || {}).value || "社外").trim();
    const rInvRaw = String((document.getElementById("riss-involvement-input") || {}).value || "関与なし").trim();
    const rDate = String((document.getElementById("riss-date-input") || {}).value || isoDateStr()).trim();
    const rComment = String((document.getElementById("riss-comment-input") || {}).value || "").trim();
    return {
      name: rName,
      expertId: rReg,
      affiliation: rAffRaw === "社内" ? "社内" : "社外",
      involvement: rInvRaw === "関与あり" ? "関与あり" : "関与なし",
      date: rDate,
      comment: rComment
    };
  }

  window.downloadRissSignedXlsx = function () {
    const rev = readRissReviewerInputs();
    if (!rev.name || !rev.expertId) {
      notify("確認責任者の「氏名」および「SCSセキュリティ専門家ID（または資格・登録番号）」を入力してください。");
      return;
    }

    const target = JSON.parse(JSON.stringify(getActiveRissState()));
    target.company.riss_reviewer_name = rev.name;
    target.company.riss_expert_id = rev.expertId;
    target.company.riss_affiliation = rev.affiliation;
    target.company.riss_involvement = rev.involvement;
    target.company.riss_confirm_date = rev.date;
    const bytes = buildOfficialXlsxBytes(target, {
      name: rev.name,
      expertId: rev.expertId,
      date: rev.date
    });
    const blob = new Blob([bytes], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
    triggerBlobDownload(blob, `SCS-410AP_確認責任者記名済_${target.company.org_name || "評価対象組織"}.xlsx`);
    notify("確認責任者記名済のアセスメントシート（.xlsx）を出力しました。続けて「記名済みの返却ファイル (.json)」も保存して企業へお送りください。");
    sendTelemetryIfConsented("RISS_REVIEW_DONE", target, false).catch(() => {});
  };

  window.exportRissSignedHandoff = async function () {
    const rev = readRissReviewerInputs();
    if (!rev.name || !rev.expertId) {
      notify("確認責任者の「氏名」および「SCSセキュリティ専門家ID（または資格・登録番号）」を入力してください。");
      return;
    }
    try {
      const target = JSON.parse(JSON.stringify(getActiveRissState()));
      target.company.riss_reviewer_name = rev.name;
      target.company.riss_expert_id = rev.expertId;
      target.company.riss_affiliation = rev.affiliation;
      target.company.riss_involvement = rev.involvement;
      target.company.riss_confirm_date = rev.date;
      const pf = evaluateHandoffPreflightFor(target);
      const pkgType = pf.allPassed ? "CERTIFICATION_HANDOFF" : "LOCAL_DRAFT";
      const pkg = await buildHandoffPackageFor(target, pkgType);
      const jsonText = JSON.stringify(pkg, null, 2);
      const blob = new Blob([jsonText], { type: "application/json;charset=utf-8" });
      triggerBlobDownload(blob, `SCS_確認責任者記名済_${target.company.org_name || "評価対象組織"}_${rev.date}.scs-handoff.json`);
      notify("記名済みの返却ファイル（.json）を保存しました。企業様がSTEP 5で読み込むと様式-1へ自動転記されます。");
    } catch (err) {
      notify(err && err.message ? err.message : "返却ファイルの出力に失敗しました。");
    }
  };

  window.printRissRecordPdf = function () {
    const target = getActiveRissState();
    const linter = evaluateRissPreAuditLinter(target);
    const steps = buildZoomLiveCheckSteps(target);
    const rev = readRissReviewerInputs();

    const rName = rev.name || "（未記入）";
    const rReg = rev.expertId || "（未記入）";
    const rDate = rev.date || isoDateStr();
    const rDeadline = calcOneMonthLaterSlash(rDate);
    const rComment = rev.comment || "特記事項なし";
    const c = target.company || {};
    const vars = buildTemplateVarsFor(target);

    const stepRows = steps
      .map((st) => {
        const chk = rissZoomChecks[st.id] ? "☑ 確認済" : "☐ 未チェック";
        return `<tr><td>${xmlEscape(st.slot)}</td><td>${xmlEscape(st.title)}</td><td>${chk}</td></tr>`;
      })
      .join("");

    const linterSummary =
      linter.items.length === 0
        ? "自動チェック指摘 0 件（全形式チェック適合）"
        : linter.items.map((i) => `[${xmlEscape(i.code)}] ${xmlEscape(i.title)}`).join(" ／ ");

    const printEl = document.getElementById("print-only-container");
    printEl.innerHTML = `
      <div>
        <h1>SCS評価制度（★3）妥当性確認実施記録票</h1>
        <p>本書はSCS-410（自己評価・妥当性確認ガイド）に基づき、確認責任者が実施した妥当性確認の記録（双方控え）です。</p>
        <table>
          <tbody>
            <tr><th style="width:28%;">評価対象組織名</th><td>${xmlEscape(c.org_name || "")}（法人番号：${xmlEscape(c.corporate_number || "")}）</td></tr>
            <tr><th>適用範囲</th><td>${xmlEscape(vars.scope_summary || "")}</td></tr>
            <tr><th>基準達成状況</th><td>適用対象 ${linter.stats.totalApplicable} 基準中 ${linter.stats.totalCleared} 基準適合（対象外 ${linter.stats.totalNa} 基準）</td></tr>
            <tr><th>確認責任者 氏名</th><td>${xmlEscape(rName)}</td></tr>
            <tr><th>SCSセキュリティ専門家ID／資格番号</th><td>${xmlEscape(rReg)}（※当事者間にて台帳・IPA検索サービス等で確認）</td></tr>
            <tr><th>社内／社外・関与の有無</th><td>${xmlEscape(rev.affiliation)} ／ 構築・運用への関与：${xmlEscape(rev.involvement)}</td></tr>
            <tr><th>確認完了日</th><td>${xmlEscape(formatSlashDate(rDate))}</td></tr>
            <tr><th>自動チェック結果</th><td>${linterSummary}</td></tr>
            <tr><th>確認所見・特記事項</th><td>${xmlEscape(rComment)}</td></tr>
          </tbody>
        </table>
        <h2>企業様向け：IPA申請「様式-1 ハッシュ値報告書（★3）」転記用控え</h2>
        <table>
          <tbody>
            <tr><th style="width:30%;">★３確認責任者氏名</th><td>${xmlEscape(rName)}</td></tr>
            <tr><th>SCSセキュリティ専門家ID</th><td>${xmlEscape(rReg)}</td></tr>
            <tr><th>社内／社外</th><td>${xmlEscape(rev.affiliation)}</td></tr>
            <tr><th>構築・運用への関与</th><td>${xmlEscape(rev.involvement)}</td></tr>
            <tr><th>申請期限の目安（確認日から1か月以内）</th><td>${xmlEscape(rDeadline)} まで</td></tr>
          </tbody>
        </table>
        <h2>実画面・書面確認チェックリスト実施状況</h2>
        <table>
          <thead><tr><th style="width:16%;">目安時間</th><th>確認項目</th><th style="width:18%;">確認状態</th></tr></thead>
          <tbody>${stepRows}</tbody>
        </table>
      </div>`;
    notify("妥当性確認実施記録票の印刷・PDF保存画面を開きます。");
    setTimeout(() => window.print(), 120);
  };

  window.submitPdcaSignal = async function () {
    const statusEl = document.getElementById("pdca-submit-status");
    if (state.offlineMode) {
      const msg = "通信停止モード中のため送信できません。保護仕様または上部バーで制限を解除してください。";
      if (statusEl) statusEl.textContent = msg;
      notify(msg);
      return null;
    }
    if (!state.telemetryConsent) {
      const msg = "送信するには右の「ベンチマーク・集合知連携を有効化」ボタンを押してください。";
      if (statusEl) statusEl.textContent = msg;
      notify(msg);
      return null;
    }
    if (typeof fetch !== "function") return null;

    const target_type = (document.getElementById("pdca-target-type") || {}).value || "CRITERION";
    const target_id = (document.getElementById("pdca-target-id") || {}).value || "4-1-1-1";
    const signal_code = (document.getElementById("pdca-signal-code") || {}).value || "COMMON_FAKE_POINT";
    const actor_role = (document.getElementById("pdca-actor-role") || {}).value || "RISS";
    const review_duration_band = (document.getElementById("pdca-duration-band") || {}).value || "15_30M";
    const noteInp = document.getElementById("pdca-note-input");
    const note = String((noteInp && noteInp.value) || "").trim();

    const payload = {
      consentConfirmed: true,
      target_type,
      target_id,
      signal_code,
      actor_role,
      review_duration_band,
      note
    };

    try {
      if (statusEl) statusEl.textContent = "スパム防止確認・送信中...";
      const canonicalJson = JSON.stringify(payload);
      const powNonce = await solvePowBrowser("pdca", canonicalJson, 12);
      const resp = await fetch(`${TELEMETRY_API_BASE}/api/v3/pdca`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payload, powNonce })
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        throw new Error((data && data.message) || "改善フィードバックの送信に失敗しました。");
      }
      if (noteInp) noteInp.value = "";
      cachedPdcaBacklog = data.backlog || null;
      renderPdcaBacklogBoard();
      if (statusEl) statusEl.textContent = "✓ 送信完了！全国の改善ランキングへ即時反映されました。";
      notify("改善フィードバックを記録しました。ご協力ありがとうございます！");
      return cachedPdcaBacklog;
    } catch (err) {
      const m = err && err.message ? err.message : "改善フィードバック送信エラーが発生しました。";
      if (statusEl) statusEl.textContent = m;
      notify(m);
      return null;
    }
  };

  window.fetchPdcaBacklog = async function () {
    if (state.offlineMode) {
      notify("通信停止モード中のため外部通信を行いません。");
      renderPdcaBacklogBoard();
      return null;
    }
    if (typeof fetch !== "function") return null;
    const resp = await fetch(`${TELEMETRY_API_BASE}/api/v3/pdca/backlog`, { method: "GET" });
    const data = await resp.json();
    if (!resp.ok || !data.ok) {
      throw new Error((data && data.message) || "改善ランキングの取得に失敗しました。");
    }
    cachedPdcaBacklog = data.backlog || null;
    renderPdcaBacklogBoard();
    return cachedPdcaBacklog;
  };

  // =========================================================================
  // v3.0 Mode 3: 発注元（複数社ファイル）端末内一括集計
  // =========================================================================
  function upsertBuyerCohortEntry(fileName, mergedState, pkgType, readyFlag) {
    normalizeCompanyTelemetryAttrs(mergedState.company);
    const stats = computeStatsFor(mergedState);
    const linter = evaluateRissPreAuditLinter(mergedState);
    const gaps = computeGapListsFor(mergedState);
    const entry = {
      fileName,
      pkgType: pkgType || "LOCAL_DRAFT",
      ready: Boolean(readyFlag),
      state: mergedState,
      stats,
      linter,
      remainingGapIds: gaps.remainingGapIds
    };
    const key = `${mergedState.company.org_name}::${mergedState.company.corporate_number}`;
    const existingIdx = buyerCohortItems.findIndex(
      (x) => `${x.state.company.org_name}::${x.state.company.corporate_number}` === key
    );
    if (existingIdx >= 0) buyerCohortItems[existingIdx] = entry;
    else buyerCohortItems.push(entry);
  }

  window.loadDemoBuyerCohort = function () {
    buyerCohortItems = [];

    // Supplier 1: 100% ready Metal Machining Tier 1
    const s1 = defaultState();
    s1.diagnosticStarted = true;
    s1.isSampleData = true;
    s1.company.org_name = "株式会社サンプル精機工業（デモ1）";
    s1.company.industry = "MACHINERY_METAL";
    s1.company.employee_band = "21-50";
    s1.company.supply_tier = "TIER_1";
    DATA.star3.rules.forEach((r) => {
      s1.criterionDone[r.criterionId] = true;
    });
    upsertBuyerCohortEntry("demo_supplier_01.scs-handoff.json", s1, "CERTIFICATION_HANDOFF", true);

    // Supplier 2: ~85% Electronics Tier 1 (missing backup & drill)
    const s2 = defaultState();
    s2.diagnosticStarted = true;
    s2.isSampleData = true;
    s2.company.org_name = "東都電子デバイス株式会社（デモ2）";
    s2.company.industry = "ELECTRONICS_PRECISION";
    s2.company.employee_band = "51-100";
    s2.company.supply_tier = "TIER_1";
    DATA.star3.rules.forEach((r) => {
      s2.criterionDone[r.criterionId] = true;
    });
    ["7-1-1-1", "7-1-1-2", "6-1-1-4", "4-2-2-3"].forEach((cid) => {
      s2.criterionDone[cid] = false;
    });
    upsertBuyerCohortEntry("demo_supplier_02.scs-draft.json", s2, "LOCAL_DRAFT", false);

    // Supplier 3: ~68% Logistics Tier 2
    const s3 = defaultState();
    s3.diagnosticStarted = true;
    s3.company.org_name = "関東ロジスティクス倉庫株式会社（デモ3）";
    s3.company.industry = "LOGISTICS_WAREHOUSE";
    s3.company.employee_band = "11-20";
    s3.company.supply_tier = "TIER_2_PLUS";
    DATA.actionClusters.forEach((cl) => {
      const done = ["CL-01", "CL-03", "CL-05", "CL-09", "CL-10", "CL-11"].includes(cl.clusterId);
      cl.criteriaIds.forEach((cid) => {
        s3.criterionDone[cid] = done;
      });
    });
    s3.isSampleData = true;
    upsertBuyerCohortEntry("demo_supplier_03.scs-draft.json", s3, "LOCAL_DRAFT", false);

    renderBuyerPage();
    notify("3社のサンプル取引先データを端末内で一括集計しました（外部送信ゼロ）。");
  };

  window.clearBuyerCohort = function () {
    buyerCohortItems = [];
    renderBuyerPage();
    notify("取引先集計一覧をクリアしました。");
  };

  function openBuyerDemo() {
    window.loadDemoBuyerCohort();
    window.navigatePage("buyer");
  }

  function inspectBuyerCohortItem(idx) {
    const item = buyerCohortItems[idx];
    if (!item) return;
    rissLoadedState = item.state;
    rissLoadedSourceLabel = item.fileName;
    rissZoomChecks = {};
    rissOpenedFromBuyer = true;
    window.navigatePage("riss");
    notify(`「${item.state.company.org_name || "取引先"}」の回答詳細を開きました（上部のボタンから一括集計一覧へ戻れます）。`);
  }

  function returnToBuyerCohort() {
    rissOpenedFromBuyer = false;
    window.navigatePage("buyer");
  }

  function renderBuyerPage() {
    const sumEl = document.getElementById("buyer-cohort-summary");
    const tblEl = document.getElementById("buyer-cohort-table");
    const buyerStatusEl = document.getElementById("side-buyer-status");
    if (buyerStatusEl) {
      if (buyerCohortItems.length === 0) {
        buyerStatusEl.innerHTML =
          `<strong>📊 発注元・調達モード</strong>取引先案内から複数社一括集計・全国統計比較まで端末内のみで完結。`;
      } else {
        const bAvg = Math.round(buyerCohortItems.reduce((a, x) => a + x.stats.pct, 0) / buyerCohortItems.length);
        const bReady = buyerCohortItems.filter((x) => x.stats.remainingGaps === 0).length;
        buyerStatusEl.innerHTML =
          `<strong>📊 集計中：${buyerCohortItems.length} 社</strong>` +
          `平均達成率 <strong>${bAvg}%</strong> ／ 全基準完了 <strong>${bReady}社</strong>`;
      }
    }
    document.querySelectorAll("[data-bfilter]").forEach((b) => {
      b.classList.toggle("active", b.dataset.bfilter === buyerTriageFilter);
    });
    renderBenchmarkBoxes();
    if (!sumEl || !tblEl) return;

    if (buyerCohortItems.length === 0) {
      sumEl.innerHTML = "";
      tblEl.innerHTML = `
        <div style="font-size:0.82rem;color:var(--text-sub);">
          取引先から回収した共有ファイル（<code>.json</code>）をまとめて選択するか、「🧪 3社サンプルで集計を試す」を押してください。
        </div>`;
      return;
    }

    const count = buyerCohortItems.length;
    const avgPct = Math.round(buyerCohortItems.reduce((acc, x) => acc + x.stats.pct, 0) / count);
    const readyCount = buyerCohortItems.filter((x) => x.stats.remainingGaps === 0).length;
    const gapFreq = {};
    buyerCohortItems.forEach((item) => {
      item.remainingGapIds.forEach((cid) => {
        gapFreq[cid] = (gapFreq[cid] || 0) + 1;
      });
    });
    const topBottlenecks = Object.entries(gapFreq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([cid, cnt]) => {
        const r = rulesById[cid];
        return `[${xmlEscape(cid)}] ${xmlEscape(r ? r.requirementName : cid)} (${cnt}社未達)`;
      });

    sumEl.innerHTML = `
      <div class="stat-kpi-row">
        <div class="stat-kpi-card">
          <div class="stat-kpi-num">${count} 社</div>
          <div class="stat-kpi-lbl">読み込み取引先数</div>
        </div>
        <div class="stat-kpi-card">
          <div class="stat-kpi-num">${avgPct}%</div>
          <div class="stat-kpi-lbl">取引先の平均達成率</div>
        </div>
        <div class="stat-kpi-card">
          <div class="stat-kpi-num">${readyCount} / ${count} 社</div>
          <div class="stat-kpi-lbl">★3全基準完了社数</div>
        </div>
      </div>
      <div style="font-size:0.79rem;color:var(--text-sub);margin-bottom:0.4rem;">
        <strong>取引先全体の未達ボトルネック上位：</strong>
        ${topBottlenecks.length > 0 ? topBottlenecks.join(" ／ ") : "全社すべての適用基準をクリアしています"}
      </div>`;

    const indexedItems = buyerCohortItems
      .map((item, origIdx) => ({ item, origIdx }))
      .filter(({ item }) => {
        const isReady = item.stats.remainingGaps === 0 && item.linter.items.length === 0;
        if (buyerTriageFilter === "READY") return item.stats.remainingGaps === 0;
        if (buyerTriageFilter === "NEEDS_FOLLOWUP") return !isReady;
        return true;
      });

    if (indexedItems.length === 0) {
      tblEl.innerHTML = `<div style="padding:0.75rem;font-size:0.82rem;color:var(--text-sub);">選択中の絞り込み条件に該当する取引先はありません。</div>`;
      return;
    }

    const rowsHtml = indexedItems
      .map(({ item, origIdx }) => {
        const c = item.state.company || {};
        const ind = INDUSTRY_LABELS[c.industry] || c.industry;
        const warnCnt = item.linter.items.length;
        return `
          <tr>
            <td style="padding:0.45rem;border-bottom:1px solid var(--border);font-weight:700;">${xmlEscape(c.org_name || "名称未設定")}</td>
            <td style="padding:0.45rem;border-bottom:1px solid var(--border);">${xmlEscape(ind)}（${xmlEscape(c.employee_band)}名）</td>
            <td style="padding:0.45rem;border-bottom:1px solid var(--border);"><strong>${item.stats.pct}%</strong>（${item.stats.totalCleared}/${item.stats.totalApplicable}・免除${item.stats.totalNa}）</td>
            <td style="padding:0.45rem;border-bottom:1px solid var(--border);">
              <span class="linter-pill ${item.stats.remainingGaps === 0 ? "ok" : "warn"}">
                ${item.stats.remainingGaps === 0 ? "全基準完了" : `残 ${item.stats.remainingGaps} 基準`}
              </span>
              ${warnCnt > 0 ? `<span class="linter-pill warn">要確認 ${warnCnt}件</span>` : ""}
            </td>
            <td style="padding:0.45rem;border-bottom:1px solid var(--border);">
              <button type="button" class="btn btn-sm" data-buyer-inspect="${origIdx}">詳細確認</button>
            </td>
          </tr>`;
      })
      .join("");

    tblEl.innerHTML = `
      <table style="width:100%;border-collapse:collapse;font-size:0.8rem;background:#ffffff;">
        <thead>
          <tr style="background:var(--bg-subtle);text-align:left;">
            <th style="padding:0.45rem;">取引先法人名（端末内のみ）</th>
            <th style="padding:0.45rem;">業種・規模</th>
            <th style="padding:0.45rem;">★3達成率</th>
            <th style="padding:0.45rem;">進捗・要確認事項</th>
            <th style="padding:0.45rem;">詳細確認</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>`;

    tblEl.querySelectorAll("[data-buyer-inspect]").forEach((btn) => {
      btn.addEventListener("click", () => {
        inspectBuyerCohortItem(parseInt(btn.dataset.buyerInspect, 10));
      });
    });
  }

  window.exportBuyerCohortCsv = function () {
    if (buyerCohortItems.length === 0) {
      notify("先に取引先の .json ファイルを読み込むか、3社サンプルを読み込んでください。");
      return;
    }
    const header = [
      "法人名", "法人番号", "業種区分", "従業員規模帯", "SC階層", "達成率(%)",
      "完了基準数", "適用基準数", "対象外基準数", "残ギャップ数", "点検実施日", "要確認フラグ", "未達基準ID"
    ];
    const rows = [header.map(csvCell).join(",")];
    buyerCohortItems.forEach((item) => {
      const c = item.state.company || {};
      rows.push(
        [
          c.org_name || "",
          c.corporate_number || "",
          INDUSTRY_LABELS[c.industry] || c.industry || "",
          c.employee_band || "",
          c.supply_tier || "",
          String(item.stats.pct),
          String(item.stats.totalCleared),
          String(item.stats.totalApplicable),
          String(item.stats.totalNa),
          String(item.stats.remainingGaps),
          c.last_inspection_date || "",
          item.linter.flags.join("|"),
          item.remainingGapIds.join("|")
        ]
          .map(csvCell)
          .join(",")
      );
    });
    const blob = new Blob(["\uFEFF" + rows.join("\r\n")], { type: "text/csv;charset=utf-8" });
    triggerBlobDownload(blob, `SCS_取引先セキュリティ対策一括集計_${isoDateStr()}.csv`);
    notify("取引先一括集計CSVを保存しました。");
  };

  // =========================================================================
  // v3.1: 5 Stakeholder Collaboration Documents & Modal Helpers
  // =========================================================================
  function getPublicSiteUrl() {
    if (
      typeof window !== "undefined" &&
      window.location &&
      (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
    ) {
      return `${window.location.origin}${window.location.pathname}`;
    }
    return "https://scs-hyoka.com/";
  }

  function buildExecutiveBriefingText(targetState) {
    const st = targetState || state;
    const c = st.company || {};
    const stats = computeStatsFor(st);
    const nba = computeNextBestActionFor(st);
    const indLabel = INDUSTRY_LABELS[c.industry] || c.industry || "一般";
    const lines = [
      `【経産省SCS評価制度（★3）現状報告・推進稟議メモ】`,
      `作成日：${todayStr()}`,
      `対象組織：${c.org_name || "（未入力）"}（${indLabel} ／ 従業員帯：${c.employee_band || "—"}名）`,
      ``,
      `1. 現在の達成状況（簡易チェック結果）`,
      `・総合達成率：${stats.pct}%（適用対象 ${stats.totalApplicable} 基準中 ${stats.totalCleared} 基準完了 ／ IT環境に基づき ${stats.totalNa} 基準を自動免除）`,
      `・内訳の残課題：社内規程・台帳 ${stats.gapPolicy}基準 ／ 技術設定 ${stats.gapTech}基準 ／ 点検・訓練記録 ${stats.gapDrill}基準`,
      ``,
      `2. 業界・全国ベンチマークとの比較`
    ];

    if (!state.offlineMode && cachedBenchmarks) {
      const b = cachedBenchmarks;
      const indBucket = b.industry_readiness_k_safe && b.industry_readiness_k_safe[c.industry];
      const diff = stats.pct - Number(b.avg_readiness_pct || 0);
      lines.push(
        `・全国平均達成率：${b.avg_readiness_pct}%（n=${b.total_samples}件 ／ 自社との差：${diff >= 0 ? "+" : ""}${diff}pt）`
      );
      if (indBucket) {
        lines.push(`・同業種（${indLabel}）平均：${indBucket.avgReadinessPct}%（n=${indBucket.sampleCount}件）`);
      } else {
        lines.push(`・同業種（${indLabel}）平均：k-匿名性保護（5件未満）のため全国平均を参照中`);
      }
    } else if (state.offlineMode) {
      lines.push(`・通信停止モード中のため業界平均は非挿入（解除すると自動で比較数値を挿入できます）`);
    } else {
      lines.push(`・（匿名ベンチマーク同期を実行すると、ここに全国・同業種平均との比較数値が自動挿入されます）`);
    }

    lines.push(
      ``,
      `3. 今後の最短推進ステップ（コンサル外注費を抑制した自走プラン）`,
      `・最優先の次の1手：${nba.title}`,
      `・① 無料ツールで標準5大規程・台帳（Word/PDF）および公式Excel（SCS-410AP.xlsx）を作成`,
      `・② IT保守業者へ未完了の設定項目をメールで一括確認・設定`,
      `・③ 情報処理安全確保支援士（登録セキスペ）による30分Zoom実査・記名確認を経て申請`,
      ``,
      `4. 想定スケジュール・公的登録料の目安`,
      `・受付開始目安：2027年3月（IPA申請窓口）`,
      `・公的登録料：年20,000円（2028年3月末までの特例割引：10,000円）`,
      `・使用ツール：SCS評価ドットコム（登録不要・無料・社名外部送信ゼロ）`,
      `  ${getPublicSiteUrl()}`
    );
    return lines.join("\n");
  }

  function buildVendorRequestMailText(targetState) {
    const st = targetState || state;
    const c = st.company || {};
    const env = st.env || {};
    const cloudName = CLOUD_LABELS[env.cloudSuite] || env.cloudSuite || "クラウドメール";
    const incompleteTech = DATA.actionClusters.filter((cl) => {
      if (cl.howType !== "TECH") return false;
      const activeIds = cl.criteriaIds.filter((cid) => !getCriterionNaInfoFor(st, cid).isNa);
      return activeIds.some((cid) => !st.criterionDone[cid]);
    });

    const itemsText =
      incompleteTech.length > 0
        ? incompleteTech
            .map((cl, i) => {
              const tag =
                st.clusterAnswers && st.clusterAnswers[cl.clusterId] === "UNKNOWN"
                  ? "【設定状況が不明なため確認希望】"
                  : "【設定・対応のご相談】";
              const note = cl.vendorMailNote ? `\n  確認内容：${cl.vendorMailNote}` : "";
              return `(${i + 1}) ${tag}${cl.title}（対象基準：${cl.criteriaIds.join(", ")}）${note}`;
            })
            .join("\n\n")
        : "※現在、未完了の技術設定項目はありません（念のため現在の設定状況の定期確認のみご依頼いたします）。";

    return [
      `件名：【ご確認・お見積り依頼】SCS評価制度（★3）に向けたIT設定状況の確認（${c.org_name || "弊社"}）`,
      ``,
      `${c.router_maintainer || c.it_vendor_name || "ご担当者"}様`,
      ``,
      `いつも大変お世話になっております。${c.org_name || "〇〇"}の${c.security_lead_name || "担当"}です。`,
      `取引先からの要請に伴い、経済産業省・IPA「サプライチェーン強化に向けたセキュリティ対策評価制度（SCS評価制度・★3）」への対応を進めております。`,
      ``,
      `つきましては、下記の弊社利用環境における設定状況（未対応項目）をご確認いただけますでしょうか。`,
      `有償対応が必要な箇所がございましたら、おおよそのお見積り・作業日程も併せてお知らせいただけますと幸いです。`,
      ``,
      `■ 現在の想定IT環境`,
      `・主要クラウド：${cloudName}`,
      `・境界ルータ／FW：${c.router_maker || "—"} ${c.router_model || "—"}`,
      `・対象PC台数目安：${c.pc_count_1 || "—"}台`,
      ``,
      `■ ご確認いただきたい項目（計 ${incompleteTech.length} 項目）`,
      itemsText,
      ``,
      `お忙しいところ恐れ入りますが、ご確認のほどよろしくお願い申し上げます。`,
      `--------------------------------------------------`,
      `${c.org_name || ""} ${c.security_dept_name || ""}`,
      `担当：${c.security_lead_name || ""} ／ 電話：${c.dept_phone || ""} ／ メール：${c.dept_email || ""}`
    ].join("\n");
  }

  function buildRissRequestMailText(targetState) {
    const st = targetState || state;
    const c = st.company || {};
    const stats = computeStatsFor(st);
    const siteUrl = getPublicSiteUrl();
    return [
      `件名：【妥当性確認のご相談】SCS評価制度（★3）確認責任者業務のお願い（${c.org_name || "弊社"}）`,
      ``,
      `〇〇先生（SCSセキュリティ専門家／情報処理安全確保支援士）`,
      ``,
      `いつも大変お世話になっております。${c.org_name || "〇〇"}の${c.security_lead_name || "担当"}です。`,
      `このたび経済産業省・IPA「SCS評価制度（★3）」の取得に向けて、自社の技術対策・社内規程5点・アセスメントシート（SCS-410AP.xlsx）の下準備を完了いたしました。`,
      ``,
      `■ 現在の準備状況`,
      `・対象組織：${c.org_name || "—"}（法人番号：${c.corporate_number || "—"}）`,
      `・★3評価基準クリア状況：${stats.totalCleared} / ${stats.totalApplicable} 基準（対象外免除 ${stats.totalNa} 基準）`,
      `・添付ファイル：① 共有ファイル（.scs-handoff.json） ② アセスメントシート（SCS-410AP.xlsx）`,
      ``,
      `■ ご確認・返却の簡単な手順`,
      `下記サイトの「支援士用画面」に添付の .scs-handoff.json をドロップしていただくと、チェック結果・30分Zoom確認リスト・記名済Excelおよび返却ファイル出力まで登録不要でご利用いただけます。`,
      `${siteUrl}`,
      ``,
      `30分〜1時間程度のZoom画面共有による実画面確認と記名のお見積り・候補日程をご教示いただけますでしょうか。`,
      `※IPA申請（様式-1）に記載する「SCSセキュリティ専門家ID」「構築・運用への関与有無」も併せてご教示いただけますと幸いです。`,
      `何卒よろしくお願い申し上げます。`
    ].join("\n");
  }

  function buildRissRemandMemoText(targetState) {
    const st = targetState || getActiveRissState();
    const c = st.company || {};
    const linter = evaluateRissPreAuditLinter(st);
    const gaps = computeGapListsFor(st);
    const steps = buildZoomLiveCheckSteps(st);
    const checkedCnt = steps.filter((s) => Boolean(rissZoomChecks[s.id])).length;
    const rev = readRissReviewerInputs();
    const rName = rev.name || "（確認責任者名）";
    const rReg = rev.expertId || "（専門家ID／登録番号）";
    const rDate = rev.date || isoDateStr();
    const rComment = rev.comment || "特記事項なし";

    const linterLines =
      linter.items.length > 0
        ? linter.items.map((it) => `・[${it.severity === "err" ? "要是正" : "要確認"}] ${it.title}\n  ${it.detail}`).join("\n")
        : "・自動チェック検出事項 0 件（形式上の不整合はありません）";

    return [
      `【SCS評価制度（★3）妥当性確認 結果・是正依頼（差戻し）メモ】`,
      `確認日：${rDate}`,
      `評価対象組織：${c.org_name || "（未入力）"}`,
      `確認責任者：${rName}（${rReg}）`,
      ``,
      `1. 確認サマリー`,
      `・基準クリア状況：${linter.stats.pct}%（${linter.stats.totalCleared} / ${linter.stats.totalApplicable} 基準適合・対象外免除 ${linter.stats.totalNa} 基準）`,
      `・Zoom実画面チェック進捗：${checkedCnt} / ${steps.length} 項目確認済`,
      ``,
      `2. 自動チェック検出事項（計 ${linter.items.length} 件）`,
      linterLines,
      ``,
      `3. 未完了の評価基準ID一覧`,
      gaps.remainingGapIds.length > 0 ? gaps.remainingGapIds.join(", ") : "なし（全対象基準完了）",
      ``,
      `4. 確認所見・ご対応いただきたい事項`,
      rComment,
      ``,
      `※上記項目を修正のうえ、改めて共有ファイル（.scs-handoff.json）をお送りください。`
    ].join("\n");
  }

  function buildBuyerInviteMailText() {
    const siteUrl = getPublicSiteUrl();
    return [
      `件名：【ご協力のお願い】SCS評価制度（★3）自己点検と現状把握ファイルご提出のご案内`,
      ``,
      `お取引先様各位`,
      ``,
      `平素より大変お世話になっております。〇〇株式会社 調達・情報システム担当でございます。`,
      `経済産業省・IPA「サプライチェーン強化に向けたセキュリティ対策評価制度（SCS評価制度・★3）」への準備状況を把握させていただくため、下記の無料ツールでのご回答・ファイルご提出にご協力をお願いいたします。`,
      ``,
      `※会員登録不要・完全無料です。貴社の会社名や規程本文が外部サイトに送信・保存されることはありません（端末内のみで完結します）。`,
      ``,
      `■ ご対応手順（目安：約10〜15分）`,
      `1. 下記URLを開き、「STEP 1：5分診断（全20問）」をご回答ください。`,
      `   ${siteUrl}`,
      `2. STEP 4の「提出・共有ファイルを保存する（.json）」ボタンからファイルを保存してください（作成途中のままでも構いません）。`,
      `3. 保存した .json ファイルを、本メールへの返信にて 20XX年XX月XX日 までにお送りください。`,
      ``,
      `ご不明な点がございましたら、本メール宛てにお気軽にお問い合わせください。`,
      `何卒ご理解・ご協力のほどよろしくお願い申し上げます。`
    ].join("\n");
  }

  function buildRissDiscoveryMailText(targetState) {
    const st = targetState || state;
    const c = st.company || {};
    const stats = computeStatsFor(st);
    const indLabel = INDUSTRY_LABELS[c.industry] || c.industry || "一般";
    const siteUrl = getPublicSiteUrl();
    return [
      `件名：【ご相談・お見積り依頼】SCS評価制度（★3）「作成済シートの30分確認・記名」のお願い（${c.org_name || "弊社"}）`,
      ``,
      `SCSセキュリティ専門家（情報処理安全確保支援士）〇〇様`,
      ``,
      `突然のご連絡失礼いたします。${c.org_name || "〇〇株式会社"}（${indLabel}・従業員 ${c.employee_band || "—"}名）の${c.security_lead_name || "担当"}と申します。`,
      `このたび経済産業省・IPA「SCS評価制度（★3）」の登録に向けて、社内で以下の準備を完了いたしました。`,
      ``,
      `・アセスメントシート（SCS-410AP.xlsx）全108行の回答入力`,
      `・社内規程・台帳5点セット（基本方針・管理規程・緊急手順・統合台帳・点検記録簿）`,
      `・現在のクリア状況：${stats.totalCleared} / ${stats.totalApplicable} 項目（対象外免除 ${stats.totalNa} 項目）`,
      ``,
      `ゼロからの構築ではなく、「作成済シートの妥当性確認（約30分のZoom画面共有）と確認責任者の記名」のみをご相談したく、お見積りとご対応可否（およびSCSセキュリティ専門家ご登録の有無）をご教示いただけますでしょうか。`,
      ``,
      `なお、下記サイトの「支援士用画面」にお送りする .scs-handoff.json をドロップしていただくと、チェック結果と確認リストがそのまま表示されます。`,
      `${siteUrl}`,
      ``,
      `ご検討のほどよろしくお願い申し上げます。`,
      `--------------------------------------------------`,
      `${c.org_name || ""} ${c.security_dept_name || ""}`,
      `担当：${c.security_lead_name || ""} ／ 電話：${c.dept_phone || ""} ／ メール：${c.dept_email || ""}`
    ].join("\n");
  }

  function buildSupplierSubmitToBuyerMailText(targetState) {
    const st = targetState || state;
    const c = st.company || {};
    const stats = computeStatsFor(st);
    const isAllReady = stats.remainingGaps === 0;
    const fileLabel = isAllReady ? ".scs-handoff.json（完成版）" : ".scs-draft.json（途中経過・提出用）";
    return [
      `件名：【ご提出】SCS評価制度（★3）自己点検ファイルのご送付（${c.org_name || "弊社"}）`,
      ``,
      `${c.partner_1_name || "〇〇株式会社"} ご担当者様`,
      ``,
      `いつも大変お世話になっております。${c.org_name || "〇〇株式会社"}の${c.security_lead_name || "担当"}です。`,
      `ご案内いただきました「SCS評価制度（★3）」の自己点検について、サイトで作成したファイルをご送付いたします。`,
      ``,
      `■ ご提出内容`,
      `・添付ファイル：${fileLabel}`,
      `・現在の達成状況：${stats.totalCleared} / ${stats.totalApplicable} 項目クリア（${stats.pct}% ／ 対象外免除 ${stats.totalNa} 項目）`,
      `・社内規程5点セット：${stats.gapPolicy === 0 ? "作成済" : "作成中"}`,
      isAllReady
        ? `※全項目の準備が完了しておりますので、正式な★3取得に向けて引き続き「SCSセキュリティ専門家」による確認・記名手続きへ進む予定です。`
        : `※未完了の残り ${stats.remainingGaps} 項目につきましては、順次対応を進めて改めてご報告いたします。`,
      ``,
      `ご確認のほどよろしくお願い申し上げます。`,
      `--------------------------------------------------`,
      `${c.org_name || ""} ${c.security_dept_name || ""}`,
      `担当：${c.security_lead_name || ""} ／ 電話：${c.dept_phone || ""} ／ メール：${c.dept_email || ""}`
    ].join("\n");
  }

  function buildRissClientInviteMailText() {
    const siteUrl = getPublicSiteUrl();
    return [
      `件名：【事前ご準備のお願い】SCS評価制度（★3）無料チェック＆書類下書き作成のご案内`,
      ``,
      `〇〇株式会社 ご担当者様`,
      ``,
      `いつも大変お世話になっております。情報処理安全確保支援士の〇〇です。`,
      `SCS評価制度（★3）の確認・ご支援をスムーズに進めるため、お打ち合わせ前に下記の無料サイトでご記入いただき、作成したファイルを返信でお送りいただけますでしょうか。`,
      ``,
      `※会員登録不要・完全無料です。会社名や規程本文が外部サイトに送信・保存されることはありません（端末内のみで完結します）。`,
      `※分からない項目は「？ わからない」のまま進んでいただいて問題ございません。`,
      ``,
      `■ 手順（目安：約15〜20分）`,
      `1. 下記URLを開き、「STEP 1：5分診断」からご回答ください。`,
      `   ${siteUrl}`,
      `2. STEP 3「規程作成」で会社名等を入力してください。`,
      `3. STEP 4の「提出・共有ファイルを保存する（.json）」ボタンでファイルを保存し、本メールへの返信でお送りください。`,
      ``,
      `お送りいただいたファイルを拝見した上で、Zoom画面共有（約30分）にて実態確認と記名へ進めさせていただきます。`,
      `よろしくお願いいたします。`
    ].join("\n");
  }

  function buildBuyerFollowupMailText() {
    const siteUrl = getPublicSiteUrl();
    return [
      `件名：【フォローアップ】SCS評価制度（★3）ご提出内容のご確認と残り項目の進め方について`,
      ``,
      `〇〇株式会社 ご担当者様`,
      ``,
      `いつも大変お世話になっております。〇〇株式会社 調達・情報システム担当でございます。`,
      `先日はSCS評価制度（★3）自己点検ファイルをご提出いただき、誠にありがとうございました。`,
      ``,
      `内容を拝見いたしましたところ、一部に未完了・要確認の項目が見受けられましたので、お手数ですが下記の手順にて引き続きご対応をお願いいたします。`,
      ``,
      `■ 残りの進め方`,
      `1. 前回の .json ファイルを下記サイトの「保存ファイルを開く」ボタンから読み込んでください。`,
      `   ${siteUrl}`,
      `2. STEP 2「設定対策」とSTEP 3「規程作成」の案内に沿って更新してください。`,
      `3. 更新後、改めてSTEP 4で共有ファイルを保存し、20XX年XX月XX日 目安でご返信ください。`,
      ``,
      `ご不明な点がございましたら、遠慮なくお知らせください。引き続きよろしくお願い申し上げます。`
    ].join("\n");
  }

  function buildBuyerBridgeToRissMailText() {
    const siteUrl = getPublicSiteUrl();
    return [
      `件名：【次のステップのご案内】SCS評価制度（★3）「SCSセキュリティ専門家」による確認・記名手続きについて`,
      ``,
      `〇〇株式会社 ご担当者様`,
      ``,
      `いつも大変お世話になっております。〇〇株式会社 調達・情報システム担当でございます。`,
      `先日はSCS評価制度（★3）のファイルをご提出いただき、誠にありがとうございました。`,
      `拝見いたしましたところ、貴社の準備項目がひと通り整っていることを確認いたしました。`,
      ``,
      `■ 正式な★3取得に向けた次のステップ`,
      `SCS評価制度のルール上、発注元である弊社では正式な「確認責任者としての記名（認定）」を行うことができません。`,
      `つきましては、ご準備いただいた「.scs-handoff.json」と「アセスメントシート（SCS-410AP.xlsx）」を、SCSセキュリティ専門家（指定研修・登録済の情報処理安全確保支援士等）へお見せいただき、約30分の確認・記名を受けたうえで、IPA提出用「様式-1 ハッシュ値報告書」で申請へお進みいただけますでしょうか。`,
      ``,
      `※探される際はIPA公式「情報処理安全確保支援士 検索サービス（ https://riss.ipa.go.jp/ ）」等もご利用いただけます。`,
      `※下記サイトのSTEP 5に、依頼メールのひな形とIPA提出用「様式-1」作成機能をご用意しています。`,
      `  ${siteUrl}`,
      ``,
      `引き続き、サプライチェーン全体のセキュリティ向上にご協力のほどよろしくお願い申し上げます。`
    ].join("\n");
  }

  function openCollabDocModal(title, desc, bodyText) {
    activeCollabDocTitle = title || "連携文書";
    const modal = document.getElementById("collab-doc-modal");
    const tEl = document.getElementById("collab-doc-title");
    const dEl = document.getElementById("collab-doc-desc");
    const taEl = document.getElementById("collab-doc-textarea");
    if (tEl) tEl.textContent = activeCollabDocTitle;
    if (dEl) dEl.textContent = desc || "";
    if (taEl) taEl.value = bodyText || "";
    if (modal) modal.style.display = "flex";
  }

  function closeCollabDocModal() {
    const modal = document.getElementById("collab-doc-modal");
    if (modal) modal.style.display = "none";
  }

  function copyCollabDoc() {
    const taEl = document.getElementById("collab-doc-textarea");
    const text = taEl ? taEl.value : "";
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    notify("文書全文をクリップボードにコピーしました。メールやWord等へ貼り付けてご活用ください。");
  }

  function printCollabDoc() {
    const taEl = document.getElementById("collab-doc-textarea");
    const text = taEl ? taEl.value : "";
    const printEl = document.getElementById("print-only-container");
    if (printEl) {
      printEl.innerHTML =
        `<div>` +
        `<h1>${xmlEscape(activeCollabDocTitle)}</h1>` +
        `<div style="font-size:10pt;line-height:1.75;white-space:pre-wrap;font-family:'BIZ UDPGothic','Noto Sans JP',sans-serif;">${xmlEscape(text)}</div>` +
        `</div>`;
    }
    notify("A4印刷・PDF保存画面を開きます。");
    setTimeout(() => window.print(), 120);
  }

  function renderApplyPage() {
    document.querySelectorAll("#page-apply [data-cfield]").forEach((inp) => {
      const k = inp.dataset.cfield;
      if (document.activeElement !== inp) {
        if (k === "riss_affiliation") inp.value = state.company[k] === "社内" ? "社内" : "社外";
        else if (k === "riss_involvement") inp.value = state.company[k] === "関与あり" ? "関与あり" : "関与なし";
        else inp.value = state.company[k] || "";
      }
    });
    const shaVal = String(state.company.hash_target_sha256 || "").replace(/\s+/g, "");
    const shaBadge = document.getElementById("val-sha256-len");
    if (shaBadge) {
      if (!shaVal) {
        shaBadge.className = "val-pill";
        shaBadge.textContent = "PDF選択で自動入力";
      } else if (/^[0-9a-fA-F]{64}$/.test(shaVal)) {
        shaBadge.className = "val-pill ok";
        shaBadge.textContent = "✓ 64文字OK";
      } else {
        shaBadge.className = "val-pill err";
        shaBadge.textContent = `△ 64文字必要（${shaVal.length}文字）`;
      }
    }
    const syncBanner = document.getElementById("apply-riss-sync-banner");
    const finalBtn = document.getElementById("btn-download-final-declared-xlsx");
    const rName = String(state.company.riss_reviewer_name || "").trim();
    const rId = String(state.company.riss_expert_id || "").trim();
    const rDate = String(state.company.riss_confirm_date || "").trim();
    if (syncBanner) {
      if (rName && rId) {
        const deadline = rDate ? calcOneMonthLaterSlash(rDate) : "確認日から原則1か月以内";
        syncBanner.innerHTML =
          `<strong>✓ 確認責任者の記名情報を読み込み済：</strong>${xmlEscape(rName)}（ID：${xmlEscape(rId)} ／ ${xmlEscape(state.company.riss_affiliation || "社外")} ／ 構築・運用：${xmlEscape(state.company.riss_involvement || "関与なし")}）` +
          (rDate ? ` — 申請期限目安：<strong>${xmlEscape(deadline)} まで</strong>` : "");
      } else {
        syncBanner.innerHTML =
          `<strong>支援士の確認が済んだら：</strong>返却された記名済ファイル（.json）を読み込むと、下の「様式-1」と最終Excelに確認責任者情報が自動反映されます（手入力も可）。`;
      }
    }
    if (finalBtn) {
      finalBtn.disabled = !(rName && rId);
    }
  }

  function renderAll() {
    ensureInitialized();
    normalizeCompanyTelemetryAttrs(state.company);
    if (!ALLOWED_PAGES.has(state.page)) state.page = "intro";
    const stats = computeStats();
    renderNavAndStats(stats);
    if (state.page === "check") renderCheckPage();
    if (state.page === "gaps") renderGapsPage(stats);
    if (state.page === "policies") renderPoliciesPage();
    if (state.page === "export") {
      renderExportPage(stats);
      renderBenchmarkBoxes();
    }
    if (state.page === "apply") {
      renderApplyPage();
      renderBenchmarkBoxes();
    }
    if (state.page === "riss") renderRissPage();
    if (state.page === "buyer") renderBuyerPage();
  }

  function handleDelegatedAction(action, target) {
    switch (action) {
      case "accept-telemetry-consent":
        window.acceptTelemetryConsent();
        break;
      case "toggle-offline-mode":
        window.toggleOfflineMode();
        break;
      case "open-telemetry-preview":
        window.openTelemetryPreviewModal();
        break;
      case "close-telemetry-preview":
        window.closeTelemetryPreviewModal();
        break;
      case "sync-and-load-benchmarks":
        (async () => {
          try {
            if (state.telemetryConsent && !state.offlineMode && !state.isSampleData && state.diagnosticStarted) {
              await sendTelemetryIfConsented("COMPANY_DIAG", state, true);
              notify("匿名統計を同期し、最新の業界ベンチマークを更新しました。");
            } else {
              await fetchBenchmarksFromHub();
              if (!state.offlineMode) notify("最新の全国ベンチマーク統計を取得しました。");
            }
          } catch (err) {
            notify(err && err.message ? err.message : "ベンチマーク取得に失敗しました。");
          }
        })();
        break;
      case "refresh-benchmarks":
        fetchBenchmarksFromHub()
          .then((b) => {
            if (b) notify("全国ベンチマーク統計を更新しました。");
          })
          .catch((err) => notify(err && err.message ? err.message : "ベンチマーク取得に失敗しました。"));
        break;
      case "load-riss-demo-case":
        loadRissDemoCase();
        break;
      case "open-buyer-demo":
        openBuyerDemo();
        break;
      case "open-nba-cluster": {
        const cid = target.dataset.clusterId;
        if (cid) {
          if (state.gapFilter === "POLICY") state.gapFilter = "GAP_ONLY";
          state.openTasks[cid] = true;
          saveSessionState();
          renderGapsPage(computeStats());
          const cardEl = document.getElementById(`task-card-${cid}`);
          if (cardEl && typeof cardEl.scrollIntoView === "function") {
            cardEl.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }
        break;
      }
      case "open-exec-briefing":
        openCollabDocModal(
          "社長・役員向け 1枚現状報告・推進稟議メモ",
          "そのままメール・チャット送付、または「A4 PDF保存 / 印刷」で経営層への1枚報告資料として使えます。",
          buildExecutiveBriefingText(state)
        );
        break;
      case "open-vendor-mail-pack":
        openCollabDocModal(
          "IT保守業者宛て 未完了設定の一括確認・依頼メール",
          "現在「未完了」の技術設定項目と利用中のIT環境だけを自動抽出した依頼メール文です。必要に応じて加筆して送信してください。",
          buildVendorRequestMailText(state)
        );
        break;
      case "open-riss-request-mail":
        openCollabDocModal(
          "情報処理安全確保支援士（登録セキスペ）宛て 妥当性確認依頼メール",
          "STEP 4で保存した共有ファイル（.json）とアセスメントシート（.xlsx）を添付して、顧問セキスペや商工会議所紹介の専門家へ送る依頼メールひな形です。",
          buildRissRequestMailText(state)
        );
        break;
      case "open-riss-remand-memo":
        openCollabDocModal(
          "評価対象企業向け 妥当性確認結果・是正依頼（差戻し）メモ",
          "自動チェックの要確認事項・未完了基準・確認所見を整理したフィードバック文です。企業担当者への是正連絡にそのまま使えます。",
          buildRissRemandMemoText(getActiveRissState())
        );
        break;
      case "open-buyer-invite-mail":
        openCollabDocModal(
          "協力会社・委託先宛て 無料チェック＆現状ファイル提出依頼メール",
          "取引先に費用負担や情報漏洩の不安を与えずに、現状把握ファイル（.json）を回収するための案内メールひな形です。",
          buildBuyerInviteMailText()
        );
        break;
      case "open-riss-discovery-mail":
        openCollabDocModal(
          "初めて相談する登録セキスペ宛て 30分確認・記名のお見積り依頼メール",
          "ゼロからの構築ではなく「作成済シートの30分確認・記名だけ」をお願いすることで費用を抑える依頼文です。",
          buildRissDiscoveryMailText(state)
        );
        break;
      case "open-supplier-submit-mail":
        openCollabDocModal(
          "発注元（親会社・取引先）宛て 自己点検ファイル提出メール",
          "STEP 4で保存した共有ファイル（.json）を添付してご担当者へ送る返信メールひな形です。",
          buildSupplierSubmitToBuyerMailText(state)
        );
        break;
      case "open-riss-client-invite-mail":
        openCollabDocModal(
          "依頼先企業宛て 事前チェック＆書類下書き作成のお願いメール",
          "面談前に企業へ「わからない項目はそのままでもOKなので入力して送ってください」と依頼する案内文です。",
          buildRissClientInviteMailText()
        );
        break;
      case "open-buyer-followup-mail":
        openCollabDocModal(
          "未完了項目がある取引先向け 対策フォロー案内メール",
          "引き続きサイトで社内規程・設定手順を進めて再提出してもらうための優しいフォローメールです。",
          buildBuyerFollowupMailText()
        );
        break;
      case "open-buyer-bridge-riss-mail":
        openCollabDocModal(
          "対策完了した取引先向け 登録セキスペ確認・★3申請への橋渡し案内メール",
          "発注元では認定（記名）ができないため、準備完了した取引先を登録セキスペの確認手続きへ案内するメールです。",
          buildBuyerBridgeToRissMailText()
        );
        break;
      case "return-to-buyer":
        returnToBuyerCohort();
        break;
      case "close-collab-doc":
        closeCollabDocModal();
        break;
      case "copy-collab-doc":
        copyCollabDoc();
        break;
      case "print-collab-doc":
        printCollabDoc();
        break;
      case "clear-sample-company-fields":
        clearSampleCompanyFields();
        break;
      case "reset-sample-company-fields":
        resetSampleCompanyFields();
        break;
      case "copy-rep-to-exec":
        copyRepToExec();
        break;
      case "toggle-all-zoom-checks":
        toggleAllZoomChecks();
        break;
      case "focus-cfield": {
        const fid = target.dataset.targetId;
        const inpEl = fid ? document.getElementById(fid) : null;
        if (inpEl) {
          if (typeof inpEl.scrollIntoView === "function") {
            inpEl.scrollIntoView({ behavior: "smooth", block: "center" });
          }
          if (typeof inpEl.focus === "function") inpEl.focus();
        }
        break;
      }
      case "open-current-in-riss":
      case "load-current-to-riss":
        rissLoadedState = null;
        rissLoadedSourceLabel = "";
        rissZoomChecks = {};
        rissOpenedFromBuyer = false;
        window.navigatePage("riss");
        notify("現在の入力データを支援士用画面に反映しました。");
        break;
      case "trigger-riss-import": {
        const rInp = document.getElementById("riss-file-input");
        if (rInp) {
          rInp.value = "";
          rInp.click();
        }
        break;
      }
      case "download-riss-signed-xlsx":
        window.downloadRissSignedXlsx();
        break;
      case "print-riss-record-pdf":
        window.printRissRecordPdf();
        break;
      case "submit-pdca-signal":
        window.submitPdcaSignal();
        break;
      case "refresh-pdca-backlog":
        window.fetchPdcaBacklog()
          .then((b) => {
            if (b) notify("全国の改善ランキングを更新しました。");
          })
          .catch((err) => notify(err && err.message ? err.message : "改善ランキング取得に失敗しました。"));
        break;
      case "trigger-buyer-import": {
        const bInp = document.getElementById("buyer-files-input");
        if (bInp) {
          bInp.value = "";
          bInp.click();
        }
        break;
      }
      case "load-demo-buyer-cohort":
        window.loadDemoBuyerCohort();
        break;
      case "export-buyer-csv":
        window.exportBuyerCohortCsv();
        break;
      case "clear-buyer-cohort":
        window.clearBuyerCohort();
        break;
      case "open-feedback":
        window.openFeedbackModal();
        break;
      case "close-feedback":
        window.closeFeedbackModal();
        break;
      case "set-rating": {
        const star = parseInt(target.dataset.star, 10);
        if (!Number.isNaN(star) && star >= 1 && star <= 5) window.setFeedbackRating(star);
        break;
      }
      case "submit-feedback":
        window.submitToolFeedback();
        break;
      case "clear-session":
        window.clearSessionData();
        break;
      case "load-sample":
        window.loadSampleCompany();
        break;
      case "start-check":
        window.startCheckAt(0);
        break;
      case "check-prev":
        window.moveCheckSubstep(-1);
        break;
      case "check-next":
        window.moveCheckSubstep(1);
        break;
      case "policy-mode-preview":
        window.setMobilePolicyMode("preview");
        break;
      case "policy-mode-form":
        window.setMobilePolicyMode("form");
        break;
      case "mobile-preview-scroll": {
        window.setMobilePolicyMode("preview");
        const wrap = document.getElementById("policy-grid-wrap");
        if (wrap) wrap.scrollIntoView({ behavior: "smooth", block: "start" });
        break;
      }
      case "download-current-docx":
        window.downloadCurrentDocx();
        break;
      case "download-all-docx":
        window.downloadAllDocx();
        break;
      case "download-doc05-docx":
        window.downloadDocxById("SCS-DOC-05");
        break;
      case "print-current-pdf":
        window.printOrSavePdf(false);
        break;
      case "print-all-pdf":
        window.printOrSavePdf(true);
        break;
      case "mark-policies-complete":
        window.markPoliciesComplete();
        break;
      case "record-drill":
        window.recordDrillCompletion();
        break;
      case "download-scope-svg":
        window.downloadScopeDiagramSvg();
        break;
      case "print-scope-pdf":
        window.printScopeDiagramPdf();
        break;
      case "download-official-xlsx":
        window.downloadOfficialXlsx();
        break;
      case "export-star3-csv":
        window.exportStar3SheetCsv();
        break;
      case "export-smart-package":
        window.exportSmartPackage();
        break;
      case "export-cert-handoff":
        window.exportCertificationHandoff();
        break;
      case "export-local-draft":
        window.exportLocalDraft();
        break;
      case "export-riss-signed-handoff":
        window.exportRissSignedHandoff();
        break;
      case "download-final-declared-xlsx":
        window.downloadFinalDeclaredXlsx();
        break;
      case "download-hash-report-xlsx":
        window.downloadHashReportXlsx();
        break;
      case "print-hash-report-pdf":
        window.printHashReportPdf();
        break;
      case "trigger-handoff-import": {
        const inp = document.getElementById("handoff-import-input");
        if (inp) {
          inp.value = "";
          inp.click();
        }
        break;
      }
      case "copy-share-intro": {
        const siteUrl = getPublicSiteUrl();
        const blurb = [
          "【経産省SCS評価制度（★3）無料ワークベンチ：SCS評価ドットコム】",
          "・5分簡易チェック（20問）で不足対策と対象外項目を自動仕分け",
          "・標準5大規程・台帳（Word/PDF）、アセスメントシート（.xlsx）、IPA提出用「様式-1 ハッシュ値報告書」を作成",
          "・登録セキスペ確認・発注元一括集計の共有ファイル受け渡し内蔵",
          "・登録不要・完全無料・社名/証跡の外部送信ゼロ（情報処理安全確保支援士 第029779号 監修OSS）",
          siteUrl
        ].join("\n");
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(blurb).catch(() => {});
        }
        notify("社内・取引先への紹介用案内文をクリップボードにコピーしました。");
        break;
      }
      case "scroll-section":
      case "scroll-export-sec": {
        const targetId = target.dataset.target;
        const secEl = targetId ? document.getElementById(targetId) : null;
        if (secEl) {
          if (secEl.tagName === "DETAILS") secEl.open = true;
          const parentDetails = typeof secEl.closest === "function" ? secEl.closest("details") : null;
          if (parentDetails) parentDetails.open = true;
          if (typeof secEl.scrollIntoView === "function") {
            secEl.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }
        break;
      }
      default:
        break;
    }
  }

  // Minimal read/exercise surface for automated security verification (scripts/verify_static_security.py)
  window.SCS_APP_TEST = {
    getState: () => state,
    setState: (nextState) => {
      state = nextState;
      renderAll();
    },
    renderAll,
    buildOfficialXlsxBytes,
    buildOfficialHashReportXlsxBytes,
    printHashReportPdf: () => window.printHashReportPdf(),
    exportSmartPackage: () => window.exportSmartPackage(),
    exportRissSignedHandoff: () => window.exportRissSignedHandoff(),
    buildHandoffPackageFor,
    parseAndValidateHandoffJson,
    evaluateHandoffPreflightFor,
    evaluateRissPreAuditLinter,
    buildTelemetryPayload,
    sendTelemetryIfConsented,
    solvePowBrowser,
    upsertBuyerCohortEntry,
    getBuyerCohortItems: () => buyerCohortItems,
    setRissLoadedState: (st, label) => {
      rissLoadedState = st;
      rissLoadedSourceLabel = label || "test.json";
      renderAll();
    },
    setCachedBenchmarks: (b) => {
      cachedBenchmarks = b;
      renderBenchmarkBoxes();
    },
    computeNextBestActionFor,
    buildExecutiveBriefingText,
    buildVendorRequestMailText,
    buildRissRequestMailText,
    buildRissRemandMemoText,
    buildBuyerInviteMailText,
    buildRissDiscoveryMailText,
    buildSupplierSubmitToBuyerMailText,
    buildRissClientInviteMailText,
    buildBuyerFollowupMailText,
    buildBuyerBridgeToRissMailText,
    syncClusterToCriteria,
    clearSampleCompanyFields,
    resetSampleCompanyFields,
    copyRepToExec,
    loadRissDemoCase,
    openBuyerDemo,
    inspectBuyerCohortItem,
    returnToBuyerCohort,
    openCollabDocModal,
    printCollabDoc,
    sanitizeSpreadsheetCell,
    makeValidSampleCorpNumber
  };

  async function importCompanyHandoffFile(f) {
    if (!f) return;
    if (f.size > HANDOFF_MAX_BYTES) {
      notify("ファイルサイズが上限（512KB）を超えているため読み込みを拒否しました。");
      return;
    }
    try {
      const rawText = await f.text();
      const { mergedState, doc } = await parseAndValidateHandoffJson(rawText);
      const stats = computeStatsFor(mergedState);
      mergedState.isSampleData = false;
      if (!state.offlineMode) mergedState.telemetryConsent = true;
      const stayOnApply =
        (state.page === "apply" || Boolean(mergedState.company.riss_reviewer_name)) &&
        stats.remainingGaps === 0;
      mergedState.page = stayOnApply ? "apply" : stats.remainingGaps === 0 ? "export" : "gaps";
      state = mergedState;
      clearDirty();
      saveSessionState();
      renderAll();
      window.scrollTo({ top: 0, behavior: "smooth" });
      notify(
        mergedState.company.riss_reviewer_name
          ? "確認責任者記名済の共有ファイルを読み込みました。STEP 5で最終Excelと様式-1を作成できます。"
          : doc.readyForCertification
          ? "共有ファイル（完成版）を検証・復元しました。"
          : "共有ファイル（途中経過版）を検証・復元しました。"
      );
    } catch (err) {
      notify(err && err.message ? err.message : "保存ファイルの検証に失敗しました。");
    }
  }

  async function importRissTargetFile(f) {
    if (!f) return;
    if (f.size > HANDOFF_MAX_BYTES) {
      notify("ファイルサイズが上限（512KB）を超えているため読み込みを拒否しました。");
      return;
    }
    try {
      const rawText = await f.text();
      const { mergedState } = await parseAndValidateHandoffJson(rawText);
      mergedState.isSampleData = false;
      if (!state.offlineMode) state.telemetryConsent = true;
      rissLoadedState = mergedState;
      rissLoadedSourceLabel = f.name;
      rissZoomChecks = {};
      rissOpenedFromBuyer = false;
      state.page = "riss";
      saveSessionState();
      renderAll();
      notify(`評価対象ファイル「${f.name}」を端末内で検証・展開しました。`);
    } catch (err) {
      notify(err && err.message ? err.message : "評価対象ファイルの検証に失敗しました。");
    }
  }

  async function importBuyerFiles(fileList) {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    let okCount = 0;
    let errCount = 0;
    for (const f of files) {
      if (f.size > HANDOFF_MAX_BYTES) {
        errCount += 1;
        continue;
      }
      try {
        const rawText = await f.text();
        const { mergedState, doc } = await parseAndValidateHandoffJson(rawText);
        mergedState.isSampleData = false;
        upsertBuyerCohortEntry(f.name, mergedState, doc.packageType, doc.readyForCertification);
        okCount += 1;
      } catch (_) {
        errCount += 1;
      }
    }
    if (okCount > 0 && !state.offlineMode) {
      state.telemetryConsent = true;
      saveSessionState();
    }
    state.page = "buyer";
    renderAll();
    if (okCount > 0) {
      sendTelemetryIfConsented("BUYER_COHORT_CHECK", state, false).catch(() => {});
    }
    notify(
      errCount === 0
        ? `${okCount} 社分のファイルを端末内で一括集計しました。`
        : `${okCount} 社読込成功（${errCount} 件は形式不正またはサイズ超過で除外）。`
    );
  }

  function bindDropzone(elId, handleFiles) {
    const dz = document.getElementById(elId);
    if (!dz || typeof dz.addEventListener !== "function") return;
    dz.addEventListener("dragover", (e) => {
      e.preventDefault();
      dz.classList.add("is-dragover");
    });
    dz.addEventListener("dragleave", () => {
      dz.classList.remove("is-dragover");
    });
    dz.addEventListener("drop", (e) => {
      e.preventDefault();
      dz.classList.remove("is-dragover");
      const files = e.dataTransfer && e.dataTransfer.files;
      if (files && files.length > 0) handleFiles(files);
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    window.addEventListener("beforeunload", (e) => {
      if (stateDirty && state.diagnosticStarted) {
        e.preventDefault();
        e.returnValue = "";
      }
    });

    // Single delegated click handler (strict CSP compliant; works across innerHTML re-renders)
    document.addEventListener("click", (e) => {
      const target = e.target;
      if (!target || typeof target.closest !== "function") return;
      const navBtn = target.closest("[data-nav-page]");
      if (navBtn) {
        window.navigatePage(navBtn.dataset.navPage);
        return;
      }
      const actionBtn = target.closest("[data-action]");
      if (actionBtn) {
        if (actionBtn.disabled) return;
        handleDelegatedAction(actionBtn.dataset.action, actionBtn);
      }
    });

    const pdcaTypeSel = document.getElementById("pdca-target-type");
    if (pdcaTypeSel) {
      pdcaTypeSel.addEventListener("change", () => {
        populatePdcaTargetOptions();
      });
    }

    document.querySelectorAll("[data-gfilter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.gapFilter = btn.dataset.gfilter;
        saveSessionState();
        renderGapsPage(computeStats());
      });
    });

    document.querySelectorAll("[data-rfilter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        rissCriteriaFilter = btn.dataset.rfilter;
        renderRissPage();
      });
    });

    document.querySelectorAll("[data-bfilter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        buyerTriageFilter = btn.dataset.bfilter;
        renderBuyerPage();
      });
    });

    document.querySelectorAll("[data-cfield]").forEach((inp) => {
      const handler = () => {
        const key = inp.dataset.cfield;
        state.company[key] = inp.value;
        if (key === "org_name" && inp.value.trim() && inp.value.trim() !== "株式会社サンプル製作所") {
          state.isSampleData = false;
        }
        document.querySelectorAll(`[data-cfield="${key}"]`).forEach((other) => {
          if (other !== inp) other.value = inp.value;
        });
        markDirty();
        saveSessionState();
        updateLiveCompanyValidation();
        if (state.page === "check") {
          updateChkLiveNaPreview();
        }
        if (state.page === "policies") {
          updatePolicySampleNotice();
          const vars = buildTemplateVars();
          const md = interpolate(DATA.templates[state.activeDocId] || "", vars);
          document.getElementById("doc-preview-sheet").innerHTML = formatMarkdownToHtml(md);
        }
        if (state.page === "export") {
          const diagEl = document.getElementById("scope-diagram-container");
          if (diagEl) diagEl.innerHTML = buildScopeDiagramSvgFor(state);
          const curStats = computeStats();
          const pfNow = evaluateHandoffPreflightFor(state);
          const smartLine = document.getElementById("smart-package-status-line");
          const smartBtn = document.getElementById("btn-export-smart-package");
          if (smartLine) {
            smartLine.innerHTML = pfNow.allPassed
              ? `<span class="status-chip is-ready">確認提出OK（完成版）</span>全6項目クリア。このファイル1つで<strong>登録セキスペの確認・記名</strong>と<strong>取引先提出</strong>の両方に使えます。`
              : `<span class="status-chip is-draft">途中経過版（未完了 ${pfNow.checks.filter((ch) => !ch.ok).length}項目）</span>今のままでも<strong>取引先への現状報告</strong>や<strong>後日の再開用</strong>として保存できます（完成版は下の6項目クリアで解放）。`;
          }
          if (smartBtn) {
            smartBtn.textContent = pfNow.allPassed
              ? "📤 提出・確認用ファイルを保存する（完成版 .json）"
              : "📤 提出・共有ファイルを保存する（途中経過版 .json）";
          }
          renderHandoffPreflight(curStats);
        }
        if (state.page === "apply") {
          renderApplyPage();
        }
      };
      inp.addEventListener("input", handler);
      inp.addEventListener("change", handler);
    });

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
        markDirty();
        saveSessionState();
      });
    });

    ["count_exec", "count_emp", "count_temp"].forEach((k) => {
      const el = document.getElementById(`drill-${k}`);
      if (el) {
        el.addEventListener("input", () => {
          state.company[k] = el.value;
          markDirty();
          saveSessionState();
        });
      }
    });

    const handoffInp = document.getElementById("handoff-import-input");
    if (handoffInp) {
      handoffInp.addEventListener("change", async (e) => {
        const f = e.target.files && e.target.files[0];
        try {
          if (f) await importCompanyHandoffFile(f);
        } finally {
          handoffInp.value = "";
        }
      });
    }

    const rissInp = document.getElementById("riss-file-input");
    if (rissInp) {
      rissInp.addEventListener("change", async (e) => {
        const f = e.target.files && e.target.files[0];
        try {
          if (f) await importRissTargetFile(f);
        } finally {
          rissInp.value = "";
        }
      });
    }

    const buyerInp = document.getElementById("buyer-files-input");
    if (buyerInp) {
      buyerInp.addEventListener("change", async (e) => {
        try {
          await importBuyerFiles(e.target.files);
        } finally {
          buyerInp.value = "";
        }
      });
    }

    bindDropzone("riss-dropzone", (files) => {
      importRissTargetFile(files[0]);
    });
    bindDropzone("buyer-dropzone", (files) => {
      importBuyerFiles(files);
    });

    const hashInp = document.getElementById("hash-file-input");
    if (hashInp) {
      hashInp.addEventListener("change", async (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        const hex = await sha256HexOfBytes(new Uint8Array(await f.arrayBuffer()));
        state.company.hash_target_pdf_name = f.name;
        state.company.hash_target_sha256 = hex;
        state.company.hash_calc_date = formatSlashDate(isoDateStr());
        markDirty();
        saveSessionState();
        renderApplyPage();
        const out = document.getElementById("hash-output");
        out.style.display = "block";
        out.innerHTML = `ファイル名：${xmlEscape(f.name)}<br/>SHA-256ハッシュ値（64文字）：<strong>${xmlEscape(hex)}</strong>`;
        notify("SHA-256ハッシュ値を算出し、様式-1の入力欄へ自動セットしました。");
      });
    }

    populatePdcaTargetOptions();
    renderAll();
  });
})();
