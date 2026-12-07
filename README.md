# CORA Studio

[Visit the live website](https://corakong-studio.vercel.app/)

Cora’s bilingual portfolio and interactive playground, featuring Kora’s Cloud House, seasonal scenes, a project pool and an AI conversation.

This repository contains a clean snapshot of the published site.

## Run locally

With Node.js and Python 3 installed, run

```sh
CORA_PRODUCTION_URL=https://corakong-studio.vercel.app node scripts/build-release.mjs
python3 -m http.server 8000 --bind 127.0.0.1 --directory _site
```

Open http://127.0.0.1:8000/ for the static experience. The AI conversation requires the server functions in `api/` and a server-side `OPENROUTER_API_KEY`. Keep secrets out of Git and client code.

The website source lives in `prototype-02/dist/`. Third-party notices are included alongside the relevant assets. No additional license is granted for the original artwork or personal materials.
