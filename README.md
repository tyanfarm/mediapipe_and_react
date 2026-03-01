# Pose Matcher AI

A React-based web application that gamifies pose matching using computer vision. The app tracks your body and hand movements via webcam and compares them against target poses or custom uploaded images in real-time.

## Features

- **Real-time Pose Detection:** Utilizes MediaPipe Pose and Hands models for fast, accurate tracking in the browser.
- **Custom Image Upload:** Upload any image of a person, and the app will automatically extract their pose to use as a target.
- **Smart Scoring System:** Advanced cosine-similarity scoring that compares bone angles (ignoring scale and translation). Includes mirror-swap logic so you can naturally follow what you see.
- **Finger Tracking:** Includes hand skeleton tracking for precise hand pose matching.
- **Responsive UI:** Dark-themed, glassmorphism design with an interactive scoring HUD.

## Technology Stack

- React
- Vite
- MediaPipe Pose & Hands (`@mediapipe/pose`, `@mediapipe/hands`)
- CSS3 (Vanilla)
- Lucide React (Icons)

## Setup Instructions

### Prerequisites

Ensure you have [Node.js](https://nodejs.org/) installed on your machine.

### Installation

1. Clone the repository to your local machine:
   ```bash
   git clone <repository-url>
   cd <repository-directory>
   ```

2. Install the necessary dependencies:
   ```bash
   npm install
   ```

### Running the App Locally

To start the development server:

```bash
npm run dev
```

Open your browser and navigate to the URL provided in the terminal (usually `http://localhost:5173`).

### Building for Production

To create a production-ready build:

```bash
npm run build
```

You can preview the production build using:

```bash
npm run preview
```

## Usage

1. **Permissions:** When you open the app, allow your browser to access the webcam.
2. **Standard Mode:** Click "Standard Game" to follow pre-defined poses and rack up points.
3. **Custom Mode:** Click "Upload Custom Pose", select an image showing a clear human pose, and try to match it! The game will score you based on how accurately your body, arm, and hand angles match the pose in the photo.
