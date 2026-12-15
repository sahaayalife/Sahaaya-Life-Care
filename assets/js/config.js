/**
 * Default static configuration for Sahaaya Life Care.
 * Styled to match the official Sahaaya Life Care logo palette (Navy, Blue, Teal, Leaf Green & White).
 *
 * IMPORTANT: Never interchange the Primary Contact and Official Enquiry numbers.
 */
window.SAHAAYA_DEFAULT_CONFIG = {
  businessName: "SAHAAYA LIFE CARE",
  tagline: "A Helping Hand for Every Need.",
  heroSlogan: "Caring for You, Every Step of the Way.",
  announcementTitle: "SAHAAYA LIFE CARE | Personal Assistance & Health Support",
  announcementSubtitle: "A Helping Hand for Every Need · Here to Care",
  heroLabel: "PERSONAL ASSISTANCE & HEALTH SUPPORT",
  heroHeading: "SAHAAYA LIFE CARE",
  heroDescription:
    "Reliable personal assistance, health representative support, personal driver services, and everyday help for individuals and families.",
  contacts: {
    primary: {
      label: "PRIMARY CONTACT",
      name: "Jomins George",
      displayPhone: "9946760819",
      e164Phone: "+919946760819",
      waDigits: "919946760819",
      callButtonText: "Call Jomins George",
      whatsappButtonText: "WhatsApp Jomins George",
      shortCallLabel: "Call Jomins",
      defaultWhatsAppMessage:
        "Hello Jomins George, I would like to enquire about Sahaaya Life Care services. Please let me know your availability."
    },
    official: {
      label: "OFFICIAL ENQUIRY",
      name: "Sahaaya Life Care",
      displayPhone: "9526494729",
      e164Phone: "+919526494729",
      waDigits: "919526494729",
      callButtonText: "Call Sahaaya Life Care",
      whatsappButtonText: "WhatsApp Sahaaya Life Care",
      shortWhatsAppLabel: "WhatsApp Sahaaya",
      defaultWhatsAppMessage:
        "Hello Sahaaya Life Care, I would like to enquire about your personal assistance and health support services. Please contact me with details."
    }
  },
  social: {
    instagramUrl: "https://www.instagram.com/sahaaya_life_care?evlk=MWh3bnBlYjlvd292eQ==",
    instagramHandle: "@sahaaya_life_care",
    youtubeUrl: "https://youtube.com/@sahaayalife?si=kPjU2pcFi7B7cxBR",
    youtubeHandle: "@sahaayalife"
  },
  serviceAreasNote:
    "Service availability in these locations is confirmed individually based on timing and assistance requirements. Contact us to confirm availability in your area.",
  serviceAreas: [
    "Koothattukulam",
    "Thodupuzha",
    "Muvattupuzha",
    "Kothamangalam",
    "Kolenchery",
    "Piravom"
  ],
  services: [
    {
      id: "health-representative",
      title: "Health Representative",
      icon: "stethoscope",
      featured: true,
      badge: "Featured Support",
      description:
        "Assistance with hospital visits, clinic appointments, registration coordination, and accompanying customers when arranged.",
      items: [
        "Hospital and clinic appointment coordination.",
        "Accompaniment to medical appointments, subject to availability.",
        "Assistance with hospital registration and reception procedures.",
        "Help communicating appointment-related information.",
        "Authorized medical report collection.",
        "Follow-up appointment coordination.",
        "Support for senior citizens."
      ],
      notice:
        "Sahaaya Life Care provides assistance and coordination, not medical diagnosis or treatment. Health representatives do not replace qualified healthcare professionals.",
      buttonText: "Enquire About Health Representative",
      dropdownValue: "Health Representative",
      whatsappMessage:
        "Hello Sahaaya Life Care, I would like to enquire about your Health Representative Service. Please contact me with the available services and details."
    },
    {
      id: "personal-assistance",
      title: "Personal Assistance",
      icon: "handshake",
      featured: false,
      description:
        "Support with everyday activities, errands, and personal assistance.",
      items: [
        "Everyday personal assistance.",
        "Help with errands and local tasks.",
        "Technology and routine support.",
        "Respectful assistance for senior citizens and families."
      ],
      notice:
        "Availability depends on the requested service, timing, and your location.",
      buttonText: "Enquire About Personal Assistance",
      dropdownValue: "Personal Assistance",
      whatsappMessage:
        "Hello Sahaaya Life Care, I would like to enquire about your Personal Assistance service. Please contact me with details and availability."
    },
    {
      id: "personal-driver",
      title: "Personal Driver",
      icon: "car",
      featured: false,
      description:
        "Personal driver assistance for planned journeys, appointments, and everyday travel, subject to availability.",
      items: [
        "Hospital visits and planned clinic trips.",
        "Shopping and family visits.",
        "Local journeys and agreed travel schedules."
      ],
      notice:
        "Driver availability, vehicle arrangements, and service areas must be confirmed before booking.",
      buttonText: "Enquire About Personal Driver",
      dropdownValue: "Personal Driver",
      whatsappMessage:
        "Hello Sahaaya Life Care, I would like to enquire about your Personal Driver service. Please contact me regarding driver and trip availability."
    },
    {
      id: "daily-life-assistance",
      title: "Daily Life Assistance",
      icon: "bag",
      featured: false,
      description:
        "Help with groceries, pharmacy pickups, bill-payment assistance, and other agreed everyday tasks.",
      items: [
        "Grocery shopping and home delivery pickup.",
        "Pharmacy pickups as directed.",
        "Bill-payment assistance.",
        "Agreed routine household errands."
      ],
      notice:
        "Please share your list and preferred timing so our team can confirm support availability.",
      buttonText: "Enquire About Daily Life Assistance",
      dropdownValue: "Daily Life Assistance",
      whatsappMessage:
        "Hello Sahaaya Life Care, I would like to enquire about your Daily Life Assistance service. Please contact me with details and availability."
    },
    {
      id: "appointment-support",
      title: "Appointment Support",
      icon: "calendar",
      featured: false,
      description:
        "Help coordinating appointments, schedules, and visits.",
      items: [
        "Appointment scheduling and reminder support.",
        "Visit planning and timing coordination.",
        "Assistance for older adults preparing for scheduled visits."
      ],
      notice:
        "All appointment schedules and support availability are confirmed in advance with our team.",
      buttonText: "Enquire About Appointment Support",
      dropdownValue: "Appointment Support",
      whatsappMessage:
        "Hello Sahaaya Life Care, I would like to enquire about your Appointment Support service. Please contact me with details and availability."
    }
  ],
  gallery: [
    {
      id: "gallery-personal-assistance",
      title: "Personal Assistance & Daily Life Help",
      caption:
        "Illustrative scene: Practical support with groceries, pharmacy pickups, and everyday errands.",
      image: "assets/images/service-personal-assistance.jpg",
      alt: "SAHAAYA Life Care Personal Assistance Service helper supporting a senior citizen with daily assistance, shopping, and elderly care in Kerala"
    },
    {
      id: "gallery-health-rep",
      title: "Health Representative Services",
      caption:
        "Illustrative scene: Help with hospital registration, appointment coordination, and family updates.",
      image: "assets/images/service-health-representative.jpg",
      alt: "SAHAAYA Life Care Health Representative providing hospital assistance, appointment coordination, and patient support"
    },
    {
      id: "gallery-senior-care",
      title: "Senior Citizen & Appointment Support",
      caption:
        "Illustrative scene: Friendly assistance for older adults managing daily schedules, technology, and appointments.",
      image: "assets/images/service-senior-support.jpg",
      alt: "SAHAAYA Life Care elderly care companion assisting a senior citizen with doctor appointments and medicine reminders"
    },
    {
      id: "gallery-hospital-accompaniment",
      title: "Hospital Visits & Care Coordination",
      caption:
        "Illustrative scene: Calm coordination and accompaniment support for planned clinic visits and follow-ups.",
      image: "assets/images/hero-banner.jpg",
      alt: "SAHAAYA Life Care hospital assistance representative accompanying an elderly patient for hospital visit and care coordination"
    },
    {
      id: "gallery-personal-driver",
      title: "Personal Driver Services",
      caption:
        "Illustrative scene: Courteous driving assistance for planned hospital visits, family trips, and local errands.",
      image: "assets/images/service-personal-driver.jpg",
      alt: "SAHAAYA Life Care personal driver assisting a senior citizen safely for hospital visits and planned everyday travel in Kerala"
    }
  ]
};
