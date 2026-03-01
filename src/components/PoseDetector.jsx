import React, { useRef, useEffect } from 'react';
import Webcam from 'react-webcam';
import { drawConnectors, drawLandmarks } from '@mediapipe/drawing_utils';
import { POSE_CONNECTIONS } from '@mediapipe/pose';
import { HAND_CONNECTIONS } from '@mediapipe/hands';
import { useMediaPipePose } from '../hooks/useMediaPipePose';
import './PoseDetector.css';

// Body-only connections (exclude face landmarks 0-10)
const BODY_CONNECTIONS = POSE_CONNECTIONS.filter(
    ([a, b]) => a > 10 && b > 10
);

export function PoseDetector({ onLandmarks, onHandLandmarks }) {
    const webcamRef = useRef(null);
    const canvasRef = useRef(null);
    const { landmarks, handLandmarks, isReady } = useMediaPipePose(webcamRef);

    useEffect(() => {
        if (onLandmarks) onLandmarks(landmarks);
        if (onHandLandmarks) onHandLandmarks(handLandmarks);

        if (canvasRef.current && webcamRef.current) {
            const canvasCtx = canvasRef.current.getContext('2d');
            const videoWidth = webcamRef.current.video.videoWidth;
            const videoHeight = webcamRef.current.video.videoHeight;

            canvasRef.current.width = videoWidth;
            canvasRef.current.height = videoHeight;

            canvasCtx.save();
            canvasCtx.clearRect(0, 0, videoWidth, videoHeight);

            // Mirror the canvas to match the mirrored video feed
            canvasCtx.scale(-1, 1);
            canvasCtx.translate(-videoWidth, 0);

            // Draw BODY skeleton (no face landmarks)
            if (landmarks) {
                const bodyLandmarks = landmarks.map((lm, i) =>
                    i > 10 ? lm : { ...lm, visibility: 0 }
                );

                drawConnectors(canvasCtx, bodyLandmarks, BODY_CONNECTIONS, {
                    color: '#ffffff',
                    lineWidth: 4
                });
                drawLandmarks(canvasCtx, bodyLandmarks.filter((_, i) => i > 10), {
                    color: '#ec4899',
                    lineWidth: 2,
                    radius: 5
                });
            }

            // Draw HAND skeletons (fingers!)
            if (handLandmarks) {
                for (const hand of handLandmarks) {
                    drawConnectors(canvasCtx, hand, HAND_CONNECTIONS, {
                        color: '#06b6d4',
                        lineWidth: 3
                    });
                    drawLandmarks(canvasCtx, hand, {
                        color: '#facc15',
                        lineWidth: 1,
                        radius: 3
                    });
                }
            }

            canvasCtx.restore();
        }
    }, [landmarks, handLandmarks, onLandmarks, onHandLandmarks]);

    return (
        <div className="pose-detector-container glass-panel">
            {!isReady && (
                <div className="loading-overlay">
                    <div className="spinner"></div>
                    <p>Initializing AI Model...</p>
                </div>
            )}

            <Webcam
                ref={webcamRef}
                audio={false}
                className="video-feed"
                videoConstraints={{ width: 1280, height: 720, facingMode: "user" }}
            />
            <canvas ref={canvasRef} className="canvas-overlay" />
        </div>
    );
}
