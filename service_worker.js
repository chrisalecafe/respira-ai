import { anonymize } from "./lib/anonymize.js";
import { sha256 } from "./lib/hash.js";
import { getCache, setCache } from "./lib/caching.js";

async function ibmAnalyzeText(rawText) {
    const { ibmApiKey, ibmUrl, anon = true } = await chrome.storage.sync.get(["ibmApiKey", "ibmUrl", "anon"]);
    if (!ibmApiKey || !ibmUrl) throw new Error("Configura IBM NLU en Opciones.");
    const text = anon ? anonymize(rawText) : rawText;

    const res = await fetch(`${ibmUrl}/v1/analyze?version=2022-04-07`, {
        method: "POST",
        headers: {
            "Authorization": "Basic " + btoa("apikey:" + ibmApiKey),
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ text, features: { sentiment: {}, emotion: {} }, language: "es" })
    });
    if (!res.ok) throw new Error(`IBM NLU ${res.status}`);
    const data = await res.json();
    return {
        score: data?.sentiment?.document?.score ?? 0,
        emotions: data?.emotion?.document?.emotion ?? {}
    };
}

function labelFrom(score, emo) {
    const dom = Object.entries(emo).sort((a, b) => b[1] - a[1])[0]?.[0];
    if (score <= -0.5) return dom ? `Negativo/${dom}` : "Negativo";
    if (score >= 0.5) return dom ? `Positivo/${dom}` : "Positivo";
    return dom ? `Neutro/${dom}` : "Neutro";
}
function tipFor(score, emo) {
    const dom = Object.entries(emo).sort((a, b) => b[1] - a[1])[0]?.[0] || "";
    if (dom === "anger") return "Pausa 10s. Valida intención antes de responder.";
    if (dom === "fear") return "Aclara riesgos/alcance y fija hora de respuesta.";
    if (dom === "sadness") return "Pide un ejemplo y propone un pequeño siguiente paso.";
    if (dom === "disgust") return "Reenfoca en hechos y objetivo común.";
    if (dom === "joy") return "Confirma acuerdos y próximo paso en 1 línea.";
    if (score <= -0.5) return "Preguntar para aclarar reduce conflictos.";
    return "Haz una pregunta para reducir ambigüedad.";
}

async function coachWithGemini(input, analysis) {
    const { geminiApiKey, anon = true, useCoach = true } = await chrome.storage.sync.get(["geminiApiKey", "anon", "useCoach"]);
    if (!useCoach) {
        // Recomendación local minimal si el coach está desactivado
        return {
            label: labelFrom(analysis.score, analysis.emotions),
            tip: tipFor(analysis.score, analysis.emotions),
            tono_sugerido: "calmo y colaborativo",
            nivel_riesgo: analysis.score <= -0.5 ? "medio" : "bajo",
            respuesta_modelo: analysis.score <= -0.5
                ? "Quiero asegurarme de entender bien. ¿Podrías detallar qué esperas y para cuándo?"
                : "Quedo atento; propongo enviar un resumen y próximos pasos."
        };
    }
    if (!geminiApiKey) throw new Error("Configura Gemini API Key en Opciones.");

    const system = `Eres un coach de comunicación no violenta. Devuelve JSON con:
  label, tip (1-2 frases), tono_sugerido (1 palabra), nivel_riesgo (alto|medio|bajo),
  respuesta_modelo (<=2 líneas). Español neutro. Sin datos personales.`;

    const user = `Texto: "${anon ? anonymize(input) : input}"
Sentimiento: ${analysis.score.toFixed(2)} (−1..+1)
Emociones: ${JSON.stringify(analysis.emotions)}
Contexto: chat laboral breve. Da consejo accionable.`;

    const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiApiKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: system + "\n---\n" + user }] }],
            generationConfig: { responseMimeType: "application/json" }
        })
    });
    if (!resp.ok) throw new Error(`Gemini ${resp.status}`);
    const data = await resp.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    try { return JSON.parse(text); }
    catch { return { label: labelFrom(analysis.score, analysis.emotions), tip: tipFor(analysis.score, analysis.emotions) }; }
}

// Orquestación
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg.type !== "ANALYZE_TEXT" && msg.type !== "ANALYZE_PAGE") return;

    (async () => {
        const { enabled = true } = await chrome.storage.sync.get(["enabled"]);
        if (!enabled) return sendResponse({ error: "disabled" });

        if (msg.type === "ANALYZE_TEXT") {
            const key = await sha256(msg.text);
            const cached = await getCache(key);
            if (cached) return sendResponse(cached);

            let out;
            try {
                const a = await ibmAnalyzeText(msg.text);
                const rec = await coachWithGemini(msg.text, a);
                out = { score: a.score, emotions: a.emotions, rec };
            } catch (e) {
                out = {
                    score: 0, emotions: {},
                    rec: { label: "Neutro", tip: "Haz una pregunta para aclarar.", tono_sugerido: "calmo", nivel_riesgo: "bajo", respuesta_modelo: "¿Podrías aclarar objetivo y plazo?" },
                    error: e.message
                };
            }
            await setCache(key, out);
            return sendResponse(out);
        }

        // === ANALYZE_PAGE ===
        const text = (msg.text || "").trim();
        if (!text) return sendResponse({ error: "empty_page" });

        // Divide en trozos seguros (IBM NLU acepta textos moderados; usamos ~3500 chars)
        const chunks = splitText(text, 3500);
        const results = [];
        for (const ch of chunks) {
            try {
                const a = await ibmAnalyzeText(ch);
                results.push({ len: ch.length, ...a });
            } catch (e) {
                // si una parte falla, continúa con las otras
            }
        }
        if (!results.length) {
            return sendResponse({ error: "no_results" });
        }

        // Agregación ponderada por longitud
        const totalLen = results.reduce((s, r) => s + r.len, 0);
        const aggScore = results.reduce((s, r) => s + r.score * r.len, 0) / totalLen;
        const keys = Object.keys(results[0].emotions || { joy: 0, fear: 0, anger: 0, disgust: 0, sadness: 0 });
        const aggEmo = {};
        for (const k of keys) {
            aggEmo[k] = results.reduce((s, r) => s + (r.emotions?.[k] || 0) * r.len, 0) / totalLen;
        }

        let out;
        try {
            const rec = await coachWithGemini(text.slice(0, 8000), { score: aggScore, emotions: aggEmo });
            out = { score: aggScore, emotions: aggEmo, rec, chunks: results.length };
        } catch (e) {
            out = {
                score: aggScore, emotions: aggEmo, chunks: results.length,
                rec: { label: labelFrom(aggScore, aggEmo), tip: tipFor(aggScore, aggEmo), tono_sugerido: "calmo", nivel_riesgo: aggScore <= -0.5 ? "medio" : "bajo" }
            };
        }
        return sendResponse(out);
    })();

    return true; // async
});

// util: dividir en trozos legibles
function splitText(t, max = 3500) {
    const chunks = [];
    let cur = "";
    for (const para of t.split(/\n{2,}/)) {
        if ((cur + "\n\n" + para).length > max && cur) {
            chunks.push(cur);
            cur = para;
        } else {
            cur = cur ? cur + "\n\n" + para : para;
        }
    }
    if (cur) chunks.push(cur);
    return chunks;
}