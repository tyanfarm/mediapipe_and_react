import { useEffect, useRef, useState } from 'react';
import { Pose } from '@mediapipe/pose';
import { Hands } from '@mediapipe/hands';

export function useMediaPipePose(videoRef) {
  const [landmarks, setLandmarks] = useState(null);
  const [handLandmarks, setHandLandmarks] = useState(null);
  const [isReady, setIsReady] = useState(false);
  const poseRef = useRef(null);
  const handsRef = useRef(null);
  const requestRef = useRef(null);

  useEffect(() => {
    let poseReady = false;
    let handsReady = false;

    // Setup Pose model
    poseRef.current = new Pose({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`
    });

    poseRef.current.setOptions({
      modelComplexity: 1,
      smoothLandmarks: true,
      enableSegmentation: false,
      smoothSegmentation: false,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5
    });

    poseRef.current.onResults((results) => {
      if (results.poseLandmarks) {
        setLandmarks(results.poseLandmarks);
      } else {
        setLandmarks(null);
      }
      if (!poseReady) {
        poseReady = true;
        checkReady();
      }
    });

    // Setup Hands model
    handsRef.current = new Hands({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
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
      if (!handsReady) {
        handsReady = true;
        checkReady();
      }
    });

    function checkReady() {
      if (poseReady && handsReady) {
        setIsReady(true);
      }
    }

    let isComponentMounted = true;
    let isProcessing = false;

    // Single unified loop — runs Pose first, then Hands sequentially
    const detectAll = async () => {
      if (!isComponentMounted) return;

      if (!isProcessing && videoRef.current && videoRef.current.video && videoRef.current.video.readyState >= 2) {
        isProcessing = true;
        const image = videoRef.current.video;

        try {
          await poseRef.current.send({ image });
        } catch (e) {
          // silently handle
        }

        try {
          await handsRef.current.send({ image });
        } catch (e) {
          // silently handle
        }

        isProcessing = false;
      }

      requestRef.current = requestAnimationFrame(detectAll);
    };

    detectAll();

    return () => {
      isComponentMounted = false;
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
      if (poseRef.current) poseRef.current.close();
      if (handsRef.current) handsRef.current.close();
    };
  }, [videoRef]);

  return { landmarks, handLandmarks, isReady };
}
