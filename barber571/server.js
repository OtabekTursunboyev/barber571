// ============================================
// NOIR BARBER — Backend Server (Node.js)
// ============================================

const http = require('http');
const fs   = require('fs');
const path = require('path');
const url  = require('url');

const PORT = 3000;

// ---------- In-memory "database" ----------
let bookings = [];
let reviews  = [];
let idCounter = 1;

const services = [
  { id: 1, name: 'Soch olish',      price: 50000,  duration: 30, icon: '✂️' },
  { id: 2, name: 'Soqol olish',     price: 40000,  duration: 20, icon: '🪒' },
  { id: 3, name: 'Soch + Soqol',    price: 80000,  duration: 50, icon: '💈' },
  { id: 4, name: 'Soch bo\'yash',   price: 120000, duration: 60, icon: '🎨' },
  { id: 5, name: 'Qash olish',      price: 20000,  duration: 15, icon: '💎' },
  { id: 6, name: 'Bosh massaji',    price: 35000,  duration: 25, icon: '🧖' },
];

const masters = [
  { id: 1, name: 'Jasur Karimov',  role: 'Senior Barber',  exp: 8,  avatar: '👨‍🦱' },
  { id: 2, name: 'Sherzod Aliyev', role: 'Master Barber',  exp: 5,  avatar: '🧔' },
  { id: 3, name: 'Bobur Toshev',   role: 'Junior Barber',  exp: 2,  avatar: '👦' },
];

// Prefill with sample reviews
reviews = [
  { id: idCounter++, name: 'Anvar T.', rating: 5, text: 'Ajoyib xizmat! Jasur usta juda professional.', date: '2026-05-10' },
  { id: idCounter++, name: 'Dilshod M.', rating: 5, text: 'Har doim shu yerga kelaman. Sifat zo\'r!', date: '2026-05-15' },
  { id: idCounter++, name: 'Kamol B.', rating: 4, text: 'Narxlar adolatli, natija yaxshi.', date: '2026-05-18' },
];

// ---------- Helpers ----------
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try { resolve(JSON.parse(body || '{}')); }
      catch { reject(new Error('Invalid JSON')); }
    });
  });
}

function json(res, statusCode, data) {
  const payload = JSON.stringify(data, null, 2);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(payload);
}

function serveFile(res, filePath, contentType) {
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
}

function validate(fields, body) {
  for (const [key, label] of Object.entries(fields)) {
    if (!body[key] || String(body[key]).trim() === '') {
      return `"${label}" maydoni to'ldirilishi shart`;
    }
  }
  return null;
}

// ---------- Router ----------
const server = http.createServer(async (req, res) => {
  const parsed   = url.parse(req.url, true);
  const pathname = parsed.pathname;
  const method   = req.method;

  // CORS preflight
  if (method === 'OPTIONS') { json(res, 200, {}); return; }

  // ── Static files ─────────────────────────────
  if (method === 'GET' && pathname === '/') {
    serveFile(res, path.join(__dirname, 'public', 'index.html'), 'text/html'); return;
  }
  if (method === 'GET' && pathname === '/style.css') {
    serveFile(res, path.join(__dirname, 'public', 'style.css'), 'text/css'); return;
  }

  // ── API: Services ────────────────────────────
  if (method === 'GET' && pathname === '/api/services') {
    json(res, 200, { success: true, data: services }); return;
  }

  // ── API: Masters ─────────────────────────────
  if (method === 'GET' && pathname === '/api/masters') {
    json(res, 200, { success: true, data: masters }); return;
  }

  // ── API: Reviews GET ──────────────────────────
  if (method === 'GET' && pathname === '/api/reviews') {
    json(res, 200, { success: true, data: reviews }); return;
  }

  // ── API: Reviews POST ─────────────────────────
  if (method === 'POST' && pathname === '/api/reviews') {
    try {
      const body = await parseBody(req);
      const err  = validate({ name: 'Ism', text: 'Izoh' }, body);
      if (err) { json(res, 400, { success: false, message: err }); return; }
      const rating = parseInt(body.rating) || 5;
      if (rating < 1 || rating > 5) { json(res, 400, { success: false, message: 'Reyting 1-5 orasida bo\'lishi kerak' }); return; }
      const review = {
        id:     idCounter++,
        name:   body.name.trim(),
        rating,
        text:   body.text.trim(),
        date:   new Date().toISOString().split('T')[0],
      };
      reviews.unshift(review);
      json(res, 201, { success: true, data: review, message: 'Izohingiz qabul qilindi!' });
    } catch { json(res, 400, { success: false, message: 'Noto\'g\'ri so\'rov' }); }
    return;
  }

  // ── API: Bookings GET ─────────────────────────
  if (method === 'GET' && pathname === '/api/bookings') {
    json(res, 200, { success: true, data: bookings, total: bookings.length }); return;
  }

  // ── API: Bookings POST ────────────────────────
  if (method === 'POST' && pathname === '/api/bookings') {
    try {
      const body = await parseBody(req);
      const err  = validate({
        name:      'Ism',
        phone:     'Telefon',
        serviceId: 'Xizmat',
        masterId:  'Usta',
        date:      'Sana',
        time:      'Vaqt',
      }, body);
      if (err) { json(res, 400, { success: false, message: err }); return; }

      // Phone validation
      const phone = body.phone.replace(/\s/g, '');
      if (!/^(\+998|998|0)\d{9}$/.test(phone)) {
        json(res, 400, { success: false, message: 'Telefon raqami noto\'g\'ri (masalan: +998901234567)' }); return;
      }

      // Check service
      const service = services.find(s => s.id === parseInt(body.serviceId));
      if (!service) { json(res, 400, { success: false, message: 'Xizmat topilmadi' }); return; }

      // Check master
      const master = masters.find(m => m.id === parseInt(body.masterId));
      if (!master) { json(res, 400, { success: false, message: 'Usta topilmadi' }); return; }

      // Conflict check: same master, same date+time
      const conflict = bookings.find(b =>
        b.masterId === parseInt(body.masterId) &&
        b.date     === body.date &&
        b.time     === body.time &&
        b.status   !== 'cancelled'
      );
      if (conflict) {
        json(res, 409, { success: false, message: 'Bu vaqtda usta band. Boshqa vaqt tanlang.' }); return;
      }

      const booking = {
        id:        idCounter++,
        name:      body.name.trim(),
        phone:     phone,
        serviceId: service.id,
        service:   service.name,
        price:     service.price,
        masterId:  master.id,
        master:    master.name,
        date:      body.date,
        time:      body.time,
        status:    'confirmed',
        createdAt: new Date().toISOString(),
      };
      bookings.push(booking);

      json(res, 201, {
        success: true,
        data:    booking,
        message: `Buyurtma qabul qilindi! ${service.name} — ${body.date} soat ${body.time}`,
      });
    } catch { json(res, 400, { success: false, message: 'Noto\'g\'ri so\'rov' }); }
    return;
  }

  // ── API: Cancel booking ───────────────────────
  if (method === 'DELETE' && pathname.startsWith('/api/bookings/')) {
    const id      = parseInt(pathname.split('/')[3]);
    const booking = bookings.find(b => b.id === id);
    if (!booking) { json(res, 404, { success: false, message: 'Buyurtma topilmadi' }); return; }
    booking.status = 'cancelled';
    json(res, 200, { success: true, message: 'Buyurtma bekor qilindi' }); return;
  }

  // ── API: Stats ────────────────────────────────
  if (method === 'GET' && pathname === '/api/stats') {
    const confirmed = bookings.filter(b => b.status === 'confirmed');
    const revenue   = confirmed.reduce((sum, b) => sum + b.price, 0);
    json(res, 200, {
      success: true,
      data: {
        totalBookings:     bookings.length,
        confirmedBookings: confirmed.length,
        totalRevenue:      revenue,
        totalReviews:      reviews.length,
        avgRating:         reviews.length
          ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
          : 0,
      },
    }); return;
  }

  // 404
  json(res, 404, { success: false, message: 'Route topilmadi' });
});

server.listen(PORT, () => {
  console.log(`\n🪒  NOIR BARBER server ishga tushdi`);
  console.log(`📡  http://localhost:${PORT}\n`);
  console.log('Available API routes:');
  console.log('  GET  /api/services');
  console.log('  GET  /api/masters');
  console.log('  GET  /api/reviews');
  console.log('  POST /api/reviews');
  console.log('  GET  /api/bookings');
  console.log('  POST /api/bookings');
  console.log('  DELETE /api/bookings/:id');
  console.log('  GET  /api/stats\n');
});
