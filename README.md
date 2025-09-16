# Durian Disease UI (Next.js + Tailwind)

Features
- Client-side image resize (<=1024px)
- Leaf detection -> crop -> disease classification via /api/*
- PDF export with dynamic imports (html2canvas + jsPDF)
- Ready for Vercel

## Dev
```bash
npm i
npm run dev
```

## Deploy (Vercel)
- Push to GitHub
- Import in Vercel (Framework: Next.js)
- Add Environment Variables:
  - ROBOFLOW_API_KEY
  - LEAF_DETECT_MODEL
  - DISEASE_CLASSIFY_MODEL
- Deploy
```

## API
- POST /api/detect  (binary image body)
- POST /api/classify (binary image body)
