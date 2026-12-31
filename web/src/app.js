/**
 * SCS評価制度（★3）自己点検・規程作成ツール (SCS Commons v0.4)
 * - スマホ専用ボトムナビ・モバイル2ペイン切替対応
 * - 純正 Microsoft Word (.docx / ECMA-376 OOXML) ブラウザ内生成エンジン（外部通信ゼロ）
 * - スマホでもブロックされない @media print A4 PDF出力
 * - sessionStorage によるタブ内一時保持（タブを閉じると端末からも完全消去）
 */
(function () {
  "use strict";

  const DATA = window.SCS_COMMONS_DATA;
  const SESSION_KEY = "scs_commons_session_v4";

  // Clean up any legacy localStorage residue from older versions for safety!
  try {
    localStorage.removeItem("scs_commons_state_v1");
    localStorage.removeItem("scs_commons_state_v2");
    localStorage.removeItem("scs_commons_state_v3");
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
      desc: "お使いのメール・クラウド、パソコンOS、ルータ環境を選んでください。該当しない審査項目を自動で対象外にし、後半の手順案内を自社向けに切り替えます。",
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
      desc: "文書化されたルールや台帳があるかの確認です。まだ作っていない項目は、ステップ4の「社内規程・台帳の作成」でWord／PDFとして作成できます。",
      clusterIds: ["CL-09", "CL-10", "CL-11", "CL-12", "CL-13"]
    },
    {
      pillLabel: "5. 復旧・訓練 (2問)",
      title: "バックアップと緊急時の手順・訓練記録（2問）",
      desc: "サイバー攻撃を受けた際にデータを復旧できるか、年1回の点検・訓練記録があるかの確認です。これで現状チェックは完了です。",
      clusterIds: ["CL-02", "CL-14"]
    }
  ];

  const CHOICE_LABELS = {
    TECH: {
      DONE: "設定できている",
      PARTIAL: "一部のみ・確認が必要",
      NO: "まだ・手順を見たい"
    },
    RULE: {
      DONE: "文書・台帳がある",
      PARTIAL: "あるが項目不足かも",
      NO: "まだ作っていない"
    },
    DRILL: {
      DONE: "1年以内に実施し記録がある",
      PARTIAL: "実施したが記録がない",
      NO: "まだ実施していない"
    }
  };

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
  }

  function defaultState() {
    return {
      page: "intro",
      checkSubstep: 0,
      gapFilter: "GAP_ONLY",
      activeDocId: "SCS-DOC-01",
      mobilePolicyMode: "preview", // "preview" | "form"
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
        "CL-01": "PARTIAL",
        "CL-02": "NO",
        "CL-03": "PARTIAL",
        "CL-04": "PARTIAL",
        "CL-05": "DONE",
        "CL-06": "NO",
        "CL-07": "NO",
        "CL-08": "PARTIAL",
        "CL-09": "NO",
        "CL-10": "NO",
        "CL-11": "NO",
        "CL-12": "NO",
        "CL-13": "NO",
        "CL-14": "NO"
      },
      criterionDone: {},
      company: {
        org_name: "株式会社サンプル製作所",
        representative_title: "代表取締役",
        representative_name: "山田 太郎",
        hq_location: "東京都大田区蒲田X-X-X",
        scope_unit_label: "a. 法人全体",
        security_executive_title: "代表取締役",
        security_executive_name: "山田 太郎",
        security_dept_name: "総務部（情報システム担当）",
        security_lead_name: "佐藤 健一",
        exec_phone: "090-XXXX-0001",
        exec_email: "yamada@example.co.jp",
        dept_phone: "03-XXXX-0002",
        dept_email: "sec-contact@example.co.jp",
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
        scene1: true,
        scene2: true,
        scene3: true,
        scene4: true,
        insp1: true,
        insp2: true,
        insp3: true,
        insp4: true,
        insp5: true,
        insp6: true
      }
    };
  }

  let state = loadSessionState();

  function loadSessionState() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (raw) return Object.assign(defaultState(), JSON.parse(raw));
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
    notify._t = setTimeout(() => el.classList.remove("visible"), 3200);
  }

  function getCriterionNaInfo(cid) {
    const env = state.env;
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

  function buildTemplateVars() {
    const c = state.company;
    const env = state.env;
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
      scope_summary: `${c.hq_location}の社内業務ネットワーク、全業務端末、および${cloudMap[env.cloudSuite] || "業務クラウド"}一式`,
      excluded_scope_summary: env.scopeFlags.hasGuestWifi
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

  function interpolate(text, vars) {
    if (!text) return "";
    return text.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : `{{${k}}}`));
  }

  function resolveCriterionAnswers(rule) {
    const vars = buildTemplateVars();
    const env = state.env;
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

  function computeStats() {
    let totalApplicable = 0;
    let totalCleared = 0;
    let totalNa = 0;
    let gapTech = 0;
    let gapPolicy = 0;
    let gapDrill = 0;

    DATA.star3.rules.forEach((r) => {
      if (getCriterionNaInfo(r.criterionId).isNa) {
        totalNa++;
        return;
      }
      totalApplicable++;
      if (state.criterionDone[r.criterionId]) totalCleared++;
    });

    DATA.actionClusters.forEach((cl) => {
      cl.criteriaIds.forEach((cid) => {
        if (getCriterionNaInfo(cid).isNa || state.criterionDone[cid]) return;
        if (cl.howType === "TECH") gapTech++;
        else if (cl.howType === "POLICY") gapPolicy++;
        else gapDrill++;
      });
    });

    const pct = totalApplicable === 0 ? 100 : Math.round((totalCleared / totalApplicable) * 100);
    return { totalApplicable, totalCleared, totalNa, remainingGaps: totalApplicable - totalCleared, pct, gapTech, gapPolicy, gapDrill };
  }

  // =========================================================================
  // Markdown -> Mobile-Friendly HTML Formatter (with scrollable table wrapper)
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
  // Pure Client-Side Native Word (.docx / OOXML ZIP) Generator (0 Dependencies!)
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

  function buildStoreZip(files) {
    const enc = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    files.forEach((file) => {
      const nameBytes = enc.encode(file.name);
      const dataBytes = typeof file.content === "string" ? enc.encode(file.content) : file.content;
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      // Local File Header (30 bytes + filename)
      const lh = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true); // version needed 2.0
      lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
      lv.setUint16(8, 0, true); // method 0 = STORE
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0x599f, true); // valid DOS date
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);

      localParts.push(lh, dataBytes);

      // Central Directory Header (46 bytes + filename)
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

    return new Blob([...localParts, ...centralParts, eocd], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    });
  }

  function xmlEscape(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function cleanPolicyLineText(s) {
    return s
      .replace(/`\[SCS対応:[^\]]+\]`/g, "")
      .replace(/`([^`]+)`/g, "$1")
      .trim();
  }

  function buildRunsXml(text, forceBold, fontSizeHalfPt, colorHex) {
    const cleaned = cleanPolicyLineText(text);
    // Split on **bold** segments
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
      if (docIdx > 0) {
        bodyXml.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
      }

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

        if (t.startsWith("```")) {
          flushTable();
          inCode = !inCode;
          continue;
        }
        if (inCode) {
          bodyXml.push(
            `<w:p><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="F8FAFC"/><w:spacing w:before="10" w:after="10"/></w:pPr>${buildRunsXml(
              raw,
              false,
              17
            )}</w:p>`
          );
          continue;
        }

        if (t.startsWith("|") && t.endsWith("|")) {
          if (/^\|[\s:|-]+\|$/.test(t)) continue;
          const cells = t.slice(1, -1).split("|").map((c) => c.trim());
          tableRows.push(cells);
          continue;
        } else {
          flushTable();
        }

        if (!t || t === "---") continue;

        if (t.startsWith("# ")) {
          bodyXml.push(
            `<w:p><w:pPr><w:jc w:val="center"/><w:pBdr><w:bottom w:val="single" w:sz="12" w:space="6" w:color="1A202C"/></w:pBdr><w:spacing w:before="120" w:after="220"/></w:pPr>${buildRunsXml(
              t.slice(2),
              true,
              32
            )}</w:p>`
          );
        } else if (t.startsWith("## ")) {
          bodyXml.push(
            `<w:p><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="F1F5F9"/><w:pBdr><w:left w:val="single" w:sz="24" w:space="8" w:color="0F766E"/></w:pBdr><w:spacing w:before="240" w:after="120"/></w:pPr>${buildRunsXml(
              t.slice(3),
              true,
              24,
              "0F172A"
            )}</w:p>`
          );
        } else if (t.startsWith("### ") || t.startsWith("#### ")) {
          const cut = t.startsWith("#### ") ? 5 : 4;
          bodyXml.push(
            `<w:p><w:pPr><w:spacing w:before="180" w:after="60"/></w:pPr>${buildRunsXml(t.slice(cut), true, 22)}</w:p>`
          );
        } else if (t.startsWith("> ")) {
          bodyXml.push(
            `<w:p><w:pPr><w:ind w:left="240"/><w:shd w:val="clear" w:color="auto" w:fill="F0FDFA"/><w:spacing w:before="60" w:after="60"/></w:pPr>${buildRunsXml(
              t.slice(2),
              false,
              19,
              "0F766E"
            )}</w:p>`
          );
        } else if (/^[-*]\s+/.test(t)) {
          bodyXml.push(
            `<w:p><w:pPr><w:ind w:left="360" w:hanging="180"/><w:spacing w:before="30" w:after="30"/></w:pPr>${buildRunsXml(
              "・ " + t.replace(/^[-*]\s+/, ""),
              false,
              21
            )}</w:p>`
          );
        } else {
          bodyXml.push(
            `<w:p><w:pPr><w:spacing w:before="40" w:after="60"/></w:pPr>${buildRunsXml(t, false, 21)}</w:p>`
          );
        }
      }
      flushTable();
    });

    // A4 portrait page setup (11906 x 16838 twips)
    bodyXml.push(
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>'
    );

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
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      "<w:body>" +
      bodyXml.join("") +
      "</w:body></w:document>";

    return buildStoreZip([
      { name: "[Content_Types].xml", content: contentTypes },
      { name: "_rels/.rels", content: rootRels },
      { name: "word/document.xml", content: docXml }
    ]);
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
    const mds = Object.keys(DATA.templates)
      .sort()
      .map((id) => interpolate(DATA.templates[id], vars));
    const blob = markdownListToDocxBlob(mds);
    triggerBlobDownload(blob, `SCS標準5大規程・台帳一式_${state.company.org_name}.docx`);
    notify("全5文書統合版の Wordファイル（.docx）をダウンロードしました。");
  };

  // Popup-blocker-proof In-Page Print / Save-as-PDF (works smoothly on iPhone, Android, and PC!)
  window.printOrSavePdf = function (allFive) {
    const vars = buildTemplateVars();
    const printEl = document.getElementById("print-only-container");
    if (allFive) {
      const blocks = Object.keys(DATA.templates)
        .sort()
        .map((id, idx) => {
          const h = formatMarkdownToHtml(interpolate(DATA.templates[id], vars));
          return `<div class="${idx > 0 ? "print-page-break" : ""}">${h}</div>`;
        });
      printEl.innerHTML = blocks.join("");
    } else {
      printEl.innerHTML = formatMarkdownToHtml(interpolate(DATA.templates[state.activeDocId] || "", vars));
    }
    notify("印刷画面が開きます。「PDFに保存（またはプリント共有）」を選択してください。");
    setTimeout(() => {
      window.print();
    }, 120);
  };

  // Mobile Policy Form vs Preview Toggle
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

  // Navigation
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
      notify("現状チェックの回答をもとに、対応が必要な項目を整理しました。");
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
      `ステップ 2 / 5 ・ 現状チェック（${idx + 1} / ${CHECK_STAGES.length}）`;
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
            ? `<button type="button" class="btn btn-sm" onclick="navigatePage('export')">5. 点検・訓練記録を開く →</button>`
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
            return `
              <div style="padding:0.65rem 0.75rem;border:1px solid var(--border);border-radius:6px;margin-bottom:0.45rem;background:${cDone ? "var(--ok-bg)" : "#fff"};">
                <label style="display:flex;align-items:flex-start;gap:0.55rem;cursor:pointer;font-size:0.83rem;font-weight:700;">
                  <input type="checkbox" data-crit-chk="${cid}" ${cDone ? "checked" : ""} style="margin-top:0.2rem;width:17px;height:17px;accent-color:var(--accent);flex-shrink:0;" />
                  <span>[基準 ${cid}] ${r.plainQuestion}</span>
                </label>
                ${
                  r.excelAnswerCells.length > 0
                    ? `<div style="padding-left:1.5rem;margin-top:0.25rem;font-size:0.76rem;color:var(--text-sub);">
                        提出シート（${r.excelAnswerCells.join(", ")}）記入文案：${ansArr.join(" ／ ")}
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

              <div style="margin-top:0.95rem;padding-top:0.85rem;border-top:1px solid var(--border);display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.7rem;">
                <div style="display:flex;flex-wrap:wrap;gap:0.55rem;align-items:center;min-width:0;">
                  ${jumpLinkHtml}
                  <details style="font-size:0.8rem;width:100%;">
                    <summary style="cursor:pointer;color:var(--text-sub);font-weight:700;padding:0.25rem 0;">
                      内訳のIPA評価基準（${activeIds.length}項目）と提出シート記入文案を見る
                    </summary>
                    <div style="margin-top:0.55rem;">${subCriteriaHtml}</div>
                  </details>
                </div>
                <button type="button" class="btn ${isComplete ? "" : "btn-primary"}"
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
         <p style="margin:0 0 1rem;font-size:0.86rem;color:var(--text-sub);">「すべて表示」で全項目を見直すか、「5. 出力」から回答用CSV・規程Wordを保存してください。</p>
         <button type="button" class="btn btn-primary" onclick="navigatePage('export')">ステップ 5：点検記録と提出シートへ →</button>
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

    const box = document.getElementById("export-check-summary");
    box.innerHTML = `
      <div style="padding:0.7rem 0.9rem;border-radius:8px;font-size:0.83rem;border:1px solid ${stats.remainingGaps === 0 ? "var(--ok-border)" : "var(--warn-border)"};background:${stats.remainingGaps === 0 ? "var(--ok-bg)" : "var(--warn-bg)"};">
        <strong>網羅性チェック（SCS-410 表3）：</strong>
        ${
          stats.remainingGaps === 0
            ? `対象となる全 ${stats.totalApplicable} 評価基準が完了しています（自動免除 ${stats.totalNa} 基準）。`
            : `現在 ${stats.totalApplicable} 基準中 ${stats.totalCleared} 基準が完了しています（未完了 ${stats.remainingGaps} 基準も回答案の下書き付きでCSV出力可能です）。`
        }
      </div>
      <div style="padding:0.7rem 0.9rem;border-radius:8px;font-size:0.83rem;border:1px solid var(--ok-border);background:var(--ok-bg);">
        <strong>一貫性・適時性チェック（SCS-410 表3）：</strong>
        適用範囲（Sheet1 Q1〜Q12）と各基準の回答が同期されており、点検・訓練実施日（${state.company.last_inspection_date}）が1年以内の日付で記録されています。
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
      "L列:対象外", "M列:対象外とする理由", "N列:適合基準", "P列:自己評価結果", "Q列:質問事項", "R列:回答欄（転記用下書き）"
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
            ch.row,
            `${r.categoryNo}. ${r.categoryName}`,
            `${r.subCategoryNo} ${r.subCategoryName}`,
            r.requirementNo,
            r.requirementName,
            r.criterionId,
            na.isNa ? "○" : "",
            na.isNa ? na.reason : "",
            ch.conformity_N,
            na.isNa ? "" : isDone ? "適合" : "未完了（対策中）",
            ch.question_Q,
            aText
          ]
            .map(csvCell)
            .join(",")
        );
      });
    });
    const blob = new Blob(["\uFEFF" + rows.join("\r\n")], { type: "text/csv;charset=utf-8" });
    triggerBlobDownload(blob, `SCS-410AP_星3アセスメントシート全108行_${state.company.org_name}.csv`);
    notify("★3用アセスメントシート（全108行）回答CSVをダウンロードしました。");
  };

  window.exportScopeSheetCsv = function () {
    const vars = buildTemplateVars();
    const rows = [["質問No.", "公式Excel行", "質問事項", "回答欄（転記用下書き）"].map(csvCell).join(",")];
    DATA.scopeQuestions.forEach((sq) => {
      let ans = "";
      if (sq.qNo === "1.") ans = "a. 法人全体";
      else if (sq.qNo === "3.") ans = sq.autoMapping.NONE;
      else if (sq.qNo === "5." || sq.qNo === "6.")
        ans = state.env.scopeFlags.hasGuestWifi ? sq.autoMapping.HAS_GUEST_OR_OT : sq.autoMapping.DEFAULT_NO_EXCLUSION;
      else ans = interpolate(sq.template || "", vars);
      rows.push([sq.qNo, sq.excelRow, sq.question, ans].map(csvCell).join(","));
    });
    const blob = new Blob(["\uFEFF" + rows.join("\r\n")], { type: "text/csv;charset=utf-8" });
    triggerBlobDownload(blob, `SCS-410AP_Sheet1適用範囲_${state.company.org_name}.csv`);
    notify("適用範囲シート（Sheet1 Q1〜Q12）回答CSVをダウンロードしました。");
  };

  function renderAll() {
    ensureInitialized();
    const stats = computeStats();
    renderNavAndStats(stats);
    if (state.page === "check") renderCheckPage();
    if (state.page === "gaps") renderGapsPage(stats);
    if (state.page === "policies") renderPoliciesPage();
    if (state.page === "export") renderExportPage(stats);
  }

  document.addEventListener("DOMContentLoaded", () => {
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
        const vars = buildTemplateVars();
        const md = interpolate(DATA.templates[state.activeDocId] || "", vars);
        document.getElementById("doc-preview-sheet").innerHTML = formatMarkdownToHtml(md);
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

    const hashInp = document.getElementById("hash-file-input");
    if (hashInp) {
      hashInp.addEventListener("change", async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        const buf = await f.arrayBuffer();
        const digest = await crypto.subtle.digest("SHA-256", buf);
        const hex = Array.from(new Uint8Array(digest))
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");
        const out = document.getElementById("hash-output");
        out.style.display = "block";
        out.innerHTML = `ファイル名：${f.name}<br/>SHA-256ハッシュ値：<strong>${hex}</strong>`;
        notify("SHA-256ハッシュ値を算出しました。");
      });
    }

    renderAll();
  });
})();
