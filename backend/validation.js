const ALLOWED_SERVICES = new Set([
  "Personal Assistance",
  "Health Representative",
  "Personal Driver",
  "Daily Life Assistance",
  "Appointment Support",
  "Appointment & Daily Support",
  "Other"
]);

const ALLOWED_ASSISTANT_ROLES = new Set([
  "Personal Assistance",
  "Health Representative",
  "Personal Driver",
  "Daily Life Assistance",
  "Appointment Support"
]);

const ALLOWED_ASSISTANT_STATUSES = new Set(["Available", "Busy", "Inactive"]);

const ALLOWED_CONTACT_METHODS = new Set(["WhatsApp", "Phone Call", "Call or WhatsApp"]);

const ALLOWED_ENQUIRY_STATUSES = new Set([
  "New",
  "Contacted",
  "Availability Checking",
  "Confirmed",
  "Completed",
  "Cancelled"
]);

const ALLOWED_APPOINTMENT_STATUSES = new Set(["Scheduled", "Completed", "Cancelled"]);

function getTodayIstIsoDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  const map = {};
  for (const part of parts) map[part.type] = part.value;
  return `${map.year}-${map.month}-${map.day}`;
}

function cleanText(val, maxLen = 500) {
  if (typeof val !== "string") return "";
  return val.trim().slice(0, maxLen);
}

function isValidHttpUrl(val) {
  if (!val) return true;
  if (typeof val !== "string") return false;
  try {
    const u = new URL(val.trim());
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function isValidImagePath(val) {
  if (typeof val !== "string") return false;
  const trimmed = val.trim();
  if (/^(assets\/images\/|\/uploads\/)[a-zA-Z0-9_.\-/]+$/.test(trimmed)) {
    return !trimmed.includes("..");
  }
  return isValidHttpUrl(trimmed) && Boolean(trimmed);
}

function validateMobile(raw) {
  const cleaned = cleanText(raw, 30).replace(/[\s\-()]/g, "");
  const indian = cleaned.match(/^(?:\+?91|0)?([6-9]\d{9})$/);
  if (indian) return { valid: true, normalized: `+91 ${indian[1]}` };
  if (/^\+\d{8,15}$/.test(cleaned)) return { valid: true, normalized: cleaned };
  return { valid: false, normalized: "" };
}

function validateEnquiryPayload(body) {
  if (!body || typeof body !== "object") {
    return { error: "Invalid request payload." };
  }
  const fullName = cleanText(body.fullName, 120);
  const mobile = validateMobile(body.mobileNumber);
  const serviceRequired = cleanText(body.serviceRequired, 80);
  const district = cleanText(body.district, 80);
  const locationTown = cleanText(body.locationTown, 120);
  const preferredDate = cleanText(body.preferredDate, 20);
  const preferredTime = cleanText(body.preferredTime, 20);
  const description = cleanText(body.description, 1500);
  const preferredContactMethod = cleanText(body.preferredContactMethod, 40);

  if (fullName.length < 2) return { error: "Full name must be at least 2 characters." };
  if (!mobile.valid) return { error: "Please provide a valid 10-digit mobile number." };
  if (!ALLOWED_SERVICES.has(serviceRequired)) return { error: "Please select a valid service option." };
  if (district.length < 2) return { error: "Please select a district." };
  if (locationTown.length < 2) return { error: "Please enter your location or town." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(preferredDate)) return { error: "Preferred date must be YYYY-MM-DD." };
  if (preferredDate < getTodayIstIsoDate()) return { error: "Preferred date cannot be in the past." };
  if (!preferredTime) return { error: "Preferred time is required." };
  if (description.length < 5) return { error: "Please provide a brief description of assistance required." };
  if (!ALLOWED_CONTACT_METHODS.has(preferredContactMethod)) {
    return { error: "Please select a valid preferred contact method." };
  }

  return {
    data: {
      fullName,
      mobileNumber: mobile.normalized,
      serviceRequired,
      district,
      locationTown,
      preferredDate,
      preferredTime,
      description,
      preferredContactMethod
    }
  };
}

function validateCustomerRegisterPayload(body) {
  if (!body || typeof body !== "object") return { error: "Invalid request payload." };
  const fullName = cleanText(body.fullName, 120);
  const mobile = validateMobile(body.phone);
  const email = cleanText(body.email || "", 160).toLowerCase();
  const district = cleanText(body.district || "", 80);
  const locationTown = cleanText(body.locationTown || "", 120);
  const password = typeof body.password === "string" ? body.password : "";

  if (fullName.length < 2) return { error: "Full name must be at least 2 characters." };
  if (!mobile.valid) return { error: "Please provide a valid 10-digit mobile number." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Please provide a valid email address or leave email blank." };
  }
  if (password.length < 8) {
    return { error: "Password must be at least 8 characters." };
  }

  return {
    data: {
      fullName,
      phone: mobile.normalized,
      email,
      district,
      locationTown,
      password
    }
  };
}

function validateAssistantPayload(body) {
  if (!body || typeof body !== "object") return { error: "Invalid request payload." };
  const fullName = cleanText(body.fullName, 120);
  const roleType = cleanText(body.roleType, 80);
  const mobile = validateMobile(body.phone);
  const serviceArea = cleanText(body.serviceArea || "", 120);
  const availabilityStatus = cleanText(body.availabilityStatus || "Available", 40);
  const notes = cleanText(body.notes || "", 500);

  if (fullName.length < 2) return { error: "Assistant name must be at least 2 characters." };
  if (!ALLOWED_ASSISTANT_ROLES.has(roleType)) return { error: "Please choose a valid assistant role." };
  if (!mobile.valid) return { error: "Please provide a valid assistant mobile number." };
  if (!ALLOWED_ASSISTANT_STATUSES.has(availabilityStatus)) {
    return { error: "Invalid availability status." };
  }

  return {
    data: {
      fullName,
      roleType,
      phone: mobile.normalized,
      serviceArea,
      availabilityStatus,
      notes
    }
  };
}

function validateAppointmentPayload(body) {
  if (!body || typeof body !== "object") return { error: "Invalid payload." };
  const customerName = cleanText(body.customerName, 120);
  const customerPhone = cleanText(body.customerPhone, 30);
  const serviceType = cleanText(body.serviceType, 80);
  const appointmentDate = cleanText(body.appointmentDate, 20);
  const appointmentTime = cleanText(body.appointmentTime, 20);
  const location = cleanText(body.location, 180);
  const assignedStaff = cleanText(body.assignedStaff, 120);
  const status = cleanText(body.status || "Scheduled", 30);
  const notes = cleanText(body.notes || "", 1500);
  const enquiryId = body.enquiryId ? Number(body.enquiryId) : null;
  const assistantId = body.assistantId ? Number(body.assistantId) : null;

  if (customerName.length < 2) return { error: "Customer name is required." };
  if (customerPhone.length < 7) return { error: "Customer phone is required." };
  if (serviceType.length < 2) return { error: "Service type is required." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(appointmentDate)) return { error: "Valid appointment date is required." };
  if (!appointmentTime) return { error: "Appointment time is required." };
  if (location.length < 2) return { error: "Location is required." };
  if (!ALLOWED_APPOINTMENT_STATUSES.has(status)) return { error: "Invalid appointment status." };
  if (enquiryId !== null && (!Number.isInteger(enquiryId) || enquiryId <= 0)) {
    return { error: "Invalid linked enquiry ID." };
  }
  if (assistantId !== null && (!Number.isInteger(assistantId) || assistantId <= 0)) {
    return { error: "Invalid assistant ID." };
  }

  return {
    data: {
      enquiryId,
      assistantId,
      customerName,
      customerPhone,
      serviceType,
      appointmentDate,
      appointmentTime,
      location,
      assignedStaff,
      status,
      notes
    }
  };
}

function validateSiteConfigUpdate(existingConfig, payload) {
  if (!payload || typeof payload !== "object") {
    return { error: "Invalid site configuration payload." };
  }

  const next = structuredClone(existingConfig);

  const textFields = [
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
  for (const field of textFields) {
    if (field in payload) {
      const cleaned = cleanText(payload[field], 400);
      if (!cleaned) return { error: `Field "${field}" cannot be empty.` };
      next[field] = cleaned;
    }
  }

  if (payload.social && typeof payload.social === "object") {
    const ig = cleanText(payload.social.instagramUrl || "", 300);
    const yt = cleanText(payload.social.youtubeUrl || "", 300);
    if (!isValidHttpUrl(ig)) return { error: "Instagram URL must start with http:// or https://." };
    if (!isValidHttpUrl(yt)) return { error: "YouTube URL must start with http:// or https://." };
    next.social = {
      ...(next.social || {}),
      instagramUrl: ig,
      youtubeUrl: yt
    };
  }

  if (payload.contacts && typeof payload.contacts === "object") {
    for (const key of ["primary", "official"]) {
      if (payload.contacts[key] && typeof payload.contacts[key] === "object") {
        const src = payload.contacts[key];
        const name = cleanText(src.name, 80);
        const displayPhone = cleanText(src.displayPhone, 25);
        const waDigits = displayPhone.replace(/[^\d]/g, "");
        const fullDigits = waDigits.length === 10 ? `91${waDigits}` : waDigits;
        if (name.length < 2) return { error: `Contact "${key}" name is invalid.` };
        if (fullDigits.length < 10) return { error: `Contact "${key}" phone number is invalid.` };
        next.contacts[key].name = name;
        next.contacts[key].displayPhone = displayPhone;
        next.contacts[key].waDigits = fullDigits;
        next.contacts[key].e164Phone = `+${fullDigits}`;
        if (src.defaultWhatsAppMessage) {
          next.contacts[key].defaultWhatsAppMessage = cleanText(src.defaultWhatsAppMessage, 500);
        }
      }
    }
  }

  if (Array.isArray(payload.serviceAreas)) {
    next.serviceAreas = payload.serviceAreas
      .map((item) => cleanText(item, 80))
      .filter(Boolean)
      .slice(0, 60);
  }

  if (Array.isArray(payload.services)) {
    if (payload.services.length === 0) {
      return { error: "At least one service category is required." };
    }
    const cleanServices = [];
    for (const srv of payload.services.slice(0, 12)) {
      const title = cleanText(srv.title, 100);
      const description = cleanText(srv.description, 400);
      if (!title || !description) {
        return { error: "Every service category requires a title and description." };
      }
      cleanServices.push({
        id: cleanText(srv.id, 60).replace(/[^a-zA-Z0-9_-]/g, "") || `srv-${cleanServices.length + 1}`,
        title,
        icon: cleanText(srv.icon || "heart", 24),
        featured: Boolean(srv.featured),
        badge: cleanText(srv.badge || "", 60),
        description,
        items: Array.isArray(srv.items)
          ? srv.items.map((x) => cleanText(x, 220)).filter(Boolean).slice(0, 15)
          : [],
        notice: cleanText(srv.notice || "", 400),
        buttonText: cleanText(srv.buttonText || `Enquire About ${title}`, 80),
        dropdownValue: cleanText(srv.dropdownValue || title, 80),
        whatsappMessage: cleanText(
          srv.whatsappMessage || `Hello Sahaaya Life Care, I would like to enquire about ${title}.`,
          500
        )
      });
    }
    next.services = cleanServices;
  }

  if (Array.isArray(payload.gallery)) {
    const cleanGallery = [];
    for (const slide of payload.gallery.slice(0, 15)) {
      const title = cleanText(slide.title, 100);
      const image = cleanText(slide.image, 300);
      if (!title || !isValidImagePath(image)) {
        return { error: "Each gallery slide requires a title and a valid image path or URL." };
      }
      cleanGallery.push({
        id: cleanText(slide.id, 60).replace(/[^a-zA-Z0-9_-]/g, "") || `slide-${cleanGallery.length + 1}`,
        title,
        caption: cleanText(slide.caption || "", 300),
        image,
        alt: cleanText(slide.alt || title, 220)
      });
    }
    next.gallery = cleanGallery;
  }

  return { data: next };
}

module.exports = {
  ALLOWED_ENQUIRY_STATUSES,
  ALLOWED_APPOINTMENT_STATUSES,
  ALLOWED_ASSISTANT_ROLES,
  ALLOWED_ASSISTANT_STATUSES,
  validateEnquiryPayload,
  validateCustomerRegisterPayload,
  validateAssistantPayload,
  validateAppointmentPayload,
  validateSiteConfigUpdate,
  validateMobile,
  cleanText
};
