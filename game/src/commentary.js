// Village commentary ticker: one short Indonesian line per match event,
// picked deterministically so the same match always says the same things.

const LINES = {
  kickoff: ['Peluit berbunyi, derby senja dimulai!', 'Lampu lapangan menyala, bola bergulir!'],
  goal: ['GOOOL! Penonton di warung kopi berdiri semua!', 'Jebol! Jaring bergetar, tribun tanah bergemuruh!'],
  save: ['Tepisan kiper! Bola mental jauh!', 'Kiper terbang! Penyelamatan kelas kampung!'],
  block: ['Diblok bek! Serangan patah di tengah jalan.'],
  post: ['Kena tiang! Sedikit lagi masuk!'],
  shot: ['Tembakan dilepas!', 'Sepakan keras meluncur!'],
  pass: ['Umpan pendek rapi, bola berpindah kaki.'],
  through: ['Umpan terobosan! Ruang terbuka lebar!'],
  tackle: ['Tekel bersih! Bola direbut di tengah!'],
  foul: ['Pelanggaran! Wasit meniup peluit.'],
  mud: ['Kepleset di lumpur! Lapangan tanah memang licin!'],
  momentum: ['Semangat membara! Satu kampung berteriak!'],
  catch: ['Bola ditangkap kiper dengan tenang.'],
  restart: ['Permainan dilanjutkan kembali.'],
  fulltime: ['Peluit panjang! Pertandingan selesai!'],
};

const IDLE = [
  'Senja makin gelap, lampu senja makin terang.',
  'Penonton menyeruput kopi di pinggir lapangan.',
  'Bola berpindah dari kaki ke kaki.',
  'Derby kampung selalu panas sampai akhir.',
];

export function commentaryFor(event, rng) {
  const pool = LINES[event.type] || IDLE;
  const line = pool[Math.floor(rng.next() * pool.length) % pool.length];
  if (event.type === 'goal' && event.name) return `${line} ${event.name} yang mencetaknya!`;
  if (event.type === 'save' && event.name) return `${line} ${event.name} jadi pahlawan!`;
  if (event.type === 'mud' && event.name) return `${event.name} kepleset di lumpur!`;
  return line;
}

export function idleLine(rng) {
  return IDLE[Math.floor(rng.next() * IDLE.length) % IDLE.length];
}
