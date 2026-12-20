# JB Wedding website
Static GitHub Pages starter. Upload the contents of this folder to a repository, enable Pages from the main branch root. No build step.

1. Create a Supabase project and run supabase.sql once in its SQL editor. Use a fresh project without other permissive storage policies.
2. Set config.js url and key to the project URL and publishable (or legacy anon) key. Never use a service-role key in the browser.
3. In Supabase, open Authentication > Sign In / Providers and enable Anonymous Sign-Ins. The gallery creates an anonymous guest session when someone uploads, so email and custom SMTP are not required. Before enabling Supabase CAPTCHA protection, add a Cloudflare Turnstile or hCaptcha site key to the frontend flow.
4. Add your own licensed song as assets/song.mp3 and set music in config.js to assets/song.mp3. Add prenup photographs to assets and set the photo paths in config.js. Ceremony is set to December 27, 2026 at 4:00 PM Philippine time. The SQL upload opening date is independent.
5. Test sign-in, upload and viewing with separate guest accounts. For testing before the wedding, temporarily change the date in the insert policy and restore it afterward.

Limits: three immutable photo paths per anonymous browser session, not per physical person. Clearing browser data or using another device creates a new session, so CAPTCHA protection is recommended. Public gallery and storage URLs are not private. There are no guest captions or moderation controls; remove unwanted photos in the Supabase dashboard. The gallery polls once per minute and lists up to 1000 guest folders. Each JPEG is limited to 350,000 bytes; 300 guests uploading three each use at most 315 MB of image storage. Bandwidth is separate. Monitor project quotas. Guest uploads open at midnight on the wedding date, separately from the ceremony countdown.

## Run locally on Windows
Extract the ZIP, open PowerShell inside the jb-wedding folder, then run `python -m http.server 8000`. Open http://localhost:8000 in your browser. Do not open index.html directly because it uses JavaScript modules. The supplied transparent JB monogram is already integrated. Add http://localhost:8000/ to Supabase redirect URLs for local authentication testing.

## Background music
The supplied MP3 is included at `assets/song.mp3`, trimmed to 3:06 so the musical intro is skipped. The untrimmed recording is retained locally as `assets/song-original.mp3`. Tapping the corner disc opens the music player, and the play button starts playback with a four-second fade to 65% volume. Music loops, plays a short record-scratch effect when deliberately paused, and collapses back to the spinning disc when the guest scrolls. On supported mobile browsers, the phone lock screen shows the matching couple artwork, song title, artist, playback progress, and media controls. Ensure you have permission to publish the recording before deploying to a public repository or website.

## Sticker artwork
The scrapbook sticker SVGs are from [Twemoji 14.0.2](https://github.com/twitter/twemoji/tree/v14.0.2/assets/svg). Copyright Twitter, Inc. and other contributors; graphics are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The artwork is displayed on original torn-paper backings created for this site.
