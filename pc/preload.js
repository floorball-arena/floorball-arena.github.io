'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('FBPC', { quit: () => ipcRenderer.send('ende'), link: u => ipcRenderer.send('link', String(u)) });
