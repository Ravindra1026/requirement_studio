# AI Requirements Studio

AI Requirements Studio is a web application designed for Product Owners, Business Analysts, and QA Engineers to rewrite raw software user stories and merge Change Requests (CRs) into consolidated, implementation-ready specifications following the **B.L.A.S.T.** framework.

---

## Features

- **Rewrite Mode**: Automatically cleans, formats, and structures raw user stories.
- **Merge Mode**: Merges single or multiple Change Requests into a single source of truth.
- **AI Providers**: Supports Anthropic Claude, OpenAI, and Google Gemini.
- **Export Options**: 1-click Copy (Rich Text/HTML), DOCX (Microsoft Word), Markdown (.md), and PDF.
- **Responsive Dark Mode UI**: Modern glassmorphism interface.

---

## How to Deploy on Vercel

### Prerequisites

1. **A Free Vercel Account**:
   - Sign up at [vercel.com/signup](https://vercel.com/signup) (Free forever for hobby projects).

---

### Option 1: Deploy via GitHub (Recommended)

1. Create a new repository on [GitHub](https://github.com/new) named `ai-requirements-studio`.
2. Push this local repository to GitHub:
   ```bash
   git remote add origin https://github.com/YOUR_GITHUB_USERNAME/ai-requirements-studio.git
   git branch -M main
   git push -u origin main
   ```
3. Go to your [Vercel Dashboard](https://vercel.com/new).
4. Click **Import Project** and select your GitHub repository `ai-requirements-studio`.
5. Click **Deploy**. Vercel will give you a live URL in seconds (e.g., `https://ai-requirements-studio.vercel.app`)!

---

### Option 2: Deploy directly from Terminal (Vercel CLI)

1. Open your terminal in this project folder and run:
   ```bash
   npx vercel
   ```
2. Follow the on-screen prompts:
   - Log in to your Vercel account when prompted.
   - Accept default settings (`Y` to set up and deploy).
3. Your app will be deployed instantly!
