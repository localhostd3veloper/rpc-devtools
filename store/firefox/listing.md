# Firefox Add-ons listing

The listing is created and updated by `.github/workflows/firefox-add-ons.yml`, which runs only from the Actions tab. It checks out the tag you give it, builds the Firefox zip and sources zip, and submits both to addons.mozilla.org on the listed channel. Firefox is hidden from the site, docs, README and GitHub releases until the listing is live; add it back there once it is. The name, summary, description, category, links, license and reviewer notes come from `amo-metadata.json`, so edit them there, not on AMO.

## One-time setup

1. Sign in at https://addons.mozilla.org/developers/ and accept the developer agreement.
2. Create API credentials at https://addons.mozilla.org/developers/addon/api/key/.
3. In the GitHub repository, create an environment named `firefox-add-ons` with two secrets: `AMO_JWT_ISSUER` (the JWT issuer) and `AMO_JWT_SECRET` (the JWT secret).
4. Run the workflow from the Actions tab with the release tag.

The add-on ID is fixed by `browser_specific_settings.gecko.id` in `wxt.config.ts`. Changing it creates a new add-on.

## After the first submission

The API doesn't set these, so set them once in the AMO developer hub:

- Icon, under Edit Product Page > Images: `public/icon/128.png`. AMO does not take it from the manifest.
- Screenshots, in this order: `store/chrome/1-trpc-batch.png`, `2-connect-inferred.png`, `3-connect-schema.png`, `4-grpc-web-error.png`, `5-trpc-error-light.png` (1280×800, which AMO accepts as is).
- Privacy policy, under Manage Authors & License: AMO wants the text, not a URL, so paste the body of `site/content/docs/privacy.mdx` and link https://rpc-devtools.pages.dev/docs/privacy.
- Support email, if you want one shown.

All of the above was set for 1.0.0 on 15 Dec 2026. Review of a listed version can take from minutes to several days. The workflow doesn't wait for it; AMO emails the result.
