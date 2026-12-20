import { GoogleGenAI } from "@google/genai";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_MODELS = [
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-3-flash-preview",
    "gemini-3.8-flash"
];
const REQUEST_TIMEOUT_MS = 10000;

export const getGeminiModel = () => process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;

export const getCandidateModels = () => {
    const ordered = [getGeminiModel(), ...FALLBACK_MODELS];
    return [...new Set(ordered.filter(Boolean))];
};

export const isAiConfigured = () => Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());

let customAiProvider = null;

/**
 * Allows deterministic test doubles in integration tests without hitting live external APIs.
 */
export const setAiProviderForTest = (provider) => {
    customAiProvider = provider;
};

const createExposedAiError = (status, message) => {
    const err = new Error(message);
    err.status = status;
    err.expose = true;
    return err;
};

const createClient = () => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
        throw createExposedAiError(503, "GEMINI_API_KEY is not configured on the server.");
    }
    return new GoogleGenAI({ apiKey });
};

const extractInteractionText = (interaction) => {
    if (typeof interaction?.output_text === "string" && interaction.output_text.trim()) {
        return interaction.output_text.trim();
    }
    if (Array.isArray(interaction?.steps)) {
        const parts = [];
        for (const step of interaction.steps) {
            if (step?.type === "model_output" && Array.isArray(step.content)) {
                for (const item of step.content) {
                    if (item?.type === "text" && typeof item.text === "string") {
                        parts.push(item.text);
                    }
                }
            }
        }
        return parts.join("").trim();
    }
    return "";
};

const parseJsonResponse = (rawText) => {
    const trimmed = (rawText || "").trim();
    const cleaned = trimmed
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();
    try {
        return JSON.parse(cleaned || "{}");
    } catch {
        throw createExposedAiError(502, "Gemini returned an unreadable meeting brief. Please try again.");
    }
};

const getErrorStatus = (err) => {
    if (typeof err?.status === "number") return err.status;
    if (typeof err?.statusCode === "number") return err.statusCode;
    const match = String(err?.message || "").match(/\b(401|403|404|429|500|502|503|504)\b/);
    return match ? Number(match[1]) : null;
};

const isRetryableModelError = (err) => {
    const status = getErrorStatus(err);
    const name = String(err?.name || "");
    const msg = String(err?.message || "");
    return (
        status === 404 ||
        status === 429 ||
        status === 500 ||
        status === 502 ||
        status === 503 ||
        status === 504 ||
        name === "TimeoutError" ||
        name === "AbortError" ||
        /timeout|timed out|high demand|service_unavailable|overloaded/i.test(msg)
    );
};

const toPublicAiError = (err) => {
    if (err?.expose && err?.status) return err;
    const status = getErrorStatus(err);
    const name = String(err?.name || "");
    const msg = String(err?.message || "");

    if (status === 401 || status === 403 || /api key|permission|unauthorized/i.test(msg)) {
        return createExposedAiError(
            502,
            "Gemini API key was rejected or lacks permission. Please verify GEMINI_API_KEY in your server environment."
        );
    }
    if (status === 429 || /quota|rate.?limit/i.test(msg)) {
        return createExposedAiError(
            429,
            "Gemini API rate limit or quota reached. Please wait a moment and try again."
        );
    }
    if (
        status === 503 ||
        status === 504 ||
        name === "TimeoutError" ||
        name === "AbortError" ||
        /timeout|timed out|high demand|service_unavailable/i.test(msg)
    ) {
        return createExposedAiError(
            503,
            "Gemini AI is temporarily busy or timed out. Please try again in a few seconds."
        );
    }
    if (status === 404) {
        return createExposedAiError(
            502,
            "Configured Gemini model is unavailable. Set GEMINI_MODEL to gemini-3.5-flash-lite."
        );
    }
    return createExposedAiError(502, "Unable to reach Gemini AI right now. Please try again.");
};

const runInteractionWithFallback = async (client, buildParams) => {
    const models = getCandidateModels();
    let lastError = null;

    for (const model of models) {
        try {
            const interaction = await client.interactions.create(buildParams(model), {
                timeout_ms: REQUEST_TIMEOUT_MS,
                retries: { strategy: "none" }
            });
            return { interaction, model };
        } catch (err) {
            lastError = err;
            console.warn(
                `Gemini model "${model}" failed (status=${getErrorStatus(err) ?? "n/a"}): ${String(err?.message || err).slice(0, 180)}`
            );
            if (!isRetryableModelError(err)) {
                break;
            }
        }
    }

    throw toPublicAiError(lastError);
};

const formatTranscriptForPrompt = (transcript = []) => {
    if (!Array.isArray(transcript) || transcript.length === 0) {
        return "(No spoken transcript or chat messages recorded yet.)";
    }
    return transcript
        .slice(-250)
        .map((entry) => {
            const tag = entry.source === "chat" ? "[Chat]" : "[Voice]";
            return `${tag} ${entry.speaker}: ${entry.text}`;
        })
        .join("\n");
};

const MEETING_BRIEF_SCHEMA = {
    type: "object",
    properties: {
        overview: {
            type: "string",
            description: "Concise 2-4 sentence executive summary of the meeting."
        },
        keyDecisions: {
            type: "array",
            items: { type: "string" },
            description: "Concrete decisions or agreements reached during the meeting."
        },
        actionItems: {
            type: "array",
            items: {
                type: "object",
                properties: {
                    owner: { type: "string", description: "Person responsible or Team" },
                    task: { type: "string", description: "Specific follow-up task" },
                    priority: { type: "string", enum: ["High", "Medium", "Low"] }
                },
                required: ["owner", "task", "priority"]
            },
            description: "Actionable follow-up items extracted from the meeting."
        },
        topics: {
            type: "array",
            items: { type: "string" },
            description: "Up to 5 short topic tags discussed."
        }
    },
    required: ["overview", "keyDecisions", "actionItems", "topics"]
};

export const generateMeetingBrief = async ({ title, participants, transcript }) => {
    if (customAiProvider?.generateMeetingBrief) {
        return customAiProvider.generateMeetingBrief({ title, participants, transcript });
    }

    const client = createClient();
    const transcriptText = formatTranscriptForPrompt(transcript);
    const participantLine = (participants || []).length > 0 ? participants.join(", ") : "Participants";

    const { interaction, model } = await runInteractionWithFallback(client, (candidateModel) => ({
        model: candidateModel,
        system_instruction:
            "You are CONFERA AI Executive Assistant. Produce accurate, factual corporate meeting notes grounded strictly in the provided transcript and chat log. Never invent facts or tasks that were not discussed.",
        input: `Meeting Title: ${title || "CONFERA Meeting"}\nParticipants: ${participantLine}\n\nTranscript & Chat Log:\n${transcriptText}`,
        response_format: {
            type: "text",
            mime_type: "application/json",
            schema: MEETING_BRIEF_SCHEMA
        }
    }));

    const parsed = parseJsonResponse(extractInteractionText(interaction));
    return {
        overview: typeof parsed.overview === "string" ? parsed.overview.trim() : "",
        keyDecisions: Array.isArray(parsed.keyDecisions)
            ? parsed.keyDecisions.filter((d) => typeof d === "string" && d.trim())
            : [],
        actionItems: Array.isArray(parsed.actionItems)
            ? parsed.actionItems
                .filter((a) => a && typeof a.task === "string" && a.task.trim())
                .map((a) => ({
                    owner: typeof a.owner === "string" && a.owner.trim() ? a.owner.trim() : "Team",
                    task: a.task.trim(),
                    priority: ["High", "Medium", "Low"].includes(a.priority) ? a.priority : "Medium"
                }))
            : [],
        topics: Array.isArray(parsed.topics)
            ? parsed.topics.filter((t) => typeof t === "string" && t.trim()).slice(0, 6)
            : [],
        model
    };
};

export const askMeetingCopilot = async ({ title, participants, transcript, question }) => {
    if (customAiProvider?.askMeetingCopilot) {
        return customAiProvider.askMeetingCopilot({ title, participants, transcript, question });
    }

    const client = createClient();
    const transcriptText = formatTranscriptForPrompt(transcript);
    const participantLine = (participants || []).length > 0 ? participants.join(", ") : "Participants";

    const { interaction, model } = await runInteractionWithFallback(client, (candidateModel) => ({
        model: candidateModel,
        system_instruction:
            "You are CONFERA AI Copilot inside a live corporate meeting. Answer concisely and clearly using ONLY the provided meeting transcript and chat log. If something was not mentioned in the log, state that clearly.",
        input: `Meeting Title: ${title || "CONFERA Meeting"}\nParticipants: ${participantLine}\n\nTranscript & Chat Log:\n${transcriptText}\n\nUser Question: ${question}`,
        generation_config: {
            max_output_tokens: 600
        }
    }));

    return {
        answer: extractInteractionText(interaction) || "No response generated.",
        model
    };
};
