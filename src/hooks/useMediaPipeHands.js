import { useEffect, useRef, useState } from 'react';
import { Hands } from '@mediapipe/hands';

export function useMediaPipeHands(videoRef) {
    const [handLandmarks, setHandLandmarks] = useState(null);
    const handsRef = useRef(null);
    const requestRef = useRef(null);

    useEffect(() => {
        handsRef.current = new Hands({
            locateFile: (file) => {
                return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
            }
        });

        handsRef.current.setOptions({
            maxNumHands: 2,
            modelComplexity: 1,
            minDetectionConfidence: 0.5,
            minTrackingConfidence: 0.5
        });

        handsRef.current.onResults((results) => {
            if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
                setHandLandmarks(results.multiHandLandmarks);
            } else {
                setHandLandmarks(null);
            }
        });

        let isComponentMounted = true;

        const detectHands = async () => {
            if (!isComponentMounted) return;

            if (videoRef.current && videoRef.current.video && videoRef.current.video.readyState >= 2) {
                try {
                    await handsRef.current.send({ image: videoRef.current.video });
                } catch (e) {
                    // Silently handle — hand detection is supplementary
                }
            }

            requestRef.current = requestAnimationFrame(detectHands);
        };

        detectHands();

        return () => {
            isComponentMounted = false;
            if (requestRef.current) {
                cancelAnimationFrame(requestRef.current);
            }
            if (handsRef.current) {
                handsRef.current.close();
            }
        };
    }, [videoRef]);

    return { handLandmarks };
}
