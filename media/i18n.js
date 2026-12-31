'use strict';

// Shared by the extension host and the two webviews. Substitute values once,
// so a file name containing braces or "$&" is always displayed literally.
function createTranslator(messages) {
  return (key, values = {}) => {
    const template = messages[key];
    if (typeof template !== 'string') return key;
    return template.replace(/\{(\w+)\}/g, (match, name) => values[name] ?? match);
  };
}

function createFormats(locale, t) {
  const number = new Intl.NumberFormat(locale);
  const plural = new Intl.PluralRules(locale);
  const relative = new Intl.RelativeTimeFormat(locale);
  const date = new Intl.DateTimeFormat(locale);
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });

  function quantity(key, count) {
    return t(key + '.' + plural.select(count), { count: number.format(count) });
  }

  function relativeTime(timestamp, now = Date.now()) {
    if (!timestamp) return '';
    const minutes = Math.floor((now - timestamp) / 60000);
    if (minutes < 1) return t('ui.justNow');
    if (minutes < 60) return relative.format(-minutes, 'minute');
    if (minutes < 1440) return relative.format(-Math.floor(minutes / 60), 'hour');
    if (minutes < 43200) return relative.format(-Math.floor(minutes / 1440), 'day');
    return date.format(timestamp);
  }

  return {
    relativeTime,
    compare: collator.compare,
    formatCount: number.format,
    summary: (projects, hosts) => quantity('ui.projects', projects) + ' · ' + quantity('ui.remoteHosts', hosts)
  };
}

if (typeof module !== 'undefined') module.exports = { createTranslator, createFormats };
