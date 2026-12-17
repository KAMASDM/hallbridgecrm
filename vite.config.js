import { defineConfig } from 'vite'
export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        assetFileNames(asset) {
          return asset.names?.includes('eng.traineddata.gz')
            ? 'assets/ocr-[hash]/eng.traineddata.gz'
            : 'assets/[name]-[hash][extname]'
        },
        manualChunks(id) {
          if (id.includes('node_modules/@firebase/') || id.includes('node_modules/firebase/'))
            return 'firebase'
          if (id.includes('node_modules/react-dom/') || id.includes('node_modules/react/'))
            return 'react'
        },
      },
    },
  },
})
