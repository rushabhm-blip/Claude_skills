# Claude skills directory

A searchable directory of GitHub repositories that contain Claude skills, arranged by topic and ranked by stars.

**Live site:** https://rushabhm-blip.github.io/Claude_skills/

## How it works

1. `scripts/collect.mjs` finds candidates with GitHub's search API.
2. `scripts/verify.mjs` keeps repositories that really contain a `SKILL.md` file.
3. `scripts/images.mjs` links one example image from each repository's README.
4. `scripts/build.mjs` sorts everything into topics and writes `site/repos.json`.

Being listed is not a security review. Read a skill before you install it.

## Commands

- `npm run serve`: preview at http://localhost:4173
- `npm run refresh`: collect everything again and rebuild. It takes a while without a `GITHUB_TOKEN`.
- `npm run deploy`: publish the committed `site` folder to GitHub Pages

To suggest a repository, add its GitHub link to `data/extra.txt`. Hand-written descriptions live in `data/oneliners.json`.

Images are linked from their original repositories and belong to their authors. Not affiliated with Anthropic or GitHub.

## Automatic updates

`.github/workflows/refresh.yml` refreshes and republishes the site every Sunday at about 2:00 am India time. It also runs when `data/extra.txt` changes, or from **Actions > Weekly refresh > Run workflow**. `scripts/check.mjs` stops a refresh from being published if the list shrinks unexpectedly.
