import type { NextApiRequest, NextApiResponse } from "next";
export const config = { api: { bodyParser: false } };

async function streamToBuffer(stream: NodeJS.ReadableStream) {
  const chunks: Uint8Array[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const apiKey = process.env.ROBOFLOW_API_KEY!;
    const model = process.env.DISEASE_CLASSIFY_MODEL!;
    if (!apiKey || !model) return res.status(500).json({ error: "Missing env" });

    const imageBuffer = await streamToBuffer(req);
    const url = `https://classify.roboflow.com/${model}?api_key=${apiKey}&format=json`;
    const rf = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: imageBuffer,
    });
    const data = await rf.json();
    if (!rf.ok) return res.status(500).json({ error: "Roboflow classify error", detail: data });
    res.status(200).json(data);
  } catch (e: any) {
    res.status(500).json({ error: e.message || "unknown error" });
  }
}
