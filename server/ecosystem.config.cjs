module.exports = {
  apps: [
    {
      name: 'ai-support-api',
      cwd: __dirname,
      script: 'dist/index.js',
      // One process: the rate-limit counters live in memory, so more instances would multiply the limits.
      exec_mode: 'fork',
      instances: 1,
      env: { NODE_ENV: 'production' },
      max_memory_restart: '300M',
      kill_timeout: 12000,
      exp_backoff_restart_delay: 200,
    },
  ],
};
