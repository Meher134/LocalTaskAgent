import sys
import subprocess
import tempfile
import os
import json

def run_code(code_str):
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=".py", mode="w") as temp:
            temp.write(code_str)
            temp_filename = temp.name

        result = subprocess.run(
            ['python3', temp_filename],
            text=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE
        )

        output = result.stdout + result.stderr
        return output.strip()

    finally:
        if os.path.exists(temp_filename):
            os.remove(temp_filename)

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("No code received.")
        sys.exit(1)

    code = sys.argv[1]
    try:
        code = json.loads(code)
    except json.JSONDecodeError:
        pass

    try:
        result = run_code(code)
        print(result)
    except Exception as e:
        print(f"Execution Error: {str(e)}")
        sys.exit(1)
