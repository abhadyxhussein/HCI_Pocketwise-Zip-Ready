const port = process.env.API_PORT || '3000';

module.exports = {
  '/api': {
    target: `http://127.0.0.1:${port}`,
    secure: false,
    changeOrigin: true
  }
};
