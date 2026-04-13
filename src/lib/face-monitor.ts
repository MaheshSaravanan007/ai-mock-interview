import { useEffect, useRef, useState, useCallback } from "react";
import {
    FilesetResolver,
    FaceLandmarker,
    PoseLandmarker,
} from "@mediapipe/tasks-vision";

/* ───────────── Types ───────────── */

export interface FaceMetrics {
    confidence: number;       // 0-100
    gaze: number;             // 0-100 (eye contact quality)
    posture: number;          // 0-100 (body posture)
    engagement: number;       // 0-100 (overall engagement)
    nervousness: number;      // 0-100 (higher = more nervous)
    dominantExpression: string;
}

/* ───────────── CDN paths ───────────── */

const VISION_WASM_CDN =
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/wasm";
const FACE_MODEL_CDN =
    "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
const POSE_MODEL_CDN =
    "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

/* ───────────── Singleton init ───────────── */

let faceLandmarker: FaceLandmarker | null = null;
let poseLandmarker: PoseLandmarker | null = null;
let modelsReady = false;
let modelsFailed = false;

const initModels = async (): Promise<boolean> => {
    if (modelsReady) return true;
    if (modelsFailed) return false;

    try {
        console.log("[MediaPipe] Loading WASM runtime…");
        const vision = await FilesetResolver.forVisionTasks(VISION_WASM_CDN);

        console.log("[MediaPipe] Creating FaceLandmarker…");
        faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: FACE_MODEL_CDN, delegate: "GPU" },
            runningMode: "VIDEO",
            numFaces: 1,
            outputFaceBlendshapes: true,
            outputFacialTransformationMatrixes: true,
        });

        console.log("[MediaPipe] Creating PoseLandmarker…");
        poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: POSE_MODEL_CDN, delegate: "GPU" },
            runningMode: "VIDEO",
            numPoses: 1,
        });

        modelsReady = true;
        console.log("[MediaPipe] All models ready ✓");
        return true;
    } catch (err) {
        console.error("[MediaPipe] Model init failed:", err);
        modelsFailed = true;
        return false;
    }
};

/* ───────────── Blendshape helpers ───────────── */

const getBlendshape = (
    blendshapes: { categories: { categoryName: string; score: number }[] }[],
    name: string
): number => {
    if (!blendshapes || blendshapes.length === 0) return 0;
    const match = blendshapes[0].categories.find(
        (c) => c.categoryName === name
    );
    return match ? match.score : 0;
};

const computeConfidence = (
    blendshapes: { categories: { categoryName: string; score: number }[] }[]
): { score: number; dominant: string } => {
    if (!blendshapes || blendshapes.length === 0)
        return { score: 50, dominant: "neutral" };

    const smile =
        (getBlendshape(blendshapes, "mouthSmileLeft") +
            getBlendshape(blendshapes, "mouthSmileRight")) /
        2;
    const frown =
        (getBlendshape(blendshapes, "mouthFrownLeft") +
            getBlendshape(blendshapes, "mouthFrownRight")) /
        2;
    const browDown =
        (getBlendshape(blendshapes, "browDownLeft") +
            getBlendshape(blendshapes, "browDownRight")) /
        2;
    const browInnerUp = getBlendshape(blendshapes, "browInnerUp");
    const eyeWide =
        (getBlendshape(blendshapes, "eyeWideLeft") +
            getBlendshape(blendshapes, "eyeWideRight")) /
        2;
    const jawOpen = getBlendshape(blendshapes, "jawOpen");
    const mouthDimple = 
        (getBlendshape(blendshapes, "mouthDimpleLeft") +
            getBlendshape(blendshapes, "mouthDimpleRight")) /
        2;

    // Start at a baseline of 60 to allow more upward dynamic range
    let score = 60;

    // Positive signals (+ max 40)
    // 1. Smiling (strongest signal of confidence/warmth)
    score += Math.min(25, smile * 100); 
    // 2. Alertness/Eye Contact Wide (shows energy and attentiveness)
    score += Math.min(10, eyeWide * 50); 
    // 3. Speaking/Engagement (jaw open or mouth dimpling implies active participation)
    score += Math.min(10, (jawOpen * 0.5 + mouthDimple * 0.5) * 50);

    // Negative signals (Subtracts points)
    // 1. Frowning (displeasure/lack of confidence)
    score -= Math.min(20, frown * 80);
    // 2. Brow Furrowing (confusion/intense staring)
    score -= Math.min(20, browDown * 60);
    // 3. Inner Brow Raising (often associated with worry/sadness/concern)
    score -= Math.min(15, browInnerUp * 50);

    // Determine dominant expression based on highest blendshape values
    let dominant = "neutral";
    if (smile > 0.3) dominant = "happy";
    else if (browDown > 0.3) dominant = "focused";
    else if (browInnerUp > 0.3) dominant = "concerned";
    else if (eyeWide > 0.3) dominant = "surprised";
    else if (jawOpen > 0.2) dominant = "speaking";

    return { score: Math.min(100, Math.max(0, score)), dominant };
};

const computeNervousness = (
    blendshapes: { categories: { categoryName: string; score: number }[] }[]
): number => {
    if (!blendshapes || blendshapes.length === 0) return 0;

    const lipPress =
        (getBlendshape(blendshapes, "mouthPressLeft") +
            getBlendshape(blendshapes, "mouthPressRight")) /
        2;
    const lipBite = getBlendshape(blendshapes, "mouthRollLower");
    const browInner = getBlendshape(blendshapes, "browInnerUp");
    const squint =
        (getBlendshape(blendshapes, "eyeSquintLeft") +
            getBlendshape(blendshapes, "eyeSquintRight")) /
        2;

    // These are continuous tension signals (unlike blinking which is momentary)
    const tension = lipPress * 0.4 + lipBite * 0.4 + browInner * 0.3 + squint * 0.2;
    
    // Scale up slightly to make it visible
    const score = tension * 150;
    return Math.min(100, Math.max(0, score));
};

/* ───────────── Gaze from transformation matrix ───────────── */

const computeGaze = (
    matrices: { data: number[] }[]
): number => {
    if (!matrices || matrices.length === 0) return 50;

    const m = matrices[0].data;
    // MediaPipe matrix is a 4x4 flat array, column-major.
    // m[0]=R00, m[1]=R10, m[2]=R20
    // m[4]=R01, m[5]=R11, m[6]=R21
    // m[8]=R02, m[9]=R12, m[10]=R22
    
    // Extract Euler angles mathematically correct way
    const pitch = Math.atan2(m[6], m[10]);
    const yaw = Math.atan2(-m[2], Math.hypot(m[6], m[10]));
    
    const yawDeg = Math.abs(yaw * (180 / Math.PI));
    const pitchDeg = Math.abs(pitch * (180 / Math.PI));

    // Allow a "deadzone" of ±10 degrees where eye contact is still considered 100%
    const yawPenalty = Math.max(0, yawDeg - 10) * 4;
    const pitchPenalty = Math.max(0, pitchDeg - 10) * 4;

    const gazeScore = 100 - yawPenalty - pitchPenalty;
    return Math.min(100, Math.max(0, gazeScore));
};

/* ───────────── Posture from pose landmarks ───────────── */

const computePosture = (
    landmarks: { x: number; y: number; z: number; visibility?: number }[][]
): number => {
    if (!landmarks || landmarks.length === 0) return 50;

    const pose = landmarks[0];
    // MediaPipe Pose: 11=left shoulder, 12=right shoulder, 0=nose
    const leftShoulder = pose[11];
    const rightShoulder = pose[12];
    const nose = pose[0];

    if (!leftShoulder || !rightShoulder || !nose) return 50;

    const shoulderWidth = Math.abs(rightShoulder.x - leftShoulder.x);
    if (shoulderWidth === 0) return 50;

    // 1. Shoulder Tilt (are they leaning to one side?)
    const shoulderTilt = Math.abs(leftShoulder.y - rightShoulder.y) / shoulderWidth;
    const tiltPenalty = Math.max(0, (shoulderTilt - 0.1) * 150);

    // 2. Head Shift (is head centered between shoulders?)
    const shoulderMidX = (leftShoulder.x + rightShoulder.x) / 2;
    const headShift = Math.abs(nose.x - shoulderMidX) / shoulderWidth;
    const shiftPenalty = Math.max(0, (headShift - 0.1) * 150);

    // 3. Neck Length/Slouching (distance from nose to shoulder line)
    // Note: y=0 is top of screen, y=1 is bottom. Shoulders > Nose.
    const shoulderMidY = (leftShoulder.y + rightShoulder.y) / 2;
    const neckLength = (shoulderMidY - nose.y) / shoulderWidth; 
    
    // Normal neckLength is usually >0.4. If it drops, they are slouching.
    const slouchPenalty = neckLength < 0.35 ? (0.35 - neckLength) * 300 : 0;

    const postureScore = 100 - tiltPenalty - shiftPenalty - slouchPenalty;
    return Math.min(100, Math.max(0, postureScore));
};

/* ───────────── React Hook ───────────── */

export const useFaceMonitor = (
    videoRef: React.RefObject<HTMLVideoElement | null>,
    isActive: boolean
) => {
    const [metrics, setMetrics] = useState<FaceMetrics>({
        confidence: 0,
        gaze: 0,
        posture: 0,
        engagement: 0,
        nervousness: 0,
        dominantExpression: "neutral",
    });
    const [isModelLoading, setIsModelLoading] = useState(true);
    const [hasModelError, setHasModelError] = useState(false);
    const rafRef = useRef<number | null>(null);

    // Smooth with exponential moving average
    const prev = useRef<FaceMetrics>({
        confidence: 50, gaze: 50, posture: 50,
        engagement: 50, nervousness: 0, dominantExpression: "neutral",
    });

    const smooth = (n: number, o: number, a = 0.35) => a * n + (1 - a) * o;

    /* ── Detection loop ── */
    const detect = useCallback(() => {
        const video = videoRef.current;
        if (!video || video.readyState < 2 || !faceLandmarker) {
            rafRef.current = requestAnimationFrame(detect);
            return;
        }

        const now = performance.now();

        // Face analysis
        const faceResult = faceLandmarker.detectForVideo(video, now);
        const blendshapes = faceResult.faceBlendshapes ?? [];
        
        // IF NO FACE DETECTED: Return 0 for everything immediately
        if (blendshapes.length === 0) {
            const emptyMetrics: FaceMetrics = {
                confidence: smooth(0, prev.current.confidence),
                gaze: smooth(0, prev.current.gaze),
                posture: smooth(0, prev.current.posture),
                engagement: smooth(0, prev.current.engagement),
                nervousness: smooth(0, prev.current.nervousness),
                dominantExpression: "none",
            };
            prev.current = emptyMetrics;
            setMetrics(emptyMetrics);
            rafRef.current = requestAnimationFrame(detect);
            return;
        }

        const matrices = faceResult.facialTransformationMatrixes ?? [];

        const { score: confScore, dominant } = computeConfidence(blendshapes);
        const gazeScore = computeGaze(matrices);
        const nervScore = computeNervousness(blendshapes);

        // Pose analysis
        let postureScore = 0; // Default to 0 if no pose detected (e.g. shoulders cut off)
        if (poseLandmarker) {
            const poseResult = poseLandmarker.detectForVideo(video, now);
            if (poseResult.landmarks && poseResult.landmarks.length > 0) {
                postureScore = computePosture(poseResult.landmarks);
            }
        }

        // Engagement = weighted combination
        const engagementScore =
            gazeScore * 0.4 + confScore * 0.3 + postureScore * 0.2 + (100 - nervScore) * 0.1;

        const smoothed: FaceMetrics = {
            confidence: smooth(confScore, prev.current.confidence),
            gaze: smooth(gazeScore, prev.current.gaze),
            posture: smooth(postureScore, prev.current.posture),
            engagement: smooth(engagementScore, prev.current.engagement),
            nervousness: smooth(nervScore, prev.current.nervousness),
            dominantExpression: dominant,
        };

        prev.current = smoothed;
        setMetrics(smoothed);

        rafRef.current = requestAnimationFrame(detect);
    }, [videoRef]);

    /* ── Init models ── */
    useEffect(() => {
        let cancelled = false;
        (async () => {
            setIsModelLoading(true);
            setHasModelError(false);
            const ok = await initModels();
            if (!cancelled) {
                setIsModelLoading(false);
                if (!ok) setHasModelError(true);
            }
        })();
        return () => { cancelled = true; };
    }, []);

    /* ── Start / stop detection loop ── */
    useEffect(() => {
        if (isActive && !isModelLoading && !hasModelError) {
            rafRef.current = requestAnimationFrame(detect);
        }
        return () => {
            if (rafRef.current) {
                cancelAnimationFrame(rafRef.current);
                rafRef.current = null;
            }
        };
    }, [isActive, isModelLoading, hasModelError, detect]);

    return { metrics, isModelLoading, hasModelError };
};
