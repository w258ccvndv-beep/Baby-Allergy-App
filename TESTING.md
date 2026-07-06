# Testing changes before they go live 🧪

The live app your family uses is deployed automatically from the **`main`**
branch to GitHub Pages. This guide is the safe way to try changes **first**, on
your own computer, before they reach anyone else.

## The short version

```bash
# 1. Start the local test app
node tools/dev-server.js
#    → open http://localhost:8099 in your browser

# 2. When it looks good, run the checks
sh tools/check.sh

# 3. If checks pass, push — pushing to main deploys the live site
git push
```

---

## 1. Run the app locally

```bash
node tools/dev-server.js
```

Then open **http://localhost:8099**. Edit any file (`app.js`, `styles.css`,
`index.html`, …), save, and **reload the page** — you'll see your change
immediately. (The local server sends "no-cache" headers and the app skips its
offline service worker on `localhost`, so you never get stuck looking at a stale
copy.)

Want a different port? `node tools/dev-server.js 3000`

### Your test data is safe

The app stores its data in the browser, keyed by website address. `localhost` is
a **different address** from your live `github.io` site, so **anything you log
while testing here is completely separate** — you can add fake foods, log test
tastes, and clear data without ever touching your family's real records.

### Try it on your phone (optional)

The server also prints an `http://192.168.x.x:8099`-style address. Open that on a
phone connected to the **same Wi-Fi** to test on a real device. (Note: the
installable/offline "Add to Home Screen" behavior only works on the real HTTPS
site, not over plain Wi-Fi — but everything else works for testing.)

## 2. Check before you push

```bash
sh tools/check.sh
```

This runs the same checks CI runs (JavaScript syntax + manifest validity). If it
prints **"All checks passed ✅"** you're clear. If it fails, fix the reported
file and run it again.

## 3. Promote to production

When you're happy and the checks pass, get your change onto `main`:

- **Directly:** `git push` to `main`, **or**
- **Safer:** push a branch, open a Pull Request, and merge it — CI runs on the
  PR automatically.

Pushing/merging to `main` triggers `.github/workflows/pages.yml`, which deploys
the live site at `https://<your-username>.github.io/Baby-Allergy-App/`. Give it a
few minutes, then reload the live app.

---

### A quick pre-push checklist

- [ ] Ran it locally with `node tools/dev-server.js` and clicked through the
      screens you changed (Home, Foods, Plan, Timeline, Learn, Settings).
- [ ] Logged a test taste and confirmed it shows up where you expect.
- [ ] `sh tools/check.sh` passes.
- [ ] The change is something you'd be comfortable with your family seeing.
