import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FaTimes, FaCamera } from "react-icons/fa";
import { PortalElement, PortalText } from "../PortalTranslation";
import "./CameraCapture.css";

const messageFor = (error) => {
  if (error?.name === "NotAllowedError") return "Camera access is blocked. Allow it in your browser settings and try again.";
  if (error?.name === "NotFoundError") return "No camera was found on this device.";
  return "The camera could not be started. Close other apps that use it and try again.";
};

// Mount to open the camera. onCapture receives a JPEG File.
export default function CameraCapture({ onCapture, onClose }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const request = useRef(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  const stop = useCallback(() => {
    request.current += 1;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);
  const start = useCallback(async () => {
    stop();
    const id = request.current;
    setReady(false);
    setError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("The camera is not available in this browser. Upload a photo instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      // Closed while the browser was asking for permission.
      if (id !== request.current) { stream.getTracks().forEach((track) => track.stop()); return; }
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
    } catch (cameraError) {
      if (id === request.current) setError(messageFor(cameraError));
    }
  }, [stop]);
  useEffect(() => { void start(); return stop; }, [start, stop]);

  const capture = () => {
    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) { setError("The photo could not be taken. Please try again."); return; }
      onCapture(new File([blob], `camera-photo-${Date.now()}.jpg`, { type: "image/jpeg" }));
      onClose();
    }, "image/jpeg", 0.92);
  };

  return createPortal(
    <div className="camera-capture-overlay" onClick={onClose}>
      <div className="camera-capture-modal" role="dialog" aria-modal="true" aria-labelledby="camera-capture-title" onClick={(event) => event.stopPropagation()}>
        <div className="camera-capture-header">
          <h3 id="camera-capture-title"><PortalText text="Take a Photo" /></h3>
          <PortalElement as="button" type="button" className="camera-close-btn" aria-label="Close" onClick={onClose}><FaTimes aria-hidden="true" /></PortalElement>
        </div>
        <div className="camera-capture-body">
          {error
            ? <div className="camera-error" role="alert"><p><PortalText text={error} /></p><button type="button" className="retry-btn" onClick={start}><PortalText text="Try again" /></button></div>
            : <div className="camera-view"><video ref={videoRef} autoPlay playsInline muted className="camera-video" onLoadedData={() => setReady(true)} /></div>}
        </div>
        <div className="camera-capture-actions">
          <button type="button" className="camera-btn cancel-btn" onClick={onClose}><PortalText text="Cancel" /></button>
          {!error && <button type="button" className="camera-btn capture-btn" disabled={!ready} onClick={capture}><FaCamera aria-hidden="true" /> <PortalText text={ready ? "Take Photo" : "Starting camera..."} /></button>}
        </div>
      </div>
    </div>, document.body);
}
