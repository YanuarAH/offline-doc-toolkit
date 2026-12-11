import { useCallback, useEffect, useId, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, Camera, Loader2, RotateCcw, X } from 'lucide-react'

interface ImageSourcePickerProps {
  accept?: string
  multiple?: boolean
  disabled?: boolean
  onFiles: (files: File[]) => void
  children: (openUploadPicker: () => void, openCameraPicker: () => void) => ReactNode
}

export function ImageSourcePicker({
  accept = 'image/*',
  multiple = false,
  disabled = false,
  onFiles,
  children,
}: ImageSourcePickerProps) {
  const uploadInputId = useId()
  const cameraInputId = useId()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null)
  const [cameraReady, setCameraReady] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [capturing, setCapturing] = useState(false)
  const cameraUnavailableMessage =
    typeof window === 'undefined' || !window.isSecureContext
      ? 'Akses kamera langsung memerlukan koneksi aman (HTTPS). Buka aplikasi melalui alamat HTTPS.'
      : !navigator.mediaDevices?.getUserMedia
        ? 'Browser ini tidak menyediakan akses kamera langsung. Coba perbarui Firefox atau gunakan kamera bawaan.'
        : null
  const visibleCameraError = cameraError ?? cameraUnavailableMessage

  const openUploadPicker = useCallback(() => {
    if (!disabled) document.getElementById(uploadInputId)?.click()
  }, [disabled, uploadInputId])

  const closeCamera = useCallback(() => {
    setCameraOpen(false)
    setCameraReady(false)
    setCameraError(null)
    setCapturing(false)
    setCameraStream(null)
  }, [])

  const openCameraPicker = useCallback(() => {
    if (disabled) return
    setCameraOpen(true)
    setCameraReady(false)
    setCameraError(null)
  }, [disabled])

  useEffect(() => {
    if (!cameraOpen) return
    let cancelled = false

    if (cameraUnavailableMessage) return

    void navigator.mediaDevices
      .getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1440 },
        },
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        setCameraStream(stream)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        const name = error instanceof DOMException ? error.name : ''
        const message =
          name === 'NotAllowedError' || name === 'SecurityError'
            ? 'Izin kamera ditolak. Izinkan kamera untuk situs ini di pengaturan Firefox, lalu coba lagi.'
            : name === 'NotFoundError'
              ? 'Kamera tidak ditemukan di perangkat ini.'
              : name === 'NotReadableError'
                ? 'Kamera sedang digunakan aplikasi lain. Tutup aplikasi tersebut, lalu coba lagi.'
                : `Kamera gagal dibuka${error instanceof Error ? `: ${error.message}` : '.'}`
        setCameraError(message)
      })

    return () => {
      cancelled = true
    }
  }, [cameraOpen, cameraUnavailableMessage])

  useEffect(() => {
    if (!cameraStream || !videoRef.current) return

    const video = videoRef.current
    video.srcObject = cameraStream
    void video.play().then(
      () => setCameraReady(true),
      (error: unknown) => {
        setCameraError(
          `Pratinjau kamera gagal dimulai${error instanceof Error ? `: ${error.message}` : '.'}`,
        )
      },
    )

    return () => {
      video.srcObject = null
      cameraStream.getTracks().forEach((track) => track.stop())
    }
  }, [cameraStream])

  function capturePhoto() {
    const video = videoRef.current
    if (!video || !video.videoWidth || !video.videoHeight || capturing) return

    setCapturing(true)
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const context = canvas.getContext('2d')
    if (!context) {
      setCameraError('Pratinjau kamera tidak dapat disimpan di browser ini.')
      setCapturing(false)
      return
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    canvas.toBlob(
      (blob) => {
        canvas.width = 0
        canvas.height = 0
        if (!blob) {
          setCameraError('Foto gagal disimpan. Coba ambil ulang.')
          setCapturing(false)
          return
        }

        const file = new File([blob], `localkit-camera-${Date.now()}.jpg`, {
          type: 'image/jpeg',
          lastModified: Date.now(),
        })
        closeCamera()
        onFiles([file])
      },
      'image/jpeg',
      0.92,
    )
  }

  function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (files.length > 0) onFiles(files)
  }

  return (
    <>
      {children(openUploadPicker, openCameraPicker)}
      <input
        id={uploadInputId}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        disabled={disabled}
        onChange={handleFiles}
      />
      <input
        id={cameraInputId}
        type="file"
        accept={accept}
        capture="environment"
        className="hidden"
        disabled={disabled}
        onChange={handleFiles}
      />
      {cameraOpen
        ? createPortal(
            <div className="fixed inset-0 z-[70] grid place-items-center bg-black/80 p-4">
              <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="camera-dialog-title"
                className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/10 bg-ink-900 shadow-2xl"
              >
                <header className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
                  <h2 id="camera-dialog-title" className="text-sm font-semibold text-white">
                    Ambil foto
                  </h2>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={closeCamera}
                    aria-label="Tutup kamera"
                  >
                    <X size={15} />
                  </button>
                </header>

                <div className="relative grid min-h-56 place-items-center bg-black">
                  {visibleCameraError ? (
                    <div className="flex max-w-sm flex-col items-center gap-3 p-6 text-center">
                      <AlertTriangle size={24} className="text-warn" />
                      <p role="alert" className="text-xs leading-relaxed text-ink-200">
                        {visibleCameraError}
                      </p>
                      <button
                        type="button"
                        className="btn-ghost !text-[11px]"
                        onClick={() => {
                          document.getElementById(cameraInputId)?.click()
                          closeCamera()
                        }}
                      >
                        <RotateCcw size={13} />
                        Coba kamera bawaan
                      </button>
                    </div>
                  ) : (
                    <>
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="max-h-[65dvh] w-full object-contain"
                      />
                      {!cameraReady ? (
                        <div className="absolute inset-0 grid place-items-center bg-black/60">
                          <span className="inline-flex items-center gap-2 text-xs text-ink-300">
                            <Loader2 size={16} className="animate-spin text-accent" />
                            Memulai kamera…
                          </span>
                        </div>
                      ) : null}
                    </>
                  )}
                </div>

                <footer className="flex justify-end gap-2 p-3">
                  <button type="button" className="btn-ghost" onClick={closeCamera}>
                    Batal
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={capturePhoto}
                    disabled={!cameraReady || capturing}
                  >
                    {capturing ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Camera size={14} />
                    )}
                    Ambil foto
                  </button>
                </footer>
              </section>
            </div>,
            document.body,
          )
        : null}
    </>
  )
}
