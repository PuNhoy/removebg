import { useCallback, useRef, useState } from 'react';

/**
 * Custom hook encapsulating drag-and-drop and file-picker state/handlers.
 * Tracks nested dragenter/dragleave events via a counter so child elements
 * do not cause drag-over highlight flicker.
 */
export function useFileDrop({ onFiles, disabled = false }) {
  const [isDragging, setIsDragging] = useState(false);
  const dragDepthRef = useRef(0);
  const inputRef = useRef(null);

  const handleDragEnter = useCallback(
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (disabled) return;
      dragDepthRef.current += 1;
      setIsDragging(true);
    },
    [disabled]
  );

  const handleDragOver = useCallback(
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (disabled) {
        event.dataTransfer.dropEffect = 'none';
        return;
      }
      event.dataTransfer.dropEffect = 'copy';
    },
    [disabled]
  );

  const handleDragLeave = useCallback(
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (disabled) return;
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) {
        setIsDragging(false);
      }
    },
    [disabled]
  );

  const handleDrop = useCallback(
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      dragDepthRef.current = 0;
      setIsDragging(false);
      if (disabled) return;

      const files = Array.from(event.dataTransfer?.files || []);
      if (files.length > 0 && onFiles) {
        onFiles(files);
      }
    },
    [disabled, onFiles]
  );

  const handleInputChange = useCallback(
    (event) => {
      if (disabled) return;
      const files = Array.from(event.target.files || []);
      // Reset value so selecting the same file again still triggers onChange.
      event.target.value = '';
      if (files.length > 0 && onFiles) {
        onFiles(files);
      }
    },
    [disabled, onFiles]
  );

  const openFilePicker = useCallback(() => {
    if (disabled) return;
    inputRef.current?.click();
  }, [disabled]);

  return {
    isDragging,
    inputRef,
    openFilePicker,
    dropProps: {
      onDragEnter: handleDragEnter,
      onDragOver: handleDragOver,
      onDragLeave: handleDragLeave,
      onDrop: handleDrop,
    },
    inputProps: {
      ref: inputRef,
      onChange: handleInputChange,
      disabled,
    },
  };
}
