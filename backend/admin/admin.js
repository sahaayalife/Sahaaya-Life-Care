(function () {
  "use strict";

  let currentConfig = null;
  let currentAssistants = [];
  let adminUsername = "";

  const ENQUIRY_STATUSES = [
    "New",
    "Contacted",
    "Availability Checking",
    "Confirmed",
    "Completed",
    "Cancelled"
  ];

  const ASSISTANT_STATUSES = ["Available", "Busy", "Inactive"];
  const APPOINTMENT_STATUSES = ["Scheduled", "Completed", "Cancelled"];

  async function apiFetch(url, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (options.method && options.method !== "GET") {
      headers["X-SLC-Admin-Request"] = "1";
    }
    if (options.body && !(options.body instanceof FormData)) {
      headers["Content-Type"] = "application/json";
    }
    const res = await fetch(url, { ...options, headers, credentials: "same-origin" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  function showToast(msg, isError = false) {
    const el = document.getElementById("adminToast");
    if (!el) return;
    el.textContent = msg;
    el.className = `mb-3 ${isError ? "slc-alert-danger" : "slc-alert-blue"}`;
    el.classList.remove("d-none");
    window.setTimeout(() => el.classList.add("d-none"), 4500);
  }

  function switchTab(tabName) {
    document.querySelectorAll("#adminTabs .nav-link").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });
    document.querySelectorAll(".admin-tab-pane").forEach((pane) => {
      pane.classList.toggle("d-none", pane.id !== `tab-${tabName}`);
    });
  }

  async function checkSession() {
    try {
      const me = await apiFetch("/api/admin/me");
      if (me.authenticated) {
        adminUsername = me.username;
        showDashboard();
        return;
      }
    } catch {
      // Not signed in
    }
    showLogin();
  }

  function showLogin() {
    document.getElementById("adminLoginSection").classList.remove("d-none");
    document.getElementById("adminDashboardSection").classList.add("d-none");
    document.getElementById("adminLogoutBtn").classList.add("d-none");
  }

  async function showDashboard() {
    document.getElementById("adminLoginSection").classList.add("d-none");
    document.getElementById("adminDashboardSection").classList.remove("d-none");
    document.getElementById("adminLogoutBtn").classList.remove("d-none");
    document.getElementById("adminUserLabel").textContent = adminUsername;
    await loadAssistants();
    await Promise.all([loadEnquiries(), loadAppointments(), loadConfig()]);
  }

  /* ------------------------------------------------------------------------
     Enquiries Tab
     ------------------------------------------------------------------------ */
  async function loadEnquiries() {
    const status = document.getElementById("enqFilterStatus").value;
    const search = document.getElementById("enqSearchInput").value.trim();
    const qs = new URLSearchParams();
    if (status) qs.set("status", status);
    if (search) qs.set("search", search);

    const data = await apiFetch(`/api/admin/enquiries?${qs.toString()}`);
    renderEnquiries(data.enquiries || []);
  }

  function renderEnquiries(items) {
    const list = document.getElementById("enquiriesList");
    list.textContent = "";
    if (items.length === 0) {
      const empty = document.createElement("p");
      empty.className = "text-secondary mb-0";
      empty.textContent = "No enquiries match the current filter.";
      list.appendChild(empty);
      return;
    }

    for (const enq of items) {
      const card = document.createElement("div");
      card.className = "p-3 border rounded-4 bg-light";

      const top = document.createElement("div");
      top.className = "d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2";

      const left = document.createElement("div");
      const title = document.createElement("div");
      title.className = "fw-bold";
      title.textContent = `${enq.full_name} · ${enq.mobile_number} (${enq.reference_id})`;
      const meta = document.createElement("div");
      meta.className = "small text-secondary";
      meta.textContent = `${enq.service_required} · ${enq.district}, ${enq.location_town} · Requested: ${enq.preferred_date} ${enq.preferred_time} · Contact via: ${enq.preferred_contact_method}${
        enq.assigned_assistant_name ? ` · Assigned: ${enq.assigned_assistant_name}` : ""
      }`;
      left.append(title, meta);

      const badge = document.createElement("span");
      badge.className = `slc-status-badge status-${enq.status}`;
      badge.textContent = enq.status;

      top.append(left, badge);

      const desc = document.createElement("p");
      desc.className = "small mb-2";
      desc.textContent = enq.description;

      const controls = document.createElement("div");
      controls.className = "row g-2 align-items-end";

      const statusCol = document.createElement("div");
      statusCol.className = "col-12 col-md-2";
      const statusSel = document.createElement("select");
      statusSel.className = "form-select form-select-sm";
      for (const st of ENQUIRY_STATUSES) {
        const opt = document.createElement("option");
        opt.value = st;
        opt.textContent = st;
        if (st === enq.status) opt.selected = true;
        statusSel.appendChild(opt);
      }
      statusCol.appendChild(statusSel);

      const astCol = document.createElement("div");
      astCol.className = "col-12 col-md-3";
      const astSel = document.createElement("select");
      astSel.className = "form-select form-select-sm";
      const noneOpt = document.createElement("option");
      noneOpt.value = "";
      noneOpt.textContent = "-- Assign Assistant --";
      astSel.appendChild(noneOpt);
      for (const ast of currentAssistants) {
        const opt = document.createElement("option");
        opt.value = String(ast.id);
        opt.textContent = `${ast.full_name} (${ast.availability_status})`;
        if (Number(enq.assigned_assistant_id) === Number(ast.id)) opt.selected = true;
        astSel.appendChild(opt);
      }
      astCol.appendChild(astSel);

      const notesCol = document.createElement("div");
      notesCol.className = "col-12 col-md-3";
      const notesInput = document.createElement("input");
      notesInput.type = "text";
      notesInput.className = "form-control form-control-sm";
      notesInput.placeholder = "Internal admin notes...";
      notesInput.value = enq.admin_notes || "";
      notesCol.appendChild(notesInput);

      const btnCol = document.createElement("div");
      btnCol.className = "col-12 col-md-4 d-flex gap-2";
      const saveBtn = document.createElement("button");
      saveBtn.type = "button";
      saveBtn.className = "btn btn-sm btn-primary";
      saveBtn.textContent = "Update";
      saveBtn.addEventListener("click", async () => {
        try {
          await apiFetch(`/api/admin/enquiries/${enq.id}`, {
            method: "PATCH",
            body: JSON.stringify({
              status: statusSel.value,
              adminNotes: notesInput.value,
              assignedAssistantId: astSel.value ? Number(astSel.value) : null
            })
          });
          showToast(`Updated enquiry ${enq.reference_id} to "${statusSel.value}".`);
          await loadEnquiries();
        } catch (err) {
          showToast(err.message, true);
        }
      });

      const promoteBtn = document.createElement("button");
      promoteBtn.type = "button";
      promoteBtn.className = "btn btn-sm btn-outline-primary";
      promoteBtn.textContent = "Confirm Appointment";
      promoteBtn.addEventListener("click", () => {
        document.getElementById("apptEnquiryId").value = String(enq.id);
        document.getElementById("apptName").value = enq.full_name;
        document.getElementById("apptPhone").value = enq.mobile_number;
        document.getElementById("apptService").value = enq.service_required;
        document.getElementById("apptDate").value = enq.preferred_date;
        document.getElementById("apptTime").value = enq.preferred_time;
        document.getElementById("apptLocation").value = `${enq.location_town}, ${enq.district}`;
        document.getElementById("apptStaff").value = enq.assigned_assistant_name || "";
        document.getElementById("apptNotes").value = enq.description;
        switchTab("appointments");
      });

      btnCol.append(saveBtn, promoteBtn);
      controls.append(statusCol, astCol, notesCol, btnCol);
      card.append(top, desc, controls);
      list.appendChild(card);
    }
  }

  /* ------------------------------------------------------------------------
     Personal Assistants Tab
     ------------------------------------------------------------------------ */
  async function loadAssistants() {
    const data = await apiFetch("/api/admin/assistants");
    currentAssistants = data.assistants || [];
    renderAssistants(currentAssistants);
  }

  function renderAssistants(items) {
    const list = document.getElementById("assistantsList");
    if (!list) return;
    list.textContent = "";
    if (items.length === 0) {
      const empty = document.createElement("p");
      empty.className = "text-secondary mb-0";
      empty.textContent = "No personal assistants added yet.";
      list.appendChild(empty);
      return;
    }

    for (const ast of items) {
      const card = document.createElement("div");
      card.className = "p-3 border rounded-4 bg-light";

      const top = document.createElement("div");
      top.className = "d-flex justify-content-between align-items-start gap-2 mb-1";
      const title = document.createElement("div");
      title.className = "fw-bold";
      title.textContent = `${ast.full_name} · ${ast.role_type}`;
      const badge = document.createElement("span");
      badge.className = `slc-status-badge ${
        ast.availability_status === "Available" ? "status-Confirmed" : "status-Availability Checking"
      }`;
      badge.textContent = ast.availability_status;
      top.append(title, badge);

      const meta = document.createElement("div");
      meta.className = "small text-secondary mb-2";
      meta.textContent = `Phone: ${ast.phone}${ast.service_area ? ` · Area: ${ast.service_area}` : ""}`;

      const notes = document.createElement("div");
      notes.className = "small mb-2";
      notes.textContent = ast.notes || "";

      const row = document.createElement("div");
      row.className = "d-flex flex-wrap gap-2";

      const sel = document.createElement("select");
      sel.className = "form-select form-select-sm";
      sel.style.width = "auto";
      for (const st of ASSISTANT_STATUSES) {
        const opt = document.createElement("option");
        opt.value = st;
        opt.textContent = st;
        if (st === ast.availability_status) opt.selected = true;
        sel.appendChild(opt);
      }

      const updBtn = document.createElement("button");
      updBtn.type = "button";
      updBtn.className = "btn btn-sm btn-primary";
      updBtn.textContent = "Update Status";
      updBtn.addEventListener("click", async () => {
        try {
          await apiFetch(`/api/admin/assistants/${ast.id}`, {
            method: "PATCH",
            body: JSON.stringify({ availabilityStatus: sel.value })
          });
          showToast(`Updated ${ast.full_name} to ${sel.value}.`);
          await loadAssistants();
          await loadEnquiries();
        } catch (err) {
          showToast(err.message, true);
        }
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-sm btn-outline-danger";
      delBtn.textContent = "Remove";
      delBtn.addEventListener("click", async () => {
        try {
          await apiFetch(`/api/admin/assistants/${ast.id}`, { method: "DELETE" });
          showToast("Assistant removed.");
          await loadAssistants();
          await loadEnquiries();
        } catch (err) {
          showToast(err.message, true);
        }
      });

      row.append(sel, updBtn, delBtn);
      card.append(top, meta, notes, row);
      list.appendChild(card);
    }
  }

  /* ------------------------------------------------------------------------
     Confirmed Appointments Tab
     ------------------------------------------------------------------------ */
  async function loadAppointments() {
    const data = await apiFetch("/api/admin/appointments");
    renderAppointments(data.appointments || []);
  }

  function renderAppointments(items) {
    const list = document.getElementById("appointmentsList");
    list.textContent = "";
    if (items.length === 0) {
      const empty = document.createElement("p");
      empty.className = "text-secondary mb-0";
      empty.textContent = "No confirmed appointments recorded yet.";
      list.appendChild(empty);
      return;
    }

    for (const appt of items) {
      const card = document.createElement("div");
      card.className = "p-3 border rounded-4 bg-light";

      const top = document.createElement("div");
      top.className = "d-flex justify-content-between align-items-start gap-2 mb-1";
      const title = document.createElement("div");
      title.className = "fw-bold";
      title.textContent = `${appt.customer_name} · ${appt.service_type}`;
      const badge = document.createElement("span");
      badge.className = `slc-status-badge status-${appt.status}`;
      badge.textContent = appt.status;
      top.append(title, badge);

      const meta = document.createElement("div");
      meta.className = "small text-secondary mb-2";
      meta.textContent = `${appt.appointment_date} at ${appt.appointment_time} · ${appt.location} · Phone: ${appt.customer_phone}${
        appt.assigned_staff ? ` · Assigned: ${appt.assigned_staff}` : ""
      }`;

      const notes = document.createElement("div");
      notes.className = "small mb-2";
      notes.textContent = appt.notes || "";

      const row = document.createElement("div");
      row.className = "d-flex flex-wrap gap-2";

      const sel = document.createElement("select");
      sel.className = "form-select form-select-sm";
      sel.style.width = "auto";
      for (const st of APPOINTMENT_STATUSES) {
        const opt = document.createElement("option");
        opt.value = st;
        opt.textContent = st;
        if (st === appt.status) opt.selected = true;
        sel.appendChild(opt);
      }

      const updBtn = document.createElement("button");
      updBtn.type = "button";
      updBtn.className = "btn btn-sm btn-primary";
      updBtn.textContent = "Update Status";
      updBtn.addEventListener("click", async () => {
        try {
          await apiFetch(`/api/admin/appointments/${appt.id}`, {
            method: "PATCH",
            body: JSON.stringify({ status: sel.value })
          });
          showToast("Appointment updated.");
          await loadAppointments();
        } catch (err) {
          showToast(err.message, true);
        }
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-sm btn-outline-danger";
      delBtn.textContent = "Remove";
      delBtn.addEventListener("click", async () => {
        try {
          await apiFetch(`/api/admin/appointments/${appt.id}`, { method: "DELETE" });
          showToast("Appointment removed.");
          await loadAppointments();
        } catch (err) {
          showToast(err.message, true);
        }
      });

      row.append(sel, updBtn, delBtn);
      card.append(top, meta, notes, row);
      list.appendChild(card);
    }
  }

  /* ------------------------------------------------------------------------
     Config / Areas / Contacts / Services / Text / Gallery
     ------------------------------------------------------------------------ */
  async function loadConfig() {
    currentConfig = await apiFetch("/api/admin/config");
    populateConfigForms();
  }

  function populateConfigForms() {
    const c = currentConfig;
    if (!c) return;

    document.getElementById("cfgAreasNote").value = c.serviceAreasNote || "";
    document.getElementById("cfgAreasList").value = (c.serviceAreas || []).join("\n");
    document.getElementById("cfgPrimaryName").value = c.contacts?.primary?.name || "";
    document.getElementById("cfgPrimaryPhone").value = c.contacts?.primary?.displayPhone || "";
    document.getElementById("cfgOfficialName").value = c.contacts?.official?.name || "";
    document.getElementById("cfgOfficialPhone").value = c.contacts?.official?.displayPhone || "";
    document.getElementById("cfgInstagram").value = c.social?.instagramUrl || "";
    document.getElementById("cfgYoutube").value = c.social?.youtubeUrl || "";

    document.getElementById("txtBusinessName").value = c.businessName || "";
    document.getElementById("txtTagline").value = c.tagline || "";
    document.getElementById("txtAnnouncementTitle").value = c.announcementTitle || "";
    document.getElementById("txtAnnouncementSub").value = c.announcementSubtitle || "";
    document.getElementById("txtHeroHeading").value = c.heroHeading || "";
    document.getElementById("txtHeroSlogan").value = c.heroSlogan || "";
    document.getElementById("txtHeroDesc").value = c.heroDescription || "";

    renderServicesEditor();
    renderGalleryEditor();
  }

  function renderServicesEditor() {
    const wrap = document.getElementById("servicesEditorList");
    wrap.textContent = "";
    (currentConfig.services || []).forEach((srv, idx) => {
      const box = document.createElement("div");
      box.className = "p-3 border rounded-4 bg-light service-editor-row";

      const grid = document.createElement("div");
      grid.className = "row g-2";

      grid.append(
        makeInputCol("Title", "srv-title", srv.title, "col-12 col-md-5"),
        makeInputCol("Icon Key (handshake, stethoscope, car, calendar, heart)", "srv-icon", srv.icon || "heart", "col-6 col-md-3"),
        makeInputCol("Form Dropdown Value", "srv-dropdown", srv.dropdownValue || srv.title, "col-6 col-md-4"),
        makeTextareaCol("Description", "srv-desc", srv.description, "col-12", 2),
        makeTextareaCol("Bullet Items (one per line)", "srv-items", (srv.items || []).join("\n"), "col-12 col-md-6", 4),
        makeTextareaCol("Notice / Disclaimer", "srv-notice", srv.notice || "", "col-12 col-md-6", 4),
        makeInputCol("Button Label", "srv-btn", srv.buttonText || "", "col-12 col-md-4"),
        makeInputCol("WhatsApp Prefilled Text", "srv-wa", srv.whatsappMessage || "", "col-12 col-md-8")
      );

      const footer = document.createElement("div");
      footer.className = "d-flex justify-content-between align-items-center mt-2";

      const featLabel = document.createElement("label");
      featLabel.className = "form-check-label small fw-bold";
      const featCheck = document.createElement("input");
      featCheck.type = "checkbox";
      featCheck.className = "form-check-input me-1 srv-featured";
      featCheck.checked = Boolean(srv.featured);
      featLabel.append(featCheck, document.createTextNode("Featured Prominent Card"));

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-sm btn-outline-danger";
      delBtn.textContent = "Remove Category";
      delBtn.addEventListener("click", () => {
        currentConfig.services.splice(idx, 1);
        renderServicesEditor();
      });

      footer.append(featLabel, delBtn);
      box.dataset.srvId = srv.id || `srv-${idx + 1}`;
      box.dataset.srvBadge = srv.badge || "Featured Care Support";
      box.append(grid, footer);
      wrap.appendChild(box);
    });
  }

  function renderGalleryEditor() {
    const wrap = document.getElementById("galleryEditorList");
    wrap.textContent = "";
    (currentConfig.gallery || []).forEach((slide, idx) => {
      const box = document.createElement("div");
      box.className = "p-3 border rounded-4 bg-light gallery-editor-row";
      const grid = document.createElement("div");
      grid.className = "row g-2";
      grid.append(
        makeInputCol("Slide Title", "gal-title", slide.title, "col-12 col-md-4"),
        makeInputCol("Image Path or URL", "gal-image", slide.image, "col-12 col-md-8"),
        makeInputCol("Caption", "gal-caption", slide.caption, "col-12 col-md-6"),
        makeInputCol("Alt Text", "gal-alt", slide.alt, "col-12 col-md-6")
      );
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-sm btn-outline-danger mt-2";
      delBtn.textContent = "Remove Slide";
      delBtn.addEventListener("click", () => {
        currentConfig.gallery.splice(idx, 1);
        renderGalleryEditor();
      });
      box.dataset.galId = slide.id || `slide-${idx + 1}`;
      box.append(grid, delBtn);
      wrap.appendChild(box);
    });
  }

  function makeInputCol(labelText, cls, value, colClass) {
    const col = document.createElement("div");
    col.className = colClass;
    const lbl = document.createElement("label");
    lbl.className = "form-label small fw-bold mb-1";
    lbl.textContent = labelText;
    const input = document.createElement("input");
    input.type = "text";
    input.className = `form-control form-control-sm ${cls}`;
    input.value = value || "";
    col.append(lbl, input);
    return col;
  }

  function makeTextareaCol(labelText, cls, value, colClass, rows) {
    const col = document.createElement("div");
    col.className = colClass;
    const lbl = document.createElement("label");
    lbl.className = "form-label small fw-bold mb-1";
    lbl.textContent = labelText;
    const ta = document.createElement("textarea");
    ta.rows = rows;
    ta.className = `form-control form-control-sm ${cls}`;
    ta.value = value || "";
    col.append(lbl, ta);
    return col;
  }

  /* ------------------------------------------------------------------------
     Event Wiring
     ------------------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("#adminTabs .nav-link").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    document.getElementById("adminLoginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const errBox = document.getElementById("adminLoginError");
      errBox.classList.add("d-none");
      try {
        const res = await apiFetch("/api/admin/login", {
          method: "POST",
          body: JSON.stringify({
            username: document.getElementById("adminUsername").value.trim(),
            password: document.getElementById("adminPassword").value
          })
        });
        adminUsername = res.username;
        document.getElementById("adminPassword").value = "";
        await showDashboard();
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.remove("d-none");
      }
    });

    document.getElementById("adminLogoutBtn").addEventListener("click", async () => {
      await apiFetch("/api/admin/logout", { method: "POST" }).catch(() => {});
      showLogin();
    });

    document.getElementById("enqRefreshBtn").addEventListener("click", loadEnquiries);
    document.getElementById("enqFilterStatus").addEventListener("change", loadEnquiries);

    document.getElementById("assistantCreateForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await apiFetch("/api/admin/assistants", {
          method: "POST",
          body: JSON.stringify({
            fullName: document.getElementById("astName").value,
            roleType: document.getElementById("astRole").value,
            phone: document.getElementById("astPhone").value,
            serviceArea: document.getElementById("astArea").value,
            availabilityStatus: document.getElementById("astStatus").value,
            notes: document.getElementById("astNotes").value
          })
        });
        e.target.reset();
        showToast("Personal assistant saved.");
        await loadAssistants();
        await loadEnquiries();
      } catch (err) {
        showToast(err.message, true);
      }
    });

    document.getElementById("apptCreateForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const enqIdVal = document.getElementById("apptEnquiryId").value;
        await apiFetch("/api/admin/appointments", {
          method: "POST",
          body: JSON.stringify({
            enquiryId: enqIdVal ? Number(enqIdVal) : null,
            customerName: document.getElementById("apptName").value,
            customerPhone: document.getElementById("apptPhone").value,
            serviceType: document.getElementById("apptService").value,
            appointmentDate: document.getElementById("apptDate").value,
            appointmentTime: document.getElementById("apptTime").value,
            location: document.getElementById("apptLocation").value,
            assignedStaff: document.getElementById("apptStaff").value,
            notes: document.getElementById("apptNotes").value
          })
        });
        e.target.reset();
        document.getElementById("apptEnquiryId").value = "";
        showToast("Confirmed appointment saved.");
        await loadAppointments();
      } catch (err) {
        showToast(err.message, true);
      }
    });

    document.getElementById("areasContactsForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const areas = document
          .getElementById("cfgAreasList")
          .value.split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean);
        currentConfig = await apiFetch("/api/admin/config", {
          method: "PUT",
          body: JSON.stringify({
            serviceAreasNote: document.getElementById("cfgAreasNote").value.trim(),
            serviceAreas: areas,
            contacts: {
              primary: {
                name: document.getElementById("cfgPrimaryName").value.trim(),
                displayPhone: document.getElementById("cfgPrimaryPhone").value.trim()
              },
              official: {
                name: document.getElementById("cfgOfficialName").value.trim(),
                displayPhone: document.getElementById("cfgOfficialPhone").value.trim()
              }
            },
            social: {
              instagramUrl: document.getElementById("cfgInstagram").value.trim(),
              youtubeUrl: document.getElementById("cfgYoutube").value.trim()
            }
          })
        });
        showToast("Service areas, contacts, and social links saved.");
      } catch (err) {
        showToast(err.message, true);
      }
    });

    document.getElementById("addServiceCategoryBtn").addEventListener("click", () => {
      currentConfig.services.push({
        id: `service-${Date.now()}`,
        title: "New Support Category",
        icon: "heart",
        featured: false,
        badge: "",
        description: "Describe the assistance provided.",
        items: ["Assistance item 1"],
        notice: "Availability depends on requirement and location.",
        buttonText: "Enquire About Support",
        dropdownValue: "Other",
        whatsappMessage: "Hello Sahaaya Life Care, I would like to enquire about your support services."
      });
      renderServicesEditor();
    });

    document.getElementById("saveServicesBtn").addEventListener("click", async () => {
      try {
        const rows = [...document.querySelectorAll(".service-editor-row")];
        const nextServices = rows.map((row) => ({
          id: row.dataset.srvId,
          title: row.querySelector(".srv-title").value.trim(),
          icon: row.querySelector(".srv-icon").value.trim() || "heart",
          featured: row.querySelector(".srv-featured").checked,
          badge: row.querySelector(".srv-featured").checked ? row.dataset.srvBadge || "Featured Care Support" : "",
          description: row.querySelector(".srv-desc").value.trim(),
          items: row
            .querySelector(".srv-items")
            .value.split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean),
          notice: row.querySelector(".srv-notice").value.trim(),
          buttonText: row.querySelector(".srv-btn").value.trim(),
          dropdownValue: row.querySelector(".srv-dropdown").value.trim(),
          whatsappMessage: row.querySelector(".srv-wa").value.trim()
        }));
        currentConfig = await apiFetch("/api/admin/config", {
          method: "PUT",
          body: JSON.stringify({ services: nextServices })
        });
        populateConfigForms();
        showToast("Service categories saved.");
      } catch (err) {
        showToast(err.message, true);
      }
    });

    document.getElementById("siteTextForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        currentConfig = await apiFetch("/api/admin/config", {
          method: "PUT",
          body: JSON.stringify({
            businessName: document.getElementById("txtBusinessName").value.trim(),
            tagline: document.getElementById("txtTagline").value.trim(),
            announcementTitle: document.getElementById("txtAnnouncementTitle").value.trim(),
            announcementSubtitle: document.getElementById("txtAnnouncementSub").value.trim(),
            heroHeading: document.getElementById("txtHeroHeading").value.trim(),
            heroSlogan: document.getElementById("txtHeroSlogan").value.trim(),
            heroDescription: document.getElementById("txtHeroDesc").value.trim()
          })
        });
        showToast("Website text saved.");
      } catch (err) {
        showToast(err.message, true);
      }
    });

    document.getElementById("galleryImageUploadInput").addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const uploaded = await apiFetch("/api/admin/uploads", {
            method: "POST",
            body: JSON.stringify({ dataBase64: reader.result })
          });
          currentConfig.gallery.push({
            id: `slide-${Date.now()}`,
            title: "Sahaaya Life Care Service Visual",
            caption: "Illustrative scene for Sahaaya Life Care support services.",
            image: uploaded.path,
            alt: "Sahaaya Life Care promotional visual"
          });
          renderGalleryEditor();
          showToast("Image uploaded! Click 'Save Gallery Slides' to publish it.");
        } catch (err) {
          showToast(err.message, true);
        } finally {
          e.target.value = "";
        }
      };
      reader.readAsDataURL(file);
    });

    document.getElementById("addGallerySlideBtn").addEventListener("click", () => {
      currentConfig.gallery.push({
        id: `slide-${Date.now()}`,
        title: "New Service Slide",
        caption: "Illustrative scene: Describe the service shown.",
        image: "assets/images/hero-banner.jpg",
        alt: "Sahaaya Life Care service visual"
      });
      renderGalleryEditor();
    });

    document.getElementById("saveGalleryBtn").addEventListener("click", async () => {
      try {
        const rows = [...document.querySelectorAll(".gallery-editor-row")];
        const nextGallery = rows.map((row) => ({
          id: row.dataset.galId,
          title: row.querySelector(".gal-title").value.trim(),
          image: row.querySelector(".gal-image").value.trim(),
          caption: row.querySelector(".gal-caption").value.trim(),
          alt: row.querySelector(".gal-alt").value.trim()
        }));
        currentConfig = await apiFetch("/api/admin/config", {
          method: "PUT",
          body: JSON.stringify({ gallery: nextGallery })
        });
        populateConfigForms();
        showToast("Promotional gallery updated.");
      } catch (err) {
        showToast(err.message, true);
      }
    });

    checkSession();
  });
})();
