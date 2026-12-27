# banners

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

Live images for your GitHub profile README. One repo and one Vercel project
serve several addresses:

| Address | What it is | Code |
|---|---|---|
| [www.banners.sh](https://www.banners.sh) | Home page for everything here | `public/home` |
| [gitreel.banners.sh](https://gitreel.banners.sh) | Animated story cards | `src/gitreel`, `public/gitreel` |
| [shields.banners.sh](https://shields.banners.sh) | Profile view counter badge | `src/shields`, `public/shields` |

The host rules in `vercel.json` decide which page an address shows. Any other
address, such as a preview, shows gitreel. `test/routing.test.ts` checks them.

## shields

A badge that counts views of your GitHub profile. Paste this into your profile
README with your own user name, or build one at
[shields.banners.sh](https://shields.banners.sh):

```md
![Profile views](https://shields.banners.sh/views/YOUR-NAME)
```

| Option | Example | What it does |
|---|---|---|
| `color` | `color=1a3a8f` | Hex code, or `yellow`, `green`, `blue`, `red`, `orange`, `purple`, `pink`, `grey`. |
| `label` | `label=Visitors` | The text on the left, up to 40 characters. |
| `base` | `base=1200` | Added to the count. Handy when moving from another counter. |
| `sample` | `sample=1` | Shows a made-up number and counts nothing. |
| `peek` | `peek=1` | Shows the real number and counts nothing. |

It counts page loads, not people, and stores only a user name and a number.
Anyone can open a badge's link, so treat the number as a bit of fun.

The numbers live in Upstash Redis, at one command per view. Views of a badge
that arrive together share a command, and past 120 views a minute an instance
shows the last number without counting. If the database is missing or fails,
the badge shows a dash. Only production counts; previews never do.

To run your own, connect an Upstash Redis database to your Vercel project
(it sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`). Optional: set
`SHIELDS_USERS` (comma-separated user names) to count only those people.

## gitreel

An animated story card of your GitHub life, for your profile README. Six short
chapters fade from one to the next: when you joined, your most-loved repo, your
languages, when you code, your year, and the kind of coder you are.

<img src="https://gitreel.banners.sh/story/parvez?tz=America/Los_Angeles" alt="parvez's story on GitHub" width="840">

### Add it to your profile

Paste this into your profile README (the `README.md` in the repo named after
you), with your own user name:

```html
<img src="https://gitreel.banners.sh/story/YOUR-NAME" alt="My GitHub story" width="840">
```

Prefer one chapter, still? Add `&chapter=`:

```html
<img src="https://gitreel.banners.sh/story/YOUR-NAME?chapter=crown-jewel" alt="My most-starred repo" width="840">
```

### Chapters

| `chapter` | What it shows |
|---|---|
| `beginning` | Your member number, the day you joined, and how early that was. |
| `crown-jewel` | Your most-starred repo and your top five. |
| `languages` | Your top languages, by amount of code and by number of repos. |
| `clock` | The hour your commits peak, and how many land on weekends. Needs 20+ commits. |
| `this-year` | Contributions this year, your best streak, and every year so far. |
| `summary` | Your coder title and six numbers. |

A chapter without enough data (say, no starred repos yet) is left out of the
story. Asked for on its own, it shows a short note instead.

### Options

Options go after a `?` at the end of the link, joined with `&`, for example
`/story/YOUR-NAME?chapter=clock&tz=Europe/Berlin`. (The older forms
`/api/story/YOUR-NAME` and `/api/story?user=YOUR-NAME` also work.)

| Option | Example | What it does |
|---|---|---|
| `chapter` | `chapter=clock` | Show one chapter, without animation. |
| `chapters` | `chapters=crown-jewel,clock,summary` | Which chapters the story plays, in this order. |
| `poster` | `poster=crown-jewel` | The chapter shown to people who have turned off animations. Default `summary`. |
| `tz` | `tz=Europe/Berlin` | Time zone for the clock. Without it, each commit's own time zone is used. |
| `avatar` | `avatar=1` | Show your profile picture instead of a letter. |

### How it works

- gitreel reads only **public** data from GitHub: your profile, your own public
  repos, your public contribution calendar, and the times of your recent commits
  in your own repos. Private contributions appear only as the totals GitHub
  already shows on your profile, if you've turned that on.
- Your data is read at most about once a day and cached; cards say when they
  were updated.
- Cards are plain SVG images with the fonts built in, so they look the same
  everywhere, including in GitHub's light and dark themes. They contain no
  scripts and load nothing from elsewhere.
- The clock uses each commit's time zone as recorded by git. If you commit from
  several places or from CI, pass `tz=` to read everything in your own time.

There's also `GET /stats/NAME`, the facts behind the cards as JSON.

### Run your own copy

The shared instance uses one GitHub token for everyone. If you want your own,
for heavy use or to include private repositories:

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fparvez%2Fbanners&project-name=gitreel&env=GITHUB_TOKEN&envDescription=A%20GitHub%20token%20for%20reading%20public%20data.%20A%20fine-grained%20token%20with%20public%20repository%20access%20and%20no%20permissions%20is%20enough.&envLink=https%3A%2F%2Fgithub.com%2Fsettings%2Fpersonal-access-tokens%2Fnew)

1. Create a [fine-grained token](https://github.com/settings/personal-access-tokens/new)
   with **Public repositories** access and no permissions.
2. Deploy with the button and paste the token as `GITHUB_TOKEN`.
3. Optional: set `ALLOWED_USERS` (comma-separated user names) so your copy only
   serves those people.

A token with access to your private repos makes your copy count them too. That
is your choice; anyone who can load your copy's images will see the result.

### Development

```sh
npm ci
npm test            # unit and rendering tests
npm run typecheck
npm run dev         # the landing page at http://localhost:3000
```

`npm run dev` serves the pages from this folder (shields is at
http://shields.localhost:3000, the home page at http://www.localhost:3000) and gets the cards from the live
site, so it needs no GitHub token. Set `GITREEL_UPSTREAM` to use another copy.

To look at cards in a browser, render samples and screenshot them (needs Python
Playwright and Chrome):

```sh
npx tsx scripts/render-samples.ts test/gitreel/fixtures/raw-parvez.json shots/sample America/Los_Angeles
python3 scripts/shoot.py shots/sample shots/sample.png
```

The embedded fonts live in `src/gitreel/svg/fonts.generated.ts`, built by
`scripts/build_fonts.py` (see the comment at the top of that file).

### Credits

gitreel is inspired by [GitHub Unwrapped](https://github.com/nikhils4/github-unwrapped)
by Nikhil Singh. Its coder-title scoring rules are used here under the MIT
licence. Fonts: [Bricolage Grotesque](https://github.com/ateliertriay/bricolage)
and [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono), both SIL Open
Font License 1.1. See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

### Security

See [`SECURITY.md`](SECURITY.md) to report a problem privately.

### Licence

[MIT](LICENSE). Third-party parts keep their own licences; see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
