// Runs before every test file. Tests use an in-memory MongoDB, never the real database,
// so MONGODB_URI here is only a placeholder that passes the startup check.
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://placeholder-not-used-in-tests';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';
process.env.LOG_LEVEL = 'silent';
// The AI is never really called in tests: tests/analysis.test.js replaces fetch with a fake.
process.env.LLM_BASE_URL = 'http://llm.test/v1';
process.env.LLM_API_KEY = 'test-key';
process.env.LLM_MODEL = 'test-model';
