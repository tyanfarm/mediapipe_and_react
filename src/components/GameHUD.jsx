import React from 'react';
import './GameHUD.css';

export function GameHUD({ score, targetPoseName, targetPoseDescription, customImageSrc }) {
    let scoreClass = 'score-bad';
    if (score > 80) scoreClass = 'score-perfect';
    else if (score > 40) scoreClass = 'score-good';

    return (
        <div className="game-hud glass-panel animate-slide-up">
            <div className="hud-header">
                <h2 className="title-gradient">Current Target</h2>
                <h3 className="pose-name">{targetPoseName}</h3>
                <p className="pose-desc">{targetPoseDescription}</p>
            </div>

            {customImageSrc && (
                <div className="custom-target-preview">
                    <img src={customImageSrc} alt="Custom Target Pose" />
                </div>
            )}

            <div className="hud-score-container">
                <div className="score-ring">
                    <svg viewBox="0 0 36 36" className="circular-chart">
                        <path className="circle-bg"
                            d="M18 2.0845
                a 15.9155 15.9155 0 0 1 0 31.831
                a 15.9155 15.9155 0 0 1 0 -31.831"
                        />
                        <path className={`circle ${scoreClass}`}
                            strokeDasharray={`${score}, 100`}
                            d="M18 2.0845
                a 15.9155 15.9155 0 0 1 0 31.831
                a 15.9155 15.9155 0 0 1 0 -31.831"
                        />
                    </svg>
                    <div className="score-text-wrapper">
                        <span className={`score-value ${scoreClass}`}>{score}</span>
                        <span className="score-label">MATCH</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
