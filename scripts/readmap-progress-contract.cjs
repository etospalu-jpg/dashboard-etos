const fs=require('fs');
const path=require('path');
const assert=require('assert');

const root=path.join(__dirname,'..');
const js=fs.readFileSync(path.join(root,'readmap.js'),'utf8');
const html=fs.readFileSync(path.join(root,'readmap.html'),'utf8');

assert(html.includes('id="submit-empty-month"'),'laporan nihil harus menjadi aksi terpisah');
assert(html.includes('Simpan Progres Bulanan'),'tombol simpan progres harus jelas');
assert(html.includes('id="player-save-status"'),'status sinkronisasi video harus terlihat');
assert(html.includes('/readmap.js?v=39.3'),'versi aset READMAP harus dinaikkan agar cache lama tidak dipakai');

assert(js.includes("if(!has)throw Error('Belum ada progres bacaan."),'laporan biasa harus menolak pengiriman tanpa draf');
assert(js.includes('no_reading:false'),'laporan biasa tidak boleh berubah menjadi laporan nihil');
assert(js.includes('no_reading:true'),'laporan nihil harus eksplisit');
assert(js.includes(".select('id,month_start,book_id,updated_at').single()"),'simpan bacaan harus diverifikasi dari respons database');
assert(js.includes('state.videoDirty=true'),'pemutaran harus menandai progres belum tersinkron');
assert(js.includes('Date.now()-state.saveAt>5000'),'progres video harus disimpan berkala');
assert(js.includes(".select('id,watched_intervals,duration_seconds,last_position_seconds,status,last_watched_at').single()"),'simpan video harus diverifikasi dari respons database');
assert(js.includes('Progres tersimpan · '),'pengguna harus melihat konfirmasi sinkronisasi');

console.log('READMAP monthly and video progress contract: OK');
