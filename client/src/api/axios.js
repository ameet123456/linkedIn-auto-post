import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'https://linkedin-auto-post-s8uz.onrender.com/api';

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
  withCredentials: true, // send/receive the httpOnly JWT cookie
});

// Also attach a Bearer token if we have one cached (belt-and-suspenders,
// useful in case third-party cookies are blocked by the browser).
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
