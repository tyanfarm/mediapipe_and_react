import { Pose } from '@mediapipe/pose';
import { Hands } from '@mediapipe/hands';

/**
 * Extracts MediaPipe pose AND hand landmarks from a static HTMLImageElement.
 * 
 * @param {HTMLImageElement} imageElement - The loaded image element
 * @returns {Promise<{poseLandmarks: Array, handLandmarks: Array}>} 
 */
export async function extractLandmarksFromImage(imageElement) {
    const poseLandmarks = await extractPoseLandmarks(imageElement);
    const handLandmarks = await extractHandLandmarks(imageElement);

    if (!poseLandmarks && !handLandmarks) return null;

    return {
        poseLandmarks: poseLandmarks || null,
        handLandmarks: handLandmarks || null
    };
}

function extractPoseLandmarks(imageElement) {
    return new Promise((resolve, reject) => {
        try {
            const pose = new Pose({
                locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`
            });

            pose.setOptions({
                modelComplexity: 2,
                smoothLandmarks: false,
                enableSegmentation: false,
                smoothSegmentation: false,
                minDetectionConfidence: 0.5,
                minTrackingConfidence: 0.5
            });

            pose.onResults((results) => {
                pose.close();
                resolve(results.poseLandmarks || null);
            });

            pose.send({ image: imageElement }).catch(err => {
                pose.close();
                reject(err);
            });
        } catch (error) {
            reject(error);
        }
    });
}

function extractHandLandmarks(imageElement) {
    return new Promise((resolve, reject) => {
        try {
            const hands = new Hands({
                locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
            });

            hands.setOptions({
                maxNumHands: 2,
                modelComplexity: 1,
                minDetectionConfidence: 0.5,
                minTrackingConfidence: 0.5
            });

            hands.onResults((results) => {
                hands.close();
                if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
                    resolve(results.multiHandLandmarks);
                } else {
                    resolve(null);
                }
            });

            hands.send({ image: imageElement }).catch(err => {
                hands.close();
                reject(err);
            });
        } catch (error) {
            reject(error);
        }
    });
}
