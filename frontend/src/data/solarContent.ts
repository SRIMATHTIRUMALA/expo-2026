export type JourneyCategoryId = "Manufacturer" | "Vendor" | "Customer" | "Installer & AMC";

export type FormCategory =
  | "Manufacturer"
  | "Vendor"
  | "Customer"
  | "Installer & AMC"
  | "Distributor"
  | "Other";

export interface CategoryOption {
  id: JourneyCategoryId;
  title: string;
  subtitle: string;
  image: string;
  accentColor: string;
  badgeText: string;
}

export interface FlashcardItem {
  id: string;
  number: number;
  question: string;
  answerTitle: string;
  answerBody: string;
  benefitTag: string;
}

export const OFFICIAL_WEBSITE_URL = "https://www.mbsolarhub.com/";

export const FORM_CATEGORIES: FormCategory[] = [
  "Manufacturer",
  "Vendor",
  "Customer",
  "Installer & AMC",
  "Distributor",
  "Other",
];

export const JOURNEY_CATEGORIES: CategoryOption[] = [
  {
    id: "Manufacturer",
    title: "Manufacturer",
    subtitle: "Showcase your products and brand.",
    image: "/images/cat-manufacturer.svg",
    accentColor: "from-amber-400/25 via-emerald-500/15 to-transparent",
    badgeText: "OEM & Brands",
  },
  {
    id: "Vendor",
    title: "Solar Vendor",
    subtitle: "Expand your digital business presence.",
    image: "/images/cat-vendor.jpg",
    accentColor: "from-emerald-400/25 via-amber-500/15 to-transparent",
    badgeText: "Dealers & EPC",
  },
  {
    id: "Customer",
    title: "Solar Customer",
    subtitle: "Discover suitable solar solutions.",
    image: "/images/cat-customer.jpg",
    accentColor: "from-yellow-300/25 via-emerald-500/15 to-transparent",
    badgeText: "Homes & Businesses",
  },
  {
    id: "Installer & AMC",
    title: "Installer & AMC",
    subtitle: "Showcase your technical services.",
    image: "/images/cat-installer.svg",
    accentColor: "from-emerald-300/25 via-sky-500/15 to-transparent",
    badgeText: "Field & Service",
  },
];

export const FLASHCARDS_BY_CATEGORY: Record<JourneyCategoryId, FlashcardItem[]> = {
  Manufacturer: [
    {
      id: "mfr_1",
      number: 1,
      question: "What if more solar businesses could discover your brand?",
      answerTitle: "Expand Your Brand Visibility",
      answerBody:
        "Showcase your company and products through a dedicated solar digital platform.",
      benefitTag: "Brand Discovery",
    },
    {
      id: "mfr_2",
      number: 2,
      question: "Want to showcase your complete product range?",
      answerTitle: "Digital Product Catalogue",
      answerBody:
        "Present your products and specifications for potential business buyers to discover.",
      benefitTag: "Product Showcase",
    },
    {
      id: "mfr_3",
      number: 3,
      question: "Want to connect with the solar ecosystem?",
      answerTitle: "Discover Business Connections",
      answerBody:
        "Introduce your brand and products to solar vendors and potential buyers.",
      benefitTag: "Ecosystem Network",
    },
    {
      id: "mfr_4",
      number: 4,
      question: "Ready to take your manufacturing business digital?",
      answerTitle: "Become Part of MB Solar Hub",
      answerBody:
        "Explore manufacturer registration and digital product showcasing opportunities.",
      benefitTag: "Manufacturer Onboarding",
    },
  ],
  Vendor: [
    {
      id: "vnd_1",
      number: 1,
      question: "Want more customers to discover your solar business?",
      answerTitle: "Location-Based Business Discovery",
      answerBody:
        "Showcase your solar business across your selected service locations.",
      benefitTag: "Local Visibility",
    },
    {
      id: "vnd_2",
      number: 2,
      question: "Want customers to know about your completed projects?",
      answerTitle: "Your Digital Business Profile",
      answerBody:
        "Present your business, services, completed projects and experience.",
      benefitTag: "Business Credibility",
    },
    {
      id: "vnd_3",
      number: 3,
      question: "Planning to expand into new locations?",
      answerTitle: "Expand Your Service Coverage",
      answerBody:
        "Explore district-based vendor onboarding and additional service location coverage.",
      benefitTag: "District Expansion",
    },
    {
      id: "vnd_4",
      number: 4,
      question: "Ready to grow your solar business digitally?",
      answerTitle: "Join the MB Solar Hub Vendor Network",
      answerBody:
        "Explore vendor registration and digital business promotion opportunities.",
      benefitTag: "Vendor Network",
    },
  ],
  Customer: [
    {
      id: "cst_1",
      number: 1,
      question: "Searching for solar vendors near you?",
      answerTitle: "Discover Nearby Solar Vendors",
      answerBody:
        "Explore solar vendors providing services in your location.",
      benefitTag: "Nearby Discovery",
    },
    {
      id: "cst_2",
      number: 2,
      question: "Confused about different solar quotations?",
      answerTitle: "Compare Before You Decide",
      answerBody:
        "Evaluate quotation details including equipment, pricing, warranties and services.",
      benefitTag: "Transparent Clarity",
    },
    {
      id: "cst_3",
      number: 3,
      question: "Want to understand solar savings?",
      answerTitle: "Discover Solar Benefits",
      answerBody:
        "Explore solar information, rooftop solar solutions and subsidy guidance.",
      benefitTag: "Solar Guidance",
    },
    {
      id: "cst_4",
      number: 4,
      question: "Ready to begin your solar journey?",
      answerTitle: "Find Your Solar Solution",
      answerBody:
        "Discover relevant solar products and services through MB Solar Hub.",
      benefitTag: "Start Your Journey",
    },
  ],
  "Installer & AMC": [
    {
      id: "ins_1",
      number: 1,
      question: "Want to showcase your installation expertise?",
      answerTitle: "Promote Your Technical Skills",
      answerBody:
        "Showcase your solar installation and technical service capabilities.",
      benefitTag: "Technical Profile",
    },
    {
      id: "ins_2",
      number: 2,
      question: "Providing solar maintenance services?",
      answerTitle: "Showcase Your AMC Services",
      answerBody:
        "Present your annual maintenance and solar service offerings.",
      benefitTag: "AMC Offerings",
    },
    {
      id: "ins_3",
      number: 3,
      question: "Want more solar businesses to discover your services?",
      answerTitle: "Expand Your Digital Presence",
      answerBody:
        "Introduce your installation and maintenance services to the solar ecosystem.",
      benefitTag: "Ecosystem Reach",
    },
    {
      id: "ins_4",
      number: 4,
      question: "Ready to discover new business opportunities?",
      answerTitle: "Connect With MB Solar Hub",
      answerBody:
        "Explore installer and AMC registration opportunities.",
      benefitTag: "Service Onboarding",
    },
  ],
};
