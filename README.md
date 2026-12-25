# Atul Singh — Portfolio

A personal portfolio for my work as a software engineer, the projects I build, and the things I enjoy outside of tech.

The site is near-black and greyscale, built from soft-edged cards with dashed, monospaced tags. White is the only highlight, saved for whatever you're pointing at. Each project runs a small live demo of its core idea, and the home page has a night ride: a motorbike drawn in points of light, cruising a road that never ends.

## Pages

- **Home (`/`):** A grid of cards. It has an intro with my current role at Ednius, a spotlight on my latest project, links to my story and my work, a row of social links, the night-ride card for Off the clock, a résumé card, a "Let's work together" card, and a strip of selected projects that ends in a "slide to contact" control.
- **About (`/about`):** My bio, skills in rows of tags that drift sideways, community and leadership, my experience in sections you can open and close, my education, and my GitHub contributions over the past year.
- **Works (`/works`):** Every project as a card showing its live demo, with filters (All, AI, Data, Open source, Full-stack). Each project has its own page at `/works/<name>` with the full interactive demo, what it does, its tech stack, and links to the code and the live app or package.
- **Off the clock (`/off-the-clock`):** Bike rides, Defence SSBs, running, and horse riding, one tab each, with a full-screen photo viewer.
- **Wall (`/wall`):** A guestbook. Visitors draw on a 32 × 32 board of lights, sign it, and pin it to the wall. The home page links here and shows how many people have visited so far ("1,234 visitors so far").
- **Contact (`/contact`):** A message form, a one-click way to copy my email, my profiles, and my local time in India.

## Selected projects

### Taara

A light show made of the crowd's own phones. A host starts a show, guests join by QR code and tap where they're standing, and every screen changes colour in step. Each phone syncs its clock to the server and downloads the whole show first, so it works out its own colour from the time. A flash guard keeps every screen under three flashes a second.

**Built with:** TypeScript, React Native, Expo, Node.js, WebSockets, Postgres  
[View on GitHub](https://github.com/chatbot-1/taara) · [Open the live app](https://taara.vercel.app)

### Hearby

A music-based way to meet people nearby. You join party rooms with a QR code, and a radar shows who's around only while you choose to be visible. Your browser sends a 150 m geohash cell, never coordinates. People are ranked by shared artists and genres from Spotify or Last.fm, and chat opens only after a mutual connect.

**Built with:** React, TypeScript, Python, Flask  
[View on GitHub](https://github.com/chatbot-1/hearby) · [Open the live app](https://hearby.controlatul.workers.dev)

### Juror

A local LLM evaluation toolkit that checks model outputs against a rubric using Ollama. It helped surface self-evaluation bias across 84 real grades, with no external API cost.

**Built with:** Python, Ollama, Streamlit, SQLite  
[View on GitHub](https://github.com/chatbot-1/juror) · [View on PyPI](https://pypi.org/project/juror/)

### Governor

A distributed rate limiter for Node.js with token bucket and sliding window algorithms, plus an atomic Redis mode using Lua scripting.

**Built with:** TypeScript, Redis, Node.js, Lua  
[View on GitHub](https://github.com/chatbot-1/governor) · [View on npm](https://www.npmjs.com/package/@chatbot-1/governor)

### Varsaa

A rainfall-index insurance simulator for sesame farmers in Jalaun, Uttar Pradesh. It uses 44 seasons of CHIRPS satellite rainfall data to test payout triggers, model policy pricing, and measure basis risk.

**Built with:** Python, Google Earth Engine, statistics, Streamlit

## Built with

- React and Vite, with React Router for the pages
- Plain CSS in `src/index.css` (Tailwind supplies only its base reset)
- Bricolage Grotesque for type, JetBrains Mono for tags and small labels, and Doto (a dot-matrix face) for the big decorative words and numbers
- Canvas 2D for the night ride in the home page's Off the clock card: a rider on a Triumph Street Triple RS, drawn in about 80k points sampled from photos, on a night road that runs on without a seam. Hovering stirs the points and a click opens the throttle for a second (rider photo: Unsplash, @antesamarzija)
- Canvas 2D for the project demos, which double as the project cards' pictures, for the dot art on the home page, for the About page's dot portrait (the dots part around the pointer), and for the wall's light boards
- Netlify Functions and Netlify Blobs for the wall and the visitor counter
- Cloudinary for activity photos, served in greyscale
- [react-icons](https://react-icons.github.io/react-icons/) for icons

### Things that happen in the visitor's browser

- **GitHub graph:** The About page loads my public contribution counts for `chatbot-1` from the free [github-contributions-api.jogruber.de](https://github-contributions-api.jogruber.de) service. If that service can't be reached, the graph hides itself and the rest of the page is unaffected.
- **Contact form:** The form doesn't send anything itself. Pressing **Send message** opens the visitor's email app with the message already written and addressed to me.
- **Confetti and spark:** Grey pixel confetti bursts from both sides of the screen each time the site loads, and a small spark sits on the tip of the mouse pointer. Both are skipped for touch screens (the spark) and for anyone who has asked their system for reduced motion.

## The wall and the visitor counter

Two small Netlify functions in [`netlify/functions`](./netlify/functions) store everything in Netlify Blobs, so there's no database to set up:

- **`wall`** lists the marks (newest first, 48 at a time) and takes new ones. It checks every mark with the same rules the page uses ([`shared/wall.js`](./shared/wall.js)): a name is required, notes are up to 120 characters, links aren't allowed, and a drawing needs at least 6 lights. Each visitor can pin 3 marks an hour, and a hidden field catches simple bots.
- **`visits`** runs once per page load and returns the visitor count. A new visitor is counted once and gets a small cookie (`visitor`, readable only by the server); when it comes back, reloading or returning days later on any network doesn't count again. Crawlers and test browsers see the count but aren't counted. Nothing about the count is stored in the browser's local storage.

For the wall's rate limit, visitors are told apart by a salted hash of their IP address; the address itself is never stored. The visitor counter keeps nothing per visitor on the server.

Set these in the Netlify site's environment variables:

| Variable | What it does |
| --- | --- |
| `WALL_ADMIN_TOKEN` | A long random secret. With it you can remove marks: open `/wall?admin`, enter the token, and each mark gets a **Remove** button. |
| `WALL_REVIEW` | Set to `on` to hold new marks until you approve them in that same owner view. Their authors still see their own mark, labelled "Waiting for approval". |
| `WALL_SALT` | Any random string, used to hash IP addresses for the wall's rate limit. |

During `npm run dev`, the Vite config serves both functions from memory, so the wall works locally and starts empty each time the dev server starts. Put the same variables in `.env.local` to try the owner view.

## Run locally

You’ll need Node.js and npm installed.

```bash
git clone https://github.com/chatbot-1/new-portfolio.git
cd new-portfolio
npm install
```

Create a `.env.local` file in the project root and add your Cloudinary cloud name:

```env
VITE_CLOUDINARY_CLOUD_NAME=your-cloud-name
```

Then start the development server:

```bash
npm run dev
```

Vite will print a local URL in the terminal.

## Build for deployment

Create a production build:

```bash
npm run build
```

Vite writes the finished site to the `dist` folder.

Deploy through Netlify's Git integration (or `npx netlify deploy --build`) so the functions in `netlify/functions` go up with the site; [`netlify.toml`](./netlify.toml) sets this up and pins Node 22. Dragging the `dist` folder onto Netlify uploads only the pages: the site still works, but the wall shows "The wall didn't load" and the visitor count stays hidden.

The build includes `public/_redirects`, which tells Netlify to serve the app for every address. That's what lets someone open a page like `/about` or `/works/juror` directly, or refresh it, without getting a "Page not found" error.

If Netlify builds the site from GitHub, add `VITE_CLOUDINARY_CLOUD_NAME` (and the wall variables above) to the site’s environment variables. `netlify.toml` already sets:

- **Build command:** `npm run build`
- **Publish directory:** `dist`
- **Functions directory:** `netlify/functions`

## Updating the content and photos

- All the text lives in [`src/data/portfolio.js`](./src/data/portfolio.js): your profile, experience, leadership, skills, projects, Off the clock activities, and links. The pages read straight from it.
- Each project there has a `slug` (its page address under `/works/`), a `demo` that picks its live demo from [`src/components/demos`](./src/components/demos), a `status` (Live, Open source, or Research), and `filters` that place it under the Works page's filters. `spotlightSlug` picks the project featured on the home page; the logos in its "Built with" row come from that project's `stack`, for the names that have a logo in `src/pages/Home.jsx`.
- The home intro card and the small round avatar in the profile pills use [`src/assets/headshot.jpg`](./src/assets/headshot.jpg), shown in greyscale. Replace that file to change it. The About page draws [`DotPortrait`](./src/components/art/DotPortrait.jsx) from [`src/assets/portrait-dots.png`](./src/assets/portrait-dots.png), a small map of six brightness levels rather than a photo.
- Off the clock photos load from Cloudinary, so you can replace them there without changing any code. See [`CLOUDINARY_PHOTOS.md`](./CLOUDINARY_PHOTOS.md) for setup and photo instructions.
- Keep `.env.local` on your computer; don’t commit it to GitHub.

## Find me online

- [GitHub](https://github.com/chatbot-1)
- [LinkedIn](https://www.linkedin.com/in/atulxtech/)
- [X](https://x.com/dirthief_)
- [Instagram](https://www.instagram.com/nchovrga/)
- [Résumé](https://drive.google.com/file/d/1WLJCkZpw8eBuiF0kPGRNEpwkTvzFzFe8/view?usp=sharing)
