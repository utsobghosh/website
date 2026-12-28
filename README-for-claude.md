# Notes website: file index

Plain JS site on GitHub. Backend: Google Apps Script (code.gs, Code-chat.gs) + Google Sheets + Drive.

| File | What it does | Works with |
|---|---|---|
| index.html | Page shell, loader list of scripts (new JS files must be added here) | all |
| style.css (33 KB) | Site-wide styles: theme colors as CSS variables (--accent...), .big and .bigpick buttons, layout; other scripts carry their own CSS | all |
| app.js (127 KB) | Bear mascot (position/walk in runGuide, wx/wy = its resting spot; window.__bearK, __bearWander, __bearStay), cover page maker, phone/desktop view switch (#vmT), one-row layout of the top floating buttons (CSS in app.js; includes ask-bear.js #kProf), landscape mode (html.land: side tabs, view switch upright on the right edge; no automatic full screen), print orders, file previews, themes | kawaii-extras.js, code.gs |
| appnav.js (67 KB) | Phone bottom bar, tools menu/drawer, Home pin buttons (sizes: pill, M, W, full-width F; hbRender, their CSS is inside this file; also Home text/table blocks = items with t:"text" (hbText, edited with window.__docs from library.js; code.gs cleanHome_ allows them up to 8000 chars); "📂 Add from Notes" = folder picker window.__pickMany in library.js that makes many buttons at once; all saved as url, a folder button is "#lbf=<id>" handled in runHome), tool folders, saved view, back button | notes.js, style.css |
| auth.js | Google sign-in, email code, password, ID gate | code.gs |
| ask-bear.js (200 KB) | Profile (ID + picture), Ask AI chat with Gemini, saved chats and quiz answers; window docks right on screens 600px or wider (SIDEW), bottom on narrower phones, side bar = .ak-rz; opened from the chat (FC) it sits exactly in the chat's place with a back button (akBk); its CSS is inside the file | kawaii-extras.js (window.__gem), chat.js (window.__groupChat), index.html (SCRIPT_URL, STUDENTS), code.gs, ai-context.js |
| ai-context.js (22 KB) | Notes mode for the AI: builds the file list the AI sees (catalog/build), reads files (get), parses NEED_FILES / SEND (parseRefs, parseSend), relevant() = which messages skip notes mode (greetings, thanks), admin editor for the AI context notes (edit, browse) | ask-bear.js, ask-prompt.txt |
| ask-prompt.txt (12 KB) | The AI's prompt in sections ([[BASE]] always, [[NOTES...]] only in notes mode, [[NOTES_LOG]] = what was already read and why); loaded once by ask-bear.js | ask-bear.js |
| chat.js (223 KB) | Chats panel: window (float / dock / full screen, same side bar as Ask AI, glide animation), first row "Ask AI" (and an Ask AI bubble in the bubble stack, gcAiHead) opens the Ask AI window in the chat's exact place (window.__askFull({fromChat})), group chat + DMs (cur = "g" or a student ID), reactions, reply/forward, voice, file send, emoji picker | Code-chat.gs, emoji-data.js, ask-bear.js |
| emoji-data.js (347 KB) | Emoji list, data only | chat.js |
| notes.js (194 KB) | Notes viewer, PDF viewer, subjects, pins, stars, admin | notes-admin.js, notes-list.js, notes-info.js |
| notes-admin.js | Admin dialogs for notes | notes.js |
| notes-list.js, notes-info.js | Data/config, no functions | notes.js |
| pdf-edit.js | PDF page editor | |
| photo-edit.js | Photo editor | photos-pdf.js |
| photos-pdf.js | Photos to PDF | |
| docx-pdf.js | Word to PDF/JPG | |
| drive-notes.js | Loads Drive notes with cache and banner | notes.js |
| front-items.js | Editable Tools file list; upload of any file type (15 MB); items get share pages s/t-<id>.html | code.gs |
| kawaii-extras.js (50 KB) | Theme packs, bear mood and Gemini messages, "Done!" cards, special bear moves (camera, detective, painter, hide and seek, walking feet) and keepBear (puts the bear back on screen); the bear's base position/wander code is in app.js | app.js (window.__bearK), index.html |
| library.js (97 KB) | Library tab, Drive folder browser, admin file management; folder tabs edited on a Docs-style page with a toolbar (txEdit, edHtml; edRead saves the page as text, txHtml shows it; a table is saved as \| a \| b \| lines; a text's id starts t = own tab, u = above files, d = below files), the Manage menu | code.gs |
| share-pages.gs | Apps Script: writes s/<id>.html + s/list.json to GitHub (name-only link preview); admin "Update links" button in library.js runs it; unlisted items share the normal link | code.gs (doPost sharepages), app.js (__sharePage), appnav.js |
| mine.js | My shortcuts (starred notes) | notes.js |
| seat-plan.js | Section-wise seat plan generator | |
| viewer-mode.js | Small viewer-mode helper | |
| visits.js | Visitor counter, live users, devices, alerts | code.gs |
| code.gs (131 KB) | Apps Script backend: uploads, AI, sheets, names, visits, notifications, auth, stars, seat plan, file manager, library | |
| Code-chat.gs | Apps Script chat backend: group, DMs, reactions, AI quota | chat.js |

Drive notes tree: "Class Records", "ct-mid-final" (semester folders), semester folders like 2.1 and 1.2, "bin" for expired files.

## For any AI reading this
This is a short index of the site. Use your own judgment to keep it accurate: when you learn something real about a file or feature, update the index, adding, fixing, or removing rows as needed, and keep it short. Only give back the updated README when you actually changed it. No secrets.

## Other features (from an earlier AI's notes; check the code before relying on details)
- appnav.js: button design sheet (Design tab: presets, tile pickers, theme colours + darker/brighter slider); picture borders on an SVG overlay that bends round corners; multi-select with group move, bulk design edit, copy design, "Deleted buttons" restore; folder Icon & colour (with effects) applies to all selected folders.
- library.js: text frames (🖼), text colour, highlight, table title row, header on/off, table border colour. Home text/table blocks are full width.
- Links: ?p= tab, ?nf= folder or file, ?tool= tool (app.js, appnav.js, library.js, notes.js).
- Viewer: ⋮ menu. code.gs passes button fields c, st, sh, lk, pv, wd; text blocks up to 8000 characters.
- style.css: no phone side padding.

## Current behaviour (newest)
- Pinch-to-zoom-out and the % ruler were REMOVED; the phone/desktop switch (app.js) replaced them.
- Android inside Messenger: small bright box (#iab) with "Open in Chrome", page stays visible; also tries Chrome once by itself (Messenger shows its own "leave app?" prompt), not for ?nf= links. Full screen is hidden in in-app browsers.
- Share buttons use a three-dot share icon. Viewer shows Save + Share buttons when they fit, otherwise ⋮. Tool screens have "Share this page".