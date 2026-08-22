import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Backend origin without the trailing /api — used to build absolute URLs
// for statically served files like /uploads/<image>.
export const SERVER_ORIGIN = API_URL.replace(/\/api\/?$/, '');

export function resolveImageUrl(imageUrl) {
  if (!imageUrl) return null;
  if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) return imageUrl;
  return `${SERVER_ORIGIN}${imageUrl}`;
}

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true, // browser sends/receives the HttpOnly JWT cookie automatically
});

export default api;
