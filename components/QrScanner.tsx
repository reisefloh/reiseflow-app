"use client";

import { useEffect, useRef, useState } from "react";

/** Live camera view that reports the first QR code it reads. */
export function QrScanner({ onScan }: { onScan: (text: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState("");
  const cb = useRef(onScan);
  useEffect(() => { cb.current = onScan; });

  useEffect(() => {
    let stop = false;
    let stream: MediaStream | undefined;
    (async () => {
      try {
        const { default: jsQR } = await import("jsqr");
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (stop) return stream.getTracks().forEach((t) => t.stop());
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
        const tick = () => {
          if (stop) return;
          if (v.videoWidth) {
            canvas.width = v.videoWidth;
            canvas.height = v.videoHeight;
            ctx.drawImage(v, 0, 0);
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const hit = jsQR(img.data, img.width, img.height);
            if (hit?.data) return cb.current(hit.data);
          }
          setTimeout(tick, 150);
        };
        tick();
      } catch {
        setError("Kamera nicht verfügbar. Bitte Zugriff erlauben oder den Code eintippen.");
      }
    })();
    return () => {
      stop = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  if (error) return <p role="alert" className="text-center text-sm text-destructive">{error}</p>;
  return <video ref={video} muted playsInline className="aspect-square w-full rounded-md border bg-black object-cover" aria-label="Kamera zum Scannen des QR-Codes" />;
}
