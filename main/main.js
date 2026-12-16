const DATA_URL = "https://script.google.com/macros/s/AKfycbwisIG5MrtXFguYQHXQ8FrmrnC5HtPRAdLt_uC454Pbm9adNh8fykmFoquCERT0yIIx/exec";

const PRODUCT_CONFIG = {
  "Lovable EX": { title: "Lovable", cardImage: "../img/c_lovable.png", bannerImage: "../img/b_lovable.png" },
  "gimi": { title: "Google Ai Pro", cardImage: "../img/c_gimi.png", bannerImage: "../img/b_gimi.png" },
  "clu": { title: "Claude", cardImage: "../img/c_clu.png", bannerImage: "../img/b_clu.png" },
  "gpt": { title: "ChatGPT", cardImage: "../img/c_gpt.png", bannerImage: "../img/b_gpt.png" },
  "cup": { title: "Capcut Pro Ai", cardImage: "../img/c_cup.png", bannerImage: "../img/b_cup.png" },
  "can": { title: "Canva Pro", cardImage: "../img/c_can.png", bannerImage: "../img/b_can.png" },
  "win": { title: "Activate Windows", cardImage: "../img/c_win.png", bannerImage: "../img/b_win.png" },
  "Lovable_D": { title: "Lovable Download Project", cardImage: "../img/c_lovable_d.png", bannerImage: "../img/b_lovable_d.png"},
  "adobe": { title: "Adobe express", cardImage: "../img/c_adobe.png", bannerImage: "../img/b_adobe.png"},
  "micro": { title: "microsoft office 365 plus", cardImage: "../img/c_micro.png", bannerImage: "../img/b_micro.png"},
  "Wis": { title: "Wispr Flow", cardImage: "../img/c_wis.png", bannerImage: "../img/b_wis.png"},
  "auto": { title: "Autodesk", cardImage: "../img/c_auto.png", bannerImage: "../img/b_auto.png"},
};

const PAYMENT_CONFIG = {
  instapayNumber: "01558143429",
  teldaUsername: "mahmoudmomajed",
  supportPhone: "201274277202"
};

const STORAGE_KEY = "mcaiFlowState";

let PRODUCTS = [];
let currentProduct = null;
let currentVariantIndex = 0;
let appliedCoupon = null;
let activePayMethod = "instapay";

function getProductMeta(key) {
  return PRODUCT_CONFIG[key] || { title: key, cardImage: "../img/logo.png", bannerImage: "../img/logo.png" };
}

function rowsToObjects(rows) {
  if (!rows || !rows.length) return [];
  const headers = rows[0];
  return rows.slice(1).map(row => {
    const obj = {};
    headers.forEach((h, i) => { obj[h] = row[i] !== undefined ? row[i] : ""; });
    return obj;
  });
}

function parseData(json) {
  const products = [];
  (json.sheets || []).forEach(sheet => {
    if (String(sheet.name).trim().toLowerCase() === "code") return;
    const variants = rowsToObjects(sheet.rows).filter(v => String(v.name || "").trim() !== "");
    if (!variants.length) return;
    products.push({ key: sheet.name, variants });
  });
  return products;
}

function isFree(val) {
  return String(val || "").trim().toUpperCase() === "FREE";
}

function toNumber(val) {
  const n = parseFloat(String(val).replace(/[^\d.]/g, ""));
  return isNaN(n) ? null : n;
}

const CACHE_KEY = "site_usd_egp_rate";
const CACHE_DURATION = 24 * 60 * 60 * 1000;
let exchangeRate = 50.0;

async function initCurrencyConverter() {
  const cachedData = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
  if (cachedData && (Date.now() - cachedData.timestamp < CACHE_DURATION) && cachedData.rate) {
    exchangeRate = cachedData.rate;
    return exchangeRate;
  }
  try {
    const response = await fetch("https://open.er-api.com/v6/latest/USD");
    const data = await response.json();
    if (data && data.rates && data.rates.EGP) {
      exchangeRate = data.rates.EGP;
      localStorage.setItem(CACHE_KEY, JSON.stringify({ rate: exchangeRate, timestamp: Date.now() }));
    }
  } catch (error) {
    if (cachedData && cachedData.rate) {
      exchangeRate = cachedData.rate;
    } else {
      exchangeRate = 50.0;
    }
  }
  return exchangeRate;
}

function formatUSD(n) {
  return `$${n.toFixed(2)}`;
}

function formatEGP(n) {
  return `${Math.round(n).toLocaleString("en-US")} ج.م`;
}

function convertUSDToEGP(usd) {
  return Math.round(usd * exchangeRate);
}

function priceWithEGP(usd) {
  if (usd === null || usd === undefined) return "";
  const egp = convertUSDToEGP(usd);
  return `${formatUSD(usd)} <span class="price-egp-hint">(≈ ${formatEGP(egp)})</span>`;
}

function priceLabel(variant) {
  if (isFree(variant.cash)) return "مجاناً";
  const n = toNumber(variant.cash);
  return n !== null ? priceWithEGP(n) : "";
}

function minPriceOf(product) {
  const values = product.variants
    .map(v => (isFree(v.cash) ? 0 : toNumber(v.cash)))
    .filter(n => n !== null);
  return values.length ? Math.min(...values) : null;
}

function sharedValue(variants, field) {
  const values = variants.map(v => String(v[field] || "").trim());
  if (values.every(v => v === "")) return "";
  return values.every(v => v === values[0]) ? values[0] : null;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function renderSkeleton(count) {
  const grid = document.getElementById("catalog-grid");
  grid.innerHTML = "";
  for (let i = 0; i < count; i++) {
    const card = document.createElement("div");
    card.className = "skeleton-card";
    card.innerHTML = `
      <div class="skeleton-img"></div>
      <div class="skeleton-lines">
        <div class="skeleton-line"></div>
        <div class="skeleton-line"></div>
      </div>
    `;
    grid.appendChild(card);
  }
}

function createProductCard(product, i) {
  const meta = getProductMeta(product.key);
  const min = minPriceOf(product);
  const card = document.createElement("div");
  card.className = "product-card";
  card.setAttribute("role", "button");
  card.setAttribute("tabindex", "0");
  card.setAttribute("aria-label", meta.title);
  card.style.animationDelay = "0ms";
  card.innerHTML = `
    <div class="product-card-media">
      <img src="${meta.cardImage}" alt="${escapeHtml(meta.title)}" loading="lazy" onerror="this.style.opacity='0'">
      <div class="product-card-shade"></div>
    </div>
    <div class="product-card-body">
      <h3>${escapeHtml(meta.title)}</h3>
      <div class="product-card-footer">
        <span class="product-card-price" data-usd="${min !== null ? min : ''}">${min !== null ? "يبدأ من " + priceWithEGP(min) : ""}</span>
        <span class="product-card-cta"><i class="fa-solid fa-arrow-left"></i></span>
      </div>
    </div>
  `;
  card.addEventListener("click", () => openFlow(product.key));
  card.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openFlow(product.key);
    }
  });
  return card;
}

function renderCatalogStaggered() {
  const grid = document.getElementById("catalog-grid");
  const status = document.getElementById("catalog-status");

  if (!PRODUCTS.length) {
    grid.innerHTML = "";
    status.classList.remove("hidden");
    status.innerHTML = "<i class=\"fa-solid fa-circle-exclamation\"></i> مفيش باقات متاحة دلوقتي";
    return;
  }
  status.classList.add("hidden");

  const skeletons = Array.from(grid.querySelectorAll(".skeleton-card"));
  const delay = 80;
  let i = 0;

  function addNext() {
    if (i >= PRODUCTS.length) {
      skeletons.forEach(s => s.remove());
      return;
    }
    const card = createProductCard(PRODUCTS[i], i);
    if (skeletons[i]) {
      grid.replaceChild(card, skeletons[i]);
    } else {
      grid.appendChild(card);
    }
    i++;
    if (i < PRODUCTS.length) {
      setTimeout(() => requestAnimationFrame(addNext), delay);
    } else {
      skeletons.slice(i).forEach(s => s.remove());
    }
  }

  requestAnimationFrame(addNext);
}

function findProduct(key) {
  return PRODUCTS.find(p => p.key === key) || null;
}

const STEP_ORDER = ["detail", "extras", "payment", "customer", "invoice"];

function resolveVariantIndex(product, restore) {
  if (!restore) return 0;
  if (restore.variantName) {
    const byName = product.variants.findIndex(v => v.name === restore.variantName);
    if (byName !== -1) return byName;
  }
  if (typeof restore.variantIndex === "number" && restore.variantIndex < product.variants.length) {
    return restore.variantIndex;
  }
  return 0;
}

function openFlow(key, restore) {
  const product = findProduct(key);
  if (!product) return;
  currentProduct = product;
  currentVariantIndex = resolveVariantIndex(product, restore);
  appliedCoupon = (restore && restore.coupon) || null;
  activePayMethod = (restore && restore.payMethod) || "instapay";

  document.getElementById("coupon-input").value = (restore && restore.couponInput) || "";
  document.getElementById("customer-name").value = (restore && restore.customerName) || "";
  document.getElementById("customer-phone").value = (restore && restore.customerPhone) || "";
  document.getElementById("agree-check").checked = !!(restore && restore.agreed);
  document.getElementById("transfer-confirm").checked = !!(restore && restore.transferConfirmed);
  document.getElementById("to-customer-btn").disabled = !(restore && restore.transferConfirmed);

  const msg = document.getElementById("coupon-msg");
  if (appliedCoupon) {
    msg.textContent = "تم تطبيق الكود بنجاح";
    msg.className = "coupon-msg ok";
  } else {
    msg.textContent = "";
    msg.className = "coupon-msg";
  }

  setPayMethod(activePayMethod);
  renderDetail();
  validateCustomerFields();

  const step = (restore && restore.step) || "detail";
  if (step === "extras") renderExtras();
  if (step === "payment" || step === "customer") renderPayment();
  if (step === "invoice" && restore.invoice) renderInvoice(restore.invoice);

  document.getElementById("flow-overlay").classList.add("open");
  document.body.classList.add("modal-open");
  showStep(step, true);
  document.getElementById("flow-close").focus();
  persistState();
}

function closeFlow() {
  document.getElementById("flow-overlay").classList.remove("open");
  document.body.classList.remove("modal-open");
  currentProduct = null;
  appliedCoupon = null;
  localStorage.removeItem(STORAGE_KEY);
}

function hideFlowOnly() {
  document.getElementById("flow-overlay").classList.remove("open");
  document.body.classList.remove("modal-open");
}

function getActiveSteps() {
  if (currentProduct && hasExtras(currentProduct, currentVariantIndex)) {
    return ["detail", "extras", "payment", "customer", "invoice"];
  }
  return ["detail", "payment", "customer", "invoice"];
}

function updateStepDotsVisibility() {
  const activeSteps = getActiveSteps();
  const extrasDot = document.querySelector('.flow-step-dot[data-step="extras"]');
  if (extrasDot) {
    extrasDot.style.display = activeSteps.includes("extras") ? "" : "none";
  }
  let num = 1;
  document.querySelectorAll(".flow-step-dot").forEach(d => {
    if (activeSteps.includes(d.dataset.step)) {
      const numEl = d.querySelector(".flow-step-num");
      if (numEl) numEl.textContent = num++;
    }
  });
  const payBackBtn = document.querySelector('.flow-panel[data-panel="payment"] [data-back]');
  if (payBackBtn) {
    payBackBtn.dataset.back = activeSteps.includes("extras") ? "extras" : "detail";
  }
}

function showStep(step, silent) {
  const activeSteps = getActiveSteps();
  if (!activeSteps.includes(step)) {
    step = step === "extras" ? "payment" : "detail";
  }
  updateStepDotsVisibility();
  document.querySelectorAll(".flow-panel").forEach(p => p.classList.toggle("active", p.dataset.panel === step));
  const stepIndex = activeSteps.indexOf(step);
  document.querySelectorAll(".flow-step-dot").forEach(d => {
    if (!activeSteps.includes(d.dataset.step)) {
      d.classList.remove("active", "done");
      return;
    }
    const dotIndex = activeSteps.indexOf(d.dataset.step);
    d.classList.toggle("active", dotIndex === stepIndex);
    d.classList.toggle("done", dotIndex < stepIndex);
  });
  const fill = document.getElementById("flow-steps-fill");
  if (fill) fill.style.width = stepIndex <= 0 ? "0%" : `${(stepIndex / (activeSteps.length - 1)) * 100}%`;
  const panel = document.querySelector(".flow-panel.active .panel-scroll, .flow-panel.active .detail-body");
  if (panel) panel.scrollTop = 0;
  if (!silent) persistState();
}


function renderDetail() {
  const meta = getProductMeta(currentProduct.key);
  const banner = document.getElementById("detail-banner-img");
  banner.src = meta.bannerImage;
  banner.alt = meta.title;
  document.getElementById("detail-title").textContent = meta.title;

  const list = document.getElementById("variant-list");
  list.innerHTML = "";
  currentProduct.variants.forEach((variant, i) => {
    const row = document.createElement("div");
    const selected = i === currentVariantIndex;
    row.className = "variant-option" + (selected ? " selected" : "");
    row.setAttribute("role", "radio");
    row.setAttribute("aria-checked", String(selected));
    row.setAttribute("tabindex", selected ? "0" : "-1");
    const oldNum = toNumber(variant.out_cash);
    const newNum = isFree(variant.cash) ? 0 : toNumber(variant.cash);
    const showOld = oldNum !== null && newNum !== null && oldNum > newNum;
    row.innerHTML = `
      <span class="variant-option-name">${escapeHtml(variant.name)}</span>
      <span class="variant-option-price">
        ${showOld ? `<span class="variant-option-old">${formatUSD(oldNum)}</span>` : ""}
        <span class="variant-option-new">${priceLabel(variant)}</span>
      </span>
    `;
    row.addEventListener("click", () => selectVariant(i));
    row.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        selectVariant(i);
      }
    });
    list.appendChild(row);
  });

  const infoWrap = document.getElementById("info-blocks");
  infoWrap.innerHTML = "";
  const fields = [
    { key: "dit", title: "تفاصيل الباقة" },
    { key: "how_use", title: "طريقة الاستخدام" },
    { key: "back", title: "سياسة الاسترجاع" }
  ];
  fields.forEach(f => {
    const shared = sharedValue(currentProduct.variants, f.key);
    const text = shared === "" ? "" : (shared !== null ? shared : currentProduct.variants[currentVariantIndex][f.key]);
    if (!text) return;
    const block = document.createElement("div");
    block.className = "info-block";
    block.innerHTML = `<div class="info-block-title">${f.title}</div><div class="info-block-text">${escapeHtml(text)}</div>`;
    infoWrap.appendChild(block);
  });

  const selectedVariant = currentVariant();
  document.getElementById("detail-price").innerHTML = priceLabel(selectedVariant);

  const btn = document.getElementById("to-payment-btn");
  if (btn) {
    if (hasExtras(currentProduct, currentVariantIndex)) {
      btn.innerHTML = `متابعة وتحميل الإضافة <i class="fa-solid fa-arrow-left"></i>`;
    } else {
      btn.innerHTML = `اطلب الباقة دي <i class="fa-solid fa-arrow-left"></i>`;
    }
  }
}

let extrasPlatform = null;

function splitList(val) {
  return String(val || "").split(/[\n,|،;]+/).map(x => x.trim()).filter(Boolean);
}

// mob_ex للأندرويد و abble_ex للآيفون، ولو abble_ex فاضي الاتنين بيستخدموا mob_ex
function mobileExtensions(v) {
  const android = String(v.mob_ex || "").trim();
  const ios = String(v.abble_ex || "").trim();

  if (!ios || ios === android) {
    return android ? [{ url: android, label: "تحميل إضافة الهاتف", icon: "fa-solid fa-download" }] : [];
  }

  const list = [];
  if (android) list.push({ url: android, label: "تحميل إضافة الأندرويد", icon: "fa-brands fa-android" });
  list.push({ url: ios, label: "تحميل إضافة الآيفون", icon: "fa-brands fa-apple" });

  // إضافة جهاز العميل تظهر الأول
  if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) list.reverse();
  return list;
}

function platformData(v, platform) {
  if (platform === "mobile") {
    return {
      ext: mobileExtensions(v),
      vid: String(v.mob_vid || "").trim(),
      browsersAnd: splitList(v.bros_and),
      browsersIos: splitList(v.bros_ph),
      browsersAny: splitList(v.bros)
    };
  }
  const desktopUrl = String(v.EX_url || "").trim();
  return {
    ext: desktopUrl ? [{ url: desktopUrl, label: "تحميل إضافة سطح المكتب", icon: "fa-solid fa-download" }] : [],
    vid: String(v.vid_url || "").trim(),
    browsersAnd: [], browsersIos: [], browsersAny: []
  };
}

function platformHasContent(v, platform) {
  const d = platformData(v, platform);
  return !!(d.ext.length || d.vid || d.browsersAnd.length || d.browsersIos.length || d.browsersAny.length);
}

function hasExtras(product, variantIndex) {
  const v = product.variants[variantIndex];
  return platformHasContent(v, "desktop") || platformHasContent(v, "mobile");
}

function renderExtras() {
  const container = document.getElementById("extras-content");
  container.innerHTML = "";
  const variant = currentProduct.variants[currentVariantIndex];

  const hasDesktop = platformHasContent(variant, "desktop");
  const hasMobile = platformHasContent(variant, "mobile");

  if (!hasDesktop && !hasMobile) {
    container.innerHTML = `<div class="extras-empty"><i class="fa-solid fa-circle-info"></i> مفيش إضافات أو فيديو لهذه الباقة</div>`;
    return;
  }

  // اختيار المنصة الافتراضية
  const isMobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  if (!(extrasPlatform === "desktop" && hasDesktop) && !(extrasPlatform === "mobile" && hasMobile)) {
    if (hasDesktop && hasMobile) extrasPlatform = isMobileDevice ? "mobile" : "desktop";
    else extrasPlatform = hasMobile ? "mobile" : "desktop";
  }

  // تبويب سطح المكتب / الهاتف (يظهر فقط لو الاتنين موجودين)
  if (hasDesktop && hasMobile) {
    const switcher = document.createElement("div");
    switcher.className = "platform-switch";
    switcher.setAttribute("role", "tablist");
    switcher.innerHTML = `
      <button type="button" class="platform-tab ${extrasPlatform === "desktop" ? "active" : ""}" data-platform="desktop" role="tab"><i class="fa-solid fa-desktop"></i> سطح المكتب</button>
      <button type="button" class="platform-tab ${extrasPlatform === "mobile" ? "active" : ""}" data-platform="mobile" role="tab"><i class="fa-solid fa-mobile-screen-button"></i> الهاتف</button>
    `;
    switcher.querySelectorAll(".platform-tab").forEach(btn => {
      btn.addEventListener("click", () => {
        if (extrasPlatform === btn.dataset.platform) return;
        extrasPlatform = btn.dataset.platform;
        renderExtras();
      });
    });
    container.appendChild(switcher);
  }

  const d = platformData(variant, extrasPlatform);
  const isMobile = extrasPlatform === "mobile";

  d.ext.forEach(item => {
    const downloadBlock = document.createElement("div");
    downloadBlock.className = "extras-block";
    downloadBlock.innerHTML = `
      <div class="extras-block-icon"><i class="${item.icon}"></i></div>
      <div class="extras-block-info">
        <div class="extras-block-label">${item.label}</div>
        <div class="extras-block-hint">حمّل الإضافة المطلوبة عشان تقدر تستخدم الباقة</div>
      </div>
      <a href="${item.url}" target="_blank" rel="noopener" class="extras-download-btn"><i class="fa-solid fa-arrow-down"></i> تحميل</a>
    `;
    container.appendChild(downloadBlock);
  });

  // المتصفحات المدعومة على الهاتف
  if (isMobile) {
    const groups = [];
    if (d.browsersAnd.length) groups.push({ icon: "fa-brands fa-android", title: "أندرويد", list: d.browsersAnd, cls: "android" });
    if (d.browsersIos.length) groups.push({ icon: "fa-brands fa-apple", title: "آيفون", list: d.browsersIos, cls: "ios" });
    if (!groups.length && d.browsersAny.length) groups.push({ icon: "fa-solid fa-globe", title: "المتصفحات", list: d.browsersAny, cls: "any" });
    if (groups.length) {
      const brosBlock = document.createElement("div");
      brosBlock.className = "extras-block bros-block";
      brosBlock.innerHTML = `
        <div class="extras-block-icon"><i class="fa-solid fa-globe"></i></div>
        <div class="extras-block-info">
          <div class="extras-block-label">المتصفحات المدعومة</div>
          <div class="extras-block-hint">المتصفحات اللي تقدر تثبّت عليها الإضافة من الهاتف</div>
        </div>
      `;
      const wrap = document.createElement("div");
      wrap.className = "bros-groups";
      groups.forEach(g => {
        const grp = document.createElement("div");
        grp.className = "bros-group " + g.cls;
        const head = document.createElement("div");
        head.className = "bros-group-head";
        head.innerHTML = `<i class="${g.icon}"></i> ${g.title}`;
        const chips = document.createElement("div");
        chips.className = "bros-chips";
        g.list.forEach(name => {
          const chip = document.createElement("span");
          chip.className = "bros-chip";
          chip.textContent = name;
          chips.appendChild(chip);
        });
        grp.appendChild(head);
        grp.appendChild(chips);
        wrap.appendChild(grp);
      });
      brosBlock.appendChild(wrap);
      container.appendChild(brosBlock);
    }
  }

  if (d.vid) {
    const videoBlock = document.createElement("div");
    videoBlock.className = "extras-block extras-video-block";
    const ytMatch = String(d.vid).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{6,})/);
    const labelHtml = `
        <div class="extras-block-icon"><i class="fa-solid fa-play"></i></div>
        <div class="extras-block-info">
          <div class="extras-block-label">${isMobile ? "فيديو شرح الهاتف" : "فيديو الشرح"}</div>
          <div class="extras-block-hint">شاهد الفيديو عشان تعرف طريقة الاستخدام</div>
        </div>
      `;
    if (ytMatch) {
      videoBlock.innerHTML = labelHtml;
      const playerWrap = document.createElement("div");
      playerWrap.className = "mc-player";
      const thumb = `https://img.youtube.com/vi/${ytMatch[1]}/hqdefault.jpg`;
      playerWrap.innerHTML = `
        <div class="mc-player-poster" id="mc-poster">
          <img src="${thumb}" alt="video thumbnail">
          <button class="mc-player-play-btn" id="mc-play-btn"><i class="fa-solid fa-play"></i></button>
        </div>
        <div class="mc-player-frame" id="mc-frame" style="display:none;"></div>
      `;
      videoBlock.appendChild(playerWrap);
      container.appendChild(videoBlock);
      document.getElementById("mc-play-btn").addEventListener("click", function() {
        document.getElementById("mc-poster").style.display = "none";
        const frame = document.getElementById("mc-frame");
        frame.style.display = "block";
        frame.innerHTML = `<iframe src="https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&rel=0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
      });
    } else {
      videoBlock.innerHTML = labelHtml;
      const playerWrap = document.createElement("div");
      playerWrap.className = "mc-player";
      playerWrap.innerHTML = `
        <div class="mc-player-video-wrap">
          <video class="mc-player-video" id="mc-custom-video" preload="metadata" playsinline>
            <source src="${d.vid}" type="video/mp4">
          </video>
          <button class="mc-player-big-play" id="mc-big-play" aria-label="تشغيل"><i class="fa-solid fa-play"></i></button>
        </div>
        <div class="mc-player-controls" id="mc-controls">
          <button class="mc-ctrl-btn" id="mc-pp" aria-label="تشغيل/إيقاف"><i class="fa-solid fa-play"></i></button>
          <div class="mc-progress-wrap" id="mc-progress-wrap">
            <div class="mc-progress-bar"><div class="mc-progress-fill" id="mc-progress-fill"></div></div>
          </div>
          <span class="mc-time" id="mc-time">0:00</span>
          <button class="mc-ctrl-btn" id="mc-mute" aria-label="كتم الصوت"><i class="fa-solid fa-volume-high"></i></button>
          <button class="mc-ctrl-btn" id="mc-fs" aria-label="ملء الشاشة"><i class="fa-solid fa-expand"></i></button>
        </div>
      `;
      videoBlock.appendChild(playerWrap);
      container.appendChild(videoBlock);
      initCustomPlayer();
    }
  }
}

function initCustomPlayer() {
  const video = document.getElementById("mc-custom-video");
  const ppBtn = document.getElementById("mc-pp");
  const bigPlay = document.getElementById("mc-big-play");
  const muteBtn = document.getElementById("mc-mute");
  const progressWrap = document.getElementById("mc-progress-wrap");
  const progressFill = document.getElementById("mc-progress-fill");
  const timeEl = document.getElementById("mc-time");
  const fsBtn = document.getElementById("mc-fs");

  if (!video) return;

  function formatTime(s) {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return m + ":" + (sec < 10 ? "0" : "") + sec;
  }

  function togglePlay() {
    if (video.paused) {
      video.play();
    } else {
      video.pause();
    }
  }

  video.addEventListener("play", function() {
    if (ppBtn) ppBtn.innerHTML = '<i class="fa-solid fa-pause"></i>';
    if (bigPlay) bigPlay.classList.add("hidden");
  });

  video.addEventListener("pause", function() {
    if (ppBtn) ppBtn.innerHTML = '<i class="fa-solid fa-play"></i>';
    if (bigPlay) bigPlay.classList.remove("hidden");
  });

  if (ppBtn) ppBtn.addEventListener("click", togglePlay);
  if (bigPlay) bigPlay.addEventListener("click", togglePlay);

  video.addEventListener("timeupdate", function() {
    if (video.duration) {
      progressFill.style.width = (video.currentTime / video.duration * 100) + "%";
      timeEl.textContent = formatTime(video.currentTime);
    }
  });

  video.addEventListener("ended", function() {
    if (ppBtn) ppBtn.innerHTML = '<i class="fa-solid fa-play"></i>';
    if (bigPlay) bigPlay.classList.remove("hidden");
  });

  if (muteBtn) {
    muteBtn.addEventListener("click", function() {
      video.muted = !video.muted;
      muteBtn.innerHTML = video.muted ? '<i class="fa-solid fa-volume-xmark"></i>' : '<i class="fa-solid fa-volume-high"></i>';
    });
  }

  progressWrap.addEventListener("click", function(e) {
    const rect = progressWrap.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    video.currentTime = ratio * video.duration;
  });

  fsBtn.addEventListener("click", function() {
    if (video.requestFullscreen) video.requestFullscreen();
    else if (video.webkitRequestFullscreen) video.webkitRequestFullscreen();
  });

  video.addEventListener("click", togglePlay);
}

function selectVariant(i) {
  currentVariantIndex = i;
  updateStepDotsVisibility();
  renderDetail();
  persistState();
}

function currentVariant() {
  return currentProduct.variants[currentVariantIndex];
}

function basePrice() {
  const v = currentVariant();
  return isFree(v.cash) ? 0 : (toNumber(v.cash) || 0);
}

function validateCodeRemote(input) {
  const clean = String(input || "").trim();
  if (!clean) return Promise.resolve({ ok: false, message: "اكتب الكود الأول" });
  return fetch(`${DATA_URL}?action=validateCode&code=${encodeURIComponent(clean)}`)
    .then(res => res.json())
    .catch(() => ({ ok: false, message: "تعذر التأكد من الكود، حاول تاني" }));
}

function computeTotal() {
  const base = basePrice();
  const baseEgp = convertUSDToEGP(base);
  if (!appliedCoupon) {
    return { base, baseEgp, discount: 0, discountEgp: 0, final: base, finalEgp: baseEgp, couponKind: "" };
  }
  const rawValue = String(appliedCoupon.value == null ? "" : appliedCoupon.value);
  const value = parseFloat(rawValue.replace(/[^\d.]/g, "")) || 0;
  // نسبة لو النوع فيه percent / % / نسبة / مئوية، أو لو القيمة نفسها مكتوبة بعلامة %
  const isPercent = /percent|pct|%|نسب|مئوي/i.test(String(appliedCoupon.type || "")) || rawValue.includes("%");
  // خصم النسبة: من السعر. خصم المبلغ: بالجنيه المصري مباشرة (مش بالدولار)
  let discountEgp = isPercent ? baseEgp * (Math.min(value, 100) / 100) : value;
  discountEgp = Math.round(Math.min(Math.max(discountEgp, 0), baseEgp));
  const finalEgp = baseEgp - discountEgp;
  const rate = exchangeRate || 1;
  return {
    base,
    baseEgp,
    discount: discountEgp / rate,
    discountEgp,
    final: finalEgp / rate,
    finalEgp,
    couponKind: isPercent ? "percent" : "fixed",
    couponValue: value
  };
}

function renderPayment() {
  const meta = getProductMeta(currentProduct.key);
  const variant = currentVariant();
  const totals = computeTotal();
  const egpAmount = totals.finalEgp;
  document.getElementById("order-summary").innerHTML = `
    <div class="order-summary-name">${escapeHtml(meta.title)}</div>
    <div class="order-summary-plan">${escapeHtml(variant.name)} — <span class="order-summary-usd">${formatUSD(totals.base)}</span></div>
  `;
  const usdLabel = document.getElementById("total-usd-label");
  if (usdLabel) {
    const pctPart = totals.couponKind === "percent" ? ` ${totals.couponValue}%` : "";
    const discountNote = totals.discountEgp > 0
      ? ` — خصم${pctPart} (${formatEGP(totals.discountEgp)})`
      : "";
    usdLabel.textContent = `سعر الباقة: ${formatUSD(totals.base)}${discountNote} (سعر الصرف: 1$ = ${exchangeRate.toFixed(2)} ج.م)`;
  }
  document.getElementById("total-amount").innerHTML = `<span>${formatEGP(egpAmount)}</span>`;
  renderPayDetail();
}

function renderPayDetail() {
  const box = document.getElementById("pay-detail");
  if (activePayMethod === "instapay") {
    box.innerHTML = `حول المبلغ عبر رقم انستا باي<br><strong>${PAYMENT_CONFIG.instapayNumber}</strong><span class="pay-copy" data-copy="${PAYMENT_CONFIG.instapayNumber}"><i class="fa-solid fa-copy"></i> نسخ</span>`;
  } else if (activePayMethod === "telda") {
    box.innerHTML = `حول على اليوزر نيم<br><strong>${PAYMENT_CONFIG.teldaUsername}</strong><span class="pay-copy" data-copy="${PAYMENT_CONFIG.teldaUsername}"><i class="fa-solid fa-copy"></i> نسخ</span>`;
  } else {
    box.innerHTML = `هيتم تحديد بيانات التحويل بعد التواصل مع الدعم الفني وإرسال الفاتورة<br><a class="pay-copy" href="https://wa.me/${PAYMENT_CONFIG.supportPhone}" target="_blank" rel="noopener"><i class="fa-brands fa-whatsapp"></i> تواصل مع الدعم</a>`;
  }
}

function setPayMethod(method) {
  activePayMethod = method;
  document.querySelectorAll(".pay-tab").forEach(t => t.classList.toggle("active", t.dataset.method === method));
  renderPayDetail();
}

function showToast(text) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = text;
  toast.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.remove("show"), 1800);
}

function copyText(text, el) {
  const done = () => {
    showToast("تم النسخ");
    if (el) {
      const original = el.innerHTML;
      el.classList.add("copied");
      el.innerHTML = `<i class="fa-solid fa-check"></i> اتنسخ`;
      setTimeout(() => {
        el.classList.remove("copied");
        el.innerHTML = original;
      }, 1500);
    }
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(done);
  } else {
    done();
  }
}

function isValidEgyptPhone(phone) {
  return /^01[0125][0-9]{8}$/.test(String(phone || "").trim());
}

function validateCustomerFields() {
  const name = document.getElementById("customer-name").value.trim();
  const phone = document.getElementById("customer-phone").value.trim();
  const agreed = document.getElementById("agree-check").checked;
  const nameField = document.getElementById("name-field");
  const phoneField = document.getElementById("phone-field");
  const nameHint = document.getElementById("name-hint");
  const phoneHint = document.getElementById("phone-hint");

  const nameOk = name.length >= 2;
  const phoneOk = isValidEgyptPhone(phone);

  nameField.classList.toggle("invalid", name.length > 0 && !nameOk);
  nameHint.textContent = name.length > 0 && !nameOk ? "اكتب اسمك بالكامل" : "";

  phoneField.classList.toggle("invalid", phone.length > 0 && !phoneOk);
  phoneHint.textContent = phone.length > 0 && !phoneOk ? "رقم الهاتف مش صحيح" : "";

  const valid = nameOk && phoneOk && agreed;
  document.getElementById("to-invoice-btn").disabled = !valid;
  return valid;
}

function buildInvoice() {
  const meta = getProductMeta(currentProduct.key);
  const variant = currentVariant();
  const totals = computeTotal();
  const now = new Date();
  return {
    id: "MC-" + now.getTime().toString(36).toUpperCase(),
    date: `${now.getDate()}/${now.getMonth() + 1}/${now.getFullYear()}`,
    customerName: document.getElementById("customer-name").value.trim(),
    customerPhone: document.getElementById("customer-phone").value.trim(),
    productTitle: meta.title,
    variantName: variant.name,
    basePrice: totals.base,
    couponCode: appliedCoupon ? String(appliedCoupon.code) : "",
    discountAmount: totals.discount,
    discountEgp: totals.discountEgp,
    couponKind: totals.couponKind,
    couponValue: totals.couponValue,
    baseEgp: totals.baseEgp,
    finalPrice: totals.final,
    rateUsed: exchangeRate,
    finalEgp: totals.finalEgp,
    backText: variant.back || ""
  };
}

function renderInvoice(inv) {
  document.getElementById("invoice-id").textContent = "رقم الفاتورة: " + inv.id;
  document.getElementById("invoice-date").textContent = "التاريخ: " + inv.date;
  document.getElementById("invoice-customer").textContent = `${inv.customerName} — ${inv.customerPhone}`;
  document.getElementById("invoice-product").textContent = `${inv.productTitle} — ${inv.variantName}`;
  document.getElementById("invoice-back").textContent = inv.backText;

  const egp = inv.finalEgp !== undefined ? inv.finalEgp : convertUSDToEGP(inv.finalPrice);
  const rate = inv.rateUsed !== undefined ? inv.rateUsed : exchangeRate;

  const table = document.getElementById("invoice-price-table");
  let html = `<div class="invoice-price-line"><span>سعر الباقة (بالدولار)</span><span>${formatUSD(inv.basePrice)}</span></div>`;
  if (inv.couponCode) {
    if (inv.discountEgp !== undefined) {
      const pctTxt = inv.couponKind === "percent" ? ` ${inv.couponValue}%` : "";
      html += `<div class="invoice-price-line"><span>كود الخصم (${escapeHtml(inv.couponCode)})${pctTxt}</span><span>- ${formatEGP(inv.discountEgp)}</span></div>`;
    } else {
      html += `<div class="invoice-price-line"><span>كود الخصم (${escapeHtml(inv.couponCode)})</span><span>- ${formatUSD(inv.discountAmount)}</span></div>`;
    }
  }
  html += `<div class="invoice-price-line"><span>سعر الصرف المعتمد</span><span>1$ = ${rate.toFixed(2)} ج.م</span></div>`;
  if (inv.baseEgp !== undefined) {
    html += `<div class="invoice-price-line"><span>سعر الباقة بالمصري</span><span>${formatEGP(inv.baseEgp)}</span></div>`;
  }
  html += `<div class="invoice-price-line total"><span>المبلغ المحول بالمصري</span><strong>${formatEGP(egp)}</strong></div>`;
  table.innerHTML = html;
}

function persistState() {
  if (!currentProduct) return;
  const activePanel = document.querySelector(".flow-panel.active");
  const variant = currentProduct.variants[currentVariantIndex];
  const state = {
    productKey: currentProduct.key,
    variantIndex: currentVariantIndex,
    variantName: variant ? variant.name : "",
    step: activePanel ? activePanel.dataset.panel : "detail",
    coupon: appliedCoupon,
    couponInput: document.getElementById("coupon-input").value,
    payMethod: activePayMethod,
    transferConfirmed: document.getElementById("transfer-confirm").checked,
    customerName: document.getElementById("customer-name").value,
    customerPhone: document.getElementById("customer-phone").value,
    agreed: document.getElementById("agree-check").checked,
    invoice: window.__lastInvoice || null
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function restoreState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return;
  try {
    const state = JSON.parse(raw);
    if (state.invoice) window.__lastInvoice = state.invoice;
    openFlow(state.productKey, state);
  } catch (e) {
    localStorage.removeItem(STORAGE_KEY);
  }
}

function resetFlow() {
  localStorage.removeItem(STORAGE_KEY);
  window.__lastInvoice = null;
  appliedCoupon = null;
  document.getElementById("coupon-input").value = "";
  document.getElementById("coupon-msg").textContent = "";
  document.getElementById("customer-name").value = "";
  document.getElementById("customer-phone").value = "";
  document.getElementById("agree-check").checked = false;
  document.getElementById("transfer-confirm").checked = false;
  document.getElementById("to-customer-btn").disabled = true;
  document.getElementById("to-invoice-btn").disabled = true;
  document.getElementById("name-field").classList.remove("invalid");
  document.getElementById("phone-field").classList.remove("invalid");
  closeFlow();
}

function handleFlowClose() {
  const activePanel = document.querySelector(".flow-panel.active");
  if (activePanel && activePanel.dataset.panel === "invoice") {
    hideFlowOnly();
  } else {
    resetFlow();
  }
}

function bindEvents() {
  document.getElementById("flow-close").addEventListener("click", handleFlowClose);

  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && document.getElementById("flow-overlay").classList.contains("open")) {
      handleFlowClose();
    }
  });

  document.getElementById("to-payment-btn").addEventListener("click", () => {
    if (hasExtras(currentProduct, currentVariantIndex)) {
      renderExtras();
      showStep("extras");
    } else {
      renderPayment();
      showStep("payment");
    }
  });

  document.querySelectorAll("[data-back]").forEach(btn => {
    btn.addEventListener("click", () => showStep(btn.dataset.back));
  });

  document.getElementById("to-payment-from-extras-btn").addEventListener("click", () => {
    renderPayment();
    showStep("payment");
  });

  document.getElementById("coupon-apply").addEventListener("click", () => {
    const input = document.getElementById("coupon-input").value.trim();
    const msg = document.getElementById("coupon-msg");
    const btn = document.getElementById("coupon-apply");
    msg.textContent = "جاري التأكد من الكود";
    msg.className = "coupon-msg";
    btn.disabled = true;
    validateCodeRemote(input).then(result => {
      btn.disabled = false;
      if (result.ok) {
        appliedCoupon = { code: input, type: result.type, value: result.value };
        msg.textContent = "تم تطبيق الكود بنجاح";
        msg.className = "coupon-msg ok";
      } else {
        appliedCoupon = null;
        msg.textContent = result.message || "الكود غير صحيح";
        msg.className = "coupon-msg error";
      }
      renderPayment();
      persistState();
    });
  });

  document.querySelectorAll(".pay-tab").forEach(tab => {
    tab.addEventListener("click", () => {
      setPayMethod(tab.dataset.method);
      persistState();
    });
  });

  document.getElementById("pay-detail").addEventListener("click", e => {
    const target = e.target.closest(".pay-copy[data-copy]");
    if (target) copyText(target.dataset.copy, target);
  });

  document.getElementById("transfer-confirm").addEventListener("change", e => {
    document.getElementById("to-customer-btn").disabled = !e.target.checked;
    persistState();
  });

  document.getElementById("to-customer-btn").addEventListener("click", () => {
    showStep("customer");
    validateCustomerFields();
  });

  ["customer-name", "customer-phone"].forEach(id => {
    document.getElementById(id).addEventListener("input", () => {
      validateCustomerFields();
      persistState();
    });
  });

  document.getElementById("agree-check").addEventListener("change", () => {
    validateCustomerFields();
    persistState();
  });

  document.getElementById("to-invoice-btn").addEventListener("click", () => {
    const error = document.getElementById("customer-error");
    if (!validateCustomerFields()) {
      error.textContent = "من فضلك اتأكد من البيانات وإنك موافق على السياسة";
      return;
    }
    error.textContent = "";
    const invoice = buildInvoice();
    window.__lastInvoice = invoice;
    renderInvoice(invoice);
    showStep("invoice");
  });

  document.getElementById("download-invoice-btn").addEventListener("click", () => {
    html2canvas(document.getElementById("invoice-card"), { backgroundColor: "#0b0e14", scale: 2, useCORS: true }).then(canvas => {
      const link = document.createElement("a");
      link.download = (window.__lastInvoice ? window.__lastInvoice.id : "invoice") + ".png";
      link.href = canvas.toDataURL("image/png");
      link.click();
    });
  });

  document.getElementById("send-whatsapp-btn").addEventListener("click", () => {
    const inv = window.__lastInvoice;
    if (!inv) return;
    const egp = inv.finalEgp !== undefined ? inv.finalEgp : convertUSDToEGP(inv.finalPrice);
    const text = `مرحبًا، معايا فاتورة رقم ${inv.id}\nالباقة: ${inv.productTitle} - ${inv.variantName}\nالسعر: ${formatUSD(inv.finalPrice)} (المبلغ المحول: ${formatEGP(egp)})\nهبعتلك سكرين التحويل والفاتورة`;
    window.open(`https://wa.me/${PAYMENT_CONFIG.supportPhone}?text=${encodeURIComponent(text)}`, "_blank");
  });

  document.getElementById("new-order-btn").addEventListener("click", resetFlow);
}

document.addEventListener("DOMContentLoaded", () => {
  console.log(
    "%c  MC_Ai  ",
    "color:#6cc4ff;font-weight:900;font-size:2.2rem;background:#050608;padding:10px 24px;border-radius:10px;border:2px solid #2f8fe0;letter-spacing:5px;"
  );
  bindEvents();
  renderSkeleton(6);
  initCurrencyConverter().finally(() => {
    fetch(DATA_URL)
      .then(res => res.json())
      .then(json => {
        PRODUCTS = parseData(json);
        renderCatalogStaggered();
        restoreState();
      })
      .catch(() => {
        document.getElementById("catalog-grid").innerHTML = "";
        const status = document.getElementById("catalog-status");
        status.classList.remove("hidden");
        status.innerHTML = "<i class=\"fa-solid fa-circle-exclamation\"></i> تعذر تحميل الباقات، جرب تحدث الصفحة";
      });
  });
});



console.log(
  '%c ⚙ VERSION %c V5.2.2 ',
  'background: #0f172a; color: #94a3b8; padding: 8px 12px; border-radius: 8px 0 0 8px; font-family: system-ui, sans-serif; font-weight: 600; font-size: 14px;',
  'background: linear-gradient(135deg, #6366f1, #a855f7, #ec4899); color: #ffffff; padding: 8px 16px; border-radius: 0 8px 8px 0; font-family: system-ui, sans-serif; font-weight: 800; font-size: 14px;'
);