import { useCallback, useId, type ChangeEvent, type ReactNode } from 'react'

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

  const openUploadPicker = useCallback(() => {
    if (!disabled) document.getElementById(uploadInputId)?.click()
  }, [disabled, uploadInputId])
  const openCameraPicker = useCallback(() => {
    if (!disabled) document.getElementById(cameraInputId)?.click()
  }, [disabled, cameraInputId])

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
    </>
  )
}
