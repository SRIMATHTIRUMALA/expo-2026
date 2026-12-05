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
  connectionNode: string;
  connectionFlow: string;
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
      connectionNode: "Solar Buyers",
      connectionFlow: "MB Solar Hub connects your Brand directly to Solar Businesses nationwide.",
    },
    {
      id: "mfr_2",
      number: 2,
      question: "Want to showcase your complete product range?",
      answerTitle: "Digital Product Catalogue",
      answerBody:
        "Present your products and specifications for potential business buyers to discover.",
      benefitTag: "Product Showcase",
      connectionNode: "Digital Catalogue",
      connectionFlow: "MB Solar Hub links your Product Specs straight to active B2B Buyers.",
    },
    {
      id: "mfr_3",
      number: 3,
      question: "Want to connect with the solar ecosystem?",
      answerTitle: "Discover Business Connections",
      answerBody:
        "Introduce your brand and products to solar vendors and potential buyers.",
      benefitTag: "Ecosystem Network",
      connectionNode: "Vendor Network",
      connectionFlow: "MB Solar Hub bridges your Factory to Verified Solar Vendors & Buyers.",
    },
    {
      id: "mfr_4",
      number: 4,
      question: "Ready to take your manufacturing business digital?",
      answerTitle: "Become Part of MB Solar Hub",
      answerBody:
        "Explore manufacturer registration and digital product showcasing opportunities.",
      benefitTag: "Manufacturer Onboarding",
      connectionNode: "Hub Onboarding",
      connectionFlow: "MB Solar Hub activates your Manufacturer Digital Showcase.",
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
      connectionNode: "Nearby Customers",
      connectionFlow: "MB Solar Hub connects your Business directly to Customers in your locations.",
    },
    {
      id: "vnd_2",
      number: 2,
      question: "Want customers to know about your completed projects?",
      answerTitle: "Your Digital Business Profile",
      answerBody:
        "Present your business, services, completed projects and experience.",
      benefitTag: "Business Credibility",
      connectionNode: "Digital Profile",
      connectionFlow: "MB Solar Hub showcases your Completed Projects to build Buyer Trust.",
    },
    {
      id: "vnd_3",
      number: 3,
      question: "Planning to expand into new locations?",
      answerTitle: "Expand Your Service Coverage",
      answerBody:
        "Explore district-based vendor onboarding and additional service location coverage.",
      benefitTag: "District Expansion",
      connectionNode: "New Districts",
      connectionFlow: "MB Solar Hub opens District-Based Discovery across new service areas.",
    },
    {
      id: "vnd_4",
      number: 4,
      question: "Ready to grow your solar business digitally?",
      answerTitle: "Join the MB Solar Hub Vendor Network",
      answerBody:
        "Explore vendor registration and digital business promotion opportunities.",
      benefitTag: "Vendor Network",
      connectionNode: "Growth Network",
      connectionFlow: "MB Solar Hub connects you to Manufacturers, Installers & Digital Promotion.",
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
      connectionNode: "Local Vendors",
      connectionFlow: "MB Solar Hub connects you directly to Solar Vendors serving your area.",
    },
    {
      id: "cst_2",
      number: 2,
      question: "Confused about different solar quotations?",
      answerTitle: "Compare Before You Decide",
      answerBody:
        "Evaluate quotation details including equipment, pricing, warranties and services.",
      benefitTag: "Transparent Clarity",
      connectionNode: "Clear Quotes",
      connectionFlow: "MB Solar Hub helps you compare Equipment, Warranties & Pricing clearly.",
    },
    {
      id: "cst_3",
      number: 3,
      question: "Want to understand solar savings?",
      answerTitle: "Discover Solar Benefits",
      answerBody:
        "Explore solar information, rooftop solar solutions and subsidy guidance.",
      benefitTag: "Solar Guidance",
      connectionNode: "Subsidy & Savings",
      connectionFlow: "MB Solar Hub guides you on Rooftop Solutions & Subsidy Information.",
    },
    {
      id: "cst_4",
      number: 4,
      question: "Ready to begin your solar journey?",
      answerTitle: "Find Your Solar Solution",
      answerBody:
        "Discover relevant solar products and services through MB Solar Hub.",
      benefitTag: "Start Your Journey",
      connectionNode: "Solar Solution",
      connectionFlow: "MB Solar Hub connects your Home or Business to the right Solar Solution.",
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
      connectionNode: "Skill Showcase",
      connectionFlow: "MB Solar Hub highlights your Installation Capabilities to the solar market.",
    },
    {
      id: "ins_2",
      number: 2,
      question: "Providing solar maintenance services?",
      answerTitle: "Showcase Your AMC Services",
      answerBody:
        "Present your annual maintenance and solar service offerings.",
      benefitTag: "AMC Offerings",
      connectionNode: "AMC Services",
      connectionFlow: "MB Solar Hub connects your Maintenance Offerings to Solar Plant Owners.",
    },
    {
      id: "ins_3",
      number: 3,
      question: "Want more solar businesses to discover your services?",
      answerTitle: "Expand Your Digital Presence",
      answerBody:
        "Introduce your installation and maintenance services to the solar ecosystem.",
      benefitTag: "Ecosystem Reach",
      connectionNode: "Solar Partners",
      connectionFlow: "MB Solar Hub links your Technical Team to Vendors & Solar Businesses.",
    },
    {
      id: "ins_4",
      number: 4,
      question: "Ready to discover new business opportunities?",
      answerTitle: "Connect With MB Solar Hub",
      answerBody:
        "Explore installer and AMC registration opportunities.",
      benefitTag: "Service Onboarding",
      connectionNode: "New Opportunities",
      connectionFlow: "MB Solar Hub opens Installer & AMC Registration Opportunities for you.",
    },
  ],
};
