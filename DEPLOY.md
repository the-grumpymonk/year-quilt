# Giving Year Quilt its family sync

The app itself is online at https://the-grumpymonk.github.io/year-quilt/, but that address can't hold a family quilt. This page is the plan for an address that can. None of it has been done yet.

## What Ric does (about 5 minutes, once)
1. Make a free account at **dash.cloudflare.com/sign-up** and confirm the email they send. Choose the free plan. No card is needed.
2. Tell Claude "put Year Quilt online".
3. A browser page from Cloudflare opens and asks to let "Wrangler" in. Press **Allow**.

That's all. Claude does the rest and sends you the web address. Then, on each phone:
1. Open the address. Choose **Put this on your phone** and follow the steps for that phone.
2. On your phone: **More, Family quilt, Start a family quilt**, then **Invite**.
3. On the other phone: open the invite. **On an iPhone, add the app to the Home Screen first**, then paste the invite inside the app. (iPhones keep the browser and the Home Screen app separate.)

To bring over squares from the computer: **More, Save a copy** on the computer, move that file to your phone, then **More, Save a copy, or bring one back, Choose a file**.

## What it costs
Nothing, on Cloudflare's free plan. Two people use a tiny part of the free daily limits. If a limit were ever reached, Cloudflare pauses sharing until the next day instead of charging. Squares keep saving on the phones and are shared later.

## What Cloudflare can and can't see
It holds scrambled records it can't read: no names, dates, feelings or words. Like any website, it can see that a phone connected, when, and from which internet address. Anyone who finds the web address can open an empty app, but not your quilt. Only the invite opens that.

## What Claude does (after Ric says yes)
Needs Node and npm. Publishing also follows `PUBLISHING.md`. Nothing is pushed to GitHub by these steps.

```bash
cd ~/apps/year-quilt
tests/all.sh                                   # must end in ALL GOOD
node tools/stamp.mjs                           # refresh the offline file list
export WRANGLER_SEND_METRICS=false
npx wrangler@4 login                           # Ric presses Allow
npx wrangler@4 deploy --dry-run                # look before publishing
npx wrangler@4 deploy                          # prints https://year-quilt.<name>.workers.dev
```

- The first deploy may ask to choose a `workers.dev` name. It becomes part of the public address, so ask Ric, and don't use his full name or email.
- Check it: `SYNC_URL=https://year-quilt.<name>.workers.dev node tests/sync.mjs`. This leaves one small test family behind, which uses one of the 10 places.
- Then open the address on both real phones and go through the list below.

`wrangler.jsonc` uses Cloudflare's current `exports` setting for storage classes (it replaced `migrations`; checked against their documentation on Dec 31 2026). `FAMILY_LIMIT` is how many family quilts the address will look after.

## To check on real phones (never tested on one yet)
- Installing on an iPhone and on an Android phone, and the icon.
- Joining by barcode and by pasted link.
- Airplane mode: open it, sew a square, turn it off again, see it arrive.
- Save a copy and bring it back, on each phone.
- How smooth the cloth is, and whether the phone gets warm.

## Updating it later
Change the app, run `node tools/stamp.mjs`, `tests/all.sh`, then deploy again. Phones pick up the new version by themselves: they load it in the background and use it the next time the app is opened.

## Taking it down
`npx wrangler@4 delete` removes the app and everything stored there. **Ask Ric first**, and have both phones save a copy. Squares already on the phones stay on them.
