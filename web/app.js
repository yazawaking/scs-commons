/**
 * SCS評価ドットコム (v2.0 — Product 1: Pure Static Zero-Egress Hardened Edition)
 * - 5ステップ完結（外部通信ゼロを Content-Security-Policy: connect-src 'none' で強制）
 * - 純正 Microsoft Excel (.xlsx / ECMA-376 SpreadsheetML) ブラウザ内直接生成エンジン（SCS-410AP v1.0.1 準拠）
 * - 純正 Microsoft Word (.docx / ECMA-376 WordprocessingML) ブラウザ内直接生成エンジン
 * - SCS-410 第2章 図1準拠「取得単位・適用範囲・ネットワーク境界概要図」SVG自動描画
 * - プロダクト2連携ゲート兼ローカル保存・再開パッケージ（.scs-handoff.json / .scs-draft.json）
 * - ログイン不要・外部通信ゼロのGitHub Issue投稿リンク準備モーダル
 */
(function () {
  "use strict";

  const DATA = window.SCS_COMMONS_DATA;
  const SESSION_KEY = "scs_hyoka_session_v5";
  const ALLOWED_PAGES = new Set(["intro", "check", "gaps", "policies", "export"]);
  const HANDOFF_MAX_BYTES = 512 * 1024;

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
      diagnosticStarted: false,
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
        industry_coarse: "MANUFACTURING",
        employee_band: "21-50",
        region_block: "KANTO",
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
        const merged = Object.assign(base, parsed, {
          company: Object.assign(base.company, parsed.company || {}),
          env: Object.assign(base.env, parsed.env || {}),
          customAnswers: parsed.customAnswers || {}
        });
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

    const checks = [
      {
        ok: stats.remainingGaps === 0,
        label:
          stats.remainingGaps === 0
            ? `対象となる全★3評価基準の完了（${stats.totalCleared} / ${stats.totalApplicable} 基準クリア・免除 ${stats.totalNa} 基準）`
            : `対象となる全★3評価基準の完了（残り ${stats.remainingGaps} 基準が未完了：ステップ3〜5で完了にしてください）`
      },
      {
        ok: orgOk,
        label: !orgOk
          ? "会社名（法人名）の入力（空欄または初期プレースホルダのままです）"
          : isSampleOrg
          ? `会社名（法人名）の入力：${orgName}（※本番申請時は自社の正式法人名への変更を推奨）`
          : `会社名（法人名）の入力：${orgName}`
      },
      {
        ok: corpOk,
        label: corpOk
          ? `国税庁 法人番号（13桁チェックデジット適合）：${String(c.corporate_number || "").replace(/[-\s]/g, "")}`
          : "国税庁 法人番号（13桁チェックデジット適合）：未入力または桁数・検査数字が一致しません"
      },
      {
        ok: emailOk,
        label: emailOk
          ? `法人独自ドメインの担当者メールアドレス：${String(c.dept_email || "").trim()}`
          : "法人独自ドメインの担当者メールアドレス：フリーメール不可・会社の独自ドメインを入力してください"
      },
      {
        ok: inspOk,
        label: inspOk
          ? `直近365日以内の初動確認・年次点検実施日：${String(c.last_inspection_date || "").trim()}`
          : "直近365日以内の初動確認・年次点検実施日：上の「本日の日付で実施記録を確定する」を押して記録してください"
      }
    ];

    return {
      allPassed: checks.every((x) => x.ok),
      checks,
      stats,
      orgOk,
      corpOk,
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
      .map(
        (item) => `
      <div class="preflight-item ${item.ok ? "ok" : "ng"}">
        <span aria-hidden="true">${item.ok ? "✓" : "△"}</span>
        <span>${xmlEscape(item.label)}</span>
      </div>`
      )
      .join("");
    if (btnEl) {
      btnEl.disabled = !pf.allPassed;
    }
  }

  function clonePayloadForHandoff(targetState) {
    return {
      env: JSON.parse(JSON.stringify(targetState.env || {})),
      clusterAnswers: JSON.parse(JSON.stringify(targetState.clusterAnswers || {})),
      criterionDone: JSON.parse(JSON.stringify(targetState.criterionDone || {})),
      customAnswers: JSON.parse(JSON.stringify(targetState.customAnswers || {})),
      company: JSON.parse(JSON.stringify(targetState.company || {})),
      drillChecks: JSON.parse(JSON.stringify(targetState.drillChecks || {}))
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
    const allowedChoices = new Set(["DONE", "PARTIAL", "NO"]);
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

    // Whitelist-only merge for drillChecks
    if (isPlainObject(p.drillChecks)) {
      Object.keys(fresh.drillChecks).forEach((k) => {
        if (Object.prototype.hasOwnProperty.call(p.drillChecks, k)) {
          fresh.drillChecks[k] = Boolean(p.drillChecks[k]);
        }
      });
    }

    fresh.diagnosticStarted = true;
    return { mergedState: fresh, doc };
  }

  window.exportCertificationHandoff = async function () {
    try {
      const pkg = await buildHandoffPackageFor(state, "CERTIFICATION_HANDOFF");
      const jsonText = JSON.stringify(pkg, null, 2);
      const blob = new Blob([jsonText], { type: "application/json;charset=utf-8" });
      triggerBlobDownload(blob, `SCS_専門家確認引き継ぎ_${state.company.org_name}_${isoDateStr()}.scs-handoff.json`);
      notify("専門家確認用の引き継ぎパッケージ（.scs-handoff.json）を保存しました。");
    } catch (err) {
      notify(err && err.message ? err.message : "引き継ぎパッケージの出力に失敗しました。");
    }
  };

  window.exportLocalDraft = async function () {
    try {
      const pkg = await buildHandoffPackageFor(state, "LOCAL_DRAFT");
      const jsonText = JSON.stringify(pkg, null, 2);
      const blob = new Blob([jsonText], { type: "application/json;charset=utf-8" });
      triggerBlobDownload(blob, `SCS_作業途中データ_${state.company.org_name}_${isoDateStr()}.scs-draft.json`);
      notify("作業途中データ（.scs-draft.json）を手元に保存しました。");
    } catch (err) {
      notify(err && err.message ? err.message : "途中データの保存に失敗しました。");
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
    state.page = ALLOWED_PAGES.has(pageId) ? pageId : "intro";
    saveSessionState();
    renderAll();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  window.startCheckAt = function (idx) {
    const n = parseInt(idx, 10);
    state.diagnosticStarted = true;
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
    sample.diagnosticStarted = true;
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
    if (!state.diagnosticStarted) {
      document.getElementById("nav-pct").textContent = "未診断";
      document.getElementById("hdr-mobile-pct").textContent = "未診断";
      document.getElementById("nav-bar-fill").style.width = "0%";
      document.getElementById("nav-frac-text").textContent = "20問の簡易チェックで達成率を算出";
      document.getElementById("nav-badge-gaps").textContent = "診断後";
      document.getElementById("nav-badge-policies").textContent = "Word/PDF";
    } else {
      document.getElementById("nav-pct").textContent = `${stats.pct}%`;
      document.getElementById("hdr-mobile-pct").textContent = `達成 ${stats.pct}%`;
      document.getElementById("nav-bar-fill").style.width = `${stats.pct}%`;
      document.getElementById("nav-frac-text").textContent =
        `対象 ${stats.totalApplicable} 基準中 ${stats.totalCleared} 基準完了（免除 ${stats.totalNa}）`;
      document.getElementById("nav-badge-gaps").textContent =
        stats.remainingGaps === 0 ? "完了" : `残${stats.remainingGaps}`;
      document.getElementById("nav-badge-policies").textContent =
        stats.gapPolicy === 0 ? "作成済" : "Word/PDF";
    }

    document.querySelectorAll("[data-nav-page]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.navPage === state.page);
    });
    document.querySelectorAll(".page-section").forEach((sec) => {
      sec.classList.toggle("active", sec.id === `page-${state.page}`);
    });
  }

  function renderCheckPage() {
    const idx = Math.max(0, Math.min(CHECK_STAGES.length - 1, state.checkSubstep || 0));
    state.checkSubstep = idx;
    const stage = CHECK_STAGES[idx];

    document.getElementById("chk-step-indicator").textContent =
      `ステップ 2 / 5 ・ 5分簡易チェック（${idx + 1} / ${CHECK_STAGES.length}）`;
    document.getElementById("chk-stage-title").textContent = stage.title;
    document.getElementById("chk-stage-desc").textContent = stage.desc;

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
                  <span class="q-num-tag">問 ${xmlEscape(q.stepNo)} / 20</span>
                  <span class="q-who-tag">対象範囲・免除判定</span>
                </div>
                <p class="q-main-text">${xmlEscape(q.title)}</p>
                <p style="margin:0 0 0.75rem;font-size:0.8rem;color:var(--text-muted);">${xmlEscape(q.hint)}</p>
                <div style="display:grid;gap:0.5rem;">
                  ${q.options
                    .map(
                      (opt) => `
                    <label class="env-choice-btn ${flags[opt.value] ? "selected" : ""}" style="display:flex;align-items:center;gap:0.65rem;">
                      <input type="checkbox" data-env-flag="${xmlEscape(opt.value)}" ${flags[opt.value] ? "checked" : ""} style="width:18px;height:18px;accent-color:var(--accent);flex-shrink:0;" />
                      <span style="font-size:0.86rem;font-weight:700;">${xmlEscape(opt.label)}</span>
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
                <span class="q-num-tag">問 ${xmlEscape(q.stepNo)} / 20</span>
                <span class="q-who-tag">IT環境の確認</span>
              </div>
              <p class="q-main-text">${xmlEscape(q.title)}</p>
              <p style="margin:0 0 0.75rem;font-size:0.8rem;color:var(--text-muted);">${xmlEscape(q.hint)}</p>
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
          saveSessionState();
          renderAll();
        });
      });
      container.querySelectorAll("[data-env-flag]").forEach((chk) => {
        chk.addEventListener("change", () => {
          state.diagnosticStarted = true;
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
              <span class="q-num-tag">問 ${xmlEscape(cl.qNo)} / 20</span>
              <span class="q-who-tag">確認先：${xmlEscape(cl.whoAnswers || "総務・システム担当")}</span>
            </div>
            <p class="q-main-text">${xmlEscape(cl.question)}</p>
            <div class="q-criteria-note">${xmlEscape(cl.okCriteriaNote || "")}</div>
            <div class="choice-3-row">
              <button type="button" class="choice-3-btn ${cur === "DONE" ? "sel-done" : ""}"
                data-cl-id="${xmlEscape(cl.clusterId)}" data-cl-val="DONE">${xmlEscape(labels.DONE)}</button>
              <button type="button" class="choice-3-btn ${cur === "PARTIAL" ? "sel-partial" : ""}"
                data-cl-id="${xmlEscape(cl.clusterId)}" data-cl-val="PARTIAL">${xmlEscape(labels.PARTIAL)}</button>
              <button type="button" class="choice-3-btn ${cur === "NO" ? "sel-no" : ""}"
                data-cl-id="${xmlEscape(cl.clusterId)}" data-cl-val="NO">${xmlEscape(labels.NO)}</button>
            </div>
          </div>`;
      })
      .join("");

    container.querySelectorAll("[data-cl-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.diagnosticStarted = true;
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
          ? `<span class="task-badge b-high">${xmlEscape(cl.priorityLabel)}</span>`
          : cl.howType === "POLICY"
          ? `<span class="task-badge b-mid">${xmlEscape(cl.priorityLabel)}</span>`
          : `<span class="task-badge b-info">${xmlEscape(cl.priorityLabel)}</span>`;

        const vendorMailHtml = cl.vendorMailNote
          ? `<div class="vendor-mail-box">
               <strong>外部のIT保守業者・管理会社に確認する場合のメール文例：</strong>
               <div style="margin-top:0.3rem;color:var(--text-sub);">${xmlEscape(cl.vendorMailNote)}</div>
             </div>`
          : "";

        const jumpLinkHtml =
          cl.howType === "POLICY" && !isComplete
            ? `<button type="button" class="btn btn-sm" data-nav-page="policies">4. 規程作成（Word/PDF）を開く →</button>`
            : cl.howType === "DRILL" && !isComplete
            ? `<button type="button" class="btn btn-sm" data-nav-page="export">5. 点検・公式Excelを開く →</button>`
            : "";

        const subCriteriaHtml = cl.criteriaIds
          .map((cid) => {
            const r = rulesById[cid];
            const na = getCriterionNaInfo(cid);
            if (na.isNa) {
              return `<div style="padding:0.5rem 0.7rem;background:var(--bg-subtle);border-radius:6px;font-size:0.79rem;color:var(--text-muted);margin-bottom:0.4rem;">
                [${xmlEscape(cid)}] 対象外（理由：${xmlEscape(na.reason)}）
              </div>`;
            }
            const cDone = !!state.criterionDone[cid];
            const ansArr = resolveCriterionAnswers(r);
            const joinedAns = ansArr.join(" ／ ");
            return `
              <div style="padding:0.65rem 0.75rem;border:1px solid var(--border);border-radius:6px;margin-bottom:0.45rem;background:${cDone ? "var(--ok-bg)" : "#fff"};">
                <label style="display:flex;align-items:flex-start;gap:0.55rem;cursor:pointer;font-size:0.83rem;font-weight:700;">
                  <input type="checkbox" data-crit-chk="${xmlEscape(cid)}" ${cDone ? "checked" : ""} style="margin-top:0.2rem;width:17px;height:17px;accent-color:var(--accent);flex-shrink:0;" />
                  <span>[基準 ${xmlEscape(cid)}] ${xmlEscape(r.plainQuestion)}</span>
                </label>
                ${
                  r.excelAnswerCells.length > 0
                    ? `<div style="padding-left:1.5rem;margin-top:0.35rem;font-size:0.76rem;color:var(--text-sub);">
                        <div>提出Excel（${xmlEscape(r.excelAnswerCells.join(", "))}）記載文（自社独自運用の場合は直接編集可）：</div>
                        <input type="text" class="form-textarea" style="font-size:0.78rem;padding:0.35rem 0.5rem;margin-top:0.2rem;"
                          data-custom-ans="${xmlEscape(cid)}" value="${xmlEscape(joinedAns)}" />
                       </div>`
                    : ""
                }
              </div>`;
          })
          .join("");

        return `
          <article class="task-card ${isComplete ? "is-complete" : ""} ${isOpen ? "open" : ""}">
            <div class="task-card-header" data-task-toggle="${xmlEscape(cl.clusterId)}">
              <div style="min-width:0;">
                <div style="display:flex;flex-wrap:wrap;gap:0.4rem;align-items:center;">
                  ${badgeHtml}
                  <span style="font-size:0.74rem;color:var(--text-muted);">${doneIds.length}/${activeIds.length}基準 ・ 目安${xmlEscape(cl.estimatedMinutes)}分</span>
                </div>
                <h3 class="task-title">${xmlEscape(cl.title)}</h3>
              </div>
              <span style="font-size:0.8rem;font-weight:700;color:var(--accent);white-space:nowrap;flex-shrink:0;">
                ${isOpen ? "閉じる ▲" : "手順 ▼"}
              </span>
            </div>

            <div class="task-card-body">
              <p style="margin:0 0 0.65rem;font-size:0.86rem;color:var(--text-sub);">
                <strong>求められる理由：</strong>${xmlEscape(cl.whyItMatters)}
              </p>
              <div class="info-note" style="margin:0 0 0.85rem;">
                <strong>既存環境での対応ポイント：</strong>${xmlEscape(cl.zeroCostNote)}
              </div>

              <div style="background:var(--bg-subtle);border:1px solid var(--border);border-radius:8px;padding:0.95rem 1.05rem;">
                <strong style="font-size:0.88rem;">具体的な対応手順（選択したIT環境向け）</strong>
                <ol class="step-ol">
                  ${steps.map((s) => `<li>${xmlEscape(s)}</li>`).join("")}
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
                  data-task-complete="${xmlEscape(cl.clusterId)}" data-task-val="${isComplete ? "0" : "1"}">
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
         <p style="margin:0 0 1rem;font-size:0.86rem;color:var(--text-sub);">「5. 点検・Excel・申請準備」へ進み、公式Excelシート・適用範囲図と引き継ぎパッケージ（.scs-handoff.json）を出力してください。</p>
         <button type="button" class="btn btn-primary" data-nav-page="export">ステップ 5：点検記録・公式Excel出力へ →</button>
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
        saveSessionState();
        renderAll();
        notify(done ? `「${cl.title}」を完了に更新しました。` : "未完了に戻しました。");
      });
    });

    listEl.querySelectorAll("[data-crit-chk]").forEach((chk) => {
      chk.addEventListener("change", () => {
        state.diagnosticStarted = true;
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

  function updatePolicySampleNotice() {
    const notice = document.getElementById("policy-sample-notice");
    if (!notice) return;
    const isSample = String(state.company.org_name || "").trim() === "株式会社サンプル製作所";
    if (isSample) {
      notice.style.display = "block";
      notice.textContent = "現在は記入例「株式会社サンプル製作所」でプレビュー表示中です。会社・担当者名を書き換えると全5文書と公式Excelへ即時反映されます。";
    } else {
      notice.style.display = "none";
      notice.textContent = "";
    }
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
    box.innerHTML = `
      <div style="padding:0.7rem 0.9rem;border-radius:8px;font-size:0.83rem;border:1px solid ${stats.remainingGaps === 0 ? "var(--ok-border)" : "var(--warn-border)"};background:${stats.remainingGaps === 0 ? "var(--ok-bg)" : "var(--warn-bg)"};">
        <strong>網羅性チェック（SCS-410 表3）：</strong>
        ${
          stats.remainingGaps === 0
            ? `対象となる全 ${stats.totalApplicable} 評価基準が完了しています（自動免除 ${stats.totalNa} 基準）。下のカードから引き継ぎパッケージ（.scs-handoff.json）を出力できます。`
            : `現在 ${stats.totalApplicable} 基準中 ${stats.totalCleared} 基準が完了しています（未完了 ${stats.remainingGaps} 基準も回答案の下書き入りで公式Excel出力可能です）。`
        }
      </div>
      <div style="padding:0.7rem 0.9rem;border-radius:8px;font-size:0.83rem;border:1px solid var(--ok-border);background:var(--ok-bg);">
        <strong>一貫性・適時性チェック（SCS-410 表3）：</strong>
        適用範囲（Sheet 1 Q1〜Q12）・概要図・各基準回答（Sheet 2 全108行）が自動同期されており、点検・訓練実施日（${xmlEscape(state.company.last_inspection_date)}）が記録されています。
      </div>`;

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

  function renderAll() {
    ensureInitialized();
    if (!ALLOWED_PAGES.has(state.page)) state.page = "intro";
    const stats = computeStats();
    renderNavAndStats(stats);
    if (state.page === "check") renderCheckPage();
    if (state.page === "gaps") renderGapsPage(stats);
    if (state.page === "policies") renderPoliciesPage();
    if (state.page === "export") renderExportPage(stats);
  }

  function handleDelegatedAction(action, target) {
    switch (action) {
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
      case "export-cert-handoff":
        window.exportCertificationHandoff();
        break;
      case "export-local-draft":
        window.exportLocalDraft();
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
        const siteUrl =
          typeof window !== "undefined" && window.location && window.location.origin && window.location.origin !== "null"
            ? `${window.location.origin}${window.location.pathname}`
            : "https://yazawaking.github.io/scs-commons/";
        const blurb = [
          "【経産省SCS評価制度（★3）無料支援ツール：SCS評価ドットコム】",
          "・5分簡易チェック（20問）で不足対策と対象外項目を自動仕分け",
          "・標準5大規程・台帳（Word/PDF）、公式Excel（SCS-410AP.xlsx）、適用範囲図を自動作成",
          "・登録不要・完全無料・外部通信ゼロ（入力データが外部送信されない端末内完結設計）",
          `・情報処理安全確保支援士（第029779号）監修OSS：${siteUrl}`
        ].join("\n");
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(blurb).catch(() => {});
        }
        notify("社内・取引先への紹介用案内文をクリップボードにコピーしました。");
        break;
      }
      case "scroll-export-sec": {
        const targetId = target.dataset.target;
        const secEl = targetId ? document.getElementById(targetId) : null;
        if (secEl && typeof secEl.scrollIntoView === "function") {
          secEl.scrollIntoView({ behavior: "smooth", block: "start" });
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
    buildHandoffPackageFor,
    parseAndValidateHandoffJson,
    evaluateHandoffPreflightFor,
    sanitizeSpreadsheetCell,
    makeValidSampleCorpNumber
  };

  document.addEventListener("DOMContentLoaded", () => {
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

    document.querySelectorAll("[data-gfilter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.gapFilter = btn.dataset.gfilter;
        saveSessionState();
        renderGapsPage(computeStats());
      });
    });

    document.querySelectorAll("[data-cfield]").forEach((inp) => {
      inp.addEventListener("input", () => {
        const key = inp.dataset.cfield;
        state.company[key] = inp.value;
        // Keep mirrored Step 4 / Step 5 inputs synchronized without hijacking active cursor
        document.querySelectorAll(`[data-cfield="${key}"]`).forEach((other) => {
          if (other !== inp) other.value = inp.value;
        });
        saveSessionState();
        if (state.page === "policies") {
          updatePolicySampleNotice();
          const vars = buildTemplateVars();
          const md = interpolate(DATA.templates[state.activeDocId] || "", vars);
          document.getElementById("doc-preview-sheet").innerHTML = formatMarkdownToHtml(md);
        }
        if (state.page === "export") {
          const diagEl = document.getElementById("scope-diagram-container");
          if (diagEl) diagEl.innerHTML = buildScopeDiagramSvgFor(state);
          renderHandoffPreflight(computeStats());
        }
      });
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

    const handoffInp = document.getElementById("handoff-import-input");
    if (handoffInp) {
      handoffInp.addEventListener("change", async (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        if (f.size > HANDOFF_MAX_BYTES) {
          notify("ファイルサイズが上限（512KB）を超えているため読み込みを拒否しました。");
          handoffInp.value = "";
          return;
        }
        try {
          const rawText = await f.text();
          const { mergedState, doc } = await parseAndValidateHandoffJson(rawText);
          const stats = computeStatsFor(mergedState);
          mergedState.page = stats.remainingGaps === 0 ? "export" : "gaps";
          state = mergedState;
          saveSessionState();
          renderAll();
          window.scrollTo({ top: 0, behavior: "smooth" });
          notify(
            doc.readyForCertification
              ? "引き継ぎパッケージ（.scs-handoff.json）を検証・復元しました。"
              : "作業途中データ（.scs-draft.json）を検証・復元しました。"
          );
        } catch (err) {
          notify(err && err.message ? err.message : "保存ファイルの検証に失敗しました。");
        } finally {
          handoffInp.value = "";
        }
      });
    }

    const hashInp = document.getElementById("hash-file-input");
    if (hashInp) {
      hashInp.addEventListener("change", async (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        const hex = await sha256HexOfBytes(new Uint8Array(await f.arrayBuffer()));
        const out = document.getElementById("hash-output");
        out.style.display = "block";
        out.innerHTML = `ファイル名：${xmlEscape(f.name)}<br/>SHA-256ハッシュ値：<strong>${xmlEscape(hex)}</strong>`;
        notify("SHA-256ハッシュ値を算出しました。");
      });
    }

    renderAll();
  });
})();
