
const express = require('express');
const cors = require('cors');
const path = require('path');

require('dotenv').config({
    path: path.join(__dirname, '.env')
});

const app = express();
const PORT = process.env.PORT || 3000;

// السماح باتصال واجهة المساعد بالخادم
app.use(cors());

// استقبال النصوص والصور المرفقة
app.use(express.json({ limit: '25mb' }));

// مفتاح Gemini محفوظ في ملف .env فقط
const API_KEY = (process.env.GEMINI_API_KEY || '').trim();

// النماذج النصية المسموح بها
const CHAT_MODELS = [
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-2.5-flash',
    'gemini-3.8-flash',
    'gemini-flash-latest'
];

// نماذج الصور المسموح بها
const IMAGE_MODELS = [
    'gemini-2.5-flash-image',
    'gemini-3.1-flash-image-preview'
];

// فحص اتصال الخادم
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        server: 'Almokhtaar Backend',
        keyConfigured: Boolean(API_KEY)
    });
});

// استقبال طلبات المساعد الذكي
app.post('/api/generate', async (req, res) => {
    try {
        if (!API_KEY) {
            return res.status(500).json({
                error: {
                    message: 'مفتاح Gemini غير موجود في ملف .env.'
                }
            });
        }

        const { model, contents } = req.body;

        if (!model || !Array.isArray(contents) || contents.length === 0) {
            return res.status(400).json({
                error: {
                    message: 'بيانات الطلب غير مكتملة.'
                }
            });
        }

        // التحقق من النموذج قبل الاتصال بجوجل
        const allowedModels = [
            ...CHAT_MODELS,
            ...IMAGE_MODELS
        ];

        if (!allowedModels.includes(model)) {
            return res.status(400).json({
                error: {
                    message: 'النموذج المطلوب غير موجود في قائمة النماذج المسموحة.'
                }
            });
        }

        const googleUrl =
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

        const googleResponse = await fetch(googleUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': API_KEY
            },
            body: JSON.stringify({
                contents,
                ...(req.body.generationConfig
                    ? { generationConfig: req.body.generationConfig }
                    : {}),
                ...(req.body.systemInstruction
                    ? { systemInstruction: req.body.systemInstruction }
                    : {})
            }),
            signal: AbortSignal.timeout(120000)
        });

        const responseText = await googleResponse.text();

        let data;

        try {
            data = JSON.parse(responseText);
        } catch {
            data = {
                error: {
                    message: 'استجابة غير مفهومة من خدمة Gemini.'
                }
            };
        }

        return res.status(googleResponse.status).json(data);

    } catch (error) {
        console.error('Gemini Server Error:', error.message);

        if (error.name === 'TimeoutError') {
            return res.status(504).json({
                error: {
                    message: 'انتهت مهلة الاتصال بخدمة Gemini.'
                }
            });
        }

        return res.status(500).json({
            error: {
                message: 'حدث خطأ داخل الخادم: ' + error.message
            }
        });
    }
});

// معالجة المسارات غير المعروفة
app.use((req, res) => {
    res.status(404).json({
        error: {
            message: 'المسار المطلوب غير موجود.'
        }
    });
});

// تشغيل الخادم
app.listen(PORT, () => {
    console.log('================================');
    console.log('Almokhtaar Backend is running');
    console.log(`Port: ${PORT}`);
    console.log(`API: http://localhost:${PORT}/api/generate`);
    console.log(`API Key: ${API_KEY ? 'Loaded successfully' : 'Missing!'}`);
    console.log('================================');
});
