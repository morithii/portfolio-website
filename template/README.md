# Cloud Club portfolio template

Builds a portfolio website from one content file, in the same design as [morithi.cloudclub.io](https://morithi.cloudclub.io). It is the first step towards Cloud Club members making their own.

## Make a site

1. Copy `example/content.json` into a new folder, and change the words.
2. Put your pictures and CV in the same folder.
3. Build it into an empty folder, then look at it:

```bash
python3 template/build.py my-folder/content.json my-site
python3 -m http.server -d my-site 8001
```

If something is missing or too long, the builder lists every mistake in plain words and builds nothing.

## What you need

- **Only the basics are required:** name, role, place, what you focus on, a LinkedIn link and a contact message. A page with nothing in it is left out, and so is its place in the menu.
- **No photo?** Your initials are used.
- **No architecture diagram?** List the tools in order as a `flow`, and a simple diagram is drawn. Add `"visitors": false` for something that runs by itself.
- **Icons** are the file names in `site/icons`, without the ending.
- **Pictures** are WebP, PNG or JPG, up to 2 MB each.

## Not included yet

The AI assistant, the project demos and the case study belong to Morithi's own site. Sign-up, publishing and payments are later stages.
