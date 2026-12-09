/* 空盒子聊天 Service Worker
 * 只处理本站同源 GET；不缓存 API、用户数据或跨域音频。
 * 更新时只清理本项目自己的版本缓存。
 */
'use strict';
const CACHE_PREFIX = 'emptybox-chat-';
const CACHE_NAME = CACHE_PREFIX + 'shell-v1-20261209';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(SHELL);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if(request.method !== 'GET') return;
  const url = new URL(request.url);
  if(url.origin !== self.location.origin) return; // API / 网易云音乐等外部请求完全放行

  if(request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if(response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put('./index.html', response.clone()).catch(() => {});
        }
        return response;
      } catch(error) {
        return (await caches.match('./index.html')) || (await caches.match('./'));
      }
    })());
    return;
  }

  // 同源静态资源：优先取网络最新版本；离线时再使用缓存。
  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if(response && response.ok && response.type === 'basic') {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    } catch(error) {
      return (await caches.match(request)) || Response.error();
    }
  })());
});
