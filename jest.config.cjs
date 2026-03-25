module.exports = {
  watchman: false,
  testEnvironment: "jsdom",
  setupFilesAfterEnv: ["<rootDir>/tests/setup.ts"],
  testMatch: ["<rootDir>/tests/**/*.test.ts", "<rootDir>/tests/**/*.test.tsx"],
  transform: {
    "^.+\\.(t|j)sx?$": [
      "@swc/jest",
      {
        jsc: {
          parser: {
            syntax: "typescript",
            tsx: true
          },
          transform: {
            react: {
              runtime: "automatic"
            }
          }
        }
      }
    ]
  },
  moduleFileExtensions: ["ts", "tsx", "js", "jsx", "json"],
  collectCoverageFrom: [
    "<rootDir>/src/features/puzzle/puzzleEngine.ts",
    "<rootDir>/src/features/heatmap/heatmapUtils.ts",
    "<rootDir>/src/features/streak/streakUtils.ts",
    "<rootDir>/src/features/sync/syncBatch.ts",
    "<rootDir>/src/store/sessionSlice.ts",
    "<rootDir>/src/store/leaderboardSlice.ts",
    "<rootDir>/src/store/challengeSlice.ts",
    "<rootDir>/src/pages/AccountPage.tsx",
    "<rootDir>/src/pages/LeaderboardPage.tsx",
    "<rootDir>/src/pages/ChallengePage.tsx",
    "<rootDir>/backend/src/lib/verification.ts"
  ],
  coverageThreshold: {
    global: {
      lines: 90,
      statements: 90,
      functions: 90,
      branches: 85
    }
  }
};
