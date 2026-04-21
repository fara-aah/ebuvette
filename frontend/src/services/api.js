import axios from "axios";

const api = axios.create({
  baseURL: "http://10.10.10.12:8000/api" // backend Laravel
});

export default api;
