# BigQuery Release Notes Tracker

A sleek, premium web application built using **Python Flask**, **Vanilla HTML**, **CSS**, and **JavaScript** to fetch, parse, filter, and share Google BigQuery release notes.

## Features

- **Granular Updates Parsing**: Google publishes release notes grouped by date. This application automatically parses and splits those grouped updates into individual cards (Features, Announcements, Issues, Deprecations, etc.) for a clean user experience.
- **Modern Timeline UI**: A beautifully crafted vertical timeline with responsive cards, smooth transition states, custom glow effects, and micro-animations.
- **Pulsating Skeleton Loader**: Provides visual feedback while content is being fetched.
- **Multi-Factor Filtering & Search**: Instant, case-insensitive keyword search and category filtering pills.
- **Interactive X (Twitter) Composer Modal**: 
  - Allows drafting a tweet about any specific update with a single click.
  - Features 3 predefined style formats: 📢 *Announcement*, 💻 *Technical*, ⚡ *Concise*.
  - Automatically truncates content intelligently so it fits within the X limit.
  - Accounts for X link length standards (counting URLs as 23 characters).
  - Integrates direct sharing via X Web Intents.
- **Refresh Mechanism**: Includes an inline refresh button with a spinning animation that forces a feed reload, along with a 5-minute server-side memory caching policy to prevent hitting Google Cloud servers excessively.
- **SEO & Accessibility**: Complete with meta description, proper header hierarchies, and clean accessibility layouts.

## Project Structure

```
bq-releases-notes/
├── app.py                # Flask application, caching & parsing logic
├── requirements.txt      # Python dependencies
├── README.md             # Project documentation
├── templates/
│   └── index.html        # Front-end structure & Twitter Composer Modal
└── static/
    ├── css/
    │   └── style.css     # Premium dark-slate CSS theme & animations
    └── js/
        └── main.js       # Dynamic timeline rendering, filters, and sharing scripts
```

## Setup and Running Instructions

1. **Navigate to the project directory**:
   ```bash
   cd bq-releases-notes
   ```

2. **Activate the virtual environment**:
   - On macOS/Linux:
     ```bash
     source venv/bin/activate
     ```

3. **Start the Flask server**:
   ```bash
   python3 app.py
   ```
   *The server will start running locally at [http://127.0.0.1:5000](http://127.0.0.1:5000).*

4. **Open in browser**:
   Click on the link or open your browser and navigate to `http://127.0.0.1:5000` to start tracking and sharing releases!
