/* Zie warm.html. Ook in de editor zelf (index.html): de worker staat er dan de volgende keer. */
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(function () {
    /* Geen worker (privévenster, beleid van de school): de editor laadt dan gewoon over het net. */
  });
}
