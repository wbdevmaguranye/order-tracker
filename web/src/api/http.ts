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
  async error => {
    const status = error.response?.status ?? 0;   // 0 = no response (network or CORS)
    let data = error.response?.data;
    // A download (responseType 'blob') gets its error as a Blob too: read the API's message out of it.
    if (data instanceof Blob) data = await readJson(data);
    const message = typeof data === 'string' && data ? data : error.message;
    throw new ApiError(status, message);
  },
);

async function readJson(blob: Blob): Promise<unknown> {
  const text = await blob.text();
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

// A file from the API, such as a list as CSV: its contents, for the browser to save.
export async function getFile(url: string, params: object) {
  const { data } = await http.get<Blob>(url, { params, responseType: 'blob' });
  return data;
}
