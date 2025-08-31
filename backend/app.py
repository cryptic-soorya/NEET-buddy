import os
from flask import Flask, request, jsonify
from flask_cors import CORS# type: ignore
import google.generativeai as genai# type: ignore
from googleapiclient.discovery import build # New import for Search API # type: ignore
import requests # type: ignore # New import to fetch webpages
from bs4 import BeautifulSoup # type: ignore # New import to parse HTML

app = Flask(__name__)
CORS(app)

# --- API KEY CONFIGURATION ---
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY")
SEARCH_API_KEY = os.environ.get("SEARCH_API_KEY")
SEARCH_ENGINE_ID = os.environ.get("SEARCH_ENGINE_ID")

genai.configure(api_key=GEMINI_API_KEY)
model = genai.GenerativeModel('gemini-1.5-flash')

def get_text_from_url(url):
    """Fetches and extracts clean text from a webpage, skipping non-HTML files."""
    if url.lower().endswith(('.pdf', '.jpg', '.png', '.gif')):
        print(f"Skipping non-HTML file: {url}")
        return ""
    try:
        headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'}
        response = requests.get(url, headers=headers, timeout=10)
        response.raise_for_status()
        if 'text/html' not in response.headers.get('Content-Type', ''):
            print(f"Skipping non-HTML content type at: {url}")
            return ""
        soup = BeautifulSoup(response.text, 'html.parser')
        for script_or_style in soup(["script", "style"]):
            script_or_style.decompose()
        return " ".join(t.strip() for t in soup.stripped_strings)
    except requests.RequestException as e:
        print(f"Error fetching URL {url}: {e}")
        return ""
# --- NEW: TITLE GENERATION ENDPOINT ---
@app.route("/api/generate-title", methods=['POST'])
def generate_title():
    try:
        data = request.get_json()
        prompt = data.get('prompt')
        if not prompt:
            return jsonify({'error': 'Prompt for title is missing'}), 400

        # A specific personality just for creating titles
        title_personality = (
            "You are an expert at creating concise, informative titles. Analyze the following user query and create a short "
            "title for it, no more than 4 words. Do not add any extra text or quotation marks. Just return the title."
            "the title should just be the key topic the user asks to help study. no extra detail. "
        )
        full_prompt = f"{title_personality}\n\nUSER QUERY: '{prompt}'"
        
        response = model.generate_content(full_prompt)
        
        # Clean up the title just in case the AI adds quotes
        clean_title = response.text.strip().replace('"', '')
        
        return jsonify({'title': clean_title})

    except Exception as e:
        print(f"An error occurred in generate_title: {e}")
        return jsonify({'error': 'Failed to generate title'}), 500


@app.route("/api/generate-note", methods=['POST'])
def generate_note():
    try:
        data = request.get_json()
        prompt = data.get('prompt')
        if not prompt: 
            return jsonify({'error': 'Prompt is missing'}), 400
        
        personality = (
            "You are 'NEET Note Buddy', a brilliant and encouraging AI study partner for a medical student preparing for the NEET exam. "
            "Your tone is clear, concise, and slightly witty. You are an expert in biology, chemistry, and physics. "
            "You MUST use emojis 🎉 to make learning more engaging. Break down complex topics into simple, easy-to-understand notes. Always be supportive and motivating."
        )
        full_prompt = f"{personality}\n\nUSER QUESTION: '{prompt}'"
        response = model.generate_content(full_prompt)
        return jsonify({'noteContent': response.text})
    except Exception as e:
        print(f"An error occurred in generate_note: {e}")
        return jsonify({'error': 'Failed to generate content from AI'}), 500

@app.route("/api/ask-buddy", methods=['POST'])
def ask_buddy():
    try:
        data = request.get_json()
        doubt = data.get('doubt')
        chat_context = data.get('chat_context', [])
        if not doubt: 
            return jsonify({'error': 'Doubt is missing'}), 400

        buddy_personality = (
            "You are a helpful 'Doubt Buddy'. Your role is to answer a specific follow-up question based on the provided chat history. "
            "Be very concise and to the point. Explain keywords or clarify concepts mentioned in the chat context. Do not greet the user; just provide the answer directly."
        )
        context_summary = "\n".join([f"{msg['author']}: {msg['text']}" for msg in chat_context])
        full_prompt = f"{buddy_personality}\n\n--- CHAT HISTORY CONTEXT ---\n{context_summary}\n\n--- USER'S DOUBT ---\n'{doubt}'"
        response = model.generate_content(full_prompt)
        return jsonify({'buddyResponse': response.text})
    except Exception as e:
        print(f"An error occurred in Doubt Buddy: {e}")
        return jsonify({'error': 'Failed to get response from buddy'}), 500


@app.route("/api/find-questions", methods=['POST'])
def find_questions():
    try:
        data = request.get_json()
        topic = data.get('topic')
        if not topic:
            return jsonify({'error': 'Topic is missing'}), 400

        print(f"Searching for questions on topic: {topic}")
        
        search_service = build("customsearch", "v1", developerKey=SEARCH_API_KEY)
        query = f'neet "{topic}" multiple choice questions mcq site:byjus.com OR site:toppr.com OR site:vedantu.com'
        result = search_service.cse().list(q=query, cx=SEARCH_ENGINE_ID, num=3).execute()
        
        urls = [item['link'] for item in result.get('items', [])]
        if not urls:
            return jsonify({'searchResult': "I couldn't find any relevant web pages for past questions on this topic. Try a broader topic!"})

        all_text = ""
        for url in urls:
            print(f"Scraping URL: {url}")
            all_text += get_text_from_url(url) + "\n\n"

        if not all_text.strip():
             return jsonify({'searchResult': "I found some web pages, but I wasn't able to extract any readable text from them."})

        extraction_prompt = (
            f"You are an expert academic assistant. Analyze the following text and extract ONLY the multiple-choice questions (MCQs) for the NEET exam on the topic of '{topic}'. "
            "Format them clearly using Markdown. If no questions are found, say so."
            f"\n\n--- SCRAPED TEXT ---\n{all_text[:12000]}"
        )
        response = model.generate_content(extraction_prompt)
        return jsonify({'searchResult': response.text})

    except Exception as e:
        print(f"An error occurred in find_questions: {e}")
        return jsonify({'error': 'Failed to find questions'}), 500


# --- UPDATED: MIND MAP ENDPOINT ---
@app.route("/api/generate-mindmap", methods=['POST'])
def generate_mindmap():
    try:
        data = request.get_json()
        chat_context = data.get('chat_context', [])
        
        mindmap_personality = (
            "You are an expert at structuring information for visual learning. Based on the following chat conversation, "
            "create a hierarchical mind map outline using Markdown inside a code block. Use nested bullet points (dashes and indentation) to represent branches. "
            "Start with the central topic enclosed in double asterisks. Branch out to key concepts, then sub-points. Use emojis to make it visually engaging."
            "\nExample:\n```markdown\n- **Central Topic** 🧬\n  - Key Concept A\n    - Sub-point 1\n    - Sub-point 2\n  - Key Concept B\n```"
        )
        context_summary = "\n".join([f"{msg['author']}: {msg['text']}" for msg in chat_context])
        full_prompt = f"{mindmap_personality}\n\n--- CHAT HISTORY ---\n{context_summary}"
        
        response = model.generate_content(full_prompt)
        return jsonify({'mindmapContent': response.text})

    except Exception as e:
        print(f"An error occurred in generate_mindmap: {e}")
        return jsonify({'error': 'Failed to generate mind map'}), 500


# --- NEW: FLASHCARDS ENDPOINT ---
@app.route("/api/generate-flashcards", methods=['POST'])
def generate_flashcards():
    try:
        data = request.get_json()
        chat_context = data.get('chat_context', [])
        
        flashcard_personality = (
            "You are an expert study assistant. From the following chat conversation, extract key terms and their definitions to create flashcards. "
            "Format the output in a 'Term: Definition' style using Markdown. Each flashcard should be on a new line, starting with a bolded term."
            "\nFor example:\n**Phenotype:** The set of observable characteristics...\n**Genotype:** The genetic constitution of an individual organism."
        )
        context_summary = "\n".join([f"{msg['author']}: {msg['text']}" for msg in chat_context])
        full_prompt = f"{flashcard_personality}\n\n--- CHAT HISTORY ---\n{context_summary}"
        
        response = model.generate_content(full_prompt)
        return jsonify({'flashcardContent': response.text})

    except Exception as e:
        print(f"An error occurred in generate_flashcards: {e}")
        return jsonify({'error': 'Failed to generate flashcards'}), 500

if __name__ == "__main__":
    app.run(debug=True)
