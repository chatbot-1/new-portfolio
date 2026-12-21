// ──────────────────────────────────────────────────────────────
//  Single source of truth for all portfolio content.
//  Update text/links here; the components read straight from this.
// ──────────────────────────────────────────────────────────────

export const profile = {
  name: "Atul Singh",
  initials: "AS",
  role: "Software Engineer",
  company: "Ednius",
  companyUrl: "https://www.ednius.com/",
  location: "Remote, India",
  timeZone: "Asia/Kolkata",
  email: "atulsingh.conn@gmail.com",
  resumeUrl:
    "https://drive.google.com/file/d/1WLJCkZpw8eBuiF0kPGRNEpwkTvzFzFe8/view?usp=sharing",
  tagline: "Software engineer who likes building useful things.",
  intro:
    "I build products end to end, from the data model to the deploy. Right now that means an AI grading platform at Ednius.",
  statement: "I like making complex things feel clear, useful, and human.",
  about: [
    "I'm Atul, a software engineer who enjoys building products end to end, from the data model to the deploy. These days I work across the stack at Ednius, mostly with React, TypeScript, Azure, and Python.",
    "I like keeping things simple and reliable, picking up new tools, and learning from other people who build. When I'm not shipping, I help run a FlutterFlow developer community and started my college's first GDSC chapter.",
  ],
  focusAreas: [
    "Full-stack engineering",
    "AI / LLM systems",
    "Cloud (Azure)",
    "Clean, reliable UI",
  ],
  education: {
    school: "IIMT College of Engineering",
    degree: "B.Tech, Information Technology",
    period: "2020 – 2024",
    location: "Greater Noida, India",
  },
  availability: "Open to new opportunities",
};

export const quickFacts = [
  { label: "Role", value: "Software Engineer, Ednius" },
  { label: "Based in", value: "India, working remotely" },
  { label: "Focus", value: "Full-stack and AI systems" },
  { label: "Education", value: "B.Tech, Information Technology" },
  { label: "Community", value: "GDSC Lead, FlutterFlow organizer" },
];

export const socials = [
  { name: "GitHub", handle: "chatbot-1", url: "https://github.com/chatbot-1", icon: "github" },
  {
    name: "LinkedIn",
    handle: "atulxtech",
    url: "https://www.linkedin.com/in/atulxtech/",
    icon: "linkedin",
  },
  { name: "X", handle: "dirthief_", url: "https://x.com/dirthief_", icon: "x" },
  {
    name: "Instagram",
    handle: "nchovrga",
    url: "https://www.instagram.com/nchovrga/",
    icon: "instagram",
  },
];

export const experiences = [
  {
    role: "Software Engineer",
    company: "Ednius Inc.",
    url: "https://www.ednius.com/",
    period: "Feb 2024 – Present",
    start: "2024",
    location: "Remote",
    summary:
      "Work across the stack on an AI-powered grading platform built with React, TypeScript, Azure, and Python.",
    metrics: [
      { value: "60,000+", label: "graded responses delivered to Canvas" },
      { value: "97%", label: "grading accuracy" },
      { value: "< 24 h", label: "turnaround, down from 1–2 weeks" },
    ],
    highlights: [
      "Helped build a multi-agent AI grading engine that evaluates essays, short answers, math, code, diagrams, and handwriting against instructor rubrics, cutting turnaround from 1–2 weeks to under 24 hours.",
      "Shipped instructor tools for rubric configuration, grade review/override, and class-wide learning analytics used across partner universities.",
      "Integrated with Canvas LMS to auto-deliver AI scores and personalized feedback for 60,000+ graded responses.",
      "Deployed and maintained cloud infrastructure on Azure with FERPA, GDPR, and SOC 2-aligned security (AES-256 at rest, TLS 1.3 in transit).",
    ],
    tags: ["React", "TypeScript", "Python", "Azure", "AI systems"],
  },
  {
    role: "Co-Organizer",
    company: "FlutterFlow Developer Group",
    url: "https://www.meetup.com/",
    period: "Jan 2025 – Present",
    start: "2025",
    location: "Prayagraj",
    summary:
      "Co-organize monthly meetups and technical sessions for a 500+ member developer community.",
    highlights: [
      "Promote knowledge-sharing on no-code / low-code app development through hands-on sessions.",
    ],
    tags: ["Community", "FlutterFlow", "Public speaking"],
  },
];

export const leadership = [
  {
    role: "Google Developer Student Clubs Lead",
    org: "GDSC IIMT",
    period: "2023 – 2024",
    note: "First to establish a GDSC chapter on campus; ran 5+ events across different tech domains.",
  },
  {
    role: "Microsoft Learn Student Ambassador",
    org: "MLSA",
    period: "2023",
    note: "First MLSA on campus; led sessions on Git/GitHub and web hosting.",
  },
];

// `demo` picks the live illustration shown beside each project
// (see src/components/demos). Leave it out to show no demo.
export const projects = [
  {
    name: "Varsaa",
    demo: "rainfall",
    discipline: "Climate data and risk modelling",
    headline: "A rainfall index with real-world stakes.",
    blurb:
      "A rainfall-index insurance simulator for sesame farmers in Jalaun, Uttar Pradesh. Using 44 seasons of CHIRPS satellite rainfall data, it fits payout models, back-tests triggers, prices policies with Monte Carlo simulation, and measures uncertainty and basis risk in an interactive dashboard.",
    tags: ["Python", "Google Earth Engine", "Statistics", "Streamlit"],
    impact: [
      { value: "100k", label: "seasons in pricing simulation" },
      { value: "3 / 6", label: "low-yield seasons missed" },
    ],
  },
  {
    name: "Juror",
    demo: "judge",
    discipline: "Applied AI and evaluation",
    headline: "A closer look at the model doing the judging.",
    blurb:
      "A zero-cost LLM evaluation toolkit that scores model outputs against a rubric using a local model as judge, running entirely on Ollama with no external API cost. Surfaced a self-eval bias across 84 real grades and ships a Streamlit dashboard reading live from SQLite, with 35 passing tests.",
    tags: ["Python", "Ollama", "Streamlit", "SQLite"],
    impact: [
      { value: "84", label: "real grades analyzed" },
      { value: "5.00", label: "self-score bias surfaced" },
    ],
    github: "https://github.com/chatbot-1/juror",
    live: "https://pypi.org/project/juror/",
    liveText: "Install from PyPI",
  },
  {
    name: "Governor",
    demo: "ratelimit",
    discipline: "Open-source infrastructure",
    headline: "A rate limiter that keeps its promise.",
    blurb:
      "An open-source distributed rate limiter for Node.js with token bucket, sliding window log, and sliding window counter algorithms behind one interface, plus an atomic Redis-backed mode via Lua scripting. Proved and fixed a real race condition and benchmarked all three at ~2M ops/sec locally.",
    tags: ["TypeScript", "Redis", "Node.js", "Lua"],
    impact: [
      { value: "500 → 100", label: "requests held to the limit" },
      { value: "~2M", label: "operations per second" },
    ],
    github: "https://github.com/chatbot-1/governor",
    live: "https://www.npmjs.com/package/@chatbot-1/governor",
    liveText: "Install from npm",
  },
  {
    name: "Hearby",
    demo: "radar",
    discipline: "Full-stack product and location privacy",
    headline: "A radar that knows your block, never your spot.",
    blurb:
      "A music-based way to meet people nearby: party rooms you join with a QR code, and a radar that shows who's around only while you choose to be visible. Your browser sends a 150 m geohash cell, never coordinates. People are ranked by shared artists and genres from Spotify or Last.fm, and chat opens only after a mutual connect.",
    tags: ["React", "TypeScript", "Python", "Flask"],
    impact: [
      { value: "150 m", label: "the only location that leaves your browser" },
      { value: "0", label: "coordinates stored on the server" },
    ],
    github: "https://github.com/chatbot-1/hearby",
    live: "https://hearby.controlatul.workers.dev",
    liveText: "Open the live app",
  },
];

export const skillGroups = [
  {
    title: "Languages",
    items: ["Python", "SQL", "JavaScript (ES6+)", "TypeScript", "Java"],
  },
  {
    title: "Data & analysis",
    items: ["pandas", "NumPy", "SciPy", "statsmodels", "Matplotlib", "Seaborn", "Jupyter", "Streamlit", "Google Earth Engine", "CHIRPS", "PyMannKendall"],
  },
  {
    title: "Statistics & modelling",
    items: ["Probability modelling", "Monte Carlo simulation", "Bootstrap resampling", "Linear regression", "Trend analysis", "Hypothesis testing", "Out-of-sample validation", "Risk modelling"],
  },
  {
    title: "Insurance & climate",
    items: ["Parametric insurance", "Basis risk analysis", "Insurance pricing", "Climate and rainfall data"],
  },
  {
    title: "Tools & cloud",
    items: ["React", "Node.js", "Microsoft Azure", "Azure SQL", "AWS", "Git", "GitHub", "Pytest", "Requests", "lxml"],
  },
];

// The three ways of working in the Skills section. `groups` names entries
// in skillGroups above; `art` picks the dot illustration for each.
export const practices = [
  {
    art: "build",
    title: "Build",
    subtitle: "Products and systems",
    description: "Turn a useful idea into software people can rely on.",
    example: "At Ednius, I work across the stack on an AI-powered grading platform.",
    link: { href: "#experience", label: "See my experience" },
    groups: ["Languages", "Tools & cloud"],
  },
  {
    art: "signal",
    title: "Find the signal",
    subtitle: "Data and analysis",
    description: "Find the useful pattern in messy, real-world information.",
    example: "In Juror, I examined 84 real grades to see how a local model judged its own work.",
    link: { href: "#project-juror", label: "See Juror" },
    groups: ["Data & analysis"],
  },
  {
    art: "risk",
    title: "Understand the risk",
    subtitle: "Uncertainty and modelling",
    description: "Test assumptions and understand the outcomes they leave behind.",
    example: "In Varsaa, I back-tested rainfall triggers across 44 seasons and measured basis risk.",
    link: { href: "#project-varsaa", label: "See Varsaa" },
    groups: ["Statistics & modelling", "Insurance & climate"],
  },
];

// The spirit board in About. `spell` is what the planchette spells out:
// letters, or YES / NO for the corners of the board.
export const spiritBoard = {
  greeting: "HELLO",
  prompt: "Ask it a question.",
  questions: [
    { question: "Who's there?", spell: "ATUL", answer: "Atul Singh, software engineer at Ednius." },
    { question: "Where are you?", spell: "INDIA", answer: "India, working remotely." },
    { question: "What do you build?", spell: "PRODUCTS", answer: profile.intro },
    { question: "Are you open to work?", spell: "YES", answer: "Yes. Open to new opportunities." },
    {
      question: "What do you do after hours?",
      spell: "RIDE",
      answer: "Bike rides, running, horse riding, and Defence SSBs.",
    },
  ],
};

// Photos load from Cloudinary as portfolio/adventure/<photoId>-01 … -04.
// See CLOUDINARY_PHOTOS.md to add or replace them.
export const pursuits = [
  { photoId: "bike", title: "Bike rides", note: "The long way home is usually the better one." },
  { photoId: "ssb", title: "Defence SSBs", note: "A test of character, clarity, and showing up fully." },
  { photoId: "running", title: "Running", note: "Find a rhythm. Stay with it. See where it takes you." },
  { photoId: "horse", title: "Horse riding", note: "A different kind of focus, built on patience and trust." },
];

export const navLinks = [
  { id: "about", label: "About" },
  { id: "work", label: "Work" },
  { id: "experience", label: "Experience" },
  { id: "skills", label: "Skills" },
  { id: "life", label: "Off the clock" },
  { id: "contact", label: "Contact" },
];
