# The live backend

These need the owner's accounts. Never commit the client secret or a deploy key: this repository is public.

1. Run `npx convex login`, then `npx convex project create carat-cove` and `npx convex deployment create <team>:carat-cove:production --type prod --default --select`. Don't deploy yet: that fails until step 3 is done. Note its `.convex.cloud` address and its `.convex.site` address.
2. In Google Cloud Console, under Google Auth Platform, create an OAuth client of type Web application. Add this redirect address, using the `.convex.site` one: `https://<deployment>.convex.site/oauth/google/callback`. Publish the consent screen, or add each player as a test user.
3. Set the backend's three values. The last one asks for the secret, so it stays out of your shell history:

```bash
npx convex env set --prod SITE_URL https://kimchankwon.github.io/carat-cove/
npx convex env set --prod AUTH_GOOGLE_CLIENT_ID <client id>
npx convex env set --prod AUTH_GOOGLE_CLIENT_SECRET
```

4. Run `npx convex deploy`.
5. In the GitHub repository, under Settings, Secrets and variables, Actions, Variables, add `VITE_CONVEX_URL` with the `.convex.cloud` address. The next push to `main` publishes the website with cloud saves and visits on.

Run `npx convex deploy` again after changing anything in `convex/`, before publishing a game that needs it.

What the server keeps: a nickname, one island per person, gifts not yet collected, the day's help count, and each open island until it closes. Login keeps Google's id for the account. Delete cloud save in Settings removes the island, nickname and waiting gifts. The help count stays, so deleting can't reset the daily limit.
