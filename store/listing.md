# Google Play listing

Paste these into Play Console. Check each answer yourself first: you are the one declaring it.

## Main store listing
**App name** (30 characters at most)

    Sapiora: AI Assistant

**Short description** (80 at most)

    Ask anything in your own language by typing, voice, photo or PDF.

**Full description** (4,000 at most)

    Sapiora is an AI assistant that answers in the language you use, including Tamil and Tanglish.

    WHAT YOU CAN DO
    - Study and prepare for work: practise interviews one question at a time, improve a resume, or have a topic explained step by step.
    - Run a small business: write customer replies, offers and review responses, and work out prices and profit.
    - Understand documents: add a PDF, text file or photo and ask about it.
    - Find current facts: turn on Search to use the web and see the sources.
    - Solve harder problems: turn on Think for more careful answers.
    - Build a small web page: describe it, get the code and run it.

    CHOOSE YOUR VERSION
    Fast for everyday questions, Balanced for writing and study, Best for hard problems. Each has a daily limit during the beta.

    YOUR CHATS
    Chats are kept on your device. No sign-up is needed.

    GOOD TO KNOW
    Answers are written by Claude, an AI made by Anthropic. Sapiora is a separate, independent app. AI answers can be wrong, so check anything important, especially about health, law or money. You can report any answer inside the app.

**Images**, in this folder: `icon-512.png` (icon), `feature-graphic.png`, and `phone-1.png` to `phone-4.png` (phone screenshots). After launch, consider adding a screenshot of a real answer.

**Category**: Productivity. **Privacy policy**: `https://YOUR-SITE/privacy`

## App content answers
| Section | Suggested answer |
|---|---|
| Ads | No ads |
| App access | All features work without special access |
| Target age | 18 and over |
| AI-generated content | Yes, a chatbot. Users report answers with the Report button under each one |
| Content rating | Answer honestly; it is a reference or utility app where AI writes replies to users |
| Government, financial, health features | None as a main feature |

## Data safety draft
Data is encrypted in transit. There are no accounts. People can ask for feedback to be deleted by email.

| Data | Collected | Why | Notes |
|---|---|---|---|
| Messages and other typed content | Yes, required | App functionality | Sent to Anthropic to write the answer; not stored by our server |
| Photos | Yes, optional | App functionality | Same |
| Files and documents | Yes, optional | App functionality | Text only for PDFs; same |
| Feedback and reports | Yes, optional | App functionality, analytics | Stored by our server |
| User IDs | Yes, optional | Fraud prevention, security | Only if someone signs in with Google: a coded ID, no name or email |
| Device or other IDs | Yes, required | Fraud prevention, security | A random cookie ID, for daily limits |

Voice typing is handled by the phone or browser; our server never gets the audio. If you add ads, accounts or analytics later, update this and the privacy policy.

## Chrome Web Store
**Name**: Sapiora: Ask AI about any text

**Summary** (132 at most)

    Ask Sapiora about any text, email or page: explain it, summarise it, fix it, translate it or write a reply.

**Description**

    Ask Sapiora about any text you select in Chrome, including emails, or about the whole page.

    Right-click and choose Sapiora:
    - Explain this simply
    - Summarise this
    - Write a reply to this
    - Fix my writing
    - Make it professional
    - Translate this
    - Quiz me on this
    - Ask something else

    Choose the answer language: English, Tamil, Tanglish, Hindi, Telugu, Malayalam or Kannada. You see the text first and can change it. Press the button to copy it and open Sapiora, then paste and press Send.

    Quick ways in: the toolbar button, Alt+Shift+S, or type "sapiora" and a question in the address bar.

    PRIVATE BY DESIGN
    The extension has no standing access to your websites, tabs or history. It reads the text you select, or the page you are on, only at the moment you ask.

    GOOD TO KNOW
    Sapiora was founded by Narendran, its CEO. You need a Claude account. Answers are written by Claude, an AI made by Anthropic, and can be wrong. Sapiora is an independent app and isn't made by Anthropic or Google.

**Category**: Productivity > Tools. **Language**: English

**Images**, in `store/chrome/`: `screenshot-1.png`, `screenshot-2.png` and `promo-440x280.png` (small promo tile). The store icon is `extension/icon-128.png`.

**Privacy policy**: https://github.com/gopinathkaruppaiya23-pixel/sapiora/blob/main/extension/PRIVACY.md

**Remote code**: No, I am not using remote code.

**Single purpose**: send text the person chooses to Sapiora when they ask.

**Why it needs contextMenus**: to add the Sapiora choices to the right-click menu.

**Why it needs activeTab**: to read the page the person is on, only after they choose a page action, press the toolbar button or use the shortcut.

**Why it needs scripting**: to get the selected text or main text from that page at that moment. No code is loaded from the internet.

**Data use**: website content: only the text the person selects or the page they ask about, and only when they ask. Not sold, and not used for anything else.

## Before you apply
- Move the website to a plan that doesn't sleep and has a permanent disk. Reviewers may leave if it takes a minute to open, and reports must not be lost.
- Use a contact email that you check.
- New personal developer accounts generally need a closed test with at least 12 people who stay opted in for 14 days in a row before the app can go public. Play Console shows what applies to you.
