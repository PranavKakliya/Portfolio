# CAD Portfolio

Double-click **Manage Portfolio.cmd** to open the editor in your browser.
Keep its terminal window open while editing. Close the window when finished.
The editor runs only on this computer. Save writes to local files. It does
not send anything to GitHub.

## Everyday use

- **Add Project.cmd** opens a blank draft. Enter the title, a short summary,
  a cover image, your role and the tools you used. Titles give new projects
  a permanent web address on their first save.
- Add a section for each part of the story. Drop images onto a section,
  edit their descriptions and captions, or select an existing image as the cover.
  Use the arrows to reorder sections and images.
- Attach an optional MP4 or a PDF. Each file must be at most 48 MB.
  The editor sizes large images to 2400 pixels on their longest edge. Keep
  full-resolution originals outside the repository.
- Choose **Public** when the project is ready for the next deployment.
  **Coming soon** shows an empty slot. Keep unfinished projects in **Draft**.
  Use **GitHub Pages → Preview drafts** to see them locally.
- Drag rows or use the arrows in Projects to set the gallery order. Star up
  to three public projects with covers. Arrange them under Homepage.
- Use **About & contact** to change your photo, biography, contact details,
  qualifications or optional résumé PDF.
- **Save changes** or Ctrl+S saves all changes and rebuilds the public preview.
  **Preview** saves any pending edits and opens the result. **Preview Website.cmd**
  builds and opens the public version without launching the editor.

## What lives where

| Location | Purpose |
| --- | --- |
| Projects | Public project text, images and attachments |
| About Me | Public profile, photo and optional résumé |
| Settings.json | Header, introduction, project order and featured projects |
| Website | Local editor, site generator, styles, fonts and cube viewer |
| .github/workflows/pages.yml | GitHub Pages build and deployment |
| .local | Ignored private drafts, staged uploads and local edit history |
| site and draft-preview | Generated previews that can be rebuilt |

Use the editor for changes. Keep original CAD files and client documents
outside this folder. Back up private drafts separately because Git ignores
them. Changed files from earlier saves are stored under .local/History.
They can take up space over time. Keep a separate backup before clearing them.

## First publication

1. Review what you intend to make public, including contact details, photos,
   documents, client permissions and presentation slides. A public repository
   exposes every file you commit. Removing a public project later does not
   remove its Git history.
2. In GitHub Desktop choose **File → Add Local Repository** and select the
   Portfolio Website folder on your computer. If starting from an extracted
   ZIP, initialize the extracted folder as a repository on main first.
3. Review the files in Changes. Commit to main and publish the repository
   when ready. A public repository works on GitHub Free. Choose a short
   repository name such as cad-portfolio.
4. On GitHub choose **Settings → Pages → Source → GitHub Actions**.
   Then choose **Actions → Deploy portfolio → Run workflow** on main.
   The first push may start a run before Pages is enabled. Run it again
   after enabling Pages. The deploy job shows the published address.
5. For later updates save and preview locally, then commit to main and
   push origin in GitHub Desktop. GitHub rebuilds the site on every push
   to main. Only the generated site is deployed to Pages.

The workflow reads the Pages base URL to set canonical URLs, social preview
images and the sitemap. The local preview uses noindex. After deployment
you can submit the published sitemap.xml address to search engines.

## Running on another computer

Install Node.js 24 LTS if needed. There are no packages to install.
From the portfolio folder run one of the following commands.

- `node Website/editor.mjs` runs the editor. On macOS or Linux, open the URL it prints.
- `node Website/build.mjs` generates site/index.html.
- `node Website/build.mjs --drafts` generates draft-preview/index.html.
- `node Website/validate-output.mjs` checks links and media after a build.

The interactive cube uses a local Three.js copy. Font and library licenses
are in Website/Assets. Keep these with the files they accompany.

[GitHub Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

