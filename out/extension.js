"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(require("vscode"));
const path = __importStar(require("path"));
const child_process_1 = require("child_process");
const fs = __importStar(require("fs"));
function activate(context) {
    context.subscriptions.push(vscode.commands.registerCommand('local-ai-agent.runAgent', () => {
        const panel = vscode.window.createWebviewPanel('aiAgentChat', 'Local AI Agent', vscode.ViewColumn.One, {
            enableScripts: true,
            localResourceRoots: [vscode.Uri.file(path.join(context.extensionPath, 'media'))]
        });
        const htmlPath = path.join(context.extensionPath, 'media', 'chat.html');
        let htmlContent = fs.readFileSync(htmlPath, 'utf8');
        const chatJsUri = panel.webview.asWebviewUri(vscode.Uri.file(path.join(context.extensionPath, 'media', 'chat.js')));
        const chatCssUri = panel.webview.asWebviewUri(vscode.Uri.file(path.join(context.extensionPath, 'media', 'chat.css')));
        htmlContent = htmlContent.replace('%%CHAT_JS%%', chatJsUri.toString());
        htmlContent = htmlContent.replace('%%CHAT_CSS%%', chatCssUri.toString());
        panel.webview.html = htmlContent;
        let currentTask = '';
        const casualResponses = {
            hi: "Hello!",
            hello: "Hello!",
            bye: "Bye!",
            thanks: "You're welcome!",
            thankyou: "You're welcome!",
        };
        panel.webview.onDidReceiveMessage(message => {
            switch (message.command) {
                case 'askAgent':
                    const cleanInput = message.text.toLowerCase().replace(/[^\w\s]/g, '').trim();
                    if (cleanInput in casualResponses) {
                        panel.webview.postMessage({ command: 'response', text: casualResponses[cleanInput] });
                        return;
                    }
                    if (currentTask) {
                        panel.webview.postMessage({ command: 'response', text: '⚠️ Please provide feedback on the current task before starting a new one.' });
                        return;
                    }
                    currentTask = message.text;
                    const script = (0, child_process_1.spawn)(path.join(context.extensionPath, 'venv', 'bin', 'python'), [
                        path.join(context.extensionPath, 'scripts', 'agent.py'),
                        message.text
                    ], {
                        cwd: context.extensionPath
                    });
                    let output = '';
                    script.stdout.on('data', (data) => output += data.toString());
                    script.stderr.on('data', (data) => output += data.toString());
                    script.on('close', () => {
                        console.log("🐍 Raw output from agent.py:\n", output);
                        let generatedPlan = output.trim();
                        const match = output.match(/```(?:python)?\s*([\s\S]*?)\s*```/);
                        if (match && match[1].trim()) {
                            generatedPlan = match[1].trim();
                        }
                        if (generatedPlan.startsWith("[THEORY_ANSWER]")) {
                            const theoryAnswer = generatedPlan.replace("[THEORY_ANSWER]", "").trim();
                            panel.webview.postMessage({ command: 'response', text: theoryAnswer });
                            panel.webview.postMessage({ command: 'response', text: `🤖 Response helpful? (yes/no)` });
                            currentTask = 'theory';
                            return;
                        }
                        if (!generatedPlan) {
                            panel.webview.postMessage({ command: 'response', text: 'Error: No plan generated for the task.' });
                            currentTask = '';
                            return;
                        }
                        if (generatedPlan.startsWith("print(") && generatedPlan.endsWith(")")) {
                            const theoryText = generatedPlan.slice(6, -1).trim().replace(/^["']|["']$/g, '');
                            panel.webview.postMessage({ command: 'response', text: theoryText });
                            panel.webview.postMessage({ command: 'response', text: `Execution Result: Was the response helpful? (yes/no)` });
                            currentTask = 'theory';
                            return;
                        }
                        panel.webview.postMessage({ command: 'response', text: `Executing Plan:\n${generatedPlan}` });
                        executePlan(generatedPlan, panel, context, (executionResult) => {
                            panel.webview.postMessage({ command: 'response', text: `Execution Output:\n${executionResult}` });
                            panel.webview.postMessage({ command: 'response', text: `Execution Result: Was the task successful? (yes/no)` });
                        });
                    });
                    script.on('error', (err) => {
                        console.error('Error executing agent.py:', err);
                        panel.webview.postMessage({ command: 'response', text: 'Error generating task plan.' });
                        currentTask = '';
                    });
                    return;
                case 'feedback':
                    if (!currentTask) {
                        panel.webview.postMessage({ command: 'response', text: '⚠️ No active task to provide feedback on.' });
                        return;
                    }
                    const userInput = message.text.trim().toLowerCase();
                    if (currentTask === 'theory') {
                        if (userInput === 'yes') {
                            panel.webview.postMessage({ command: 'response', text: 'Glad it helped! You can start a new task now.' });
                        }
                        else if (userInput === 'no') {
                            panel.webview.postMessage({ command: 'inputReason', text: 'Sorry to hear that. What was missing or unclear?' });
                        }
                        else {
                            panel.webview.postMessage({ command: 'response', text: 'Feedback unclear or cancelled. You can start a new task.' });
                        }
                        currentTask = '';
                        return;
                    }
                    if (userInput === 'yes') {
                        panel.webview.postMessage({ command: 'response', text: 'Task completed successfully. You can start a new task now.' });
                        currentTask = '';
                    }
                    else if (userInput === 'no') {
                        panel.webview.postMessage({ command: 'inputReason', text: 'Why did the task fail? Please provide details.' });
                    }
                    else {
                        panel.webview.postMessage({ command: 'response', text: '⚠️ Feedback unclear or cancelled. Assuming task complete. You may start a new one.' });
                        currentTask = '';
                    }
                    return;
                case 'refineTask':
                    if (!currentTask) {
                        panel.webview.postMessage({ command: 'response', text: '⚠️ No active task to refine.' });
                        return;
                    }
                    const refineScript = (0, child_process_1.spawn)(path.join(context.extensionPath, 'venv', 'bin', 'python'), [
                        path.join(context.extensionPath, 'scripts', 'agent.py'),
                        `Refine task based on feedback: ${message.text}`
                    ]);
                    let refineOutput = '';
                    refineScript.stdout.on('data', (data) => refineOutput += data.toString());
                    refineScript.stderr.on('data', (data) => refineOutput += data.toString());
                    refineScript.on('close', () => {
                        const match = refineOutput.match(/```(?:python)?\s*([\s\S]*?)\s*```/);
                        const refinedPlan = match && match[1] ? match[1].trim() : refineOutput.trim();
                        if (refinedPlan) {
                            panel.webview.postMessage({ command: 'response', text: `Refined Plan Generated. Executing...\n${refinedPlan}` });
                            executePlan(refinedPlan, panel, context, (executionResult) => {
                                panel.webview.postMessage({ command: 'response', text: `Execution Output:\n${executionResult}` });
                                panel.webview.postMessage({ command: 'response', text: `Execution Result: Was the task successful? (yes/no)` });
                            });
                        }
                        else {
                            panel.webview.postMessage({ command: 'response', text: 'Error refining the task.' });
                            currentTask = '';
                        }
                    });
                    refineScript.on('error', (err) => {
                        console.error('Error refining task:', err);
                        panel.webview.postMessage({ command: 'response', text: 'Error refining the task.' });
                        currentTask = '';
                    });
                    return;
            }
        }, undefined, context.subscriptions);
    }));
}
function executePlan(plan, panel, context, callback) {
    console.log("⚙️ Executing plan:\n", plan);
    const executeScript = (0, child_process_1.spawn)(path.join(context.extensionPath, 'venv', 'bin', 'python'), [path.join(context.extensionPath, 'src', 'executor.py'), plan]);
    let executionOutput = '';
    executeScript.stdout.on('data', (data) => executionOutput += data.toString());
    executeScript.stderr.on('data', (data) => executionOutput += data.toString());
    executeScript.on('close', () => {
        callback(executionOutput.trim());
    });
    executeScript.on('error', (err) => {
        console.error('Error executing the plan:', err);
        panel.webview.postMessage({ command: 'response', text: 'Error executing the task.' });
    });
}
function deactivate() { }
