import { useEffect, useState } from 'react';
import { Globe2 } from 'lucide-react';
import { resolveImageUrl } from '../api/axios';
import Avatar from './ui/Avatar';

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
    <div className="lg:sticky lg:top-20">
      <p className="mb-2 text-sm font-medium text-slate-500 dark:text-neutral-500">Preview</p>
      <div className="rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-5 shadow-soft">
        <div className="flex items-center gap-3">
          <Avatar src={authorPicture} name={authorName} size="md" />
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100">{authorName || 'Your name'}</p>
            <p className="flex items-center gap-1 text-xs text-slate-400 dark:text-neutral-600">
              Just now <span aria-hidden>·</span> <Globe2 className="h-3 w-3" /> Anyone
            </p>
          </div>
        </div>

        <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-neutral-200">
          {content || <span className="text-slate-400 dark:text-neutral-600">Your post content will appear here...</span>}
        </p>

        {displayUrl && (
          <img
            src={displayUrl}
            alt="Post attachment preview"
            className="mt-3 max-h-80 w-full rounded-xl border border-slate-100 dark:border-neutral-800 object-cover"
          />
        )}
      </div>
    </div>
  );
}
