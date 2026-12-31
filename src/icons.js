'use strict';

const KEY = 'workspaceHistoryLauncher.icons';
const symbols = {
  folder: '文件夹', workspace: '工作区', remote: '终端', local: '电脑',
  pinned: '爱心', recent: '最近', open: '窗口', star: '星标', code: '代码',
  bolt: '闪电', cloud: '云', database: '数据库', box: '软件包', globe: '网络', flag: '旗帜'
};

function validEmoji(text) {
  if (typeof text !== 'string' || text.length > 32 || !/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(text)) return false;
  return [...new Intl.Segmenter('zh', { granularity: 'grapheme' }).segment(text)].length === 1;
}

function imageType(bytes) {
  if (bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'png';
  if (bytes.subarray(0, 3).toString('hex') === 'ffd8ff') return 'jpeg';
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'webp';
}

function validateIcon(icon) {
  if (!icon || typeof icon.value !== 'string') return;
  const { type, value } = icon;
  if (type === 'symbol' && Object.hasOwn(symbols, value)) return { type, value };
  if (type === 'emoji' && validEmoji(value)) return { type, value };
  if (type !== 'image' || value.length > 65536 || !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) return;
  const png = Buffer.from(value.slice(value.indexOf(',') + 1), 'base64');
  if (png.length >= 33 && imageType(png) === 'png' && png.toString('ascii', 12, 16) === 'IHDR'
    && png.readUInt32BE(16) === 96 && png.readUInt32BE(20) === 96) return { type, value };
}

function getIcons(state) {
  return state.get(KEY, {});
}

async function setIcon(state, id, icon) {
  const saved = { ...getIcons(state) };
  if (icon === null) delete saved[id];
  else {
    const verified = validateIcon(icon);
    if (!verified) throw new Error('请选择一个表情、内置图标或有效的图片。');
    saved[id] = verified;
  }
  await state.update(KEY, saved);
}

module.exports = { symbols, imageType, validateIcon, setIcon, getIcons };
