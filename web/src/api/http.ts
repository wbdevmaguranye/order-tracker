import axios from 'axios';

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  headers: { 'Content-Type': 'application/json' },
  // A list goes as a repeated key, status=New&status=Cancelled, which ASP.NET reads into an array.
  // (Axios's default, status[]=New, it doesn't.)
  paramsSerializer: { indexes: null },
});

http.interceptors.request.use(config => {
  const token = localStorage.getItem('bearer-token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// Replaces handleErrorResponse: every failure becomes an ApiError with a status and a message
http.interceptors.response.use(
  res => res,
  error => {
    const status = error.response?.status ?? 0;   // 0 = no response (network or CORS)
    const data = error.response?.data;
    const message = typeof data === 'string' && data ? data : error.message;
    return Promise.reject(new ApiError(status, message));
  },
);