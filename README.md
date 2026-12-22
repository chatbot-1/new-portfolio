# Atul Singh — Portfolio

A personal portfolio for my work as a software engineer, the projects I build, and the things I enjoy outside of tech.

The whole site is black and white. The hero portrait is drawn live as 1-bit dithered pixels, and moving the cursor brings it into focus. Each project runs a small live demo of its core idea, and the page turns from black to white as a sun rises into the "Off the clock" section.

## What’s inside

- **Hero:** A dithered portrait with a focus lens that follows the cursor.
- **About:** A little about me and how I approach building software.
- **Work:** Four independent projects, each with a live demo: a Monte Carlo rainfall simulation (Varsaa), a local-judge grading pipeline (Juror), a burst of 500 requests held to a limit of 100 (Governor), and a geohash radar that ranks nearby listeners by shared taste (Hearby).
- **Experience:** My work at Ednius, community leadership, and education.
- **Skills:** Software engineering, data analysis, statistics, and cloud tools.
- **Off the clock:** Bike rides, defence SSBs, running, and horse riding, laid out as film contact sheets with a full-screen photo viewer.
- **Contact:** Email, links to find me online, and my local time in India.

## Selected projects

### Varsaa

A rainfall-index insurance simulator for sesame farmers in Jalaun, Uttar Pradesh. It uses 44 seasons of CHIRPS satellite rainfall data to test payout triggers, model policy pricing, and measure basis risk.

**Built with:** Python, Google Earth Engine, statistics, Streamlit

### Juror

A local LLM evaluation toolkit that checks model outputs against a rubric using Ollama. It helped surface self-evaluation bias across 84 real grades, with no external API cost.

**Built with:** Python, Ollama, Streamlit, SQLite  
[View on GitHub](https://github.com/chatbot-1/juror) · [View on PyPI](https://pypi.org/project/juror/)

### Governor

A distributed rate limiter for Node.js with token bucket and sliding window algorithms, plus an atomic Redis mode using Lua scripting.

**Built with:** TypeScript, Redis, Node.js, Lua  
[View on GitHub](https://github.com/chatbot-1/governor) · [View on npm](https://www.npmjs.com/package/@chatbot-1/governor)

## Built with

- React and Vite
- Plain CSS in `src/index.css` (Tailwind supplies only its base reset)
- Canvas 2D for the hero: a rider on a Triumph Street Triple RS, drawn in
  about 80k points sampled from photos, cruising a night road that runs on
  without a seam. Hovering stirs the points and a click opens the throttle for
  a second (rider photo: Unsplash, @antesamarzija)
- Canvas 2D for the project demos, the skill art, the photos that develop out
  of halftone dots in Off the clock, the dusk constellation and the contact
  starfield
- Funnel Display and Funnel Sans for type, Doto for measured numbers
- Cloudinary for activity photos, served in greyscale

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

Vite writes the finished site to the `dist` folder. For a manual Netlify deploy, upload that folder.

If Netlify builds the site from GitHub, add `VITE_CLOUDINARY_CLOUD_NAME` to the site’s environment variables and use:

- **Build command:** `npm run build`
- **Publish directory:** `dist`

## Updating the content and photos

- Update portfolio text, project details, skills, and links in [`src/data/portfolio.js`](./src/data/portfolio.js). Each project's `demo` field picks its live demo from [`src/components/demos`](./src/components/demos); remove it to show no demo.
- The hero portrait is [`src/assets/cover.jpeg`](./src/assets/cover.jpeg). If you swap it, update `FOCUS` in [`src/components/Hero.jsx`](./src/components/Hero.jsx) to the face's position in the new photo (as fractions of its width and height).
- Profile and activity photos are loaded from Cloudinary, so you can replace photos there without changing the components. See [`CLOUDINARY_PHOTOS.md`](./CLOUDINARY_PHOTOS.md) for setup and photo instructions.
- Keep `.env.local` on your computer; don’t commit it to GitHub.

## Find me online

- [GitHub](https://github.com/chatbot-1)
- [LinkedIn](https://www.linkedin.com/in/atulxtech/)
- [X](https://x.com/dirthief_)
- [Instagram](https://www.instagram.com/nchovrga/)
- [Résumé](https://drive.google.com/file/d/1WLJCkZpw8eBuiF0kPGRNEpwkTvzFzFe8/view?usp=sharing)
