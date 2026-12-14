# Atul Singh — Portfolio

A personal portfolio for my work as a software engineer, the projects I build, and the things I enjoy outside of tech.

The site includes a scroll-driven project showcase, an interactive photo carousel, and details about my experience, skills, and interests.

## What’s inside

- **About:** A little about me and how I approach building software.
- **Experience:** My work at Ednius and community leadership.
- **Projects:** Three independent projects exploring climate risk, local AI evaluation, and distributed rate limiting.
- **Skills:** Software engineering, data analysis, statistics, and cloud tools.
- **Off the clock:** Bike rides, defence SSBs, running, and horse riding.
- **Contact:** Links to reach me and find me online.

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

- React
- Vite
- Tailwind CSS
- Cloudinary for profile and activity photos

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

- Update portfolio text, project details, skills, and links in [`src/data/portfolio.js`](./src/data/portfolio.js).
- Profile and activity photos are loaded from Cloudinary, so you can replace photos there without changing the components. See [`CLOUDINARY_PHOTOS.md`](./CLOUDINARY_PHOTOS.md) for setup and photo instructions.
- Keep `.env.local` on your computer; don’t commit it to GitHub.

## Find me online

- [GitHub](https://github.com/chatbot-1)
- [LinkedIn](https://www.linkedin.com/in/atulxtech/)
- [X](https://x.com/dirthief_)
- [Instagram](https://www.instagram.com/nchovrga/)
- [Résumé](https://drive.google.com/file/d/1WLJCkZpw8eBuiF0kPGRNEpwkTvzFzFe8/view?usp=sharing)
