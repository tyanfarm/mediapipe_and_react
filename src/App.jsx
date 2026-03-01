import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Play, Trophy, RotateCcw, Upload } from 'lucide-react';
import { PoseDetector } from './components/PoseDetector';
import { GameHUD } from './components/GameHUD';
import { TARGET_POSES, calculatePoseScore, compareSkeletons, compareHandLandmarks } from './utils/poseScoring';
import { extractLandmarksFromImage } from './utils/extractLandmarks';
import './App.css';

const GAME_STATES = {
  START: 'START',
  LOADING_CUSTOM: 'LOADING_CUSTOM',
  PLAYING: 'PLAYING',
  RESULT: 'RESULT'
};

const ROUND_DURATION = 15; // seconds per pose

function App() {
  const [gameState, setGameState] = useState(GAME_STATES.START);
  const [score, setScore] = useState(0);
  const [currentPoseIndex, setCurrentPoseIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_DURATION);
  const [totalScore, setTotalScore] = useState(0);

  const fileInputRef = useRef(null);
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [customTargetPose, setCustomTargetPose] = useState(null);
  const liveHandLandmarksRef = useRef(null);

  const poseKeys = Object.keys(TARGET_POSES);
  const currentStandardPose = TARGET_POSES[poseKeys[currentPoseIndex]];

  const handleLandmarks = useCallback((landmarks) => {
    if (gameState !== GAME_STATES.PLAYING) return;

    let newScore = 0;

    if (isCustomMode && customTargetPose) {
      // Calculate body pose score
      let poseScore = 50; // default if no pose landmarks
      if (customTargetPose.poseLandmarks && landmarks) {
        poseScore = compareSkeletons(landmarks, customTargetPose.poseLandmarks);
      }

      // Calculate hand score
      let handScore = null;
      if (customTargetPose.handLandmarks && liveHandLandmarksRef.current) {
        handScore = compareHandLandmarks(liveHandLandmarksRef.current, customTargetPose.handLandmarks);
      }

      // Combine: if hand data is available, weight it; otherwise just use pose
      if (handScore !== null) {
        newScore = Math.round(poseScore * 0.7 + handScore * 0.3);
      } else {
        newScore = poseScore;
      }
    } else {
      newScore = calculatePoseScore(landmarks, currentStandardPose.id);
    }

    setScore(newScore);
  }, [gameState, isCustomMode, customTargetPose, currentStandardPose]);

  const handleHandLandmarks = useCallback((handLandmarks) => {
    liveHandLandmarksRef.current = handLandmarks;
  }, []);

  useEffect(() => {
    let timer;
    if (gameState === GAME_STATES.PLAYING && !isCustomMode) {
      timer = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            if (currentPoseIndex < poseKeys.length - 1) {
              setCurrentPoseIndex(prevIndex => prevIndex + 1);
              return ROUND_DURATION;
            } else {
              setGameState(GAME_STATES.RESULT);
              return 0;
            }
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [gameState, currentPoseIndex, poseKeys.length, isCustomMode]);

  // Keep track of total score across rounds incrementally
  useEffect(() => {
    if (gameState === GAME_STATES.PLAYING && score > 70) {
      setTotalScore(prev => prev + (score * 0.05)); // Add continuous points if holding correct pose
    }
  }, [score, gameState]);

  // State moved to top

  const startGame = () => {
    setIsCustomMode(false);
    setCurrentPoseIndex(0);
    setTotalScore(0);
    setScore(0);
    setTimeLeft(ROUND_DURATION);
    setGameState(GAME_STATES.PLAYING);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    setGameState(GAME_STATES.LOADING_CUSTOM);

    const img = new Image();
    img.src = url;
    img.onload = async () => {
      try {
        const result = await extractLandmarksFromImage(img);
        if (result) {
          setCustomTargetPose({
            name: "Custom Pose",
            description: "Match the pose from your uploaded image.",
            poseLandmarks: result.poseLandmarks,
            handLandmarks: result.handLandmarks,
            srcUrl: url
          });
          setIsCustomMode(true);
          setTotalScore(0);
          setScore(0);
          setTimeLeft(ROUND_DURATION);
          setGameState(GAME_STATES.PLAYING);
        } else {
          alert("No human pose detected in that image. Try a different one!");
          setGameState(GAME_STATES.START);
        }
      } catch (err) {
        console.error(err);
        alert("Failed to analyze image.");
        setGameState(GAME_STATES.START);
      }
    };
  };

  const currentDisplayPose = isCustomMode ? customTargetPose : currentStandardPose;

  // Removed duplicate handleImageUpload and currentDisplayPose declarations

  return (
    <div className="app-container">
      <header className="app-header glass-panel animate-slide-up">
        <h1 className="title-gradient">Pose Matcher AI</h1>
      </header>

      <main className="main-content">
        {gameState === GAME_STATES.START && (
          <div className="center-screen glass-panel animate-float">
            <Trophy size={64} color="var(--primary-color)" className="icon-main" />
            <h2 className="title-gradient">Ready to Move?</h2>
            <p>Match the on-screen target poses as accurately as you can to rack up points.</p>

            <div className="action-buttons">
              <button className="btn-primary" onClick={startGame}>
                <Play size={20} style={{ marginRight: '8px', verticalAlign: 'middle' }} />
                Standard Game
              </button>

              <div className="or-divider">OR</div>

              <button className="btn-secondary" onClick={() => fileInputRef.current?.click()}>
                <Upload size={20} style={{ marginRight: '8px', verticalAlign: 'middle' }} />
                Upload Custom Pose
              </button>
              <input
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                ref={fileInputRef}
                onChange={handleImageUpload}
              />
            </div>
          </div>
        )}

        {gameState === GAME_STATES.LOADING_CUSTOM && (
          <div className="center-screen glass-panel animate-float">
            <div className="spinner"></div>
            <h2 className="title-gradient">Analyzing Image...</h2>
            <p>Extracting pose landmarks to build your custom challenge.</p>
          </div>
        )}

        {gameState === GAME_STATES.PLAYING && (
          <div className="game-layout">
            <div className="detector-section animate-slide-up" style={{ animationDelay: '0.1s' }}>
              <PoseDetector onLandmarks={handleLandmarks} onHandLandmarks={handleHandLandmarks} />
            </div>

            <div className="hud-section">
              <GameHUD
                score={score}
                targetPoseName={currentDisplayPose.name}
                targetPoseDescription={currentDisplayPose.description}
                customImageSrc={currentDisplayPose.srcUrl}
              />

              <div className="total-score-panel glass-panel animate-slide-up" style={{ animationDelay: '0.2s' }}>
                <h3>Total Points</h3>
                <div className="total-value">{Math.round(totalScore)}</div>
              </div>
            </div>
          </div>
        )}

        {gameState === GAME_STATES.RESULT && (
          <div className="center-screen glass-panel animate-slide-up">
            <Trophy size={80} color="var(--accent-color)" className="icon-main pulse-glow" />
            <h2 className="title-gradient">Workout Complete!</h2>
            <p className="final-score-text">Final Score: <span>{Math.round(totalScore)}</span></p>
            <button className="btn-primary" onClick={startGame}>
              <RotateCcw size={20} style={{ marginRight: '8px', verticalAlign: 'middle' }} />
              Play Again
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
