# Notes website: file index

Plain JS site on GitHub. Backend: Google Apps Script (code.gs, Code-chat.gs) + Google Sheets + Drive.

| File | What it does | Works with |
|---|---|---|
| index.html | Page shell, loader list of scripts (new JS files must be added here) | all |
| style.css (33 KB) | Site-wide styles: theme colors as CSS variables (--accent...), .big and .bigpick buttons, layout; other scripts carry their own CSS | all |
| app.js (127 KB) | Bear mascot (position/walk in runGuide, wx/wy = its resting spot; window.__bearK, __bearWander, __bearStay), cover page maker, print orders, file previews, themes | kawaii-extras.js, code.gs |
| appnav.js (67 KB) | Phone bottom bar, tools menu/drawer, Home pin buttons (sizes: pill, M, W, full-width F; hbRender, their CSS is inside this file), tool folders, saved view, back button | notes.js, style.css |
| auth.js | Google sign-in, email code, password, ID gate | code.gs |
| ask-bear.js (197 KB) | Profile (ID + picture), Ask AI chat with Gemini, saved chats and quiz answers; window docks right on screens 600px or wider (SIDEW), bottom on narrower phones, resized by the accent-colored edge handles (.ak-rz); its CSS is inside the file | kawaii-extras.js (window.__gem), index.html (SCRIPT_URL, STUDENTS), code.gs, ai-context.js |
| ai-context.js | Picks files from the Drive AiContext folder for the AI | ask-bear.js |
| chat.js (212 KB) | Group chat + DMs, reactions, reply/forward, voice messages | Code-chat.gs, emoji-data.js |
| emoji-data.js (347 KB) | Emoji list, data only | chat.js |
| notes.js (194 KB) | Notes viewer, PDF viewer, subjects, pins, stars, admin | notes-admin.js, notes-list.js, notes-info.js |
| notes-admin.js | Admin dialogs for notes | notes.js |
| notes-list.js, notes-info.js | Data/config, no functions | notes.js |
| pdf-edit.js | PDF page editor | |
| photo-edit.js | Photo editor | photos-pdf.js |
| photos-pdf.js | Photos to PDF | |
| docx-pdf.js | Word to PDF/JPG | |
| drive-notes.js | Loads Drive notes with cache and banner | notes.js |
| front-items.js | Editable front-screen file list, cover upload | code.gs |
| kawaii-extras.js (50 KB) | Theme packs, bear mood and Gemini messages, "Done!" cards, special bear moves (camera, detective, painter, hide and seek, walking feet) and keepBear (puts the bear back on screen); the bear's base position/wander code is in app.js | app.js (window.__bearK), index.html |
| library.js (83 KB) | Library tab, Drive folder browser, admin file management | code.gs |
| mine.js | My shortcuts (starred notes) | notes.js |
| seat-plan.js | Section-wise seat plan generator | |
| viewer-mode.js | Small viewer-mode helper | |
| visits.js | Visitor counter, live users, devices, alerts | code.gs |
| code.gs (131 KB) | Apps Script backend: uploads, AI, sheets, names, visits, notifications, auth, stars, seat plan, file manager, library | |
| Code-chat.gs | Apps Script chat backend: group, DMs, reactions, AI quota | chat.js |

Drive notes tree: "Class Records", "ct-mid-final" (semester folders), semester folders like 2.1 and 1.2, "bin" for expired files.

## For any AI reading this
This is a short index of the site. Use your own judgment to keep it accurate: when you learn something real about a file or feature, update the index, adding, fixing, or removing rows as needed, and keep it short. Only give back the updated README when you actually changed it. No secrets.