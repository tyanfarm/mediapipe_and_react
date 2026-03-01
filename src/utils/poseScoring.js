export const TARGET_POSES = {
    T_POSE: {
        id: 'T_POSE',
        name: 'T-Pose',
        description: 'Stand straight with arms extended horizontally.',
    },
    RIGHT_HAND_UP: {
        id: 'RIGHT_HAND_UP',
        name: 'Right Hand Raised',
        description: 'Raise your right hand high above your head.',
    },
    LEFT_HAND_UP: {
        id: 'LEFT_HAND_UP',
        name: 'Left Hand Raised',
        description: 'Raise your left hand high above your head.',
    }
};

/**
 * Calculates a pose similarity score (0 to 100)
 * @param {Array} landmarks - The pose landmarks from MediaPipe
 * @param {string} targetPoseId - The ID of the target pose
 * @returns {number} Score from 0 to 100
 */
export function calculatePoseScore(landmarks, targetPoseId) {
    if (!landmarks || landmarks.length === 0) return 0;

    // MediaPipe Landmark Indices:
    // 11(Left Shoulder), 13(Left Elbow), 15(Left Wrist)
    // 12(Right Shoulder), 14(Right Elbow), 16(Right Wrist)
    const ls = landmarks[11], le = landmarks[13], lw = landmarks[15];
    const rs = landmarks[12], re = landmarks[14], rw = landmarks[16];

    // Visibility threshold to ensure the joints are somewhat visible
    const VIS_THRESH = 0.4;

    if (targetPoseId === 'T_POSE') {
        if ([ls, le, lw, rs, re, rw].some(j => !j || j.visibility < VIS_THRESH)) return 0;

        // Y-axis deviation from shoulder height
        const leftArmYDiff = Math.abs(ls.y - le.y) + Math.abs(ls.y - lw.y);
        const rightArmYDiff = Math.abs(rs.y - re.y) + Math.abs(rs.y - rw.y);

        const deviation = leftArmYDiff + rightArmYDiff;
        let score = 100 - (deviation * 150);

        return Math.max(0, Math.min(100, Math.round(score)));
    }

    if (targetPoseId === 'RIGHT_HAND_UP') {
        if ([rw, rs, ls, lw].some(j => !j || j.visibility < VIS_THRESH)) return 0;

        // Right wrist should be well above right shoulder (lower Y value)
        // Left wrist should be down

        // Left hand check (should be below shoulder)
        if (lw.y < ls.y) return 0; // If left hand is also up

        // Right hand check
        if (rw.y < rs.y - 0.2) return 100;

        let score = 100 - Math.abs(rw.y - rs.y) * 100;
        return Math.max(0, Math.min(100, Math.round(score)));
    }

    if (targetPoseId === 'LEFT_HAND_UP') {
        if ([lw, ls, rs, rw].some(j => !j || j.visibility < VIS_THRESH)) return 0;

        // Right hand check (should be below shoulder)
        if (rw.y < rs.y) return 0; // If right hand is also up

        if (lw.y < ls.y - 0.2) return 100;

        let score = 100 - Math.abs(lw.y - ls.y) * 100;
        return Math.max(0, Math.min(100, Math.round(score)));
    }

    return 0;
}

/**
 * Calculates a dynamic score by comparing two sets of landmarks (target vs live).
 * Uses cosine similarity on limb vectors to achieve translation/scale invariance.
 * 
 * @param {Array} liveLandmarks - The pose landmarks from the live webcam
 * @param {Array} targetLandmarks - The pose landmarks extracted from the uploaded image
 * @returns {number} Score from 0 to 100
 */
export function compareSkeletons(liveLandmarks, targetLandmarks) {
    if (!liveLandmarks || !targetLandmarks || liveLandmarks.length === 0 || targetLandmarks.length === 0) {
        return 0;
    }

    // MIRROR SWAP MAP: Because the webcam is displayed mirrored (CSS scaleX(-1)),
    // the user sees themselves like in a mirror. When they raise their RIGHT hand
    // to visually match the target image, MediaPipe detects it as their LEFT hand
    // in the raw feed. We swap left↔right indices so the comparison matches
    // what the user SEES on screen.
    const mirrorMap = {
        11: 12, 12: 11, // Shoulders
        13: 14, 14: 13, // Elbows
        15: 16, 16: 15, // Wrists
        23: 24, 24: 23, // Hips
        25: 26, 26: 25, // Knees
        27: 28, 28: 27, // Ankles
    };

    function getLiveLandmark(idx) {
        const mirroredIdx = mirrorMap[idx] !== undefined ? mirrorMap[idx] : idx;
        return liveLandmarks[mirroredIdx];
    }

    // Arm bones are CRITICAL — they define the pose and must be penalized if missing
    const armBones = [
        [11, 13], // Left Shoulder -> Left Elbow
        [13, 15], // Left Elbow -> Left Wrist
        [12, 14], // Right Shoulder -> Right Elbow
        [14, 16], // Right Elbow -> Right Wrist
    ];

    // Body bones are contextual — skip if not visible (depends on camera framing)
    const bodyBones = [
        [11, 23], // Left Shoulder -> Left Hip
        [12, 24], // Right Shoulder -> Right Hip
        [23, 25], // Left Hip -> Left Knee
        [25, 27], // Left Knee -> Left Ankle
        [24, 26], // Right Hip -> Right Knee
        [26, 28], // Right Knee -> Right Ankle
        [11, 12], // Left Shoulder -> Right Shoulder
        [23, 24], // Left Hip -> Right Hip
    ];

    const LIVE_VIS_THRESH = 0.3;
    const TARGET_VIS_THRESH = 0.1;

    let totalSimilarity = 0;
    let validBones = 0;

    function processBone(startIdx, endIdx, isCritical) {
        // Use mirror-swapped indices for live landmarks
        const liveStart = getLiveLandmark(startIdx);
        const liveEnd = getLiveLandmark(endIdx);
        const targetStart = targetLandmarks[startIdx];
        const targetEnd = targetLandmarks[endIdx];

        // Only count bones that are visible in the target image
        const targetVisible = targetStart.visibility > TARGET_VIS_THRESH && targetEnd.visibility > TARGET_VIS_THRESH;
        if (!targetVisible) return;

        const liveVisible = liveStart.visibility > LIVE_VIS_THRESH && liveEnd.visibility > LIVE_VIS_THRESH;

        if (!liveVisible) {
            if (isCritical) {
                validBones++;
                // 0 similarity contribution = penalty
            }
            return;
        }

        validBones++;

        const liveVec = {
            x: liveEnd.x - liveStart.x,
            y: liveEnd.y - liveStart.y
        };

        const targetVec = {
            x: targetEnd.x - targetStart.x,
            y: targetEnd.y - targetStart.y
        };

        const liveMag = Math.sqrt(liveVec.x * liveVec.x + liveVec.y * liveVec.y);
        const targetMag = Math.sqrt(targetVec.x * targetVec.x + targetVec.y * targetVec.y);

        if (liveMag > 0 && targetMag > 0) {
            const dotProduct = (liveVec.x * targetVec.x) + (liveVec.y * targetVec.y);
            const cosSim = dotProduct / (liveMag * targetMag);
            const normalizedSim = (cosSim + 1) / 2;
            totalSimilarity += normalizedSim;
        }
    }

    // Process arm bones (critical — penalize if missing)
    for (const [s, e] of armBones) {
        processBone(s, e, true);
    }

    // Process body bones (contextual — skip if missing)
    for (const [s, e] of bodyBones) {
        processBone(s, e, false);
    }

    if (validBones === 0) return 0;

    const averageSimilarity = totalSimilarity / validBones;
    // Apply a square root boost curve to make the scoring more generous
    // e.g. 0.75 raw → sqrt(0.75) = 0.87 → 87%
    // This rewards close matches while still penalizing obviously wrong poses
    const boostedScore = Math.sqrt(averageSimilarity);
    const finalScore = boostedScore * 100;

    return Math.max(0, Math.min(100, Math.round(finalScore)));
}

/**
 * Compares hand/finger landmarks between live and target.
 * MediaPipe Hands gives 21 landmarks per hand — we compare finger bone vectors.
 * 
 * @param {Array<Array>} liveHands - Array of hands from live feed (each hand = 21 landmarks)
 * @param {Array<Array>} targetHands - Array of hands from target image
 * @returns {number} Score from 0 to 100
 */
export function compareHandLandmarks(liveHands, targetHands) {
    if (!liveHands || !targetHands || liveHands.length === 0 || targetHands.length === 0) {
        return 0;
    }

    // Finger bone connections (pairs of landmark indices within a single hand)
    // Each finger has 4 landmarks connected in sequence
    const fingerBones = [
        // Thumb
        [1, 2], [2, 3], [3, 4],
        // Index finger
        [5, 6], [6, 7], [7, 8],
        // Middle finger
        [9, 10], [10, 11], [11, 12],
        // Ring finger
        [13, 14], [14, 15], [15, 16],
        // Pinky
        [17, 18], [18, 19], [19, 20],
        // Palm structure
        [0, 1], [0, 5], [0, 9], [0, 13], [0, 17],
        [5, 9], [9, 13], [13, 17],
    ];

    // Compare the first detected hand from each
    // (we pick the best match if multiple hands)
    let bestScore = 0;

    for (const liveHand of liveHands) {
        for (const targetHand of targetHands) {
            let totalSim = 0;
            let validBones = 0;

            for (const [s, e] of fingerBones) {
                const liveStart = liveHand[s];
                const liveEnd = liveHand[e];
                const targetStart = targetHand[s];
                const targetEnd = targetHand[e];

                if (!liveStart || !liveEnd || !targetStart || !targetEnd) continue;

                const liveVec = { x: liveEnd.x - liveStart.x, y: liveEnd.y - liveStart.y };
                const targetVec = { x: targetEnd.x - targetStart.x, y: targetEnd.y - targetStart.y };

                const liveMag = Math.sqrt(liveVec.x ** 2 + liveVec.y ** 2);
                const targetMag = Math.sqrt(targetVec.x ** 2 + targetVec.y ** 2);

                if (liveMag > 0 && targetMag > 0) {
                    const dot = liveVec.x * targetVec.x + liveVec.y * targetVec.y;
                    const cosSim = dot / (liveMag * targetMag);
                    const normalizedSim = (cosSim + 1) / 2;
                    totalSim += normalizedSim;
                    validBones++;
                }
            }

            if (validBones > 0) {
                const rawScore = totalSim / validBones;
                const handScore = Math.sqrt(rawScore) * 100;
                bestScore = Math.max(bestScore, handScore);
            }
        }
    }

    return Math.max(0, Math.min(100, Math.round(bestScore)));
}
