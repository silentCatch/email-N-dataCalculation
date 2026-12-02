(function () {
  var THEME_KEY = 'devkit:theme';
  var CUSTOM_THEME_KEY = 'devkit:custom_theme';

  try {
    var savedTheme = localStorage.getItem(THEME_KEY) || localStorage.getItem('theme');
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var theme = savedTheme || (prefersDark ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', theme);

    var rawCustom = localStorage.getItem(CUSTOM_THEME_KEY);
    if (rawCustom) {
      var customCfg = JSON.parse(rawCustom);
      if (customCfg && customCfg.presetId) {
        document.documentElement.setAttribute('data-theme-preset', customCfg.presetId);
      }
    }
  } catch (e) {}
})();
