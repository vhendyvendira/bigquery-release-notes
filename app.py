import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
NAMESPACE = {"atom": "http://www.w3.org/2005/Atom"}

def fetch_and_parse_feed():
    try:
        # Fetch the XML feed
        req = urllib.request.Request(
            FEED_URL, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
        )
        with urllib.request.urlopen(req) as response:
            xml_data = response.read()
        
        # Parse XML
        root = ET.fromstring(xml_data)
        entries = []
        
        for entry in root.findall("atom:entry", NAMESPACE):
            title = entry.find("atom:title", NAMESPACE)
            title_text = title.text if title is not None else ""
            
            link = entry.find("atom:link[@rel='alternate']", NAMESPACE)
            link_href = link.attrib.get("href", "") if link is not None else ""
            
            updated = entry.find("atom:updated", NAMESPACE)
            updated_text = updated.text if updated is not None else ""
            
            content = entry.find("atom:content", NAMESPACE)
            content_html = content.text if content is not None else ""
            
            entry_id = entry.find("atom:id", NAMESPACE)
            entry_id_text = entry_id.text if entry_id is not None else ""
            
            entries.append({
                "title": title_text,
                "link": link_href,
                "updated": updated_text,
                "content": content_html,
                "id": entry_id_text
            })
            
        return {"success": True, "entries": entries}
    except Exception as e:
        return {"success": False, "error": str(e)}

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/releases")
def get_releases():
    data = fetch_and_parse_feed()
    return jsonify(data)

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
