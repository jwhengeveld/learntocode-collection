/*
 * Vóór browserClient.js (ScratchJr Desktop Reborn): met een `module` op window maakt dat script geen eigen host aan,
 * maar geeft het alleen createBrowserClient terug (het pad dat Reborn voor zijn tests gebruikt). brug.js maakt de host
 * daarna zelf, met opslag in het geheugen. En geen Web Locks: in de app staan soms twee editors open (twee tabbladen,
 * de leerkracht en het bord); met een slot zou de tweede alleen-lezen worden.
 */
window.module = { exports: {} };
try { Object.defineProperty(navigator, 'locks', { value: undefined, configurable: true }); } catch (e) { /* oude browser: dan niet */ }
