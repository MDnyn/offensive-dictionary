# Offensive Dictionary

Every word from class, in plain English, with what it looks like in Burp.
One site for the whole series - it is not part of any lab, so it stays up
when a class's lab boxes are gone.

| | Address |
|---|---|
| Everything | http://localhost:8400 |
| One term (slides link here) | http://localhost:8400/#idor |
| One term, compact (a lab's `DICT` panel frames this) | http://localhost:8400/?embed#idor |

## Run it

```
docker compose up -d --build
```

Stop with `docker compose down`.

## Adding next class's words

One file per class in `terms/`. Copy the shape of `terms/series-1.yaml`:

```yaml
class: Series 2
order: 2
terms:
  - id: xss                 # the link: /#xss - never rename once shipped
    term: Cross-site scripting
    aka: XSS
    group: Bugs
    means: >
      ...one or two plain sentences, [[links]] to other terms...
    burp: GET /search?q=<script>alert(1)</script>
    why: one line - why an attacker cares
    seen: [D2]              # F/D steps only, never Solo
```

A term from an earlier class that comes up again doesn't get a second entry.
Add only its id and the new steps, and they show up next to the old ones:

```yaml
  - id: idor
    seen: [D5]
```

Then `docker compose up -d --build`. The build checks every entry and
**refuses to ship** a duplicate id, a `[[link]]` to a term that doesn't exist,
an unknown group, or a Solo step in `seen` (that would hand out the route).
It warns when an entry runs past 60 words.

The groups are fixed in `build.py`: The web, Status codes, Staying logged in,
Burp Suite, Techniques, Bugs, The job. Add one there if a class needs it.

## Linking to it

- **Slides:** `/#term` - the page scrolls to it and highlights it. Every card
  has a *copy link* button.
- **Labs:** `/?embed#term` in the side panel - just that term, no masthead.
  Links inside it move to the next term; *all terms* goes back to search.
- **Other sites:** `/terms.json` is served with CORS open, for a lab that
  would rather fetch the words than frame the page.

## Putting it on the droplet

Same as Week 1: Caddy in front, the container on loopback only.

1. In `docker-compose.yml`, change `"8400:80"` to `"127.0.0.1:8400:80"`.
2. Add a block to the Caddyfile already on the box:

   ```
   dict.your-domain {
       reverse_proxy 127.0.0.1:8400
   }
   ```

3. `systemctl reload caddy && docker compose up -d --build`

Then point every link at `https://dict.your-domain/` - including `DICT_URL`
in `Series 1/s0-checkin/docker-compose.yml`. Do this before printing a QR
code: the code is only as permanent as the hostname in it.
