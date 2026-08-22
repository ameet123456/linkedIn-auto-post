import { useEffect, useRef, useState } from 'react';
import { ImagePlus, RefreshCw, X } from 'lucide-react';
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
  const [dragOver, setDragOver] = useState(false);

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
      <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-neutral-300">
        Image <span className="font-normal text-slate-400 dark:text-neutral-600">(optional, JPG/PNG, max {MAX_SIZE_MB}MB)</span>
      </label>

      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,image/jpeg,image/png"
        onChange={(e) => handleFile(e.target.files?.[0])}
        className="hidden"
      />

      {displayUrl ? (
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 p-2.5">
          <img src={displayUrl} alt="Selected" className="h-16 w-16 rounded-lg object-cover" />
          <div className="flex flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2">
            <button
              type="button"
              onClick={triggerReplace}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-linkedin dark:text-neutral-300 hover:underline"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Replace
            </button>
            <span className="hidden text-slate-300 dark:text-neutral-700 sm:inline">·</span>
            <button
              type="button"
              onClick={handleRemove}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-red-500 dark:text-red-400 hover:underline"
            >
              <X className="h-3.5 w-3.5" /> Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={triggerReplace}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleFile(e.dataTransfer.files?.[0]);
          }}
          className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-sm font-medium transition-colors duration-200 ${
            dragOver ? 'border-linkedin dark:border-neutral-700 bg-linkedin-light dark:bg-neutral-800 text-linkedin dark:text-neutral-300' : 'border-slate-200 dark:border-neutral-800 text-slate-500 dark:text-neutral-500 hover:bg-slate-50 hover:dark:bg-neutral-900'
          }`}
        >
          <ImagePlus className="h-5 w-5" />
          Choose or drop an image
        </button>
      )}

      {error && <p className="mt-1.5 text-xs text-red-500 dark:text-red-400">{error}</p>}
    </div>
  );
}
