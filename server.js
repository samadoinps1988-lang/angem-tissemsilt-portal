const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

let FIREBASE_API_KEY = '';
try {
  const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'firebase-applet-config.json'), 'utf8'));
  FIREBASE_API_KEY = String(cfg.apiKey || '');
} catch (_) {}

function readJsonBody(req, maxBytes = 8192) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

async function verifyFirebaseIdToken(idToken) {
  if (!idToken || !FIREBASE_API_KEY) return null;
  const resp = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_API_KEY)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken })
  });
  if (!resp.ok) return null;
  const data = await resp.json();
  const user = data && Array.isArray(data.users) ? data.users[0] : null;
  if (!user || !user.email || user.emailVerified !== true) return null;
  return user;
}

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

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('ok');
    return;
  }

  if (urlPath === '/api/notify-request' && req.method === 'POST') {
    try {
      const authHeader = String(req.headers.authorization || '');
      const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const user = await verifyFirebaseIdToken(idToken);
      if (!user) {
        res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'unauthorized' }));
        return;
      }

      const body = await readJsonBody(req);
      const resendKey = String(process.env.RESEND_API_KEY || '').trim();
      const webhookUrl = String(process.env.NOTIFY_WEBHOOK_URL || '').trim();

      if (!resendKey && !webhookUrl) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, sent: false, reason: 'email_not_configured' }));
        return;
      }

      const docType = String(body.docType || '').slice(0, 120);
      const fullName = String(body.fullName || '').slice(0, 120);
      const matricule = String(body.matricule || '').slice(0, 32);
      const adminStructure = String(body.adminStructure || '').slice(0, 150);
      const employeeEmail = String(user.email || '').slice(0, 254);
      const details = String(body.details || '').slice(0, 500);
      const adminUrl = 'https://angem-tissemsilt-rh.cloud.run/admin';

      if (resendKey) {
        const subject = `طلب إداري جديد: ${docType} - ${fullName}`;
        const text = [
          'وصل طلب إداري جديد في بوابة الموظفين (ANGEM تيسمسيلت):',
          '',
          `• الموظف: ${fullName || '-'}`,
          `• الرقم الوظيفي: ${matricule || '-'}`,
          `• المصلحة/الهيكل: ${adminStructure || '-'}`,
          `• نوع الطلب: ${docType || '-'}`,
          details ? `• التفاصيل: ${details}` : '',
          `• البريد الإلكتروني للموظف: ${employeeEmail || '-'}`,
          '',
          'افتح لوحة الإدارة للمعالجة والطباعة:',
          adminUrl
        ].filter((line) => line !== '').join('\n');

        const resendResp = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${resendKey}`
          },
          body: JSON.stringify({
            from: 'ANGEM Tissemsilt <onboarding@resend.dev>',
            to: ['samadoinps1988@gmail.com'],
            subject,
            text
          })
        });

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, sent: resendResp.ok, provider: 'resend', status: resendResp.status }));
        return;
      }

      const payload = {
        to: 'samadoinps1988@gmail.com',
        requestId: String(body.requestId || '').slice(0, 64),
        docType,
        fullName,
        matricule,
        adminStructure,
        employeeEmail,
        details,
        adminUrl
      };

      const hookResp = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        redirect: 'follow'
      });

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, sent: hookResp.ok, provider: 'webhook', status: hookResp.status }));
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'notify_failed' }));
    }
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
