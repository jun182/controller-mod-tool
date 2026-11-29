// Web Bluetooth transport for g8ota.flash(): GameSir-G8+ OTA service FF10 (control FF11 notify/write, data FF12).
// Same code as web/flash.html (proven on the spare 2026-11-29), moved here for web/app.html.
const u16 = n => '0000' + n.toString(16).padStart(4, '0') + '-0000-1000-8000-00805f9b34fb';

export async function bluetoothTransport(log, onSent = () => {}) {
  const dev = await navigator.bluetooth.requestDevice({ filters: [{ name: 'GameSir-G8+' }], optionalServices: [u16(0xff10)] });
  log(`Picked ${dev.name} (id ${dev.id})`);
  let gone = false;
  const queue = [], waiters = [];
  const onGone = () => { gone = true; log('Controller disconnected.'); while (waiters.length) waiters.shift()(null); };
  dev.addEventListener('gattserverdisconnected', onGone);
  let ctl = null;
  const onValue = ev => {
    const v = ev.target.value, b = new Uint8Array(v.buffer, v.byteOffset, v.byteLength).slice();
    const w = waiters.shift(); if (w) w(b); else queue.push(b);
  };
  const drop = () => {  // also removes our listeners: Chrome can hand back the same objects on a retry
    dev.removeEventListener('gattserverdisconnected', onGone);
    if (ctl) ctl.removeEventListener('characteristicvaluechanged', onValue);
    try { if (dev.gatt.connected) dev.gatt.disconnect(); } catch (e) { log('disconnect error: ' + e.message); }
  };
  try {
    const server = await dev.gatt.connect();
    log('GATT connected.');
    const svc = await server.getPrimaryService(u16(0xff10));
    ctl = await svc.getCharacteristic(u16(0xff11));
    const dat = await svc.getCharacteristic(u16(0xff12));
    const p = c => c.properties;
    if (!p(ctl).notify || !(p(ctl).writeWithoutResponse || p(ctl).write) || !(p(dat).writeWithoutResponse || p(dat).write))
      throw new Error('FF11/FF12 do not have the expected properties; not flashing');
    const writer = c => p(c).writeWithoutResponse ? v => c.writeValueWithoutResponse(v) : v => c.writeValueWithResponse(v);
    log(`FF11 writes: ${p(ctl).writeWithoutResponse ? 'without' : 'with'} response, FF12 writes: ${p(dat).writeWithoutResponse ? 'without' : 'with'} response`);
    ctl.addEventListener('characteristicvaluechanged', onValue);
    await ctl.startNotifications();
    log('FF11 notifications on.');
    const live = f => async v => { if (gone) throw new Error('controller disconnected'); onSent(); return f(v); };
    return {
      writeControl: live(writer(ctl)),
      writeData: live(writer(dat)),
      nextNotification(ms) {
        if (queue.length) return Promise.resolve(queue.shift());
        if (gone) return Promise.reject(new Error('controller disconnected'));
        return new Promise((resolve, reject) => {
          const w = v => { clearTimeout(t); v === null ? reject(new Error('controller disconnected')) : resolve(v); };
          const t = setTimeout(() => { const i = waiters.indexOf(w); if (i >= 0) waiters.splice(i, 1); resolve(null); }, ms);
          waiters.push(w);
        });
      },
      close: drop,
    };
  } catch (e) { drop(); throw e; }
}
