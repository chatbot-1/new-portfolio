// ──────────────────────────────────────────────────────────────
//  Single source of truth for all portfolio content.
//  Update text/links here; the pages read straight from this.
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
  githubUser: "chatbot-1",
};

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

export const socialBy = (icon) => socials.find((social) => social.icon === icon);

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
    tags: ["React", "TypeScript", "Python", "Azure", "AI systems", "Canvas LMS"],
  },
  {
    role: "Co-Organizer",
    company: "FlutterFlow Developer Group",
    // Set this to the group's own page to show a link on the About page.
    url: null,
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
  {
    role: "Co-Organizer",
    org: "FlutterFlow Developer Group",
    period: "2025 – Present",
    note: "Monthly meetups and hands-on technical sessions for a 500+ member developer community.",
  },
];

// The filters on the Works page, in order. Each project lists the ones it belongs to.
export const workFilters = ["All", "AI", "Data", "Open source", "Full-stack"];

// `demo` picks the live illustration for each project (see src/components/demos).
// `icon` picks the tile icon (see `project` in src/components/ui/icons.jsx).
export const projects = [
  {
    slug: "taara",
    name: "Taara",
    icon: "star",
    demo: "crowd",
    status: "Live",
    filters: ["Full-stack"],
    discipline: "Real-time systems and mobile",
    tagline: "Every phone in the crowd is one light, and they all change together.",
    headline: "A thousand phones, one light show.",
    blurb:
      "A light show made of the crowd's own phones. A host starts a show, guests join by QR code and tap where they're standing, and every screen changes colour in step: waves, ripples, a heart drawn by the whole crowd. Each phone syncs its clock to the server and downloads the whole show before it starts, then works out its own colour from the time, with no network needed. It can follow a song's beat through the microphone, and every light stays under the WCAG limit of three flashes a second.",
    tags: ["TypeScript", "React Native", "Expo", "WebSockets"],
    keywords: ["Clock sync", "Real time", "Beat detection", "Flash safety", "QR join", "Load testing"],
    flow: ["Host starts a show", "Guests scan the QR", "Tap your spot", "Sync clocks", "Download the show", "All phones light up"],
    stack: [
      { group: "Language", items: ["TypeScript"] },
      { group: "App", items: ["React Native", "Expo", "expo-gl"] },
      { group: "Server", items: ["Node.js", "Express", "WebSockets"] },
      { group: "Data", items: ["Postgres", "SQLite"] },
      { group: "Hosting", items: ["Render", "Vercel", "Neon"] },
    ],
    highlights: [
      "Each phone pings the server 14 times when it joins and trusts only the fastest replies, NTP-style, to find its clock offset.",
      "The whole show downloads before it starts, so from then on each phone works out its colour from the time and needs no network.",
      "Eight effects, from a wave across the room to a heart and a star drawn by the whole crowd.",
      "Follows a song's beat through the microphone, or through a shared browser tab so room noise can't get in.",
      "A flash guard holds every screen under the WCAG limit of three flashes a second, and guests can join with slow fades only.",
      "A load test plays 1,000 phones at once and checks that every one gets the same start time. Rate limits use Governor.",
    ],
    impact: [
      { value: "1,000", label: "phones started together in the load test" },
      { value: "3 / s", label: "most flashes any screen can show" },
    ],
    github: "https://github.com/chatbot-1/taara",
    live: "https://taara.vercel.app",
    liveText: "Open the live app",
    liveShort: "Live app",
  },
  {
    slug: "hearby",
    name: "Hearby",
    icon: "radar",
    demo: "radar",
    status: "Live",
    filters: ["Full-stack"],
    discipline: "Full-stack product and location privacy",
    tagline: "Meet people nearby through the music you share.",
    headline: "A radar that knows your block, never your spot.",
    blurb:
      "A music-based way to meet people nearby: party rooms you join with a QR code, and a radar that shows who's around only while you choose to be visible. Your browser sends a 150 m geohash cell, never coordinates. People are ranked by shared artists and genres from Spotify or Last.fm, and chat opens only after a mutual connect.",
    tags: ["React", "TypeScript", "Python", "Flask"],
    keywords: ["Geohash", "Location privacy", "Spotify", "Last.fm", "Taste matching", "QR rooms"],
    flow: ["Join a room by QR code", "Go visible", "Send a 150 m geohash", "Rank by shared taste", "Mutual connect", "Chat"],
    stack: [
      { group: "Frontend", items: ["React", "TypeScript"] },
      { group: "Backend", items: ["Python", "Flask"] },
      { group: "Music data", items: ["Spotify", "Last.fm"] },
    ],
    highlights: [
      "Party rooms that people join by scanning a QR code.",
      "A radar that shows who's around only while you choose to be visible.",
      "The browser sends a 150 m geohash cell, never coordinates, and the server stores no coordinates.",
      "People are ranked by shared artists and genres from Spotify or Last.fm.",
      "Chat opens only after a mutual connect.",
    ],
    impact: [
      { value: "150 m", label: "the only location that leaves your browser" },
      { value: "0", label: "coordinates stored on the server" },
    ],
    github: "https://github.com/chatbot-1/hearby",
    live: "https://hearby.controlatul.workers.dev",
    liveText: "Open the live app",
    liveShort: "Live app",
  },
  {
    slug: "juror",
    name: "Juror",
    icon: "judge",
    demo: "judge",
    status: "Open source",
    filters: ["AI", "Open source"],
    discipline: "Applied AI and evaluation",
    tagline: "A zero-cost LLM evaluation toolkit with a local model as the judge.",
    headline: "A closer look at the model doing the judging.",
    blurb:
      "A zero-cost LLM evaluation toolkit that scores model outputs against a rubric using a local model as judge, running entirely on Ollama with no external API cost. Surfaced a self-eval bias across 84 real grades and ships a Streamlit dashboard reading live from SQLite, with 35 passing tests.",
    tags: ["Python", "Ollama", "Streamlit", "SQLite"],
    keywords: ["LLM evaluation", "LLM as judge", "Rubrics", "Local models", "Self-eval bias", "PyPI"],
    flow: ["Model output", "Rubric", "Local judge on Ollama", "Every grade in SQLite", "Live Streamlit dashboard"],
    stack: [
      { group: "Language", items: ["Python"] },
      { group: "Models", items: ["Ollama"] },
      { group: "Data", items: ["SQLite"] },
      { group: "Dashboard", items: ["Streamlit"] },
    ],
    highlights: [
      "Scores model outputs against a rubric, with a local model as the judge.",
      "Runs entirely on Ollama, so there is no external API cost.",
      "Surfaced a self-evaluation bias across 84 real grades.",
      "Ships a Streamlit dashboard that reads live from SQLite.",
      "Covered by 35 passing tests and published on PyPI.",
    ],
    impact: [
      { value: "84", label: "real grades analyzed" },
      { value: "5.00", label: "self-score bias surfaced" },
    ],
    github: "https://github.com/chatbot-1/juror",
    live: "https://pypi.org/project/juror/",
    liveText: "Install from PyPI",
    liveShort: "PyPI",
  },
  {
    slug: "governor",
    name: "Governor",
    icon: "gauge",
    demo: "ratelimit",
    status: "Open source",
    filters: ["Open source"],
    discipline: "Open-source infrastructure",
    tagline: "A distributed rate limiter for Node.js, with an atomic Redis mode.",
    headline: "A rate limiter that keeps its promise.",
    blurb:
      "An open-source distributed rate limiter for Node.js with token bucket, sliding window log, and sliding window counter algorithms behind one interface, plus an atomic Redis-backed mode via Lua scripting. Proved and fixed a real race condition and benchmarked all three at ~2M ops/sec locally.",
    tags: ["TypeScript", "Redis", "Node.js", "Lua"],
    keywords: ["Rate limiting", "Token bucket", "Sliding window", "Race conditions", "Benchmarks", "npm"],
    flow: ["Request arrives", "Pick an algorithm", "Check the limit atomically in Redis", "Admit it, or answer 429"],
    stack: [
      { group: "Language", items: ["TypeScript", "Lua"] },
      { group: "Runtime", items: ["Node.js"] },
      { group: "Storage", items: ["Redis"] },
    ],
    highlights: [
      "Token bucket, sliding window log and sliding window counter algorithms behind one interface.",
      "An atomic Redis-backed mode, using Lua scripting.",
      "Proved, then fixed, a real race condition.",
      "Benchmarked all three algorithms at about 2M operations a second locally.",
      "Published on npm as @chatbot-1/governor.",
    ],
    impact: [
      { value: "500 → 100", label: "requests held to the limit" },
      { value: "~2M", label: "operations per second" },
    ],
    github: "https://github.com/chatbot-1/governor",
    live: "https://www.npmjs.com/package/@chatbot-1/governor",
    liveText: "Install from npm",
    liveShort: "npm",
  },
  {
    slug: "varsaa",
    name: "Varsaa",
    icon: "rain",
    demo: "rainfall",
    status: "Research",
    filters: ["Data"],
    discipline: "Climate data and risk modelling",
    tagline: "Rainfall-index insurance for sesame farmers, tested on 44 seasons of satellite data.",
    headline: "A rainfall index with real-world stakes.",
    blurb:
      "A rainfall-index insurance simulator for sesame farmers in Jalaun, Uttar Pradesh. Using 44 seasons of CHIRPS satellite rainfall data, it fits payout models, back-tests triggers, prices policies with Monte Carlo simulation, and measures uncertainty and basis risk in an interactive dashboard.",
    tags: ["Python", "Google Earth Engine", "Statistics", "Streamlit"],
    keywords: ["Parametric insurance", "Basis risk", "Monte Carlo", "CHIRPS", "Climate data", "Risk modelling"],
    flow: ["44 seasons of CHIRPS rainfall", "Fit payout models", "Back-test triggers", "Price with Monte Carlo", "Measure basis risk"],
    stack: [
      { group: "Language", items: ["Python"] },
      { group: "Data", items: ["Google Earth Engine", "CHIRPS"] },
      { group: "Methods", items: ["Statistics", "Monte Carlo simulation"] },
      { group: "Dashboard", items: ["Streamlit"] },
    ],
    highlights: [
      "Built for sesame farmers in Jalaun, Uttar Pradesh.",
      "Uses 44 seasons of CHIRPS satellite rainfall data.",
      "Fits payout models and back-tests the payout triggers.",
      "Prices policies with a Monte Carlo simulation of 100k seasons.",
      "Measures uncertainty and basis risk in an interactive dashboard.",
    ],
    impact: [
      { value: "100k", label: "seasons in pricing simulation" },
      { value: "3 / 6", label: "low-yield seasons missed" },
    ],
  },
];

export const projectBySlug = (slug) => projects.find((project) => project.slug === slug);

// The project the home page puts in its spotlight card.
export const spotlightSlug = "taara";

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

// Photos load from Cloudinary as portfolio/adventure/<photoId>-01 … -04.
// See CLOUDINARY_PHOTOS.md to add or replace them.
export const pursuits = [
  { photoId: "bike", title: "Bike rides", note: "The long way home is usually the better one." },
  { photoId: "ssb", title: "Defence SSBs", note: "A test of character, clarity, and showing up fully." },
  { photoId: "running", title: "Running", note: "Find a rhythm. Stay with it. See where it takes you." },
  { photoId: "horse", title: "Horse riding", note: "A different kind of focus, built on patience and trust." },
];

export const navLinks = [
  { to: "/", label: "Home" },
  { to: "/about", label: "About" },
  { to: "/works", label: "Works" },
  { to: "/off-the-clock", label: "Off the clock" },
  { to: "/wall", label: "Wall" },
  { to: "/contact", label: "Contact" },
];
