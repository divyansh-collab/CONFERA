import { GoogleGenAI } from "@google/genai";

const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";

export const getGeminiModel = () => process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;

export const isAiConfigured = () => Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());

let customAiProvider = null;

/**
 * Allows deterministic test doubles in integration tests without hitting live external APIs.
 */
export const setAiProviderForTest = (provider) => {
    customAiProvider = provider;
};

const createClient = () => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
        const err = new Error("GEMINI_API_KEY is not configured on the server.");
        err.status = 503;
        throw err;
    }
    return new GoogleGenAI({ apiKey });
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
    const model = getGeminiModel();
    const transcriptText = formatTranscriptForPrompt(transcript);
    const participantLine = (participants || []).length > 0 ? participants.join(", ") : "Participants";

    const interaction = await client.interactions.create({
        model,
        system_instruction:
            "You are CONFERA AI Executive Assistant. Produce accurate, factual corporate meeting notes grounded strictly in the provided transcript and chat log. Never invent facts or tasks that were not discussed.",
        input: `Meeting Title: ${title || "CONFERA Meeting"}\nParticipants: ${participantLine}\n\nTranscript & Chat Log:\n${transcriptText}`,
        response_format: {
            type: "text",
            mime_type: "application/json",
            schema: MEETING_BRIEF_SCHEMA
        }
    });

    const parsed = JSON.parse(interaction.output_text || "{}");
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
    const model = getGeminiModel();
    const transcriptText = formatTranscriptForPrompt(transcript);
    const participantLine = (participants || []).length > 0 ? participants.join(", ") : "Participants";

    const interaction = await client.interactions.create({
        model,
        system_instruction:
            "You are CONFERA AI Copilot inside a live corporate meeting. Answer concisely and clearly using ONLY the provided meeting transcript and chat log. If something was not mentioned in the log, state that clearly.",
        input: `Meeting Title: ${title || "CONFERA Meeting"}\nParticipants: ${participantLine}\n\nTranscript & Chat Log:\n${transcriptText}\n\nUser Question: ${question}`,
        generation_config: {
            max_output_tokens: 600
        }
    });

    return {
        answer: (interaction.output_text || "").trim() || "No response generated.",
        model
    };
};
