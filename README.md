# Open-Source Contribution Checklist

A simple, beginner-friendly single-page web app that turns any GitHub repository URL into an interactive, step-by-step contribution checklist with auto-filled Git commands.

## The Problem
Beginners contributing to open source often jump straight into editing code on `main`, skip `CONTRIBUTING.md`, forget to sync their fork with upstream, or lose track of the exact Git commands needed to open a clean Pull Request.

## What This Tool Does
- **URL Parsing:** Accepts `github.com/owner/repo` (with or without `https://`, `www.`, `.git`, or trailing paths) and an optional branch name (defaulting to `feat/my-change`).
- **9 Interactive Steps:** Guides beginners through reading `README`/`CONTRIBUTING`/`LICENSE`, forking, cloning, adding `upstream`, creating a feature branch, running tests, syncing with upstream, pushing, and opening a PR.
- **Auto-filled Copyable Commands:** Generates ready-to-run Git commands with one-click copy buttons.
- **Saved Progress:** Saves the repo, branch, and checked steps in `localStorage` (`oscc-checklist-v1`) so progress stays after reload.
- **Reset & Accessibility:** Includes a reset button, live progress bar, ARIA updates, and responsive styling with no external dependencies.

## How to Run It
No installation, build step, or API key is required.

1. Clone this repository:
   ```powershell
   git clone [https://github.com/akm1769/sosc-challenge-2.git](https://github.com/akm1769/sosc-challenge-2.git)
   cd sosc-challenge-2
