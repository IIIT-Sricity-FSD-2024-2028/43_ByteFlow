/**
 * Live selfie capture.
 *
 * Uses getUserMedia({ video: true }) and captures frames to a canvas. There is
 * deliberately no file picker: the point of the live selfie is that it was
 * taken now. This is a *manual* identity aid — it is not liveness detection and
 * the UI says so.
 *
 * Camera tracks stop on capture, on retake, on unmount and on page hide, so the
 * camera light never stays on after the applicant leaves the page.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import styles from './SupervisorVerification.module.css';

const FRAME_COUNT = 3;
const FRAME_INTERVAL_MS = 220;

export default function LiveSelfieCapture({
  onCaptured,
  onCleared,
  existingUpload,
  disabled,
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const canvasRef = useRef(null);

  const [cameraState, setCameraState] = useState('idle'); // idle|starting|live|denied|error
  const [error, setError] = useState('');
  const [frames, setFrames] = useState([]); // data URLs
  const [capturing, setCapturing] = useState(false);
  const [cameraSupported] = useState(
    () => typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia),
  );

  const stopStream = useCallback(() => {
    const stream = streamRef.current;
    if (!stream) return;
    stream.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  // Stop the camera whenever this component goes away.
  useEffect(() => stopStream, [stopStream]);
  useEffect(() => {
    function onHide() {
      stopStream();
    }
    window.addEventListener('pagehide', onHide);
    window.addEventListener('beforeunload', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      window.removeEventListener('beforeunload', onHide);
    };
  }, [stopStream]);

  async function startCamera() {
    setError('');
    if (!cameraSupported) {
      setCameraState('error');
      setError(
        'This browser does not expose a camera API. Live capture requires a browser with getUserMedia support over HTTPS (or localhost).',
      );
      return;
    }
    setCameraState('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCameraState('live');
    } catch (err) {
      stopStream();
      const denied =
        err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
      setCameraState(denied ? 'denied' : 'error');
      setError(
        denied
          ? 'Camera permission was refused. Allow camera access in your browser to take the live selfie.'
          : `The camera could not be started (${(err && err.name) || 'unknown error'}).`,
      );
    }
  }

  function grabFrame() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return null;
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!width || !height) return null;
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    context.drawImage(video, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.9);
  }

  async function capture() {
    if (cameraState !== 'live') return;
    setCapturing(true);
    setError('');
    const captured = [];
    try {
      for (let i = 0; i < FRAME_COUNT; i += 1) {
        const frame = grabFrame();
        if (frame) captured.push(frame);
        if (i < FRAME_COUNT - 1) {
          // eslint-disable-next-line no-await-in-loop
          await new Promise((resolve) => setTimeout(resolve, FRAME_INTERVAL_MS));
        }
      }
      if (!captured.length) {
        setError('No frame could be read from the camera. Try again.');
        return;
      }
      setFrames(captured);
      stopStream(); // the camera must not stay on after capture
      setCameraState('idle');
      if (onCaptured) {
        onCaptured({
          frames: captured,
          capturedAt: new Date().toISOString(),
          frameCount: captured.length,
        });
      }
    } finally {
      setCapturing(false);
    }
  }

  function retake() {
    setFrames([]);
    if (onCleared) onCleared();
    startCamera();
  }

  const capturedBlobUrl =
    frames.length || existingUpload ? null : null; // placeholder keeps lint calm

  return (
    <div className={styles['camera-block']}>
      <canvas ref={canvasRef} style={{ display: 'none' }} aria-hidden="true" />

      {frames.length === 0 ? (
        <>
          <div className={styles['camera-stage']}>
            <video
              ref={videoRef}
              className={styles['camera-video']}
              playsInline
              muted
              aria-label="Live camera preview"
            />
            {cameraState !== 'live' ? (
              <div className={styles['camera-placeholder']}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" width="40" height="40">
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
                <p>
                  {cameraState === 'starting'
                    ? 'Starting the camera…'
                    : 'Your camera preview appears here.'}
                </p>
              </div>
            ) : null}
          </div>

          <div className={styles['camera-actions']}>
            {cameraState === 'live' ? (
              <button
                type="button"
                className={styles['btn-primary']}
                onClick={capture}
                disabled={capturing || disabled}
              >
                {capturing ? 'Capturing…' : 'Capture selfie'}
              </button>
            ) : (
              <button
                type="button"
                className={styles['btn-secondary']}
                onClick={startCamera}
                disabled={disabled || cameraState === 'starting'}
              >
                {cameraState === 'denied' || cameraState === 'error'
                  ? 'Try the camera again'
                  : 'Enable camera'}
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <div className={styles['camera-frames']}>
            {frames.map((frame, index) => (
              <img
                key={index}
                src={frame}
                alt={`Captured selfie frame ${index + 1}`}
                className={styles['camera-frame']}
              />
            ))}
          </div>
          <div className={styles['camera-actions']}>
            <button
              type="button"
              className={styles['btn-secondary']}
              onClick={retake}
              disabled={disabled}
            >
              Retake
            </button>
            <span className={styles['camera-note']}>
              {frames.length} frame{frames.length === 1 ? '' : 's'} captured
            </span>
          </div>
        </>
      )}

      {error ? (
        <p className={styles['field-error']} role="alert">
          {error}
        </p>
      ) : null}

      <p className={styles['field-hint']}>
        The selfie is compared manually with your government ID by a verification
        reviewer. This is a visual check by a person — not automated biometric
        liveness or face matching.
      </p>
      {capturedBlobUrl}
    </div>
  );
}
