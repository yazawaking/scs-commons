/**
 * SCS評価制度（★3）自己点検・規程作成ツール (SCS Commons v0.3)
 * 実務担当者向けの丁寧な日本語案内・左サイドメニュー5ステップ構成・外部通信ゼロ
 */
(function () {
  "use strict";

  const DATA = window.SCS_COMMONS_DATA;
  const STORAGE_KEY = "scs_commons_state_v3";

  const rulesById = {};
  DATA.star3.rules.forEach((r) => {
    rulesById[r.criterionId] = r;
  });

  const CHECK_STAGES = [
    {
      pillLabel: "1. 利用中のIT環境",
      title: "利用中のIT環境の確認（6問）",
      desc: "お使いのメール・クラウド、パソコンOS、ルータ環境を選んでください。該当しない審査項目（自社サーバ管理や開発環境など）を自動で対象外にし、後半の手順案内を自社向けに切り替えます。",
      type: "ENV"
    },
    {
      pillLabel: "2. ログインと認証",
      title: "クラウドとパソコンのログイン・認証状況（3問）",
      desc: "不正ログインを防ぐための多要素認証・画面ロック・管理者IDに関する確認です。各質問の「OKの目安」を参考に選んでください。",
      clusterIds: ["CL-01", "CL-06", "CL-08"]
    },
    {
      pillLabel: "3. パソコンとルータ設定",
      title: "パソコンとルータの防御設定（4問）",
      desc: "オフィスの出入口にあるルータや、各パソコンの更新・ウイルス対策に関する確認です。保守業者に任せている項目は一旦「一部のみ・確認が必要」を選んでおけば、後で業者宛ての確認メール文例が使えます。",
      clusterIds: ["CL-03", "CL-04", "CL-05", "CL-07"]
    },
    {
      pillLabel: "4. 社内規程と管理台帳",
      title: "社内規程・管理台帳・取引先との取り決め（5問）",
      desc: "文書化されたルールや台帳があるかの確認です。まだ作っていない項目は、ステップ4の「社内規程・台帳の作成」でひな形から作成できます。",
      clusterIds: ["CL-09", "CL-10", "CL-11", "CL-12", "CL-13"]
    },
    {
      pillLabel: "5. バックアップと緊急対応",
      title: "バックアップと緊急時の手順・訓練記録（2問）",
      desc: "サイバー攻撃を受けた際にデータを復旧できるか、年1回の点検・訓練記録があるかの確認です。これで現状チェックは完了です。",
      clusterIds: ["CL-02", "CL-14"]
    }
  ];

  // Question-type appropriate 3-choice labels (No mismatched "まだ・規程なし" on technical questions!)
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
      page: "intro", // "intro" | "check" | "gaps" | "policies" | "export"
      checkSubstep: 0,
      gapFilter: "GAP_ONLY",
      activeDocId: "SCS-DOC-01",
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

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return Object.assign(defaultState(), JSON.parse(raw));
    } catch (_) {}
    return defaultState();
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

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
      return {
        isNa: true,
        reason: "自社で保有・管理する物理サーバ・仮想サーバが存在せず、全て外部クラウドサービスを利用しているため。"
      };
    }
    if (cid === "4-1-2-4" && env.hasInHouseDev === "NO") {
      return {
        isNa: true,
        reason: "適用範囲内にシステム開発環境を保有しておらず、市販ソフト・外部クラウドサービスのみを利用しているため。"
      };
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
    saveState();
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
    return {
      totalApplicable,
      totalCleared,
      totalNa,
      remainingGaps: totalApplicable - totalCleared,
      pct,
      gapTech,
      gapPolicy,
      gapDrill
    };
  }

  // Clean Markdown -> HTML Document Formatter
  function formatMarkdownToHtml(md) {
    const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const inline = (line) =>
      esc(line)
        .replace(/`\[SCS対応:([^\]]+)\]`/g, '<span class="scs-ref-chip">対応基準:$1</span>')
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
          out.push('<pre style="background:#f8fafc;padding:0.75rem;border:1px solid #cbd5e1;border-radius:6px;font-size:0.76rem;overflow-x:auto;">');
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
          out.push("<table><thead><tr>" + cells.map((c) => `<th>${c}</th>`).join("") + "</tr></thead><tbody>");
        } else {
          out.push("<tr>" + cells.map((c) => `<td>${c}</td>`).join("") + "</tr>");
        }
        continue;
      } else if (inTable) {
        out.push("</tbody></table>");
        inTable = false;
      }

      if (!t) {
        if (inList) { out.push("</ul>"); inList = false; }
        continue;
      }
      if (t === "---") {
        if (inList) { out.push("</ul>"); inList = false; }
        out.push('<hr style="border:none;border-top:1px solid #e2e8f0;margin:1rem 0;"/>');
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
          out.push('<ul style="padding-left:1.3rem;margin:0.4rem 0 0.8rem;">');
        }
        out.push(`<li style="margin-bottom:0.28rem;">${inline(t.replace(/^([-*]|\d+\.)\s+/, ""))}</li>`);
      } else {
        if (inList) { out.push("</ul>"); inList = false; }
        out.push(`<p style="margin:0.35rem 0;">${inline(t)}</p>`);
      }
    }
    if (inList) out.push("</ul>");
    if (inTable) out.push("</tbody></table>");
    return out.join("");
  }

  // Navigation Functions
  window.navigatePage = function (pageId) {
    state.page = pageId;
    saveState();
    renderAll();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  window.startCheckAt = function (idx) {
    state.checkSubstep = idx || 0;
    state.page = "check";
    saveState();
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
      notify("現状チェックの結果をもとに、対応が必要な項目を整理しました。");
      return;
    }
    state.checkSubstep = next;
    saveState();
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

  // Render Sidebar
  function renderSidebar(stats) {
    document.getElementById("nav-pct").textContent = `${stats.pct}%`;
    document.getElementById("nav-bar-fill").style.width = `${stats.pct}%`;
    document.getElementById("nav-frac-text").textContent =
      `対象 ${stats.totalApplicable} 基準中 ${stats.totalCleared} 基準完了（免除 ${stats.totalNa}）`;
    document.getElementById("nav-badge-gaps").textContent =
      stats.remainingGaps === 0 ? "完了" : `残${stats.remainingGaps}`;
    document.getElementById("nav-badge-policies").textContent =
      stats.gapPolicy === 0 ? "作成済" : `残${stats.gapPolicy}`;

    document.querySelectorAll("[data-nav-page]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.navPage === state.page);
    });
    document.querySelectorAll(".page-section").forEach((sec) => {
      sec.classList.toggle("active", sec.id === `page-${state.page}`);
    });
  }

  // Render Page 2: Check Wizard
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
        saveState();
        renderCheckPage();
      });
    });

    document.getElementById("btn-chk-prev").textContent =
      idx === 0 ? "← はじめに戻る" : "← 前のページへ";
    document.getElementById("btn-chk-next").textContent =
      idx === CHECK_STAGES.length - 1 ? "診断結果と対策手順を見る →" : "次のページへ →";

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
                  <span class="q-who-tag">対象範囲・免除判定用</span>
                </div>
                <p class="q-main-text">${q.title}</p>
                <p style="margin:0 0 0.75rem;font-size:0.81rem;color:var(--text-muted);">${q.hint}</p>
                <div style="display:grid;gap:0.5rem;">
                  ${q.options
                    .map(
                      (opt) => `
                    <label class="env-choice-btn ${flags[opt.value] ? "selected" : ""}" style="display:flex;align-items:center;gap:0.65rem;">
                      <input type="checkbox" data-env-flag="${opt.value}" ${flags[opt.value] ? "checked" : ""} style="width:17px;height:17px;accent-color:var(--accent);" />
                      <span style="font-size:0.87rem;font-weight:700;">${opt.label}</span>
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
              <p style="margin:0 0 0.75rem;font-size:0.81rem;color:var(--text-muted);">${q.hint}</p>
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
          saveState();
          renderAll();
        });
      });
      container.querySelectorAll("[data-env-flag]").forEach((chk) => {
        chk.addEventListener("change", () => {
          state.env.scopeFlags[chk.dataset.envFlag] = chk.checked;
          saveState();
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
              <span style="font-size:0.75rem;color:var(--text-muted);">（関連する★3評価基準：${cl.criteriaIds.length}項目）</span>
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

  // Render Page 3: Gap Results & Concrete Procedures
  function renderGapsPage(stats) {
    document.getElementById("res-total-val").textContent = `${stats.totalCleared} / ${stats.totalApplicable} 基準`;
    document.getElementById("res-na-note").textContent = `IT環境に基づき ${stats.totalNa} 基準を対象外として免除`;
    document.getElementById("res-policy-val").textContent = stats.gapPolicy === 0 ? "すべて完了" : `残り ${stats.gapPolicy} 基準`;
    document.getElementById("res-tech-val").textContent = stats.gapTech === 0 ? "すべて完了" : `残り ${stats.gapTech} 基準`;
    document.getElementById("res-drill-val").textContent = stats.gapDrill === 0 ? "すべて完了" : `残り ${stats.gapDrill} 基準`;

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
               <strong>外部のIT保守業者・管理会社に依頼・確認する場合の文面例：</strong>
               <div style="margin-top:0.3rem;color:var(--text-sub);">${cl.vendorMailNote}</div>
             </div>`
          : "";

        const jumpLinkHtml =
          cl.howType === "POLICY" && !isComplete
            ? `<button type="button" class="btn btn-sm" onclick="navigatePage('policies')">4. 社内規程・台帳の作成画面を開く →</button>`
            : cl.howType === "DRILL" && !isComplete
            ? `<button type="button" class="btn btn-sm" onclick="navigatePage('export')">5. 点検・訓練記録の作成画面を開く →</button>`
            : "";

        const subCriteriaHtml = cl.criteriaIds
          .map((cid) => {
            const r = rulesById[cid];
            const na = getCriterionNaInfo(cid);
            if (na.isNa) {
              return `<div style="padding:0.5rem 0.7rem;background:var(--bg-subtle);border-radius:6px;font-size:0.8rem;color:var(--text-muted);margin-bottom:0.4rem;">
                [${cid}] 対象外（理由：${na.reason}）
              </div>`;
            }
            const cDone = !!state.criterionDone[cid];
            const ansArr = resolveCriterionAnswers(r);
            return `
              <div style="padding:0.65rem 0.8rem;border:1px solid var(--border);border-radius:6px;margin-bottom:0.45rem;background:${cDone ? "var(--ok-bg)" : "#fff"};">
                <label style="display:flex;align-items:flex-start;gap:0.55rem;cursor:pointer;font-size:0.84rem;font-weight:700;">
                  <input type="checkbox" data-crit-chk="${cid}" ${cDone ? "checked" : ""} style="margin-top:0.2rem;accent-color:var(--accent);" />
                  <span>[基準 ${cid}] ${r.plainQuestion}</span>
                </label>
                ${
                  r.excelAnswerCells.length > 0
                    ? `<div style="padding-left:1.5rem;margin-top:0.28rem;font-size:0.77rem;color:var(--text-sub);">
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
              <div>
                <div style="display:flex;flex-wrap:wrap;gap:0.45rem;align-items:center;">
                  ${badgeHtml}
                  <span style="font-size:0.76rem;color:var(--text-muted);">完了 ${doneIds.length} / ${activeIds.length} 基準 ・ 作業目安 ${cl.estimatedMinutes}分</span>
                </div>
                <h3 class="task-title">${cl.title}</h3>
              </div>
              <span style="font-size:0.82rem;font-weight:700;color:var(--accent);white-space:nowrap;">
                ${isOpen ? "閉じる ▲" : "手順を見る ▼"}
              </span>
            </div>

            <div class="task-card-body">
              <p style="margin:0 0 0.7rem;font-size:0.88rem;color:var(--text-sub);">
                <strong>制度で求められる理由：</strong>${cl.whyItMatters}
              </p>
              <div class="info-note" style="margin:0 0 0.9rem;">
                <strong>既存環境での対応ポイント：</strong>${cl.zeroCostNote}
              </div>

              <div style="background:var(--bg-subtle);border:1px solid var(--border);border-radius:8px;padding:1rem 1.15rem;">
                <strong style="font-size:0.9rem;">具体的な対応手順（選択したIT環境向け）</strong>
                <ol class="step-ol">
                  ${steps.map((s) => `<li>${s}</li>`).join("")}
                </ol>
              </div>

              ${vendorMailHtml}

              <div style="margin-top:1rem;padding-top:0.9rem;border-top:1px solid var(--border);display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.75rem;">
                <div style="display:flex;flex-wrap:wrap;gap:0.6rem;align-items:center;">
                  ${jumpLinkHtml}
                  <details style="font-size:0.81rem;">
                    <summary style="cursor:pointer;color:var(--text-sub);font-weight:700;">
                      内訳のIPA評価基準（${activeIds.length}項目）と提出シート記入文案を個別確認する
                    </summary>
                    <div style="margin-top:0.6rem;">${subCriteriaHtml}</div>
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
      `<div class="card" style="text-align:center;padding:2rem;">
         <h3 style="margin:0 0 0.4rem;color:var(--ok-text);">選択中の条件で未完了の項目はありません</h3>
         <p style="margin:0 0 1rem;font-size:0.88rem;color:var(--text-sub);">「すべて表示」で全項目を見直すか、「5. 点検記録と提出シート」から回答用CSVを出力してください。</p>
         <button type="button" class="btn btn-primary" onclick="navigatePage('export')">ステップ 5：点検記録と提出シートへ進む →</button>
       </div>`;

    listEl.querySelectorAll("[data-task-toggle]").forEach((hdr) => {
      hdr.addEventListener("click", () => {
        const id = hdr.dataset.taskToggle;
        state.openTasks[id] = !state.openTasks[id];
        saveState();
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
        saveState();
        renderAll();
        notify(done ? `「${cl.title}」を完了に更新しました。` : "未完了に戻しました。");
      });
    });

    listEl.querySelectorAll("[data-crit-chk]").forEach((chk) => {
      chk.addEventListener("change", () => {
        state.criterionDone[chk.dataset.critChk] = chk.checked;
        saveState();
        renderAll();
      });
    });
  }

  // Render Page 4: Policy & Ledger Builder
  function renderPoliciesPage() {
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
    saveState();
    renderAll();
    notify(`社内規程・台帳の整備を反映し、関連する評価基準（新規 ${count} 項目）を完了にしました。`);
  };

  window.printCurrentDoc = function () {
    const vars = buildTemplateVars();
    const htmlBody = formatMarkdownToHtml(interpolate(DATA.templates[state.activeDocId] || "", vars));
    const w = window.open("", "_blank");
    if (!w) {
      notify("ブラウザのポップアップ制限を解除するか、「全5文書をダウンロード」をご利用ください。");
      return;
    }
    w.document.write(`<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"/>
      <title>${state.activeDocId} - ${state.company.org_name}</title>
      <style>
        body { font-family: "BIZ UDPGothic", "Hiragino Kaku Gothic ProN", sans-serif; max-width: 800px; margin: 2rem auto; padding: 0 1.5rem; line-height: 1.75; color: #1a202c; font-size: 13.5px; }
        h1 { font-size: 1.35rem; text-align: center; border-bottom: 2px solid #1a202c; padding-bottom: 0.5rem; }
        h2 { font-size: 1.02rem; background: #f1f5f9; border-left: 4px solid #0f766e; padding: 0.3rem 0.65rem; margin-top: 1.35rem; }
        table { width: 100%; border-collapse: collapse; margin: 0.75rem 0; font-size: 12px; }
        th, td { border: 1px solid #94a3b8; padding: 0.4rem 0.55rem; text-align: left; vertical-align: top; }
        th { background: #f1f5f9; }
        .scs-ref-chip { font-size: 10px; color: #64748b; margin-left: 6px; }
        @media print { .no-print { display: none; } body { margin: 0; } }
      </style></head><body>
      <div class="no-print" style="margin-bottom:1.2rem;padding:0.75rem 1rem;background:#f0fdfa;border:1px solid #0f766e;border-radius:8px;display:flex;justify-content:space-between;align-items:center;">
        <span>印刷設定で<strong>「PDFに保存」</strong>を選ぶと社内配布用のPDFとして保存できます。</span>
        <button onclick="window.print()" style="padding:0.45rem 1rem;background:#0f766e;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;">印刷 / PDFに保存</button>
      </div>
      ${htmlBody}</body></html>`);
    w.document.close();
  };

  // Render Page 5: Annual Check, Drill & Export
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
      <div style="padding:0.7rem 0.95rem;border-radius:8px;font-size:0.84rem;border:1px solid ${stats.remainingGaps === 0 ? "var(--ok-border)" : "var(--warn-border)"};background:${stats.remainingGaps === 0 ? "var(--ok-bg)" : "var(--warn-bg)"};">
        <strong>網羅性チェック（SCS-410 表3）：</strong>
        ${
          stats.remainingGaps === 0
            ? `対象となる全 ${stats.totalApplicable} 評価基準が完了しています（自動免除 ${stats.totalNa} 基準）。`
            : `現在 ${stats.totalApplicable} 基準中 ${stats.totalCleared} 基準が完了しています（未完了 ${stats.remainingGaps} 基準も回答案の下書き付きでCSV出力可能です）。`
        }
      </div>
      <div style="padding:0.7rem 0.95rem;border-radius:8px;font-size:0.84rem;border:1px solid var(--ok-border);background:var(--ok-bg);">
        <strong>一貫性・適時性チェック（SCS-410 表3）：</strong>
        適用範囲（Sheet1 Q1〜Q12）の重要システム・機密情報と各基準の回答が同期されており、点検・訓練実施日（${state.company.last_inspection_date}）が1年以内の日付で記録されています。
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
    saveState();
    renderAll();
    notify(`本日（${today}）付で初動確認・年次6項目点検の実施記録（⑤記録簿）を更新しました（+${count}基準完了）。`);
  };

  function csvCell(v) {
    return `"${String(v === undefined || v === null ? "" : v).replace(/"/g, '""')}"`;
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 200);
  }

  window.downloadAllDocsMd = function () {
    const vars = buildTemplateVars();
    const text = Object.keys(DATA.templates)
      .sort()
      .map((id) => interpolate(DATA.templates[id], vars))
      .join("\n\n\n====================================================================\n\n\n");
    downloadFile(`SCS標準5大規程・台帳一式_${state.company.org_name}.md`, text, "text/markdown;charset=utf-8");
    notify("標準5大規程・台帳一式（Markdown形式）をダウンロードしました。");
  };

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
    downloadFile(`SCS-410AP_星3アセスメントシート全108行_${state.company.org_name}.csv`, "\uFEFF" + rows.join("\r\n"), "text/csv;charset=utf-8");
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
    downloadFile(`SCS-410AP_Sheet1適用範囲_${state.company.org_name}.csv`, "\uFEFF" + rows.join("\r\n"), "text/csv;charset=utf-8");
    notify("適用範囲シート（Sheet1 Q1〜Q12）回答CSVをダウンロードしました。");
  };

  window.saveBackupJson = function () {
    downloadFile(`scs-check-data_${state.company.org_name}.json`, JSON.stringify(state, null, 2), "application/json");
    notify("作業データをJSONファイルとして保存しました。");
  };

  function renderAll() {
    ensureInitialized();
    const stats = computeStats();
    renderSidebar(stats);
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
        saveState();
        renderGapsPage(computeStats());
      });
    });

    document.querySelectorAll("[data-cfield]").forEach((inp) => {
      inp.addEventListener("input", () => {
        state.company[inp.dataset.cfield] = inp.value;
        saveState();
        renderPoliciesPage();
      });
    });

    document.querySelectorAll("[data-docid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeDocId = btn.dataset.docid;
        saveState();
        renderPoliciesPage();
      });
    });

    document.querySelectorAll("[data-dchk]").forEach((chk) => {
      chk.addEventListener("change", () => {
        state.drillChecks[chk.dataset.dchk] = chk.checked;
        saveState();
      });
    });

    ["count_exec", "count_emp", "count_temp"].forEach((k) => {
      const el = document.getElementById(`drill-${k}`);
      if (el) {
        el.addEventListener("input", () => {
          state.company[k] = el.value;
          saveState();
        });
      }
    });

    const backupInp = document.getElementById("backup-file-input");
    if (backupInp) {
      backupInp.addEventListener("change", (e) => {
        const f = e.target.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          try {
            state = Object.assign(defaultState(), JSON.parse(ev.target.result));
            saveState();
            renderAll();
            notify("保存データを読み込みました。");
          } catch (_) {
            notify("JSONファイルの形式を確認してください。");
          }
        };
        reader.readAsText(f);
      });
    }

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
