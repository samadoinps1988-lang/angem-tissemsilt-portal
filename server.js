const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

const ROUTES = {
  '/': { file: 'ANGEM_Employee_Portal.html', type: 'text/html; charset=utf-8' },
  '/index.html': { file: 'ANGEM_Employee_Portal.html', type: 'text/html; charset=utf-8' },
  '/ANGEM_Employee_Portal.html': { file: 'ANGEM_Employee_Portal.html', type: 'text/html; charset=utf-8' },
  '/admin': { file: 'ANGEM_Admin_Portal.html', type: 'text/html; charset=utf-8' },
  '/admin/': { file: 'ANGEM_Admin_Portal.html', type: 'text/html; charset=utf-8' },
  '/ANGEM_Admin_Portal.html': { file: 'ANGEM_Admin_Portal.html', type: 'text/html; charset=utf-8' },
  '/firebase-applet-config.json': { file: 'firebase-applet-config.json', type: 'application/json; charset=utf-8' },
  '/angem-logo.png': { file: 'angem-logo.png', type: 'image/png' },
  '/cnas-logo.png': { file: 'cnas-logo.png', type: 'image/png' },
  '/ats-page1.jpg': { file: 'ats-page1.jpg', type: 'image/jpeg' },
  '/ats-page2.jpg': { file: 'ats-page2.jpg', type: 'image/jpeg' },
  '/drt-fr.jpg': { file: 'drt-fr.jpg', type: 'image/jpeg' },
  '/drt-ar.jpg': { file: 'drt-ar.jpg', type: 'image/jpeg' },
  '/manifest.webmanifest': { file: 'manifest.webmanifest', type: 'application/manifest+json; charset=utf-8' },
  '/admin-manifest.webmanifest': { file: 'admin-manifest.webmanifest', type: 'application/manifest+json; charset=utf-8' },
  '/sw.js': { file: 'sw.js', type: 'application/javascript; charset=utf-8' },
  '/angem-icon-192.png': { file: 'angem-icon-192.png', type: 'image/png' },
  '/angem-icon-512.png': { file: 'angem-icon-512.png', type: 'image/png' }
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('ok');
    return;
  }

  const route = ROUTES[urlPath];
  if (route) {
    const filePath = path.join(__dirname, route.file);
    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Error loading resource');
        return;
      }
      res.writeHead(200, {
        'Content-Type': route.type,
        'Cache-Control': 'no-cache'
      });
      res.end(data);
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found');
});

server.listen(PORT, HOST, () => {
  console.log(`ANGEM Tissemsilt Portal listening at http://localhost:${PORT}`);
});
