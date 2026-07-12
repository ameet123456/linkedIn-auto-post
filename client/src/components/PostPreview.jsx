import { useEffect, useState } from 'react';
import { resolveImageUrl } from '../api/axios';

export default function PostPreview({ content, image, existingImageUrl, authorName, authorPicture }) {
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

  return (
    <div>
      <p className="mb-2 text-sm font-medium text-slate-500">Preview</p>
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          {authorPicture ? (
            <img src={authorPicture} alt={authorName} className="h-10 w-10 rounded-full object-cover" />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-500">
              {authorName?.[0]?.toUpperCase() || '?'}
            </div>
          )}
          <div>
            <p className="text-sm font-semibold text-slate-900">{authorName || 'Your name'}</p>
            <p className="text-xs text-slate-400">Just now</p>
          </div>
        </div>

        <p className="mt-3 whitespace-pre-wrap text-sm text-slate-800">
          {content || <span className="text-slate-400">Your post content will appear here...</span>}
        </p>

        {displayUrl && (
          <img
            src={displayUrl}
            alt="Post attachment preview"
            className="mt-3 max-h-80 w-full rounded-lg border border-slate-100 object-cover"
          />
        )}
      </div>
    </div>
  );
}
