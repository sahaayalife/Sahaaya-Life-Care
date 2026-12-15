/**
 * Sahaaya Life Care — Public Website Application Logic
 * - Live IST Date & Time (Asia/Kolkata) updated every second
 * - Config hydration from static JSON or optional connected backend
 * - Dynamic rendering of 5 Services, 5 White Service Area Cards, Gallery Carousel, Contacts & Social links
 * - Responsive mobile menu auto-close on navigation
 * - Enquiry form validation, IST past-date check, optional backend persistence & WhatsApp preparation
 */
(function () {
  "use strict";

  const IST_ZONE = "Asia/Kolkata";
  let activeConfig = structuredClone(window.SAHAAYA_DEFAULT_CONFIG);
  let galleryAutoPlaying = true;
  let bootstrapCarouselInstance = null;

  /* ------------------------------------------------------------------------
     Crisp Blue SVG Icon Builders
     ------------------------------------------------------------------------ */
  function createSvgIcon(kind) {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", "24");
    svg.setAttribute("height", "24");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    const pathsByKind = {
      stethoscope: [
        "M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3",
        "M8 15v1a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6v-4",
        "M20 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"
      ],
      car: [
        "M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2",
        "M7 17a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
        "M9 17h6",
        "M17 17a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"
      ],
      bag: [
        "M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z",
        "M3 6h18",
        "M16 10a4 4 0 0 1-8 0"
      ],
      calendar: [
        "M8 2v4",
        "M16 2v4",
        "M3 10h18",
        "M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"
      ],
      heart: [
        "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"
      ],
      pin: [
        "M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z",
        "M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"
      ]
    };

    const normalized = String(kind || "").toLowerCase();
    let key = "heart";
    if (normalized.includes("hand") || normalized.includes("personal-assist")) key = "handshake";
    else if (normalized.includes("steth") || normalized.includes("health")) key = "stethoscope";
    else if (normalized.includes("car") || normalized.includes("driv")) key = "car";
    else if (normalized.includes("bag") || normalized.includes("daily")) key = "bag";
    else if (normalized.includes("cal") || normalized.includes("appoint")) key = "calendar";
    else if (normalized.includes("pin") || normalized.includes("area")) key = "pin";

    if (key === "handshake") {
      const dList = [
        "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2",
        "M22 21v-2a4 4 0 0 0-3-3.87",
        "M16 3.13a4 4 0 0 1 0 7.75"
      ];
      for (const d of dList) {
        const p = document.createElementNS(svgNS, "path");
        p.setAttribute("d", d);
        svg.appendChild(p);
      }
      const c = document.createElementNS(svgNS, "circle");
      c.setAttribute("cx", "9");
      c.setAttribute("cy", "7");
      c.setAttribute("r", "4");
      svg.appendChild(c);
      return svg;
    }

    for (const d of pathsByKind[key] || pathsByKind.heart) {
      const p = document.createElementNS(svgNS, "path");
      p.setAttribute("d", d);
      svg.appendChild(p);
    }
    return svg;
  }

  function createSocialIconSvg(platform) {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2.1");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    if (platform === "instagram") {
      const rect = document.createElementNS(svgNS, "rect");
      rect.setAttribute("x", "2");
      rect.setAttribute("y", "2");
      rect.setAttribute("width", "20");
      rect.setAttribute("height", "20");
      rect.setAttribute("rx", "5");
      rect.setAttribute("ry", "5");

      const circle = document.createElementNS(svgNS, "circle");
      circle.setAttribute("cx", "12");
      circle.setAttribute("cy", "12");
      circle.setAttribute("r", "4.2");

      const dot = document.createElementNS(svgNS, "circle");
      dot.setAttribute("cx", "17.5");
      dot.setAttribute("cy", "6.5");
      dot.setAttribute("r", "1");
      dot.setAttribute("fill", "currentColor");
      dot.setAttribute("stroke", "none");

      svg.append(rect, circle, dot);
      return svg;
    }

    const box = document.createElementNS(svgNS, "rect");
    box.setAttribute("x", "2");
    box.setAttribute("y", "4");
    box.setAttribute("width", "20");
    box.setAttribute("height", "16");
    box.setAttribute("rx", "4");
    box.setAttribute("ry", "4");

    const play = document.createElementNS(svgNS, "polygon");
    play.setAttribute("points", "10 9 16 12 10 15 10 9");
    play.setAttribute("fill", "currentColor");
    play.setAttribute("stroke", "none");

    svg.append(box, play);
    return svg;
  }

  function sanitizeHttpUrl(url) {
    if (typeof url !== "string") return "";
    const trimmed = url.trim();
    if (!trimmed) return "";
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return trimmed;
      }
    } catch {
      return "";
    }
    return "";
  }

  function sanitizeImageSrc(src) {
    if (typeof src !== "string") return "";
    const trimmed = src.trim();
    if (!trimmed) return "";
    if (/^(assets\/|\/uploads\/|https?:\/\/)/i.test(trimmed)) {
      return trimmed;
    }
    return "";
  }

  function buildWhatsAppUrl(waDigits, message) {
    const cleanDigits = String(waDigits || "").replace(/[^\d]/g, "");
    const text = message ? `?text=${encodeURIComponent(message)}` : "";
    return `https://wa.me/${cleanDigits}${text}`;
  }

  function buildTelUrl(e164Phone) {
    const clean = String(e164Phone || "").replace(/[^\d+]/g, "");
    return `tel:${clean}`;
  }

  function getTodayIstIsoDate() {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: IST_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).formatToParts(new Date());
    const map = {};
    for (const part of parts) {
      map[part.type] = part.value;
    }
    return `${map.year}-${map.month}-${map.day}`;
  }

  /* ------------------------------------------------------------------------
     Live Date & Time (Asia/Kolkata)
     ------------------------------------------------------------------------ */
  function startLiveIstClock() {
    const dateEl = document.getElementById("slcLiveDate");
    const timeEl = document.getElementById("slcLiveTime");
    if (!dateEl || !timeEl) return;

    const dateFormatter = new Intl.DateTimeFormat("en-IN", {
      timeZone: IST_ZONE,
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    });

    const timeFormatter = new Intl.DateTimeFormat("en-IN", {
      timeZone: IST_ZONE,
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      hour12: true
    });

    function renderClock() {
      const now = new Date();
      dateEl.textContent = dateFormatter.format(now);
      timeEl.textContent = timeFormatter.format(now);
    }

    renderClock();
    window.setInterval(renderClock, 1000);
  }

  /* ------------------------------------------------------------------------
     Load Configurable Content
     ------------------------------------------------------------------------ */
  async function loadConfig() {
    const runtime = window.SAHAAYA_RUNTIME || { backendEnabled: false, apiBaseUrl: "" };

    if (runtime.backendEnabled) {
      try {
        const base = String(runtime.apiBaseUrl || "").replace(/\/$/, "");
        const res = await fetch(`${base}/api/public/config`, { cache: "no-store" });
        if (res.ok) {
          const remote = await res.json();
          activeConfig = mergeConfig(window.SAHAAYA_DEFAULT_CONFIG, remote);
          return;
        }
      } catch {
        // Gracefully keep default config
      }
    }

    if (window.location.protocol === "http:" || window.location.protocol === "https:") {
      try {
        const res = await fetch("./data/site-config.json", { cache: "no-store" });
        if (res.ok) {
          const staticJson = await res.json();
          activeConfig = mergeConfig(window.SAHAAYA_DEFAULT_CONFIG, staticJson);
        }
      } catch {
        // Fallback to window.SAHAAYA_DEFAULT_CONFIG
      }
    }
  }

  function mergeConfig(base, override) {
    if (!override || typeof override !== "object") return base;
    const merged = structuredClone(base);

    const textKeys = [
      "businessName",
      "tagline",
      "heroSlogan",
      "announcementTitle",
      "announcementSubtitle",
      "heroLabel",
      "heroHeading",
      "heroDescription",
      "serviceAreasNote"
    ];
    for (const key of textKeys) {
      if (typeof override[key] === "string" && override[key].trim()) {
        merged[key] = override[key].trim();
      }
    }

    if (override.social && typeof override.social === "object") {
      merged.social.instagramUrl = override.social.instagramUrl || "";
      merged.social.youtubeUrl = override.social.youtubeUrl || "";
    }

    if (override.contacts && typeof override.contacts === "object") {
      if (override.contacts.primary) {
        Object.assign(merged.contacts.primary, override.contacts.primary);
      }
      if (override.contacts.official) {
        Object.assign(merged.contacts.official, override.contacts.official);
      }
    }

    if (Array.isArray(override.serviceAreas)) {
      merged.serviceAreas = override.serviceAreas.filter((item) => typeof item === "string" && item.trim());
    }
    if (Array.isArray(override.services) && override.services.length > 0) {
      merged.services = override.services;
    }
    if (Array.isArray(override.gallery) && override.gallery.length > 0) {
      merged.gallery = override.gallery;
    }

    return merged;
  }

  /* ------------------------------------------------------------------------
     Hydrate Page Sections Safely
     ------------------------------------------------------------------------ */
  function hydrateBrandingAndContacts() {
    const c = activeConfig;
    const primary = c.contacts.primary;
    const official = c.contacts.official;

    setText("slcAnnouncementTitle", c.announcementTitle);
    setText("slcAnnouncementSub", c.announcementSubtitle);
    setText("slcHeaderBusinessName", c.businessName);
    setText("slcHeaderTagline", c.tagline);
    setText("slcHeroLabelText", c.heroLabel);
    setText("slcHeroHeading", c.heroHeading);
    setText("slcHeroSubtitle", c.tagline);
    setText("slcHeroDesc", c.heroDescription);

    // Header Call Now & WhatsApp Enquiry buttons
    setAnchor("slcHeaderCallBtn", buildTelUrl(official.e164Phone), "☎ Call Now");
    setAnchor(
      "slcHeaderWaBtn",
      buildWhatsAppUrl(official.waDigits, official.defaultWhatsAppMessage),
      "WhatsApp Enquiry"
    );

    // Hero WhatsApp Enquiry button
    setAnchor(
      "slcHeroWaBtn",
      buildWhatsAppUrl(official.waDigits, official.defaultWhatsAppMessage),
      "WhatsApp Enquiry ↗"
    );

    // Contact Card 1: Jomins George (Primary Contact - 9946760819)
    setText("slcPrimaryLabel", primary.label);
    setText("slcPrimaryName", primary.name);
    setAnchor("slcPrimaryPhone", buildTelUrl(primary.e164Phone), primary.displayPhone);
    setAnchor("slcPrimaryCallBtn", buildTelUrl(primary.e164Phone), `☎ ${primary.callButtonText}`);
    setAnchor(
      "slcPrimaryWaBtn",
      buildWhatsAppUrl(primary.waDigits, primary.defaultWhatsAppMessage),
      `${primary.whatsappButtonText} ↗`
    );

    // Contact Card 2: Sahaaya Life Care (Official Enquiry - 9526494729)
    setText("slcOfficialLabel", official.label);
    setText("slcOfficialName", official.name);
    setAnchor("slcOfficialPhone", buildTelUrl(official.e164Phone), official.displayPhone);
    setAnchor("slcOfficialCallBtn", buildTelUrl(official.e164Phone), `☎ ${official.callButtonText}`);
    setAnchor(
      "slcOfficialWaBtn",
      buildWhatsAppUrl(official.waDigits, official.defaultWhatsAppMessage),
      `${official.whatsappButtonText} ↗`
    );

    // Fixed Bottom Mobile Bar
    setAnchor("slcBottomCallBtn", buildTelUrl(primary.e164Phone), `☎ ${primary.shortCallLabel || "Call Jomins"}`);
    setAnchor(
      "slcBottomWaBtn",
      buildWhatsAppUrl(official.waDigits, official.defaultWhatsAppMessage),
      official.shortWhatsAppLabel || "WhatsApp Sahaaya"
    );

    // Footer contacts
    setText("slcFooterPrimary", `${primary.name}: ${primary.displayPhone}`);
    setAnchor("slcFooterPrimaryLink", buildTelUrl(primary.e164Phone), primary.displayPhone);
    setText("slcFooterOfficial", `${official.name}: ${official.displayPhone}`);
    setAnchor("slcFooterOfficialLink", buildTelUrl(official.e164Phone), official.displayPhone);

    // Direct call fallback buttons inside Enquiry Form
    setAnchor("slcFormDirectCallOfficial", buildTelUrl(official.e164Phone), `☎ Call Sahaaya (${official.displayPhone})`);
    setAnchor("slcFormDirectCallPrimary", buildTelUrl(primary.e164Phone), `☎ Call Jomins (${primary.displayPhone})`);

    renderSocialLinks();
  }

  function renderSocialLinks() {
    const headerWrap = document.getElementById("slcHeaderSocialWrap");
    const footerWrap = document.getElementById("slcFooterSocialWrap");
    const ig = sanitizeHttpUrl(activeConfig.social?.instagramUrl);
    const yt = sanitizeHttpUrl(activeConfig.social?.youtubeUrl);

    if (headerWrap) {
      headerWrap.textContent = "";
      if (ig) {
        headerWrap.appendChild(
          createSocialAnchor(ig, "instagram", "Follow Us on Instagram", "slc-social-pill")
        );
      }
      if (yt) {
        headerWrap.appendChild(
          createSocialAnchor(yt, "youtube", "Subscribe on YouTube", "slc-social-pill")
        );
      }
      headerWrap.classList.toggle("d-none", !ig && !yt);
    }

    if (footerWrap) {
      footerWrap.textContent = "";
      if (ig) {
        footerWrap.appendChild(
          createSocialAnchor(
            ig,
            "instagram",
            "Follow Us on Instagram",
            "slc-social-pill slc-social-pill--footer"
          )
        );
      }
      if (yt) {
        footerWrap.appendChild(
          createSocialAnchor(
            yt,
            "youtube",
            "Subscribe on YouTube",
            "slc-social-pill slc-social-pill--footer"
          )
        );
      }
      footerWrap.classList.toggle("d-none", !ig && !yt);
    }
  }

  function createSocialAnchor(href, platform, label, className) {
    const a = document.createElement("a");
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.className = className;
    a.setAttribute(
      "aria-label",
      platform === "instagram"
        ? "Follow Us on Instagram (@sahaaya_life_care) - opens in a new tab"
        : "Subscribe on YouTube (@sahaayalife) - opens in a new tab"
    );
    a.append(createSocialIconSvg(platform), document.createTextNode(label));
    return a;
  }

  function renderServices() {
    const grid = document.getElementById("slcServicesGrid");
    if (!grid) return;
    grid.textContent = "";

    const official = activeConfig.contacts.official;
    const services = [...activeConfig.services];

    for (const service of services) {
      const col = document.createElement("div");
      // Featured Health Representative card spans full row prominently; remaining 4 sit cleanly in 2x2 grid
      col.className = service.featured ? "col-12" : "col-12 col-md-6";

      const card = document.createElement("article");
      card.id = `service-${service.id}`;
      card.className = service.featured
        ? "slc-service-card slc-service-card--featured"
        : "slc-service-card";

      const topRow = document.createElement("div");
      topRow.className = "d-flex align-items-start justify-content-between gap-2 mb-3";

      const iconWrap = document.createElement("div");
      iconWrap.className = service.featured ? "slc-icon-badge slc-icon-badge--teal mb-0" : "slc-icon-badge mb-0";
      iconWrap.setAttribute("aria-hidden", "true");
      iconWrap.appendChild(createSvgIcon(service.icon || service.id));
      topRow.appendChild(iconWrap);

      if (service.featured && service.badge) {
        const badge = document.createElement("span");
        badge.className = "slc-featured-ribbon";
        badge.textContent = service.badge;
        topRow.appendChild(badge);
      }
      card.appendChild(topRow);

      const title = document.createElement("h3");
      title.className = "h4 fw-bold mb-2";
      title.textContent = service.title;
      card.appendChild(title);

      const desc = document.createElement("p");
      desc.className = "text-secondary mb-2";
      desc.textContent = service.description;
      card.appendChild(desc);

      if (Array.isArray(service.items) && service.items.length > 0) {
        const ul = document.createElement("ul");
        ul.className = service.featured ? "slc-check-list row row-cols-1 row-cols-md-2 g-1" : "slc-check-list";
        for (const item of service.items) {
          const li = document.createElement("li");
          if (service.featured) li.className = "col";
          li.textContent = item;
          ul.appendChild(li);
        }
        card.appendChild(ul);
      }

      if (service.notice) {
        const notice = document.createElement("div");
        notice.className = "slc-notice-box";
        const strong = document.createElement("strong");
        strong.textContent = service.featured ? "Important Care Notice: " : "Availability Note: ";
        notice.appendChild(strong);
        notice.appendChild(document.createTextNode(service.notice));
        card.appendChild(notice);
      }

      const actions = document.createElement("div");
      actions.className = service.featured
        ? "slc-service-actions flex-sm-row align-items-sm-center justify-content-sm-between gap-3"
        : "slc-service-actions";

      const waBtn = document.createElement("a");
      waBtn.className = service.featured ? "slc-btn-primary" : "slc-btn-primary w-100";
      waBtn.href = buildWhatsAppUrl(official.waDigits, service.whatsappMessage);
      waBtn.target = "_blank";
      waBtn.rel = "noopener noreferrer";
      waBtn.textContent = `${service.buttonText} ↗`;
      actions.appendChild(waBtn);

      const formPrefillBtn = document.createElement("button");
      formPrefillBtn.type = "button";
      formPrefillBtn.className = "slc-inline-link-btn";
      formPrefillBtn.textContent = "Or fill the enquiry form for this service";
      formPrefillBtn.addEventListener("click", () => {
        selectServiceInForm(service.dropdownValue || "Other");
      });
      actions.appendChild(formPrefillBtn);

      card.appendChild(actions);
      col.appendChild(card);
      grid.appendChild(col);
    }
  }

  function renderServiceAreas() {
    const noteEl = document.getElementById("slcServiceAreasNote");
    const badgesEl = document.getElementById("slcServiceAreasBadges");
    const contactAreasEl = document.getElementById("slcContactServiceAreas");
    const footerAreasEl = document.getElementById("slcFooterServiceAreas");

    if (noteEl) {
      noteEl.textContent = activeConfig.serviceAreasNote;
    }

    const areas = Array.isArray(activeConfig.serviceAreas) ? activeConfig.serviceAreas : [];
    const official = activeConfig.contacts.official;

    if (contactAreasEl) {
      contactAreasEl.textContent = areas.length > 0 ? `Service Areas: ${areas.join(" · ")}` : "";
    }
    if (footerAreasEl) {
      footerAreasEl.textContent = areas.length > 0 ? `Service Areas: ${areas.join(", ")}` : "";
    }

    const areaListText = areas.length > 0 ? ` (${areas.join(", ")})` : "";
    setAnchor(
      "slcLocationAskBtn",
      buildWhatsAppUrl(
        official.waDigits,
        `Hello Sahaaya Life Care, I would like to check service availability in my area${areaListText}.`
      ),
      "Check Service Availability ↗"
    );

    if (!badgesEl) return;

    badgesEl.textContent = "";

    if (areas.length === 0) {
      const placeholder = document.createElement("div");
      placeholder.className = "slc-area-card";
      const pin = createSvgIcon("pin");
      pin.setAttribute("width", "18");
      pin.setAttribute("height", "18");
      pin.style.color = "var(--slc-blue)";
      placeholder.append(pin, document.createTextNode("Kerala · Availability Confirmed Upon Enquiry"));
      badgesEl.appendChild(placeholder);
      return;
    }

    for (const area of areas) {
      const card = document.createElement("div");
      card.className = "slc-area-card";
      const pin = createSvgIcon("pin");
      pin.setAttribute("width", "18");
      pin.setAttribute("height", "18");
      pin.style.color = "var(--slc-blue)";
      card.append(pin, document.createTextNode(area));
      badgesEl.appendChild(card);
    }
  }

  function renderGallery() {
    const inner = document.getElementById("slcCarouselInner");
    const dots = document.getElementById("slcGalleryDots");
    const carouselEl = document.getElementById("slcGalleryCarousel");
    if (!inner || !dots || !carouselEl) return;

    inner.textContent = "";
    dots.textContent = "";

    const slides = activeConfig.gallery || [];
    slides.forEach((slide, idx) => {
      const safeSrc = sanitizeImageSrc(slide.image);
      if (!safeSrc) return;

      const item = document.createElement("div");
      item.className = idx === 0 ? "carousel-item active" : "carousel-item";

      const imgWrap = document.createElement("div");
      imgWrap.className = "slc-carousel-img-wrap";

      const img = document.createElement("img");
      img.src = safeSrc;
      img.alt = slide.alt || slide.title || "SAHAAYA Life Care personal assistance and elderly care service showcase";
      img.width = 1024;
      img.height = 682;
      img.decoding = "async";
      img.loading = idx === 0 ? "eager" : "lazy";
      imgWrap.appendChild(img);
      item.appendChild(imgWrap);

      const captionBar = document.createElement("div");
      captionBar.className = "slc-carousel-caption-bar";

      const h3 = document.createElement("h3");
      h3.className = "h5 fw-bold mb-1";
      h3.textContent = slide.title || "";
      captionBar.appendChild(h3);

      const p = document.createElement("p");
      p.className = "mb-0 small text-secondary";
      p.textContent = slide.caption || "";
      captionBar.appendChild(p);

      item.appendChild(captionBar);
      inner.appendChild(item);

      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = idx === 0 ? "slc-gallery-dot active" : "slc-gallery-dot";
      dot.setAttribute("data-bs-target", "#slcGalleryCarousel");
      dot.setAttribute("data-bs-slide-to", String(idx));
      dot.setAttribute("aria-label", `Show slide ${idx + 1}: ${slide.title || "Service visual"}`);
      if (idx === 0) dot.setAttribute("aria-current", "true");
      dots.appendChild(dot);
    });

    if (window.bootstrap && window.bootstrap.Carousel) {
      bootstrapCarouselInstance = window.bootstrap.Carousel.getOrCreateInstance(carouselEl, {
        interval: 5500,
        ride: "carousel",
        pause: "hover"
      });
    }

    carouselEl.addEventListener("slid.bs.carousel", (event) => {
      const dotButtons = dots.querySelectorAll(".slc-gallery-dot");
      dotButtons.forEach((btn, idx) => {
        const isActive = idx === event.to;
        btn.classList.toggle("active", isActive);
        if (isActive) {
          btn.setAttribute("aria-current", "true");
        } else {
          btn.removeAttribute("aria-current");
        }
      });
    });

    const toggleBtn = document.getElementById("slcGalleryAutoToggle");
    if (toggleBtn && !toggleBtn.dataset.bound) {
      toggleBtn.dataset.bound = "true";
      toggleBtn.addEventListener("click", () => {
        if (!bootstrapCarouselInstance) return;
        if (galleryAutoPlaying) {
          bootstrapCarouselInstance.pause();
          galleryAutoPlaying = false;
          toggleBtn.textContent = "▶ Resume Auto-Slide";
          toggleBtn.setAttribute("aria-pressed", "true");
        } else {
          bootstrapCarouselInstance.cycle();
          galleryAutoPlaying = true;
          toggleBtn.textContent = "⏸ Pause Auto-Slide";
          toggleBtn.setAttribute("aria-pressed", "false");
        }
      });
    }
  }

  /* ------------------------------------------------------------------------
     Mobile Nav Menu Auto-Collapse on Anchor Click
     ------------------------------------------------------------------------ */
  function setupMobileNavbarAutoClose() {
    const navCollapse = document.getElementById("slcMainNav");
    if (!navCollapse || !window.bootstrap?.Collapse) return;

    navCollapse.querySelectorAll("a.slc-nav-link").forEach((link) => {
      link.addEventListener("click", () => {
        if (navCollapse.classList.contains("show")) {
          const inst = window.bootstrap.Collapse.getOrCreateInstance(navCollapse);
          inst.hide();
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     Enquiry Form & Validation
     ------------------------------------------------------------------------ */
  function selectServiceInForm(serviceValue) {
    const select = document.getElementById("enquiryService");
    const section = document.getElementById("enquiry");
    const nameInput = document.getElementById("enquiryName");
    if (select) {
      for (const opt of select.options) {
        if (opt.value === serviceValue) {
          select.value = serviceValue;
          break;
        }
      }
    }
    if (section) {
      section.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    window.setTimeout(() => {
      if (nameInput) nameInput.focus({ preventScroll: true });
    }, 350);
  }

  function validateMobileNumber(raw) {
    const trimmed = String(raw || "").trim();
    const cleaned = trimmed.replace(/[\s\-()]/g, "");
    if (/^(?:\+?91|0)?([6-9]\d{9})$/.test(cleaned)) {
      const match = cleaned.match(/^(?:\+?91|0)?([6-9]\d{9})$/);
      return { valid: true, formatted: `+91 ${match[1]}` };
    }
    if (/^\+\d{8,15}$/.test(cleaned)) {
      return { valid: true, formatted: cleaned };
    }
    return { valid: false, formatted: "" };
  }

  function setupEnquiryForm() {
    const form = document.getElementById("slcEnquiryForm");
    const dateInput = document.getElementById("enquiryDate");
    if (!form || !dateInput) return;

    const minDate = getTodayIstIsoDate();
    dateInput.min = minDate;
    if (!dateInput.value) {
      dateInput.value = minDate;
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearFormErrors();

      const fullName = document.getElementById("enquiryName").value.trim();
      const rawPhone = document.getElementById("enquiryPhone").value.trim();
      const serviceRequired = document.getElementById("enquiryService").value.trim();
      const district = document.getElementById("enquiryDistrict").value.trim();
      const locationTown = document.getElementById("enquiryLocation").value.trim();
      const preferredDate = document.getElementById("enquiryDate").value.trim();
      const preferredTime = document.getElementById("enquiryTime").value.trim();
      const description = document.getElementById("enquiryDescription").value.trim();
      const contactMethod = document.getElementById("enquiryContactMethod").value.trim();

      let firstInvalidEl = null;

      function flagError(inputId, errId, message) {
        const input = document.getElementById(inputId);
        const err = document.getElementById(errId);
        if (input) {
          input.classList.add("is-invalid");
          if (!firstInvalidEl) firstInvalidEl = input;
        }
        if (err) {
          err.textContent = message;
          err.classList.remove("d-none");
        }
      }

      if (fullName.length < 2) {
        flagError("enquiryName", "errEnquiryName", "Please enter your full name (at least 2 characters).");
      }

      const phoneCheck = validateMobileNumber(rawPhone);
      if (!phoneCheck.valid) {
        flagError(
          "enquiryPhone",
          "errEnquiryPhone",
          "Please enter a valid 10-digit Indian mobile number (or international format with + country code)."
        );
      }

      if (!serviceRequired) {
        flagError("enquiryService", "errEnquiryService", "Please choose the service you require.");
      }

      if (!district) {
        flagError("enquiryDistrict", "errEnquiryDistrict", "Please select your district.");
      }

      if (locationTown.length < 2) {
        flagError("enquiryLocation", "errEnquiryLocation", "Please enter your town or area name.");
      }

      const todayIst = getTodayIstIsoDate();
      if (!preferredDate) {
        flagError("enquiryDate", "errEnquiryDate", "Please select a preferred date.");
      } else if (preferredDate < todayIst) {
        flagError(
          "enquiryDate",
          "errEnquiryDate",
          "Past dates cannot be selected. Please choose today or a future date."
        );
      }

      if (!preferredTime) {
        flagError("enquiryTime", "errEnquiryTime", "Please enter or choose a preferred time.");
      }

      if (description.length < 5) {
        flagError(
          "enquiryDescription",
          "errEnquiryDescription",
          "Please briefly describe the assistance you need (avoid sensitive medical details)."
        );
      }

      if (!contactMethod) {
        flagError("enquiryContactMethod", "errEnquiryContactMethod", "Please choose how we should contact you.");
      }

      if (firstInvalidEl) {
        firstInvalidEl.focus();
        return;
      }

      const payload = {
        fullName,
        mobileNumber: phoneCheck.formatted,
        serviceRequired,
        district,
        locationTown,
        preferredDate,
        preferredTime,
        description,
        preferredContactMethod: contactMethod
      };

      const messageLines = [
        "Hello Sahaaya Life Care,",
        "I would like to enquire about availability for the following service:",
        "",
        `Name: ${payload.fullName}`,
        `Mobile: ${payload.mobileNumber}`,
        `Service Required: ${payload.serviceRequired}`,
        `District: ${payload.district}`,
        `Location / Town: ${payload.locationTown}`,
        `Preferred Date: ${payload.preferredDate}`,
        `Preferred Time: ${payload.preferredTime}`,
        `Preferred Contact Method: ${payload.preferredContactMethod}`,
        `Assistance Needed: ${payload.description}`,
        "",
        "Please contact me to confirm service availability and next steps."
      ];
      const waMessage = messageLines.join("\n");
      const official = activeConfig.contacts.official;
      const waUrl = buildWhatsAppUrl(official.waDigits, waMessage);

      let backendNotice =
        "Prepared for WhatsApp / Phone Enquiry. Please note that opening WhatsApp does not automatically send the message — review the details and tap Send inside WhatsApp.";
      const runtime = window.SAHAAYA_RUNTIME || { backendEnabled: false, apiBaseUrl: "" };
      const submitBtn = document.getElementById("slcEnquirySubmitBtn");
      if (runtime.backendEnabled && runtime.dbConfigured !== false && submitBtn) {
        const origLabel = submitBtn.textContent;
        submitBtn.disabled = true;
        submitBtn.textContent = "Preparing Enquiry...";
        try {
          const base = String(runtime.apiBaseUrl || "").replace(/\/$/, "");
          const response = await fetch(`${base}/api/public/enquiries`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
          });
          const data = await response.json().catch(() => ({}));
          if (response.ok && data.referenceId) {
            backendNotice = `Your enquiry (Reference: ${data.referenceId}) has been recorded for availability review. This is not yet a confirmed booking — our team will contact you shortly. Opening WhatsApp below does not automatically send a message; you must confirm sending it inside WhatsApp.`;
            refreshCustomerBookingsIfSignedIn();
          } else {
            backendNotice =
              "We could not record the enquiry on the server right now, so please send the prepared WhatsApp message or call us directly.";
          }
        } catch {
          backendNotice =
            "Server connection unavailable right now. Please tap the WhatsApp button below (and press Send in WhatsApp) or call us directly.";
        } finally {
          submitBtn.disabled = false;
          submitBtn.textContent = origLabel;
        }
      }

      const resultBox = document.getElementById("slcEnquiryResult");
      const statusText = document.getElementById("slcEnquiryStatusText");
      const previewEl = document.getElementById("slcEnquiryWaPreview");
      const sendWaBtn = document.getElementById("slcEnquirySendWaBtn");

      if (statusText) statusText.textContent = backendNotice;
      if (previewEl) previewEl.textContent = waMessage;
      if (sendWaBtn) {
        sendWaBtn.href = waUrl;
        sendWaBtn.textContent = `Send Enquiry via WhatsApp (${official.displayPhone}) ↗`;
      }
      if (resultBox) {
        resultBox.classList.remove("d-none");
        resultBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    });
  }

  function clearFormErrors() {
    document.querySelectorAll("#slcEnquiryForm .is-invalid").forEach((el) => {
      el.classList.remove("is-invalid");
    });
    document.querySelectorAll("#slcEnquiryForm .invalid-feedback").forEach((el) => {
      el.textContent = "";
      el.classList.add("d-none");
    });
  }

  /* ------------------------------------------------------------------------
     Customer Portal (Registration, Login & Live Booking Status)
     ------------------------------------------------------------------------ */
  let currentCustomer = null;

  function showCustomerAlert(message, isError = true) {
    const errEl = document.getElementById("slcCustAuthAlert");
    const infoEl = document.getElementById("slcCustInfoAlert");
    if (!errEl || !infoEl) return;
    errEl.classList.add("d-none");
    infoEl.classList.add("d-none");
    if (!message) return;
    const target = isError ? errEl : infoEl;
    target.textContent = message;
    target.classList.remove("d-none");
  }

  function applyCustomerToEnquiryForm(customer) {
    if (!customer) return;
    const nameEl = document.getElementById("enquiryName");
    const phoneEl = document.getElementById("enquiryPhone");
    const distEl = document.getElementById("enquiryDistrict");
    const locEl = document.getElementById("enquiryLocation");
    if (nameEl && !nameEl.value) nameEl.value = customer.fullName || "";
    if (phoneEl && !phoneEl.value) phoneEl.value = customer.phone || "";
    if (locEl && !locEl.value && customer.locationTown) locEl.value = customer.locationTown;
    if (distEl && !distEl.value && customer.district) {
      for (const opt of distEl.options) {
        if (opt.value.toLowerCase() === customer.district.toLowerCase()) {
          distEl.value = opt.value;
          break;
        }
      }
    }
  }

  async function refreshCustomerBookingsIfSignedIn() {
    if (!currentCustomer) return;
    const runtime = window.SAHAAYA_RUNTIME || { backendEnabled: false, apiBaseUrl: "" };
    if (!runtime.backendEnabled) return;
    const base = String(runtime.apiBaseUrl || "").replace(/\/$/, "");
    const list = document.getElementById("slcCustBookingsList");
    if (!list) return;

    try {
      const res = await fetch(`${base}/api/customer/bookings`, { credentials: "same-origin" });
      if (!res.ok) return;
      const data = await res.json();
      const bookings = data.bookings || [];
      list.textContent = "";
      if (bookings.length === 0) {
        const empty = document.createElement("p");
        empty.className = "small text-secondary mb-0";
        empty.textContent = "You have not submitted any bookings while signed in yet. Use the form above to request support.";
        list.appendChild(empty);
        return;
      }

      for (const b of bookings) {
        const row = document.createElement("div");
        row.className = "p-3 rounded-3 border bg-white";

        const top = document.createElement("div");
        top.className = "d-flex flex-wrap justify-content-between align-items-center gap-2";

        const title = document.createElement("div");
        title.className = "fw-bold small";
        title.style.color = "var(--slc-navy)";
        title.textContent = `${b.service_required} · ${b.preferred_date} ${b.preferred_time} (${b.reference_id})`;

        const badge = document.createElement("span");
        badge.className = "badge rounded-pill";
        badge.style.backgroundColor = b.status === "Confirmed" ? "var(--slc-leaf-green)" : "var(--slc-blue)";
        badge.style.color = "#FFFFFF";
        badge.textContent = b.status;

        top.append(title, badge);

        const meta = document.createElement("div");
        meta.className = "small text-secondary mt-1";
        meta.textContent = `Location: ${b.location_town}, ${b.district}${
          b.assigned_assistant_name ? ` · Assigned Assistant: ${b.assigned_assistant_name}` : ""
        }`;

        row.append(top, meta);

        if (b.status !== "Completed" && b.status !== "Cancelled") {
          const cancelBtn = document.createElement("button");
          cancelBtn.type = "button";
          cancelBtn.className = "btn btn-sm btn-outline-danger mt-2";
          cancelBtn.textContent = "Cancel Request";
          cancelBtn.addEventListener("click", async () => {
            const cRes = await fetch(`${base}/api/customer/bookings/${b.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              credentials: "same-origin",
              body: JSON.stringify({ status: "Cancelled" })
            });
            if (cRes.ok) {
              showCustomerAlert(`Booking ${b.reference_id} cancelled.`, false);
              refreshCustomerBookingsIfSignedIn();
            }
          });
          row.appendChild(cancelBtn);
        }

        list.appendChild(row);
      }
    } catch {
      // ignore transient errors
    }
  }

  function renderCustomerPortalState() {
    const guestPanel = document.getElementById("slcCustGuestPanel");
    const signedPanel = document.getElementById("slcCustSignedInPanel");
    const logoutBtn = document.getElementById("slcCustLogoutBtn");
    if (!guestPanel || !signedPanel || !logoutBtn) return;

    if (currentCustomer) {
      guestPanel.classList.add("d-none");
      signedPanel.classList.remove("d-none");
      logoutBtn.classList.remove("d-none");
      setText("slcCustGreetingName", currentCustomer.fullName);
      setText(
        "slcCustGreetingMeta",
        `${currentCustomer.phone}${currentCustomer.email ? ` · ${currentCustomer.email}` : ""}`
      );
      applyCustomerToEnquiryForm(currentCustomer);
      refreshCustomerBookingsIfSignedIn();
    } else {
      guestPanel.classList.remove("d-none");
      signedPanel.classList.add("d-none");
      logoutBtn.classList.add("d-none");
    }
  }

  async function setupCustomerPortal() {
    const portal = document.getElementById("slcCustomerPortalCard");
    if (!portal) return;

    const runtime = window.SAHAAYA_RUNTIME || { backendEnabled: false, apiBaseUrl: "" };
    if (!runtime.backendEnabled || runtime.dbConfigured === false) {
      portal.classList.add("d-none");
      return;
    }
    portal.classList.remove("d-none");
    const base = String(runtime.apiBaseUrl || "").replace(/\/$/, "");

    const loginBtn = document.getElementById("slcShowCustLoginBtn");
    const regBtn = document.getElementById("slcShowCustRegisterBtn");
    const loginForm = document.getElementById("slcCustLoginForm");
    const regForm = document.getElementById("slcCustRegisterForm");

    loginBtn?.addEventListener("click", () => {
      loginForm?.classList.remove("d-none");
      regForm?.classList.add("d-none");
      loginBtn.className = "btn btn-sm btn-primary rounded-pill px-3";
      if (regBtn) regBtn.className = "btn btn-sm btn-outline-primary rounded-pill px-3";
      showCustomerAlert("");
    });

    regBtn?.addEventListener("click", () => {
      regForm?.classList.remove("d-none");
      loginForm?.classList.add("d-none");
      regBtn.className = "btn btn-sm btn-primary rounded-pill px-3";
      if (loginBtn) loginBtn.className = "btn btn-sm btn-outline-primary rounded-pill px-3";
      showCustomerAlert("");
    });

    loginForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      showCustomerAlert("");
      try {
        const res = await fetch(`${base}/api/customer/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            identifier: document.getElementById("custLoginId").value.trim(),
            password: document.getElementById("custLoginPass").value
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          showCustomerAlert(data.error || "Sign in failed.", true);
          return;
        }
        currentCustomer = data.customer;
        document.getElementById("custLoginPass").value = "";
        showCustomerAlert("Signed in successfully. Your bookings are shown below.", false);
        renderCustomerPortalState();
      } catch {
        showCustomerAlert("Unable to reach server right now.", true);
      }
    });

    regForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      showCustomerAlert("");
      try {
        const res = await fetch(`${base}/api/customer/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            fullName: document.getElementById("custRegName").value.trim(),
            phone: document.getElementById("custRegPhone").value.trim(),
            email: document.getElementById("custRegEmail").value.trim(),
            district: document.getElementById("custRegDistrict").value.trim(),
            locationTown: document.getElementById("custRegLocation").value.trim(),
            password: document.getElementById("custRegPass").value
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          showCustomerAlert(data.error || "Registration failed.", true);
          return;
        }
        currentCustomer = data.customer;
        regForm.reset();
        showCustomerAlert("Account created and signed in!", false);
        renderCustomerPortalState();
      } catch {
        showCustomerAlert("Unable to reach server right now.", true);
      }
    });

    document.getElementById("slcCustLogoutBtn")?.addEventListener("click", async () => {
      await fetch(`${base}/api/customer/logout`, { method: "POST", credentials: "same-origin" }).catch(() => {});
      currentCustomer = null;
      showCustomerAlert("Signed out.", false);
      renderCustomerPortalState();
    });

    document.getElementById("slcCustRefreshBookingsBtn")?.addEventListener("click", refreshCustomerBookingsIfSignedIn);

    try {
      const meRes = await fetch(`${base}/api/customer/me`, { credentials: "same-origin" });
      if (meRes.ok) {
        const me = await meRes.json();
        if (me.authenticated) currentCustomer = me.customer;
      }
    } catch {
      // ignore if offline
    }
    renderCustomerPortalState();
  }

  function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  function setAnchor(id, href, text) {
    const el = document.getElementById(id);
    if (!el) return;
    el.href = href;
    if (text) el.textContent = text;
  }

  async function detectApiRuntime() {
    const existing = window.SAHAAYA_RUNTIME || { backendEnabled: false, apiBaseUrl: "" };
    if (existing.backendEnabled) return;
    if (window.location.protocol !== "http:" && window.location.protocol !== "https:") return;
    if (window.location.hostname.endsWith(".github.io")) return;

    try {
      const res = await fetch("./api/health", { cache: "no-store" });
      if (!res.ok) return;
      const health = await res.json();
      if (health && health.ok) {
        window.SAHAAYA_RUNTIME = {
          backendEnabled: true,
          apiBaseUrl: "",
          dbConfigured: Boolean(health.dbConfigured)
        };
      }
    } catch {
      // Static-only hosting fallback
    }
  }

  async function init() {
    startLiveIstClock();
    hydrateBrandingAndContacts();
    renderServices();
    renderServiceAreas();
    renderGallery();
    setupMobileNavbarAutoClose();
    setupEnquiryForm();

    await detectApiRuntime();
    await loadConfig();
    hydrateBrandingAndContacts();
    renderServices();
    renderServiceAreas();
    renderGallery();
    await setupCustomerPortal();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
