const vscode = acquireVsCodeApi();

document.getElementById('send-btn').addEventListener('click', () => {
  const input = document.getElementById('user-input');
  const text = input.value.trim();

  if (text.toLowerCase() === 'yes' || text.toLowerCase() === 'no') {
    vscode.postMessage({ command: 'feedback', text });
  } else {
    appendMessage('👤 You: ' + text);
    vscode.postMessage({ command: 'askAgent', text });
  }

  input.value = '';
});

window.addEventListener('message', event => {
  const message = event.data;

  if (message.command === 'response') {
    appendMessage('🤖 AI: ' + message.text);
  }

  if (message.command === 'requestInput') {
    const userInput = prompt(message.text);
    if (userInput !== null) {
      vscode.postMessage({ command: 'submitInput', text: userInput });
    } else {
      appendMessage('⚠️ Input was cancelled.');
    }
  }

  if (message.command === 'inputReason') {
    const reason = prompt(message.text);
    if (reason !== null) {
      vscode.postMessage({ command: 'refineTask', text: reason });
    } else {
      appendMessage('⚠️ Feedback input was cancelled.');
    }
  }
});

function appendMessage(message) {
  const chat = document.getElementById('chat-window');
  const p = document.createElement('p');
  p.textContent = message;
  chat.appendChild(p);
  chat.scrollTop = chat.scrollHeight;
}
