import { Capacitor, registerPlugin } from '@capacitor/core';
const WolfSecureStore = registerPlugin('WolfSecureStore');
const WolfMediaSaver = registerPlugin('WolfMediaSaver');
const WolfNativeTts = registerPlugin('WolfNativeTts');
window.WolfSecureStore = WolfSecureStore;
window.WolfMediaSaver = WolfMediaSaver;
window.WolfNativeTts = WolfNativeTts;
window.WolfNativePlatform = { isNative: Capacitor.isNativePlatform(), platform: Capacitor.getPlatform() };
