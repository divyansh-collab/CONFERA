const MEDIAPIPE_BUNDLE_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/vision_bundle.mjs';
const MEDIAPIPE_WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const SELFIE_MODEL_URL =
    'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';

let segmenterPromise = null;
let cachedInvertMask = null;

const getImageSegmenter = async () => {
    if (segmenterPromise) return segmenterPromise;

    segmenterPromise = (async () => {
        // Load browser-native ESM bundle directly so webpack skips parsing Emscripten's dynamic imports & missing .map
        const { FilesetResolver, ImageSegmenter } = await import(/* webpackIgnore: true */ MEDIAPIPE_BUNDLE_URL);
        const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);

        const buildOptions = (delegate) => ({
            baseOptions: {
                modelAssetPath: SELFIE_MODEL_URL,
                delegate
            },
            runningMode: 'VIDEO',
            outputCategoryMask: false,
            outputConfidenceMasks: true
        });

        let segmenter;
        try {
            segmenter = await ImageSegmenter.createFromOptions(vision, buildOptions('GPU'));
        } catch (gpuErr) {
            segmenter = await ImageSegmenter.createFromOptions(vision, buildOptions('CPU'));
        }

        const labels = segmenter.getLabels?.() || [];
        cachedInvertMask = labels[0]?.toLowerCase() === 'background';
        return segmenter;
    })().catch((err) => {
        segmenterPromise = null;
        throw err;
    });

    return segmenterPromise;
};

/**
 * Starts a local MediaPipe selfie-segmentation background blur processor on a raw camera track.
 * Returns { stream, track, setBlurPx(px), stop() }.
 */
export const createBlurredCameraPipeline = async (rawCameraTrack, initialBlurPx = 12) => {
    const segmenter = await getImageSegmenter();

    const hiddenVideo = document.createElement('video');
    hiddenVideo.muted = true;
    hiddenVideo.playsInline = true;
    hiddenVideo.autoplay = true;
    hiddenVideo.srcObject = new MediaStream([rawCameraTrack]);
    await hiddenVideo.play();

    const settings = rawCameraTrack.getSettings?.() || {};
    const width = settings.width && settings.width > 0 ? Math.min(settings.width, 960) : 640;
    const height = settings.height && settings.height > 0 ? Math.min(settings.height, 540) : 360;

    const outputCanvas = document.createElement('canvas');
    outputCanvas.width = width;
    outputCanvas.height = height;
    const outCtx = outputCanvas.getContext('2d');

    const personCanvas = document.createElement('canvas');
    personCanvas.width = width;
    personCanvas.height = height;
    const personCtx = personCanvas.getContext('2d');

    const maskCanvas = document.createElement('canvas');
    let maskCtx = null;
    let maskImageData = null;

    let blurPx = initialBlurPx;
    let stopped = false;
    let rafId = null;
    let lastProcessedMs = 0;

    const renderFrame = (nowMs) => {
        if (stopped) return;
        rafId = requestAnimationFrame(renderFrame);

        if (hiddenVideo.readyState < 2 || nowMs - lastProcessedMs < 40) {
            return;
        }
        lastProcessedMs = nowMs;

        const vw = hiddenVideo.videoWidth || width;
        const vh = hiddenVideo.videoHeight || height;
        if (outputCanvas.width !== vw || outputCanvas.height !== vh) {
            outputCanvas.width = vw;
            outputCanvas.height = vh;
            personCanvas.width = vw;
            personCanvas.height = vh;
        }

        let result = null;
        try {
            result = segmenter.segmentForVideo(hiddenVideo, performance.now());
            const mask = result?.confidenceMasks?.[0];

            if (!mask || !outCtx || !personCtx) {
                outCtx?.drawImage(hiddenVideo, 0, 0, vw, vh);
                return;
            }

            const mw = mask.width;
            const mh = mask.height;
            if (!maskCtx || maskCanvas.width !== mw || maskCanvas.height !== mh) {
                maskCanvas.width = mw;
                maskCanvas.height = mh;
                maskCtx = maskCanvas.getContext('2d');
                maskImageData = maskCtx.createImageData(mw, mh);
            }

            const floatData = mask.getAsFloat32Array();
            const rgba = maskImageData.data;
            const invert = Boolean(cachedInvertMask);

            for (let i = 0; i < floatData.length; i++) {
                const rawScore = invert ? 1 - floatData[i] : floatData[i];
                // Smooth alpha ramp around threshold for clean hair/shoulder edges
                const alpha = rawScore <= 0.35 ? 0 : rawScore >= 0.72 ? 255 : ((rawScore - 0.35) / 0.37) * 255;
                rgba[i * 4 + 3] = alpha;
            }
            maskCtx.putImageData(maskImageData, 0, 0);

            // 1. Cut sharp foreground person on personCanvas
            personCtx.clearRect(0, 0, vw, vh);
            personCtx.globalCompositeOperation = 'source-over';
            personCtx.drawImage(hiddenVideo, 0, 0, vw, vh);
            personCtx.globalCompositeOperation = 'destination-in';
            personCtx.drawImage(maskCanvas, 0, 0, vw, vh);
            personCtx.globalCompositeOperation = 'source-over';

            // 2. Draw blurred background on outputCanvas
            outCtx.save();
            if ('filter' in outCtx) {
                outCtx.filter = `blur(${blurPx}px)`;
                outCtx.drawImage(hiddenVideo, -12, -12, vw + 24, vh + 24);
                outCtx.filter = 'none';
            } else {
                outCtx.drawImage(hiddenVideo, 0, 0, vw, vh);
                outCtx.fillStyle = 'rgba(15, 23, 42, 0.55)';
                outCtx.fillRect(0, 0, vw, vh);
            }
            outCtx.restore();

            // 3. Composite sharp foreground person over blurred backdrop
            outCtx.drawImage(personCanvas, 0, 0, vw, vh);
        } catch (err) {
            outCtx?.drawImage(hiddenVideo, 0, 0, vw, vh);
        } finally {
            try {
                result?.close?.();
            } catch (e) {
                // ignore mask cleanup errors
            }
        }
    };

    rafId = requestAnimationFrame(renderFrame);

    const stream = outputCanvas.captureStream(24);
    const track = stream.getVideoTracks()[0];

    return {
        stream,
        track,
        setBlurPx: (nextPx) => {
            blurPx = nextPx;
        },
        stop: () => {
            stopped = true;
            if (rafId !== null) {
                cancelAnimationFrame(rafId);
                rafId = null;
            }
            try {
                hiddenVideo.pause();
                hiddenVideo.srcObject = null;
            } catch (e) {
                // ignore
            }
            try {
                track?.stop();
            } catch (e) {
                // ignore
            }
        }
    };
};
