import datetime
import logging
import re
import requests
import xml.etree.ElementTree as ET
from bs4 import BeautifulSoup
from flask import Flask, jsonify, render_template, request

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache
cache = {
    "data": None,
    "last_fetched": None
}
CACHE_DURATION = datetime.timedelta(minutes=5)

def clean_html_content(html_str):
    """
    Cleans up HTML string, rewriting link URLs to absolute if they are relative,
    and making target="_blank" so they open in a new tab.
    """
    if not html_str:
        return ""
    soup = BeautifulSoup(html_str, "html.parser")
    for a in soup.find_all("a"):
        href = a.get("href", "")
        if href.startswith("/"):
            a["href"] = "https://docs.cloud.google.com" + href
        a["target"] = "_blank"
        a["rel"] = "noopener noreferrer"
    
    # Strip empty paragraphs or divs
    for p in soup.find_all("p"):
        if not p.get_text(strip=True) and not p.find_all():
            p.decompose()
            
    return str(soup)

def parse_feed_xml(xml_content):
    """
    Parses the Atom feed XML and extracts granular updates grouped by date.
    Uses built-in xml.etree.ElementTree to avoid C-compiling lxml dependencies.
    """
    root = ET.fromstring(xml_content)
    # The feed uses the Atom namespace
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    parsed_updates = []
    
    for entry in root.findall('atom:entry', ns):
        title_el = entry.find('atom:title', ns)
        title = title_el.text if title_el is not None else "Unknown Date"
        
        updated_el = entry.find('atom:updated', ns)
        updated_raw = updated_el.text if updated_el is not None else ""
        
        # Link might be multiple, look for alternate
        link = ""
        for link_el in entry.findall('atom:link', ns):
            if link_el.get('rel') == 'alternate':
                link = link_el.get('href', '')
                break
        if not link:
            # fallback to the first link
            link_el = entry.find('atom:link', ns)
            if link_el is not None:
                link = link_el.get('href', '')
                
        id_el = entry.find('atom:id', ns)
        entry_id = id_el.text if id_el is not None else ""
        
        content_el = entry.find('atom:content', ns)
        if content_el is None or not content_el.text:
            continue
            
        content_html = content_el.text
        content_soup = BeautifulSoup(content_html, "html.parser")
        
        # We need to segment the HTML content by <h3> headings.
        # Google's feed structure has headers like <h3>Feature</h3> or <h3>Issue</h3> followed by paragraphs.
        current_type = None
        current_elements = []
        
        def save_current_update():
            nonlocal current_type, current_elements
            if current_type is not None and current_elements:
                update_html = "".join(str(el) for el in current_elements).strip()
                update_html_clean = clean_html_content(update_html)
                
                # Create a simple plain text version for tweets (strip HTML tags, collapse whitespace)
                temp_soup = BeautifulSoup(update_html, "html.parser")
                # Add a space before links to avoid text running into URLs
                for a in temp_soup.find_all("a"):
                    a.insert_before(" ")
                plain_text = temp_soup.get_text().strip()
                plain_text = re.sub(r'\s+', ' ', plain_text)
                
                parsed_updates.append({
                    "id": f"{entry_id}#{current_type}#{len(parsed_updates)}",
                    "date": title,
                    "updated_raw": updated_raw,
                    "link": link,
                    "type": current_type,
                    "html": update_html_clean,
                    "text": plain_text
                })
                current_elements = []
        
        # Walk through the top-level elements of the HTML content
        for child in content_soup.contents:
            # Skip empty whitespace strings
            if isinstance(child, str) and not child.strip():
                continue
                
            if child.name == "h3":
                # Save previous category block if it exists
                save_current_update()
                current_type = child.get_text().strip()
            else:
                # If we haven't seen an h3 yet, default to "Update"
                if current_type is None:
                    current_type = "Update"
                current_elements.append(child)
                
        # Save the final block of the entry
        save_current_update()

    return parsed_updates

def fetch_and_parse_releases(force_refresh=False):
    global cache
    now = datetime.datetime.now()
    
    if not force_refresh and cache["data"] is not None and cache["last_fetched"] is not None:
        if now - cache["last_fetched"] < CACHE_DURATION:
            logger.info("Serving BigQuery release notes from cache")
            return cache["data"], False
            
    logger.info("Fetching fresh BigQuery release notes from Google Cloud RSS Feed")
    try:
        response = requests.get(FEED_URL, timeout=15)
        response.raise_for_status()
        
        releases = parse_feed_xml(response.content)
        
        cache["data"] = releases
        cache["last_fetched"] = now
        return releases, True
    except Exception as e:
        logger.error(f"Error fetching feed: {str(e)}")
        # Return stale cache if available, else re-raise
        if cache["data"] is not None:
            logger.warning("Serving stale cache due to fetch failure")
            return cache["data"], False
        raise e

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/releases")
def get_releases():
    force_refresh = request.args.get("refresh", "false").lower() == "true"
    try:
        releases, fetched_fresh = fetch_and_parse_releases(force_refresh=force_refresh)
        return jsonify({
            "success": True,
            "refreshed": fetched_fresh,
            "last_fetched": cache["last_fetched"].isoformat() if cache["last_fetched"] else None,
            "releases": releases
        })
    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
