import subprocess
import os
import sys
import google.generativeai as genai
from dotenv import load_dotenv
import re

# 🔐 Load API key from .env
load_dotenv()
API_KEY = os.getenv("API_KEY")

if not API_KEY:
    raise ValueError("API_KEY not set in .env")

genai.configure(api_key=API_KEY)
model = genai.GenerativeModel("gemini-1.5-flash-latest")

def is_theory_question(text: str) -> bool:
    return bool(re.match(r"(?i)\b(what is|what are|who is|define|explain|tell me about)\b", text.strip()))

def get_plan(task: str) -> str:
    if is_theory_question(task):
        prompt = f"""You're an expert assistant.

Answer the following user query in 2-3 lines in plain English.

Query: {task}

Do NOT wrap the answer in code blocks or use print().
Just return the plain answer.
"""
        response = model.generate_content(prompt)
        return f"[THEORY_ANSWER]{response.text.strip()}"
    else:
        prompt = f"""You're a helpful local AI agent.

The user wants to do this task: {task}

Please generate a Python script (properly indented) or shell command for the task.
Only return executable code. Do NOT include explanations or extra text.
Do NOT use third-party libraries like 'wikipedia' or 'requests'.
"""
        response = model.generate_content(prompt)
        return response.text.strip()

def main():
    if len(sys.argv) < 2:
        print("No task provided.")
        return

    task = sys.argv[1]
    plan = get_plan(task)

    # Clean up if any stray markdown ticks slipped in
    if plan.startswith("```") and plan.endswith("```"):
        plan = '\n'.join(plan.strip('`').split('\n')[1:])  

    print(plan)

if __name__ == "__main__":
    main()
