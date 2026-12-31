'use strict';

const english = require('../package.nls.json');
const chinese = require('../package.nls.zh-cn.json');
const { createTranslator } = require('../media/i18n');

// Share the native contribution strings with dialogs and webviews.
function createI18n(language = 'en') {
  const simplified = /^zh(?:-cn|-sg|-hans(?:-\w+)?)?$/i.test(language.replaceAll('_', '-'));
  const messages = simplified ? { ...english, ...chinese } : english;
  return { locale: simplified ? 'zh-CN' : 'en', messages, t: createTranslator(messages) };
}

module.exports = { createI18n };
