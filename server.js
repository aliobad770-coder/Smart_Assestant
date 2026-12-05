const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3001;

function loadLocalApiKeys() {
    const keysPath = path.join(__dirname, 'API.keys');
    if (!fs.existsSync(keysPath)) return {};
    const content = fs.readFileSync(keysPath, 'utf8');
    const result = {};

    const keyMatch = content.match(/GEMINI_API_KEY\s*[:=]\s*["']([^"']+)["']/);
    if (keyMatch && keyMatch[1]) {
        result.GEMINI_API_KEY = keyMatch[1].trim();
    }

    const modelsMatch = content.match(/CHAT_MODELS\s*[:=]\s*(\[[\s\S]*?\])/);
    if (modelsMatch && modelsMatch[1]) {
        try {
            const parsedModels = JSON.parse(modelsMatch[1].replace(/'/g, '"'));
            if (Array.isArray(parsedModels) && parsedModels.length > 0) {
                result.CHAT_MODELS = parsedModels;
            }
        } catch (_) {}
    }

    return result;
}

app.use(express.static(__dirname));

app.get('*', (req, res) => {
    const localKeys = loadLocalApiKeys();
    const apiKey = process.env.GEMINI_API_KEY || localKeys.GEMINI_API_KEY || '';
    const runtimeConfig = {
        GEMINI_API_KEY: apiKey
    };
    if (Array.isArray(localKeys.CHAT_MODELS) && localKeys.CHAT_MODELS.length > 0) {
        runtimeConfig.CHAT_MODELS = localKeys.CHAT_MODELS;
    }

    let html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
    html = html.replace('"{{GEMINI_API_KEY}}"', JSON.stringify(apiKey));
    html = html.replace('{{GEMINI_API_KEY}}', apiKey);

    const injectScript = `<script>window.API_CONFIG = Object.assign({}, window.API_CONFIG || {}, ${JSON.stringify(runtimeConfig)});</script>`;
    html = html.replace('<script src="script.js"></script>', `${injectScript}\n    <script src="script.js"></script>`);

    res.send(html);
});

app.listen(PORT, () => {
    console.log(`الخادم يعمل على المنفذ ${PORT}`);
});
