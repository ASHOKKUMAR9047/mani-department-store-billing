const { contextBridge } = require('electron');

const apiArg = process.argv.find((arg) => arg.startsWith('--api-base-url='));
const apiBaseUrl = apiArg ? apiArg.slice('--api-base-url='.length) : 'http://127.0.0.1:5000/api';

contextBridge.exposeInMainWorld('shopsmartDesktop', {
  apiBaseUrl,
  isDesktop: true,
  platform: process.platform,
});
