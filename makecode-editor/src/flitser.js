/*
 * Flitser: zet een .hex via WebUSB op een micro:bit (DAPLink), met dapjs (MIT, ARM). Wordt door esbuild gebundeld
 * tot public/flitser.js. API op window.Flitser:
 *   kan                    → de browser heeft WebUSB
 *   gekoppeld()            → Promise<boolean>: er is al een micro:bit die deze site mag gebruiken
 *   flits(hex, {vraag, opVoortgang}) → Promise<{gelukt: true} | {gelukt: false, reden: 'koppelen' | 'geen-webusb' | 'fout', tekst?}>
 *     vraag: true mag de browser om een micro:bit vragen (alleen direct na een klik in dit venster).
 */
import { WebUSB, DAPLink } from 'dapjs';

const FILTERS = [{ vendorId: 0x0d28, productId: 0x0204 }]; // BBC micro:bit (Arm DAPLink CMSIS-DAP)
const usb = typeof navigator !== 'undefined' ? navigator.usb : undefined;

async function bekend() {
  if (!usb) return null;
  const lijst = await usb.getDevices();
  return lijst.find((d) => FILTERS.some((f) => d.vendorId === f.vendorId && d.productId === f.productId)) || null;
}

let bezig = null;

async function flits(hex, o) {
  o = o || {};
  if (!usb) return { gelukt: false, reden: 'geen-webusb' };
  if (bezig) await bezig.catch(() => {});
  let apparaat = await bekend();
  if (!apparaat && o.vraag) {
    try {
      apparaat = await usb.requestDevice({ filters: FILTERS });
    } catch (e) {
      // NotFoundError: het kind koos niets; SecurityError: geen klik vlak ervoor.
      return { gelukt: false, reden: 'koppelen', tekst: String((e && e.name) || e) };
    }
  }
  if (!apparaat) return { gelukt: false, reden: 'koppelen' };
  const doel = new DAPLink(new WebUSB(apparaat));
  if (o.opVoortgang) doel.on(DAPLink.EVENT_PROGRESS, (p) => o.opVoortgang(p));
  bezig = (async () => {
    await doel.connect();
    try {
      await doel.flash(new TextEncoder().encode(hex).buffer);
    } finally {
      try { await doel.disconnect(); } catch (e) { /* de micro:bit herstart na het flitsen */ }
    }
  })();
  try {
    await bezig;
    return { gelukt: true };
  } catch (e) {
    return { gelukt: false, reden: 'fout', tekst: String((e && e.message) || e) };
  } finally {
    bezig = null;
  }
}

window.Flitser = {
  kan: !!usb,
  gekoppeld: () => bekend().then((d) => !!d),
  flits,
};
