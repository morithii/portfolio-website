# Cloud Club portfolio template

Make a portfolio website in the same design as [morithi.cloudclub.io](https://morithi.cloudclub.io), without writing any code.

## Make your site

Open the editor, fill in the boxes on the left, and watch your site change on the right. You can also select something on the site to edit it.

- **Everything is editable:** photo, highlights, LinkedIn, GitHub, CV, projects, experience, skills, certificates, hobbies and your contact message.
- **Speak instead of typing.** On any page, select "Speak instead of typing" and answer one question at a time. It works best in Chrome, Edge or Safari. Your browser may send your voice to its maker to turn it into words, and Cloud Club never receives it. Pictures, links and files are still added by hand.
- **Choose your colours:** blue, ocean, forest, sunset, berry or slate. Each works in light and dark.
- **Leave out what you don't need.** An empty part doesn't appear on your site.
- **No photo?** Your initials are used.
- **No architecture diagram?** Choose your tools in order, and a simple diagram is drawn.
- **Your work stays in your browser** until you download it. Select **Finish** to see what's missing and save your file.

## Run it on your computer

You need [Node.js](https://nodejs.org). There is nothing else to install.

```bash
node template/build.js --editor my-editor
python3 -m http.server -d my-editor 8001
```

Then open http://127.0.0.1:8001. To turn a downloaded file into a website:

```bash
node template/build.js alex-portfolio.json my-site
python3 -m http.server -d my-site 8002
```

## Not included yet

The AI assistant, project demos and case study belong to Morithi's own site. Sign-up, publishing and payments are later stages.
