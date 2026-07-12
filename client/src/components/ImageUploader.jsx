import { useEffect, useRef, useState } from 'react';
import { resolveImageUrl } from '../api/axios';

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png'];
const MAX_SIZE_MB = 5;

/**
 * Props:
 * - image: File | null — a newly selected file
 * - existingImageUrl: string | null — an already-uploaded image (edit mode)
 * - onChange(file) — called with a File when a new image is picked
 * - onRemove() — called when the image (new or existing) is removed
 */
export default function ImageUploader({ image, existingImageUrl, onChange, onRemove }) {
  const inputRef = useRef(null);
  const [error, setError] = useState('');
  const [previewUrl, setPreviewUrl] = useState(null);

  useEffect(() => {
    if (!image) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(image);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  const displayUrl = previewUrl || resolveImageUrl(existingImageUrl);

  function handleFile(file) {
    setError('');
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Only JPG, JPEG, and PNG files are allowed.');
      return;
    }
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      setError(`Image must be smaller than ${MAX_SIZE_MB}MB.`);
      return;
    }
    onChange(file);
  }

  function handleRemove() {
    setError('');
    onRemove();
    if (inputRef.current) inputRef.current.value = '';
  }

  function triggerReplace() {
    inputRef.current?.click();
  }

  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-slate-700">
        Image <span className="font-normal text-slate-400">(optional, JPG/PNG, max {MAX_SIZE_MB}MB)</span>
      </label>

      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,image/jpeg,image/png"
        onChange={(e) => handleFile(e.target.files?.[0])}
        className="hidden"
      />

      {displayUrl ? (
        <div className="flex items-center gap-3 rounded-md border border-slate-200 bg-slate-50 p-2">
          <img src={displayUrl} alt="Selected" className="h-16 w-16 rounded-md object-cover" />
          <div className="flex flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
            <button
              type="button"
              onClick={triggerReplace}
              className="text-sm font-medium text-linkedin hover:underline"
            >
              Replace
            </button>
            <span className="hidden text-slate-300 sm:inline">·</span>
            <button
              type="button"
              onClick={handleRemove}
              className="text-sm font-medium text-red-500 hover:underline"
            >
              Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={triggerReplace}
          className="rounded-md bg-linkedin/10 px-4 py-2 text-sm font-medium text-linkedin hover:bg-linkedin/20"
        >
          Choose image
        </button>
      )}

      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  );
}
