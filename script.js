(() => {
  "use strict";

  const STORAGE_KEY = "oscc-checklist-v1";
  const DEFAULT_BRANCH = "feat/my-change";
  const STEP_IDS = ["docs", "fork", "clone", "upstream", "branch", "test", "sync", "push", "pr"];
  const DEFAULT_BRANCH_HINT = `Used for your new feature branch. Leave blank to use ${DEFAULT_BRANCH}.`;
  const OWNER_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
  const REPO_PATTERN = /^[A-Za-z0-9._][A-Za-z0-9._-]{0,99}$/;
  const BRANCH_PATTERN = /^[A-Za-z0-9_][A-Za-z0-9._/-]{0,99}$/;
  const copyTimers = new WeakMap();

  const repoForm = document.getElementById("repo-form");
  const repoUrlInput = document.getElementById("repo-url");
  const branchInput = document.getElementById("branch-name");
  const repoUrlError = document.getElementById("repo-url-error");
  const branchHint = document.getElementById("branch-name-hint");
  const checklist = document.getElementById("checklist");
  const emptyState = document.getElementById("checklist-empty");
  const repoSummary = document.getElementById("repo-summary");
  const progressBar = document.getElementById("progress-bar");
  const progressFill = document.getElementById("progress-fill");
  const progressText = document.getElementById("progress-text");
  const resetButton = document.getElementById("reset-progress");
  const checklistHeading = document.getElementById("checklist-heading");

  if (!repoForm || !repoUrlInput || !branchInput || !checklist || !progressBar || !progressFill || !progressText || !resetButton) {
    return;
  }

  let state = null;

  function isValidRepo(owner, repo) {
    return OWNER_PATTERN.test(owner) && REPO_PATTERN.test(repo) && repo !== "." && repo !== "..";
  }

  function isValidBranch(branch) {
    return BRANCH_PATTERN.test(branch) && !/(\.\.|\/\/|@\{|\.lock$|\.$|\/$)/.test(branch);
  }

  function parseRepoUrl(value) {
    let raw = value.trim();
    if (!raw) return null;
    if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = `https://${raw}`;
    let url;
    try {
      url = new URL(raw);
    } catch {
      return null;
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!/^(www\.)?github\.com$/i.test(url.hostname)) return null;
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts.length < 2) return null;
    const owner = parts[0];
    const repo = parts[1].replace(/\.git$/i, "");
    if (!isValidRepo(owner, repo)) return null;
    return { owner, repo, url: `https://github.com/${owner}/${repo}` };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== "object") return null;
      const owner = String(saved.owner || "");
      const repo = String(saved.repo || "");
      if (!isValidRepo(owner, repo)) return null;
      const branch = typeof saved.branch === "string" && isValidBranch(saved.branch) ? saved.branch : DEFAULT_BRANCH;
      const completed = Array.isArray(saved.completed) ? STEP_IDS.filter((id) => saved.completed.includes(id)) : [];
      return { owner, repo, branch, completed };
    } catch {
      return null;
    }
  }

  function saveState() {
    if (!state) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage can be unavailable in private or embedded contexts.
    }
  }

  function makeElement(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function appendParts(parent, parts) {
    (Array.isArray(parts) ? parts : [parts]).forEach((part) => {
      if (typeof part === "string") {
        parent.append(part);
      } else if (part.code !== undefined) {
        parent.append(makeElement("code", "", part.code));
      } else if (part.href) {
        const link = makeElement("a", "", part.text);
        link.href = part.href;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        parent.append(link);
      }
    });
  }

  function buildSteps({ owner, repo, branch }) {
    const repoUrl = `https://github.com/${owner}/${repo}`;
    return [
      {
        id: "docs",
        title: "Read README, CONTRIBUTING, and LICENSE",
        description: [
          "Open the ",
          { text: "repository on GitHub", href: repoUrl },
          " and read ",
          { code: "README.md" },
          " for setup and usage, ",
          { code: "CONTRIBUTING.md" },
          " for the project's workflow, and ",
          { code: "LICENSE" },
          " to understand how the code can be used and shared.",
        ],
        tip: "Also look for a Code of Conduct, issue templates, and a local development guide — following them from the start makes reviews smoother.",
      },
      {
        id: "fork",
        title: "Fork the repository",
        description: [
          "Click ",
          { text: "Fork on GitHub", href: `${repoUrl}/fork` },
          " to create your own copy of ",
          { code: `${owner}/${repo}` },
          ". Keep the same repository name so the commands below work.",
        ],
        tip: ["In the next steps, replace ", { code: "YOUR_USERNAME" }, " with your GitHub username."],
      },
      {
        id: "clone",
        title: "Clone your fork",
        description: "Clone your fork (not the original project) to your computer, then move into the new folder.",
        commands: [`git clone https://github.com/YOUR_USERNAME/${repo}.git`, `cd ${repo}`],
        tip: ["Not sure what to use for ", { code: "YOUR_USERNAME" }, "? Use the GitHub account that now owns your fork."],
      },
      {
        id: "upstream",
        title: "Add the upstream remote",
        description: "Connect your local repository to the original project so you can pull in future updates.",
        commands: [`git remote add upstream https://github.com/${owner}/${repo}.git`],
        tip: [
          "Your fork is ",
          { code: "origin" },
          " and the original project is ",
          { code: "upstream" },
          ". Run ",
          { code: "git remote -v" },
          " to check both.",
        ],
      },
      {
        id: "branch",
        title: "Create a feature branch",
        description: [
          "Create a dedicated branch for your contribution on ",
          { code: branch },
          ". This keeps your work separate from the project's main branch.",
        ],
        commands: [`git checkout -b ${branch}`],
        tip: "One branch per contribution keeps your pull request focused and easy to review.",
      },
      {
        id: "test",
        title: "Run tests before committing",
        description: "Make your changes, run the project's tests, and fix any failures. Once the tests pass, stage your work and commit it.",
        commands: ["npm test", "git add .", 'git commit -m "feat: describe your change"'],
        tip: [
          "Swap ",
          { code: "npm test" },
          " for your project's test command, edit the commit message to match your change, and check ",
          { code: "git status" },
          " so you only stage the files you intend to commit.",
        ],
      },
      {
        id: "sync",
        title: "Sync with upstream",
        description: "Fetch the newest changes from the original project and replay your commits on top of them before you push.",
        commands: ["git fetch upstream", "git rebase upstream/main"],
        tip: [
          "This assumes the project's default branch is ",
          { code: "main" },
          ". If it uses ",
          { code: "master" },
          " or another branch, swap it in. If a conflict appears, resolve it, then run ",
          { code: "git rebase --continue" },
          ".",
        ],
      },
      {
        id: "push",
        title: "Push your branch",
        description: "Push your feature branch to your fork (origin). Your commits are now on GitHub and ready for a pull request.",
        commands: [`git push -u origin ${branch}`],
        tip: [
          "The ",
          { code: "-u" },
          " flag links your local branch to ",
          { code: `origin/${branch}` },
          ", so future pushes only need ",
          { code: "git push" },
          ".",
        ],
      },
      {
        id: "pr",
        title: "Open a Pull Request",
        description: [
          "Open the ",
          { text: "compare page on GitHub", href: `${repoUrl}/compare` },
          ", choose ",
          { code: "compare across forks" },
          ", and select your fork's ",
          { code: branch },
          " branch. Add a clear title and description, then submit your pull request.",
        ],
        tip: [
          "Link related issues in the description (for example ",
          { code: "Closes #12" },
          ") and explain what changed and why. Then keep an eye on reviewer feedback.",
        ],
      },
    ];
  }

  function fallbackCopy(text) {
    const area = makeElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.cssText = "position:fixed;top:0;left:-9999px;opacity:0";
    document.body.append(area);
    area.select();
    area.setSelectionRange(0, area.value.length);
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    area.remove();
    return ok;
  }

  async function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fall through to the legacy copy path.
      }
    }
    return fallbackCopy(text);
  }

  function createCommandRow(command) {
    const row = makeElement("div", "command-row");
    const code = makeElement("code", "", command);
    const button = makeElement("button", "copy-button", "Copy");
    button.type = "button";
    button.setAttribute("aria-label", `Copy command: ${command}`);
    row.append(code, button);
    return row;
  }

  function flashCopyButton(button, ok) {
    const code = button.closest(".command-row")?.querySelector("code")?.textContent || "";
    clearTimeout(copyTimers.get(button));
    button.classList.toggle("copied", ok);
    button.textContent = ok ? "Copied!" : "Copy failed";
    button.setAttribute("aria-label", ok ? "Copied to clipboard" : "Copy failed. Select the command and copy it manually.");
    copyTimers.set(button, window.setTimeout(() => {
      button.textContent = "Copy";
      button.classList.remove("copied");
      button.setAttribute("aria-label", `Copy command: ${code}`);
    }, ok ? 1600 : 2200));
  }

  function updateProgress() {
    const total = STEP_IDS.length;
    const count = state ? STEP_IDS.filter((id) => state.completed.includes(id)).length : 0;
    const label = `${count} of ${total} steps complete`;
    progressText.textContent = label;
    progressFill.style.width = `${total ? Math.round((count / total) * 100) : 0}%`;
    progressBar.setAttribute("aria-valuenow", String(count));
    progressBar.setAttribute("aria-valuemax", String(total));
    progressBar.setAttribute("aria-valuetext", label);
  }

  function renderChecklist() {
    if (!state) {
      checklist.replaceChildren();
      if (emptyState) emptyState.hidden = false;
      if (repoSummary) repoSummary.textContent = "Paste a repository URL above to get started.";
      updateProgress();
      return;
    }

    const completed = new Set(state.completed);
    const list = makeElement("ol", "step-list");

    buildSteps(state).forEach((step, index) => {
      const done = completed.has(step.id);
      const card = makeElement("li", `step-card${done ? " is-complete" : ""}`);
      card.dataset.step = step.id;

      const head = makeElement("div", "step-head");
      const label = makeElement("label", "step-check");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.dataset.step = step.id;
      checkbox.checked = done;

      const number = makeElement("span", "step-number", String(index + 1).padStart(2, "0"));
      number.setAttribute("aria-hidden", "true");
      const title = makeElement("span", "step-title", step.title);

      label.append(checkbox, number, title);
      head.append(label);

      const body = makeElement("div", "step-body");
      const description = makeElement("p", "step-description");
      appendParts(description, step.description);
      body.append(description);
      (step.commands || []).forEach((command) => body.append(createCommandRow(command)));
      if (step.tip) {
        const tip = makeElement("p", "step-tip");
        appendParts(tip, step.tip);
        body.append(tip);
      }

      card.append(head, body);
      list.append(card);
    });

    checklist.replaceChildren(list);
    if (emptyState) emptyState.hidden = true;
    if (repoSummary) {
      const repoName = makeElement("strong", "", `${state.owner}/${state.repo}`);
      const branchName = makeElement("code", "", state.branch);
      repoSummary.replaceChildren("Checklist for ", repoName, " on branch ", branchName);
    }
    updateProgress();
  }

  function setUrlError(message) {
    if (!repoUrlError) return;
    repoUrlError.textContent = message || "";
    repoUrlError.hidden = !message;
    if (message) repoUrlInput.setAttribute("aria-invalid", "true");
    else repoUrlInput.removeAttribute("aria-invalid");
  }

  function setBranchError(message) {
    if (!branchHint) return;
    branchHint.textContent = message || DEFAULT_BRANCH_HINT;
    branchHint.classList.toggle("field-error", Boolean(message));
    if (message) branchInput.setAttribute("aria-invalid", "true");
    else branchInput.removeAttribute("aria-invalid");
  }

  function handleSubmit(event) {
    event.preventDefault();
    setUrlError("");
    setBranchError("");

    const parsed = parseRepoUrl(repoUrlInput.value);
    if (!parsed) {
      setUrlError("Enter a valid GitHub repository URL, like https://github.com/owner/repo");
      repoUrlInput.focus();
      return;
    }

    const branch = branchInput.value.trim() || DEFAULT_BRANCH;
    if (!isValidBranch(branch)) {
      setBranchError("Enter a valid branch name, like feat/my-change (letters, numbers, -, _, . or /; no spaces).");
      branchInput.focus();
      return;
    }

    const previous = state;
    const sameRepo = previous
      && previous.owner.toLowerCase() === parsed.owner.toLowerCase()
      && previous.repo.toLowerCase() === parsed.repo.toLowerCase();

    state = { owner: parsed.owner, repo: parsed.repo, branch, completed: sameRepo ? previous.completed : [] };
    repoUrlInput.value = parsed.url;
    branchInput.value = branch;
    saveState();
    renderChecklist();

    if (checklistHeading && typeof checklistHeading.scrollIntoView === "function") {
      const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      checklistHeading.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    }
  }

  function handleChecklistChange(event) {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.type !== "checkbox" || !state) return;
    const stepId = target.dataset.step;
    if (!STEP_IDS.includes(stepId)) return;
    const selected = new Set(state.completed);
    if (target.checked) selected.add(stepId);
    else selected.delete(stepId);
    state.completed = STEP_IDS.filter((id) => selected.has(id));
    target.closest(".step-card")?.classList.toggle("is-complete", target.checked);
    saveState();
    updateProgress();
  }

  async function handleChecklistClick(event) {
    const button = event.target instanceof Element ? event.target.closest(".copy-button") : null;
    if (!button) return;
    const code = button.closest(".command-row")?.querySelector("code")?.textContent;
    if (!code) return;
    flashCopyButton(button, await copyText(code));
  }

  function handleReset() {
    if (!state) return;
    state.completed = [];
    checklist.querySelectorAll('input[type="checkbox"]').forEach((box) => {
      box.checked = false;
    });
    checklist.querySelectorAll(".step-card").forEach((card) => card.classList.remove("is-complete"));
    saveState();
    updateProgress();
  }

  function init() {
    branchInput.placeholder = DEFAULT_BRANCH;
    setBranchError("");
    if (checklistHeading) checklistHeading.style.scrollMarginTop = "16px";

    repoForm.addEventListener("submit", handleSubmit);
    repoUrlInput.addEventListener("input", () => {
      if (repoUrlInput.hasAttribute("aria-invalid")) setUrlError("");
    });
    branchInput.addEventListener("input", () => {
      if (branchInput.hasAttribute("aria-invalid")) setBranchError("");
    });
    checklist.addEventListener("change", handleChecklistChange);
    checklist.addEventListener("click", handleChecklistClick);
    resetButton.addEventListener("click", handleReset);

    state = loadState();
    if (state) {
      repoUrlInput.value = `https://github.com/${state.owner}/${state.repo}`;
      branchInput.value = state.branch;
    }
    renderChecklist();
  }

  init();
})();
