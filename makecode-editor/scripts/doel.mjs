// De aanpassingen aan pxtarget.json van pxt-microbit vóór het bouwen: alles wat naar buiten praat of naar
// Microsofts diensten verwijst gaat uit. Wat de editor in de klas nodig heeft (blokken, JavaScript, simulator,
// compiler met hexcache) blijft. Puur: neemt het json-object en past het aan.
export function pasDoelAan(p) {
  p.name = 'makecode-microbit';
  p.title = 'MakeCode micro:bit';
  p.description = 'Blokken en JavaScript voor de micro:bit, als eigen bouw van MakeCode (MIT).';
  p.uploadDocs = false;

  // Geen cloud: geen accounts, delen, publiceren, GitHub of het zoeken naar uitbreidingen.
  p.cloud = {
    ...p.cloud,
    workspace: false,
    packages: false,
    sharing: false,
    thumbnails: false,
    publishing: false,
    importing: false,
    githubPackages: false,
    showBadges: false,
    preferredPackages: [],
    cloudProviders: {},
  };

  const a = p.appTheme;
  a.title = p.title;
  a.description = p.description;
  a.organization = 'MakeCode';
  // Geen logo's van Microsoft of van de micro:bit Educational Foundation.
  for (const k of ['logo', 'portraitLogo', 'docsLogo', 'footerLogo', 'cardLogo', 'appLogo', 'organizationLogo', 'organizationWideLogo',
    'logoUrl', 'organizationUrl', 'homeUrl', 'embedUrl', 'shareUrl', 'privacyUrl', 'termsOfUseUrl', 'githubUrl', 'socialOptions',
    'crowdinProject', 'tours', 'cloudProfileIcon', 'appFlashingTroubleshoot', 'usbDocs', 'feedbackUrl', 'appStoreID',
    'mobileSafariDownloadProtocol', 'homeScreenHero', 'homeScreenHeroGallery', 'winAppDeprImage', 'showWinAppDeprBanner']) delete a[k];
  // Leeg, niet weg: pxt staticpkg loopt er doorheen (zonder lijst crasht hij). Een lege lijst zet een losse "0" in de
  // menubalk (React rendert de lengte); de nabewerking in bouw.mjs haalt hem daarom weer uit target.js(on).
  a.docMenu = [];
  a.hasReferenceDocs = false;
  a.selectLanguage = false; // de taal komt uit het adres (?lang=nl|en|de|fr|es)
  a.availableLocales = ['en', 'nl', 'de', 'fr', 'es'];
  a.disableLiveTranslations = true; // vertalingen uit locales/, nooit van makecode.com
  a.githubEditor = false;
  a.scriptManager = false;
  a.immersiveReader = false;
  a.qrCode = false;
  a.experiments = [];
  a.supportedExperiences = [];
  a.preferWebUSBDownload = false; // de wrapper zet het programma zelf op de micro:bit (WebUSB)
  a.allowPackageExtensions = false;
  a.importExtensionFiles = false;
  a.timeMachine = false;
  return p;
}
