# AV-ScreenRecorder

A fast, private screen recorder that runs entirely in your browser. Capture your screen, a window or a browser tab, mix in your microphone and system sound, add a camera overlay, and save the result as a video file. No installation, no account, no uploads.

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![Bootstrap](https://img.shields.io/badge/Bootstrap-7952B3?style=flat-square&logo=bootstrap&logoColor=white)

## Highlights

- **Private by design:** everything happens on your device. Your recordings are never sent to a server.
- **Zero setup:** plain HTML, CSS and JavaScript with no build step.
- **Full control:** choose the source, resolution, frame rate, quality and file format.
- **Accessible dark interface:** labelled controls, keyboard shortcuts, visible focus states and reduced-motion support.

## Features

### Capture
- Record the **entire screen**, a **single window** or a **browser tab**
- Resolution: original, 1080p or 720p
- Frame rate: 30 or 60 FPS
- Quality presets: small file, balanced or high
- Output format: MP4, WebM (VP9 or VP8) and MKV, depending on what your browser supports
- Optional countdown (3 or 5 seconds) before recording starts
- Automatic stop after 5 minutes, 15 minutes or 1 hour

### Audio
- Microphone with device selection
- System sound capture (when shared in the browser dialog)
- Independent volume sliders for the microphone and system sound
- Live audio level meter

### Camera overlay and watermark
- Add your webcam as a picture-in-picture overlay
- Choose the position, size and shape (circle or rounded rectangle)
- Mirror the camera image
- **Drag the camera on the preview to move it**, even while recording
- Add custom watermark text to the video

### Workflow
- Pause and resume recording
- Take PNG screenshots of the current screen
- Live timer and file size indicator
- Custom file name, with a timestamp added automatically
- Choose a save location (in supported browsers), with recordings written to disk as they are captured
- Download links for the last five recordings of the session

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Alt` + `Shift` + `R` | Start or stop recording |
| `Alt` + `Shift` + `P` | Pause or resume |
| `Alt` + `Shift` + `S` | Take a screenshot |

## Getting Started

### Requirements

- A desktop browser with screen capture support. A Chromium-based browser such as Chrome or Edge gives the best experience.
- The page must be served over **HTTPS** or from **localhost**.

### Run locally

```bash
git clone https://github.com/atousavahid/AV-ScreenRecorder.git
cd AV-ScreenRecorder
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser. Any static file server works, for example `npx serve`.

### Deploy

The project is fully static, so it can be hosted on GitHub Pages, Netlify or any static web host. HTTPS is provided automatically by these services.

## How to Use

1. Press the **monitor** button and choose what to share.
2. Turn the **microphone**, **system sound** and **camera** on or off as needed.
3. Open **Settings** (gear icon) to adjust quality, format, countdown, watermark and more.
4. Press **record**. A countdown runs, and recording begins.
5. Press **stop** when you are done. The file is saved automatically.

> To include system sound, tick the **Share audio** option in your browser's sharing dialog. Availability depends on your browser and operating system.

## Browser Notes

- Available output formats depend on the codecs your browser can record. The format list in Settings shows only supported options.
- The **Choose save location** button appears only in browsers that support the File System Access API. In other browsers, recordings are downloaded to the default download folder.
- Keep the recording tab open while recording.

## Built With

- HTML5, CSS3 and vanilla JavaScript
- [Bootstrap 5.3.3](https://getbootstrap.com/) and [Bootstrap Icons 1.11.3](https://icons.getbootstrap.com/)
- Browser APIs: `getDisplayMedia`, `MediaRecorder`, Web Audio API, Canvas, Web Workers and the File System Access API

## Project Structure

```
AV-ScreenRecorder/
├── index.html   # Page structure and controls
├── style.css    # Styles and animations
└── app.js       # Recording, audio mixing, camera overlay and saving logic
```

## Contributing

Suggestions and improvements are welcome. Feel free to open an issue to report a bug or propose a feature, or submit a pull request.

## Author

**Atousa Vahid**

[![GitHub](https://img.shields.io/badge/GitHub-atousavahid-181717?style=flat-square&logo=github)](https://github.com/atousavahid)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-Connect-0a66c2?style=flat-square&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/atoosavahid/)
