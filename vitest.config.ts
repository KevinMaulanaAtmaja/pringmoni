import { defineConfig } from 'vitest/config'
import { loadEnv } from 'vite'
import path from 'path'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  for (const [key, value] of Object.entries(env)) {
    if (process.env[key] === undefined) process.env[key] = value
  }

  return {
    test: {
      globals: true,
      environment: 'node',
      include: ['src/test/**/*.{test,spec}.{js,ts,tsx}'],
      coverage: {
        provider: 'v8',
        reporter: ['text', 'html', 'lcov', 'json-summary'],
        include: ['src/app/actions/**/*.ts', 'src/lib/**/*.ts', 'src/proxy.ts'],
        exclude: [
          '**/*.test.ts',
          'src/lib/prisma.ts',
          'src/lib/uploadthing*.ts',
          'src/components/**',
          'src/app/**/page.tsx',
          'src/app/**/layout.tsx',
        ],
        thresholds: {
          statements: 70,
          branches: 60,
          functions: 70,
          lines: 70,
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
  }
})
