import { useState, useRef, useCallback } from "react";

const GROQ_API_URL = "https://api.groq.com/openai/v1/audio/transcriptions";

interface UseWhisperSTT {
    isRecording: boolean;
    isTranscribing: boolean;
    transcript: string;
    startRecording: () => void;
    stopRecording: () => void;
    resetTranscript: () => void;
}

export const useWhisperSTT = (): UseWhisperSTT => {
    const [isRecording, setIsRecording] = useState(false);
    const [isTranscribing, setIsTranscribing] = useState(false);
    const [transcript, setTranscript] = useState("");
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const chunksRef = useRef<Blob[]>([]);
    const streamRef = useRef<MediaStream | null>(null);

    const startRecording = useCallback(async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                    channelCount: 1,
                    sampleRate: { ideal: 16000 },
                },
            });
            streamRef.current = stream;

            // Use opus codec for best quality
            const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
                ? "audio/webm;codecs=opus"
                : MediaRecorder.isTypeSupported("audio/webm")
                    ? "audio/webm"
                    : "";

            const options: MediaRecorderOptions = {
                ...(mimeType ? { mimeType } : {}),
                audioBitsPerSecond: 256000, // Higher bitrate = more detail for Whisper
            };
            const mediaRecorder = new MediaRecorder(stream, options);
            mediaRecorderRef.current = mediaRecorder;
            chunksRef.current = [];

            mediaRecorder.ondataavailable = (e) => {
                if (e.data.size > 0) {
                    chunksRef.current.push(e.data);
                }
            };

            mediaRecorder.onstop = async () => {
                const recordedMime = mediaRecorder.mimeType || "audio/webm";
                const audioBlob = new Blob(chunksRef.current, { type: recordedMime });

                console.log("[WhisperSTT] Recording stopped:", {
                    size: `${(audioBlob.size / 1024).toFixed(1)} KB`,
                    type: recordedMime,
                    chunks: chunksRef.current.length,
                });

                // Only transcribe if we have actual audio data
                if (audioBlob.size > 1000) {
                    await transcribeAudio(audioBlob, recordedMime);
                } else {
                    console.warn("[WhisperSTT] Audio too small, skipping transcription");
                }

                // Release mic
                streamRef.current?.getTracks().forEach((t) => t.stop());
                streamRef.current = null;
            };

            // 1000ms chunks (less fragmentation = better quality)
            mediaRecorder.start(1000);
            setIsRecording(true);
            console.log("[WhisperSTT] Recording started");
        } catch (error) {
            console.error("[WhisperSTT] Error starting recording:", error);
        }
    }, []);

    const stopRecording = useCallback(() => {
        if (
            mediaRecorderRef.current &&
            mediaRecorderRef.current.state !== "inactive"
        ) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
            console.log("[WhisperSTT] Recording stopped by user");
        }
    }, []);

    const resetTranscript = useCallback(() => {
        setTranscript("");
    }, []);

    const transcribeAudio = async (blob: Blob, mimeType: string) => {
        setIsTranscribing(true);
        try {
            const apiKey = import.meta.env.VITE_GROQ_API_KEY;
            if (!apiKey) {
                console.error("[WhisperSTT] Missing VITE_GROQ_API_KEY");
                setTranscript("[Error: Missing API key. Please add VITE_GROQ_API_KEY to .env]");
                return;
            }

            const ext = mimeType.includes("webm") ? "webm"
                : mimeType.includes("ogg") ? "ogg"
                    : mimeType.includes("mp4") ? "mp4"
                        : "webm";

            const formData = new FormData();
            formData.append("file", blob, `recording.${ext}`);
            // whisper-large-v3-turbo is optimized for better accuracy + speed
            formData.append("model", "whisper-large-v3-turbo");
            formData.append("language", "en");
            formData.append("response_format", "verbose_json");
            formData.append("temperature", "0.0");
            // Extended vocabulary hints for better domain recognition
            formData.append("prompt",
                "React, JavaScript, TypeScript, Node.js, API, REST, GraphQL, database, SQL, MongoDB, " +
                "HTML, CSS, Python, Java, algorithm, data structure, component, framework, deployment, " +
                "AWS, Docker, Kubernetes, CI/CD, Git, agile, scrum, microservices, authentication, " +
                "Redux, hooks, state management, responsive design, testing, debugging"
            );

            console.log("[WhisperSTT] Sending to Groq API...", {
                fileSize: `${(blob.size / 1024).toFixed(1)} KB`,
                format: ext,
            });

            const response = await fetch(GROQ_API_URL, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${apiKey}`,
                },
                body: formData,
            });

            if (!response.ok) {
                let errorMsg = `HTTP ${response.status}`;
                try {
                    const errorData = await response.json();
                    errorMsg = errorData.error?.message || errorMsg;
                    console.error("[WhisperSTT] API error:", errorData);
                } catch {
                    console.error("[WhisperSTT] API error (non-JSON):", response.statusText);
                }
                setTranscript(`[Transcription error: ${errorMsg}]`);
                return;
            }

            const data = await response.json();
            console.log("[WhisperSTT] API response:", data);

            // Use segment-level data to filter out hallucinations
            let finalText = "";
            if (data.segments && data.segments.length > 0) {
                // Filter out segments that are noise/hallucinations
                // - no_speech_prob > 0.7: likely silence or background noise
                // - compression_ratio > 2.4: repetitive hallucinated text
                // - avg_logprob < -1.0: very low confidence transcription
                const validSegments = data.segments.filter(
                    (seg: { no_speech_prob: number; text: string; compression_ratio?: number; avg_logprob?: number }) => {
                        const hasText = seg.text.trim().length > 0;
                        const isSpeech = seg.no_speech_prob < 0.7;
                        const notRepetitive = !seg.compression_ratio || seg.compression_ratio < 2.4;
                        const hasConfidence = !seg.avg_logprob || seg.avg_logprob > -1.0;
                        return hasText && isSpeech && notRepetitive && hasConfidence;
                    }
                );
                finalText = validSegments
                    .map((seg: { text: string }) => seg.text.trim())
                    .join(" ")
                    .trim();

                console.log("[WhisperSTT] Segments:", {
                    total: data.segments.length,
                    valid: validSegments.length,
                    filtered: data.segments.length - validSegments.length,
                });
            }

            // Fallback to full text if segment filtering removed everything
            if (!finalText && data.text) {
                finalText = data.text.trim();
            }

            // Detect prompt echo — if result looks like our prompt, discard it
            const promptPhrases = [
                "interview react javascript",
                "typescript node",
                "transcribe the speech",
                "accurately word by word",
                "mock interview",
                "software engineering",
                "rest, graphql, database",
            ];
            const lowerText = finalText.toLowerCase();
            const isPromptEcho = promptPhrases.some((phrase) => lowerText.includes(phrase))
                && finalText.length < 120;

            if (isPromptEcho) {
                console.warn("[WhisperSTT] Detected prompt echo, discarding:", finalText);
                setTranscript("[No speech detected. Please speak louder and try again.]");
                return;
            }

            if (finalText.length > 0) {
                setTranscript(finalText);
                console.log("[WhisperSTT] Transcript set:", finalText.substring(0, 100));
            } else {
                console.warn("[WhisperSTT] Empty transcript");
                setTranscript("[No speech detected. Please try recording again.]");
            }
        } catch (error) {
            console.error("[WhisperSTT] Transcription error:", error);
            setTranscript(`[Transcription failed: ${error instanceof Error ? error.message : "Unknown error"}]`);
        } finally {
            setIsTranscribing(false);
        }
    };

    return {
        isRecording,
        isTranscribing,
        transcript,
        startRecording,
        stopRecording,
        resetTranscript,
    };
};
