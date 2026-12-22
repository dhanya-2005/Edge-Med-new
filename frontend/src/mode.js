// Production builds require the Vercel functions. Keep local tests on Vite's proxy.
export const localDemo = import.meta.env?.PROD !== true || import.meta.env.MODE === "laptop";
