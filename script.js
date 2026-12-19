// =========================================================================
// script.js - الإصدار النهائي الموحد (يعمل 100%)
// =========================================================================

function cleanText(text) {
    return text.replace(/\*\*/g, "");
}

const chatBox = document.getElementById("chatBox");
// دالة لحفظ رسالة في الذاكرة (localStorage)
function saveMessageToStorage(sender, text) {
    let history = JSON.parse(localStorage.getItem("chatHistory")) || [];
    history.push({ sender, text, time: new Date().toLocaleTimeString("ar-EG") });
    // نحتفظ بآخر 50 رسالة فقط لتجنب امتلاء الذاكرة
    if (history.length > 50) history.shift();
    localStorage.setItem("chatHistory", JSON.stringify(history));
}
const userInput = document.getElementById("userInput");
const sendBtn = document.getElementById("sendBtn");
const imageInput = document.getElementById("imageInput");
const attachBtn = document.getElementById("attachBtn");
const imagePreviewContainer = document.getElementById("imagePreviewContainer");
// إضافة مؤشر تحميل (Spinner)
const style = document.createElement('style');
style.textContent = `
    .spinner {
        border: 3px solid #f3f3f3;
        border-top: 3px solid #00ffff;
        border-radius: 50%;
        width: 20px;
        height: 20px;
        animation: spin 1s linear infinite;
        display: inline-block;
        margin-left: 10px;
    }
    @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
    .message { padding: 8px; border-radius: 8px; margin: 5px 0; }
`;
document.head.appendChild(style);

let selectedImages = []; 

// =====================================================
// نظام المحادثة الصوتية - مساعد المختار
// =====================================================

let voiceConversationActive = false;
let voiceRecognition = null;
let voiceIsSending = false;
let voiceReplyPending = false;
let voiceIsSpeaking = false;

const voiceBtn = document.createElement("button");
voiceBtn.id = "voiceConversationBtn";
voiceBtn.type = "button";
voiceBtn.textContent = "🎙️ محادثة صوتية";
voiceBtn.style.cssText = `
    background:#d4af37;
    color:#111;
    border:1px solid #d4af37;
    border-radius:9px;
    padding:9px 12px;
    font-weight:bold;
    cursor:pointer;
    margin:4px;
`;

if (sendBtn && sendBtn.parentNode) {
    sendBtn.insertAdjacentElement("afterend", voiceBtn);
}

// دعم التعرف على الكلام
const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

if (SpeechRecognition) {
    voiceRecognition = new SpeechRecognition();
    voiceRecognition.lang = "ar-SA";
    voiceRecognition.continuous = false;
    voiceRecognition.interimResults = false;
    voiceRecognition.maxAlternatives = 1;

    voiceRecognition.onresult = async function(event) {
        const spokenText =
            event.results[0][0].transcript.trim();

        if (!spokenText || !voiceConversationActive) return;

        userInput.value = spokenText;

        await sendUserMessage(spokenText, []);
    };

    voiceRecognition.onerror = function(event) {
        console.warn("خطأ التعرف الصوتي:", event.error);

        if (event.error === "not-allowed") {
            voiceConversationActive = false;
            voiceBtn.textContent = "🎙️ محادثة صوتية";
            alert("يرجى السماح للمتصفح باستخدام الميكروفون.");
        }
    };

    voiceRecognition.onend = function() {
        if (
            voiceConversationActive &&
            !voiceIsSending &&
            !voiceIsSpeaking
        ) {
            setTimeout(startVoiceListening, 500);
        }
    };
}

function startVoiceListening() {
    if (!voiceConversationActive || !voiceRecognition) return;
    if (voiceIsSending || voiceIsSpeaking) return;

    try {
        voiceRecognition.start();
    } catch (error) {
        console.log("التعرف الصوتي يعمل بالفعل أو لم يصبح جاهزاً.");
    }
}

function startVoiceConversation() {
    if (!voiceRecognition) {
        alert("المتصفح الحالي لا يدعم التعرف على الكلام. جرّب Google Chrome.");
        return;
    }

    voiceConversationActive = true;
    voiceBtn.textContent = "⏹️ إنهاء المحادثة الصوتية";
    voiceBtn.style.background = "#00ffff";

    startVoiceListening();
}

function stopVoiceConversation() {
    voiceConversationActive = false;
    voiceReplyPending = false;
    voiceIsSpeaking = false;

    if (voiceRecognition) {
        try {
            voiceRecognition.stop();
        } catch (error) {}
    }

    if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
    }

    voiceBtn.textContent = "🎙️ محادثة صوتية";
    voiceBtn.style.background = "#d4af37";
}

voiceBtn.addEventListener("click", function() {
    if (voiceConversationActive) {
        stopVoiceConversation();
    } else {
        startVoiceConversation();
    }
});

// قراءة إجابة المساعد صوتياً
function speakBotReply(text) {
    if (!voiceConversationActive || !text) return;

    if (!("speechSynthesis" in window)) {
        startVoiceListening();
        return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "ar-SA";
    utterance.rate = 0.92;
    utterance.pitch = 1;
    utterance.volume = 1;

    voiceIsSpeaking = true;

    utterance.onend = function() {
        voiceIsSpeaking = false;
        startVoiceListening();
    };

    utterance.onerror = function() {
        voiceIsSpeaking = false;
        startVoiceListening();
    };

    window.speechSynthesis.speak(utterance);
}


if (attachBtn && imageInput) {
    attachBtn.addEventListener("click", () => imageInput.click());
}

if (imageInput) {
    imageInput.addEventListener("change", async function () {
        const files = Array.from(this.files);
        for (const file of files) {
            if (!file.type.startsWith("image/")) continue;
            const compressed = await compressAndToBase64(file);
            selectedImages.push({
                mimeType: compressed.mimeType,
                data: compressed.data,
                previewUrl: URL.createObjectURL(file)
            });
        }
        renderImagePreviews();
        this.value = ""; 
    });
}

async function compressAndToBase64(file, maxDimension = 800, quality = 0.78) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                let { width, height } = img;
                if (width > maxDimension || height > maxDimension) {
                    if (width > height) {
                        height = Math.round((height * maxDimension) / width);
                        width = maxDimension;
                    } else {
                        width = Math.round((width * maxDimension) / height);
                        height = maxDimension;
                    }
                }

                const canvas = document.createElement("canvas");
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0, width, height);

                const dataUrl = canvas.toDataURL("image/jpeg", quality);
                const base64Data = dataUrl.split(",")[1];
                resolve({
                    mimeType: "image/jpeg",
                    data: base64Data
                });
            };
            img.onerror = reject;
            img.src = event.target.result;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

function renderImagePreviews() {
    if (!imagePreviewContainer) return;
    imagePreviewContainer.innerHTML = "";
    selectedImages.forEach((img, index) => {
        const wrapper = document.createElement("div");
        wrapper.style.position = "relative";

        const imageEl = document.createElement("img");
        imageEl.src = img.previewUrl;
        imageEl.style.width = "60px";
        imageEl.style.height = "60px";
        imageEl.style.objectFit = "cover";
        imageEl.style.borderRadius = "8px";
        imageEl.style.border = "1px solid #d4af37";

        const removeBtn = document.createElement("button");
        removeBtn.textContent = "×";
        removeBtn.type = "button";
        removeBtn.style.cssText = "position:absolute; top:-5px; right:-5px; background:red; color:white; border:none; border-radius:50%; width:18px; height:18px; cursor:pointer; font-size:12px; line-height:1;";
        removeBtn.onclick = () => {
            selectedImages.splice(index, 1);
            renderImagePreviews();
        };

        wrapper.appendChild(imageEl);
        wrapper.appendChild(removeBtn);
        imagePreviewContainer.appendChild(wrapper);
    });
}
function createMessageElement(sender, initialText = "") {
    const msgElement = document.createElement("div");
    msgElement.className = `message ${sender}`; // إضافة كلاس user أو bot
    msgElement.style.whiteSpace = "pre-line";
    const time = new Date().toLocaleTimeString("ar-EG");

    if (sender === "user") {
        msgElement.innerHTML = `
            <div>${initialText}</div>
            <span class="meta">${time}</span>
        `;
    } else {
        msgElement.innerHTML = `
            <div>${initialText}</div>
            <span class="meta">${time}</span>
        `;
        msgElement.dataset.time = time;
    }

    chatBox.appendChild(msgElement);
    chatBox.scrollTop = chatBox.scrollHeight;
    return msgElement;
}

function updateBotElement(msgElement, currentText, isFinal = false, modelName = "") {
    const cleaned = cleanText(currentText).trimStart();
    const time = msgElement.dataset.time || new Date().toLocaleTimeString("ar-EG");

    let headerEl = msgElement.querySelector(".bot-header");
    let bodyEl = msgElement.querySelector(".bot-body");
    let metaEl = msgElement.querySelector(".bot-meta");

    if (!headerEl) {
        msgElement.textContent = "";
        msgElement.style.whiteSpace = "normal";

        headerEl = document.createElement("div");
        headerEl.className = "bot-header";
        headerEl.setAttribute("dir", "rtl");
        headerEl.style.fontWeight = "bold";
        headerEl.style.marginBottom = "4px";
        headerEl.textContent = "المساعد:";

        bodyEl = document.createElement("div");
        bodyEl.className = "bot-body";
        bodyEl.setAttribute("dir", "auto");
        bodyEl.style.whiteSpace = "pre-line";
        bodyEl.style.lineHeight = "1.6";

        metaEl = document.createElement("div");
        metaEl.className = "bot-meta";
        metaEl.setAttribute("dir", "rtl");
        metaEl.style.fontSize = "0.85em";
        metaEl.style.opacity = "0.85";
        metaEl.style.marginTop = "6px";

        msgElement.appendChild(headerEl);
        msgElement.appendChild(bodyEl);
        msgElement.appendChild(metaEl);
    }

    if (!cleaned) {
    bodyEl.innerHTML = '<span class="spinner"></span> جاري الاتصال...';
} else {
    bodyEl.textContent = cleaned;
}

    
if (isFinal) {
    const modelPart = modelName ? `(عبر: ${modelName}) ` : "";
    metaEl.textContent = `${modelPart}(${time})`;

    saveMessageToStorage("bot", cleaned);

    if (voiceReplyPending) {
        voiceReplyPending = false;
        speakBotReply(cleaned);
    }

} else {
    metaEl.textContent = "";
}

    chatBox.scrollTop = chatBox.scrollHeight;
}

async function askAIStream(userQuestion, botElement, images = []) {
    const OPENROUTER_API_KEY = ""; // sk-or-v1-...
    const MODELS = [
        "deepseek/deepseek-chat",
        "meta-llama/llama-3-8b-instruct",
        "mistralai/mistral-7b-instruct"
    ];

    let lastError = "";

    for (const modelName of MODELS) {
        try {
            const url = "https://openrouter.ai/api/v1/chat/completions";

            const response = await fetch(url, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${OPENROUTER_API_KEY}`
                },
                body: JSON.stringify({
                    model: modelName,
                    messages: [{ role: "user", content: userQuestion }]
                })
            });

            const data = await response.json();

            if (data.error) throw new Error(data.error.message);

            const botReply = data.choices[0].message.content;
            updateBotElement(botElement, botReply, true, modelName);
            return;

        } catch (error) {
            console.warn(`[${modelName}] فشل:`, error.message);
            lastError = error.message;
        }
    }

    updateBotElement(botElement, `عذراً، تعذر الاتصال. (السبب: ${lastError})`, true);
}

function isImageGenerationRequest(promptText = "") {
    const text = promptText.toLowerCase();
    const keywords = [
        "دمج", "ادمج", "أدمج", "امزج", "ركب", "ركّب", "تركيب",
        "عدل", "عدّل", "تعديل", "غير الصورة", "غيّر الصورة",
        "أنشئ صورة", "انشئ صورة", "ارسم", "صمم صورة", "توليد صورة",
        "merge", "blend", "edit image", "generate image", "draw"
    ];
    return keywords.some((word) => text.includes(word));
}

async function generateOrMergeImage(userQuestion, botElement, images = []) {
    if (!images || images.length === 0) {
        updateBotElement(botElement, "أرفق صورة أو صورتين أولاً عبر زر الإرفاق، ثم اكتب «ادمج الصورتين» لفتح لوحة الدمج المحلية.", true, "Local Canvas Studio");
        return;
    }

    updateBotElement(botElement, "تم فتح لوحة الدمج المحلية السريعة (Canvas) لضبط موضع وحجم الصور وحفظ النتيجة فوراً.", true, "Local Canvas Studio");
    openLocalMergeStudio(images, botElement);
}


// =====================================================
// إرسال الرسائل المكتوبة والمنطوقة
// =====================================================

async function sendUserMessage(userText, imagesToSend = []) {

    if (!userText && imagesToSend.length === 0) return;

    voiceIsSending = true;
    voiceReplyPending = voiceConversationActive;

    const userMsgEl = createMessageElement(
        "user",
        userText || "(صورة مرفقة)"
    );

    saveMessageToStorage(
        "user",
        userText || "(صورة مرفقة)"
    );

    if (imagesToSend.length > 0) {
        const thumbsRow = document.createElement("div");

        thumbsRow.style.cssText =
            "display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;";

        imagesToSend.forEach((img) => {
            const thumb = document.createElement("img");

            thumb.src = img.previewUrl;

            thumb.style.cssText =
                "width:64px;height:64px;object-fit:cover;" +
                "border-radius:6px;border:1px solid #d4af37;";

            thumbsRow.appendChild(thumb);
        });

        userMsgEl.appendChild(thumbsRow);
    }

    userInput.value = "";
    selectedImages = [];
    renderImagePreviews();

    sendBtn.disabled = true;

    const botElement = createMessageElement(
        "bot",
        "جاري الاتصال..."
    );

    try {
        if (isImageGenerationRequest(userText)) {
            await generateOrMergeImage(
                userText,
                botElement,
                imagesToSend
            );
        } else {
            await askAIStream(
                userText,
                botElement,
                imagesToSend
            );
        }

    } catch (error) {
        console.error("خطأ إرسال الرسالة:", error);

        updateBotElement(
            botElement,
            "حدث خطأ أثناء معالجة الرسالة: " + error.message,
            true
        );

    } finally {
        voiceIsSending = false;
        sendBtn.disabled = false;
        userInput.focus();

        if (
            voiceConversationActive &&
            !voiceIsSpeaking &&
            !voiceReplyPending
        ) {
            startVoiceListening();
        }
    }
}

// مستمع زر الإرسال الكتابي
if (sendBtn) {
    sendBtn.addEventListener("click", async function() {

        const userText = userInput.value.trim();

        if (!userText && selectedImages.length === 0) return;

        const imagesToSend = [...selectedImages];

        await sendUserMessage(userText, imagesToSend);
    });
}

function openLocalMergeStudio(imagesData, targetBotElement = null) {
    const existingModal = document.getElementById("localMergeModal");
    if (existingModal) existingModal.remove();

    const modal = document.createElement("div");
    modal.id = "localMergeModal";
    modal.dir = "rtl";
    modal.style.cssText = `position:fixed; inset:0; background:rgba(0,0,0,.9); z-index:9999; display:flex; flex-direction:column; align-items:center; justify-content:flex-start; padding:10px; overflow-y:auto; font-family:inherit;color:#fff;`;

    const card = document.createElement("div");
    card.style.cssText = `width:100%;max-width:455px;background:#161616; border:1px solid #d4af37;border-radius:14px; padding:12px;box-shadow:0 8px 25px rgba(0,0,0,.65);`;

    card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px;">
            <strong style="color:#d4af37;font-size:1em;">🎨 استوديو الدمج المحلي السريع</strong>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button id="undoMergeBtn" type="button" style="background:#262626;color:#00ffff;border:1px solid #00ffff;border-radius:8px;padding:5px 8px;">↶ تراجع</button>
                <button id="redoMergeBtn" type="button" style="background:#262626;color:#00ffff;border:1px solid #00ffff;border-radius:8px;padding:5px 8px;">↷ إعادة</button>
                <button id="resetMergeBtn" type="button" style="background:#262626;color:#d4af37;border:1px solid #d4af37;border-radius:8px;padding:5px 8px;">↺ ضبط</button>
                <button id="closeMergeModalBtn" type="button" style="background:#333;color:#fff;border:1px solid #666;border-radius:8px;padding:5px 8px;">إغلاق ✕</button>
            </div>
        </div>

        <div style="background:#0d0d0d;border:1px solid #00ffff;border-radius:10px;padding:6px;text-align:center;margin-bottom:8px;">
            <canvas id="mergeCanvas" width="380" height="380" style="max-width:100%;height:auto;border-radius:8px;background:#1c1c1c;touch-action:none;"></canvas>
        </div>

        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:8px;background:#1f1f1f;padding:6px;border-radius:8px;border:1px solid #333;">
            <span style="font-size:.82em;color:#d4af37;">🖼️ الخلفية:</span>
            <select id="bgPresetSelect" style="flex:1;min-width:120px;background:#141414;color:#00ffff;border:1px solid #00ffff;border-radius:6px;padding:4px 6px;font-size:.82em;">
                <option value="dark">داكن كلاسيكي</option>
                <option value="warmGrad">تدرج دافئ ناعم</option>
                <option value="skyGrad">تدرج سماوي هادئ</option>
                <option value="emeraldGrad">تدرج طبيعي أخضر</option>
                <option value="customColor">لون مخصص</option>
                <option value="customImg">صورة خلفية من الهاتف</option>
            </select>
            <input id="bgColorPicker" type="color" value="#1c2530" style="width:32px;height:26px;border:none;background:none;cursor:pointer;">
            <input id="bgImageInput" type="file" accept="image/*" style="display:none;">
            <button id="bgUploadBtn" type="button" style="background:#262626;color:#d4af37;border:1px solid #d4af37;border-radius:6px;padding:4px 8px;font-size:.8em;cursor:pointer;">+ خلفية</button>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
            <div id="layerSelectorRow" style="display:flex;gap:6px;flex-wrap:wrap;"></div>
            <button id="cropPatchBtn" type="button" style="background:#262626;color:#d4af37;border:1px solid #d4af37;border-radius:6px;padding:4px 8px;">✂️ قص جزء</button>
            <select id="shapeSelect" style="background:#222;color:#00ffff;border:1px solid #00ffff;border-radius:6px;padding:4px 8px;">
                <option value="rect">شكل: عادي</option>
                <option value="rounded">شكل: حواف ناعمة</option>
                <option value="oval">شكل: بيضاوي</option>
            </select>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:.84em;margin-bottom:6px;">
            <label>أفقي (X): <span id="valX">0</span>
                <input id="ctrlX" type="range" min="-200" max="380" value="0" style="width:100%;accent-color:#d4af37;">
            </label>
            <label>رأسي (Y): <span id="valY">0</span>
                <input id="ctrlY" type="range" min="-200" max="380" value="0" style="width:100%;accent-color:#d4af37;">
            </label>
            <label>الحجم (%): <span id="valScale">100</span>
                <input id="ctrlScale" type="range" min="10" max="200" value="100" style="width:100%;accent-color:#00ffff;">
            </label>
            <label>الشفافية (%): <span id="valAlpha">100</span>
                <input id="ctrlAlpha" type="range" min="15" max="100" value="100" style="width:100%;accent-color:#00ffff;">
            </label>
            <label>السطوع (%): <span id="valBrightness">100</span>
                <input id="ctrlBrightness" type="range" min="50" max="150" value="100" style="width:100%;accent-color:#d4af37;">
            </label>
            <label>التباين (%): <span id="valContrast">100</span>
                <input id="ctrlContrast" type="range" min="50" max="150" value="100" style="width:100%;accent-color:#d4af37;">
            </label>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:.84em;margin-bottom:8px;">
            <label>تنعيم الأطراف (%): <span id="valFeather">20</span>
                <input id="ctrlFeather" type="range" min="0" max="70" value="20" style="width:100%;accent-color:#00ffff;">
            </label>
            <label>الزاوية (°): <span id="valAngle">0</span>
                <input id="ctrlAngle" type="range" min="-45" max="45" value="0" style="width:100%;accent-color:#d4af37;">
            </label>
        </div>

        <div style="display:flex;gap:6px;margin-bottom:8px;">
            <button id="bringFrontBtn" type="button" style="flex:1;background:#262626;color:#00ffff;border:1px solid #00ffff;border-radius:8px;padding:7px;">⬆️ تقديم للأمام</button>
            <button id="sendBackBtn" type="button" style="flex:1;background:#262626;color:#d4af37;border:1px solid #d4af37;border-radius:8px;padding:7px;">⬇️ إرجاع للخلف</button>
        </div>

        <div style="display:flex;gap:8px;">
            <button id="insertMergedBtn" type="button" style="flex:1;background:#00ffff;color:#000;font-weight:bold;border:none;border-radius:8px;padding:9px;">✅ عرض في المحادثة</button>
            <a id="downloadMergedBtn" download="merged-photo.png" style="flex:1;text-align:center;background:#d4af37;color:#000;font-weight:bold;text-decoration:none;border-radius:8px;padding:9px;display:inline-block;">⬇️ حفظ الصورة</a>
        </div>
    `;

    modal.appendChild(card);
    document.body.appendChild(modal);

    const canvas = document.getElementById("mergeCanvas");
    const ctx = canvas.getContext("2d");
    const layerSelectorRow = document.getElementById("layerSelectorRow");
    const shapeSelect = document.getElementById("shapeSelect");

    const ids = [
        "ctrlX","ctrlY","ctrlScale","ctrlAlpha",
        "ctrlBrightness","ctrlContrast","ctrlFeather","ctrlAngle",
        "valX","valY","valScale","valAlpha",
        "valBrightness","valContrast","valFeather","valAngle"
    ];

    const controls = {};
    ids.forEach(id => controls[id] = document.getElementById(id));

    const bgPresetSelect = document.getElementById("bgPresetSelect");
    const bgColorPicker = document.getElementById("bgColorPicker");
    const bgImageInput = document.getElementById("bgImageInput");
    const bgUploadBtn = document.getElementById("bgUploadBtn");

    let bgState = { mode: "dark", color: "#1c2530", imgEl: null };

    function drawBackground() {
        if (bgState.mode === "customImg" && bgState.imgEl) {
            const scale = Math.max(canvas.width / bgState.imgEl.width, canvas.height / bgState.imgEl.height);
            const w = bgState.imgEl.width * scale;
            const h = bgState.imgEl.height * scale;
            const x = (canvas.width - w) / 2;
            const y = (canvas.height - h) / 2;
            ctx.drawImage(bgState.imgEl, x, y, w, h);
            return;
        }
        if (bgState.mode === "customColor") {
            ctx.fillStyle = bgState.color;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            return;
        }
        if (bgState.mode === "warmGrad") {
            const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
            g.addColorStop(0, "#2b2118"); g.addColorStop(0.55, "#4a3725"); g.addColorStop(1, "#1c1510");
            ctx.fillStyle = g; ctx.fillRect(0, 0, canvas.width, canvas.height); return;
        }
        if (bgState.mode === "skyGrad") {
            const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
            g.addColorStop(0, "#15324b"); g.addColorStop(0.65, "#2a6f97"); g.addColorStop(1, "#1b263b");
            ctx.fillStyle = g; ctx.fillRect(0, 0, canvas.width, canvas.height); return;
        }
        if (bgState.mode === "emeraldGrad") {
            const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
            g.addColorStop(0, "#132a22"); g.addColorStop(0.6, "#1f4738"); g.addColorStop(1, "#0e1d18");
            ctx.fillStyle = g; ctx.fillRect(0, 0, canvas.width, canvas.height); return;
        }
        ctx.fillStyle = "#181818";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    bgPresetSelect.onchange = () => {
        if (bgPresetSelect.value === "customImg" && !bgState.imgEl) bgImageInput.click();
        bgState.mode = bgPresetSelect.value;
        renderCanvas();
    };
    bgColorPicker.oninput = () => { bgState.color = bgColorPicker.value; bgState.mode = "customColor"; bgPresetSelect.value = "customColor"; renderCanvas(); };
    bgUploadBtn.onclick = () => bgImageInput.click();
    bgImageInput.onchange = () => {
        const file = bgImageInput.files && bgImageInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            const img = new Image();
            img.onload = () => { bgState.imgEl = img; bgState.mode = "customImg"; bgPresetSelect.value = "customImg"; renderCanvas(); };
            img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
        bgImageInput.value = "";
    };

    const layers = [];
    let activeIndex = 0;
    let hideActiveOutline = false;
    let isDraggingCanvas = false;
    let dragStartX = 0, dragStartY = 0;
    let origLayerX = 0, origLayerY = 0;

    const undoStack = []; const redoStack = []; const HISTORY_LIMIT = 40;

    function snapshot() {
        return { layers: layers.map(layer => { const { _cachedCanvas, _cacheKey, ...rest } = layer; return { ...rest }; }), activeIndex };
    }
    function updateHistoryButtons() {
        const undoBtn = document.getElementById("undoMergeBtn"); const redoBtn = document.getElementById("redoMergeBtn");
        if (undoBtn) undoBtn.disabled = undoStack.length === 0;
        if (redoBtn) redoBtn.disabled = redoStack.length === 0;
    }
    function saveHistory() { undoStack.push(snapshot()); if (undoStack.length > HISTORY_LIMIT) undoStack.shift(); redoStack.length = 0; updateHistoryButtons(); }
    function restoreSnapshot(state) {
        layers.splice(0, layers.length, ...state.layers.map(l => ({ ...l, _cachedCanvas: null, _cacheKey: "" })));
        activeIndex = Math.max(0, Math.min(state.activeIndex, layers.length - 1));
        renderLayerButtons(); syncControlsToActiveLayer(); renderCanvas(); updateHistoryButtons();
    }
    function undoMerge() { if (!undoStack.length) return; redoStack.push(snapshot()); restoreSnapshot(undoStack.pop()); }
    function redoMerge() { if (!redoStack.length) return; undoStack.push(snapshot()); restoreSnapshot(redoStack.pop()); }

    document.getElementById("undoMergeBtn").onclick = undoMerge;
    document.getElementById("redoMergeBtn").onclick = redoMerge;

    function applyShapePath(c, x, y, w, h, shape) {
        c.beginPath();
        if (shape === "oval") { c.ellipse(x+w/2,y+h/2,w/2,h/2,0,0,Math.PI*2); }
        else if (shape === "rounded") {
            const r = Math.min(28,w*.15,h*.15);
            c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath();
        } else { c.rect(x,y,w,h); }
    }

    function buildFeatheredLayerCanvas(layer, drawW, drawH) {
        const w = Math.max(10,Math.round(drawW)); const h = Math.max(10,Math.round(drawH));
        const key = `${w}x${h}_${layer.brightness}_${layer.contrast}_${layer.feather}_${layer.shape}`;
        if (layer._cachedCanvas && layer._cacheKey === key) return layer._cachedCanvas;

        const offCanvas = document.createElement("canvas"); offCanvas.width = w; offCanvas.height = h;
        const octx = offCanvas.getContext("2d");
        octx.save();
        octx.filter = `brightness(${layer.brightness}%) contrast(${layer.contrast}%)`;
        applyShapePath(octx,0,0,w,h,layer.shape); octx.clip(); octx.drawImage(layer.imgEl,0,0,w,h);
        octx.restore();

        if (layer.feather > 0) {
            const featherRatio = Math.min(.45,layer.feather/100); const rx = w/2, ry = h/2;
            const innerStop = Math.max(.15,1-featherRatio); const maxDim = Math.max(rx,ry);
            octx.save(); octx.globalCompositeOperation = "destination-in";
            const grad = octx.createRadialGradient(rx,ry,maxDim*.1,rx,ry,maxDim);
            grad.addColorStop(0,"rgba(0,0,0,1)"); grad.addColorStop(innerStop,"rgba(0,0,0,1)"); grad.addColorStop(1,"rgba(0,0,0,0)");
            octx.fillStyle = grad; octx.fillRect(0,0,w,h); octx.restore();
        }
        layer._cachedCanvas = offCanvas; layer._cacheKey = key;
        return offCanvas;
    }

    function exportCleanDataURL() {
        hideActiveOutline = true; renderCanvas(false);
        const url = canvas.toDataURL("image/png"); hideActiveOutline = false; renderCanvas(false); return url;
    }

    function renderCanvas(updateDownloadLink = true) {
        ctx.clearRect(0,0,canvas.width,canvas.height); drawBackground();
        layers.forEach((layer,idx) => {
            if (!layer.imgEl) return;
            const drawW = layer.baseW * layer.scale/100; const drawH = layer.baseH * layer.scale/100;
            const cx = layer.x+drawW/2; const cy = layer.y+drawH/2; const rad = layer.angle*Math.PI/180;
            const processed = buildFeatheredLayerCanvas(layer,drawW,drawH);
            ctx.save(); ctx.globalAlpha = layer.alpha/100; ctx.translate(cx,cy); ctx.rotate(rad);
            ctx.drawImage(processed,-processed.width/2,-processed.height/2);
            if (idx === activeIndex && !hideActiveOutline) {
                ctx.globalAlpha = .65; ctx.lineWidth = 1.5; ctx.strokeStyle = "#00ffff";
                applyShapePath(ctx,-processed.width/2,-processed.height/2,processed.width,processed.height,layer.shape); ctx.stroke();
            }
            ctx.restore();
        });
        if (updateDownloadLink) {
            const downloadBtn = document.getElementById("downloadMergedBtn");
            if (downloadBtn) downloadBtn.href = canvas.toDataURL("image/png");
        }
    }

    function syncControlsToActiveLayer() {
        const layer = layers[activeIndex]; if (!layer) return;
        const values = { ctrlX:layer.x,ctrlY:layer.y,ctrlScale:layer.scale,ctrlAlpha:layer.alpha,ctrlBrightness:layer.brightness,ctrlContrast:layer.contrast,ctrlFeather:layer.feather,ctrlAngle:layer.angle };
        Object.entries(values).forEach(([id,value]) => { controls[id].value = value; });
        const labels = { valX:layer.x,valY:layer.y,valScale:layer.scale,valAlpha:layer.alpha,valBrightness:layer.brightness,valContrast:layer.contrast,valFeather:layer.feather,valAngle:layer.angle };
        Object.entries(labels).forEach(([id,value]) => { controls[id].textContent = value; });
        shapeSelect.value = layer.shape;
    }

    function renderLayerButtons() {
        layerSelectorRow.innerHTML = "";
        layers.forEach((layer,idx) => {
            const btn = document.createElement("button"); btn.type = "button"; btn.textContent = `صورة ${layer.id}`;
            btn.style.cssText = `padding:5px 10px;border-radius:6px;cursor:pointer;font-size:.84em;border:1px solid ${idx===activeIndex?"#00ffff":"#555"};background:${idx===activeIndex?"#00ffff":"#222"};color:${idx===activeIndex?"#000":"#fff"};font-weight:${idx===activeIndex?"bold":"normal"};`;
            btn.onclick = () => { activeIndex = idx; renderLayerButtons(); syncControlsToActiveLayer(); renderCanvas(); };
            layerSelectorRow.appendChild(btn);
        });
    }

    function initLayers(isReset = false) {
        if (isReset) saveHistory();
        layers.length = 0; let loadedCount = 0; let failedCount = 0;
        if (!imagesData.length) { renderCanvas(); updateHistoryButtons(); return; }
        imagesData.forEach((item,index) => {
            const imgEl = new Image();
            imgEl.onload = () => {
                const isFirst = index === 0; const maxBox = isFirst ? 350 : 180;
                const ratio = Math.min(maxBox/imgEl.width,maxBox/imgEl.height,1);
                const baseW = Math.round(imgEl.width*ratio); const baseH = Math.round(imgEl.height*ratio);
                layers.push({ id:index+1,imgEl,baseW,baseH,x:Math.round((canvas.width-baseW)/2),y:isFirst?15:Math.round(canvas.height-baseH-20),scale:isFirst?100:70,alpha:100,brightness:100,contrast:100,feather:isFirst?10:30,angle:0,shape:isFirst?"rounded":"oval",_cachedCanvas:null,_cacheKey:"" });
                loadedCount++; finishLoading();
            };
            imgEl.onerror = () => { failedCount++; finishLoading(); };
            imgEl.src = `data:${item.mimeType};base64,${item.data}`;
        });
        function finishLoading() {
            if (loadedCount+failedCount !== imagesData.length) return;
            layers.sort((a,b)=>a.id-b.id);
            activeIndex = layers.length>1?1:0;
            renderLayerButtons(); syncControlsToActiveLayer(); renderCanvas(); updateHistoryButtons();
        }
    }
    initLayers();

    document.getElementById("cropPatchBtn").onclick = () => {
        const srcLayer = layers[activeIndex];
        if (!srcLayer || !srcLayer.imgEl) { alert("يرجى اختيار صورة أولاً."); return; }
        const img = srcLayer.imgEl;

        const cropModal = document.createElement("div");
        cropModal.id = "interactiveCropModal"; cropModal.dir = "rtl";
        cropModal.style.cssText = `position:fixed; inset:0; z-index:10001; background:rgba(0,0,0,.95); display:flex; flex-direction:column; align-items:center; justify-content:center; padding:12px; overflow-y:auto; color:white; font-family:inherit;`;

        cropModal.innerHTML = `
            <div style="width:100%; max-width:455px; background:#171717; border:1px solid #d4af37; border-radius:14px; padding:12px; box-shadow:0 8px 25px rgba(0,0,0,.75);">
                <h3 style="color:#d4af37;text-align:center;margin:4px 0 8px;font-size:1.05em;">✂️ استوديو القص الاحترافي</h3>
                <p style="text-align:center;font-size:13px;color:#ccc;margin:0 0 10px;line-height:1.5;">اسحب إصبعك على الصورة لتحديد الجزء المطلوب.</p>
                <div style="background:#080808; border:1px solid #00ffff; border-radius:10px; padding:6px; text-align:center;">
                    <canvas id="interactiveCropCanvas" style="width:100%; max-height:55vh; object-fit:contain; touch-action:none; display:block; margin:0 auto; border-radius:6px;"></canvas>
                </div>
                <div style="margin-top:12px;">
                    <label style="display:flex;justify-content:space-between;align-items:center;font-size:13px;color:#fff;margin-bottom:4px;">
                        <span>تكبير الصورة:</span> <span id="cropZoomValue" style="color:#00ffff;font-weight:bold;">100%</span>
                    </label>
                    <input id="cropZoom" type="range" min="50" max="200" value="100" style="width:100%;accent-color:#d4af37;cursor:pointer;">
                </div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:12px;">
                    <button id="cropClearBtn" type="button" style="padding:9px;background:#2b2b2b;color:#fff;border:1px solid #777;border-radius:8px;cursor:pointer;font-size:13px;">↺ إلغاء التحديد</button>
                    <button id="cropConfirmBtn" type="button" style="padding:9px;background:#00ffff;color:#000;border:0;border-radius:8px;font-weight:bold;cursor:pointer;font-size:13px;">✓ اعتماد القص</button>
                    <button id="cropCancelBtn" type="button" style="grid-column:1/-1;padding:9px;background:#8b2222;color:#fff;border:0;border-radius:8px;cursor:pointer;font-size:13px;">إلغاء وإغلاق</button>
                </div>
            </div>
        `;

        document.body.appendChild(cropModal);

        const cropCanvas = document.getElementById("interactiveCropCanvas");
        const cropCtx = cropCanvas.getContext("2d");
        const zoomInput = document.getElementById("cropZoom");

        const maxWidth = 420; const maxHeight = 520;
        const fitRatio = Math.min(maxWidth / img.width, maxHeight / img.height, 1);
        const baseWidth = Math.max(1, Math.round(img.width * fitRatio));
        const baseHeight = Math.max(1, Math.round(img.height * fitRatio));
        cropCanvas.width = baseWidth; cropCanvas.height = baseHeight;

        let zoom = 1; let selection = null; let dragging = false;
        let startX = 0; let startY = 0; let currentX = 0; let currentY = 0;

        function getPoint(event) {
            const rect = cropCanvas.getBoundingClientRect();
            return { x: (event.clientX - rect.left) * (cropCanvas.width / rect.width), y: (event.clientY - rect.top) * (cropCanvas.height / rect.height) };
        }

        function drawCropPreview() {
            cropCtx.clearRect(0, 0, cropCanvas.width, cropCanvas.height);
            const drawWidth = cropCanvas.width * zoom; const drawHeight = cropCanvas.height * zoom;
            const offsetX = (cropCanvas.width - drawWidth) / 2; const offsetY = (cropCanvas.height - drawHeight) / 2;
            cropCtx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);

            if (selection) {
                const x = Math.min(startX, currentX); const y = Math.min(startY, currentY);
                const w = Math.abs(currentX - startX); const h = Math.abs(currentY - startY);
                cropCtx.save(); cropCtx.fillStyle = "rgba(0,0,0,.55)";
                cropCtx.fillRect(0, 0, cropCanvas.width, cropCanvas.height);
                cropCtx.clearRect(x, y, w, h);
                cropCtx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);
                cropCtx.strokeStyle = "#00ffff"; cropCtx.lineWidth = 2; cropCtx.setLineDash([6, 3]);
                cropCtx.strokeRect(x, y, w, h); cropCtx.restore();
            }
        }

        function getImageCoordinates(x, y) {
            const drawWidth = cropCanvas.width * zoom; const drawHeight = cropCanvas.height * zoom;
            const offsetX = (cropCanvas.width - drawWidth) / 2; const offsetY = (cropCanvas.height - drawHeight) / 2;
            return { x: Math.max(0, Math.min(img.width, (x - offsetX) / drawWidth * img.width)), y: Math.max(0, Math.min(img.height, (y - offsetY) / drawHeight * img.height)) };
        }

        cropCanvas.addEventListener("pointerdown", event => {
            event.preventDefault(); const point = getPoint(event);
            selection = true; dragging = true; startX = point.x; startY = point.y; currentX = point.x; currentY = point.y;
            cropCanvas.setPointerCapture(event.pointerId); drawCropPreview();
        });
        cropCanvas.addEventListener("pointermove", event => {
            if (!dragging) return; event.preventDefault(); const point = getPoint(event);
            currentX = point.x; currentY = point.y; drawCropPreview();
        });
        function stopCropSelection() { dragging = false; }
        cropCanvas.addEventListener("pointerup", stopCropSelection);
        cropCanvas.addEventListener("pointercancel", stopCropSelection);

        zoomInput.oninput = () => {
            zoom = Number(zoomInput.value) / 100;
            const zoomValEl = document.getElementById("cropZoomValue");
            if (zoomValEl) zoomValEl.textContent = `${zoomInput.value}%`;
            selection = null; drawCropPreview();
        };

        document.getElementById("cropClearBtn").onclick = () => { selection = null; drawCropPreview(); };
        document.getElementById("cropCancelBtn").onclick = () => { cropModal.remove(); };

        document.getElementById("cropConfirmBtn").onclick = () => {
            if (!selection) { alert("حدد الجزء الذي تريد قصه أولاً."); return; }
            const left = Math.min(startX, currentX); const top = Math.min(startY, currentY);
            const width = Math.abs(currentX - startX); const height = Math.abs(currentY - startY);
            if (width < 5 || height < 5) { alert("مساحة التحديد صغيرة جداً."); return; }
            const p1 = getImageCoordinates(left, top); const p2 = getImageCoordinates(left + width, top + height);
            const sx = Math.max(0, Math.floor(Math.min(p1.x, p2.x))); const sy = Math.max(0, Math.floor(Math.min(p1.y, p2.y)));
            const sw = Math.min(img.width - sx, Math.ceil(Math.abs(p2.x - p1.x))); const sh = Math.min(img.height - sy, Math.ceil(Math.abs(p2.y - p1.y)));
            if (sw < 2 || sh < 2) { alert("تعذر إنشاء الجزء المحدد."); return; }

            const patchCanvas = document.createElement("canvas");
            patchCanvas.width = sw; patchCanvas.height = sh;
            patchCanvas.getContext("2d").drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

            const maskCanvas = document.createElement("canvas");
            maskCanvas.width = srcLayer.imgEl.width; maskCanvas.height = srcLayer.imgEl.height;
            const mctx = maskCanvas.getContext("2d");
            mctx.drawImage(srcLayer.imgEl, 0, 0);
            mctx.clearRect(sx, sy, sw, sh);
            const newImg = new Image();
            newImg.onload = () => {
                srcLayer.imgEl = newImg; srcLayer._cachedCanvas = null; renderCanvas();
            };
            newImg.src = maskCanvas.toDataURL();

            const patchImg = new Image();
            patchImg.onload = () => {
                saveHistory();
                const maxSize = 180; const ratio = Math.min(maxSize / sw, maxSize / sh, 1);
                const baseW = Math.round(sw * ratio); const baseH = Math.round(sh * ratio);
                layers.push({ id: Math.max(0, ...layers.map(l => l.id)) + 1, imgEl: patchImg, baseW, baseH, x: Math.round((canvas.width - baseW) / 2), y: Math.round((canvas.height - baseH) / 2), scale: 100, alpha: 100, brightness: srcLayer.brightness, contrast: srcLayer.contrast, feather: 0, angle: 0, shape: "rect", _cachedCanvas: null, _cacheKey: "" });
                activeIndex = layers.length - 1;
                renderLayerButtons(); syncControlsToActiveLayer(); renderCanvas(); cropModal.remove();
            };
            patchImg.onerror = () => { alert("تعذر تحميل الجزء المقصوص."); };
            patchImg.src = patchCanvas.toDataURL("image/png");
        };
        drawCropPreview();
    };

    function getCanvasCoords(clientX,clientY) {
        const rect = canvas.getBoundingClientRect();
        return { x:(clientX-rect.left)*(canvas.width/rect.width), y:(clientY-rect.top)*(canvas.height/rect.height) };
    }

    canvas.addEventListener("pointerdown",e => {
        const layer = layers[activeIndex]; if (!layer) return;
        saveHistory(); const pt = getCanvasCoords(e.clientX,e.clientY);
        isDraggingCanvas = true; dragStartX = pt.x; dragStartY = pt.y; origLayerX = layer.x; origLayerY = layer.y;
        if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch {} }
    });
    canvas.addEventListener("pointermove",e => {
        if (!isDraggingCanvas) return; const layer = layers[activeIndex]; if (!layer) return;
        const pt = getCanvasCoords(e.clientX,e.clientY);
        layer.x = Math.round(origLayerX+(pt.x-dragStartX)); layer.y = Math.round(origLayerY+(pt.y-dragStartY));
        ctrlX.value = layer.x; ctrlY.value = layer.y; controls.valX.textContent = layer.x; controls.valY.textContent = layer.y;
        renderCanvas();
    });
    const stopDragging = () => isDraggingCanvas = false;
    canvas.addEventListener("pointerup",stopDragging); canvas.addEventListener("pointercancel",stopDragging); canvas.addEventListener("pointerleave",stopDragging);

    const sliders = [
        ["ctrlX","x","valX"],["ctrlY","y","valY"],["ctrlScale","scale","valScale"],["ctrlAlpha","alpha","valAlpha"],["ctrlBrightness","brightness","valBrightness"],["ctrlContrast","contrast","valContrast"],["ctrlFeather","feather","valFeather"],["ctrlAngle","angle","valAngle"]
    ];
    sliders.forEach(([control,property,label]) => {
        const slider = controls[control];
        slider.addEventListener("pointerdown",saveHistory);
        slider.addEventListener("keydown",e => { if (["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home","End"].includes(e.key)) saveHistory(); });
        slider.oninput = () => {
            const layer = layers[activeIndex]; if (!layer) return;
            layer[property] = Number(slider.value); controls[label].textContent = slider.value; renderCanvas();
        };
    });

    shapeSelect.onchange = () => { if (!layers[activeIndex]) return; saveHistory(); layers[activeIndex].shape = shapeSelect.value; renderCanvas(); };
    document.getElementById("resetMergeBtn").onclick = () => initLayers(true);
    document.getElementById("bringFrontBtn").onclick = () => {
        if (activeIndex >= layers.length-1) return; saveHistory();
        const [item] = layers.splice(activeIndex,1); layers.push(item); activeIndex = layers.length-1;
        renderLayerButtons(); syncControlsToActiveLayer(); renderCanvas();
    };
    document.getElementById("sendBackBtn").onclick = () => {
        if (activeIndex <= 0) return; saveHistory();
        const [item] = layers.splice(activeIndex,1); layers.unshift(item); activeIndex = 0;
        renderLayerButtons(); syncControlsToActiveLayer(); renderCanvas();
    };

    const downloadBtn = document.getElementById("downloadMergedBtn");
    if (downloadBtn) { downloadBtn.addEventListener("pointerdown", () => { downloadBtn.href = exportCleanDataURL(); }); }

    document.getElementById("insertMergedBtn").onclick = () => {
        const finalUrl = exportCleanDataURL();
        if (targetBotElement) {
            const resultBox = document.createElement("div"); resultBox.style.cssText = "margin-top:10px;display:flex;flex-direction:column;gap:8px;";
            const outImg = document.createElement("img"); outImg.src = finalUrl; outImg.style.cssText = "max-width:100%;width:260px;border-radius:10px;border:1px solid #00ffff;";
            const dl = document.createElement("a"); dl.href = finalUrl; dl.download = "merged-photo.png"; dl.textContent = "⬇️ حفظ الصورة المدمجة"; dl.style.cssText = "color:#d4af37;font-weight:bold;text-decoration:none;font-size:.9em;";
            resultBox.appendChild(outImg); resultBox.appendChild(dl);
            targetBotElement.appendChild(resultBox); chatBox.scrollTop = chatBox.scrollHeight;
        }
        modal.remove();
    };

    document.getElementById("closeMergeModalBtn").onclick = () => modal.remove();
}
// تحميل الرسائل المحفوظة عند فتح الصفحة
window.addEventListener("DOMContentLoaded", () => {
    const history = JSON.parse(localStorage.getItem("chatHistory")) || [];
    history.forEach(msg => {
        const msgElement = document.createElement("div");
        msgElement.className = "message";
        msgElement.style.whiteSpace = "pre-line";
        if (msg.sender === "user") {
            msgElement.style.color = "#d4af37";
            msgElement.textContent = `أنت: ${msg.text} (${msg.time})`;
        } else {
            msgElement.style.color = "#00ffff";
            msgElement.textContent = `المساعد: ${msg.text} (${msg.time})`;
        }
        chatBox.appendChild(msgElement);
    });
    chatBox.scrollTop = chatBox.scrollHeight;
  const clearChatBtn = document.getElementById("clearChatBtn");
if (clearChatBtn) {
    clearChatBtn.addEventListener("click", () => {
        if (confirm("هل أنت متأكد من مسح المحادثة؟")) {
            chatBox.innerHTML = "";
            localStorage.removeItem("chatHistory");
        }
    });
}
});